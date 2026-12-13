#[tauri::command]
pub async fn transcribe_voice(
    app: tauri::AppHandle,
    wav_base64: String,
) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        transcribe_windows(app, wav_base64).await
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, wav_base64);
        Err("Local dictation is available on Windows.".into())
    }
}

#[cfg(target_os = "windows")]
async fn transcribe_windows(
    app: tauri::AppHandle,
    wav_base64: String,
) -> Result<String, String> {
    use base64::{engine::general_purpose::STANDARD, Engine};
    use std::{process::Stdio, time::Duration};
    use tauri::{path::BaseDirectory, Manager};

    // Keep CPU use bounded if two windows invoke dictation simultaneously.
    static DICTATION: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(1);
    let _permit = DICTATION.try_acquire().map_err(|_| "Dictation is already running.")?;

    // 30 seconds, signed 16-bit mono at 16 kHz, plus a WAV header.
    const MAX_WAV_BYTES: usize = 30 * 16_000 * 2 + 44;
    if wav_base64.len() > MAX_WAV_BYTES.div_ceil(3) * 4 {
        return Err("The voice recording is too long.".into());
    }
    let audio = STANDARD.decode(wav_base64).map_err(|_| "Invalid audio recording.")?;
    if !(45..=MAX_WAV_BYTES).contains(&audio.len())
        || &audio[..4] != b"RIFF"
        || &audio[8..12] != b"WAVE"
    {
        return Err("Invalid WAV recording.".into());
    }

    let voice_dir = app.path().resolve("resources/voice", BaseDirectory::Resource)
        .map_err(|_| "Voice resources could not be located.")?;
    let executable = voice_dir.join("whisper-cli.exe");
    let model = voice_dir.join("ggml-base-q5_1.bin");
    if !executable.is_file() || !model.is_file() {
        return Err("The local Whisper engine or model is missing from this build.".into());
    }

    let work = tempfile::tempdir().map_err(|_| "Could not create a temporary voice directory.")?;
    let input = work.path().join("input.wav");
    let output_prefix = work.path().join("transcript");
    tokio::fs::write(&input, audio).await.map_err(|_| "Could not save the recording.")?;

    let mut command = tokio::process::Command::new(executable);
    command
        .current_dir(&voice_dir)
        .arg("--model").arg(model)
        .arg("--file").arg(input)
        .args(["--language", "auto", "--threads", "4", "--no-gpu", "--output-txt"])
        .arg("--output-file").arg(&output_prefix)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
        .kill_on_drop(true);
    let status = tokio::time::timeout(Duration::from_secs(90), command.status())
        .await.map_err(|_| "Local speech recognition timed out.")?
        .map_err(|_| "Could not start the local Whisper engine.")?;
    if !status.success() {
        return Err("The local Whisper engine could not recognize this recording.".into());
    }

    let result = tokio::fs::read_to_string(output_prefix.with_extension("txt"))
        .await.map_err(|_| "No transcript was produced.")?;
    Ok(result.trim().to_owned())
}

#[tauri::command]
pub async fn synthesize_voice(
    app: tauri::AppHandle,
    voice: String,
    text: String,
    rate: f32,
) -> Result<tauri::ipc::Response, String> {
    #[cfg(target_os = "windows")]
    {
        synthesize_windows(app, &voice, &text, rate)
            .await
            .map(tauri::ipc::Response::new)
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, voice, text, rate);
        Err("Local neural speech is available on Windows.".into())
    }
}

#[cfg(target_os = "windows")]
async fn synthesize_windows(
    app: tauri::AppHandle,
    voice: &str,
    text: &str,
    rate: f32,
) -> Result<Vec<u8>, String> {
    use std::{process::Stdio, time::Duration};
    use tauri::{path::BaseDirectory, Manager};
    use tokio::io::AsyncWriteExt;

    let model = match voice {
        "pl-PL-gosia" => "pl_PL-gosia-medium.onnx",
        "ru-RU-denis" => "ru_RU-denis-medium.onnx",
        _ => return Err("Unknown local voice.".into()),
    };
    if text.trim().is_empty() || text.chars().count() > 500 || !(0.7..=1.15).contains(&rate) {
        return Err("Invalid text or speech rate.".into());
    }
    static SYNTHESIS: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(1);
    let voice_dir = app
        .path()
        .resolve("resources/piper", BaseDirectory::Resource)
        .map_err(|_| "Could not locate Piper resources.")?;
    let executable = voice_dir.join("piper.exe");
    let model = voice_dir.join(model);
    if !executable.is_file() || !model.is_file() {
        return Err("The neural voice is missing from this installation.".into());
    }

    let work = tempfile::tempdir().map_err(|_| "Could not create the speech directory.")?;
    let output = work.path().join("speech.wav");
    let input = format!("{}\n", text.split_whitespace().collect::<Vec<_>>().join(" "));
    let limit = Duration::from_secs(30);
    let _permit = tokio::time::timeout(limit, SYNTHESIS.acquire())
        .await
        .map_err(|_| "Speech synthesis is busy.")?
        .map_err(|_| "Speech synthesis is unavailable.")?;
    let mut child = tokio::process::Command::new(executable)
        .current_dir(&voice_dir)
        .arg("--model").arg(model)
        .arg("--espeak_data").arg(voice_dir.join("espeak-ng-data"))
        .arg("--length_scale").arg((1.0 / rate).to_string())
        .arg("--output_file").arg(&output)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(0x0800_0000)
        .kill_on_drop(true)
        .spawn()
        .map_err(|_| "Could not start Piper.")?;
    let mut stdin = child.stdin.take().ok_or("Could not open Piper input.")?;
    let status = tokio::time::timeout(limit, async {
        stdin.write_all(input.as_bytes()).await?;
        drop(stdin);
        child.wait().await
    })
    .await
    .map_err(|_| "Speech synthesis timed out.")?
    .map_err(|_| "Piper could not synthesize speech.")?;
    if !status.success() {
        return Err("Piper could not synthesize speech.".into());
    }
    let bytes = tokio::fs::read(output).await.map_err(|_| "Piper produced no audio.")?;
    if !(45..=8 * 1024 * 1024).contains(&bytes.len())
        || &bytes[..4] != b"RIFF"
        || &bytes[8..12] != b"WAVE"
    {
        return Err("Piper returned invalid audio.".into());
    }
    Ok(bytes)
}

#[tauri::command]
pub fn play_neural_wav(request: tauri::ipc::Request<'_>) -> Result<u64, String> {
    #[cfg(target_os = "windows")]
    {
        let id = request.headers().get("x-llamachat-audio-id")
            .and_then(|value| value.to_str().ok())
            .filter(|value| value.len() <= 64 && !value.is_empty())
            .ok_or("Missing playback ID.")?;
        let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
            return Err("Expected raw WAV audio.".into());
        };
        native_playback::play(id, bytes)
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = request;
        Err("Local neural speech is available on Windows.".into())
    }
}

#[tauri::command]
pub fn stop_neural_wav(id: String) {
    #[cfg(target_os = "windows")]
    native_playback::stop(&id);
    #[cfg(not(target_os = "windows"))]
    let _ = id;
}

#[cfg(target_os = "windows")]
mod native_playback {
    use std::{ffi::c_void, ptr::null_mut, sync::Mutex};

    #[link(name = "winmm")]
    unsafe extern "system" {
        fn PlaySoundW(sound: *const u16, module: *mut c_void, flags: u32) -> i32;
    }

    struct Playback {
        id: String,
        _words: Vec<u16>,
    }

    static ACTIVE: Mutex<Option<Playback>> = Mutex::new(None);
    const SND_ASYNC: u32 = 0x0001;
    const SND_NODEFAULT: u32 = 0x0002;
    const SND_MEMORY: u32 = 0x0004;

    pub fn play(id: &str, bytes: &[u8]) -> Result<u64, String> {
        let duration = wav_duration_ms(bytes).ok_or("Invalid PCM audio.")?;
        let mut active = ACTIVE.lock().map_err(|_| "Audio output is unavailable.")?;
        let words: Vec<u16> = bytes.chunks(2)
            .map(|pair| u16::from_le_bytes([pair[0], pair.get(1).copied().unwrap_or(0)]))
            .collect();
        // Keep the aligned buffer alive until this sound is stopped or replaced.
        let result = unsafe {
            PlaySoundW(words.as_ptr(), null_mut(), SND_ASYNC | SND_MEMORY | SND_NODEFAULT)
        };
        if result == 0 {
            return Err("The Windows audio device could not play the recording.".into());
        }
        *active = Some(Playback { id: id.into(), _words: words });
        Ok(duration)
    }

    pub fn stop(id: &str) {
        if let Ok(mut active) = ACTIVE.lock() {
            if active.as_ref().is_some_and(|sound| sound.id == id) {
                // A failed stop retains the buffer for the driver's outstanding read.
                if unsafe { PlaySoundW(std::ptr::null(), null_mut(), 0) } != 0 {
                    *active = None;
                }
            }
        }
    }

    fn wav_duration_ms(bytes: &[u8]) -> Option<u64> {
        if !(46..=8 * 1024 * 1024).contains(&bytes.len())
            || &bytes[..4] != b"RIFF"
            || &bytes[8..16] != b"WAVEfmt "
            || u32::from_le_bytes(bytes[16..20].try_into().ok()?) != 16
            || bytes[20..24] != [1, 0, 1, 0]
            || bytes[34..36] != [16, 0]
            || &bytes[36..40] != b"data"
        {
            return None;
        }
        let riff = u32::from_le_bytes(bytes[4..8].try_into().ok()?) as usize;
        let rate = u32::from_le_bytes(bytes[24..28].try_into().ok()?);
        let byte_rate = u32::from_le_bytes(bytes[28..32].try_into().ok()?);
        let size = u32::from_le_bytes(bytes[40..44].try_into().ok()?) as usize;
        if riff.checked_add(8)? != bytes.len()
            || size.checked_add(44)? != bytes.len()
            || size % 2 != 0
            || !(8000..=48000).contains(&rate)
            || byte_rate != rate * 2
            || bytes[32..34] != [2, 0]
        {
            return None;
        }
        Some((size as u64 * 1000).div_ceil(byte_rate as u64))
    }
}

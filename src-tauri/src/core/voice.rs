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

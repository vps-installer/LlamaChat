export const DICTATION_SECONDS = 30
const SAMPLE_RATE = 16000

/** Write a signed 16-bit, single-channel PCM WAV for the local recognizer. */
export function pcmMonoWav(samples: Float32Array): ArrayBuffer {
  const size = samples.length * 2
  const buffer = new ArrayBuffer(44 + size)
  const data = new DataView(buffer)
  data.setUint32(0, 0x52494646) // RIFF
  data.setUint32(4, size + 36, true)
  data.setUint32(8, 0x57415645) // WAVE
  data.setUint32(12, 0x666d7420) // fmt
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, 1, true)
  data.setUint32(24, SAMPLE_RATE, true)
  data.setUint32(28, SAMPLE_RATE * 2, true)
  data.setUint16(32, 2, true)
  data.setUint16(34, 16, true)
  data.setUint32(36, 0x64617461) // data
  data.setUint32(40, size, true)
  samples.forEach((value, i) => {
    const clamped = Math.max(-1, Math.min(1, value))
    data.setInt16(44 + i * 2, clamped * (clamped < 0 ? 32768 : 32767), true)
  })
  return buffer
}

export async function voiceRecordingBase64(recording: Blob): Promise<string> {
  const context = new AudioContext()
  try {
    const decoded = await context.decodeAudioData(await recording.arrayBuffer())
    const frames = Math.min(DICTATION_SECONDS * SAMPLE_RATE, Math.ceil(decoded.duration * SAMPLE_RATE))
    const offline = new OfflineAudioContext(1, frames, SAMPLE_RATE)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start()
    const rendered = await offline.startRendering()
    const wav = new Uint8Array(pcmMonoWav(rendered.getChannelData(0)))
    let binary = ''
    for (let offset = 0; offset < wav.length; offset += 16384) {
      binary += String.fromCharCode(...wav.subarray(offset, offset + 16384))
    }
    return btoa(binary)
  } finally {
    await context.close()
  }
}

export function localSpeechVoice(text: string, voices: SpeechSynthesisVoice[]) {
  const language = /[\u0400-\u04ff]/u.test(text) ? 'ru' : 'en'
  return voices.find((voice) => voice.localService && voice.lang.toLowerCase().split('-')[0] === language)
}

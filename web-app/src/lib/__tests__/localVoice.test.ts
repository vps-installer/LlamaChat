import { describe, expect, it } from 'vitest'
import { localSpeechVoice, pcmMonoWav } from '@/lib/localVoice'

describe('offline voice helpers', () => {
  it('encodes signed 16-bit mono audio with a valid 16 kHz WAV header', () => {
    const wav = new DataView(pcmMonoWav(Float32Array.from([-2, 0, 2])))
    expect(wav.byteLength).toBe(50)
    expect(wav.getUint32(0)).toBe(0x52494646)
    expect(wav.getUint16(22, true)).toBe(1)
    expect(wav.getUint32(24, true)).toBe(16_000)
    expect(wav.getUint16(34, true)).toBe(16)
    expect(wav.getUint32(40, true)).toBe(6)
    expect(wav.getInt16(44, true)).toBe(-32768)
    expect(wav.getInt16(46, true)).toBe(0)
    expect(wav.getInt16(48, true)).toBe(32767)
  })

  it('selects a matching local voice and skips remote voices', () => {
    const remote = { lang: 'ru-RU', localService: false } as SpeechSynthesisVoice
    const local = { lang: 'ru-RU', localService: true } as SpeechSynthesisVoice
    expect(localSpeechVoice('Привет', [remote, local])).toBe(local)
    expect(localSpeechVoice('Привет', [remote])).toBeUndefined()
    expect(localSpeechVoice('Hello', [local])).toBeUndefined()
  })
})

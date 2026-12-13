import { afterEach, expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { playNeuralLine, speechChunks } from '../neuralSpeech'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

it('strips URLs and code and keeps text within the synthesis limit', () => {
  const clean = speechChunks('## Dzień dobry! [Opis](https://example.com)\n```js\nalert(1)\n```')
  expect(clean).toEqual(['Dzień dobry! Opis'])
  const long = speechChunks('przyzwyczajenie '.repeat(120))
  expect(long.length).toBeGreaterThan(1)
  expect(long.every((part) => part.length <= 420)).toBe(true)
})

it('plays and stops the chosen voice, reusing synthesized audio', async () => {
  vi.useFakeTimers()
  vi.mocked(invoke).mockImplementation(async (command) =>
    command === 'synthesize_voice' ? new ArrayBuffer(100) : command === 'play_neural_wav' ? 100 : undefined)
  const controller = new AbortController()
  const playback = playNeuralLine('Czy mogę zapłacić kartą?', 'pl-PL-gosia', 0.85, controller.signal)
  const interrupted = expect(playback).rejects.toMatchObject({ name: 'AbortError' })
  await vi.advanceTimersByTimeAsync(1)
  controller.abort()
  await interrupted

  const replay = playNeuralLine('Czy mogę zapłacić kartą?', 'pl-PL-gosia', 0.85, new AbortController().signal)
  await vi.advanceTimersByTimeAsync(202)
  await replay
  const calls = vi.mocked(invoke).mock.calls
  expect(calls.map(([command]) => command)).toEqual([
    'synthesize_voice', 'play_neural_wav', 'stop_neural_wav', 'play_neural_wav', 'stop_neural_wav',
  ])
  expect(calls[0][1]).toMatchObject({ voice: 'pl-PL-gosia', rate: 0.85 })
  expect(calls[2][1]).toEqual({ id: (calls[1][2]?.headers as Record<string, string>)['x-llamachat-audio-id'] })
})

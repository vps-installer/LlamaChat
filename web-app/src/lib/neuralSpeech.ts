import { invoke } from '@tauri-apps/api/core'

export const neuralVoices = [
  { id: 'pl-PL-gosia', lang: 'pl-PL', name: 'Gosia' },
  { id: 'ru-RU-denis', lang: 'ru-RU', name: 'Denis' },
] as const

export type NeuralVoiceId = (typeof neuralVoices)[number]['id']

const cache = new Map<string, ArrayBuffer>()
const cacheLimit = 12 * 1024 * 1024
let cacheBytes = 0

export async function playNeuralLine(text: string, voice: NeuralVoiceId, rate: number, signal: AbortSignal) {
  signal.throwIfAborted()
  const key = JSON.stringify([voice, rate, text])
  let wav = cache.get(key)
  if (wav) {
    cache.delete(key)
    cache.set(key, wav)
  } else {
    wav = await invoke<ArrayBuffer>('synthesize_voice', { voice, text, rate })
    signal.throwIfAborted()
    if (wav.byteLength <= cacheLimit) {
      while (cacheBytes + wav.byteLength > cacheLimit) {
        const first = cache.entries().next().value
        if (!first) break
        cache.delete(first[0])
        cacheBytes -= first[1].byteLength
      }
      if (!cache.has(key)) {
        cache.set(key, wav)
        cacheBytes += wav.byteLength
      }
    }
  }

  const id = crypto.randomUUID()
  const duration = await invoke<number>('play_neural_wav', new Uint8Array(wav), {
    headers: { 'x-llamachat-audio-id': id },
  })
  try {
    signal.throwIfAborted()
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', stop)
        resolve()
      }, duration + 100)
      function stop() {
        clearTimeout(timer)
        reject(signal.reason)
      }
      signal.addEventListener('abort', stop, { once: true })
    })
  } finally {
    await invoke('stop_neural_wav', { id })
  }
}

export function speechChunks(markdown: string): string[] {
  const clean = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[#*_~`<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const chunks: string[] = []
  let current = ''
  for (const word of clean.split(' ')) {
    if (word.length > 420) continue
    if (current.length + word.length + 1 > 420) {
      chunks.push(current)
      current = ''
    }
    current = current ? `${current} ${word}` : word
    if (current.length > 60 && /[.!?…]$/u.test(word)) {
      chunks.push(current)
      current = ''
    }
  }
  if (current) chunks.push(current)
  return chunks
}

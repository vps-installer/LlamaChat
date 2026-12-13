import { neuralVoices, playNeuralLine } from './neuralSpeech'

export function findPracticeVoice(id: string) {
  if (id.startsWith('piper:')) {
    const voice = neuralVoices.find((option) => `piper:${option.id}` === id)
    return voice ? { name: voice.name, lang: voice.lang, neural: voice.id } : undefined
  }
  const voice = window.speechSynthesis?.getVoices().find((option) => option.localService && option.voiceURI === id)
  return voice ? { name: voice.name, lang: voice.lang, system: voice } : undefined
}

export function speakPracticeLine(
  text: string,
  voice: NonNullable<ReturnType<typeof findPracticeVoice>>,
  rate: number,
  signal: AbortSignal,
) {
  if (voice.neural) return playNeuralLine(text, voice.neural, rate, signal)
  return speakLessonLine(text, voice.system, rate, signal)
}

let lessonSpeaking = false

export function isLessonSpeaking() {
  return lessonSpeaking
}

export function setLessonSpeaking(active: boolean) {
  lessonSpeaking = active
}

export function speakLessonLine(text: string, voice: SpeechSynthesisVoice, rate: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const engine = window.speechSynthesis
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = rate
    function finish(error?: Error) {
      clearTimeout(timeout)
      signal.removeEventListener('abort', stop)
      utterance.onend = null
      utterance.onerror = null
      if (error) reject(error)
      else resolve()
    }
    function stop() {
      finish(new Error('Озвучка остановлена'))
      engine.cancel()
    }
    const timeout = setTimeout(stop, 90000)
    signal.addEventListener('abort', stop, { once: true })
    utterance.onend = () => finish()
    utterance.onerror = () => finish(new Error('Не удалось воспроизвести выбранный голос'))
    try {
      engine.speak(utterance)
    } catch (error) {
      finish(error instanceof Error ? error : new Error(String(error)))
    }
  })
}

export function lessonPause(seconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, seconds * 1000)
    function stop() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', stop, { once: true })
  })
}

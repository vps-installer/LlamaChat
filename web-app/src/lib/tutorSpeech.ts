import { toast } from 'sonner'
import { useLanguagePractice } from '@/hooks/useLanguagePractice'
import { findPracticeVoice, isLessonSpeaking, setLessonSpeaking, speakPracticeLine } from './lessonSpeech'
import { speechChunks } from './neuralSpeech'

let activeTutor: { threadId: string; controller: AbortController } | undefined

export function stopTutorSpeech(threadId: string) {
  if (activeTutor?.threadId === threadId) activeTutor.controller.abort()
}

export async function readTutorReply(threadId: string, text: string) {
  const { settings, tutorThreads } = useLanguagePractice.getState()
  if (!tutorThreads[threadId]) return
  const study = findPracticeVoice(settings.studyVoice)
  const translation = findPracticeVoice(settings.translationVoice)
  const chunks = speechChunks(text)
  if (!study || !chunks.length) return
  if (isLessonSpeaking() || window.speechSynthesis?.speaking || window.speechSynthesis?.pending) return
  const controller = new AbortController()
  activeTutor = { threadId, controller }
  setLessonSpeaking(true)
  const notification = toast('Озвучка преподавателя', {
    duration: Infinity,
    action: { label: 'Остановить', onClick: () => controller.abort() },
  })
  try {
    for (const chunk of chunks) {
      const voice = /\p{Script=Cyrillic}/u.test(chunk) && translation?.lang.startsWith('ru')
        ? translation : study
      await speakPracticeLine(chunk, voice, settings.rate, controller.signal)
    }
  } catch (error) {
    if (!controller.signal.aborted) toast.error(error instanceof Error ? error.message : String(error))
  } finally {
    activeTutor = undefined
    setLessonSpeaking(false)
    toast.dismiss(notification)
  }
}

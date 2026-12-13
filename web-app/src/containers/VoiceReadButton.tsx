import { useEffect, useRef, useState } from 'react'
import { IconPlayerStopFilled, IconVolume } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { useLanguagePractice } from '@/hooks/useLanguagePractice'
import { localSpeechVoice } from '@/lib/localVoice'
import { findPracticeVoice, isLessonSpeaking, setLessonSpeaking, speakPracticeLine } from '@/lib/lessonSpeech'
import { speechChunks } from '@/lib/neuralSpeech'
import { toast } from 'sonner'

export function VoiceReadButton({ text }: { text: string }) {
  const { t } = useTranslation()
  const [speaking, setSpeaking] = useState(false)
  const current = useRef<AbortController | null>(null)

  useEffect(() => {
    window.speechSynthesis?.getVoices()
    return () => current.current?.abort()
  }, [])

  if (!text.trim()) return null

  async function play() {
    if (current.current) { current.current.abort(); return }
    if (isLessonSpeaking()) { toast.info('Уже идёт озвучка'); return }
    const { chatVoice, rate } = useLanguagePractice.getState().settings
    const engine = window.speechSynthesis
    const system = engine && localSpeechVoice(text, engine.getVoices())
    const voice = chatVoice ? findPracticeVoice(chatVoice)
      : system && { name: system.name, lang: system.lang, system }
    if (!voice) {
      toast.error(t('common:localVoice.noLocalVoice'))
      return
    }
    const chunks = speechChunks(text)
    if (!chunks.length) return
    const controller = new AbortController()
    current.current = controller
    setLessonSpeaking(true)
    setSpeaking(true)
    try {
      for (const chunk of chunks) await speakPracticeLine(chunk, voice, rate, controller.signal)
    } catch (error) {
      if (!controller.signal.aborted) toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      current.current = null
      setLessonSpeaking(false)
      setSpeaking(false)
    }
  }

  const label = t(speaking ? 'common:localVoice.stopReading' : 'common:localVoice.read')
  return (
    <Button type="button" variant="ghost" size="icon-xs" title={label} aria-label={label} onClick={() => void play()}>
      {speaking ? <IconPlayerStopFilled size={16} /> : <IconVolume size={16} />}
    </Button>
  )
}

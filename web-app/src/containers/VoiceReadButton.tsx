import { useEffect, useRef, useState } from 'react'
import { IconPlayerStopFilled, IconVolume } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { localSpeechVoice } from '@/lib/localVoice'
import { isLessonSpeaking } from '@/lib/lessonSpeech'
import { toast } from 'sonner'

export function VoiceReadButton({ text }: { text: string }) {
  const { t } = useTranslation()
  const [speaking, setSpeaking] = useState(false)
  const current = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    // Ask WebView2 to load the system's voice list before the first click.
    window.speechSynthesis?.getVoices()
    return () => {
      if (current.current) window.speechSynthesis?.cancel()
    }
  }, [])

  if (!text.trim() || !window.speechSynthesis) return null

  function play() {
    const engine = window.speechSynthesis
    if (speaking) { engine.cancel(); setSpeaking(false); current.current = null; return }
    if (isLessonSpeaking()) { toast.info('Идёт озвучка языкового занятия'); return }
    const voice = localSpeechVoice(text, engine.getVoices())
    if (!voice) {
      toast.error(t('common:localVoice.noLocalVoice'))
      return
    }
    engine.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    current.current = utterance
    function finish() {
      if (current.current !== utterance) return
      current.current = null
      setSpeaking(false)
    }
    utterance.onend = finish
    utterance.onerror = finish
    setSpeaking(true)
    engine.speak(utterance)
  }

  const label = t(speaking ? 'common:localVoice.stopReading' : 'common:localVoice.read')
  return (
    <Button type="button" variant="ghost" size="icon-xs" title={label} aria-label={label} onClick={play}>
      {speaking ? <IconPlayerStopFilled size={16} /> : <IconVolume size={16} />}
    </Button>
  )
}

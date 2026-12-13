import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { IconLoader2, IconMicrophone, IconPlayerStopFilled } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { DICTATION_SECONDS, voiceRecordingBase64 } from '@/lib/localVoice'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { toast } from 'sonner'

export function VoiceInputButton({ onTranscript, onRecordStart }: {
  onTranscript: (text: string) => void
  onRecordStart?: () => void
}) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<'idle' | 'starting' | 'recording' | 'transcribing'>('idle')
  const active = useRef<MediaRecorder | null>(null)
  const alive = useRef(true)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(timer.current)
      const recorder = active.current
      if (recorder?.state === 'recording') recorder.stop()
      recorder?.stream.getTracks().forEach((track) => track.stop())
    }
  }, [])

  async function record() {
    onRecordStart?.()
    setStatus('starting')
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      active.current = recorder
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data) }
      recorder.onstop = async () => {
        clearTimeout(timer.current)
        recorder.stream.getTracks().forEach((track) => track.stop())
        active.current = null
        if (!alive.current) return
        setStatus('transcribing')
        try {
          const wavBase64 = await voiceRecordingBase64(new Blob(chunks, { type: recorder.mimeType }))
          if (!alive.current) return
          const text = await invoke<string>('transcribe_voice', { wavBase64 })
          if (!alive.current) return
          if (text.trim()) onTranscript(text.trim())
          else toast.info(t('common:localVoice.noSpeech'))
        } catch (error) {
          if (alive.current) toast.error(t('common:localVoice.recognitionFailed'), {
            description: typeof error === 'string' ? error : undefined,
          })
        } finally {
          if (alive.current) setStatus('idle')
        }
      }
      recorder.start()
      setStatus('recording')
      timer.current = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, DICTATION_SECONDS * 1000)
    } catch {
      stream?.getTracks().forEach((track) => track.stop())
      if (alive.current) {
        setStatus('idle')
        toast.error(t('common:localVoice.microphoneFailed'))
      }
    }
  }

  const recording = status === 'recording'
  const busy = status === 'starting' || status === 'transcribing'
  const label = t(recording ? 'common:localVoice.stopRecording' : busy ? 'common:localVoice.working' : 'common:localVoice.dictate')
  return (
    <Button type="button" variant={recording ? 'secondary' : 'ghost'} size="icon-sm"
      title={label} aria-label={label} disabled={busy}
      onClick={() => { if (recording) active.current?.stop(); else void record() }}>
      {recording ? <IconPlayerStopFilled size={17} /> : busy ? <IconLoader2 className="animate-spin" size={17} /> : <IconMicrophone size={18} />}
    </Button>
  )
}

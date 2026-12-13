import { useEffect, useRef, useState } from 'react'
import { Languages } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { useLanguagePractice } from '@/hooks/useLanguagePractice'
import { POLISH_STARTER, cardKey, dueVocabulary, lessonSlot, parseVocabulary, reviewCard, type VocabularyCard } from '@/lib/languagePractice'
import { lessonPause, speakLessonLine, isLessonSpeaking, setLessonSpeaking } from '@/lib/lessonSpeech'
import { VoiceInputButton } from './VoiceInputButton'

const field = 'rounded-md border bg-background px-2 py-1.5'
const fileLimit = 1024 * 1024

export function LanguagePractice() {
  const { settings, cards, setSettings, setCards } = useLanguagePractice()
  const [open, setOpen] = useState(false)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [playing, setPlaying] = useState(false)
  const [source, setSource] = useState('')
  const [quiz, setQuiz] = useState<VocabularyCard[]>([])
  const [answer, setAnswer] = useState('')
  const [revealed, setRevealed] = useState(false)
  const playback = useRef<AbortController | null>(null)

  const play = useRef(playLesson)

  async function playLesson(mode: 'lesson' | 'study' | 'translation') {
    const store = useLanguagePractice.getState()
    const { settings } = store
    const engine = window.speechSynthesis
    if (!engine || isLessonSpeaking() || engine.speaking || engine.pending) {
      toast.info('Озвучка занята или недоступна')
      return
    }
    const localVoices = engine.getVoices().filter((voice) => voice.localService)
    const study = localVoices.find((voice) => voice.voiceURI === settings.studyVoice)
    const translation = localVoices.find((voice) => voice.voiceURI === settings.translationVoice)
    if ((mode !== 'translation' && !study) || (mode !== 'study' && !translation)) {
      toast.error('Выбери установленные локальные голоса для занятия')
      return
    }
    const lesson = dueVocabulary(
      [...store.cards].sort((a, b) => (a.lastHeard ?? 0) - (b.lastHeard ?? 0)),
      Date.now(), settings.count
    )
    if (mode === 'lesson' && !lesson.length) {
      toast.info('На сегодня нет слов к повторению')
      return
    }
    const controller = new AbortController()
    playback.current = controller
    setLessonSpeaking(true)
    setPlaying(true)
    const notification = toast('Голосовое занятие', {
      duration: Infinity,
      action: { label: 'Остановить', onClick: () => controller.abort() },
    })
    const { signal } = controller
    const speak = (text: string, voice: SpeechSynthesisVoice) => speakLessonLine(text, voice, settings.rate, signal)
    try {
      if (mode === 'study' && study) await speak(store.cards[0]?.term ?? study.name, study)
      if (mode === 'translation' && translation) await speak(store.cards[0]?.translation ?? translation.name, translation)
      if (mode === 'lesson' && study && translation) {
        for (const card of lesson) {
          await speak(card.term, study)
          await lessonPause(settings.pause, signal)
          await speak(card.translation, translation)
          if (card.example) {
            await lessonPause(1, signal)
            await speak(card.example, study)
          }
          const current = useLanguagePractice.getState()
          current.setCards(current.cards.map((entry) => cardKey(entry) === cardKey(card)
            ? { ...entry, lastHeard: Date.now() } : entry))
          await lessonPause(1, signal)
        }
      }
    } catch (error) {
      if (!signal.aborted) toast.error(error instanceof Error ? error.message : 'Ошибка озвучки')
    } finally {
      playback.current = null
      setLessonSpeaking(false)
      toast.dismiss(notification)
      setPlaying(false)
    }
  }

  useEffect(() => {
    const engine = window.speechSynthesis
    const refresh = () => setVoices(engine?.getVoices().filter((voice) => voice.localService) ?? [])
    refresh()
    engine?.addEventListener('voiceschanged', refresh)
    function checkSchedule() {
      const current = useLanguagePractice.getState()
      if (!current.settings.enabled) return
      const slot = lessonSlot(new Date(), current.settings.time, current.settings.weekdaysOnly)
      if (!slot || slot === current.lastSlot) return
      current.markSlot(slot)
      void play.current('lesson')
    }
    const interval = setInterval(checkSchedule, 1000)
    return () => {
      clearInterval(interval)
      engine?.removeEventListener('voiceschanged', refresh)
      playback.current?.abort()
    }
  }, [])

  function importText(text: string) {
    try {
      if (text.length > fileLimit) throw new Error('Лимит файла — 1 МБ')
      const incoming = parseVocabulary(text)
      if (!incoming.length) throw new Error('В списке нет карточек')
      const previous = useLanguagePractice.getState().cards
      const merged = new Map(previous.map((card) => [cardKey(card), card]))
      for (const card of incoming) {
        const old = merged.get(cardKey(card))
        merged.set(cardKey(card), { ...old, ...card, example: card.example || old?.example })
      }
      if (merged.size > 2000) throw new Error('В словаре может быть до 2000 карточек')
      setCards([...merged.values()])
      setSource('')
      toast.success(`Добавлено карточек: ${merged.size - previous.length}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Ошибка импорта')
    }
  }

  function grade(remembered: boolean) {
    const card = quiz[0]
    const current = useLanguagePractice.getState()
    current.setCards(current.cards.map((entry) => cardKey(entry) === cardKey(card)
      ? reviewCard(entry, remembered, Date.now()) : entry))
    setQuiz(quiz.slice(1))
    setAnswer('')
    setRevealed(false)
    if (quiz.length === 1) toast.success('Повторение завершено')
  }

  const change = (patch: Partial<typeof settings>) => setSettings({ ...settings, ...patch })

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton onClick={() => setOpen(true)}>
            <Languages className="text-foreground/70" />
            <span>Языковые занятия</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Языковые занятия</DialogTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {(['studyVoice', 'translationVoice'] as const).map((key) => (
              <label key={key} className="grid gap-1">
                {key === 'studyVoice' ? 'Голос изучаемого языка' : 'Голос перевода'}
                <select className={field} value={settings[key]} onChange={(event) => change({ [key]: event.target.value })}>
                  <option value="">Выбери локальный голос</option>
                  {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.lang} · {voice.name}</option>)}
                </select>
              </label>
            ))}
            <label className="grid gap-1">Время по Windows
              <input className={field} type="time" value={settings.time} onChange={(e) => change({ time: e.target.value })} />
            </label>
            <label className="grid gap-1">Повтор
              <select className={field} value={settings.weekdaysOnly ? 'weekdays' : 'daily'} onChange={(e) => change({ weekdaysOnly: e.target.value === 'weekdays' })}>
                <option value="daily">Каждый день</option><option value="weekdays">По будням</option>
              </select>
            </label>
            {([
              ['count', 'Карточек за занятие', [3, 5, 10, 20]],
              ['pause', 'Пауза перед переводом (с)', [1, 2, 3, 5, 8]],
              ['rate', 'Скорость речи', [0.7, 0.85, 1, 1.15]],
            ] as const).map(([key, title, values]) => (
              <label key={key} className="grid gap-1">{title}
                <select className={field} value={settings[key]} onChange={(e) => change({ [key]: Number(e.target.value) })}>
                  {values.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            ))}
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.enabled} onChange={(e) => change({ enabled: e.target.checked })} />
              Автозапуск в открытом приложении
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={playing} onClick={() => void play.current('study')}>Проверить голос слов</Button>
            <Button variant="outline" disabled={playing} onClick={() => void play.current('translation')}>Проверить голос перевода</Button>
            {playing
              ? <Button onClick={() => playback.current?.abort()}>Остановить</Button>
              : <Button disabled={!cards.length} onClick={() => void play.current('lesson')}>Озвучить сейчас</Button>}
          </div>
          <label className="grid gap-1">Словарь · {cards.length} карточек
            <textarea className={field} rows={3} value={source} onChange={(e) => setSource(e.target.value)}
              placeholder="dzień dobry;добрый день;Dzień dobry, jak się masz?" />
          </label>
          <p className="text-muted-foreground text-sm">Слово, перевод и необязательный пример через табуляцию или точку с запятой. Файл UTF-8.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" disabled={!source.trim()} onClick={() => importText(source)}>Добавить строки</Button>
            <Button variant="outline" onClick={() => importText(POLISH_STARTER)}>Добавить 15 польских фраз</Button>
            <input aria-label="Импорт словаря" type="file" accept=".txt,.tsv,.csv" className="max-w-full text-sm"
              onChange={async (event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file) return
                if (file.size > fileLimit) { toast.error('Лимит файла — 1 МБ'); return }
                try { importText(await file.text()) } catch { toast.error('Не удалось прочитать файл') }
              }} />
          </div>
          {quiz.length ? (
            <section className="grid gap-2 rounded-md border p-3">
              <p>Как перевести «{quiz[0].translation}»?</p>
              <div className="flex items-center gap-2">
                <input aria-label="Ответ" className={`${field} min-w-0 flex-1`} value={answer} onChange={(e) => setAnswer(e.target.value)} />
                {!playing && !revealed && <VoiceInputButton onTranscript={setAnswer} />}
              </div>
              {revealed ? (
                <>
                  <p className="font-medium">{quiz[0].term}</p>
                  <div className="flex gap-2">
                    <Button onClick={() => grade(true)}>Вспомнил</Button>
                    <Button variant="outline" onClick={() => grade(false)}>Не вспомнил</Button>
                  </div>
                </>
              ) : <Button variant="outline" onClick={() => setRevealed(true)}>Показать ответ</Button>}
              <Button variant="ghost" onClick={() => { setQuiz([]); setAnswer(''); setRevealed(false) }}>Закончить повторение</Button>
            </section>
          ) : (
            <Button variant="outline" disabled={!cards.length || playing} onClick={() => {
              const due = dueVocabulary(cards, Date.now(), settings.count)
              if (due.length) setQuiz(due)
              else toast.info('На сегодня нет слов к повторению')
            }}>Проверить себя</Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

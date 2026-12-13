import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { VocabularyCard } from '@/lib/languagePractice'

type PracticeSettings = {
  enabled: boolean
  weekdaysOnly: boolean
  time: string
  count: number
  pause: number
  rate: number
  studyVoice: string
  translationVoice: string
  quizTime?: string
  tutorTime?: string
  reminderTime?: string
  reminderText?: string
  speakTutorReplies?: boolean
  sendTutorDictation?: boolean
  chatVoice?: string
  shuffle?: boolean
}

type PracticeStore = {
  settings: PracticeSettings
  cards: VocabularyCard[]
  lastSlot: string
  activitySlots: Record<string, string>
  tutorThreads: Record<string, boolean>
  markActivity: (activity: string, slot: string) => void
  tutorAutoSend: Record<string, boolean>
  addTutorThread: (id: string, speak: boolean, autoSend: boolean) => void
  setSettings: (settings: PracticeSettings) => void
  setCards: (cards: VocabularyCard[]) => void
  markSlot: (slot: string) => void
}

export const useLanguagePractice = create<PracticeStore>()(
  persist(
    (set) => ({
      settings: { enabled: false, weekdaysOnly: false, time: '09:00', count: 5, pause: 3, rate: 1, studyVoice: '', translationVoice: '' },
      cards: [],
      lastSlot: '',
      activitySlots: {},
      tutorThreads: {},
      tutorAutoSend: {},
      markActivity: (activity, slot) => set((state) => ({ activitySlots: { ...state.activitySlots, [activity]: slot } })),
      addTutorThread: (id, speak, autoSend) => set((state) => ({
        tutorThreads: { ...state.tutorThreads, [id]: speak },
        tutorAutoSend: { ...state.tutorAutoSend, [id]: autoSend },
      })),
      setSettings: (settings) => set({ settings }),
      setCards: (cards) => set({ cards }),
      markSlot: (lastSlot) => set({ lastSlot }),
    }),
    { name: 'llamachat-language-practice' }
  )
)

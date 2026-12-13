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
}

type PracticeStore = {
  settings: PracticeSettings
  cards: VocabularyCard[]
  lastSlot: string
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
      setSettings: (settings) => set({ settings }),
      setCards: (cards) => set({ cards }),
      markSlot: (lastSlot) => set({ lastSlot }),
    }),
    { name: 'llamachat-language-practice' }
  )
)

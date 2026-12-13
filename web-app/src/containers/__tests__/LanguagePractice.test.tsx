import { act, cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { useLanguagePractice } from '@/hooks/useLanguagePractice'
import { LanguagePractice } from '../LanguagePractice'

vi.mock('@/components/ui/sidebar', () => ({
  SidebarMenu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SidebarMenuItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SidebarMenuButton: ({ children }: { children: ReactNode }) => <button>{children}</button>,
}))
vi.mock('../VoiceInputButton', () => ({ VoiceInputButton: () => null }))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

afterEach(async () => {
  await act(async () => cleanup())
  useLanguagePractice.setState(useLanguagePractice.getInitialState())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('plays a scheduled lesson once in the open window and cancels during the pause', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 14, 8, 59, 59))
  const spoken: string[] = []
  vi.stubGlobal('SpeechSynthesisUtterance', class {
    constructor(public text: string) {}
    onend: (() => void) | null = null
  })
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => [
      { voiceURI: 'pl', localService: true, lang: 'pl-PL' },
      { voiceURI: 'ru', localService: true, lang: 'ru-RU' },
    ],
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    speak: (utterance: SpeechSynthesisUtterance) => {
      spoken.push(utterance.text)
      // The WebView callback is asynchronous.
      setTimeout(() => (utterance.onend as (() => void) | null)?.(), 0)
    },
    cancel: vi.fn(),
  })
  const { settings } = useLanguagePractice.getState()
  useLanguagePractice.setState({
    cards: [{ term: 'dom', translation: 'дом' }],
    settings: { ...settings, enabled: true, studyVoice: 'pl', translationVoice: 'ru' },
  })
  const view = render(<LanguagePractice />)
  await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
  expect(spoken).toEqual(['dom'])
  view.unmount()
  render(<LanguagePractice />)
  await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
  expect(spoken).toEqual(['dom'])
})

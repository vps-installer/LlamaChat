import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import TokenSpeedIndicator from '../TokenSpeedIndicator'

const settings = vi.hoisted(() => ({ showTokenSpeed: true }))
vi.mock('@/hooks/useInterfaceSettings', () => ({
  useInterfaceSettings: (select: (state: typeof settings) => boolean) => select(settings),
}))
vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ i18n: { language: 'ru' } }),
}))
afterEach(() => vi.unstubAllGlobals())

it.each([true, false])('opens and copies metrics with inline speed %s', async (show) => {
  settings.showTokenSpeed = show
  const writeText = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  render(<TokenSpeedIndicator metadata={{
    tokenSpeed: { tokenSpeed: 15.91, ttftMs: 500, contextTokens: 2048, contextLimit: 8192 },
    usage: { outputTokens: 923 }, private: 'secret',
  }} />)
  expect(Boolean(screen.queryByText('16 ток/с'))).toBe(show)
  fireEvent.click(screen.getByRole('button', { name: 'Статистика ответа' }))
  fireEvent.click(screen.getByText('Копировать статистику'))
  fireEvent.click(await screen.findByText('Ошибка. Повторить'))
  await screen.findByText('Скопировано')
  const text = writeText.mock.calls[1][0]
  expect(text).toContain('15.91 ток/с')
  expect(text).toContain('0.500 с')
  expect(text).toContain('2048 / 8192 (25.0%)')
  expect(text).toContain('Рассуждения: —')
  expect(text).not.toContain('secret')
})

it('allows old messages without timing details', () => {
  render(<TokenSpeedIndicator metadata={{ usage: { outputTokens: 3 } }} />)
  fireEvent.click(screen.getByRole('button'))
  expect(screen.getByText('3')).toBeTruthy()
})

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ChatMemory } from '../ChatMemory'

const { notes } = vi.hoisted(() => ({ notes: new Map<string, string>() }))
vi.mock('@/lib/agentWorkspace', () => ({
  listMemories: async () => [...notes.keys()],
  readMemory: async (name: string) => notes.get(name),
  rememberNote: async (name: string, text: string) => notes.set(name, text),
  writeMemory: async (name: string, text: string) => notes.set(name, text),
  deleteMemory: async (name: string) => notes.delete(name),
}))
vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

describe('long-term memory in chat', () => {
  beforeEach(() => notes.clear())

  it('saves a note explicitly, edits it after remount and asks before deleting', async () => {
    const first = render(<ChatMemory prompt="Пиши кратко" />)
    fireEvent.click(screen.getByRole('button', { name: 'common:chatMemory.title' }))
    await screen.findByText('common:chatMemory.empty')
    fireEvent.click(screen.getByRole('button', { name: 'common:chatMemory.add' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'common:chatMemory.noteName' }), {
      target: { value: 'Style' },
    })
    expect(notes.size).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'common:chatMemory.save' }))
    await screen.findByRole('button', { name: 'Style' })
    expect(notes.get('Style')).toBe('Пиши кратко')
    first.unmount()

    render(<ChatMemory prompt="" />)
    fireEvent.click(screen.getByRole('button', { name: 'common:chatMemory.title' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Style' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'common:chatMemory.note' }), {
      target: { value: 'Отвечай по-русски' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'common:chatMemory.save' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Style' }))
    fireEvent.click(await screen.findByRole('button', { name: 'common:chatMemory.delete' }))
    expect(notes.get('Style')).toBe('Отвечай по-русски')
    fireEvent.click(screen.getByRole('button', { name: 'common:chatMemory.confirmDelete' }))
    await screen.findByText('common:chatMemory.empty')
    expect(notes.size).toBe(0)
  })
})

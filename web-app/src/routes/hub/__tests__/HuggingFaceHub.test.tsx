import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HuggingFaceHub } from '../-HuggingFaceHub'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }))
vi.mock('@/containers/HeaderPage', () => ({ default: 'header' }))
vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  navigate.mockClear()
})

describe('Hub without the Jan catalog', () => {
  it('displays the default list and opens the existing download details', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([{ id: 'owner/test-GGUF' }])))
    render(<HuggingFaceHub />)

    fireEvent.click(await screen.findByRole('button', { name: 'owner/test-GGUF' }))
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({
      params: { modelId: 'test-GGUF' },
      search: { repo: 'owner/test-GGUF' },
    }))
  })

  it('shows an offline state and still accepts a direct repository URL', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    render(<HuggingFaceHub />)

    expect(await screen.findByText('hub:catalogUnavailable')).toBeTruthy()
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'https://huggingface.co/owner/test-GGUF' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'owner/test-GGUF' }))
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({
      search: { repo: 'owner/test-GGUF' },
    }))
  })
})

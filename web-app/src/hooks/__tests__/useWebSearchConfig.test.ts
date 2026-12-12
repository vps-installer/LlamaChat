import { expect, it, vi } from 'vitest'
import { useWebSearchConfig } from '../useWebSearchConfig'

vi.mock('@/hooks/useServiceHub', () => ({
  getServiceHub: () => ({ core: () => ({ invoke: async () => null }) }),
}))
vi.mock('@/lib/backendStorage', () => ({
  backendStorage: {
    getItem: () => JSON.stringify({
      version: 0,
      state: { webSearchEnabled: true, searchProvider: 'searxng', endpoints: { searxng: 'http://localhost:8100' } },
    }),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  },
}))

it('starts offline even with an old enabled setting and preserves provider preferences', async () => {
  expect(useWebSearchConfig.getState().webSearchEnabled).toBe(false)
  await useWebSearchConfig.persist.rehydrate()
  const state = useWebSearchConfig.getState()
  expect(state.webSearchEnabled).toBe(false)
  expect(state.searchProvider).toBe('searxng')
  expect(state.endpoints.searxng).toBe('http://localhost:8100')
  state.setWebSearchEnabled(true)
  expect(useWebSearchConfig.getState().webSearchEnabled).toBe(true)
  const saved = useWebSearchConfig.persist.getOptions().partialize!(useWebSearchConfig.getState())
  expect(saved).not.toHaveProperty('webSearchEnabled')
  state.setWebSearchEnabled(false)
  expect(useWebSearchConfig.getState().webSearchEnabled).toBe(false)
})

import { describe, expect, it, vi } from 'vitest'
import { TauriUpdaterService } from '../tauri'

describe('LlamaChat local updates', () => {
  it('does not contact an upstream release feed', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    try {
      expect(await new TauriUpdaterService().check()).toBeNull()
      expect(fetch).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

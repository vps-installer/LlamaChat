import { afterEach, describe, expect, it, vi } from 'vitest'
import { huggingFaceRepoId, listGgufRepos } from '../-huggingFaceCatalog'

afterEach(() => vi.unstubAllGlobals())

describe('Hugging Face GGUF catalog', () => {
  it('accepts repository IDs and model links', () => {
    expect(huggingFaceRepoId('owner/model-GGUF')).toBe('owner/model-GGUF')
    expect(huggingFaceRepoId('https://huggingface.co/owner/model-GGUF/tree/main'))
      .toBe('owner/model-GGUF')
    expect(huggingFaceRepoId('https://example.com/owner/model')).toBeUndefined()
    expect(huggingFaceRepoId('owner/..')).toBeUndefined()
    expect(huggingFaceRepoId('Gemma 4')).toBeUndefined()
  })

  it('loads public GGUF repositories with optional search and no credentials', async () => {
    const fetch = vi.fn(async () => Response.json([
      { id: 'owner/model-GGUF', downloads: 123 },
      { id: 'https://other.example/model' },
      { id: 'owner/..' },
      null,
    ]))
    vi.stubGlobal('fetch', fetch)
    const { signal } = new AbortController()

    await expect(listGgufRepos('', 'downloads', signal))
      .resolves.toEqual([{ id: 'owner/model-GGUF', downloads: 123 }])
    await listGgufRepos('Gemma 4', 'createdAt', signal)
    expect(fetch).toHaveBeenLastCalledWith(
      new URL('https://huggingface.co/api/models?filter=gguf&limit=24&sort=createdAt&direction=-1&search=Gemma+4'),
      { signal }
    )
  })

  it('surfaces an unavailable catalog instead of treating it as empty', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })))
    await expect(listGgufRepos('', 'downloads', new AbortController().signal))
      .rejects.toThrow('HTTP 503')
  })
})

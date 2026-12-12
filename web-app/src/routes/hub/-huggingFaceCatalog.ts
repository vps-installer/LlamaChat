const repoPattern = /^[\w.-]+\/[\w.-]+$/
const invalidSegment = /(^|\/)\.{1,2}(\/|$)/

export function huggingFaceRepoId(input: string): string | undefined {
  const cleaned = input.trim().replace(/\/$/, '')
  let repo = cleaned
  if (/^(https?:\/\/|huggingface\.co\/)/i.test(cleaned)) {
    try {
      const url = new URL(cleaned.includes('://') ? cleaned : `https://${cleaned}`)
      if (url.origin !== 'https://huggingface.co' || url.username || url.password) return
      repo = url.pathname.slice(1).split('/').slice(0, 2).join('/')
    } catch {
      return
    }
  }
  return repoPattern.test(repo) && !invalidSegment.test(repo) ? repo : undefined
}

type HubRepo = { id: string; downloads?: number }

export async function listGgufRepos(
  query: string,
  sort: 'downloads' | 'createdAt',
  signal: AbortSignal
): Promise<HubRepo[]> {
  const url = new URL('https://huggingface.co/api/models')
  url.search = new URLSearchParams({
    filter: 'gguf',
    limit: '24',
    sort,
    direction: '-1',
  }).toString()
  if (query.trim()) url.searchParams.set('search', query.trim())

  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Hugging Face HTTP ${response.status}`)
  const entries: unknown = await response.json()
  if (!Array.isArray(entries)) throw new Error('Invalid Hugging Face model list')

  return entries.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== 'object' || !('id' in entry) || typeof entry.id !== 'string'
      || huggingFaceRepoId(entry.id) !== entry.id) return []
    return [{
      id: entry.id,
      downloads: 'downloads' in entry && typeof entry.downloads === 'number'
        ? entry.downloads
        : undefined,
    }]
  })
}

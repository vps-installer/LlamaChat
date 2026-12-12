import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { route } from '@/constants/routes'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import HeaderPage from '@/containers/HeaderPage'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { huggingFaceRepoId, listGgufRepos } from './-huggingFaceCatalog'

type Result = Awaited<ReturnType<typeof listGgufRepos>>

export function HuggingFaceHub() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'downloads' | 'createdAt'>('downloads')
  const [repos, setRepos] = useState<Result>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const exactRepo = huggingFaceRepoId(query)

  useEffect(() => {
    if (exactRepo) return
    const controller = new AbortController()
    setLoading(true)
    setFailed(false)
    setRepos([])
    const timer = setTimeout(async () => {
      try {
        const result = await listGgufRepos(query, sort, controller.signal)
        if (!controller.signal.aborted) setRepos(result)
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, query.trim() ? 350 : 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, sort, attempt, exactRepo])

  function openRepo(repo: string) {
    navigate({
      to: route.hub.model,
      params: { modelId: repo.split('/')[1] },
      search: { repo },
    })
  }

  return (
    <div className="flex h-svh min-h-0 flex-col">
      <HeaderPage>
        <div className="flex h-10 items-center text-sm font-medium">Hugging Face</div>
      </HeaderPage>
      <main className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-3xl space-y-4">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (exactRepo) openRepo(exactRepo)
              else setAttempt((previous) => previous + 1)
            }}
          >
            <Input
              className="min-w-52 flex-1"
              aria-label={t('hub:ggufSearch')}
              placeholder={t('hub:ggufSearch')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Button type="submit" variant="outline">{t('hub:openOrSearch')}</Button>
          </form>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{t('hub:ggufHint')}</p>
            <select
              className="rounded-md border bg-background px-2 py-1 text-sm"
              aria-label={t('hub:sortModels')}
              value={sort}
              onChange={(event) => setSort(event.target.value === 'createdAt' ? 'createdAt' : 'downloads')}
            >
              <option value="downloads">{t('hub:sortMostDownloaded')}</option>
              <option value="createdAt">{t('hub:sortNewest')}</option>
            </select>
          </div>
          {exactRepo ? (
            <Button type="button" variant="outline" onClick={() => openRepo(exactRepo)}>
              {exactRepo}
            </Button>
          ) : loading ? (
            <p role="status" className="text-sm text-muted-foreground">{t('hub:loadingModels')}</p>
          ) : failed ? (
            <div className="space-y-2" role="status">
              <p className="text-sm text-muted-foreground">{t('hub:catalogUnavailable')}</p>
              <Button variant="outline" onClick={() => setAttempt((previous) => previous + 1)}>
                {t('hub:retryCatalog')}
              </Button>
            </div>
          ) : repos.length === 0 ? (
            <p role="status" className="text-sm text-muted-foreground">{t('hub:noModels')}</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {repos.map(({ id, downloads }) => (
                <li key={id}>
                  <button
                    type="button"
                    className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-accent focus-visible:bg-accent"
                    onClick={() => openRepo(id)}
                  >
                    <span className="min-w-0 break-all text-sm font-medium">{id}</span>
                    {downloads !== undefined && (
                      <span className="text-xs text-muted-foreground">
                        {downloads.toLocaleString()} {t('hub:downloads')}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  )
}

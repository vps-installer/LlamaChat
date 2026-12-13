import { useState } from 'react'
import { IconBookmark } from '@tabler/icons-react'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { deleteMemory, listMemories, readMemory, rememberNote, writeMemory } from '@/lib/agentWorkspace'

type Draft = { original?: string; title: string; text: string }

export function ChatMemory({ prompt }: { prompt: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [notes, setNotes] = useState<string[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(false)
    try {
      await action()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  function edit(note: Draft | null) {
    setDraft(note)
    setConfirmDelete(false)
  }

  function refresh() {
    return listMemories().then(setNotes)
  }

  function save() {
    if (!draft?.title.trim() || !draft.text.trim() || busy) return
    void run(async () => {
      if (draft.original) await writeMemory(draft.original, draft.text.trim())
      else await rememberNote(draft.title, draft.text.trim())
      edit(null)
      await refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (busy) return
      setOpen(value)
      edit(null)
      setError(false)
      if (value) void run(refresh)
    }}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm"
          aria-label={t('common:chatMemory.title')} title={t('common:chatMemory.title')}>
          <IconBookmark size={18} />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('common:chatMemory.title')}</DialogTitle>
          <DialogDescription>{t('common:chatMemory.hint')}</DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{t('common:chatMemory.failed')}</p>}
        {draft ? (
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); save() }}>
            <Input required maxLength={60} value={draft.title} disabled={busy || !!draft.original}
              aria-label={t('common:chatMemory.noteName')} placeholder={t('common:chatMemory.noteName')}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
            <textarea required maxLength={1500} rows={6} value={draft.text} disabled={busy}
              aria-label={t('common:chatMemory.note')} placeholder={t('common:chatMemory.note')}
              className="w-full rounded-md border bg-background p-2 text-sm"
              onChange={(event) => setDraft({ ...draft, text: event.target.value })} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !draft.title.trim() || !draft.text.trim()}>
                {t('common:chatMemory.save')}
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => edit(null)}>
                {t('common:chatMemory.back')}
              </Button>
              {draft.original && (
                <Button type="button" variant="destructive" disabled={busy} onClick={() => {
                  if (!confirmDelete) { setConfirmDelete(true); return }
                  const original = draft.original!
                  void run(async () => {
                    await deleteMemory(original)
                    edit(null)
                    await refresh()
                  })
                }}>
                  {t(confirmDelete ? 'common:chatMemory.confirmDelete' : 'common:chatMemory.delete')}
                </Button>
              )}
            </div>
          </form>
        ) : (
          <>
            <Button type="button" variant="outline" disabled={busy}
              onClick={() => edit({ title: '', text: prompt.trim().slice(0, 1500) })}>
              {t('common:chatMemory.add')}
            </Button>
            {!busy && notes.length === 0 && <p className="text-sm text-muted-foreground">{t('common:chatMemory.empty')}</p>}
            <ul className="space-y-1">
              {notes.map((name) => (
                <li key={name}>
                  <Button type="button" variant="ghost" disabled={busy} className="w-full justify-start"
                    onClick={() => void run(async () => edit({ original: name, title: name, text: await readMemory(name) }))}>
                    {name}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

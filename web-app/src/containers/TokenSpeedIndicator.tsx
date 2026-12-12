import { useTranslation } from '@/i18n/react-i18next-compat'
import { memo, useState } from 'react'
import { toNumber } from '@/utils/number'
import { Copy, Gauge } from 'lucide-react'
import { useInterfaceSettings } from '@/hooks/useInterfaceSettings'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

import type { StepMetadata, TokenSpeedMeta } from '@/lib/stepMetadata'

interface TokenSpeedIndicatorProps {
  metadata?: Record<string, unknown>
  streaming?: boolean
}

export const TokenSpeedIndicator = memo(
  ({ metadata, streaming }: TokenSpeedIndicatorProps) => {
    const [copyState, setCopyState] = useState<'idle' | 'done' | 'error'>(
      'idle'
    )
    const russian = useTranslation().i18n?.language === 'ru'
    const showTokenSpeed = useInterfaceSettings((s) => s.showTokenSpeed)

    const nonStreamingAssistantParam =
      typeof metadata?.assistant === 'object' &&
      metadata?.assistant !== null &&
      'parameters' in metadata.assistant
        ? (metadata.assistant as { parameters?: { stream?: boolean } })
            .parameters?.stream === false
        : undefined

    if (nonStreamingAssistantParam) return null
    if (streaming) return null

    const persisted = metadata?.tokenSpeed as TokenSpeedMeta | undefined
    const usage = metadata?.usage as StepMetadata['usage'] | undefined
    const rawSpeed = toNumber(persisted?.tokenSpeed ?? 0)
    const displaySpeed = Math.round(rawSpeed)
    const displayTokenCount = usage?.outputTokens ?? persisted?.tokenCount ?? 0
    const promptSpeed = persisted?.promptSpeed

    if (displaySpeed === 0 && displayTokenCount === 0) return null

    const label = (ru: string, en: string) => (russian ? ru : en)
    const unit = label('ток/с', 'tokens/sec')
    const title = label('Статистика ответа', 'Response statistics')
    const seconds = (ms?: number) =>
      ms == null ? '—' : (ms / 1000).toFixed(3) + label(' с', ' s')
    const rate = (n?: number) => (n && n > 0 ? n.toFixed(2) + ' ' + unit : '—')
    const used = persisted?.contextTokens
    const limit = persisted?.contextLimit
    const rows: [string, string | number][] = [
      [label('Генерация', 'Generation'), rate(rawSpeed)],
      [label('Обработка запроса', 'Prompt processing'), rate(promptSpeed)],
      [
        label('Первый токен (TTFT)', 'First token (TTFT)'),
        seconds(persisted?.ttftMs),
      ],
      [label('Полное время', 'Total time'), seconds(persisted?.elapsedMs)],
      [label('Входные токены', 'Input tokens'), usage?.inputTokens ?? '—'],
      [label('Выходные токены', 'Output tokens'), displayTokenCount],
      [label('Рассуждения', 'Reasoning tokens'), usage?.reasoningTokens ?? '—'],
      [label('Текст ответа', 'Answer tokens'), usage?.answerTokens ?? '—'],
      [
        label('Контекст', 'Context'),
        used != null && limit
          ? `${used} / ${limit} (${((100 * used) / limit).toFixed(1)}%)`
          : '—',
      ],
    ]
    if (persisted?.modelId)
      rows.unshift([label('Модель', 'Model'), persisted.modelId])

    const copy = async () => {
      try {
        await navigator.clipboard.writeText(
          rows.map(([key, value]) => `${key}: ${value}`).join('\n')
        )
        setCopyState('done')
      } catch {
        setCopyState('error')
      }
    }

    return (
      <Popover onOpenChange={() => setCopyState('idle')}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={title}
            title={title}
            className="flex items-center gap-1 text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
          >
            <Gauge size={16} />
            {showTokenSpeed && displaySpeed > 0 && (
              <span>
                {displaySpeed} {unit}
              </span>
            )}
            {showTokenSpeed && displayTokenCount > 0 && (
              <span>
                ({displayTokenCount} {label('ток.', 'tokens')})
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={title}
          align="start"
          collisionPadding={8}
          className="w-80 max-w-[calc(100vw-16px)] max-h-[var(--radix-popover-content-available-height)] overflow-auto p-3 text-xs"
        >
          <h3 className="mb-2 text-sm font-medium">{title}</h3>
          <dl className="space-y-1.5 select-text">
            {rows.map(([key, value]) => (
              <div
                key={key}
                className="flex items-baseline justify-between gap-3"
              >
                <dt className="shrink-0 text-muted-foreground">{key}</dt>
                <dd className="text-right font-mono break-all">{value}</dd>
              </div>
            ))}
          </dl>
          <button
            type="button"
            onClick={copy}
            aria-live="polite"
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border p-2 hover:bg-muted"
          >
            <Copy size={14} />
            {copyState === 'done'
              ? label('Скопировано', 'Copied')
              : copyState === 'error'
                ? label('Ошибка. Повторить', 'Copy failed. Retry')
                : label('Копировать статистику', 'Copy statistics')}
          </button>
        </PopoverContent>
      </Popover>
    )
  }
)

export default TokenSpeedIndicator

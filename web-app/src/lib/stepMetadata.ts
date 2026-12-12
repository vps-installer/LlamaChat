import type { LanguageModelUsage } from 'ai'

/** The speed block the transcript's token-speed popover reads. */
export type TokenSpeedMeta = {
  tokenSpeed: number
  promptSpeed?: number
  tokenCount: number
  durationMs: number
  ttftMs?: number
  elapsedMs?: number
  contextLimit?: number
  contextTokens?: number
  modelId?: string
}

/** What a finished step leaves on its message, as `MessageItem` reads it. */
export type StepMetadata = {
  finishReason?: string
  usage: {
    inputTokens?: number
    reasoningTokens?: number
    answerTokens?: number
    outputTokens: number
    totalTokens: number
  }
  tokenSpeed: TokenSpeedMeta
}

type StreamPart = {
  type: string
  providerMetadata?: unknown
  totalUsage?: unknown
  usage?: unknown
  text?: string
  finishReason?: unknown
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Shared chat/subagent finish metadata. Prefer engine timings; otherwise measure
 * from the first content part to exclude prompt processing.
 */
export function createStepMetadata({
  requestStartedAt = Date.now(),
  contextLimit,
  modelId,
}: {
  requestStartedAt?: number
  contextLimit?: number
  modelId?: string
} = {}) {
  let firstTokenAt: number | undefined
  let lastUsage: LanguageModelUsage | undefined
  let sawReasoning = false
  let sawTool = false
  let startedAt: number | undefined
  let tokensPerSecond = 0
  let promptPerSecond = 0

  return {
    /** Feed the parts the AI SDK hands `messageMetadata`; returns the metadata
     * once the step finishes, and `undefined` for every other part. */
    onPart(part: StreamPart): StepMetadata | undefined {
      if (part.type === 'reasoning-delta' && part.text) sawReasoning = true
      if (part.type === 'tool-call') sawTool = true
      if (
        firstTokenAt === undefined &&
        part.text &&
        (part.type === 'text-delta' || part.type === 'reasoning-delta')
      ) {
        firstTokenAt = Date.now()
      }
      const startsContent =
        part.type === 'text-start' || part.type === 'reasoning-start'
      if (startedAt === undefined && startsContent) startedAt = Date.now()

      if (part.type === 'finish-step') {
        lastUsage = part.usage as LanguageModelUsage | undefined
        const timings = (
          part.providerMetadata as
            | { providerMetadata?: Record<string, unknown> }
            | undefined
        )?.providerMetadata
        tokensPerSecond = (timings?.tokensPerSecond as number) || 0
        promptPerSecond = (timings?.promptPerSecond as number) || 0
        return undefined
      }

      if (part.type !== 'finish') return undefined

      const usage = part.totalUsage as LanguageModelUsage | undefined
      const now = Date.now()
      const durationMs = startedAt === undefined ? 0 : now - startedAt
      const outputTokens = usage?.outputTokens ?? 0
      const inputTokens = usage?.inputTokens

      // The SDK sums all steps and drops raw usage. Only the last step
      // describes the context window and the final reply.
      const last = lastUsage ?? usage
      const raw = last?.raw as
        | { completion_tokens_details?: { reasoning_tokens?: number } }
        | undefined
      const reported = raw?.completion_tokens_details?.reasoning_tokens
      const reasoning =
        reported ??
        last?.outputTokenDetails?.reasoningTokens ??
        last?.reasoningTokens
      // OpenAI-compatible adapters synthesize zero when no breakdown was sent.
      const reasoningTokens =
        reasoning !== undefined &&
        reasoning >= 0 &&
        reasoning <= (last?.outputTokens ?? 0) &&
        (reasoning > 0 || (reported === 0 && !sawReasoning))
          ? reasoning
          : undefined
      const answerTokens =
        sawTool || last?.outputTokens == null
          ? undefined
          : reasoningTokens !== undefined
            ? last.outputTokens - reasoningTokens
            : !sawReasoning
              ? last.outputTokens
              : undefined
      const contextTokens =
        last?.inputTokens != null && last.outputTokens != null
          ? last.inputTokens + last.outputTokens
          : undefined

      let tokenSpeed = 0
      if (durationMs > 0 && outputTokens > 0) {
        tokenSpeed =
          tokensPerSecond > 0
            ? tokensPerSecond
            : outputTokens / (durationMs / 1000)
      }

      return {
        finishReason: part.finishReason as string | undefined,
        usage: {
          inputTokens,
          reasoningTokens,
          answerTokens,
          outputTokens,
          totalTokens: usage?.totalTokens ?? (inputTokens ?? 0) + outputTokens,
        },
        tokenSpeed: {
          tokenSpeed: round2(tokenSpeed),
          promptSpeed: promptPerSecond ? round2(promptPerSecond) : undefined,
          tokenCount: outputTokens,
          durationMs,
          modelId,
          elapsedMs: now - requestStartedAt,
          ttftMs:
            firstTokenAt === undefined
              ? undefined
              : firstTokenAt - requestStartedAt,
          contextTokens,
          contextLimit:
            contextLimit && Number.isFinite(contextLimit) && contextLimit > 0
              ? contextLimit
              : undefined,
        },
      }
    },
  }
}

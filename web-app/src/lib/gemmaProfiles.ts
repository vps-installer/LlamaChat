const defaults = {
  temperature: 0.6,
  top_p: 0.95,
  top_k: 40,
  min_p: 0.05,
  repeat_penalty: 1,
  presence_penalty: 0,
  frequency_penalty: 0,
  seed: 42,
  mirostat: 0,
  dry_multiplier: 0,
  max_output_tokens: 4096,
  max_context_tokens: 8192,
}

export const gemmaProfiles = [
  {
    id: 'llamachat-fast',
    name: 'Fast',
    avatar: '⚡',
    quant: 'Q4_0 / QAT',
    thinking: true,
  },
  {
    id: 'llamachat-direct',
    name: 'Direct',
    avatar: '💬',
    quant: 'Q4_0 / QAT',
    thinking: false,
  },
  {
    id: 'llamachat-precision',
    name: 'Precision Q6',
    avatar: '🎯',
    quant: 'Q6_K',
    thinking: true,
  },
]

export function profileFor(id?: string) {
  return gemmaProfiles.find((p) => p.id === id)
}

export function isGemmaE4B(model?: Pick<Model, 'id' | 'name'> | null) {
  return [model?.id, model?.name].some((name) => /gemma.*e4b/i.test(name ?? ''))
}

export function profilesForModel(model: Pick<Model, 'id' | 'name' | 'quant_type'>) {
  if (!isGemmaE4B(model)) return []
  const quant = model.quant_type ?? `${model.id} ${model.name ?? ''}`
  if (/(?:^|[^a-z0-9])q6_k(?![a-z0-9])/i.test(quant)) return gemmaProfiles.slice(2)
  if (/(?:^|[^a-z0-9])(?:qat|q4_0)(?![a-z0-9])/i.test(quant))
    return gemmaProfiles.slice(0, 2)
  return []
}

export const builtInAssistants: Assistant[] = gemmaProfiles.map((p, index) => ({
  id: p.id,
  name: p.name,
  avatar: p.avatar,
  created_at: 1747029866 - index,
  description: `Gemma 4 E4B · ${p.quant} · ${p.thinking ? 'Thinking on' : 'Thinking off'}`,
  instructions:
    'Answer in the language of the user unless asked otherwise. Give a clear, accurate answer. State uncertainty when relevant.\nCurrent date: {{current_date}}',
  parameters: {
    ...defaults,
    ...(!p.thinking ? { thinking_budget_tokens: 0 } : {}),
  },
}))

export function withProfiles(saved: Assistant[], jan: Assistant) {
  const legacy = {
    temperature: 0.7,
    top_p: 0.8,
    top_k: 20,
    repeat_penalty: 1.12,
  }
  const custom = saved.filter((a) => {
    if (
      a.id !== 'jan' ||
      a.name !== jan.name ||
      a.avatar !== jan.avatar ||
      a.description?.replaceAll('’', "'") !== jan.description ||
      a.instructions !== jan.instructions
    )
      return true
    const entries = Object.entries(a.parameters ?? {})
    return (
      entries.length !== 0 &&
      (entries.length !== 4 ||
        entries.some(
          ([key, value]) => legacy[key as keyof typeof legacy] !== value
        ))
    )
  })
  return [
    ...builtInAssistants.map((p) => custom.find((a) => a.id === p.id) ?? p),
    ...custom.filter((a) => !profileFor(a.id)),
  ]
}

export function profileReasoning(assistant?: Assistant) {
  const profile = profileFor(assistant?.id)
  if (!profile) return undefined
  const setting = assistant?.parameters?.profile_reasoning
  if (setting === 'on' || setting === 'off' || setting === 'auto')
    return setting
  return profile.thinking ? 'on' : 'off'
}

export function modelForProfile(
  id: string,
  models: Model[],
  selected?: string
) {
  const matches = models.filter(
    (m) => !m.embedding && profilesForModel(m).some((p) => p.id === id)
  )
  return matches.find((m) => m.id === selected) ?? matches[0]
}

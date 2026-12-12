import { describe, it, expect } from 'vitest'
import { builtInAssistants, modelForProfile, profileReasoning, profilesForModel, withProfiles } from '../gemmaProfiles'
import { useAssistant } from '@/hooks/useAssistant'

describe('Gemma profiles', () => {
  const q4 = { id: 'gemma-4-E4B_q4_0-it.gguf' }
  const q6 = { id: 'gemma-4-E4B-it-Q6_K.gguf' }
  it.each([
    [0, q4, 'on'], [1, q4, 'off'], [2, q6, 'on'],
  ] as const)('binds profile %i to the right file and settings', (i, model, mode) => {
    const a = builtInAssistants[i]
    expect(modelForProfile(a.id, [q6, q4])).toBe(model)
    expect(profileReasoning(a)).toBe(mode)
    expect(a.parameters).toMatchObject({
      temperature: 0.6, top_p: 0.95, top_k: 40, min_p: 0.05, repeat_penalty: 1,
      max_output_tokens: 4096, max_context_tokens: 8192, seed: 42, mirostat: 0,
      presence_penalty: 0, frequency_penalty: 0, dry_multiplier: 0,
    })
    expect(a.parameters.thinking_budget_tokens).toBe(i === 1 ? 0 : undefined)
  })
  it('does not silently substitute Q4 for missing Q6', () => {
    expect(modelForProfile(builtInAssistants[2].id, [q4])).toBeUndefined()
  })
  it('keeps saved edits across repeated loads and excludes only a stock Jan', () => {
    const jan = { ...builtInAssistants[0], id: 'jan', name: 'Jan', parameters: {
      temperature: 0.7, top_p: 0.8, top_k: 20, repeat_penalty: 1.12,
    }}
    const edited = { ...builtInAssistants[1], parameters: { temperature: 0.2 } }
    const list = withProfiles([jan, edited], jan)
    expect(list).toHaveLength(3)
    expect(withProfiles(list, jan)).toEqual(list)
    expect(list[1]).toBe(edited)
    const custom = { ...jan, instructions: 'Custom prompt' }
    expect(withProfiles([custom], jan)).toContain(custom)
  })
  it('resolves a legacy default to Fast', () => {
    localStorage.setItem('default-assistant-id', 'jan')
    try {
      useAssistant.getState().setAssistants([])
      expect(useAssistant.getState().currentAssistant?.name).toBe('Fast')
    } finally {
      localStorage.removeItem('default-assistant-id')
    }
  })
})

describe('Gemma profile selection', () => {
  it('selects Precision from the model quantization when the ID omits it', () => {
    const model = { id: 'Gemma-4-E4B', quant_type: 'Q6_K' }
    expect(modelForProfile('llamachat-precision', [model])).toBe(model)
    expect(profilesForModel(model).map((profile) => profile.name)).toEqual([
      'Precision Q6',
    ])
  })

  it('does not assume any quantization when the model information omits it', () => {
    expect(profilesForModel({ id: 'Gemma-4-E4B' })).toEqual([])
  })
})

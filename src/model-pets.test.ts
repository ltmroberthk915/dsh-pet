import { describe, expect, it } from 'vitest'
import { modelPetId, PET_MODEL_RULES } from './model-pets.ts'
import { effectiveFps, tickFps, DEFAULT_RUN_FPS_CEILING, DEFAULT_RUN_FPS_FLOOR } from './animation.ts'

describe('model -> pet mapping', () => {
  it('maps every bundled vendor to its own character', () => {
    const cases: [string, string][] = [
      ['gemini-2.5-pro', 'gemini'],
      ['gemini-1.5-flash', 'gemini'],
      ['kimi-k2', 'kimi'],
      ['moonshot-v1', 'kimi'],
      ['gpt-5', 'chatgpt'],
      ['gpt-4o-mini', 'chatgpt'],
      ['codex-mini-latest', 'chatgpt'],
      ['qwen-max', 'qwen'],
      ['qwq-32b', 'qwq'],
      ['glm-4.6', 'glm'],
      ['doubao-pro', 'doubao'],
      ['hunyuan-turbo', 'yuanbao'],
      ['ernie-4', 'ernie'],
      ['minimax-abab', 'minimax'],
      ['nemotron-70b', 'nvidia'],
      // GitHub Copilot's own model ids carry the vendor name; Cohere's
      // `command-r` is a different vendor and deliberately does not match.
      ['copilot-gpt-4o', 'copilot'],
      ['github-copilot-chat', 'copilot'],
      ['grok-4', 'grok'],
      // The vendor this harness is named after: no sister upstream, so the
      // original fat fish covers it.
      ['deepseek-v4.1-flash', 'whale-fish'],
      ['deepseek-chat', 'whale-fish'],
    ]
    for (const [model, expected] of cases) {
      expect(modelPetId(model), model).toBe(expected)
    }
  })

  it('prefers the Claude family variants over the parent vendor token', () => {
    expect(modelPetId('claude-opus-4')).toBe('claude-opus')
    expect(modelPetId('claude-3-5-haiku')).toBe('claude-fish')
    expect(modelPetId('claude-sonnet-4')).toBe('claude')
    expect(modelPetId('anthropic/claude-sonnet-4')).toBe('claude')
  })

  it('recognises the bare OpenAI o-series without matching random words', () => {
    expect(modelPetId('o3')).toBe('chatgpt')
    expect(modelPetId('o4-mini')).toBe('chatgpt')
    // "pro" / "foo3" must not be read as an o-series model.
    expect(modelPetId('pro')).toBeUndefined()
    expect(modelPetId('foo3')).toBeUndefined()
  })

  it('falls back to the provider only when the model is unknown', () => {
    expect(modelPetId('some-proxy-model', 'anthropic')).toBe('claude')
    expect(modelPetId('some-proxy-model', 'deepseek')).toBe('whale-fish')
    // The model wins: a proxy provider must not override a known model.
    expect(modelPetId('gemini-2.5-pro', 'anthropic')).toBe('gemini')
  })

  it('returns undefined for unknown vendors so the caller can fall back', () => {
    expect(modelPetId('totally-unknown')).toBeUndefined()
    expect(modelPetId('')).toBeUndefined()
    expect(modelPetId(undefined)).toBeUndefined()
    expect(modelPetId(null, null)).toBeUndefined()
  })

  it('keeps every rule resolvable to a distinct pet id', () => {
    const ids = new Set<string>()
    for (const rule of PET_MODEL_RULES) {
      expect(rule.match.length).toBeGreaterThan(0)
      expect(ids.has(rule.petId), `duplicate petId ${rule.petId}`).toBe(false)
      ids.add(rule.petId)
    }
    // Every bundled character with a vendor identity must be reachable.
    expect(ids.size).toBeGreaterThanOrEqual(17)
  })
})

describe('running FPS guards', () => {
  const tick = { animationMode: 'tick' as const, animationTickSlope: 1, animationTickIntercept: -60 }

  it('clamps the request to what a display can present', () => {
    // Without a ceiling the formula asks for 114 fps at 174 tok/s.
    expect(tickFps(174, 1, -60)).toBeCloseTo(114, 5)
    expect(effectiveFps({ ...tick, animationRunFpsCeiling: DEFAULT_RUN_FPS_CEILING }, 174))
      .toBe(DEFAULT_RUN_FPS_CEILING)
    // A very fast stream cannot push past the ceiling either.
    expect(effectiveFps({ ...tick, animationRunFpsCeiling: DEFAULT_RUN_FPS_CEILING }, 5000))
      .toBe(DEFAULT_RUN_FPS_CEILING)
  })

  it('lifts the 1 fps floor so a long run track does not look frozen', () => {
    // At low tok/s the formula clamps to 1, which would take 61 s per loop on
    // the fat fish. The floor keeps it visibly moving.
    expect(tickFps(20, 1, -60)).toBe(1)
    expect(effectiveFps({ ...tick, animationRunFpsFloor: DEFAULT_RUN_FPS_FLOOR }, 20))
      .toBe(DEFAULT_RUN_FPS_FLOOR)
  })

  it('leaves the curve untouched in the middle', () => {
    const guarded = { ...tick, animationRunFpsCeiling: 60, animationRunFpsFloor: 8 }
    for (const tps of [70, 80, 100, 120]) {
      const raw = tickFps(tps, 1, -60)
      expect(effectiveFps(guarded, tps)).toBe(Math.min(60, Math.max(8, raw)))
    }
  })

  it('treats zero as "no guard" so the guards stay optional', () => {
    expect(effectiveFps({ ...tick, animationRunFpsCeiling: 0, animationRunFpsFloor: 0 }, 174))
      .toBeCloseTo(114, 5)
  })

  it('still honours the user run limit on top of the guards', () => {
    // The limit is an additional user-facing cap and must keep winning.
    expect(effectiveFps({ ...tick, animationRunFpsCeiling: 60, animationRunFpsLimit: 30 }, 174)).toBe(30)
  })

  it('does not touch fixed mode', () => {
    expect(effectiveFps({ animationMode: 'fixed', animationFps: 24, animationRunFpsCeiling: 60, animationRunFpsFloor: 8 }, 500))
      .toBe(24)
  })
})

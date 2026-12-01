/**
 * Model -> pet mapping for per-session companions.
 *
 * Sibling of `modelPalette()` in session-colors.ts and deliberately built the
 * same way: match the model name first, fall back to the provider, because a
 * proxy may serve several vendors under one provider name.
 *
 * Why this table exists: the upstream AI-sisters pack ships sixteen vendors,
 * so each of those gets its own portrait. DeepSeek has no sister upstream, and
 * this harness is named after it, so the original fat fish covers it — the same
 * character the sisters' art pipeline was aligned to.
 *
 * Ordering matters: the first match wins, so narrower tokens (claude-opus,
 * claude-fish) must be tested before the broad ones (claude).
 */

/** One model family and the bundled pet that represents it. */
export interface PetModelRule {
  /** Pet id in the registry. */
  petId: string
  /** Lowercase tokens to look for; a match on any one selects this rule. */
  match: readonly string[]
}

/**
 * Ordered most-specific first.
 *
 * `claude-opus` / `claude-fish` come before `claude` so that the Claude family
 * variants win over their parent vendor token.
 */
export const PET_MODEL_RULES: readonly PetModelRule[] = [
  { petId: 'claude-opus', match: ['claude-opus', 'claude-4-opus', 'opus'] },
  { petId: 'claude-fish', match: ['claude-fish', 'claude-haiku', 'claude-3-haiku', 'haiku'] },
  { petId: 'claude', match: ['claude', 'anthropic'] },
  { petId: 'qwq', match: ['qwq', 'qvq'] },
  { petId: 'qwen', match: ['qwen', 'tongyi', 'dashscope', 'qianwen'] },
  { petId: 'glm', match: ['glm', 'zhipu', 'chatglm', 'z.ai'] },
  { petId: 'kimi', match: ['kimi', 'moonshot'] },
  { petId: 'gemini', match: ['gemini', 'vertex', 'google'] },
  { petId: 'grok', match: ['grok', 'xai', 'x-ai'] },
  { petId: 'doubao', match: ['doubao', 'volcengine', 'bytedance'] },
  { petId: 'yuanbao', match: ['yuanbao', 'hunyuan'] },
  { petId: 'ernie', match: ['ernie', 'wenxin', 'baidu'] },
  { petId: 'minimax', match: ['minimax', 'hailuo', 'abab'] },
  { petId: 'nvidia', match: ['nvidia', 'nemotron', 'cuda'] },
  { petId: 'copilot', match: ['copilot'] },
  { petId: 'whale-fish', match: ['deepseek', 'deep-seek'] },
  // Broadest GPT tokens last: `codex` and `o1`/`o3`/`o4` are OpenAI families,
  // but they must not shadow a more specific earlier rule.
  { petId: 'chatgpt', match: ['gpt', 'openai', 'codex', 'chatgpt'] },
]

/** OpenAI's o-series ships as bare `o1`, `o3-mini`, `o4`, so they need a shape test. */
const O_SERIES = /(^|[-_/\s])o[1-9](-|$|[-_/\s])/

/** Find the pet for one model name (already lowercased by the caller). */
function matchName(name: string): string | undefined {
  for (const rule of PET_MODEL_RULES) {
    for (const token of rule.match) {
      if (name.includes(token)) return rule.petId
    }
  }
  if (O_SERIES.test(name)) return 'chatgpt'
  return undefined
}

/**
 * Resolve the pet for a session's model.
 *
 * @param model - the request model name (wins over the provider).
 * @param provider - the provider name, used only when the model is unknown,
 *   because a proxy provider can serve several vendors.
 * @returns the pet id, or undefined when nothing matches (caller falls back).
 */
export function modelPetId(model: unknown, provider?: unknown): string | undefined {
  const probe = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined
    const name = value.toLowerCase()
    return name.trim() === '' ? undefined : matchName(name)
  }
  return probe(model) ?? probe(provider)
}

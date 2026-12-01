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
    petId: string;
    /** Lowercase tokens to look for; a match on any one selects this rule. */
    match: readonly string[];
}
/**
 * Ordered most-specific first.
 *
 * `claude-opus` / `claude-fish` come before `claude` so that the Claude family
 * variants win over their parent vendor token.
 */
export declare const PET_MODEL_RULES: readonly PetModelRule[];
/**
 * Resolve the pet for a session's model.
 *
 * @param model - the request model name (wins over the provider).
 * @param provider - the provider name, used only when the model is unknown,
 *   because a proxy provider can serve several vendors.
 * @returns the pet id, or undefined when nothing matches (caller falls back).
 */
export declare function modelPetId(model: unknown, provider?: unknown): string | undefined;
//# sourceMappingURL=model-pets.d.ts.map
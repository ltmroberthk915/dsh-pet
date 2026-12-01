/** Shared defaults used by registry selection and persisted-state migration. */
/**
 * Pet id that legacy single-pet installs and fresh registries resolve to.
 *
 * Must be an id the registry can actually produce. It used to be 'whale-girl',
 * which no longer exists: the curated set ships the refined whale as
 * 'whale-girl-refined' (assets/whale-refined), so the value never matched and
 * every lookup silently fell through to the next candidate.
 */
export declare const DEFAULT_PET_ID = "whale-girl-refined";
/** Default pet name used only when a manifest carries no displayName. */
export declare const DEFAULT_PET_NAME = "\u9CB8\u9C7C\u5A18";
//# sourceMappingURL=defaults.d.ts.map
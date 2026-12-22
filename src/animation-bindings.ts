import type { PetAnimation, PetStateSnapshot } from './state.ts'

/**
 * Companions whose animation contract answers session activity.
 *
 * This is a CAPABILITY, not an allow-list of ids. A pet qualifies when it
 * declares both run directions, because the token-speed retiming in
 * `playbackFrameDuration()` keys off exactly those two track names (see
 * animation.ts). Any frames2d pet shipping `running-right` + `running-left`
 * therefore gets phase binding, tok/s pacing and waving for free.
 *
 * Keeping this as a hard-coded id list silently broke every newly imported
 * character: they spread the right tracks but never entered this path, so
 * their run animation kept native timing and the footer's tokens/s never
 * reached the sprite.
 *
 * The id-only overload exists for callers that only have the id; it recognises
 * the original companions that remain packaged. Anything else must pass its
 * tracks. MIKU is no longer among them: its frames left the package when the
 * archive had to shrink for npm, so an id-only caller can never meet it.
 */
const ORIGINAL_SESSION_MOTION_IDS: readonly string[] = [
  'whale-girl-refined',
  'blue-whale-business',
]

/** Whether a track map carries the two run directions the retiming depends on. */
export function hasRunTracks(tracks: Record<string, unknown> | undefined): boolean {
  return tracks !== undefined
    && tracks['running-right'] !== undefined
    && tracks['running-left'] !== undefined
}

/**
 * Does this pet answer session activity?
 * @param petId - the pet id (used to recognise the original companions).
 * @param tracks - the resolved track map when the caller has the definition;
 *   passing it makes the answer depend on the pet's actual capability.
 */
export function sessionMotionPet(petId: string, tracks?: Record<string, unknown>): boolean {
  if (tracks !== undefined) return hasRunTracks(tracks)
  return ORIGINAL_SESSION_MOTION_IDS.includes(petId)
}

/** Keep other installed characters' phase mappings intact. */
export function boundAnimation(
  petId: string,
  snapshot: PetStateSnapshot,
  tracks?: Record<string, unknown>,
): PetAnimation {
  if (!sessionMotionPet(petId, tracks)) return snapshot.animation
  if (snapshot.generation !== undefined) {
    return snapshot.generation === 'tool-arguments' && (snapshot.toolCategory === 'write' || snapshot.toolCategory === 'edit')
      ? 'running-left' : 'running-right'
  }
  if (snapshot.phase === 'thinking' && snapshot.toolKind === 'result') return 'review'
  if (snapshot.phase === 'tool') {
    if (snapshot.workCue === 'test' || snapshot.workCue === 'command') return 'running'
    if (snapshot.toolKind === 'command' || snapshot.toolCategory === 'shell') return 'running'
    if (['read', 'grep', 'find', 'ls', 'memory'].includes(snapshot.toolCategory ?? '')) return 'review'
    if (snapshot.toolCategory === 'ask' || snapshot.toolCategory === 'wait') return 'waiting'
    return 'running-left'
  }
  return snapshot.animation
}

/** Use structured tool names, never assistant prose or the content of scripts. */
export function commandTool(name: string): boolean {
  return /(?:^|[_.:/-])(?:exec(?:_command)?|run_command|run_code|bash|shell|terminal|powershell|pwsh|write_stdin|ssh)(?:$|[_.:/-])/i.test(name)
}

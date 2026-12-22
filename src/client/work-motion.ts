import { sessionMotionPet } from '../animation-bindings.ts'
import type { PetStateSnapshot } from '../state.ts'

export type WorkSnapshot = Pick<PetStateSnapshot, 'animation' | 'phase' | 'workCue' | 'toolCategory' | 'generation' | 'toolKind'>

/** Raw terminal phases outlive their one-shot animation and result bubble. */
export function agentWorking(snapshot?: WorkSnapshot | null): boolean {
  if (!snapshot) return false
  if (snapshot.generation) return true
  if (snapshot.phase === 'done' || snapshot.phase === 'failed') return snapshot.animation !== 'idle'
  return snapshot.phase !== 'idle'
}

export function waitingForUser(snapshot?: WorkSnapshot | null): boolean {
  return !!snapshot && !snapshot.generation && (snapshot.workCue === 'approval'
    || snapshot.workCue === 'ask' || snapshot.toolCategory === 'ask')
}

/**
 * The host selects one of the nine shared gestures. Resolve it to real,
 * available art exactly once, including the first frame at mount. In particular
 * a missing "review" must never fall back through phases.tool → right run.
 */
export function resolveWorkTrack(
  petId: string,
  tracks: Record<string, unknown>,
  snapshot?: WorkSnapshot | null,
): string | undefined {
  if (!snapshot || !sessionMotionPet(petId, tracks)) return undefined
  const { animation, workCue, toolCategory } = snapshot
  const pick = (...ids: string[]) => ids.find(id => tracks[id] !== undefined) ?? (tracks.idle !== undefined ? 'idle' : undefined)
  const fish = petId === 'whale-fish'
  if (!agentWorking(snapshot)) return pick('idle')
  if (snapshot.generation || animation === 'running-left' || animation === 'running-right') return pick(animation)
  if (animation === 'jumping') return fish ? pick('celebrate', 'jumping') : pick('jumping')
  if (animation === 'waiting') {
    if (fish && (workCue === 'first-token' || workCue === 'prepare' || workCue === 'retry')) return pick('thinking', 'waiting')
    // The original fish looks around for its owner. The hourglass belongs
    // to a blocked task or a machine wait, which must never prompt a knock.
    return fish && (workCue === 'wait-agent' || workCue === 'blocked')
      ? pick('pacing', 'waiting') : pick('waiting')
  }
  if (animation === 'review') {
    // The fish's "peek" is a mirror. Only the sisters peek out of a folder.
    if (workCue === 'read-output' || workCue === 'recall') return pick('record', 'review', 'running')
    if (!fish && (workCue === 'read-files' || (!workCue && snapshot.phase === 'tool'
      && ['read', 'grep', 'find', 'ls'].includes(toolCategory ?? '')))) return pick('peek', 'review', 'running')
    return pick('review', 'running')
  }
  if (animation === 'running') {
    if (snapshot.phase === 'thinking') return pick('thinking', 'running')
    if (workCue === 'test') return pick('busy', 'running')
  }
  return pick(animation)
}

/** Idle age is elapsed since the last real activity, excluding work and drag. */
export function availableIdleAct(track: string, idleMs: number, fish: boolean): boolean {
  switch (track) {
    case 'knock': return false  // reserved for a real, unanswered request
    case 'peek': return fish && idleMs >= 120_000
    case 'swing': return idleMs >= 30_000
    case 'perk': return idleMs >= 120_000
    case 'lounge': return idleMs >= (fish ? 300_000 : 120_000)
    case 'doze': return idleMs >= 300_000
    default: return true
  }
}

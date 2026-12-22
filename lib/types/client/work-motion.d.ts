import type { PetStateSnapshot } from '../state.ts';
export type WorkSnapshot = Pick<PetStateSnapshot, 'animation' | 'phase' | 'workCue' | 'toolCategory' | 'generation' | 'toolKind'>;
/** Raw terminal phases outlive their one-shot animation and result bubble. */
export declare function agentWorking(snapshot?: WorkSnapshot | null): boolean;
export declare function waitingForUser(snapshot?: WorkSnapshot | null): boolean;
/**
 * The host selects one of the nine shared gestures. Resolve it to real,
 * available art exactly once, including the first frame at mount. In particular
 * a missing "review" must never fall back through phases.tool → right run.
 */
export declare function resolveWorkTrack(petId: string, tracks: Record<string, unknown>, snapshot?: WorkSnapshot | null): string | undefined;
/** Idle age is elapsed since the last real activity, excluding work and drag. */
export declare function availableIdleAct(track: string, idleMs: number, fish: boolean): boolean;
//# sourceMappingURL=work-motion.d.ts.map
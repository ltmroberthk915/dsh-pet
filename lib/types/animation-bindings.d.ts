import type { PetAnimation, PetStateSnapshot } from './state.ts';
/** Whether a track map carries the two run directions the retiming depends on. */
export declare function hasRunTracks(tracks: Record<string, unknown> | undefined): boolean;
/**
 * Does this pet answer session activity?
 * @param petId - the pet id (used to recognise the original companions).
 * @param tracks - the resolved track map when the caller has the definition;
 *   passing it makes the answer depend on the pet's actual capability.
 */
export declare function sessionMotionPet(petId: string, tracks?: Record<string, unknown>): boolean;
/** Keep other installed characters' phase mappings intact. */
export declare function boundAnimation(petId: string, snapshot: PetStateSnapshot, tracks?: Record<string, unknown>): PetAnimation;
/** Use structured tool names, never assistant prose or the content of scripts. */
export declare function commandTool(name: string): boolean;
//# sourceMappingURL=animation-bindings.d.ts.map
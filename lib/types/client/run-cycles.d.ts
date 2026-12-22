import type { Frames2dTrackConfig } from './renderers/frames2d.ts';
export declare const isRun: (name: string) => name is "running-right" | "running-left";
export declare const calibrated: (id: string) => boolean;
export declare function physicalTrack(id: string, name: string): string;
/** Materialise a short visual cue without modifying the original media.
 * Non-looping cues return to the latest activity, never a stale phase.
 */
export declare function workFrames(id: string, source: Record<string, Frames2dTrackConfig>): Record<string, Frames2dTrackConfig>;
export declare function rememberImage(url: string, image: HTMLImageElement): void;
export declare function takeImage(url: string): HTMLImageElement | undefined;
//# sourceMappingURL=run-cycles.d.ts.map
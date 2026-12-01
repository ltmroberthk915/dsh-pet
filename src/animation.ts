/** Animation policy shared by the embedded pet and the desktop window. */
export type AnimationMode = 'fixed' | 'native' | 'tick'
export const DEFAULT_ANIMATION_FPS = 12
/** Zero means no running cap, or original timing for other actions. */
export function optionalFps(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 ? value : 0
}
/** Default ceiling for tick mode: a 60 Hz display cannot present more. */
export const DEFAULT_RUN_FPS_CEILING = 60
/** Default floor for tick mode: below this a long run track looks frozen. */
export const DEFAULT_RUN_FPS_FLOOR = 8
export const DEFAULT_TICK_SLOPE = 1 / 6
export const DEFAULT_TICK_INTERCEPT = 6
export const MIN_TICK_SLOPE = 0.0001
export const MAX_TICK_SLOPE = 60
export const MIN_TICK_INTERCEPT = -60
export const MAX_TICK_INTERCEPT = 60

export function tickSlope(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MAX_TICK_SLOPE, Math.max(MIN_TICK_SLOPE, value)) : DEFAULT_TICK_SLOPE
}

export function tickIntercept(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MAX_TICK_INTERCEPT, Math.max(MIN_TICK_INTERCEPT, value)) : DEFAULT_TICK_INTERCEPT
}

export function animationMode(value: unknown): AnimationMode {
  return value === 'native' || value === 'tick' ? value : 'fixed'
}

export function animationFps(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(1, value) : DEFAULT_ANIMATION_FPS
}

/** Positive linear slope; no imposed upper FPS limit. */
export function tickFps(tokensPerSecond: number, slope = DEFAULT_TICK_SLOPE, intercept = DEFAULT_TICK_INTERCEPT): number {
  const rate = Number.isFinite(tokensPerSecond) ? Math.max(0, tokensPerSecond) : 0
  return Math.min(Number.MAX_VALUE, Math.max(1, tickSlope(slope) * rate + tickIntercept(intercept)))
}

/** Match the bottom composer StatsPills, including its display rounding. */
export function footerTokensPerSecond(stats: unknown): number | undefined {
  if (typeof stats !== 'object' || stats === null) return undefined
  const { decodeTokens, decodeMs } = stats as Record<string, unknown>
  if (typeof decodeTokens !== 'number' || !Number.isFinite(decodeTokens) || decodeTokens < 0
    || typeof decodeMs !== 'number' || !Number.isFinite(decodeMs) || decodeMs <= 0) return undefined
  const rate = decodeTokens / (decodeMs / 1000)
  if (!Number.isFinite(rate)) return undefined
  return rate >= 10 ? Math.round(rate) : Math.round(rate * 10) / 10
}

export function effectiveFps(display: { animationMode?: AnimationMode; animationFps?: number; animationTickSlope?: number; animationTickIntercept?: number; animationRunFpsLimit?: number; animationRunFpsCeiling?: number; animationRunFpsFloor?: number }, rate?: number): number | undefined {
  if (display.animationMode === 'native') return undefined
  let fps = display.animationMode === 'tick' && rate !== undefined
    ? tickFps(rate, display.animationTickSlope, display.animationTickIntercept) : animationFps(display.animationFps)
  // Tick mode can ask for absurd rates: the formula has no upper bound, so a
  // fast stream requests far more frames per second than the screen can show
  // and the renderer decodes frames nobody sees. The ceiling keeps the request
  // inside what a display can actually present.
  const ceiling = optionalFps(display.animationRunFpsCeiling)
  if (ceiling > 0) fps = Math.min(fps, ceiling)
  // The matching floor matters at the other end: tickFps clamps to 1, and a
  // 61-frame run track at 1 fps takes a full minute per loop, which reads as
  // frozen rather than slow.
  const floor = optionalFps(display.animationRunFpsFloor)
  if (floor > 0) fps = Math.max(fps, floor)
  const limit = optionalFps(display.animationRunFpsLimit)
  return limit > 0 ? Math.min(limit, fps) : fps
}

export function playbackFrameDuration(track: string, nativeMs: number, runFps?: number, runLimit = 0, actionFps = 0): number {
  if (track === 'running-right' || track === 'running-left') {
    const duration = runFps === undefined ? nativeMs : 1000 / animationFps(runFps)
    const limit = optionalFps(runLimit)
    return limit > 0 ? Math.max(duration, 1000 / limit) : duration
  }
  const fps = optionalFps(actionFps)
  return fps > 0 ? 1000 / fps : nativeMs
}

/** Running and all other actions have independent, user-controlled timing. */
export function retimeTracks<T extends { durations: number[] }>(tracks: Record<string, T>, fps?: number, runLimit = 0, actionFps = 0): Record<string, T> {
  let changed = false
  const result = Object.fromEntries(Object.entries(tracks).map(([key, track]) => {
    const durations = track.durations.map(ms => playbackFrameDuration(key, ms, fps, runLimit, actionFps))
    if (durations.every((ms, i) => ms === track.durations[i])) return [key, track]
    changed = true
    return [key, { ...track, durations }]
  }))
  return changed ? result : tracks
}

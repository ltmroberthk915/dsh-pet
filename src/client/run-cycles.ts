import type { Frames2dTrackConfig } from './renderers/frames2d.ts'

// Physical track names in the 1.7 artwork reflect the importer convention.
// Each entry was measured on the actual lower-body sequence, away from
// the standing lead and tail. Tuple = [first frame, stride frames, faces left].
const strides: Record<string, readonly [number, number, boolean]> = {
  chatgpt: [20,7,true], claude: [20,6,true], 'claude-fish': [20,7,true],
  'claude-opus': [10,7,true], copilot: [20,7,true], doubao: [22,6,true],
  ernie: [16,6,true], gemini: [18,7,true], glm: [22,6,true], grok: [15,6,true],
  kimi: [20,7,true], minimax: [20,6,true], nvidia: [16,8,true], qwen: [10,7,true],
  qwq: [20,7,true], yuanbao: [13,6,true], 'whale-fish': [22,4,true],
}
export const isRun = (name: string) => name === 'running-right' || name === 'running-left'
export const calibrated = (id: string) => Object.hasOwn(strides, id)
export function physicalTrack(id: string, name: string): string {
  if (!isRun(name) || !strides[id]?.[2]) return name
  return name === 'running-left' ? 'running-right' : 'running-left'
}

/** Materialise a short visual cue without modifying the original media.
 * Non-looping cues return to the latest activity, never a stale phase.
 */
export function workFrames(id: string, source: Record<string, Frames2dTrackConfig>) {
  const stride = strides[id]
  if (!stride || !calibrated(id)) return source
  const result = { ...source }
  const cue: Record<string, [number, number]> = {
    jumping: [0.42, 2050], waving: [0.43, 1250], failed: [0.49, 2100],
    knock: [0.45, 1600], peek: [0.50, 1650], celebrate: [0.46, 2100],
    standup: [0.72, 1250], eat: [0.48, 1900],
  }
  for (const [name, track] of Object.entries(source)) {
    const base = source[physicalTrack(id, name)] ?? track
    let from: number, length: number
    if (isRun(name)) {
      ;[from, length] = stride
    } else if (cue[name] && !base.loop && (name !== 'peek' || id !== 'whale-fish')) {
      if (id === 'whale-fish' && (name === 'celebrate' || name === 'eat')) continue
      const [center, duration] = cue[name]!
      length = Math.max(2, Math.round(duration / (base.durations[0] ?? 125)))
      from = Math.max(0, Math.round(base.frames.length * center - length / 2))
      if (id === 'whale-fish') {
        from = ({ jumping: 20, waving: 17, failed: 23, knock: 12 } as Record<string, number>)[name] ?? from
      }
    } else continue
    if (from + length > base.frames.length) continue
    result[name] = { ...base, frames: base.frames.slice(from, from + length), durations: base.durations.slice(from, from + length) }
  }
  return result
}

// One warm decoded image per pending identity. Mount consumes it immediately.
const prepared = new Map<string, HTMLImageElement>()
export function rememberImage(url: string, image: HTMLImageElement): void {
  if (prepared.size >= 8) prepared.delete(prepared.keys().next().value!)
  prepared.set(url, image)
}
export function takeImage(url: string): HTMLImageElement | undefined {
  const image = prepared.get(url)
  prepared.delete(url)
  return image
}

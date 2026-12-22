// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectiveFps, footerTokensPerSecond } from '../animation.ts'
import { loadPetRegistry } from '../registry.ts'
import { createPhaseStream } from './phase-stream.ts'
import { envelopeClipPath, petEnvelopes } from './pet-hit-envelope.ts'
import { frames2dRenderer, type Frames2dRendererHandle } from './renderers/frames2d.ts'
import { calibrated, physicalTrack, workFrames } from './run-cycles.ts'

// Reference cuts in the shipped art, indexed from zero. The imported track
// labels are opposite the screen directions calibrated for these characters.
const cuts: Record<string, [number, number]> = {
  chatgpt: [20, 7], claude: [20, 6], 'claude-fish': [20, 7], 'claude-opus': [10, 7],
  copilot: [20, 7], doubao: [22, 6], ernie: [16, 6], gemini: [18, 7],
  glm: [22, 6], grok: [15, 6], kimi: [20, 7], minimax: [20, 6],
  nvidia: [16, 8], qwen: [10, 7], qwq: [20, 7], yuanbao: [13, 6], 'whale-fish': [22, 4],
}
const pets = loadPetRegistry({ packageRoot: process.cwd(), singlePet: true, dshPetsDir: '' })
const cases = Object.entries(cuts).map(([id, [start, size]]) => ({ id, start, size }))
const directions = [['running-right', 'running-left'], ['running-left', 'running-right']] as const
const cleanups: Array<() => void> = []

function mount(id: string, fps: number, limit = 0) {
  const container = document.createElement('div')
  container.dataset.dshPetHit = id
  const config = frames2dRenderer.validateConfig({
    ...pets.byId(id)!.frames2d, initialTrack: 'running-right', tickMode: true,
  })
  const handle = frames2dRenderer.mount({
    petId: id, container, assetBase: '/pet/' + id, phase: createPhaseStream('thinking'),
    interact: () => {}, onCleanup: fn => { cleanups.push(fn) },
  }, config) as Frames2dRendererHandle
  handle.setPlaybackFps(fps, limit, 0, true)
  const img = container.querySelector('img')!
  const check = (direction: 0 | 1, frame: number) => {
    const [logical, physical] = directions[direction]
    const envelope = petEnvelopes[id + ':' + physical]!
    expect(handle.currentTrack()).toBe(logical)
    expect(img.dataset.dshPetTrack).toBe(logical)
    expect(img.getAttribute('src')).toBe(config.tracks[physical]!.frames[frame])
    expect(container.dataset.dshPetHit).toBe(envelope.id)
    expect(container.style.clipPath).toBe(envelopeClipPath(envelope))
  }
  return { handle, check }
}

describe('calibrated run cycles on the shipped frames2d pets', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('createImageBitmap', undefined)
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('covers the entire registry of imported runners', () => {
    expect(pets.entries.filter(p => p.frames2d).map(p => p.id).sort()).toEqual(Object.keys(cuts).sort())
  })

  it.each(cases)('$id takes both physical strides and leaves the full source clips intact', ({ id, start, size }) => {
    const source = pets.byId(id)!.frames2d!.tracks
    const full = directions.map(([name]) => [...source[name]!.frames])
    expect(calibrated(id)).toBe(true)
    const work = workFrames(id, source)
    for (const [logical, physical] of directions) {
      const original = source[physical]!
      expect(physicalTrack(id, logical)).toBe(physical)
      expect(work[logical]!.loop).toBe(true)
      expect(work[logical]!.frames).toHaveLength(size)
      expect(work[logical]!.frames).toEqual(original.frames.slice(start, start + size))
      expect(work[logical]!.durations).toEqual(original.durations.slice(start, start + size))
      for (const [i, url] of work[logical]!.frames.entries()) {
        expect(url).toContain('/' + physical + '/f' + String(start + i).padStart(3, '0') + '_')
      }
    }
    expect(directions.map(([name]) => source[name]!.frames)).toEqual(full)
    expect(work['sleep-intro']).toBe(source['sleep-intro'])
    expect(work.idle).toBe(source.idle)
  })

  it.each(cases)('$id keeps the same stride clock, frame and hit area through a turn', ({ id, start, size }) => {
    // 840 ms divides evenly into 4, 6, 7 and 8 frames. All cuts share the
    // same cycle time at the same eight-frame reference rate.
    const cycleMs = 840
    const stepMs = cycleMs / size
    const { handle, check } = mount(id, 8000 / cycleMs)
    check(0, start)
    vi.advanceTimersByTime(stepMs + 40)
    check(0, start + 1)
    handle.setActivityTrack('running-left')
    handle.setSecondary?.(true)
    check(1, start + 1)
    vi.advanceTimersByTime(stepMs - 41)
    check(1, start + 1)
    vi.advanceTimersByTime(1)
    check(1, start + 2)
    vi.advanceTimersByTime(cycleMs - 2 * stepMs - 1)
    check(1, start + size - 1)
    vi.advanceTimersByTime(1)
    check(1, start)
  })

  it('advances the four-frame fish every 2000 ms at 1 reference fps and wraps at 8000 ms', () => {
    const { check } = mount('whale-fish', 1)
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(1999)
      check(0, 22 + i)
      vi.advanceTimersByTime(1)
      check(0, 22 + ((i + 1) % 4))
    }
  })

  it('applies runLimit to the eight-frame reference before converting it to four fish frames', () => {
    const { check } = mount('whale-fish', 60, 8)
    vi.advanceTimersByTime(249)
    check(0, 22)
    vi.advanceTimersByTime(1)
    check(0, 23)
    vi.advanceTimersByTime(749)
    check(0, 25)
    vi.advanceTimersByTime(1)
    check(0, 22)
  })

  it('retimes the unfinished stride on a footer speed change and keeps fixed mode in physical fps', () => {
    const display = { animationMode: 'tick' as const, animationTickSlope: 1 / 6, animationTickIntercept: 6 }
    const rate = (decodeTokens: number) => effectiveFps(display, footerTokensPerSecond({ decodeTokens, decodeMs: 1000 }))!
    const { handle, check } = mount('whale-fish', rate(12))
    // Half of one physical frame at 8 reference fps has passed. Switching
    // to 16 reference fps should finish that frame in about 62.5 ms.
    vi.advanceTimersByTime(125)
    handle.setPlaybackFps(rate(60), 0, 0, true)
    vi.advanceTimersByTime(60)
    check(0, 22)
    vi.advanceTimersByTime(25)
    check(0, 23)
    handle.setActivityTrack('idle')
    handle.setPlaybackFps(8, 0, 0, false)
    handle.setActivityTrack('running-left')
    vi.advanceTimersByTime(124)
    check(1, 22)
    vi.advanceTimersByTime(1)
    check(1, 23)
  })
})

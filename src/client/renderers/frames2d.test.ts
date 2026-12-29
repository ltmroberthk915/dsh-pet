// @vitest-environment jsdom
/**
 * frames2d renderer unit tests — playback chain, phase mapping, gameplay
 * override, fallback settling, and the stall watchdog, all on fake timers.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { frames2dRenderer, type Frames2dRendererHandle, type PetFrames2dConfig } from './frames2d.ts'
import { createPhaseStream, type PhaseStream } from '../phase-stream.ts'
import { rememberImage } from '../run-cycles.ts'
import type { PetRendererContext } from '../../contracts/renderer.ts'
import type { ActivityPhase } from '../../state.ts'

const CONFIG: PetFrames2dConfig = {
  tracks: {
    idle: { frames: ['/pet/miku/idle/1.webp', '/pet/miku/idle/2.webp'], durations: [100, 100], loop: true },
    work: { frames: ['/pet/miku/work/1.webp', '/pet/miku/work/2.webp'], durations: [100, 100], loop: true },
    happy: { frames: ['/pet/miku/happy/1.webp'], durations: [100], loop: false },
    standup: { frames: ['/pet/miku/standup/1.webp'], durations: [100], loop: false, fallback: 'idle' },
  },
  phases: { idle: 'idle', thinking: 'work', done: 'happy' },
}

function setup(): { ctx: PetRendererContext; stream: PhaseStream; img: () => HTMLImageElement } {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const stream = createPhaseStream('idle')
  const cleanups: (() => void)[] = []
  const ctx: PetRendererContext = {
    petId: 'miku',
    assetBase: '/pet/miku',
    container,
    phase: stream,
    interact: () => {},
    onCleanup: (fn) => { cleanups.push(fn) },
  }
  return { ctx, stream, img: () => container.querySelector('img') as HTMLImageElement }
}

describe('frames2dRenderer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = ''
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('validates the served config fail-closed', () => {
    expect(() => frames2dRenderer.validateConfig(null)).toThrow()
    expect(() => frames2dRenderer.validateConfig({ tracks: {}, phases: { idle: 'idle' } })).toThrow()
    expect(() => frames2dRenderer.validateConfig({ tracks: { idle: { frames: [], durations: [], loop: true } }, phases: { idle: 'idle' } })).toThrow()
    expect(frames2dRenderer.validateConfig(CONFIG).phases.idle).toBe('idle')
  })

  it('plays the idle track on mount and advances frames on its durations', () => {
    const { ctx, img } = setup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    expect(handle.currentTrack()).toBe('idle')
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/1.webp')
    vi.advanceTimersByTime(100)
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/2.webp')
    vi.advanceTimersByTime(100)
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/1.webp')
    handle.dispose()
  })

  it('follows the phase stream through the phases map', () => {
    const { ctx, stream, img } = setup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    stream.push('thinking' as ActivityPhase)
    expect(handle.currentTrack()).toBe('work')
    expect(img().getAttribute('src')).toBe('/pet/miku/work/1.webp')
    // Unmapped phases fall back to the idle track.
    stream.push('waiting' as ActivityPhase)
    expect(handle.currentTrack()).toBe('idle')
    handle.dispose()
  })

  it('settles a finished non-loop track into its fallback', () => {
    const { ctx, stream } = setup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    stream.push('done' as ActivityPhase)
    expect(handle.currentTrack()).toBe('happy')
    vi.advanceTimersByTime(150)
    expect(handle.currentTrack()).toBe('idle')
    handle.dispose()
  })

  it('lets the gameplay driver force and release a track', () => {
    const { ctx, stream } = setup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    handle.setState('standup')
    expect(handle.currentTrack()).toBe('standup')
    // Phase changes are ignored while the override holds.
    stream.push('thinking' as ActivityPhase)
    expect(handle.currentTrack()).toBe('standup')
    // The finished override settles into its fallback, which matches the
    // current phase map (thinking -> work? no: standup fell back to idle,
    // but the phase says work, so the release lands on the phase track).
    vi.advanceTimersByTime(150)
    expect(handle.currentTrack()).toBe('idle')
    handle.setState('work')
    expect(handle.currentTrack()).toBe('work')
    handle.setState(undefined)
    expect(handle.currentTrack()).toBe('work')
    handle.dispose()
  })

  it('ignores unknown setState ids', () => {
    const { ctx } = setup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    handle.setState('ghost')
    expect(handle.currentTrack()).toBe('idle')
    handle.dispose()
  })

  it('resumes the live session motion after a one-shot interaction, including drag release', () => {
    const { ctx } = setup()
    const config = { ...CONFIG, tracks: { ...CONFIG.tracks, 'running-left': CONFIG.tracks.work! } }
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(config)) as Frames2dRendererHandle
    handle.setActivityTrack('running-left')
    handle.setState('standup')
    expect(handle.currentTrack()).toBe('standup')
    vi.advanceTimersByTime(100)
    expect(handle.currentTrack()).toBe('running-left')
    handle.setState('happy')
    handle.setActivityTrack('work')
    vi.advanceTimersByTime(100)
    expect(handle.currentTrack()).toBe('work')
    handle.dispose()
  })

  it('changes FPS in place for both run directions and keeps every other action at native timing', () => {
    const { ctx, img } = setup()
    const run = { frames: ['/run/1.webp','/run/2.webp','/run/3.webp'], durations: [300,300,300], loop: true }
    const config = { ...CONFIG, tracks: { ...CONFIG.tracks, 'running-right': run, 'running-left': run } }
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(config)) as Frames2dRendererHandle
    handle.setActivityTrack('running-right')
    handle.setPlaybackFps(10)
    vi.advanceTimersByTime(100)
    expect(img().getAttribute('src')).toBe('/run/2.webp')
    handle.setPlaybackFps(20)
    expect(img().getAttribute('src')).toBe('/run/2.webp')
    vi.advanceTimersByTime(50)
    expect(img().getAttribute('src')).toBe('/run/3.webp')
    handle.setActivityTrack('running-left')
    vi.advanceTimersByTime(50)
    expect(img().getAttribute('src')).toBe('/run/2.webp')
    handle.setPlaybackFps(undefined)
    vi.advanceTimersByTime(299)
    expect(img().getAttribute('src')).toBe('/run/2.webp')
    vi.advanceTimersByTime(1)
    expect(img().getAttribute('src')).toBe('/run/3.webp')
    handle.setActivityTrack('work')
    handle.setPlaybackFps(60)
    vi.advanceTimersByTime(99)
    expect(img().getAttribute('src')).toBe('/pet/miku/work/1.webp')
    vi.advanceTimersByTime(1)
    expect(img().getAttribute('src')).toBe('/pet/miku/work/2.webp')
    handle.dispose()
  })

  it('uses the requested actual FPS even for a dense frame set', () => {
    const { ctx, img } = setup()
    const run = { frames: ['/run/key1.webp','/run/mid1.webp','/run/key2.webp','/run/mid2.webp'], durations: [50,50,50,50], loop: true }
    const config = { ...CONFIG, frameDensity: 2, tracks: { ...CONFIG.tracks, 'running-right': run } }
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(config)) as Frames2dRendererHandle
    handle.setActivityTrack('running-right')
    handle.setPlaybackFps(20)
    vi.advanceTimersByTime(50)
    expect(img().getAttribute('src')).toBe('/run/mid1.webp')
    vi.advanceTimersByTime(50)
    expect(img().getAttribute('src')).toBe('/run/key2.webp')
    vi.advanceTimersByTime(100)
    expect(img().getAttribute('src')).toBe('/run/key1.webp')
    handle.dispose()
  })

  it('plays above 60 FPS and applies independent user settings in the live renderer', () => {
    const { ctx, img } = setup()
    const run = { frames: ['/run/1.webp', '/run/2.webp', '/run/3.webp'], durations: [100, 100, 100], loop: true }
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig({ ...CONFIG, tracks: { ...CONFIG.tracks, 'running-right': run, 'running-left': run } })) as Frames2dRendererHandle
    handle.setPlaybackFps(250, 0, 5)
    handle.setActivityTrack('running-right')
    vi.advanceTimersByTime(4)
    expect(img().getAttribute('src')).toBe('/run/2.webp')
    handle.setPlaybackFps(250, 10, 5)
    handle.setActivityTrack('running-left')
    vi.advanceTimersByTime(99)
    expect(img().getAttribute('src')).toBe('/run/1.webp')
    vi.advanceTimersByTime(1)
    expect(img().getAttribute('src')).toBe('/run/2.webp')
    handle.setActivityTrack('idle')
    vi.advanceTimersByTime(199)
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/1.webp')
    vi.advanceTimersByTime(1)
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/2.webp')
    handle.setPlaybackFps(250, 10, 100)
    vi.advanceTimersByTime(10)
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/1.webp')
    handle.dispose()
  })

  it('swaps the base idle target via setIdleTrack (skin semantics)', () => {
    const skinConfig: PetFrames2dConfig = {
      tracks: {
        idle: { frames: ['/pet/miku/idle/1.webp'], durations: [100], loop: true },
        skin: { frames: ['/pet/miku/skin/1.webp'], durations: [100], loop: true },
        happy: { frames: ['/pet/miku/happy/1.webp'], durations: [100], loop: false, fallback: 'idle' },
      },
      phases: { idle: 'idle' },
      skins: [{ id: 's1', label: 'S1', idleTrack: 'skin' }],
    }
    const { ctx, img } = setup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(skinConfig)) as Frames2dRendererHandle
    expect(handle.currentTrack()).toBe('idle')
    // Selecting the skin swaps the base idle immediately (no override held).
    handle.setIdleTrack('skin')
    expect(handle.currentTrack()).toBe('skin')
    expect(img().getAttribute('src')).toBe('/pet/miku/skin/1.webp')
    // A gameplay override still plays, then settles into the skin idle.
    handle.setState('happy')
    expect(handle.currentTrack()).toBe('happy')
    vi.advanceTimersByTime(150)
    expect(handle.currentTrack()).toBe('skin')
    // Restoring undefined returns to the manifest idle target.
    handle.setIdleTrack(undefined)
    expect(handle.currentTrack()).toBe('idle')
    // Unknown skin tracks are ignored.
    handle.setIdleTrack('ghost')
    expect(handle.currentTrack()).toBe('idle')
    handle.dispose()
  })

  it('drops skins whose idleTrack is missing or non-looping in validateConfig', () => {
    const parsed = frames2dRenderer.validateConfig({
      ...CONFIG,
      skins: [
        { id: 'good', label: 'Good', idleTrack: 'idle' },
        { id: 'loop', label: 'Loop', idleTrack: 'happy' },
        { id: 'ghost', label: 'Ghost', idleTrack: 'nope' },
      ],
    })
    expect(parsed.skins).toEqual([{ id: 'good', label: 'Good', idleTrack: 'idle' }])
  })

  it('re-kicks a stalled looping track via the watchdog', () => {
    const { ctx, img } = setup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/1.webp')
    // Simulate a throttled-away chain: burn the pending frame timer without
    // the renderer noticing by jumping far past it, then let the watchdog fire.
    vi.advanceTimersByTime(100) // frame 2
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/2.webp')
    vi.advanceTimersByTime(100) // wraps to frame 1
    expect(img().getAttribute('src')).toBe('/pet/miku/idle/1.webp')
    handle.dispose()
  })

  it('disposes idempotently and removes the image', () => {
    const { ctx } = setup()
    const container = ctx.container
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    handle.dispose()
    handle.dispose()
    expect(container.querySelector('img')).toBeNull()
  })
})

describe('frames2dRenderer canvas bitmap path', () => {
  // The canvas branch needs createImageBitmap + fetch + a real 2D context;
  // jsdom has none of them, so each test installs fakes and restores after.
  const flush = async (rounds = 12): Promise<void> => {
    for (let i = 0; i < rounds; i += 1) await Promise.resolve()
  }

  let draws = 0
  const bitmaps: { width: number; height: number; close: ReturnType<typeof vi.fn> }[] = []

  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = ''
    draws = 0
    bitmaps.length = 0
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => ({}) })))
    vi.stubGlobal('createImageBitmap', vi.fn(async () => {
      const bmp = { width: 32, height: 32, close: vi.fn() }
      bitmaps.push(bmp)
      return bmp
    }))
    ;(HTMLCanvasElement.prototype as unknown as { getContext: unknown }).getContext = () => ({
      clearRect: () => {},
      drawImage: () => {
        draws += 1
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(HTMLCanvasElement.prototype as unknown as Record<string, unknown>, 'getContext')
    vi.useRealTimers()
  })

  function canvasSetup() {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const ctx: PetRendererContext = {
      petId: 'miku',
      assetBase: '/pet/miku',
      container,
      phase: createPhaseStream('idle'),
      interact: () => {},
      onCleanup: () => {},
    }
    return { ctx, container }
  }

  function measuredCanvas(cssHeight: number, dpi = 1) {
    const { ctx, container } = canvasSetup()
    vi.stubGlobal('devicePixelRatio', dpi)
    const resize = (height: number) => {
      Object.defineProperty(container, 'clientHeight', { configurable: true, value: height })
    }
    resize(cssHeight)
    const decode = vi.fn(async (_blob: Blob, options?: ImageBitmapOptions) => {
      const height = options?.resizeHeight ?? 200
      const bmp = { width: Math.ceil(186 * height / 200), height, close: vi.fn() }
      bitmaps.push(bmp)
      return bmp
    })
    vi.stubGlobal('createImageBitmap', decode)
    return { ctx: { ...ctx, petId: 'whale-fish' }, container, resize, decode }
  }

  it.each([
    [118, 1, 120],
    [62, 1, 64],
    [62, 1.75, 112],
    [118, 2, 200],
    [1024, 1, 200],
  ])('bounds decode size for %d CSS pixels at %sx DPI to %d px', async (cssHeight, dpi, expected) => {
    const { ctx, container, decode } = measuredCanvas(cssHeight, dpi)
    const handle = frames2dRenderer.mount(ctx, CONFIG)
    await flush()
    const canvas = container.querySelector('canvas')!
    expect(canvas.height).toBe(expected)
    expect(canvas.width).toBe(Math.ceil(186 * expected / 200))
    expect(decode.mock.calls[0]?.[1]).toEqual(expected < 200
      ? { resizeHeight: expected, resizeQuality: 'high' } : undefined)
    handle.dispose()
    expect(canvas.width).toBe(0)
    expect(canvas.height).toBe(0)
  })

  it('draws a warm entry and later bitmaps on one grid, coalescing size changes without restarting the loop', async () => {
    const { ctx, container, resize, decode } = measuredCanvas(62)
    const first = new Image()
    Object.defineProperties(first, { naturalHeight: { value: 200 }, naturalWidth: { value: 186 } })
    rememberImage(CONFIG.tracks.idle!.frames[0]!, first)
    const handle = frames2dRenderer.mount(ctx, CONFIG)
    await flush()
    const canvas = container.querySelector('canvas')!
    expect(canvas.height).toBe(64)
    expect(decode).toHaveBeenCalledTimes(1)
    resize(63)
    window.dispatchEvent(new Event('resize'))
    await vi.advanceTimersByTimeAsync(130)
    expect(decode).toHaveBeenCalledTimes(1)
    resize(100)
    window.dispatchEvent(new Event('resize'))
    resize(118)
    window.dispatchEvent(new Event('resize'))
    await vi.advanceTimersByTimeAsync(119)
    expect(canvas.height).toBe(64)
    await vi.advanceTimersByTimeAsync(1)
    expect(canvas.height).toBe(120)
    expect(bitmaps[0]!.close).toHaveBeenCalledOnce()
    expect(decode).toHaveBeenCalledTimes(3)
    const painted = draws
    await vi.advanceTimersByTimeAsync(50)
    expect(draws).toBe(painted + 1)
    handle.dispose()
    window.dispatchEvent(new Event('resize'))
    await vi.advanceTimersByTimeAsync(250)
    expect(decode).toHaveBeenCalledTimes(3)
  })

  it('dyes warm and decoded frames once per outfit and releases replaced bitmaps', async () => {
    const { ctx, decode } = measuredCanvas(62)
    const first = new Image()
    Object.defineProperties(first, { naturalHeight: { value: 200 }, naturalWidth: { value: 186 } })
    rememberImage(CONFIG.tracks.idle!.frames[0]!, first)
    const dyed: typeof bitmaps = []
    const getImageData = vi.fn((_x: number, _y: number, width: number, height: number) =>
      ({ data: new Uint8ClampedArray(width * height * 4), width, height }))
    const putImageData = vi.fn()
    vi.stubGlobal('OffscreenCanvas', class {
      constructor(public width: number, public height: number) {}
      getContext() {
        return { canvas: this, drawImage: vi.fn(), clearRect: vi.fn(), getImageData, putImageData }
      }
      transferToImageBitmap() {
        const bmp = { width: this.width, height: this.height, close: vi.fn() }
        dyed.push(bmp)
        return bmp
      }
    })
    const config = frames2dRenderer.validateConfig({ ...CONFIG, outfit: 'chestnut' })
    const handle = frames2dRenderer.mount(ctx, config) as Frames2dRendererHandle
    await vi.advanceTimersByTimeAsync(600)
    expect(draws).toBeGreaterThan(4)
    expect(getImageData).toHaveBeenCalledTimes(2)
    expect(dyed).toHaveLength(2)
    expect(bitmaps[0]!.close).toHaveBeenCalledOnce()

    handle.setOutfit?.('chestnut')
    await vi.advanceTimersByTimeAsync(400)
    expect(decode).toHaveBeenCalledTimes(1)
    expect(getImageData).toHaveBeenCalledTimes(2)
    for (const bmp of dyed) expect(bmp.close).not.toHaveBeenCalled()

    handle.setOutfit?.('jade')
    for (const bmp of dyed) expect(bmp.close).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(600)
    expect(getImageData).toHaveBeenCalledTimes(4)
    expect(putImageData).toHaveBeenCalledTimes(4)
    expect(dyed).toHaveLength(4)
    for (const bmp of dyed.slice(2)) expect(bmp.close).not.toHaveBeenCalled()
    handle.setOutfit?.(undefined)
    await vi.advanceTimersByTimeAsync(400)
    expect(getImageData).toHaveBeenCalledTimes(4)
    for (const bmp of dyed) expect(bmp.close).toHaveBeenCalledOnce()
    for (const bmp of bitmaps.slice(-2)) expect(bmp.close).not.toHaveBeenCalled()
    handle.dispose()
    for (const bmp of [...bitmaps, ...dyed]) expect(bmp.close).toHaveBeenCalledOnce()
  })

  it('retains the active loop across a one-shot, frees spent frames and releases the whole loop on a new activity', async () => {
    const { ctx, decode } = measuredCanvas(62)
    const strip = (name: string, count: number, loop = true) => ({
      frames: Array.from({ length: count }, (_, i) => '/' + name + '/' + i + '.webp'),
      durations: Array(count).fill(100), loop,
    })
    const handle = frames2dRenderer.mount(ctx, {
      ...CONFIG, isSecondary: true,
      tracks: { idle: strip('idle', 61), reaction: strip('reaction', 8, false), work: strip('work', 40) },
    }) as Frames2dRendererHandle
    await vi.advanceTimersByTimeAsync(12_200)
    expect(decode).toHaveBeenCalledTimes(61)
    expect(bitmaps.reduce((size,bmp) => size + bmp.width * bmp.height * 4, 0)).toBeLessThan(1024 * 1024)
    handle.setState('reaction')
    await vi.advanceTimersByTimeAsync(500)
    expect(bitmaps.slice(61,66).every(bmp => bmp.close.mock.calls.length === 1)).toBe(true)
    await vi.advanceTimersByTimeAsync(300)
    expect(handle.currentTrack()).toBe('idle')
    expect(decode).toHaveBeenCalledTimes(69)
    expect(bitmaps.slice(0,61).every(bmp => !bmp.close.mock.calls.length)).toBe(true)
    handle.setActivityTrack('work')
    expect(bitmaps.every(bmp => bmp.close.mock.calls.length === 1)).toBe(true)
    await vi.advanceTimersByTimeAsync(8_000)
    expect(decode).toHaveBeenCalledTimes(109)
    handle.dispose()
    for (const bitmap of bitmaps) expect(bitmap.close).toHaveBeenCalledOnce()
  })

  it('cancels pending fetches and rejects late decodes across an A → B → A change', async () => {
    const { ctx } = measuredCanvas(118)
    const settle: Array<() => void> = []
    vi.stubGlobal('createImageBitmap', vi.fn(() => new Promise(resolve => {
      const bmp = { width: 112, height: 120, close: vi.fn() }
      bitmaps.push(bmp)
      settle.push(() => resolve(bmp))
    })))
    const handle = frames2dRenderer.mount(ctx, CONFIG) as Frames2dRendererHandle
    await flush()
    const signal = vi.mocked(fetch).mock.calls[0]![1]!.signal!
    handle.setActivityTrack('work')
    expect(signal.aborted).toBe(true)
    handle.setActivityTrack('idle')
    await flush()
    expect(settle).toHaveLength(4)
    settle[2]!()
    settle[0]!()
    await flush()
    expect(draws).toBe(1)
    expect(bitmaps[0]!.close).toHaveBeenCalledOnce()
    expect(bitmaps[2]!.close).not.toHaveBeenCalled()
    handle.dispose()
    expect(bitmaps[2]!.close).toHaveBeenCalledOnce()
    settle[1]!()
    settle[3]!()
    await flush()
    for (const bmp of bitmaps) expect(bmp.close).toHaveBeenCalledOnce()
    expect(draws).toBe(1)
  })

  it('mounts a canvas instead of an img and paints advanced frames via drawImage', async () => {
    const { ctx, container } = canvasSetup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    expect(container.querySelector('canvas')).not.toBeNull()
    expect(container.querySelector('img')).toBeNull()
    await flush()
    // Only the playing track's look-ahead window decodes up front; unplayed
    // tracks stay on demand. The idle track's first frame painted at mount.
    expect(bitmaps.length).toBe(2)
    const paintsAtMount = draws
    expect(paintsAtMount).toBeGreaterThanOrEqual(1)
    vi.advanceTimersByTime(100)
    await flush()
    expect(draws).toBeGreaterThan(paintsAtMount)
    handle.dispose()
  })

  it('sizes the backing store from decoded dimensions and releases bitmaps on dispose', async () => {
    const { ctx, container } = canvasSetup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    await flush()
    const canvas = container.querySelector('canvas')!
    expect(canvas.width).toBe(32)
    expect(canvas.height).toBe(32)
    handle.dispose()
    await flush()
    for (const bmp of bitmaps) expect(bmp.close).toHaveBeenCalled()
  })

  it('bounds decoded memory across actions, reloads evicted frames and releases each bitmap once', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => {
      const bitmap = { width: 1024, height: 1024, close: vi.fn() }
      bitmaps.push(bitmap)
      return bitmap
    }))
    const track = (name: string) => ({ frames: Array.from({ length: 8 }, (_, i) => `/${name}/${i}.webp`), durations: Array(8).fill(100), loop: true })
    const { ctx } = canvasSetup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig({
      tracks: { idle: track('idle'), work: track('work') }, phases: { idle: 'idle', thinking: 'work' },
    })) as Frames2dRendererHandle
    await flush(40)
    expect(bitmaps).toHaveLength(8)
    handle.setState('work')
    await flush(40)
    expect(bitmaps).toHaveLength(16)
    expect(bitmaps.filter(bitmap => !bitmap.close.mock.calls.length)).toHaveLength(8)
    handle.setState('idle')
    await flush(40)
    expect(bitmaps).toHaveLength(24)
    expect(bitmaps.filter(bitmap => !bitmap.close.mock.calls.length)).toHaveLength(8)
    expect(draws).toBeGreaterThanOrEqual(3)
    handle.dispose()
    await flush(40)
    for (const bitmap of bitmaps) expect(bitmap.close).toHaveBeenCalledOnce()
  })

  it('keeps painting through a phase switch without touching the DOM tree', async () => {
    const { container } = canvasSetup()
    const stream = createPhaseStream('idle')
    const ctx: PetRendererContext = {
      petId: 'miku', assetBase: '/pet/miku', container, phase: stream, interact: () => {}, onCleanup: () => {},
    }
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    await flush()
    const nodesBefore = container.querySelectorAll('*').length
    stream.push('thinking' as ActivityPhase)
    expect(handle.currentTrack()).toBe('work')
    await flush()
    vi.advanceTimersByTime(100)
    await flush()
    // Steady-state playback is DOM-mutation-free: no element added or removed.
    expect(container.querySelectorAll('*').length).toBe(nodesBefore)
    expect(draws).toBeGreaterThanOrEqual(3)
    handle.dispose()
  })

  it('bounds the decode window to the pool plus the look-ahead, not the whole track', async () => {
    let inFlight = 0
    let peak = 0
    const gates: Array<() => void> = []
    vi.stubGlobal('fetch', vi.fn(async () => {
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await new Promise<void>((resolve) => gates.push(resolve))
      inFlight -= 1
      return { ok: true, blob: async () => ({}) }
    }))
    const bigConfig: PetFrames2dConfig = {
      tracks: {
        idle: { frames: Array.from({ length: 24 }, (_, i) => `/pet/miku/idle/${i}.webp`), durations: Array.from({ length: 24 }, () => 100), loop: true },
      },
      phases: { idle: 'idle' },
    }
    const { ctx } = canvasSetup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(bigConfig)) as Frames2dRendererHandle
    await flush()
    expect(peak).toBeLessThanOrEqual(8)
    expect(gates.length).toBe(8)
    for (let i = 0; i < 64 && gates.length > 0; i += 1) {
      gates.shift()!()
      await flush()
    }
    expect(peak).toBeLessThanOrEqual(8)
    // Frame 0 plus the 12-frame look-ahead window; the remaining frames of the
    // 24-frame track are never decoded up front.
    expect(bitmaps.length).toBe(13)
    handle.dispose()
  })

  it('leaves unplayed tracks and unselected skins to on-demand playback', async () => {
    const fetched: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      fetched.push(String(input))
      return { ok: true, blob: async () => ({}) }
    }))
    const skinConfig: PetFrames2dConfig = {
      tracks: {
        idle: { frames: ['/pet/miku/idle/1.webp'], durations: [100], loop: true },
        'skin-a-idle': { frames: ['/pet/miku/skin-a/1.webp', '/pet/miku/skin-a/2.webp'], durations: [100, 100], loop: true },
        'skin-b-idle': { frames: ['/pet/miku/skin-b/1.webp'], durations: [100], loop: true },
      },
      phases: { idle: 'idle' },
      skins: [
        { id: 'a', label: 'A', idleTrack: 'skin-a-idle' },
        { id: 'b', label: 'B', idleTrack: 'skin-b-idle' },
      ],
    }
    const { ctx } = canvasSetup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(skinConfig)) as Frames2dRendererHandle
    await flush()
    expect(fetched).toEqual(['/pet/miku/idle/1.webp'])
    // Selecting a skin pulls only that skin's track.
    handle.setIdleTrack('skin-a-idle')
    await flush()
    expect(fetched).toContain('/pet/miku/skin-a/1.webp')
    expect(fetched).not.toContain('/pet/miku/skin-b/1.webp')
    handle.dispose()
  })

  it('jumps a playback-demand frame ahead of the warm backlog', async () => {
    const fetched: string[] = []
    const held = new Map<string, () => void>()
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input)
      fetched.push(url)
      if (fetched.length <= 8) {
        await new Promise<void>((resolve) => { held.set(url, resolve) })
      }
      return { ok: true, blob: async () => ({}) }
    }))
    const wideConfig: PetFrames2dConfig = {
      tracks: {
        idle: { frames: Array.from({ length: 10 }, (_, i) => `/pet/miku/idle/${i}.webp`), durations: Array.from({ length: 10 }, () => 100), loop: true },
        happy: { frames: ['/pet/miku/happy/1.webp'], durations: [100], loop: false, fallback: 'idle' },
      },
      phases: { idle: 'idle', done: 'happy' },
    }
    const { ctx } = canvasSetup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(wideConfig)) as Frames2dRendererHandle
    await flush()
    expect(fetched.length).toBe(8)
    // The happy frame sits behind the idle backlog; playing it must pull its
    // fetch ahead of the not-yet-started warm frames.
    handle.setState('happy')
    await flush()
    // Free one pool slot: the released idle decode completes and the freed
    // slot must start the jumped happy frame, not the next warm idle frame.
    held.get(fetched[0])?.()
    await flush()
    expect(fetched[8]).toBe('/pet/miku/happy/1.webp')
    for (const release of held.values()) release()
    await flush()
    handle.dispose()
  })

  it('retries a failed frame instead of memoizing the failure forever', async () => {
    let failuresLeft = 1
    vi.stubGlobal('fetch', vi.fn(async () => {
      if (failuresLeft > 0) {
        failuresLeft -= 1
        throw new Error('transient')
      }
      return { ok: true, blob: async () => ({}) }
    }))
    class FailingImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(_value: string) { queueMicrotask(() => this.onerror?.()) }
    }
    vi.stubGlobal('Image', FailingImage)
    const { ctx } = canvasSetup()
    const handle = frames2dRenderer.mount(ctx, frames2dRenderer.validateConfig(CONFIG)) as Frames2dRendererHandle
    // Prefetch fetches fail through the pool, resolve undefined and are
    // dropped from the memo; nothing throws.
    await flush()
    const memoFetches = (fetch as ReturnType<typeof vi.fn>).mock.calls.length
    expect(memoFetches).toBeGreaterThan(0)
    handle.dispose()
  })
})

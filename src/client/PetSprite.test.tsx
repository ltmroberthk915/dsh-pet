// @vitest-environment jsdom
/**
 * PetSprite care-panel interactions. The panel action row is feed / keep /
 * hide: "命名" (the old rename form) is gone, replaced by the conversation
 * keep toggle ("对话专宠").
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { PetSprite, type PetSpriteProps } from './PetSprite.tsx'
import { OutfitFilter, petOutfit } from './OutfitFilter.tsx'
import { OUTFITS } from '../session-colors.ts'
import { t } from './locales.ts'
import type { PetStateView } from '../service.ts'
import type { PetDefinition, PetTrackDef } from '../registry.ts'
import type { PetAnimation } from '../state.ts'
import type { DecorationView } from '../contracts/status-decoration.ts'

/** A minimal pet definition (geometry + tracks) as served by the host. */
function petDefinition(): PetDefinition {
  const track = (frames: number[], durations: number[], loop = true, fallback?: PetAnimation): PetTrackDef => ({
    frames,
    durations,
    loop,
    ...(fallback === undefined ? {} : { fallback }),
  })
  return {
    id: 'whale-girl',
    displayName: '鲸鱼娘',
    description: '测试用鲸鱼娘',
    renderer: 'sprite2d',
    cell: { width: 192, height: 208 },
    columns: 8,
    rows: [6, 8, 8, 4, 5, 8, 6, 6, 6],
    atlasRows: 9,
    tracks: {
      idle: track([0, 1, 2, 3, 4, 5], [400, 400, 400, 400, 400, 400]),
      'running-right': track([0, 1, 2, 3, 4, 5, 6, 7], [225, 225, 225, 225, 225, 225, 225, 225]),
      'running-left': track([0, 1, 2, 3, 4, 5, 6, 7], [225, 225, 225, 225, 225, 225, 225, 225]),
      waving: track([0, 1, 2, 3], [350, 350, 350, 350]),
      jumping: track([0, 1, 2, 3, 4], [300, 300, 300, 300, 300], false, 'idle'),
      failed: track([0, 1, 2, 3, 4, 5, 6, 7], [450, 450, 450, 450, 450, 450, 450, 450], false, 'idle'),
      waiting: track([0, 1, 2, 3, 4, 5], [450, 450, 450, 450, 450, 450]),
      running: track([0, 1, 2, 3, 4, 5], [250, 250, 250, 250, 250, 250]),
      review: track([0, 1, 2, 3, 4, 5], [550, 550, 550, 550, 550, 550]),
    },
    atlasUrl: '/pet/whale-girl/spritesheet.webp',
    manifestUrl: '/pet/whale-girl/pet.json',
  }
}

/** Snapshot fixture: idle whale girl named 泡泡. */
const snapshot: PetStateView = {
  animation: 'idle',
  phase: 'idle',
  sessionActive: true,
  affinity: {
    points: 0,
    rank: '幼鲸',
    rankEmoji: '*',
    pets: 0,
    feeds: 0,
    turns: 0,
    petCooldown: false,
    feedCooldown: false,
  },
  display: { visible: true, size: 160, right: 24, bottom: 20, bubbleScale: 1, hoverPanelEnabled: true },
  pet: { id: 'whale-girl', displayName: '鲸鱼娘', description: '测试用鲸鱼娘' },
  name: '泡泡',
  treats: { stocked: 3, max: 5 },
}

beforeAll(() => {
  // Deterministic zh copy for button labels.
  document.documentElement.lang = 'zh'
  // Prefer-reduced-motion matches: the sprite loop then never schedules
  // requestAnimationFrame, keeping the test free of animation timers.
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  })
})

afterEach(() => {
  cleanup()
  delete window.dshPetOverlay
  vi.restoreAllMocks()
})

/** Build the mocked props for one render. */
function petProps(overrides: Partial<PetSpriteProps> = {}): PetSpriteProps {
  return {
    snapshot,
    definition: petDefinition(),
    display: snapshot.display,
    feedback: null,
    onPet: vi.fn(),
    onFeed: vi.fn(),
    onHide: vi.fn(),
    onDragEnd: vi.fn(),
    onToggleKeep: vi.fn(),
    onOpenSession: vi.fn(),
    onFeedbackDone: vi.fn(),
    t,
    ...overrides,
  }
}

it('maps legacy brown hair to a local skin-protecting filter on frames and sheets', () => {
  const color = { palette: 'ds' as const, hue: 169 }
  const props = petProps({ snapshot: { ...snapshot, color } })
  const maid: PetDefinition = { ...props.definition, id: 'whale-fish', renderer: 'frames2d' }
  const view = render(<PetSprite {...props} definition={maid} visual={<canvas />} />)
  const sprite = () => document.querySelector<HTMLElement>('[data-dsh-pet-animation]')!
  expect(sprite().querySelector('canvas')).toBeTruthy()
  const mask = document.querySelector('svg filter')!
  expect(sprite().style.filter).toContain('#' + mask.id)
  expect(mask.querySelector('[operator="atop"]')?.getAttribute('in2')).toBe('SourceGraphic')
  expect(mask.querySelector('[type="hueRotate"]')).toBeNull()
  const brown = mask.querySelector('feFuncR')?.getAttribute('tableValues')
  expect(brown).toBeTruthy()

  const whale = { ...props.definition, id: 'whale-girl-refined', atlasUrl: '/pet/whale-girl-refined/spritesheet.webp' }
  const sheet = '/pet/whale-girl-refined/palettes/ds.png'
  view.rerender(<PetSprite {...props} definition={whale} preparedUrl={sheet}
    snapshot={{ ...snapshot, color: { palette: 'gpt', outfit: 'chestnut' } }} />)
  expect(sprite().style.backgroundImage).toContain(sheet)
  expect(sprite().style.filter).toContain('#' + mask.id)
  expect(document.querySelector('svg filter feFuncR')?.getAttribute('tableValues')).toBe(brown)
  view.rerender(<PetSprite {...props} definition={whale} snapshot={snapshot} />)
  expect(document.querySelector('svg filter')).toBeNull()
  expect(sprite().style.filter).toBe('')
})

it('excludes irises from the SVG clip mask only for GLM in jade', () => {
  const view = render(<OutfitFilter id="sample" petId="glm" outfit="jade" />)
  expect(view.container.querySelector('[result="withoutEyes"]')?.getAttribute('operator')).toBe('out')
  expect(view.container.querySelector('[in2="withoutEyes"]')).toBeTruthy()
  view.rerender(<OutfitFilter id="sample" petId="glm" outfit="mist" />)
  expect(view.container.querySelector('[result="withoutEyes"]')).toBeNull()
  view.rerender(<OutfitFilter id="sample" petId="grok" outfit="jade" />)
  expect(view.container.querySelector('[result="withoutEyes"]')).toBeNull()
})

it.each(['whale-fish', 'whale-girl-refined', 'claude', 'grok', 'minimax'])('protects cheeks, blush and hands in %s', petId => {
  const view = render(<OutfitFilter id="sample" petId={petId} outfit="mist" />)
  // Evaluate the three selection channels from the actual SVG on samples
  // taken from the idle drawings, including the reported brown-hair pose.
  const m = view.container.querySelector('feColorMatrix')!.getAttribute('values')!.trim().split(/\s+/).map(Number)
  const selected = (r: number, g: number, b: number) => [0, 5, 10].some(i =>
    (r * m[i]! + g * m[i + 1]! + b * m[i + 2]!) / 255 + m[i + 3]! + m[i + 4]! > 0)
  expect(selected(242, 219, 209)).toBe(false)
  expect(selected(230, 162, 159)).toBe(false)
  expect(selected(248, 210, 238)).toBe(false)
  expect(selected(204, 180, 160)).toBe(false)
  expect(selected(255, 255, 255)).toBe(false)
  expect(selected(75, 95, 152)).toBe(true)
  expect(selected(50, 72, 131)).toBe(true)
})

it('gives base-only frame records a stable look without changing single mode or overriding saved choices', () => {
  const base = { palette: 'ds' as const }
  const lookup = (session: string) => petOutfit('whale-fish', base, session)
  const sessions = Array.from({ length: OUTFITS.length + 1 }, (_, i) => 'session-' + String.fromCharCode(65 + i))
  const first = sessions.map(lookup)
  expect(new Set(first)).toEqual(new Set([undefined, ...OUTFITS]))
  expect([...sessions].reverse().map(lookup).reverse()).toEqual(first)
  expect(petOutfit('whale-fish', base)).toBeUndefined()
  expect(petOutfit('whale-girl-refined', base, 's0')).toBeUndefined()
  for (const outfit of OUTFITS) expect(petOutfit('whale-fish', { ...base, outfit }, 's0')).toBe(outfit)
})

it('isolates simultaneous outfits and leaves the business whale and custom pets alone', () => {
  for (const [id, outfit] of [['whale-fish', 'lilac'], ['claude', 'mist'], ['blue-whale-business', 'rose'], ['custom', 'rose']] as const) {
    const props = petProps({ snapshot: { ...snapshot, color: { palette: 'ds', outfit } } })
    render(<PetSprite {...props} definition={{ ...props.definition, id }} visual={<canvas />} />)
  }
  const masks = document.querySelectorAll('svg filter')
  expect(masks).toHaveLength(2)
  expect(masks[0]!.id).not.toBe(masks[1]!.id)
  const filters = Array.from(document.querySelectorAll<HTMLElement>('[data-dsh-pet-animation]'), el => el.style.filter)
  expect(filters).toEqual([expect.stringContaining('#' + masks[0]!.id), expect.stringContaining('#' + masks[1]!.id), '', ''])
})

describe('bubble-only status and mouse actions', () => {
  it('keeps a ready bubble without loading an image or reserving the sprite box, then restores the image', () => {
    const image = vi.spyOn(window, 'Image')
    const props = petProps({ display: { ...snapshot.display, bubbleOnly: true },
      visual: <canvas data-testid="hidden-renderer" />, hud: <span data-testid="hidden-hud" /> })
    const view = render(<PetSprite {...props} />)
    expect(screen.getByText('随时就绪')).toBeTruthy()
    expect(document.querySelector('[data-dsh-pet-animation]')).toBeNull()
    expect(screen.queryByTestId('hidden-renderer')).toBeNull()
    expect(screen.queryByTestId('hidden-hud')).toBeNull()
    expect(image).not.toHaveBeenCalled()
    view.rerender(<PetSprite {...props} display={{ ...props.display, bubbleOnly: false }} />)
    expect(screen.queryByText('随时就绪')).toBeNull()
    expect(document.querySelector('[data-dsh-pet-animation]')).toBeTruthy()
    expect(screen.getByTestId('hidden-renderer')).toBeTruthy()
  })

  it('preserves actual tool status and displays background-session bubbles without a pet image', () => {
    const props = petProps({ display: { ...snapshot.display, bubbleOnly: true },
      snapshot: { ...snapshot, primary: false, sessionId: 'shell', phase: 'tool',
        sessions: [{ sessionId: 'shell', animation: 'running', phase: 'tool', bubble: '等待 pwsh-8 响应', whisper: '闲聊' }] } })
    render(<PetSprite {...props} />)
    const bubble = screen.getByText('等待 pwsh-8 响应')
    expect(screen.queryByText('随时就绪')).toBeNull()
    expect(screen.queryByText('闲聊')).toBeNull()
    fireEvent.click(bubble)
    expect(props.onOpenSession).toHaveBeenCalledWith('shell')
    expect(props.onPet).not.toHaveBeenCalled()
  })

  it('uses one left click to restore DSH and one right click to pet and open the care panel', () => {
    const openMain = vi.fn().mockResolvedValue(undefined)
    window.dshPetOverlay = { drag: vi.fn(), call: vi.fn(), interactive: vi.fn(), openMain, subscribe: () => () => {} }
    const props = petProps({ display: { ...snapshot.display, hoverPanelEnabled: false },
      snapshot: { ...snapshot, currentSessionId: 'main' }, onGameplayTap: vi.fn() })
    render(<PetSprite {...props} />)
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    vi.spyOn(sprite, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
    fireEvent.click(sprite)
    expect(openMain).toHaveBeenCalledWith('main')
    expect(props.onPet).not.toHaveBeenCalled()
    expect(props.onGameplayTap).not.toHaveBeenCalled()
    fireEvent.contextMenu(sprite, { clientX: 25, clientY: 20 })
    expect(props.onPet).toHaveBeenCalledOnce()
    expect(props.onGameplayTap).toHaveBeenCalledWith(.25, .2)
    expect(screen.getByText('保持对话专宠')).toBeTruthy()
    expect(openMain).toHaveBeenCalledOnce()
  })

  it('drags the bubble, skips the trailing click, and still opens the care panel by right click', () => {
    const openMain = vi.fn().mockResolvedValue(undefined), drag = vi.fn()
    window.dshPetOverlay = { drag, call: vi.fn(), interactive: vi.fn(), openMain, subscribe: () => () => {} }
    const props = petProps({ display: { ...snapshot.display, bubbleOnly: true, hoverPanelEnabled: false } })
    render(<PetSprite {...props} />)
    const bubble = screen.getByText('随时就绪')
    fireEvent.pointerDown(bubble, { button: 0, pointerId: 1, screenX: 100, screenY: 100 })
    fireEvent.pointerMove(bubble, { pointerId: 1, screenX: 140, screenY: 120 })
    fireEvent.pointerUp(bubble, { pointerId: 1 })
    fireEvent.click(bubble)
    expect(drag.mock.calls.map(args => args[0])).toEqual(['start', 'move', 'end'])
    expect(openMain).not.toHaveBeenCalled()
    fireEvent.contextMenu(bubble)
    expect(props.onPet).toHaveBeenCalledOnce()
    expect(screen.getByText('隐藏')).toBeTruthy()
    fireEvent.click(screen.getByText('隐藏'))
    expect(props.onHide).toHaveBeenCalledOnce()
  })
})

describe('refined whale token playback', () => {
  it('holds a shared leg frame across stationary actions and releases it for running and jumping', () => {
    const definition = { ...petDefinition(), id: 'whale-girl-refined', columns: 16 }
    const props = petProps({ definition, display: { ...snapshot.display, size: 208 } })
    const view = render(<PetSprite {...props} />)
    const legs = document.querySelector<HTMLElement>('[data-dsh-pet-planted]')!
    const frame = document.querySelector<HTMLElement>('[data-dsh-pet-registered-frame]')!
    for (const animation of ['idle', 'waving', 'waiting', 'running', 'review', 'failed'] as const) {
      view.rerender(<PetSprite {...props} snapshot={{ ...snapshot, animation }} />)
      expect(legs.style.display).toBe('block')
      expect(legs.style.backgroundPosition).toBe('0px 0px')
      expect(frame.dataset.track).toBe(animation)
      expect(frame.style.transform).not.toBe('')
    }
    for (const animation of ['running-right', 'running-left', 'jumping'] as const) {
      view.rerender(<PetSprite {...props} snapshot={{ ...snapshot, animation }} />)
      expect(legs.style.display).toBe('none')
      expect(frame.dataset.track).toBe(animation)
    }
    view.rerender(<PetSprite {...props} snapshot={{ ...snapshot, animation: 'review' }} display={{ ...props.display, size: 416 }} />)
    expect(legs.style.display).toBe('block')
    expect(legs.style.backgroundPosition).toBe('0px 0px')
    expect(legs.style.backgroundSize).toBe('6144px 3744px')
    fireEvent.contextMenu(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(props.onPet).toHaveBeenCalledOnce()
  })

  it.each(['running-right', 'running-left'] as const)('retimes %s through generation and tool execution, preserving the frame when tok/s changes', animation => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList)
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    let tick: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { tick = callback; return 1 })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const definition = { ...petDefinition(), id: 'whale-girl-refined' }
    const state: PetStateView = { ...snapshot, animation, phase: 'tool', generation: 'tool-arguments',
      performance: { tokensPerSecond: 150, source: 'sessionStats', sessionId: 'a' } }
    const display = { ...snapshot.display, animationMode: 'tick' as const, animationTickSlope: .1, animationTickIntercept: 5 }
    const props = petProps({ definition, snapshot: state, display })
    const view = render(<PetSprite {...props} />)
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    expect(parseFloat(sprite.style.backgroundPosition)).toBe(0)
    now = 90; act(() => tick?.(now))
    const advanced = sprite.style.backgroundPosition
    expect(parseFloat(advanced)).toBeLessThan(0)
    view.rerender(<PetSprite {...props} snapshot={{ ...state, performance: { ...state.performance!, tokensPerSecond: 250 } }} />)
    expect(sprite.style.backgroundPosition).toBe(advanced)
    view.rerender(<PetSprite {...props} snapshot={{ ...state, generation: undefined }} />)
    expect(sprite.style.backgroundPosition).toBe(advanced)
    now = 180; act(() => tick?.(now))
    expect(parseFloat(sprite.style.backgroundPosition)).toBeLessThan(parseFloat(advanced))
  })

  it('waves once for a request, then waits, and never masks token generation or retries the same greeting', () => {
    vi.useFakeTimers()
    try {
      const definition = { ...petDefinition(), id: 'whale-girl-refined' }
      const state: PetStateView = { ...snapshot, phase: 'tool', animation: 'waiting', waveKey: 'ask-1' }
      const props = petProps({ definition, snapshot: state })
      const view = render(<PetSprite {...props} />)
      const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
      expect(sprite.style.backgroundPosition).toBe('0px -480px')
      act(() => vi.advanceTimersByTime(1401))
      expect(sprite.style.backgroundPosition).toBe('0px -960px')
      view.rerender(<PetSprite {...props} snapshot={{ ...state }} />)
      expect(sprite.style.backgroundPosition).toBe('0px -960px')
      view.rerender(<PetSprite {...props} snapshot={{ ...state, waveKey: 'ask-2', generation: 'text', animation: 'running-right' }} />)
      expect(sprite.style.backgroundPosition).toBe('0px -160px')
      view.rerender(<PetSprite {...props} snapshot={{ ...state, waveKey: 'ask-2' }} />)
      expect(sprite.style.backgroundPosition).toBe('0px -960px')
      view.unmount()
    } finally { vi.useRealTimers() }
  })
})

describe('small companion bubble permissions', () => {
  it('suppresses status, whisper and feedback while small, then restores them on promotion', () => {
    const small: PetStateView = { ...snapshot, primary: false, sessionId: 'secondary', bubble: 'status copy',
      sessions: [{ sessionId: 'secondary', animation: 'running-right', phase: 'thinking', bubble: 'status copy', whisper: 'whisper copy' }] }
    const feedback = { text: 'feedback copy', kind: 'pet' as const, at: Date.now() }
    const props = petProps({ snapshot: small, feedback })
    const view = render(<PetSprite {...props} />)
    expect(screen.queryByText('feedback copy')).toBeNull()
    expect(screen.queryByText('whisper copy')).toBeNull()
    expect(screen.queryByText('status copy')).toBeNull()
    view.rerender(<PetSprite {...props} snapshot={{ ...small, primary: true }} />)
    expect(screen.getByText('feedback copy')).toBeTruthy()
    view.rerender(<PetSprite {...props} snapshot={{ ...small, primary: true }} feedback={null} />)
    expect(screen.getByText('whisper copy')).toBeTruthy()
    view.rerender(<PetSprite {...props} snapshot={small} feedback={null} />)
    expect(screen.queryByText('whisper copy')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(props.onOpenSession).toHaveBeenCalledWith('secondary')
  })
})

/**
 * Render the pet with mocked callbacks; the returned result is the RTL view.
 * A keep handler is always injected unless the case overrides it, so the panel
 * renders the "对话专宠" action.
 */
function renderPet(overrides: Partial<PetSpriteProps> = {}): ReturnType<typeof render> & {
  onToggleKeep: ReturnType<typeof vi.fn>
  onOpenSession: ReturnType<typeof vi.fn>
} {
  const onToggleKeep = vi.fn()
  const onOpenSession = vi.fn()
  const result = render(<PetSprite {...petProps({ onToggleKeep, onOpenSession, ...overrides })} />)
  return Object.assign(result, { onToggleKeep, onOpenSession })
}

describe('desktop pointer lifecycle', () => {
  function desktop() {
    const drag = vi.fn()
    window.dshPetOverlay = { drag, call: vi.fn(), interactive: vi.fn(), openMain: vi.fn().mockResolvedValue(undefined), subscribe: () => () => {} }
    return drag
  }
  it('owns a stationary hold immediately and ignores unrelated pointers', () => {
    const drag = desktop(), onDraggingChange = vi.fn(), onPet = vi.fn()
    renderPet({ onDraggingChange, onPet })
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    fireEvent.pointerDown(sprite, { button: 0, pointerId: 1 })
    expect(onDraggingChange).toHaveBeenLastCalledWith(true)
    fireEvent.pointerDown(sprite, { button: 0, pointerId: 2 })
    fireEvent.pointerUp(sprite, { button: 0, pointerId: 2 })
    expect(drag.mock.calls.map(args => args[0])).toEqual(['start'])
    expect(onDraggingChange).toHaveBeenCalledTimes(1)
    fireEvent.pointerUp(sprite, { button: 0, pointerId: 1 })
    expect(onDraggingChange.mock.calls.map(args => args[0])).toEqual([true, false])
    fireEvent.click(sprite)
    expect(onPet).not.toHaveBeenCalled()
    expect(window.dshPetOverlay?.openMain).toHaveBeenCalledOnce()
  })
  it('detects a native window drag when local coordinates stay fixed', () => {
    const drag = desktop(), onPet = vi.fn(), onDraggingChange = vi.fn()
    renderPet({ onPet, onDraggingChange })
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    fireEvent.pointerDown(sprite, { button: 0, pointerId: 1, clientX: 30, clientY: 30, screenX: 300, screenY: 300 })
    fireEvent.pointerMove(sprite, { pointerId: 1, clientX: 30, clientY: 30, screenX: 330, screenY: 300 })
    fireEvent.pointerUp(sprite, { button: 0, pointerId: 1 })
    fireEvent.click(sprite)
    expect(drag.mock.calls.map(args => args[0])).toEqual(['start', 'move', 'end'])
    expect(onDraggingChange.mock.calls.map(args => args[0])).toEqual([true, false])
    expect(onPet).not.toHaveBeenCalled()
    expect(window.dshPetOverlay?.openMain).not.toHaveBeenCalled()
  })
  it.each(['lostpointercapture', 'pointercancel'])('ends a drag on %s once', event => {
    const drag = desktop()
    renderPet()
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    fireEvent.pointerDown(sprite, { button: 0, pointerId: 1 })
    fireEvent(sprite, new PointerEvent(event, { bubbles: true, pointerId: 1 }))
    fireEvent.pointerUp(sprite, { button: 0, pointerId: 1 })
    expect(drag.mock.calls.map(args => args[0])).toEqual(['start', 'end'])
  })
  it('releases a drag on focus loss and ignores the right mouse button', () => {
    const drag = desktop()
    renderPet()
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    fireEvent.pointerDown(sprite, { button: 2, pointerId: 1 })
    expect(drag).not.toHaveBeenCalled()
    fireEvent.pointerDown(sprite, { button: 0, pointerId: 2 })
    fireEvent.blur(window)
    expect(drag.mock.calls.map(args => args[0])).toEqual(['start', 'end'])
  })
})

describe('quiet care panel and business whale base size', () => {
  it('defaults to quiet hover, allows deliberate right-click access, and responds to the setting', () => {
    renderPet({ display: { ...snapshot.display, hoverPanelEnabled: undefined } })
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    fireEvent.pointerOver(sprite)
    expect(screen.queryByText('保持对话专宠')).toBeNull()
    fireEvent.contextMenu(sprite)
    expect(screen.getByText('保持对话专宠')).toBeTruthy()
    fireEvent.keyDown(sprite, { key: 'Escape' })
    expect(screen.queryByText('保持对话专宠')).toBeNull()
    cleanup()
    renderPet({ display: { ...snapshot.display, hoverPanelEnabled: true } })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('保持对话专宠')).toBeTruthy()
  })

  it.each([32, 160, 320, 1024, Math.round(160 * 0.527)])('shrinks the business whale artwork and hit area at base size %s', size => {
    renderPet({ definition: { ...petDefinition(), id: 'blue-whale-business', cell: { width: 192, height: 128 } }, display: { ...snapshot.display, size } })
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    expect(sprite.style.height).toBe(Math.round(size * 0.75) + 'px')
    expect(sprite.style.width).toBe(Math.round(size * 0.75 * 1.5) + 'px')
    expect((sprite.parentElement as HTMLElement).style.height).toBe(sprite.style.height)
  })
})

describe('PetSprite custom visual (pet-center M3)', () => {
  it('renders the visual inside the sprite box and skips the atlas background', () => {
    renderPet({ visual: <canvas data-testid="custom-visual" /> })
    const spriteEl = screen.getByRole('button', { name: '鲸鱼娘' })
    expect(spriteEl.querySelector('[data-testid="custom-visual"]')).toBeTruthy()
    // The atlas background never applies while a renderer visual owns the box.
    expect(spriteEl.style.backgroundImage).toBe('')
  })
})

describe('PetSprite hide control (#1126)', () => {
  it('does not render an intrusive corner close button and allows hiding via hover panel', () => {
    const onHide = vi.fn()
    const onPet = vi.fn()
    renderPet({ onHide, onPet })

    expect(screen.queryByTestId('pet-close')).toBeNull()

    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    const hideBtn = screen.getByText('隐藏')
    fireEvent.click(hideBtn)

    expect(onHide).toHaveBeenCalledTimes(1)
    expect(onPet).not.toHaveBeenCalled()
  })
})

describe('PetSprite affinity rank localization (#1226)', () => {
  it('localizes the rank name in the hover panel when document language is en', () => {
    document.documentElement.lang = 'en'
    try {
      renderPet({
        snapshot: {
          ...snapshot,
          affinity: { ...snapshot.affinity, rank: '幼鲸' },
        },
      })
      fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
      expect(screen.getByText('Affinity Baby Whale')).toBeTruthy()
    } finally {
      document.documentElement.lang = 'zh'
    }
  })
})

describe('PetSprite conversation keep action (对话专宠)', () => {
  it('replaces the rename form with a keep toggle in the care panel', () => {
    renderPet()
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('保持对话专宠')).toBeTruthy()
    // The rename affordance is gone: no button and no name input.
    expect(screen.queryByText('改名')).toBeNull()
    expect(screen.queryByPlaceholderText('输入新名字')).toBeNull()
  })

  it('keeps the conversation when clicked from the unkept state', () => {
    const result = renderPet({ kept: false })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    const button = screen.getByRole('button', { name: '保持对话专宠' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button)
    expect(result.onToggleKeep).toHaveBeenCalledTimes(1)
    expect(result.onToggleKeep).toHaveBeenCalledWith(true)
  })

  it('releases an already kept conversation through the same button', () => {
    const result = renderPet({ kept: true })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    const button = screen.getByRole('button', { name: '取消对话专宠' })
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.title).toBe('保持后，这条会话完成、你离开它，宠物仍留在这里')
    fireEvent.click(button)
    expect(result.onToggleKeep).toHaveBeenCalledWith(false)
  })

  it('hides the action when no keep handler is injected', () => {
    renderPet({ onToggleKeep: undefined })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('喂食')).toBeTruthy()
    expect(screen.queryByText('保持对话专宠')).toBeNull()
    expect(screen.queryByText('取消对话专宠')).toBeNull()
  })
})

describe('PetSprite hover panel placement', () => {
  it('keeps the complete long name in the title and opens settings from the focused panel only', () => {
    const onOpenSettings = vi.fn()
    const name = '豆包酱的超长名字测试 · 绑定的测试会话'
    renderPet({ snapshot: { ...snapshot, name }, onOpenSettings })
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    fireEvent.contextMenu(sprite)
    const panel = screen.getByRole('group', { name })
    expect(document.activeElement).toBe(panel)
    expect(screen.getByTitle(name).textContent).toBe(name)
    fireEvent.keyDown(document.body, { altKey: true, code: 'Comma' })
    fireEvent.keyDown(panel, { ctrlKey: true, code: 'Comma' })
    expect(onOpenSettings).not.toHaveBeenCalled()
    fireEvent.keyDown(panel, { altKey: true, code: 'Comma' })
    expect(onOpenSettings).toHaveBeenCalledOnce()
    expect(panel.isConnected).toBe(false)
    fireEvent.contextMenu(sprite)
    fireEvent.click(screen.getByRole('button', { name: '打开宠物设置' }))
    expect(onOpenSettings).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('group', { name })).toBeNull()
  })

  it('keeps the library on the play page and returns to the same panel on Escape', () => {
    renderPet({ definition: { ...petDefinition(), id: 'whale-fish' } })
    fireEvent.contextMenu(screen.getByRole('button', { name: '鲸鱼娘' }))
    const panel = screen.getByRole('group')
    expect(screen.queryByRole('combobox')).toBeNull()
    fireEvent.click(screen.getByText('玩法'))
    expect(screen.getByLabelText('原版动作库').querySelectorAll('option')).toHaveLength(116)
    expect(screen.queryByText('喂食')).toBeNull()
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(screen.getByText('喂食')).toBeTruthy()
    expect(screen.queryByRole('combobox')).toBeNull()
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(panel.isConnected).toBe(false)
  })

  it('places the panel above when an old saved position leaves no room below', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.style.bottom !== '') {
        return { top: 720, right: 1256, bottom: 880, left: 1108, width: 148, height: 160, x: 1108, y: 720, toJSON: () => ({}) }
      }
      return { top: 888, right: 1259, bottom: 974, left: 1105, width: 154, height: 86, x: 1105, y: 888, toJSON: () => ({}) }
    })

    renderPet({ display: { ...snapshot.display, bottom: 20 } })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))

    const panel = screen.getByText('保持对话专宠').closest('[data-placement]') as HTMLElement
    expect(panel.getAttribute('data-placement')).toBe('above')
    // No bubble above the sprite: the panel keeps its default 8px gap.
    expect(panel.style.marginBottom).toBe('')
  })

  it('lifts the above-panel clear of the status bubble instead of overlapping it', () => {
    // Regression: the fallback above-placement anchored the panel at the
    // sprite's top edge — the exact region the status bubble occupies — so
    // the panel covered the bubble. The panel must now ride above it.
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.className.includes('bubbleStack')) {
        // The bubble area (stack wrapping the status bubble): 40px tall.
        return { top: 650, right: 1200, bottom: 690, left: 1120, width: 80, height: 40, x: 1120, y: 650, toJSON: () => ({}) }
      }
      // Sprite (bottom 974 of a 900px viewport) and panel (86px tall).
      return { top: 888, right: 1259, bottom: 974, left: 1105, width: 154, height: 86, x: 1105, y: 888, toJSON: () => ({}) }
    })

    renderPet({
      snapshot: { ...snapshot, bubble: '正在思考' },
      display: { ...snapshot.display, bottom: 20 },
    })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))

    const panel = screen.getByText('保持对话专宠').closest('[data-placement]') as HTMLElement
    expect(panel.getAttribute('data-placement')).toBe('above')
    // 40px bubble height + 14px (8px base gap + 6px clearance).
    expect(panel.style.marginBottom).toBe('54px')
    // The bubble stays rendered while the lifted panel is open.
    expect(screen.queryByText('正在思考')).not.toBeNull()
  })

  it('lifts the above-panel clear of the session bubble stack', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.className.includes('bubbleStack')) {
        // Two stacked bubbles: 88px tall.
        return { top: 600, right: 1200, bottom: 688, left: 1100, width: 100, height: 88, x: 1100, y: 600, toJSON: () => ({}) }
      }
      return { top: 888, right: 1259, bottom: 974, left: 1105, width: 154, height: 86, x: 1105, y: 888, toJSON: () => ({}) }
    })

    renderPet({
      snapshot: {
        ...snapshot,
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep' },
        ],
      },
      display: { ...snapshot.display, bottom: 20 },
    })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))

    const panel = screen.getByText('保持对话专宠').closest('[data-placement]') as HTMLElement
    expect(panel.getAttribute('data-placement')).toBe('above')
    // 88px stack height + 14px clearance.
    expect(panel.style.marginBottom).toBe('102px')
  })
})

describe('PetSprite status bubble', () => {
  const workingSnapshot: PetStateView = {
    ...snapshot,
    animation: 'running',
    phase: 'thinking',
    bubble: '正在思考',
  }

  it('renders host activity when no interaction feedback is active', () => {
    renderPet({ snapshot: workingSnapshot })
    expect(screen.queryByText('正在思考')).not.toBeNull()
  })

  it('lets transient interaction feedback replace host activity', () => {
    renderPet({
      snapshot: workingSnapshot,
      feedback: { text: '摸摸成功', kind: 'pet', at: 1 },
    })
    expect(screen.queryByText('摸摸成功')).not.toBeNull()
    expect(screen.queryByText('正在思考')).toBeNull()
  })

  /** Expand a collapsed session stack by hovering its bubble area. */
  function expandStack(): void {
    const stack = screen.getByText('正在思考').closest('div')
    expect(stack).not.toBeNull()
    fireEvent.pointerOver(stack!)
  }

  it('collapses concurrent sessions behind the display session bubble', () => {
    renderPet({
      snapshot: {
        ...workingSnapshot,
        bubble: '正在思考',
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep' },
        ],
      },
    })
    // Only the display session speaks; the other session hides behind the
    // '+1' badge so the pet never wears a tall bubble stack.
    expect(screen.getAllByText('正在思考')).toHaveLength(1)
    expect(screen.queryByText('正在使用 grep')).toBeNull()
    expect(screen.queryByRole('button', { name: '展开其余 1 个会话的气泡' })).not.toBeNull()
  })

  it('expands the collapsed stack on hover and on badge tap', () => {
    renderPet({
      snapshot: {
        ...workingSnapshot,
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep' },
        ],
      },
    })
    // Hover peek: extras appear, and leaving collapses them again.
    expandStack()
    expect(screen.queryByText('正在使用 grep')).not.toBeNull()
    fireEvent.pointerOut(screen.getByText('正在思考').closest('div')!)
    expect(screen.queryByText('正在使用 grep')).toBeNull()
    // Badge tap pins the stack open (touch path); tapping again collapses.
    fireEvent.click(screen.getByRole('button', { name: '展开其余 1 个会话的气泡' }))
    expect(screen.queryByText('正在使用 grep')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '收起会话气泡' }))
    expect(screen.queryByText('正在使用 grep')).toBeNull()
  })

  it('renders one bubble per concurrent session in the expanded stack', () => {
    renderPet({
      snapshot: {
        ...workingSnapshot,
        bubble: '正在思考',
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep' },
        ],
      },
    })
    expandStack()
    // The display session appears in the stack exactly once: the legacy
    // single bubble is not rendered on top of the session list.
    expect(screen.getAllByText('正在思考')).toHaveLength(1)
    expect(screen.queryByText('正在使用 grep')).not.toBeNull()
  })

  it('lets a session whisper take over its own bubble while others stay collapsed', () => {
    const { onOpenSession } = renderPet({
      snapshot: {
        ...workingSnapshot,
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考', whisper: '我在这儿陪着你呢，别急别急' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep' },
        ],
      },
    })
    // The lead session's bubble speaks ITS whisper instead of its status
    // copy; the collapsed extra session hides behind the badge.
    expect(screen.queryByText('我在这儿陪着你呢，别急别急')).not.toBeNull()
    expect(screen.queryByText('正在思考')).toBeNull()
    expect(screen.queryByText('正在使用 grep')).toBeNull()
    // Expanding reveals the other session's own bubble, untouched.
    fireEvent.pointerOver(screen.getByText('我在这儿陪着你呢，别急别急').closest('div')!)
    expect(screen.queryByText('正在使用 grep')).not.toBeNull()
    // The whisper-toned bubble stays clickable and still opens its session.
    fireEvent.click(screen.getByText('我在这儿陪着你呢，别急别急'))
    expect(onOpenSession).toHaveBeenCalledWith('s-a')
  })

  it('renders each session whisper on its own expanded bubble', () => {
    renderPet({
      snapshot: {
        ...workingSnapshot,
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考', whisper: 'A 的碎碎念' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep', whisper: 'B 的碎碎念' },
        ],
      },
    })
    fireEvent.pointerOver(screen.getByText('A 的碎碎念').closest('div')!)
    expect(screen.queryByText('A 的碎碎念')).not.toBeNull()
    expect(screen.queryByText('B 的碎碎念')).not.toBeNull()
    expect(screen.queryByText('正在思考')).toBeNull()
  })

  it('lets transient interaction feedback take over the whisper too', () => {
    renderPet({
      snapshot: {
        ...workingSnapshot,
        sessions: [{ sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考', whisper: '哼哧哼哧，大脑转得飞快～' }],
      },
      feedback: { text: '摸摸成功', kind: 'pet', at: 1 },
    })
    expect(screen.queryByText('摸摸成功')).not.toBeNull()
    expect(screen.queryByText('哼哧哼哧，大脑转得飞快～')).toBeNull()
  })

  it('lets feedback replace the whole session bubble stack', () => {
    renderPet({
      snapshot: {
        ...workingSnapshot,
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep' },
        ],
      },
      feedback: { text: '摸摸成功', kind: 'pet', at: 1 },
    })
    expect(screen.queryByText('摸摸成功')).not.toBeNull()
    expect(screen.queryByText('正在思考')).toBeNull()
    expect(screen.queryByText('正在使用 grep')).toBeNull()
  })

  it('clicking a session bubble navigates to that session', () => {
    const { onOpenSession } = renderPet({
      snapshot: {
        ...workingSnapshot,
        bubble: '正在思考',
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep' },
        ],
      },
    })
    // The collapsed stack must be expanded before its extras can be hit.
    fireEvent.pointerOver(screen.getByText('正在思考').closest('div')!)
    fireEvent.click(screen.getByText('正在使用 grep'))
    expect(onOpenSession).toHaveBeenCalledTimes(1)
    expect(onOpenSession).toHaveBeenCalledWith('s-b')
    fireEvent.click(screen.getByText('正在思考'))
    expect(onOpenSession).toHaveBeenCalledTimes(2)
    expect(onOpenSession).toHaveBeenCalledWith('s-a')
    // Petting stays on the sprite only: bubble clicks must not pet.
  })

  it('clicking the legacy single bubble does not navigate (no session identity)', () => {
    const { onOpenSession } = renderPet({ snapshot: workingSnapshot })
    fireEvent.click(screen.getByText('正在思考'))
    expect(onOpenSession).not.toHaveBeenCalled()
  })

  it('keeps session bubbles visible and clickable while the hover panel is open', () => {
    // Regression: the panel used to occupy the same region as the bubble
    // stack and hide it on hover, so reaching a bubble was impossible. The
    // panel now opens beside the sprite and the stack stays interactive.
    const { onOpenSession } = renderPet({
      snapshot: {
        ...workingSnapshot,
        sessions: [
          { sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考' },
          { sessionId: 's-b', animation: 'running-right', phase: 'tool', bubble: '正在使用 grep' },
        ],
      },
    })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    // The hover panel is open...
    expect(screen.queryByText('保持对话专宠')).not.toBeNull()
    // ...and the bubbles are still there, still clickable once the collapsed
    // stack is expanded by hovering it.
    fireEvent.pointerOver(screen.getByText('正在思考').closest('div')!)
    expect(screen.getByText('正在使用 grep')).not.toBeNull()
    fireEvent.click(screen.getByText('正在使用 grep'))
    expect(onOpenSession).toHaveBeenCalledWith('s-b')
  })
})

describe('PetSprite definition-driven render', () => {
  it('labels the sprite with the pet display name', () => {
    renderPet()
    expect(screen.queryByRole('button', { name: '鲸鱼娘' })).not.toBeNull()
  })

  it('shows the renamed snapshot name in the hover panel', () => {
    renderPet()
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.queryByText('泡泡')).not.toBeNull()
  })

  it('advances a configured scene sequence after the current track duration', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    vi.spyOn(performance, 'now').mockReturnValue(0)
    let nextFrame: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      nextFrame = callback
      return 1
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const definition = petDefinition()
    definition.sequences = {
      thinking: ['running', 'waiting', 'running', 'waiting', 'running'],
    }
    renderPet({
      definition,
      snapshot: { ...snapshot, animation: 'running', phase: 'thinking' },
      display: { ...snapshot.display, animationMode: 'native' },
    })
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    expect(sprite.style.backgroundPosition).toBe('0px -1120px')
    act(() => { nextFrame?.(1_500) })
    expect(sprite.style.backgroundPosition).toBe('0px -960px')
  })

  it('skips redundant backgroundPosition style assignments when frame coordinates do not change (issue #1013)', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    vi.spyOn(performance, 'now').mockReturnValue(0)
    let nextFrame: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      nextFrame = callback
      return 1
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    renderPet({
      snapshot: { ...snapshot, animation: 'idle', phase: 'idle' },
    })
    const sprite = screen.getByRole('button', { name: '鲸鱼娘' })
    const styleSetterSpy = vi.spyOn(sprite.style, 'backgroundPosition', 'set')
    // Idle frame 0 duration is 400ms. An intermediate tick at 16ms does not advance the frame.
    act(() => { nextFrame?.(16) })
    expect(styleSetterSpy).not.toHaveBeenCalled()
    // A tick past 400ms advances to frame 1 and should set backgroundPosition once.
    act(() => { nextFrame?.(410) })
    expect(styleSetterSpy).toHaveBeenCalledTimes(1)
  })
})

describe('PetSprite panel chrome from the voice pack (pet-center M4)', () => {
  const voicedDefinition = (): PetDefinition => ({
    ...petDefinition(),
    panel: {
      labels: { feed: '投喂', keep: '牵挂这条会话', hide: '藏起来' },
      stats: { rank: '好感 {rank}', treats: '鱼干 {n}', points: '{points} 分' },
    },
  })

  it('renders pack labels and stat formats, falling back per slot', () => {
    renderPet({ definition: voicedDefinition() })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('投喂')).toBeDefined()
    expect(screen.getByText('牵挂这条会话')).toBeDefined()
    expect(screen.getByText('藏起来')).toBeDefined()
    expect(screen.getByText('好感 幼鲸')).toBeDefined()
    expect(screen.getByText('鱼干 3')).toBeDefined()
    expect(screen.getByText('0 分')).toBeDefined()
  })

  it('uses the pack keep label politely and the dictionary release copy once kept', () => {
    // The pack words the keeping action; releasing is a state flip and always
    // speaks the dictionary's release copy (mirrors the conversation menu row).
    renderPet({ definition: voicedDefinition() })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('牵挂这条会话')).toBeTruthy()
    cleanup()
    renderPet({ definition: voicedDefinition(), kept: true })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    const button = screen.getByText('取消对话专宠').closest('button')!
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })

  it('hides actions the pack omits', () => {
    renderPet({
      definition: {
        ...petDefinition(),
        panel: { labels: { feed: '投喂' }, actions: ['feed'] },
      },
    })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('投喂')).toBeDefined()
    expect(screen.queryByText('保持对话专宠')).toBeNull()
    expect(screen.queryByText('隐藏')).toBeNull()
  })

  it('renders no action buttons when the pack hides them all', () => {
    renderPet({ definition: { ...petDefinition(), panel: { actions: [] } } })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.queryByText('喂食')).toBeNull()
    expect(screen.queryByText('保持对话专宠')).toBeNull()
    expect(screen.queryByText('隐藏')).toBeNull()
    // The stat rows keep rendering.
    expect(screen.getByText('亲密度 幼鲸')).toBeDefined()
    expect(screen.getByText('小鱼干 ×3')).toBeDefined()
  })

  it('keeps the i18n copy when the pet carries no panel', () => {
    renderPet()
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('喂食')).toBeDefined()
    expect(screen.getByText('保持对话专宠')).toBeDefined()
    expect(screen.getByText('隐藏')).toBeDefined()
    expect(screen.getByText('亲密度 幼鲸')).toBeDefined()
  })

  it('substitutes cross-slot placeholders in pack stat formats', () => {
    renderPet({ definition: { ...petDefinition(), panel: { stats: { treats: '鱼干 {n}（{points} 分，{rank}）' } } } })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    // The host whitelists {rank}/{n}/{points} in every stat slot, so a pack
    // format may reference any of them; all three live values substitute.
    expect(screen.getByText('鱼干 3（0 分，幼鲸）')).toBeDefined()
  })
})
describe('PetSprite gameplay entry in the hover panel (miku generalization)', () => {
  it('renders a 玩法 action and routes clicks to the HUD channel', () => {
    const onGameplayMenu = vi.fn()
    renderPet({ onGameplayMenu })
    // The entry lives in the hover panel; a closed panel shows no chrome.
    expect(screen.queryByText('玩法')).toBeNull()
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('玩法')).toBeDefined()
    fireEvent.click(screen.getByText('玩法'))
    expect(onGameplayMenu).toHaveBeenCalledTimes(1)
  })

  it('omits the 玩法 action when the pet carries no gameplay HUD', () => {
    renderPet()
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.queryByText('玩法')).toBeNull()
  })

  it('keeps the 玩法 entry when a voice pack hides every panel action', () => {
    renderPet({
      definition: { ...petDefinition(), panel: { actions: [] } },
      onGameplayMenu: vi.fn(),
    })
    fireEvent.pointerOver(screen.getByRole('button', { name: '鲸鱼娘' }))
    expect(screen.getByText('玩法')).toBeDefined()
    expect(screen.queryByText('喂食')).toBeNull()
  })
})

describe('PetSprite status decoration (pet-center M5, #567)', () => {
  const decoration: DecorationView = {
    apiVersion: 'x-org.linxin666.pet-center/status-decoration-v1',
    id: 'whale',
    assetBase: '/api/pet/decoration/whale',
    entryUrl: '/api/pet/decoration/whale/whale-frames.png',
    cell: { width: 64, height: 48 },
    columns: 4,
    durations: [160, 160, 160, 160],
    loop: true,
    phases: {
      idle: 'hide',
      waiting: { from: 0, to: 1 },
      thinking: { from: 0, to: 3 },
      done: { from: 2, to: 3 },
    },
  }

  const ornament = (): HTMLElement | null => document.body.querySelector('[data-dsh-pet-decoration="whale"]')

  it('renders an aria-hidden ornament inside the status bubble for a bound phase', () => {
    renderPet({ snapshot: { ...snapshot, bubble: '正在思考', phase: 'thinking', decoration } })
    const el = ornament()
    expect(el).not.toBeNull()
    expect(el!.getAttribute('aria-hidden')).toBe('true')
    expect(el!.style.backgroundImage).toContain('whale-frames.png')
    // The bubble keeps its semantics beside the ornament.
    const bubble = document.body.querySelector('[role="status"][aria-live="polite"]')
    expect(bubble).not.toBeNull()
    expect(bubble!.textContent).toContain('正在思考')
  })

  it('hides the ornament for phases bound to hide and for the idle default', () => {
    renderPet({ snapshot: { ...snapshot, bubble: '等待', phase: 'idle', decoration } })
    expect(ornament()).toBeNull()
  })

  it('holds the segment first frame under prefers-reduced-motion', () => {
    renderPet({ snapshot: { ...snapshot, bubble: '完成', phase: 'done', decoration } })
    const el = ornament()
    expect(el).not.toBeNull()
    // The harness matchMedia mock reports reduced motion, so the ornament
    // rests on the segment's first frame (column 2 of a 24px-wide frame).
    expect(el!.style.backgroundPosition).toBe('-48px 0px')
  })

  it('yields the bubble to the whisper (voice moment hides the ornament)', () => {
    renderPet({
      snapshot: {
        ...snapshot,
        phase: 'thinking',
        decoration,
        sessions: [{ sessionId: 's-a', animation: 'running', phase: 'thinking', bubble: '正在思考', whisper: '冲了冲了' }],
      },
    })
    expect(ornament()).toBeNull()
    expect(document.body.textContent).toContain('冲了冲了')
  })

  it('renders no ornament when the host serves no decoration', () => {
    renderPet({ snapshot: { ...snapshot, bubble: '正在思考', phase: 'thinking' } })
    expect(ornament()).toBeNull()
  })

  it('advances the ornament frames on the duration timer and wraps when looping', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    // The ornament schedules by frame duration (setTimeout), the sprite
    // still uses rAF; capture both so stepping advances both loops.
    const timers: { at: number; callback: () => void }[] = []
    let timerId = 0
    vi.spyOn(window, 'setTimeout').mockImplementation(((callback: () => void, delay = 0) => {
      timers.push({ at: now + delay, callback })
      return ++timerId
    }) as typeof window.setTimeout)
    vi.spyOn(window, 'clearTimeout').mockImplementation(() => {})
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback)
      return frames.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    renderPet({ snapshot: { ...snapshot, bubble: '正在思考', phase: 'thinking', decoration } })
    const el = ornament()!
    // Run the sprite rAF callbacks immediately (its idle track never moves);
    // run ornament timers as the clock reaches them, repeatedly, because a
    // due timer reschedules the next one at now + duration.
    const step = (ms: number): void => {
      for (const callback of frames.splice(0)) callback(now)
      now += ms
      for (;;) {
        const due = timers.filter(t => t.at <= now)
        if (due.length === 0) break
        for (const t of due) {
          const idx = timers.indexOf(t)
          if (idx >= 0) timers.splice(idx, 1)
          t.callback()
        }
      }
    }
    // frameWidth = round(64 * 18 / 48) = 24 px; thinking binds frames 0..3.
    expect(el.style.backgroundPosition).toBe('0px 0px')
    act(() => { step(161) })
    expect(el.style.backgroundPosition).toBe('-24px 0px')
    act(() => { step(161) })
    expect(el.style.backgroundPosition).toBe('-48px 0px')
    act(() => { step(161) })
    expect(el.style.backgroundPosition).toBe('-72px 0px')
    act(() => { step(161) })
    // The looping segment wraps back to its first frame.
    expect(el.style.backgroundPosition).toBe('0px 0px')
  })

  it('advances uneven per-frame durations on each frame own clock', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const timers: { at: number; callback: () => void }[] = []
    let timerId = 0
    vi.spyOn(window, 'setTimeout').mockImplementation(((callback: () => void, delay = 0) => {
      timers.push({ at: now + delay, callback })
      return ++timerId
    }) as typeof window.setTimeout)
    vi.spyOn(window, 'clearTimeout').mockImplementation(() => {})
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback)
      return frames.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const uneven: DecorationView = { ...decoration, durations: [100, 300, 50, 50] }
    renderPet({ snapshot: { ...snapshot, bubble: '正在思考', phase: 'thinking', decoration: uneven } })
    const el = ornament()!
    const step = (ms: number): void => {
      for (const callback of frames.splice(0)) callback(now)
      now += ms
      for (;;) {
        const due = timers.filter(t => t.at <= now)
        if (due.length === 0) break
        for (const t of due) {
          const idx = timers.indexOf(t)
          if (idx >= 0) timers.splice(idx, 1)
          t.callback()
        }
      }
    }
    expect(el.style.backgroundPosition).toBe('0px 0px')
    // One 500 ms segment (100 + 300 + 50 + 50) plus 1 ms: the catch-up loop
    // must subtract each frame's own duration, so it lands one full cycle
    // later on frame 0 with 99 ms of its 100 ms left — not on frame 1.
    act(() => { step(501) })
    expect(el.style.backgroundPosition).toBe('0px 0px')
    act(() => { step(99) })
    expect(el.style.backgroundPosition).toBe('-24px 0px')
    // Frame 1 lasts 300 ms and the next wake uses that duration.
    act(() => { step(299) })
    expect(el.style.backgroundPosition).toBe('-24px 0px')
    act(() => { step(1) })
    expect(el.style.backgroundPosition).toBe('-48px 0px')
    // Frames 2 and 3 are 50 ms each.
    act(() => { step(50) })
    expect(el.style.backgroundPosition).toBe('-72px 0px')
    act(() => { step(50) })
    expect(el.style.backgroundPosition).toBe('0px 0px')
  })

  it('holds the segment last frame when the loop is off and stops scheduling', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const timers: { at: number; callback: () => void }[] = []
    let timerId = 0
    vi.spyOn(window, 'setTimeout').mockImplementation(((callback: () => void, delay = 0) => {
      timers.push({ at: now + delay, callback })
      return ++timerId
    }) as typeof window.setTimeout)
    vi.spyOn(window, 'clearTimeout').mockImplementation(() => {})
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback)
      return frames.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    renderPet({ visual: <span />, snapshot: { ...snapshot, bubble: '完成', phase: 'done', decoration: { ...decoration, loop: false } } })
    const el = ornament()!
    const step = (ms: number): void => {
      for (const callback of frames.splice(0)) callback(now)
      now += ms
      for (;;) {
        const due = timers.filter(t => t.at <= now)
        if (due.length === 0) break
        for (const t of due) {
          const idx = timers.indexOf(t)
          if (idx >= 0) timers.splice(idx, 1)
          t.callback()
        }
      }
    }
    // done binds frames 2..3; the segment starts on frame 2.
    expect(el.style.backgroundPosition).toBe('-48px 0px')
    act(() => { step(161) })
    expect(el.style.backgroundPosition).toBe('-72px 0px')
    // The ornament stopped scheduling timers (only the sprite rAF remains).
    expect(timers).toHaveLength(0)
    act(() => { step(161) })
    // The last frame holds.
    expect(el.style.backgroundPosition).toBe('-72px 0px')
  })

  it('does not schedule a frame loop for a single-frame segment even when looping', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    vi.spyOn(performance, 'now').mockReturnValue(0)
    const timers: { at: number; callback: () => void }[] = []
    let timerId = 0
    vi.spyOn(window, 'setTimeout').mockImplementation(((callback: () => void, delay = 0) => {
      timers.push({ at: delay, callback })
      return ++timerId
    }) as typeof window.setTimeout)
    vi.spyOn(window, 'clearTimeout').mockImplementation(() => {})
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback)
      return frames.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    // failed binds the single frame 3 of a 24px-wide frame; loop stays true.
    renderPet({
      visual: <span />,
      snapshot: {
        ...snapshot,
        bubble: '失败',
        phase: 'failed',
        decoration: { ...decoration, phases: { ...decoration.phases, failed: { from: 3, to: 3 } } },
      },
    })
    const el = ornament()!
    // The ornament settles on its only frame, exactly like the reduced-motion
    // hold — no timer may start (only the sprite's idle rAF is pending).
    expect(el.style.backgroundPosition).toBe('-72px 0px')
    expect(timers).toHaveLength(0)
    const step = (ts: number): void => { for (const callback of frames.splice(0)) callback(ts) }
    act(() => { step(161) })
    act(() => { step(322) })
    // The frame never moves and the ornament never reschedules itself.
    expect(el.style.backgroundPosition).toBe('-72px 0px')
    expect(timers).toHaveLength(0)
  })

  it('does not advance the background while a frame is still in play', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const timers: { at: number; callback: () => void }[] = []
    let timerId = 0
    vi.spyOn(window, 'setTimeout').mockImplementation(((callback: () => void, delay = 0) => {
      timers.push({ at: now + delay, callback })
      return ++timerId
    }) as typeof window.setTimeout)
    vi.spyOn(window, 'clearTimeout').mockImplementation(() => {})
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback)
      return frames.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    renderPet({ snapshot: { ...snapshot, bubble: '正在思考', phase: 'thinking', decoration } })
    const el = ornament()!
    const step = (ms: number): void => {
      for (const callback of frames.splice(0)) callback(now)
      now += ms
      for (;;) {
        const due = timers.filter(t => t.at <= now)
        if (due.length === 0) break
        for (const t of due) {
          const idx = timers.indexOf(t)
          if (idx >= 0) timers.splice(idx, 1)
          t.callback()
        }
      }
    }
    // thinking binds frames 0..3 at 160 ms/frame. The effect holds frame 0;
    // a step at 80 ms — inside the first frame — must not move the ornament,
    // and only crossing the 160 ms boundary advances to the next frame.
    expect(el.style.backgroundPosition).toBe('0px 0px')
    act(() => { step(80) })
    expect(el.style.backgroundPosition).toBe('0px 0px')
    act(() => { step(161) })
    expect(el.style.backgroundPosition).toBe('-24px 0px')
  })

  it('catches up every due frame after a long idle gap', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const timers: { at: number; callback: () => void }[] = []
    let timerId = 0
    vi.spyOn(window, 'setTimeout').mockImplementation(((callback: () => void, delay = 0) => {
      timers.push({ at: now + delay, callback })
      return ++timerId
    }) as typeof window.setTimeout)
    vi.spyOn(window, 'clearTimeout').mockImplementation(() => {})
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback)
      return frames.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    renderPet({ snapshot: { ...snapshot, bubble: '正在思考', phase: 'thinking', decoration } })
    const el = ornament()!
    const step = (ms: number): void => {
      for (const callback of frames.splice(0)) callback(now)
      now += ms
      for (;;) {
        const due = timers.filter(t => t.at <= now)
        if (due.length === 0) break
        for (const t of due) {
          const idx = timers.indexOf(t)
          if (idx >= 0) timers.splice(idx, 1)
          t.callback()
        }
      }
    }
    // A 500 ms gap (jank / background tab) spans three 160 ms frames; the
    // ornament must advance through all of them (0 -> 1 -> 2 -> 3), not
    // drop the surplus time.
    expect(el.style.backgroundPosition).toBe('0px 0px')
    act(() => { step(500) })
    expect(el.style.backgroundPosition).toBe('-72px 0px')
    act(() => { step(161) })
    // The next frame tick wraps the looping segment back to its first frame.
    expect(el.style.backgroundPosition).toBe('0px 0px')
  })

  it('does not restart the frame loop when an equal-content decoration re-renders', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const timers: { at: number; callback: () => void }[] = []
    let timerId = 0
    const timerSpy = vi.spyOn(window, 'setTimeout').mockImplementation(((callback: () => void, delay = 0) => {
      timers.push({ at: now + delay, callback })
      return ++timerId
    }) as typeof window.setTimeout)
    const clearSpy = vi.spyOn(window, 'clearTimeout').mockImplementation(() => {})
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback)
      return frames.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    // The definition comes from '/api/pet/pets', fetched once — a state
    // poll never replaces it, so both renders share one definition object.
    const definition = petDefinition()
    const result = renderPet({ definition, snapshot: { ...snapshot, bubble: '正在思考', phase: 'thinking', decoration } })
    const step = (ms: number): void => {
      for (const callback of frames.splice(0)) callback(now)
      now += ms
      for (;;) {
        const due = timers.filter(t => t.at <= now)
        if (due.length === 0) break
        for (const t of due) {
          const idx = timers.indexOf(t)
          if (idx >= 0) timers.splice(idx, 1)
          t.callback()
        }
      }
    }
    act(() => { step(161) })
    expect(ornament()!.style.backgroundPosition).toBe('-24px 0px')
    const schedulesBefore = timerSpy.mock.calls.length
    // The 2 s poll delivers a fresh JSON round-trip: identical content, new
    // object identities everywhere. The loop must not cancel/restart.
    const repolled: DecorationView = {
      ...decoration,
      cell: { ...decoration.cell },
      durations: [...decoration.durations],
      phases: { ...decoration.phases },
    }
    result.rerender(<PetSprite {...petProps({ definition, snapshot: { ...snapshot, bubble: '正在思考', phase: 'thinking', decoration: repolled } })} />)
    act(() => { step(161) })
    expect(ornament()!.style.backgroundPosition).toBe('-48px 0px')
    expect(clearSpy).not.toHaveBeenCalled()
    // One reschedule per frame tick; no effect restart added new timers.
    expect(timerSpy.mock.calls.length).toBe(schedulesBefore + 1)
  })
})


describe('PetSprite portal target', () => {
  it('portals the float into the provided target instead of document.body', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    renderPet({ portalTarget: host })
    // The float (sprite chrome) lands inside the owning root, so a
    // root-keyed suppressor (the portrait mobile layer) hides it as one unit.
    expect(host.querySelector('[role="button"]')).not.toBeNull()
  })

  it('portals the float into document.body when no target is given', () => {
    renderPet()
    expect(document.body.querySelector('[role="button"]')).not.toBeNull()
  })
})


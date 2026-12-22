// @vitest-environment jsdom
/**
 * Frames2dVisualMount registration contract: the mount consumes the base idle
 * the gameplay HUD latches on the bus. That covers a renderer which mounts
 * after the HUD restored a skin from the host snapshot, and one that remounts
 * later (hidden/summoned, StrictMode double mount) — the pet must repaint the
 * selected skin instead of snapping back to the default look.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { loadPetRegistry, SINGLE_PET_IDS, type PetDefinition } from '../../registry.ts'
import { boundAnimation } from '../../animation-bindings.ts'
import { PetStateMachine, type PetStateInput } from '../../state.ts'
import { availableIdleAct } from '../work-motion.ts'
import { createDragStream } from '../drag-stream.ts'
import type { GameplayBus } from '../gameplay-hud.tsx'
import { t } from '../locales.ts'
import { Frames2dVisualMount } from './Frames2dVisualMount.tsx'
import { defaultPetRendererRegistry } from './registry.ts'
import type { PetStateView } from '../../service.ts'

function definition(): PetDefinition {
  return {
    id: 'miku',
    displayName: 'Miku',
    description: '',
    renderer: 'frames2d',
    cell: { width: 100, height: 100 },
    columns: 8,
    rows: [],
    atlasUrl: '/pet/miku/atlas.webp',
    manifestUrl: '/pet/miku/pet.json',
    tracks: {} as PetDefinition['tracks'],
    frames2d: {
      tracks: {
        idle: { frames: ['/pet/miku/idle_1.webp'], durations: [200], loop: true },
        skin: { frames: ['/pet/miku/skin_1.webp'], durations: [200], loop: true },
      },
      phases: { idle: 'idle' },
      skins: [{ id: 'skin', label: 'Skin', idleTrack: 'skin' }],
    },
  } as unknown as PetDefinition
}

function mountWith(bus: GameplayBus): { setIdleTrack: ReturnType<typeof vi.fn> } {
  const handle = { dispose: vi.fn(), setState: vi.fn(), setIdleTrack: vi.fn(), currentTrack: () => 'idle' }
  vi.spyOn(defaultPetRendererRegistry, 'mount')
    .mockReturnValue(handle as unknown as ReturnType<typeof defaultPetRendererRegistry.mount>)
  render(
    <Frames2dVisualMount
      definition={definition()}
      phase="idle"
      onPet={() => undefined}
      drag={createDragStream()}
      bus={bus}
      t={t}
    />,
  )
  return handle
}

describe('Frames2dVisualMount', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('applies the base idle the HUD latched before this mount (restored skin)', () => {
    const handle = mountWith({ idleTrack: 'skin' })
    expect(handle.setIdleTrack).toHaveBeenCalledWith('skin')
  })

  it('leaves the default look alone when no base idle is latched', () => {
    const handle = mountWith({})
    expect(handle.setIdleTrack).not.toHaveBeenCalled()
  })

  it('can reach every shipped frame track without opening the preview library', () => {
    vi.useFakeTimers()
    const pets = loadPetRegistry({ packageRoot: process.cwd(), singlePet: true, dshPetsDir: '' })
    expect(pets.entries).toHaveLength(SINGLE_PET_IDS.length)
    const mount = vi.spyOn(defaultPetRendererRegistry, 'mount')
    for (const def of pets.entries) {
      if (!def.frames2d) continue
      const tracks = def.frames2d.tracks
      const reached = new Set<string>()
      const record = (name?: string) => { if (name) reached.add(name) }
      const handle = { dispose: vi.fn(), setState: record, setIdleTrack: vi.fn(),
        setActivityTrack: record, currentTrack: () => 'idle' }
      mount.mockReturnValue(handle)
      const drag = createDragStream()
      const machine = new PetStateMachine()
      const props = { definition: def, onPet: () => undefined, drag, t }
      const view = render(<Frames2dVisualMount {...props} phase="idle" />)
      const show = (input: PetStateInput, feed = false) => {
        machine.onActivityStatus(input)
        const state = machine.render()
        const snapshot = { ...state, animation: boundAnimation(def.id, state, tracks) } as PetStateView
        const feedback = feed ? { kind: 'feed' as const, at: Date.now(), text: 'meal' } : undefined
        view.rerender(<Frames2dVisualMount {...props} phase={state.phase} snapshot={snapshot} feedback={feedback} />)
      }
      show({ phase: 'waiting', workCue: 'prepare' })
      show({ phase: 'thinking', generation: 'reasoning' })
      show({ phase: 'tool', toolCategory: 'edit' })
      show({ phase: 'tool', toolCategory: 'read', workCue: 'read-files' })
      show({ phase: 'tool', toolCategory: 'read', workCue: 'read-output' })
      show({ phase: 'tool', toolCategory: 'shell', workCue: 'command' })
      show({ phase: 'tool', toolCategory: 'shell', workCue: 'test' })
      show({ phase: 'waiting', workCue: 'wait-agent' })
      show({ phase: 'waiting', workCue: 'approval', waveKey: 'approval:a' })
      act(() => vi.advanceTimersByTime(15_000))
      show({ phase: 'failed' })
      show({ phase: 'done' })
      show({ phase: 'idle' }, true)
      drag.push(true)
      drag.push(false)
      view.unmount()
      // The HUD rolls from the eligible manifest acts and the host resolves
      // touch zones. Count only positive chances, then follow sleep's intro.
      const game = def.gameplay!
      for (const act of game.idleDirector!.acts) {
        if (act.weight > 0 && availableIdleAct(act.track, 360_000, def.id === 'whale-fish')) record(act.track)
      }
      for (const zone of game.touch!.zones) {
        for (const branch of zone.branches) if (branch.probability > 0) record(branch.state)
      }
      record(game.sleep!.state)
      record(tracks[game.sleep!.state]!.fallback)
      record(game.sleep!.wakeState)
      expect([...reached].sort(), def.id).toEqual(Object.keys(tracks).sort())
    }
  })

  it('keeps a grabbed pose when an earlier ambient action ends or the visual remounts', () => {
    const def=definition(), drag=createDragStream(), bus: GameplayBus={}
    def.frames2d!.tracks.drag=def.frames2d!.tracks.idle!
    const handle={dispose:vi.fn(),setState:vi.fn(),setIdleTrack:vi.fn(),currentTrack:()=> 'drag'}
    vi.spyOn(defaultPetRendererRegistry,'mount').mockReturnValue(handle)
    drag.push(true)
    render(<Frames2dVisualMount definition={def} phase="idle" onPet={()=>{}} drag={drag} bus={bus} t={t} />)
    expect(handle.setState).toHaveBeenLastCalledWith('drag')
    bus.setTrack?.('standup')
    bus.setTrack?.(undefined)
    expect(handle.setState).toHaveBeenCalledTimes(1)
    drag.push(false)
    bus.setTrack?.('sleep')
    expect(handle.setState).toHaveBeenLastCalledWith('sleep')
  })

  it('keeps one renderer and decoded cache when per-session footer FPS changes', () => {
    const def = definition()
    def.frames2d!.tracks['running-right'] = def.frames2d!.tracks.idle!
    def.frames2d!.tracks['running-left'] = def.frames2d!.tracks.idle!
    const handle = { dispose:vi.fn(), setState:vi.fn(), setIdleTrack:vi.fn(), setActivityTrack:vi.fn(), setPlaybackFps:vi.fn(), currentTrack:()=> 'running-right' }
    const mount = vi.spyOn(defaultPetRendererRegistry,'mount').mockReturnValue(handle)
    const drag = createDragStream()
    const snapshot = { animation:'running-right', phase:'thinking' } as PetStateView
    const props = { definition:def, phase:'thinking' as const, snapshot, onPet:()=>undefined, drag, t }
    const view = render(<Frames2dVisualMount {...props} fps={12} />)
    view.rerender(<Frames2dVisualMount {...props} fps={25} />)
    expect(mount).toHaveBeenCalledTimes(1)
    expect(handle.dispose).not.toHaveBeenCalled()
    expect(handle.setPlaybackFps).toHaveBeenLastCalledWith(25, undefined, undefined, false)
    expect(handle.setActivityTrack).toHaveBeenCalledWith('running-right')
  })

  it('starts on the resolved work frame and only changes timing when focus, mode and palette change', () => {
    const def = definition()
    def.id = 'gemini'
    const tracks = def.frames2d!.tracks
    for (const key of ['running-left', 'running-right', 'peek', 'drag', 'knock', 'standup']) tracks[key] = tracks.idle!
    def.gameplay = { dragEndState: 'standup' }
    const drag = createDragStream(), bus: GameplayBus = {}
    const handle = { dispose:vi.fn(), setState:vi.fn(), setIdleTrack:vi.fn(), setActivityTrack:vi.fn(),
      setPlaybackFps:vi.fn(), setSecondary:vi.fn(), currentTrack:()=> 'peek' }
    const mount = vi.spyOn(defaultPetRendererRegistry,'mount').mockReturnValue(handle)
    const snapshot = { phase:'tool', animation:'review', workCue:'read-files', primary: false, display:{animationMode:'tick'} } as PetStateView
    const props = { definition:def, phase:'tool' as const, snapshot, onPet:()=>undefined, drag, t, bus }
    const view = render(<Frames2dVisualMount {...props} fps={12} />)
    expect(mount.mock.calls[0]?.[2]).toMatchObject({ initialTrack: 'peek', isSecondary: true, tickMode: true })
    expect(handle.setActivityTrack).toHaveBeenCalledWith('peek')
    bus.setTrack?.('standup')
    expect(handle.setState).not.toHaveBeenCalledWith('standup')
    drag.push(true)
    expect(handle.setState).toHaveBeenLastCalledWith('drag')
    view.rerender(<Frames2dVisualMount {...props} snapshot={{ ...snapshot, animation:'running-left', generation:'tool-arguments',
      primary:true, display: { ...snapshot.display, animationMode:'fixed' }, color: {palette:'gpt'} }} fps={18} />)
    expect(handle.setState).toHaveBeenLastCalledWith('drag')
    drag.push(false)
    expect(handle.setState).toHaveBeenLastCalledWith(undefined)
    expect(handle.setActivityTrack).toHaveBeenLastCalledWith('running-left')
    expect(handle.setSecondary).toHaveBeenLastCalledWith(false)
    expect(handle.setPlaybackFps).toHaveBeenLastCalledWith(18, undefined, undefined, false)
    expect(mount).toHaveBeenCalledTimes(1)
  })

  it('greets once and knocks once for an outstanding approval, never for an agent wait', () => {
    vi.useFakeTimers()
    const def = definition()
    const tracks = def.frames2d!.tracks
    for (const key of ['running-left', 'running-right', 'waiting', 'knock', 'waving']) tracks[key] = tracks.idle!
    const handle = { dispose:vi.fn(), setState:vi.fn(), setIdleTrack:vi.fn(), setActivityTrack:vi.fn(), currentTrack:()=> 'waiting' }
    vi.spyOn(defaultPetRendererRegistry,'mount').mockReturnValue(handle)
    const snapshot = { animation:'waiting', phase:'waiting', workCue:'approval', waveKey:'approval:a', animationStartedAt: Date.now() } as PetStateView
    const props = { definition:def, phase:'waiting' as const, snapshot, onPet:()=>undefined, drag:createDragStream(), t }
    const view = render(<Frames2dVisualMount {...props} />)
    act(() => vi.advanceTimersByTime(14_999))
    expect(handle.setState).toHaveBeenLastCalledWith('waving')
    view.rerender(<Frames2dVisualMount {...props} snapshot={{ ...snapshot }} />)
    act(() => vi.advanceTimersByTime(1))
    expect(handle.setState).toHaveBeenLastCalledWith('knock')
    act(() => vi.advanceTimersByTime(60_000))
    expect(handle.setState.mock.calls.filter(([id]) => id === 'knock')).toHaveLength(1)
    const later = { ...snapshot, animationStartedAt: Date.now(), waveKey:'approval:b' }
    view.rerender(<Frames2dVisualMount {...props} snapshot={later} />)
    view.rerender(<Frames2dVisualMount {...props} snapshot={{ ...later, waveKey:undefined, workCue:'wait-agent' }} />)
    act(() => vi.advanceTimersByTime(60_000))
    expect(handle.setState).toHaveBeenLastCalledWith(undefined)
    expect(handle.setState.mock.calls.filter(([id]) => id === 'knock')).toHaveLength(1)
  })
})

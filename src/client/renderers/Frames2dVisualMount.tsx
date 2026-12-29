/**
 * Frames2d visual mount — the React bridge between the pet center chrome
 * and the imperative frames2d renderer, mirroring the live2d mount. The
 * bridge owns the contract context (asset base, phase stream, interaction
 * write-back, activation cleanups), feeds the polled phase into the stream,
 * forwards the chrome's drag gesture onto the conventional 'drag' track
 * (when the pet declares one), and renders the localized fallback card when
 * the served config is invalid.
 * @module dsh-pets-multiworkers/client/renderers/Frames2dVisualMount
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { PetDefinition } from '../../registry.ts'
import type { ActivityPhase } from '../../state.ts'
import type { Outfit } from '../../session-colors.ts'
import type { PetStateView } from '../../service.ts'
import type { PetFeedback } from '../pet-store.ts'
import { sessionMotionPet } from '../../animation-bindings.ts'
import { agentWorking, resolveWorkTrack, waitingForUser } from '../work-motion.ts'
import { createPhaseStream, type PhaseStream } from '../phase-stream.ts'
import type { DragStream } from '../drag-stream.ts'
import type { PetRendererContext } from '../../contracts/renderer.ts'
import { defaultPetRendererRegistry } from './registry.ts'
import type { Frames2dRendererHandle } from './frames2d.ts'
import type { GameplayBus } from '../gameplay-hud.tsx'
import type { NS } from '../locales.ts'

/** Mount the frames2d renderer as the sprite's visual (inside the chrome). */
export function Frames2dVisualMount(props: {
  definition: PetDefinition
  outfit?: Outfit
  fps?: number
  runLimit?: number
  actionFps?: number
  phase: ActivityPhase
  snapshot?: PetStateView | null
  feedback?: PetFeedback | null
  onPet: () => void
  /** Chrome drag gesture stream (the renderer switch owns it). */
  drag: DragStream
  /** Gameplay coordination bus; the mount registers its track override. */
  bus?: GameplayBus
  t: PropsLocale<typeof NS>['t']
}): ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const streamRef = useRef<PhaseStream | null>(null)
  const handleRef = useRef<Frames2dRendererHandle | null>(null)
  const [invalid, setInvalid] = useState(false)
  // Focus changes must leave decoded frames and stride phase intact.
  const frames2d = useMemo(() => props.definition.frames2d === undefined ? undefined
    : { ...props.definition.frames2d, frameDensity: props.definition.frameDensity },
  [props.definition])
  // Session motion is a capability: any frames2d pet that declares both run
  // directions gets phase binding and token-speed pacing, not just the three
  // original companions.
  const hasSessionMotion = sessionMotionPet(props.definition.id, frames2d?.tracks as Record<string, unknown> | undefined)
  const workTrack = frames2d && resolveWorkTrack(props.definition.id, frames2d.tracks, props.snapshot)
  const working = hasSessionMotion && agentWorking(props.snapshot)
  const workingRef = useRef(working)
  workingRef.current = working
  const gameWorkRef = useRef(false)
  gameWorkRef.current = props.snapshot?.gameplay?.mode === 'work'
  const tickMode = props.snapshot?.display?.animationMode === 'tick'
  const isSecondary = props.snapshot?.primary === false
  const sessionId = props.snapshot?.sessionId ?? props.snapshot?.currentSessionId ?? ''

  // One activation per pet definition: build the contract context and mount.
  useLayoutEffect(() => {
    setInvalid(false)
    const container = containerRef.current
    if (container === null || frames2d === undefined) return undefined
    streamRef.current ??= createPhaseStream(props.phase)
    const cleanups: (() => void)[] = []
    const ctx: PetRendererContext = {
      petId: props.definition.id,
      assetBase: '/pet/' + encodeURIComponent(props.definition.id),
      container,
      phase: streamRef.current,
      interact: props.onPet,
      onCleanup: (fn) => { cleanups.push(fn) },
    }
    let handle: Frames2dRendererHandle
    try {
      handle = defaultPetRendererRegistry.mount('frames2d', ctx, {
        ...frames2d, outfit: props.outfit, initialTrack: workTrack, isSecondary, tickMode,
      }) as Frames2dRendererHandle
    } catch {
      setInvalid(true)
      return () => { for (const fn of cleanups.splice(0)) fn() }
    }
    handleRef.current = handle
    // Keep the HUD's latest work pose (including skin and timed results)
    // while the drag pose temporarily owns the renderer. Leave ticks running.
    let gameWorkPose: string | undefined
    if (props.bus !== undefined) {
      const gameplayBus = props.bus
      gameplayBus.setTrack = (track) => {
        gameWorkPose = gameWorkRef.current ? track : undefined
        // An earlier ambient act or an async wake-up can finish after grab.
        // Its cleanup must not replace the held pose with a fall/standup act.
        if (!props.drag.get() && !workingRef.current) handleRef.current?.setState(track)
      }
      gameplayBus.setIdleTrack = (track) => { handleRef.current?.setIdleTrack(track) }
      // The HUD latches the wanted base idle (skin selection, restored from the
      // host snapshot): apply it on activation, so a late or repeated mount
      // never repaints the pet with the default look.
      if (gameplayBus.idleTrack !== undefined) handle.setIdleTrack(gameplayBus.idleTrack)
      cleanups.push(() => {
        gameplayBus.setTrack = undefined
        gameplayBus.setIdleTrack = undefined
      })
    }
    // The drag gesture drives the conventional 'drag' track when declared.
    // On the imported pets "standup" is wake-up, not a landing gesture.
    const dragTrack = props.definition.gameplay?.dragState ?? (frames2d.tracks.drag === undefined ? undefined : 'drag')
    const offDrag = props.drag.subscribe((dragging) => {
      if (dragTrack === undefined) return
      if (dragging) {
        handle.setState(dragTrack)
        return
      }
      if (gameWorkRef.current) {
        handle.setState(workingRef.current ? undefined : gameWorkPose)
        return
      }
      const landing = props.definition.gameplay?.dragEndState
      const wakeUp = frames2d.tracks.knock && landing === 'standup'
      handle.setState(workingRef.current || wakeUp ? undefined : landing)
    })
    cleanups.push(offDrag)
    if (props.drag.get() && dragTrack !== undefined) handle.setState(dragTrack)
    return () => {
      handleRef.current = null
      for (const fn of cleanups.splice(0)) fn()
      handle.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one activation per pet identity
  }, [props.definition, frames2d])

  // Footer statistics change timing in-place; they must never restart a stride
  // or throw away the decoded-frame cache on each host poll.
  useLayoutEffect(() => { handleRef.current?.setPlaybackFps?.(props.fps, props.runLimit, props.actionFps, tickMode) }, [props.fps, props.runLimit, props.actionFps, tickMode, frames2d])
  useLayoutEffect(() => { handleRef.current?.setSecondary?.(isSecondary) }, [isSecondary, frames2d])
  useLayoutEffect(() => { handleRef.current?.setOutfit?.(props.outfit) }, [props.outfit, frames2d])

  const wasWorking = useRef(false)
  useLayoutEffect(() => {
    const handle = handleRef.current
    handle?.setActivityTrack?.(workTrack)
    // Set the base first, then relinquish any stale game/interaction override.
    // Clearing in the opposite order flashes the previous idle or work pose.
    if ((working || wasWorking.current) && !props.drag.get()) handle?.setState(undefined)
    wasWorking.current = working
  }, [workTrack, working, sessionId, props.snapshot?.workCue, props.snapshot?.waveKey, props.snapshot?.generation, frames2d, props.drag])

  const seenWaves = useRef(new Set<string>())
  const waveKey = props.snapshot?.waveKey ?? (props.feedback?.kind === 'pet' ? 'pet:' + props.feedback.at : undefined)
  const waveBlocked = working ? !props.snapshot?.waveKey || !!props.snapshot?.generation : props.snapshot?.gameplay?.mode != null
  useEffect(() => {
    if (!hasSessionMotion) return
    const handle = handleRef.current
    if (waveBlocked && handle?.currentTrack() === 'waving') handle.setState(undefined)
    if (waveKey === undefined) return
    const key = sessionId + '/' + waveKey
    if (seenWaves.current.has(key)) return
    seenWaves.current.add(key)
    if (seenWaves.current.size > 32) seenWaves.current.delete(seenWaves.current.values().next().value!)
    if (!waveBlocked && handle !== null && !props.drag.get() && frames2d?.tracks.waving) {
      handle.setState('waving')
    }
  }, [sessionId, waveKey, waveBlocked, hasSessionMotion, frames2d, props.drag])

  const attention = waitingForUser(props.snapshot)
  const startedAt = props.snapshot?.animationStartedAt
  useEffect(() => {
    if (!attention || !hasSessionMotion || !frames2d?.tracks.knock) return
    const elapsed = startedAt ? Math.max(0, Date.now() - startedAt) : 0
    // Returning to an old conversation should not replay an old notification.
    if (elapsed > 16_000) return
    const timer = window.setTimeout(() => {
      if (!props.drag.get()) handleRef.current?.setState('knock')
    }, Math.max(0, 15_000 - elapsed))
    return () => window.clearTimeout(timer)
  }, [sessionId, attention, startedAt, props.snapshot?.waveKey, hasSessionMotion, frames2d, props.drag])

  useEffect(() => {
    if (hasSessionMotion && !working && !props.drag.get() && props.feedback?.kind === 'feed' && props.snapshot?.gameplay?.mode == null) {
      const reaction = frames2d?.tracks.eat ? 'eat' : frames2d?.tracks.perk ? 'perk' : 'waving'
      handleRef.current?.setState(reaction)
    }
  }, [props.feedback?.at, props.feedback?.kind, hasSessionMotion, frames2d])

  // Feed the polled phase into the activation's stream (change-only).
  useEffect(() => {
    streamRef.current?.push(props.phase)
  }, [props.phase])

  return (
    <div
      ref={containerRef}
      data-dsh-pet-frames2d={props.definition.id}
      style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      {invalid && (
        <span data-dsh-pet-frames2d-error="invalid-config">
          {props.t('pet.renderer.unavailable', { renderer: 'frames2d' })}
        </span>
      )}
    </div>
  )
}

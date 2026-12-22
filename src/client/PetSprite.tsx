import { effectiveFps, playbackFrameDuration, retimeTracks } from '../animation.ts'
import { OriginalMenu } from './OriginalMenu.tsx'
import { agentWorking } from './work-motion.ts'
import { sessionMotionPet } from '../animation-bindings.ts'
import { compactAtlas } from './compact-atlas.generated.ts'
import { createBlinkFilter } from './blink-frequency.ts'
import { paletteAtlas, paletteFilter } from './palette.ts'
import { companionFramePose, whaleFramePose } from './whale-stability.ts'
/**
 * Pet sprite companion component — the browser half's centerpiece. Renders a
 * fixed-position floating sprite (React portal onto document.body), plays
 * the track matching the host animation snapshot, and exposes the
 * interaction surface: click to open DSH, right-click to pet and open the
 * care panel with feed / conversation-keep / hide, drag
 * to reposition (persisted via setConfig). Everything visual comes from the
 * pet definition the host serves ('/api/pet/pets' + the state snapshot's
 * pet id), so one component renders every registry entry.
 * @module dsh-pets-multiworkers/client/PetSprite
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactElement, ReactNode, ReactPortal } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import type { TranslateNS } from '@deepseek-ai/dsh-client-ui-slots'
import { bubbleScaleFor, type PetDisplayConfig } from '../persist.ts'
import type { PetStateView } from '../service.ts'
import { announcementFresh, type PetAnnouncement } from '../announce.ts'
import type { PetDefinition } from '../registry.ts'
import type { GameplayBus } from './gameplay-hud.ts'
import { petRenderSize } from '../../desktop/pet-layout.js'
import type { PetRoamDirection } from '../gameplay.ts'
import type { DecorationView } from '../contracts/status-decoration.ts'
import type { PetFeedback } from './pet-store.ts'
import { framePosition, rowOfTrack, trimTrack } from './spritesheet.ts'
import { createSequenceTimeline } from './sequences.ts'
import { animationForPhase, type ActivityPhase, type PetAnimation } from '../state.ts'
import { NS } from './locales.ts'
import styles from './pet.module.css'
import { petHitEnvelope, envelopeClipPath, applyEnvelopeTrack } from './pet-hit-envelope.ts'

/** Props injected by the plugin apply body (store actions + locale). */
export interface PetSpriteProps {
  preparedUrl?: string
  petChoices?: PetDefinition[]
  /** Latest host snapshot; null while loading. */
  snapshot: PetStateView | null
  /** The selected pet's registry definition (atlas URL + geometry + tracks). */
  definition: PetDefinition
  /** Display configuration (persisted by the host). */
  display: PetDisplayConfig
  /** Active reaction bubble, if any. */
  feedback: PetFeedback | null
  /** Pet the sprite (right click). */
  onPet: () => void
  /** Feed the sprite (panel button). */
  onFeed: () => void
  /** Hide the sprite (panel button). */
  onHide: () => void
  /** Persist a drag position. */
  onDragEnd: (right: number, bottom: number) => void
  /** Drag gesture notifications for renderers with a drag track (frames2d). */
  onDraggingChange?: (dragging: boolean) => void
  /**
   * Toggle this conversation's "对话专宠" flag (persisted by the host): a kept
   * conversation's pet stays on screen after its result was viewed and the
   * user left the conversation. Omitted (or no conversation to keep) hides the
   * panel action; this replaced the old rename form.
   */
  onToggleKeep?: (keep: boolean) => void
  /** Whether this sprite's own conversation is currently kept. */
  kept?: boolean
  /** Navigate to the session one status bubble reports on. */
  onOpenSession: (sessionId: string) => void
  /** Clear the reaction bubble (after its CSS animation). */
  onFeedbackDone: () => void
  /**
   * Custom visual replacing the sprite2d atlas animation (pet-center M3).
   * The chrome (drag, bubbles, panel, tap economy) is untouched: the visual
   * renders inside the sprite box, and the atlas load + frame loop skip.
   */
  visual?: ReactNode
  /**
   * Gameplay overlay (miku-pet generalization): rendered inside the float
   * container so hover containment and stacking work unchanged. Absent for
   * pets without a gameplay block.
   */
  hud?: ReactNode
  /**
   * Gameplay tap sink: receives the tap point as sprite-box fractions
   * (0..1). When present the chrome reports the tap IN ADDITION to the
   * affinity pet; the HUD decides zones/no-ops.
   */
  onGameplayTap?: (fractionX: number, fractionY: number) => void
  /**
   * Gameplay entry (miku-pet generalization): when present the hover panel
   * renders a 玩法 action that opens/closes the gameplay card. The chrome
   * wires it to the HUD through the per-pet bus (openCard), mirroring the
   * onGameplayTap sink. Absent for pets without a gameplay block.
   */
  onGameplayMenu?: () => void
  /** Disable the drag gesture (gameplay work mode blocks dragging). */
  dragDisabled?: boolean
  /**
   * Per-pet coordination bus. The chrome registers `walk` here so the gameplay
   * HUD can roam the pet (the same two-way shape the HUD's `tap` uses).
   */
  bus?: GameplayBus
  /**
   * DOM node the floating chrome portals into. Defaults to document.body
   * (the legacy behavior); the plugin apply passes its owning root (the
   * [data-dsh-plugin="pet"] container) so the root owns the whole surface
   * and a root-keyed suppressor (the portrait mobile layer) hides the pet
   * as one unit instead of missing the portaled sprite.
   */
  portalTarget?: Element
  /** Locale translate seat (namespace-bound). */
  t: TranslateNS<typeof NS>
}

/** Clamp a drag offset inside the viewport with a margin. */
function clampOffset(value: number, max: number): number {
  return Math.max(0, Math.min(max, value))
}

/**
 * The status decoration ornament (pet-center M5, #567). Renders the active
 * phase's frame segment as a CSS-background strip at a compact bubble
 * height; prefers-reduced-motion holds the segment's first frame, and a
 * missing or undecodable asset simply paints nothing (CSS background
 * failure) — the bubble text is never disturbed. The span is aria-hidden;
 * the bubble keeps its own semantics untouched.
 */
function StatusOrnament(props: { decoration: DecorationView; phase: ActivityPhase }): ReactElement | null {
  const { decoration, phase } = props
  const segment = decoration.phases[phase]
  const shown = segment !== undefined && segment !== 'hide'
  const segmentKey = segment !== undefined && segment !== 'hide' ? segment.from + ':' + segment.to : 'none'
  const spanRef = useRef<HTMLSpanElement | null>(null)
  const scale = 18 / decoration.cell.height
  const frameWidth = Math.round(decoration.cell.width * scale)
  const stripWidth = decoration.columns * frameWidth
  // Value-stable dependency key: the host serves a fresh DecorationView
  // object on every state poll (2 s), so the effect must not depend on the
  // object identity — otherwise each poll would cancel and restart the
  // frame loop and the animation would jump back to its first frame.
  const durationsKey = decoration.durations.join(',')
  useEffect(() => {
    if (segment === undefined || segment === 'hide') return
    const el = spanRef.current
    if (el === null) return
    const position = (index: number): string => (-index * frameWidth) + 'px 0px'
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true
    el.style.backgroundPosition = position(segment.from)
    // A single-frame segment (from === to) has nothing to animate: with
    // loop=true the wrap branch would reset index to the same frame and the
    // tick would keep rescheduling a no-op rAF forever. Settle on the one
    // frame instead — same as the reduced-motion static hold.
    if (reduceMotion || segment.from === segment.to) return
    let timer = 0
    let index = segment.from
    let elapsed = 0
    let last = performance.now()
    const tick = (): void => {
      const now = performance.now()
      const delta = now - last
      last = now
      elapsed += delta
      let duration = decoration.durations[index] ?? 120
      // The segment's frame rate (duration ms, typically 90-160) is far
      // below the rAF cadence, so a 60fps loop would spend ~90% of its
      // ticks doing nothing. Schedule by the remaining time to the next
      // frame instead — the ornament wakes once per frame, not once per
      // screen refresh. A late wake (background tab, jank) carries extra
      // elapsed time, so catch up every due frame like the sprite loop.
      if (elapsed >= duration) {
        do {
          elapsed -= duration
          if (index < segment.to) index += 1
          else if (decoration.loop) index = segment.from
          // Durations are per frame: a catch-up that crosses frames must
          // subtract and schedule with the frame it lands on, not the one
          // the tick started from.
          duration = decoration.durations[index] ?? 120
        } while (elapsed >= duration)
        // Only advance the background when the frame actually changes.
        el.style.backgroundPosition = position(index)
      }
      // A non-looping segment settles on its last frame; stop scheduling
      // instead of repainting the same position every frame.
      if (!decoration.loop && index === segment.to) return
      timer = window.setTimeout(tick, Math.max(1, duration - elapsed))
    }
    timer = window.setTimeout(tick, 0)
    return () => window.clearTimeout(timer)
  }, [shown, segmentKey, frameWidth, decoration.loop, durationsKey])
  if (!shown) return null
  return (
    <span
      ref={spanRef}
      aria-hidden="true"
      data-dsh-pet-decoration={decoration.id}
      style={{
        display: 'inline-block',
        width: frameWidth,
        height: 18,
        marginRight: 6,
        verticalAlign: 'middle',
        flexShrink: 0,
        backgroundImage: 'url(' + decoration.entryUrl + ')',
        backgroundSize: stripWidth + 'px 18px',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: '0px 0px',
      }}
    />
  )
}

/**
 * The announcement bubble (dsh-usage linkage): a dedicated, specially
 * designed surface for sibling-plugin facts — a balance or today-spend pill,
 * or a plan-quota card with a tone-tinted accent, a mini meter for percent
 * windows, and the reset instant. It rides the top of the session bubble
 * stack (column-reverse puts the DOM-last child farthest from the sprite)
 * and persists for its TTL instead of the short feedback pop.
 */
function UsageAnnouncementBubble(props: { announcement: PetAnnouncement }): ReactNode {
  const { announcement } = props
  const tone = announcement.tone === 'low'
    ? styles.bubbleUsageLow
    : announcement.tone === 'warn'
      ? styles.bubbleUsageWarn
      : styles.bubbleUsageOk
  return (
    <div
      className={clsx(styles.bubble, styles.bubbleUsage, tone)}
      role="status"
      aria-live="polite"
      data-dsh-pet-announcement={announcement.source}
    >
      <span className={styles.bubbleUsageHead}>
        <span className={styles.bubbleUsageTitle}>{announcement.title}</span>
        {(announcement.kind === 'balance' || announcement.kind === 'cost') && announcement.amount !== undefined && (
          <span className={styles.bubbleUsageValue}>{announcement.amount}</span>
        )}
        {announcement.kind === 'plan' && announcement.percent !== undefined && (
          <span className={styles.bubbleUsageValue}>{Math.round(announcement.percent) + '%'}</span>
        )}
      </span>
      {announcement.kind === 'plan' && announcement.percent !== undefined && (
        <span className={styles.bubbleUsageMeter}>
          <span
            className={styles.bubbleUsageMeterFill}
            style={{ width: Math.min(100, Math.max(0, announcement.percent)) + '%' }}
          />
        </span>
      )}
      {announcement.note !== undefined && (
        <span className={styles.bubbleUsageNote}>{announcement.note}</span>
      )}
    </div>
  )
}

/**
 * The floating pet. The spritesheet frame advances on requestAnimationFrame
 * with per-frame durations from the definition's tracks; the atlas image is
 * loaded once and the background position is written straight to the sprite
 * element (no per-frame React state).
 */
export function PetSprite(props: PetSpriteProps): ReactPortal {
  const { snapshot, definition, display, feedback } = props
  const bubbleOnly = display.bubbleOnly === true
  const hitEnvelope = petHitEnvelope(definition)
  const spriteRef = useRef<HTMLDivElement | null>(null)
  const whaleUpperRef = useRef<HTMLDivElement | null>(null)
  const whaleFrameRef = useRef<HTMLDivElement | null>(null)
  const whaleLegsRef = useRef<HTMLDivElement | null>(null)
  const floatRef = useRef<HTMLDivElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  // Whichever bubble surface is currently rendered (feedback, the session
  // stack, or the legacy status bubble) — only one exists at a time.
  const bubbleRef = useRef<HTMLDivElement | null>(null)
  const [loadedAtlas, setLoadedAtlas] = useState<string>()
  const [original, setOriginal] = useState<number>()
  const [clipUrl, setClipUrl] = useState<string>()
  const [showClip, setShowClip] = useState(false)
  const clipRef = useRef<HTMLVideoElement>(null)
  const [clipFailure, setClipFailure] = useState(false)
  const busy = agentWorking(snapshot)
  useEffect(() => {
    setOriginal(undefined)
    setClipFailure(false)
  }, [definition.id, snapshot?.sessionId, snapshot?.currentSessionId, busy, bubbleOnly])
  useEffect(() => {
    if (original === undefined || busy || bubbleOnly) return
    const abort = new AbortController()
    let url: string | undefined
    void fetch('/api/pet/original/' + encodeURIComponent(definition.id) + '/' + original, { signal: abort.signal })
      .then(res => { if (!res.ok) throw Error('No clip'); return res.blob() })
      .then(blob => {
        if (!abort.signal.aborted) { url = URL.createObjectURL(blob); setClipUrl(url) }
      }).catch(() => {
        if (!abort.signal.aborted) { setOriginal(undefined); setClipFailure(true) }
      })
    return () => {
      abort.abort()
      if (url) URL.revokeObjectURL(url)
      setClipUrl(undefined)
      setShowClip(false)
    }
  }, [original, busy, bubbleOnly, definition.id])
  useLayoutEffect(() => {
    const player = clipRef.current
    if (!player) return
    // A detached video can keep decoding until GC. Release the decoder and
    // the last decoded surface synchronously on work, switch or cancellation.
    return () => {
      player.pause()
      player.removeAttribute('src')
      player.load()
    }
  }, [clipUrl, original, busy, bubbleOnly])
  const [hovered, setHovered] = useState(false)
  const [manualPanel, setManualPanel] = useState(false)
  const panelOpen = manualPanel || (display.hoverPanelEnabled === true && hovered)
  // Multi-session bubble stack: collapsed by default (only the display
  // session's bubble + a '+N' badge), expanded on stack hover (peek) or by
  // tapping the badge (pinned, for touch). The display session's bubble
  // anchors the bottom of the stack and never moves when extras open above
  // it, so the pointer target cannot flicker.
  const [stackPeek, setStackPeek] = useState(false)
  const [stackPinned, setStackPinned] = useState(false)
  const [panelAbove, setPanelAbove] = useState(false)
  // Extra margin-bottom for the above-panel so it stacks clear of the
  // bubbles instead of overlapping them (both anchor at the sprite's top).
  const [panelLift, setPanelLift] = useState(0)
  const [dragPos, setDragPos] = useState<{ right: number; bottom: number } | null>(null)
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; right: number; bottom: number } | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  useEffect(() => {
    setHovered(false)
    setManualPanel(false)
  }, [display.hoverPanelEnabled, bubbleOnly])
  const previousMs = useRef(0)
  const frameRef = useRef<{ track: PetAnimation | null; index: number; elapsed: number }>({
    track: null,
    index: 0,
    elapsed: 0,
  })

  const cell = definition.cell
  const atlasUrl = paletteAtlas(definition.atlasUrl, definition.id, snapshot?.color, definition.compactPalettes)
  const compact = definition.compactPalettes && atlasUrl !== definition.atlasUrl
  const imageColumns = compact ? compactAtlas.columns : definition.columns
  const imageRows = compact ? compactAtlas.rows : definition.atlasRows ?? definition.rows.length
  const imageReady = props.preparedUrl === atlasUrl || loadedAtlas === atlasUrl
  const columns = definition.columns
  const rows = definition.rows
  const stabilizeWhale = props.visual === undefined && cell.width === 192 && (
    (definition.id === 'whale-girl-refined' && (columns === 16 || columns === 32) && cell.height === 208)
    || (definition.id === 'blue-whale-business' && columns === 8 && cell.height === 128))
  const phase = snapshot?.phase ?? 'idle'
  const baseAnimation = snapshot?.animation ?? 'idle'
  const waveKey = !sessionMotionPet(definition.id, definition.frames2d?.tracks as Record<string, unknown> | undefined) ? undefined
    : snapshot?.waveKey ?? (feedback?.kind === 'pet' ? 'pet:' + feedback.at : undefined)
  const [wave, setWave] = useState<string | undefined>()
  const seenWaves = useRef(new Set<string>())
  const waveBlocked = busy && (snapshot?.generation !== undefined || !snapshot?.waveKey)
  useEffect(() => {
    const seen = waveKey !== undefined && seenWaves.current.has(waveKey)
    if (waveKey !== undefined) {
      seenWaves.current.add(waveKey)
      if (seenWaves.current.size > 32) seenWaves.current.delete(seenWaves.current.values().next().value!)
    }
    if (bubbleOnly || waveKey === undefined || waveBlocked || seen) {
      setWave(undefined)
      return
    }
    setWave(waveKey)
    const duration = definition.tracks.waving.durations.reduce((a, b) => a + playbackFrameDuration('waving', b, undefined, 0, display.animationActionFps), 0)
    const timer = window.setTimeout(() => setWave(undefined), duration)
    return () => window.clearTimeout(timer)
  }, [waveKey, waveBlocked, definition.tracks.waving, display.animationActionFps, bubbleOnly])
  const animation = wave !== undefined && wave === waveKey && !waveBlocked ? 'waving' : baseAnimation
  const sequences = definition.sequences
  const selectedSequence = animation === animationForPhase(phase) ? sequences?.[phase] : undefined
  const fps = effectiveFps(display, snapshot?.performance?.tokensPerSecond)
  const tracks = useMemo(() => retimeTracks(definition.tracks, fps, display.animationRunFpsLimit, display.animationActionFps) as typeof definition.tracks,
    [definition.tracks, fps, display.animationRunFpsLimit, display.animationActionFps])
  // Hover-panel chrome from the pet's voice pack (pet-center M4, issue
  // #677): every slot falls back to the i18n dictionary when unset. Stat
  // formats carry {rank}/{n}/{points} placeholders the host validated.
  const panel = definition.panel
  const panelLabel = (slot: 'feed' | 'keep' | 'hide', i18n: string): string =>
    panel?.labels?.[slot] ?? i18n
  const panelStat = (
    slot: 'rank' | 'treats' | 'points',
    i18nKey: 'pet.rank' | 'pet.treats' | 'pet.points',
    values: Record<string, string | number>,
  ): string => {
    const format = panel?.stats?.[slot] ?? props.t(i18nKey, values)
    if (panel?.stats?.[slot] === undefined) return format
    // The host whitelists {rank}/{n}/{points} in every stat slot, so a pack
    // format may reference any of them; substitute all three live values
    // (the slot's own value plus the siblings) instead of only the slot's.
    const all: Record<string, string | number> = {
      rank: snapshot?.affinity.rank ?? '?',
      n: snapshot?.treats.stocked ?? 0,
      points: snapshot?.affinity.points ?? 0,
    }
    let text = format
    for (const [name, value] of Object.entries(all)) text = text.replaceAll('{' + name + '}', String(value))
    return text
  }
  const panelShows = (action: 'feed' | 'keep' | 'hide'): boolean =>
    panel?.actions === undefined || panel.actions.includes(action)

  // Load the atlas once; the definition carries the authoritative per-row
  // frame counts and per-track durations, so nothing else is fetched. A
  // custom visual (pet-center M3) replaces the atlas entirely.
  useEffect(() => {
    if (bubbleOnly || props.visual !== undefined) return
    if (props.preparedUrl === atlasUrl) return
    let cancelled = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let attempt = 0
    const maxAttempts = 3
    let activeImg: HTMLImageElement | null = null

    const loadAtlas = () => {
      const img = new Image()
      activeImg = img
      img.onload = () => {
        if (!cancelled) setLoadedAtlas(atlasUrl)
      }
      img.onerror = () => {
        if (cancelled) return
        if (attempt < maxAttempts) {
          attempt += 1
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 8000)
          retryTimer = setTimeout(loadAtlas, delay)
        }
      }
      img.src = atlasUrl
    }

    loadAtlas()

    return () => {
      cancelled = true
      if (retryTimer !== undefined) clearTimeout(retryTimer)
      if (activeImg !== null) {
        activeImg.onload = null
        activeImg.onerror = null
      }
    }
  }, [atlasUrl, props.visual, props.preparedUrl, bubbleOnly])

  // Frame loop: advance the current track and write background-position.
  // Offsets must be in SCALED coordinates (background-position applies to the
  // scaled background image), so the current sprite scale rides a ref that
  // the loop reads every tick. Under prefers-reduced-motion the sprite holds
  // its track's first frame instead of animating (presentation-only; the
  // animation state machine is untouched).
  const spriteScale = petRenderSize(definition.id, display.size) / cell.height
  const scaleRef = useRef(spriteScale)
  scaleRef.current = spriteScale
  const blinkFrame = useMemo(() => createBlinkFilter(definition.id, columns), [definition.id, columns])
  useLayoutEffect(() => {
    if (bubbleOnly || props.visual !== undefined) return
    const reduceMotion = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true
    const sequence = animation === animationForPhase(phase) ? sequences?.[phase] : undefined
    // Sequence state hoisted into the effect scope: the cumulative duration
    // table and each item's trimmed track would otherwise be recomputed every
    // tick (map/reduce plus two slices per frame), the same waste the
    // single-track branch below avoids.
    const timeline = sequence === undefined ? undefined : createSequenceTimeline(sequence, tracks)
    const sequenceItems = sequence === undefined ? undefined : new Map(
      sequence.map(itemAnimation => {
        const itemRow = rowOfTrack(itemAnimation)
        return [itemAnimation, {
          row: itemRow,
          track: trimTrack(tracks[itemAnimation], rows[itemRow] ?? tracks[itemAnimation].frames.length),
        }]
      }),
    )
    const leadAnimation = sequence?.[0] ?? animation
    const row = rowOfTrack(leadAnimation)
    const track = trimTrack(tracks[leadAnimation], rows[row] ?? tracks[leadAnimation].frames.length)
    // Paint one static sprite frame up front either way, so the pet is never
    // blank while the loop heat-up runs.
    // A footer-rate update changes frame duration, not the current frame index.
    const turning = definition.id === 'blue-whale-business' && leadAnimation.startsWith('running-')
      && frameRef.current.track?.startsWith('running-')
    if (frameRef.current.track !== leadAnimation && !turning) frameRef.current = { track: leadAnimation, index: 0, elapsed: 0 }
    const current = frameRef.current
    current.track = leadAnimation
    current.index = Math.min(current.index, track.frames.length - 1)
    const firstDuration = track.durations[current.index] ?? 100
    if (previousMs.current > 0) current.elapsed *= firstDuration / previousMs.current
    previousMs.current = firstDuration
    const leadCol = blinkFrame(leadAnimation, track.frames[frameRef.current.index]!)
    const lead = framePosition(cell, row, leadCol, scaleRef.current)
    let lastPosStr = lead.x + 'px ' + lead.y + 'px'
    const paint = (pos: string, action: PetAnimation, column: number): void => {
      if (spriteRef.current !== null) {
        spriteRef.current.style.backgroundPosition = pos
        applyEnvelopeTrack(spriteRef.current, action)
      }
      const upper = whaleUpperRef.current, frame = whaleFrameRef.current, legs = whaleLegsRef.current
      if (!stabilizeWhale || !upper || !frame || !legs) return
      const pose = definition.id === 'whale-girl-refined' ? whaleFramePose(action, column, columns)
        : companionFramePose(definition.id, action, column)
      // Keep logical poses, timings and hit regions even when two drawings
      // occupy the same packed slot.
      const slot = compact ? compactAtlas.frames[rowOfTrack(action)]?.[column] : undefined
      if (slot !== undefined && slot >= 0) {
        const point = framePosition(cell, Math.floor(slot / compactAtlas.columns), slot % compactAtlas.columns, scaleRef.current)
        frame.style.backgroundPosition = point.x + 'px ' + point.y + 'px'
      } else frame.style.backgroundPosition = pos
      if (definition.id === 'blue-whale-business') {
        // Subpixel offsets matter at 118 px. Rounding each source pose to
        // whole CSS pixels would re-introduce visible one-pixel vibration.
        frame.style.transformOrigin = '50% 50%'
        frame.style.transform = `translate(${pose.offsetX * scaleRef.current}px,${pose.offsetY * scaleRef.current}px) rotate(${pose.angle}deg) scale(${pose.scale})`
        frame.style.filter = Math.abs(pose.brightness - 1) > .01 ? `brightness(${pose.brightness})` : ''
      } else {
        frame.style.filter = ''
        frame.style.transformOrigin = `${84 / 192 * 100}% ${pose.pivotY / 208 * 100}%`
        frame.style.transform = `translate(${Math.round(pose.offsetX * scaleRef.current)}px, ${Math.round(pose.offsetY * scaleRef.current)}px) scale(${pose.scale})`
      }
      // Cut out only the legs; the tail keeps moving outside this rectangle.
      upper.style.clipPath = pose.planted
        ? `polygon(0 0,100% 0,100% 100%,${109 / 192 * 100}% 100%,${109 / 192 * 100}% ${170 / 208 * 100}%,${59 / 192 * 100}% ${170 / 208 * 100}%,${59 / 192 * 100}% 100%,0 100%)`
        : 'none'
      legs.style.display = pose.planted ? 'block' : 'none'
      frame.dataset.track = action
      frame.dataset.column = String(column)
    }
    paint(lastPosStr, leadAnimation, leadCol)
    if (reduceMotion) return
    let raf = 0
    let frameTimer: ReturnType<typeof setTimeout> | undefined
    let last = performance.now()
    let sequenceElapsed = 0
    // Chromium can reduce rAF to one callback per second in occluded
    // transparent windows even when timer throttling is disabled. Use the
    // same elapsed-time scheduling as frames2d in the independent window.
    const independent = !!window.dshPetOverlay
    const paintInterval = 1000 / (snapshot?.primary === false ? 24 : 60)
    const schedule = (remaining: number): void => {
      if (frameTimer !== undefined) clearTimeout(frameTimer)
      if (independent) {
        frameTimer = setTimeout(() => tick(performance.now()), Math.max(paintInterval, Math.ceil(remaining)))
        return
      }
      if (remaining <= 32) { raf = requestAnimationFrame(tick); return }
      frameTimer = setTimeout(() => { raf = requestAnimationFrame(tick) }, remaining)
    }
    const tick = (ts: number): void => {
      const delta = Math.min(10000, Math.max(0, ts - last))
      last = ts
      if (timeline !== undefined && sequenceItems !== undefined) {
        sequenceElapsed += delta
        const current = timeline.frameAt(sequenceElapsed)
        const item = sequenceItems.get(current.animation)!
        const col = blinkFrame(current.animation, item.track.frames[current.frameIndex]!)
        const pos = framePosition(cell, item.row, col, scaleRef.current)
        const posStr = pos.x + 'px ' + pos.y + 'px'
        if (posStr !== lastPosStr) {
          lastPosStr = posStr
          paint(posStr, current.animation, col)
        }
        schedule(timeline.nextFrameIn(sequenceElapsed))
        return
      }
      // row/track come from the effect scope: they were computed once above
      // and this effect re-runs when animation/tracks/rows change, so the
      // per-frame recompute (trimTrack slices fresh arrays) is pure waste.
      const st = frameRef.current
      if (st.track !== animation) {
        st.track = animation
        st.index = 0
        st.elapsed = 0
      }
      st.elapsed += delta
      const maxIndex = track.frames.length - 1
      // Skip complete cycles in one operation, so an uncapped rate cannot
      // turn a delayed paint into an unbounded per-frame catch-up loop.
      if (track.loop) st.elapsed %= track.durations.reduce((sum, ms) => sum + ms, 0)
      while (st.elapsed >= (track.durations[st.index] ?? 100)) {
        st.elapsed -= track.durations[st.index] ?? 100
        if (st.index < maxIndex) st.index += 1
        else if (track.loop) st.index = 0
        else { st.elapsed = 0; break }
      }
      previousMs.current = track.durations[st.index] ?? 100
      const col = blinkFrame(animation, track.frames[st.index]!)
      const pos = framePosition(cell, row, col, scaleRef.current)
      const posStr = pos.x + 'px ' + pos.y + 'px'
      if (posStr !== lastPosStr) {
        lastPosStr = posStr
        paint(posStr, animation, col)
      }
      if (track.loop || st.index < maxIndex) schedule(Math.max(1, track.durations[st.index]! - st.elapsed))
    }
    if (independent) schedule(timeline?.nextFrameIn(0) ?? firstDuration - current.elapsed)
    else raf = requestAnimationFrame(tick)
    return () => {
      // Account for time spent asleep when a rate update cancels the next
      // paint. A rapid succession of footer updates cannot freeze a slow run.
      current.elapsed += Math.max(0, performance.now() - last)
      cancelAnimationFrame(raf)
      if (frameTimer !== undefined) clearTimeout(frameTimer)
    }
  }, [animation, phase, cell, columns, rows, tracks, sequences, props.visual, blinkFrame, stabilizeWhale, spriteScale, definition.id, bubbleOnly, snapshot?.primary, compact])

  // Auto-clear the feedback bubble after its CSS animation. The callback
  // rides a ref so re-renders never reset the timer: the 2s poll rebuilds
  // `props` every tick, and depending on it would starve the timeout.
  const feedbackDoneRef = useRef(props.onFeedbackDone)
  feedbackDoneRef.current = props.onFeedbackDone
  useEffect(() => {
    if (feedback === null) return
    const timer = window.setTimeout(() => feedbackDoneRef.current(), 2600)
    return () => window.clearTimeout(timer)
  }, [feedback])

  // Dragging: pointer events on the sprite; position is right/bottom based.
  // `draggedRef` records whether the pointer actually moved, so the browser's
  // trailing click (fired after pointerup) does not pet the sprite.
  const draggedRef = useRef(false)
  const clearHideTimer = (): void => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
  }

  // Clear any pending auto-hide timer on unmount: a stray callback after
  // teardown reads window through react-dom and failed CI runs with
  // "window is not defined" (slow-runner timing, PetSprite.test.tsx).
  useEffect(() => () => clearHideTimer(), [])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if ((!bubbleOnly && props.dragDisabled === true) || e.button !== 0 || dragRef.current !== null) return
    if (bubbleOnly && e.target instanceof Element) {
      const control = e.target.closest('button,input,select,textarea,[data-pet-care-panel]')
      if (control && !control.hasAttribute('data-pet-status-entry')) return
    }
    setOriginal(undefined)
    window.dshPetOverlay?.drag('start')
    endWalk(false)
    e.preventDefault()
    // Capture the visible bubble itself so the native click still targets
    // its session button after release, rather than the outer float.
    const capture = bubbleOnly && e.target instanceof Element
      ? e.target.closest('[data-pet-status-entry]') ?? e.currentTarget : e.currentTarget
    capture.setPointerCapture?.(e.pointerId)
    const current = dragPos ?? { right: display.right, bottom: display.bottom }
    dragRef.current = { pointerId: e.pointerId, startX: window.dshPetOverlay ? e.screenX : e.clientX,
      startY: window.dshPetOverlay ? e.screenY : e.clientY, ...current }
    draggedRef.current = false
    // A stationary held pointer owns the pet too. Waiting for a movement
    // threshold lets the idle director replace MIKU's held pose while grabbed.
    props.onDraggingChange?.(true)
    setHovered(false)
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current
    if (drag === null || e.pointerId !== drag.pointerId) return
    const dx = (window.dshPetOverlay ? e.screenX : e.clientX) - drag.startX
    const dy = (window.dshPetOverlay ? e.screenY : e.clientY) - drag.startY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      draggedRef.current = true
    }
    if (window.dshPetOverlay) { window.dshPetOverlay.drag('move'); return }
    const right = clampOffset(drag.right - dx, window.innerWidth - 40)
    const bottom = clampOffset(drag.bottom - dy, window.innerHeight - 40)
    setDragPos({ right, bottom })
  }
  const onPointerUp = (e?: ReactPointerEvent<HTMLDivElement>): void => {
    if (dragRef.current === null) return
    if (e !== undefined && e.pointerId !== dragRef.current.pointerId) return
    dragRef.current = null
    window.dshPetOverlay?.drag('end')
    props.onDraggingChange?.(false)
    if (draggedRef.current && dragPos !== null) props.onDragEnd(dragPos.right, dragPos.bottom)
  }
  const endDragRef = useRef(onPointerUp)
  endDragRef.current = onPointerUp
  useEffect(() => {
    const cancel = () => endDragRef.current()
    window.addEventListener('blur', cancel)
    return () => { window.removeEventListener('blur', cancel); cancel() }
  }, [])

  const pos = dragPos ?? { right: display.right, bottom: display.bottom }
  const spriteWidth = Math.round(cell.width * spriteScale)
  const spriteHeight = Math.round(cell.height * spriteScale)
  const openMain = (): void => {
    if (draggedRef.current) return
    const id = snapshot?.sessionId || snapshot?.currentSessionId || undefined
    if (window.dshPetOverlay) void window.dshPetOverlay.openMain(id).catch(() => {})
    else if (id) props.onOpenSession(id)
  }
  const petAndOpenPanel = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (e.target instanceof Element && e.target.closest('[data-pet-care-panel]')) return
    e.preventDefault()
    clearHideTimer()
    setManualPanel(open => !open)
    if (!bubbleOnly && props.onGameplayTap !== undefined && spriteRef.current !== null) {
      const rect = spriteRef.current.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        props.onGameplayTap((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height)
      }
    }
    props.onPet()
  }
  const bubbleEntry = {
    role: 'button', tabIndex: 0, 'data-pet-status-entry': true, onClick: openMain,
    title: props.t('pet.clickHint'),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); draggedRef.current = false; openMain() }
    },
  } as const

  // --- roaming ---------------------------------------------------------
  // The gameplay HUD rolls when the pet may wander; this side owns the motion
  // (clamped to the viewport), the walk art's facing and the persisted resting
  // spot -- the walk ends on the same write a drag ends with. The walk art
  // faces left, so a rightward walk mirrors the sprite (a vertical walk keeps
  // the side view); every other track stays unmirrored.
  const [facingRight, setFacingRight] = useState(false)
  const walkRafRef = useRef(0)
  const walkTargetRef = useRef<{ right: number; bottom: number } | null>(null)
  const dragPosRef = useRef(dragPos)
  dragPosRef.current = dragPos

  /** Stop an active walk; `persist` lands the pet on the spot it reached. */
  const endWalk = (persist: boolean): void => {
    if (walkRafRef.current === 0) return
    window.cancelAnimationFrame(walkRafRef.current)
    walkRafRef.current = 0
    setFacingRight(false)
    const settled = walkTargetRef.current
    walkTargetRef.current = null
    if (persist && settled !== null) props.onDragEnd(settled.right, settled.bottom)
  }

  useEffect(() => {
    const bus = props.bus
    if (bus === undefined) return undefined
    bus.walk = (direction: PetRoamDirection, distance: number, speed: number): number => {
      if (dragRef.current !== null || walkRafRef.current !== 0) return 0
      const current = dragPosRef.current ?? { right: display.right, bottom: display.bottom }
      // Keep the whole sprite on screen with an 8px breathing margin. `right`
      // and `bottom` are CSS offsets: right grows leftwards, bottom upwards.
      const margin = 8
      const maxRight = Math.max(margin, window.innerWidth - spriteWidth - margin)
      const maxBottom = Math.max(margin, window.innerHeight - spriteHeight - margin)
      const wanted = { ...current }
      if (direction === 'left') wanted.right = current.right + distance
      else if (direction === 'right') wanted.right = current.right - distance
      else if (direction === 'up') wanted.bottom = current.bottom + distance
      else wanted.bottom = current.bottom - distance
      const target = {
        right: Math.max(margin, clampOffset(wanted.right, maxRight)),
        bottom: Math.max(margin, clampOffset(wanted.bottom, maxBottom)),
      }
      const travelled = direction === 'left' ? target.right - current.right
        : direction === 'right' ? current.right - target.right
          : direction === 'up' ? target.bottom - current.bottom
            : current.bottom - target.bottom
      if (travelled < 1) return 0
      const duration = Math.max(150, (travelled / Math.max(1, speed)) * 1000)
      const startedAt = performance.now()
      // The crawl art faces left, so only a rightward walk mirrors it; a
      // vertical walk keeps the side view (there is no front/back art).
      setFacingRight(direction === 'right')
      walkTargetRef.current = current
      const step = (now: number): void => {
        const t = Math.min(1, (now - startedAt) / duration)
        const next = {
          right: current.right + (target.right - current.right) * t,
          bottom: current.bottom + (target.bottom - current.bottom) * t,
        }
        walkTargetRef.current = next
        setDragPos(next)
        if (t < 1) {
          walkRafRef.current = window.requestAnimationFrame(step)
          return
        }
        walkRafRef.current = 0
        walkTargetRef.current = null
        setFacingRight(false)
        props.onDragEnd(next.right, next.bottom)
      }
      walkRafRef.current = window.requestAnimationFrame(step)
      return travelled
    }
    return () => {
      bus.walk = undefined
      if (walkRafRef.current !== 0) {
        window.cancelAnimationFrame(walkRafRef.current)
        walkRafRef.current = 0
      }
      // A cancelled walk must not leave the sprite mirrored.
      setFacingRight(false)
      walkTargetRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one registration per sprite
  }, [props.bus, definition.id, display.right, display.bottom, spriteWidth])
  // Bubble typography follows the sprite's own scale (#1549), bounded so a
  // shrunk pet never carries unreadably small text.
  const bubbleScale = bubbleScaleFor(display)

  // Concurrent sessions share one bubble slot: only the display session
  // speaks by default, and the rest hide behind a '+N' badge until the stack
  // is hovered/pinned open. The legacy single 'bubble' is the fallback when
  // the host serves no per-session list. The hover panel normally sits below
  // the sprite, so the bubbles stay visible and clickable — no region swap.
  const allowBubbles = bubbleOnly || snapshot?.primary !== false
  const sessionBubbles = allowBubbles ? snapshot?.sessions ?? [] : []
  const stackOpen = stackPeek || stackPinned
  const collapsed = !stackOpen && sessionBubbles.length > 1
  const visibleSessions = collapsed ? sessionBubbles.slice(0, 1) : sessionBubbles
  const statusBubble = allowBubbles && feedback === null && sessionBubbles.length === 0
    ? snapshot?.bubble ?? (bubbleOnly ? props.t(`pet.ready.${phase}`) : undefined)
    : undefined
  // The freshest plugin-authored announcement (dsh-usage linkage): a
  // dedicated, specially styled bubble above the session stack. The host
  // already TTL-filters; this client-side check covers the last poll tick.
  const announcement = snapshot?.announcement
  const usageAnnouncement = allowBubbles && feedback === null && announcement !== undefined && announcementFresh(announcement, Date.now())
    ? announcement
    : undefined
  // Each session's inner whisper (碎碎念) rides its own bubble — short
  // inner-voice copy woken by that session's activity, never the model's or
  // another session's. Instead of a second bubble of its own, a fresh
  // whisper takes over its session's bubble and re-tints it, so the pet
  // never wears two voices at once. Interaction feedback takes over the
  // whole bubble area while it plays, so whispers yield to it like status
  // copy.
  const bubblePresent = allowBubbles && (feedback !== null || sessionBubbles.length > 0 || statusBubble !== undefined || usageAnnouncement !== undefined)
  const displayName = snapshot?.name ?? definition.displayName
  // The host-served status decoration (M5, #567); absent = text-only bubbles.
  const decoration = snapshot?.decoration

  // A settled session list can no longer stay pinned open.
  useEffect(() => {
    if (sessionBubbles.length <= 1) setStackPinned(false)
  }, [sessionBubbles.length])

  useLayoutEffect(() => {
    if (!panelOpen) {
      setPanelAbove(false)
      setPanelLift(0)
      return
    }
    const updatePanelPlacement = (): void => {
      const sprite = bubbleOnly ? floatRef.current : spriteRef.current
      const panel = panelRef.current
      if (sprite === null || panel === null) return
      const availableBelow = window.innerHeight - sprite.getBoundingClientRect().bottom
      const above = availableBelow < panel.getBoundingClientRect().height + 8
      setPanelAbove(above)
      // The fallback above-placement shares the sprite's top edge with the
      // bubble(s); lift the panel by the bubble area's height so the two
      // never overlap (8px base gap + 6px clearance above the top bubble).
      const bubbleHeight = above && !bubbleOnly ? bubbleRef.current?.getBoundingClientRect().height ?? 0 : 0
      setPanelLift(bubbleHeight > 0 ? Math.ceil(bubbleHeight) + 14 : 0)
    }
    updatePanelPlacement()
    window.addEventListener('resize', updatePanelPlacement)
    return () => window.removeEventListener('resize', updatePanelPlacement)
  }, [panelOpen, pos.right, pos.bottom, display.size, bubblePresent, sessionBubbles.length, stackOpen, feedback, bubbleOnly, original, clipFailure])

  const float = (
    <div
      ref={floatRef}
      className={clsx(styles.float, bubbleOnly && styles.floatBubbleOnly)}
      data-dsh-pet-display={bubbleOnly ? 'bubble-only' : 'pet'}
      style={{
        right: pos.right,
        bottom: pos.bottom,
        zIndex: 2147483000,
        ...(bubbleOnly && window.dshPetOverlay ? { transform: 'translateX(50%)' } : {}),
        // Read by .bubble / .bubbleStatus in pet.module.css.
        ...({ '--pet-bubble-scale': String(bubbleScale) } as CSSProperties),
      }}
      {...(bubbleOnly ? {
        onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp,
        onLostPointerCapture: onPointerUp, onContextMenu: petAndOpenPanel,
      } : {})}
      onPointerEnter={() => {
        clearHideTimer()
        if (display.hoverPanelEnabled === true) setHovered(true)
      }}
      onPointerLeave={(e) => {
        // The panel renders OUTSIDE the container's box (absolute, below
        // the sprite), so moving onto it fires pointerleave on the container.
        // Treat a target still inside the container's DOM (the overflowed
        // panel) as "still hovering"; otherwise give the pointer a short
        // grace period to reach the panel across the gap below the sprite.
        // The bridge ('.panel::after') keeps the pointer inside the hit
        // area, and the grace period covers a slow mouse crossing the
        // remaining sliver.
        const next = e.relatedTarget
        if (next instanceof Node && floatRef.current?.contains(next)) return
        clearHideTimer()
        hideTimerRef.current = window.setTimeout(() => { setHovered(false); setManualPanel(false) }, 300)
      }}
    >
      {!bubbleOnly && <div
        className={styles.spriteWrap}
        style={{ width: spriteWidth, height: spriteHeight }}
      >
        <div
          ref={spriteRef}
          className={styles.sprite}
          data-dsh-pet-animation={animation}
          data-dsh-character={definition.id}
          data-dsh-pet-hit={hitEnvelope?.id}
          data-dsh-pet-hit-flip={facingRight ? 'true' : undefined}
          style={{
            width: spriteWidth,
            height: spriteHeight,
            position: 'relative',
            opacity: showClip && !busy && original !== undefined ? 0 : undefined,
            clipPath: hitEnvelope === undefined ? undefined : envelopeClipPath(hitEnvelope),
            ...(props.visual === undefined
              ? {
                  backgroundImage: imageReady && !stabilizeWhale ? 'url(' + atlasUrl + ')' : undefined,
                  backgroundSize: (cell.width * imageColumns * spriteScale) + 'px ' + (cell.height * imageRows * spriteScale) + 'px',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: '0 0',
                }
              : {}),
            cursor: dragRef.current === null ? 'grab' : 'grabbing',
            filter: paletteFilter(snapshot?.color),
            ...(facingRight ? { transform: 'scaleX(-1)' } : {}),
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          onContextMenu={petAndOpenPanel}
          onKeyDown={e => {
            if (e.key === 'Escape') { setHovered(false); setManualPanel(false) }
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); draggedRef.current = false; openMain() }
          }}
          onClick={openMain}
          title={props.t('pet.clickHint')}
          role="button"
          tabIndex={0}
          aria-label={definition.displayName}
        >
          {stabilizeWhale && <>
            <div ref={whaleUpperRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              <div ref={whaleFrameRef} data-dsh-pet-registered-frame="true" style={{
                position: 'absolute', inset: 0,
                backgroundImage: imageReady ? 'url(' + atlasUrl + ')' : undefined,
                backgroundSize: `${cell.width * imageColumns * spriteScale}px ${cell.height * imageRows * spriteScale}px`,
                backgroundRepeat: 'no-repeat',
              }} />
            </div>
            <div ref={whaleLegsRef} data-dsh-pet-planted="true" aria-hidden="true" style={{
              position: 'absolute', inset: 0, pointerEvents: 'none',
              clipPath: `inset(${170 / 208 * 100}% ${83 / 192 * 100}% 0 ${59 / 192 * 100}%)`,
              backgroundImage: imageReady ? 'url(' + atlasUrl + ')' : undefined,
              backgroundSize: `${cell.width * imageColumns * spriteScale}px ${cell.height * imageRows * spriteScale}px`,
              backgroundRepeat: 'no-repeat', backgroundPosition: '0 0',
            }} />
          </>}
          {props.visual}
        </div>
        {clipUrl && original !== undefined && !busy && <video ref={clipRef} key={clipUrl} muted autoPlay playsInline src={clipUrl}
          data-dsh-original={original} onPlaying={() => setShowClip(true)}
          onEnded={() => setOriginal(undefined)} onError={() => { setOriginal(undefined); setClipFailure(true) }}
          style={{ position: 'absolute', left: '50%', bottom: 0, height: '104.65%', width: 'auto',
            maxWidth: 'none', transform: 'translateX(-50%)', pointerEvents: 'none', opacity: showClip ? 1 : 0 }} />}
      </div>}
      {!bubbleOnly && props.hud}
      {allowBubbles && feedback !== null && (
        <div key={feedback.at} ref={bubbleRef} className={clsx(styles.bubble, bubbleOnly && styles.bubbleStatus, feedback.kind === 'feed' ? styles.bubbleFeed : styles.bubblePet)}
          {...(bubbleOnly ? bubbleEntry : {})}>
          {feedback.text}
        </div>
      )}
      {feedback === null && (sessionBubbles.length > 0 || statusBubble !== undefined || usageAnnouncement !== undefined) && (
        <div
          ref={bubbleRef}
          className={styles.bubbleStack}
          onPointerEnter={() => setStackPeek(true)}
          onPointerLeave={() => setStackPeek(false)}
        >
          {visibleSessions.map((session, index) => {
            // A session's whisper rides ITS OWN bubble (the stack lead when
            // the current session has one, any bubble when the stack is
            // expanded). The key swap restarts the entrance animation so the
            // mood change reads as the bubble re-speaking.
            const speaksWhisper = !bubbleOnly && session.whisper !== undefined
            const bubble = (
              <button
                key={speaksWhisper ? 'whisper:' + session.whisper : session.sessionId}
                type="button"
                className={clsx(
                  styles.bubble,
                  styles.bubbleStatus,
                  styles.bubbleClickable,
                  speaksWhisper && styles.bubbleWhisper,
                )}
                title={props.t('pet.openSessionHint')}
                data-pet-status-entry
                onClick={() => { if (!draggedRef.current) props.onOpenSession(session.sessionId) }}
              >
                {index === 0 && !bubbleOnly && !speaksWhisper && decoration !== undefined && (
                  <StatusOrnament decoration={decoration} phase={phase} />
                )}
                {speaksWhisper ? session.whisper : session.bubble}
              </button>
            )
            // The primary bubble carries the '+N' badge while other sessions
            // hide behind it; the badge toggles the pinned (touch) expansion.
            if (index !== 0 || sessionBubbles.length <= 1) return bubble
            return (
              <span key="primary" className={styles.bubbleAnchor}>
                {bubble}
                <button
                  type="button"
                  className={styles.bubbleMore}
                  title={stackOpen
                    ? props.t('pet.collapseSessions')
                    : props.t('pet.moreSessions', { n: sessionBubbles.length - 1 })}
                  aria-label={stackOpen
                    ? props.t('pet.collapseSessions')
                    : props.t('pet.moreSessions', { n: sessionBubbles.length - 1 })}
                  aria-expanded={stackOpen}
                  onClick={(e) => {
                    e.stopPropagation()
                    setStackPinned(open => !open)
                  }}
                >
                  {stackOpen ? '×' : '+' + String(sessionBubbles.length - 1)}
                </button>
              </span>
            )
          })}
          {sessionBubbles.length === 0 && statusBubble !== undefined && (
            <div
              key="status"
              className={clsx(styles.bubble, styles.bubbleStatus)}
              role="status"
              aria-live="polite"
              {...(bubbleOnly ? bubbleEntry : {})}
            >
              {!bubbleOnly && decoration !== undefined && (
                <StatusOrnament decoration={decoration} phase={phase} />
              )}
              {statusBubble}
            </div>
          )}
          {usageAnnouncement !== undefined && <UsageAnnouncementBubble announcement={usageAnnouncement} />}
        </div>
      )}
      {panelOpen && dragRef.current === null && (
        <div
          ref={panelRef}
          data-pet-care-panel="true"
          className={clsx(styles.panel, panelAbove && styles.panelAbove)}
          data-placement={panelAbove ? 'above' : 'below'}
          style={panelAbove && panelLift > 0
            ? ({ marginBottom: panelLift } as CSSProperties)
            : undefined}
          onPointerEnter={() => {
            // Reaching the panel (or its bridge) must cancel any hide timer
            // the container's pointerleave may have armed while the pointer
            // crossed the sliver between the sprite and the panel.
            clearHideTimer()
          }}
        >
          <>
            <div className={styles.rankRow}>
              <span className={styles.nameCell}>{displayName}</span>
              <span className={styles.statRank}>
                {(() => {
                  const rawRank = snapshot?.affinity.rank ?? '?'
                  const rankKey = `pet.rank.name.${rawRank}`
                  const localized = props.t(rankKey as any)
                  const rankName = localized !== rankKey ? localized : rawRank
                  return panelStat('rank', 'pet.rank', { rank: rankName })
                })()}
              </span>
            </div>
            <div className={styles.rankRow}>
              <span className={styles.statTreats}>{panelStat('treats', 'pet.treats', { n: snapshot?.treats.stocked ?? 0 })}</span>
              <span className={styles.statPoints}>{panelStat('points', 'pet.points', { points: snapshot?.affinity.points ?? 0 })}</span>
            </div>
            {snapshot && <OriginalMenu snapshot={snapshot} pets={props.petChoices ?? []} busy={busy}
              onSelect={index => { setClipFailure(false); setOriginal(index) }} />}
            {original !== undefined && !busy && <button type="button" className={styles.action}
              onClick={() => setOriginal(undefined)}>停止播放</button>}
            {clipFailure && <span role="status">原片无法播放，请检查动作扩展包</span>}
            {original !== undefined && <button type="button" className={styles.action} onClick={() => setOriginal(undefined)}>停止点播</button>}
            <div className={styles.actions}>
              {panelShows('feed') && (
                <button type="button" className={styles.action} onClick={props.onFeed}>
                  {panelLabel('feed', props.t('pet.feed'))}
                </button>
              )}
              {panelShows('keep') && props.onToggleKeep !== undefined && (
                <button
                  type="button"
                  className={clsx(styles.action, props.kept === true && styles.actionOn)}
                  title={props.t('pet.keepHint')}
                  aria-pressed={props.kept === true}
                  onClick={() => props.onToggleKeep?.(props.kept !== true)}
                >
                  {/* A pack may word the "keep" action; releasing it is a
                      state flip, so it always speaks the dictionary's
                      release copy (same split as the conversation menu row). */}
                  {props.kept === true
                    ? props.t('pet.menu.unkeep')
                    : panelLabel('keep', props.t('pet.menu.keep'))}
                </button>
              )}
              {panelShows('hide') && (
                <button type="button" className={styles.action} onClick={props.onHide}>
                  {panelLabel('hide', props.t('pet.hide'))}
                </button>
              )}
              {props.onGameplayMenu !== undefined && (
                <button type="button" className={styles.action} onClick={props.onGameplayMenu}>
                  {props.t('pet.gameplay.menu')}
                </button>
              )}
            </div>
          </>
        </div>
      )}
    </div>
  )

  return createPortal(float, props.portalTarget ?? document.body)
}

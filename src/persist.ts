import { loadSessionColors, type SessionColor } from './session-colors.ts'
import { animationFps, animationMode, optionalFps, tickSlope, tickIntercept, DEFAULT_TICK_SLOPE, DEFAULT_TICK_INTERCEPT, DEFAULT_RUN_FPS_CEILING, DEFAULT_RUN_FPS_FLOOR, type AnimationMode } from './animation.ts'
/**
 * Pet persistence — tiny JSON store for affinity + display config, written
 * under $DSH_HOME (defaults to ~/.dsh) as `pet.json`. Deliberately minimal:
 * one file, atomic rename write, tolerant read (corrupt file → defaults).
 * @module dsh-pets-multiworkers/persist
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { dshHome } from './dsh-home.ts'
import { AFFINITY_MAX, emptyAffinity, type AffinityState } from './affinity.ts'
import { defaultTreatConfig, emptyTreatLedger, type TreatLedger } from './treats.ts'
import { DEFAULT_PET_ID, DEFAULT_PET_NAME } from './defaults.ts'
import type { PetGameplayState } from './gameplay.ts'

export { DEFAULT_PET_ID, DEFAULT_PET_NAME } from './defaults.ts'

/** Display configuration the user can tweak. */
export interface PetDisplayConfig {
  /** Master switch. */
  visible: boolean
  /** Scale of the rendered pet in px (sprite cell height). */
  size: number
  /** Horizontal inset from the viewport right edge, px. */
  right: number
  /** Vertical inset from the viewport bottom edge, px. */
  bottom: number
  /**
   * Multiplier on the bubble typography's automatic size following (#1549).
   * The rendered bubble scale is `size / 160 * bubbleScale`, bounded by
   * {@link BUBBLE_FONT_MIN_PX}..{@link BUBBLE_FONT_MAX_PX}, so 1 keeps the
   * 12px baseline the stylesheet was drawn for at the default 160px pet.
   */
  bubbleScale: number
  animationFps?: number
  animationRunFpsLimit?: number
  animationActionFps?: number
  /**
   * Upper bound for tick-mode running speed. The formula has no ceiling of its
   * own, so without this a fast stream requests far more frames than a display
   * can present. 0 disables the bound.
   */
  animationRunFpsCeiling?: number
  /** Lower bound for tick-mode running speed; 0 disables. */
  animationRunFpsFloor?: number
  animationMode?: AnimationMode
  /** Running FPS = k × footer tok/s + b; an optional user cap is applied separately. */
  animationTickSlope?: number
  animationTickIntercept?: number
  desktopEnabled?: boolean
  multiPetEnabled?: boolean
  /** Model matching is opt-in. A manually selected pet must own the first frame. */
  perSessionModels?: boolean
  /** Absent on legacy profiles; sharing the active playback settings is the default. */
  sharedPlayback?: boolean
  /** More frequent ambient interactions outside real work. */
  companionMode?: boolean
  /** Show a persistent status bubble without loading or reserving a pet image. */
  bubbleOnly?: boolean
  /** Open the care panel on pointer hover; off by default to avoid interruptions. */
  hoverPanelEnabled?: boolean
}

export const defaultDisplayConfig: PetDisplayConfig = {
  visible: true,
  size: 160,
  right: 24,
  bottom: 120,
  bubbleScale: 1,
  animationFps: 12,
  animationRunFpsLimit: 0,
  animationActionFps: 0,
  animationRunFpsCeiling: DEFAULT_RUN_FPS_CEILING,
  animationRunFpsFloor: DEFAULT_RUN_FPS_FLOOR,
  animationMode: 'fixed',
  animationTickSlope: DEFAULT_TICK_SLOPE,
  animationTickIntercept: DEFAULT_TICK_INTERCEPT,
  desktopEnabled: true,
  multiPetEnabled: false,
  perSessionModels: false,
  bubbleOnly: false,
  hoverPanelEnabled: false,
}

/** Display value bounds (shared by load-time validation and setConfig). */
export const DISPLAY_SIZE_MIN = 32
export const DISPLAY_SIZE_MAX = 1024
export const DISPLAY_INSET_MAX = 10_000

/** Bubble typography bounds (issue #1549). */
export const BUBBLE_SCALE_MIN = 0.5
export const BUBBLE_SCALE_MAX = 2
export const BUBBLE_SCALE_STEP = 0.05
/** Pixel size the bubble stylesheet was drawn for, at the default pet size. */
export const BUBBLE_BASE_FONT_PX = 12
/** Pet size that baseline matches; other sizes scale the bubble with them. */
export const BUBBLE_BASE_SIZE_PX = 160
/** Readability floor and layout ceiling of the scaled bubble text. */
export const BUBBLE_FONT_MIN_PX = 10
export const BUBBLE_FONT_MAX_PX = 24

/**
 * Bubble typography scale for one display config (issue #1549): the bubble
 * follows the pet's own size so a shrunk pet does not carry a full-size
 * bubble, and the user's multiplier rides on top. The result is a CSS ratio
 * against {@link BUBBLE_BASE_FONT_PX}, bounded so the text never drops below
 * the readability floor or outgrows the pet. `bubbleScale` is optional at
 * runtime: a host that predates the field (a rolling update, or any snapshot
 * that omits it) falls back to the baseline, because a NaN ratio written into
 * `--pet-bubble-scale` collapses every bubble's text to zero.
 * @param display - display config; `bubbleScale` may be absent on older hosts.
 * @returns the ratio written to `--pet-bubble-scale` (always finite).
 */
export function bubbleScaleFor(display: Pick<PetDisplayConfig, 'size'> & { bubbleScale?: number }): number {
  // Guard the arithmetic, not just the clamp: Math.min/max propagate NaN, so a
  // missing or non-finite field would otherwise reach the stylesheet.
  const size = Number.isFinite(display.size) ? display.size : BUBBLE_BASE_SIZE_PX
  const multiplier = typeof display.bubbleScale === 'number' && Number.isFinite(display.bubbleScale)
    ? display.bubbleScale
    : 1
  const scaled = (size / BUBBLE_BASE_SIZE_PX) * multiplier
  const min = BUBBLE_FONT_MIN_PX / BUBBLE_BASE_FONT_PX
  const max = BUBBLE_FONT_MAX_PX / BUBBLE_BASE_FONT_PX
  return Math.round(Math.min(max, Math.max(min, scaled)) * 100) / 100
}

export type PlaybackConfig = Pick<PetDisplayConfig, 'animationFps' | 'animationRunFpsLimit' | 'animationActionFps' | 'animationRunFpsCeiling' | 'animationRunFpsFloor' | 'animationMode' | 'animationTickSlope' | 'animationTickIntercept'>

export function playbackConfig(value: PlaybackConfig): PlaybackConfig {
  return {
    animationRunFpsLimit: optionalFps(value.animationRunFpsLimit), animationActionFps: optionalFps(value.animationActionFps),
    animationRunFpsCeiling: value.animationRunFpsCeiling === undefined
      ? DEFAULT_RUN_FPS_CEILING : optionalFps(value.animationRunFpsCeiling),
    animationRunFpsFloor: value.animationRunFpsFloor === undefined
      ? DEFAULT_RUN_FPS_FLOOR : optionalFps(value.animationRunFpsFloor),
    animationFps: animationFps(value.animationFps), animationMode: animationMode(value.animationMode),
    animationTickSlope: tickSlope(value.animationTickSlope), animationTickIntercept: tickIntercept(value.animationTickIntercept),
  }
}

/** Everything persisted for the pet. */
export interface PetPersist {
  sessionColors?: Record<string, SessionColor>
  /** v1.7 wrote perSessionModels=true automatically even after a manual selection. */
  modelSelectionConfirmed?: true
  sessionPets?: Record<string, string>
  matchedPets?: Record<string, string>
  playback?: Record<string, PlaybackConfig>
  sharedMotion?: PlaybackConfig
  /** Selected pet id (a registry entry; clamped at service startup). */
  petId: string
  /**
   * Per-pet display names keyed by pet id. A pet without an entry falls back
   * to its manifest displayName, so only user renames are stored here.
   */
  names: Record<string, string>
  /**
   * Per-pet selected frames2d skin id (keyed by pet id). Skin ids are manifest
   * data, so a stale entry (skin renamed or removed, pet swapped) is ignored
   * when the state view is built instead of pinning an unresolvable track.
   */
  skins: Record<string, string>
  /** One shared total for every session pet, including feeds and cooldowns. */
  affinity: AffinityState
  /** Shared treat (小鱼干) stock; session colors never create another balance. */
  treats: TreatLedger
  display: PetDisplayConfig
  /** Per-pet gameplay state (stats/currencies/mode), keyed by pet id. */
  gameplay: Record<string, PetGameplayState>
  /**
   * Conversations whose main-agent pet stays on the desktop after its work was
   * viewed and the user left the conversation ("专属宠物保持"). Stored as the
   * session ids the row menu toggled; subagent sessions are never kept (their
   * pets follow the normal show/hide path).
   */
  keptSessions?: string[]
}

/** Name constraints. */
export const PET_NAME_MAX_LENGTH = 20

/** Most kept conversations persisted; the oldest entry drops first. */
export const KEPT_SESSIONS_MAX = 512

/** Session id ceiling shared with the viewed-acknowledgement API. */
const SESSION_ID_MAX_LENGTH = 200

function loadPetIds(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const entries = Object.entries(raw).filter(([key, value]) => key.length > 0 && key.length <= SESSION_ID_MAX_LENGTH
    && typeof value === 'string' && value.length > 0 && value.length <= 200)
  return entries.length ? Object.fromEntries(entries.slice(-KEPT_SESSIONS_MAX)) : undefined
}

export function emptyPersist(): PetPersist {
  return {
    petId: DEFAULT_PET_ID,
    names: {},
    skins: {},
    affinity: emptyAffinity(),
    treats: emptyTreatLedger(),
    display: { ...defaultDisplayConfig },
    gameplay: {},
  }
}

/**
 * Resolve the persistence directory ($DSH_HOME or ~/.dsh). Delegates to the
 * shared {@link dshHome} resolution so the plugin family keeps one DSH_HOME
 * definition (env override, ~ expansion, cwd-joined relative values).
 */
export function petHomeDir(): string {
  return dshHome()
}

/** Numeric field guard: finite numbers only, else the fallback. */
function finiteNum(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** A persisted document from any schema era (legacy carried a flat `name`). */
type PetPersistDocument = Partial<PetPersist> & { name?: unknown }

/** Sanitize the per-pet names map (string keys, non-empty trimmed values). */
function loadPetNames(parsed: PetPersistDocument): Record<string, string> {
  const names: Record<string, string> = {}
  if (typeof parsed.names !== 'object' || parsed.names === null) return names
  for (const [id, value] of Object.entries(parsed.names as Record<string, unknown>)) {
    if (id === '' || typeof value !== 'string') continue
    const name = value.trim()
    if (name === '') continue
    names[id] = name.slice(0, PET_NAME_MAX_LENGTH)
  }
  return names
}

/** Sanitize the per-pet skin selection map (string keys, non-empty trimmed values). */
function loadPetSkins(parsed: PetPersistDocument): Record<string, string> {
  const skins: Record<string, string> = {}
  if (typeof parsed.skins !== 'object' || parsed.skins === null) return skins
  for (const [id, value] of Object.entries(parsed.skins as Record<string, unknown>)) {
    if (id === '' || typeof value !== 'string') continue
    const skin = value.trim()
    if (skin === '') continue
    skins[id] = skin
  }
  return skins
}

/** Clamp one count/score into [0, max]. */
function clamp(value: number, max: number): number {
  return Math.min(max, Math.max(0, value))
}

/**
 * Sanitize the kept-session list: non-empty bounded ids only, duplicates and
 * non-strings dropped, newest entries kept past the cap. Returns an empty list
 * for a document written before the field existed, so the caller can omit the
 * key entirely (an untouched pet.json round-trips unchanged).
 */
function loadKeptSessions(parsed: PetPersistDocument): string[] {
  if (!Array.isArray(parsed.keptSessions)) return []
  const kept: string[] = []
  for (const value of parsed.keptSessions) {
    if (typeof value !== 'string') continue
    const id = value.trim()
    if (id === '' || id.length > SESSION_ID_MAX_LENGTH || kept.includes(id)) continue
    kept.push(id)
  }
  return kept.slice(-KEPT_SESSIONS_MAX)
}

/** Absolute numeric ceilings applied at load (manifest clamps refine these). */
const GAMEPLAY_LOAD_STAT_CAP = 1_000_000
const GAMEPLAY_LOAD_CURRENCY_CAP = 9_999_999

/** Sanitize the persisted per-pet gameplay map. */
function loadGameplay(parsed: PetPersistDocument): Record<string, PetGameplayState> {
  const result: Record<string, PetGameplayState> = {}
  if (typeof parsed.gameplay !== 'object' || parsed.gameplay === null) return result
  for (const [petId, raw] of Object.entries(parsed.gameplay as Record<string, unknown>)) {
    if (petId === '' || typeof raw !== 'object' || raw === null) continue
    const record = raw as Partial<PetGameplayState>
    const stats: Record<string, number> = {}
    if (typeof record.stats === 'object' && record.stats !== null) {
      for (const [key, value] of Object.entries(record.stats)) {
        if (key === '' || typeof value !== 'number' || !Number.isFinite(value)) continue
        stats[key] = Math.min(GAMEPLAY_LOAD_STAT_CAP, Math.max(0, value))
      }
    }
    const currencies: Record<string, number> = {}
    if (typeof record.currencies === 'object' && record.currencies !== null) {
      for (const [key, value] of Object.entries(record.currencies)) {
        if (key === '' || typeof value !== 'number' || !Number.isFinite(value)) continue
        currencies[key] = Math.min(GAMEPLAY_LOAD_CURRENCY_CAP, Math.max(0, Math.floor(value)))
      }
    }
    const item: PetGameplayState = {
      stats,
      currencies,
      // Any non-empty id survives the round trip; whether it is still declared
      // is settled against the manifest when the mode is read back.
      mode: typeof record.mode === 'string' && record.mode.length > 0 && record.mode.length <= 24 ? record.mode : null,
      settledAt: clamp(finiteNum(record.settledAt, 0), Number.MAX_SAFE_INTEGER),
    }
    if (typeof record.incomeCarryMs === 'number' && Number.isFinite(record.incomeCarryMs)) {
      item.incomeCarryMs = Math.max(0, record.incomeCarryMs)
    }
    if (typeof record.restoreCarryMs === 'number' && Number.isFinite(record.restoreCarryMs)) {
      item.restoreCarryMs = Math.max(0, record.restoreCarryMs)
    }
    result[petId] = item
  }
  return result
}

/** Load persisted state; missing or corrupt files fall back to defaults. */
export function loadPetPersist(dir: string = petHomeDir()): PetPersist {
  try {
    const raw = readFileSync(join(dir, 'pet.json'), 'utf8')
    const parsed = JSON.parse(raw) as PetPersistDocument
    const base = emptyPersist()
    const rawAffinity = (parsed.affinity ?? {}) as Partial<AffinityState>
    const affinity: AffinityState = {
      points: clamp(finiteNum(rawAffinity.points, 0), AFFINITY_MAX),
      lastPetAt: clamp(finiteNum(rawAffinity.lastPetAt, 0), Number.MAX_SAFE_INTEGER),
      lastFeedAt: clamp(finiteNum(rawAffinity.lastFeedAt, 0), Number.MAX_SAFE_INTEGER),
      pets: clamp(finiteNum(rawAffinity.pets, 0), Number.MAX_SAFE_INTEGER),
      feeds: clamp(finiteNum(rawAffinity.feeds, 0), Number.MAX_SAFE_INTEGER),
      petRejects: clamp(finiteNum(rawAffinity.petRejects, 0), Number.MAX_SAFE_INTEGER),
      feedRejects: clamp(finiteNum(rawAffinity.feedRejects, 0), Number.MAX_SAFE_INTEGER),
      turns: clamp(finiteNum(rawAffinity.turns, 0), Number.MAX_SAFE_INTEGER),
    }
    const rawTreats = (parsed.treats ?? {}) as Partial<TreatLedger>
    const treats: TreatLedger = {
      treats: clamp(finiteNum(rawTreats.treats, 0), defaultTreatConfig.maxTreats),
      lastTreatGrantAt: clamp(finiteNum(rawTreats.lastTreatGrantAt, 0), Number.MAX_SAFE_INTEGER),
      turnsAtLastTreatGrant: clamp(finiteNum(rawTreats.turnsAtLastTreatGrant, 0), Number.MAX_SAFE_INTEGER),
    }
    const rawDisplay = (parsed.display ?? {}) as Partial<PetDisplayConfig>
    const display: PetDisplayConfig = {
      visible: typeof rawDisplay.visible === 'boolean' ? rawDisplay.visible : base.display.visible,
      // The settings schema requires whole pixels; drag positions are
      // clamped but not integral, so round at the persistence boundary.
      size: Math.round(Math.min(DISPLAY_SIZE_MAX, Math.max(DISPLAY_SIZE_MIN, finiteNum(rawDisplay.size, base.display.size)))),
      right: Math.round(clamp(finiteNum(rawDisplay.right, base.display.right), DISPLAY_INSET_MAX)),
      bottom: Math.round(clamp(finiteNum(rawDisplay.bottom, base.display.bottom), DISPLAY_INSET_MAX)),
      // Fractional on purpose: the multiplier is a ratio, not a pixel count.
      animationFps: animationFps(rawDisplay.animationFps),
      animationRunFpsLimit: optionalFps(rawDisplay.animationRunFpsLimit),
      animationActionFps: optionalFps(rawDisplay.animationActionFps),
      // Absent on older hosts: fall back to the shipped guards so an upgrade
      // does not silently start requesting hundreds of frames per second.
      animationRunFpsCeiling: rawDisplay.animationRunFpsCeiling === undefined
        ? base.display.animationRunFpsCeiling : optionalFps(rawDisplay.animationRunFpsCeiling),
      animationRunFpsFloor: rawDisplay.animationRunFpsFloor === undefined
        ? base.display.animationRunFpsFloor : optionalFps(rawDisplay.animationRunFpsFloor),
      animationMode: animationMode(rawDisplay.animationMode),
      animationTickSlope: tickSlope(rawDisplay.animationTickSlope),
      animationTickIntercept: tickIntercept(rawDisplay.animationTickIntercept),
      desktopEnabled: rawDisplay.desktopEnabled !== false,
      multiPetEnabled: rawDisplay.multiPetEnabled === true,
      perSessionModels: parsed.modelSelectionConfirmed === true && rawDisplay.perSessionModels === true,
      ...(typeof rawDisplay.sharedPlayback === 'boolean' ? { sharedPlayback: rawDisplay.sharedPlayback } : {}),
      ...(typeof rawDisplay.companionMode === 'boolean' ? { companionMode: rawDisplay.companionMode } : {}),
      bubbleOnly: rawDisplay.bubbleOnly === true,
      hoverPanelEnabled: rawDisplay.hoverPanelEnabled === true,
      bubbleScale: Math.min(BUBBLE_SCALE_MAX, Math.max(BUBBLE_SCALE_MIN, finiteNum(rawDisplay.bubbleScale, base.display.bubbleScale))),
    }
    const petId = typeof parsed.petId === 'string' && parsed.petId.trim() !== ''
      ? parsed.petId.trim()
      : base.petId
    let playback: PetPersist['playback']
    if (typeof parsed.playback === 'object' && parsed.playback !== null && !Array.isArray(parsed.playback)) {
      playback = Object.fromEntries(Object.entries(parsed.playback).filter(([id, value]) => id.length > 0 && id.length <= 200
        && typeof value === 'object' && value !== null && !Array.isArray(value)).map(([id, value]) => [id, playbackConfig(value)]))
      if ((rawDisplay.sharedPlayback === false || !parsed.sharedMotion) && Object.hasOwn(playback, petId)) Object.assign(display, playback[petId])
    }
    const names = loadPetNames(parsed)
    // Legacy migration: pre-registry installs persisted one flat `name`
    // field. Move it onto the selected pet (the legacy whale-girl unless the
    // file already names another pet) so renames survive the upgrade.
    if (typeof parsed.name === 'string' && parsed.name.trim() !== '' && names[petId] === undefined) {
      names[petId] = parsed.name.trim().slice(0, PET_NAME_MAX_LENGTH)
    }
    const keptSessions = loadKeptSessions(parsed)
    const sessionPets = loadPetIds(parsed.sessionPets)
    const matchedPets = loadPetIds(parsed.matchedPets)
    return {
      petId,
      ...(parsed.modelSelectionConfirmed === true ? { modelSelectionConfirmed: true } : {}),
      ...(sessionPets ? { sessionPets } : {}),
      ...(matchedPets ? { matchedPets } : {}),
      ...(parsed.sharedMotion && typeof parsed.sharedMotion === 'object' ? { sharedMotion: playbackConfig(parsed.sharedMotion) } : {}),
      names,
      skins: loadPetSkins(parsed),
      sessionColors: loadSessionColors(parsed.sessionColors),
      affinity,
      treats,
      display,
      gameplay: loadGameplay(parsed),
      ...(playback === undefined ? {} : { playback }),
      ...(keptSessions.length === 0 ? {} : { keptSessions }),
    }
  } catch {
    return emptyPersist()
  }
}

/** Atomically persist state (write temp + rename). */
export function savePetPersist(data: PetPersist, dir: string = petHomeDir()): void {
  mkdirSync(dir, { recursive: true })
  const target = join(dir, 'pet.json')
  const tmp = `${target}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8')
  renameSync(tmp, target)
}

import { animationFps, animationMode, optionalFps, tickSlope, tickIntercept, MIN_TICK_SLOPE, MAX_TICK_SLOPE, MIN_TICK_INTERCEPT, MAX_TICK_INTERCEPT, footerTokensPerSecond, type AnimationMode } from './animation.ts'
import { signalMotion } from './motion-events.ts'
import { boundAnimation } from './animation-bindings.ts'
/**
 * Pet host service — the `pet.*` RPC domain. A composition facade: it wires
 * the pure event projection (`event-projection`) onto the state machine,
 * delegates the affinity economy to the ledger (`ledger`), and routes
 * persistence through `persist`. The API gateway maps these methods onto
 * `pet.state` / `pet.pets` / `pet.interact` / `pet.setVisible` /
 * `pet.setConfig` / `pet.setName` / `pet.setPet` for browser consumers.
 *
 * Concurrent sessions each keep their own machine: the sprite animation
 * follows the most recent meaningful event (the display session) while the
 * state view carries one bubble per active session.
 * @module dsh-pets-multiworkers/service
 */

import { Context, Service } from '@deepseek-ai/cordis'
import type { DesktopStatus } from './desktop-status.ts'
import type { AssistantStreamFrame } from '@deepseek-ai/dsh-agent'
import type { Session, SessionEvent } from '@deepseek-ai/dsh-session'
import type { AffinityConfig, PetAffinityView, PetInteraction } from './affinity.ts'
import { announcementFresh, parseAnnouncement, type PetAnnouncement } from './announce.ts'
import type { TreatConfig } from './treats.ts'
import {
  emptyProjectionRuntime,
  isActivityPhase,
  projectAssistantStreamFrame,
  projectOfficialEvent,
  type ActivityStatusEventLike,
  type ProjectionRuntime,
} from './event-projection.ts'
import { chooseSessionColor, modelPalette, type SessionColor } from './session-colors.ts'
import { modelPetId } from './model-pets.ts'
import { PetLedger, type LedgerConfig, type LedgerInteractionResult } from './ledger.ts'
import {
  DEFAULT_PET_NAME,
  DISPLAY_INSET_MAX,
  DISPLAY_SIZE_MAX,
  BUBBLE_SCALE_MAX,
  BUBBLE_SCALE_MIN,
  DISPLAY_SIZE_MIN,
  PET_NAME_MAX_LENGTH,
  loadPetPersist,
  petHomeDir,
  playbackConfig,
  savePetPersist,
  type PetDisplayConfig,
  type PlaybackConfig,
} from './persist.ts'
import {
  DEFAULT_DECORATION_ID,
  decorationView,
  loadPetRegistry,
  petEntryView,
  petPackageRoot,
  type PetDefinition,
  type PetEntry,
  type PetManifest,
  type PetRegistry,
  type PetRegistryDiagnostic,
} from './registry.ts'
import { WHISPER_TTL_MS, type VoicePackOverrides, type VoicePoolsProvider } from './chatter.ts'
import { mergeVoicePacks } from './voice-pack.ts'
import type { DecorationView } from './contracts/status-decoration.ts'
import {
  defaultPetStateConfig,
  PetStateMachine,
  type PetStateConfig,
  type PetStateInput,
  type PetStateSnapshot,
  type PetMotion,
} from './state.ts'
import {
  applyGameplayEffects,
  drawLotteryTier,
  initialGameplayState,
  isDeclaredMode,
  rollTouchBranch,
  rollWorkOutcome,
  settleGameplay,
  type PetGameplayManifest,
  type PetGameplayState,
} from './gameplay.ts'

/** The unified gameplay currency: the shared treat (小鱼干) ledger. */
const GAMEPLAY_TREATS_CURRENCY = 'treats'

/** Plugin configuration. */
export interface PetConfig {
  /** Affinity tuning. */
  affinity?: Partial<AffinityConfig>
  /** State machine tuning. */
  state?: Partial<PetStateConfig>
  /** Treat economy tuning. */
  treats?: Partial<TreatConfig>
  /** Persistence directory override (defaults to $DSH_HOME). */
  persistDir?: string
  /** Master switch for the plugin (browser half + host routes). */
  enabled?: boolean
  /** Status-decoration master switch (pet-center M5, #567); defaults to on. */
  decorationEnabled?: boolean
  /** Prebuilt registry (tests); defaults to scanning the package + user dirs. */
  registry?: PetRegistry
  /** Extra manifest entries composed by the embedding application. */
  pets?: readonly PetManifest[]
}

/**
 * The pet's settings-namespace section: the pet selection and display fields
 * the web settings surface edits. `right`/`bottom` are also updated by drag
 * interactions, which keep the settings document in sync through the service.
 * Naming is per pet and lives outside the settings document (the hover-panel
 * rename targets the selected pet).
 */
export interface PetSettingsSection {
  /** Selected pet id (a registry entry; the service clamps stale values). */
  petId?: string
  /** Master switch. */
  visible: boolean
  /** Scale of the rendered pet in px (sprite cell height). */
  size: number
  /** Horizontal inset from the viewport right edge, px. */
  right: number
  /** Vertical inset from the viewport bottom edge, px. */
  bottom: number
  /** Bubble typography multiplier (#1549); see PetDisplayConfig. */
  bubbleScale?: number
  animationFps?: number
  animationRunFpsLimit?: number
  animationActionFps?: number
  /** Upper bound on tick-mode running speed; 0 disables. */
  animationRunFpsCeiling?: number
  /** Lower bound on tick-mode running speed; 0 disables. */
  animationRunFpsFloor?: number
  animationMode?: AnimationMode
  animationTickSlope?: number
  animationTickIntercept?: number
  desktopEnabled?: boolean
  multiPetEnabled?: boolean
  /** Map each conversation's model to its vendor pet. */
  perSessionModels?: boolean
  bubbleOnly?: boolean
  hoverPanelEnabled?: boolean
  /** Master switch for the plugin (browser half + host routes). */
  enabled?: boolean
  /**
   * Status-decoration master switch (pet-center M5, #567). Defaults to on;
   * the settings surface mirrors this field and can turn it off.
   */
  decorationEnabled?: boolean
}

/** Settings namespace of the pet capability. Spelled here rather than imported: the browser half spells the same value. */
export const PET_SETTINGS_NAMESPACE = 'pet'

/**
 * One active TOP-LEVEL session as the pet displays it. Sessions run in
 * parallel, so each gets its own bubble while the sprite itself follows the
 * most recent meaningful event (the display session). Subagent children
 * get their own main pet and bubble when explicitly opened in the main view;
 * background children do not add another desktop pet.
 */
export interface PetSessionView {
  /** Session identity (stringified for the wire; never exposed as a key). */
  sessionId: string
  /** The animation this session's activity maps onto. */
  animation: PetStateSnapshot['animation']
  /** This session's status bubble copy. */
  bubble: string
  /** This session's raw activity phase. */
  phase: PetStateSnapshot['phase']
  /** This session's fresh inner whisper (碎碎念), when one is within its TTL. */
  whisper?: string
}

/** Hard cap on simultaneously displayed session bubbles (most recent first). */
export const MAX_SESSION_BUBBLES = 12

interface WorkTiming {
  animationStartedAt?: number
  toolKind?: PetStateSnapshot['toolKind']
}
type PetSource = 'fixed' | 'session' | 'model' | 'fallback'

/** One live conversation (or the sole main-window idle companion). */
export interface PetCompanionView extends PetMotion, WorkTiming {
  pet?: PetStateView['pet']
  petSource?: PetSource
  name?: string
  skin?: string
  gameplay?: PetGameplayStateView
  playback?: PlaybackConfig
  sessionId: string
  primary: boolean
  /**
   * Whether this companion's conversation can hold a keep ("对话专宠").
   * Absent means yes; `false` marks a subagent conversation, whose pet always
   * follows the ordinary show/hide rules. Served per companion because every
   * desktop window and embedded sprite renders its own conversation.
   */
  keepable?: boolean
  /** Completion revision awaiting an explicit foreground-view acknowledgement. */
  awaitingView?: number
  animation: PetStateSnapshot['animation']
  phase: PetStateSnapshot['phase']
  sessionActive: boolean
  bubble?: string
  whisper?: string
  performance?: PetStateView['performance']
  color: SessionColor
  /**
   * The pet this conversation's model maps to (see model-pets.ts). Absent means
   * "use the globally selected pet", so a companion without a match keeps the
   * previous single-pet behaviour.
   */
  petId?: string
}

/** Snapshot returned by `pet.state`. */
export interface PetStateView extends PetMotion, WorkTiming {
  selectedPetId?: string
  selectedDisplay?: PetDisplayConfig
  petSource?: PetSource
  desktop?: DesktopStatus
  primary?: boolean
  awaitingView?: number
  sessionId?: string
  currentSessionId?: string
  companions?: PetCompanionView[]
  color?: SessionColor
  /**
   * Conversations whose main-agent pet is kept on screen after viewing
   * ("对话专宠"). A kept top-level companion stays in `companions` while
   * idle — its size still follows the focused conversation (primary vs.
   * secondary) — whereas a subagent pet keeps the normal show/hide rules.
   */
  keptSessions?: string[]
  /**
   * Whether the conversation this view speaks for can be kept at all. Absent
   * means yes; `false` marks a subagent conversation, whose pet always keeps
   * the ordinary show/hide rules — the browser half hides the care panel's
   * keep action instead of offering a write the host refuses.
   */
  keepable?: boolean
  animation: PetStateSnapshot['animation']
  bubble?: string
  phase: PetStateSnapshot['phase']
  sessionActive: boolean
  /**
   * Per-session bubbles for every concurrently active TOP-LEVEL session:
   * the GUI's current session first when reported, the rest most recently
   * active first; optional so older hosts without the multi-session view
   * stay consumable. The single 'bubble' above mirrors the display session.
   */
  sessions?: PetSessionView[]
  /** Affinity ledger snapshot. */
  affinity: PetAffinityView
  /** Display configuration. */
  performance?: { tokensPerSecond: number; source: 'sessionStats'; sessionId: string }
  display: PetDisplayConfig
  /** The selected pet's registry identity. */
  pet: {
    /** Registry id. */
    id: string
    /** Manifest display name (unrenamed default). */
    displayName: string
    /** Manifest description. */
    description: string
  }
  /** The selected pet's display name (user rename or manifest default). */
  name: string
  /**
   * The selected frames2d skin id for this pet (absent = the pet's default
   * look). Persisted host-side, so a page reload or client restart restores
   * the user's last choice instead of falling back to the default look.
   */
  skin?: string
  /** Treat (小鱼干) stock snapshot. */
  treats: {
    /** Stocked treats now. */
    stocked: number
    /** Stock cap. */
    max: number
  }
  /**
   * The active status decoration (pet-center M5, #567), when the master
   * switch is on and the default decoration entry exists. Absent means the
   * browser half renders no ornament.
   */
  decoration?: DecorationView
  /**
   * The selected pet's gameplay view (miku-pet generalization), present
   * when the pet declares a gameplay block. Read-only projection: polling
   * settles the view in memory but never writes pet.json.
   */
  gameplay?: PetGameplayStateView
  /**
   * The freshest plugin-authored announcement (dsh-usage linkage), within
   * its TTL; absent when none is fresh. Rendered as a dedicated styled
   * bubble above the session stack.
   */
  announcement?: PetAnnouncement
}

/** Result of `pet.interact`. */
export type PetInteractResult = LedgerInteractionResult

/** The gameplay slice of the state view (dynamic state only; defs ride the pet definition). */
export interface PetGameplayStateView {
  /** Stat values rounded for display. */
  stats: Record<string, number>
  /** Active mode id ('work' | 'sleep' | a declared extra mode) or null. */
  mode: string | null
}

/** Result of the gameplay verbs (touch / setMode / workTick / buy). */
export interface PetGameplayVerbResult {
  ok: boolean
  error?: string
  /** Touch: whether a branch hit, plus its presentation. */
  hit?: boolean
  state?: string
  stateMs?: number
  phrase?: string
  /** Work tick outcome. */
  outcome?: 'success' | 'fail'
  /** Shop purchase: the drawn prize, when the item was a lottery. */
  prize?: { amount: number; currency: string }
  view?: PetGameplayStateView
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    pet: PetService
  }
}
/** Per-session pet activity: projection runtime plus the session's own machine. */
interface SessionActivity {
  runtime: ProjectionRuntime
  machine: PetStateMachine
  revision: number
  /** Keep this companion after work ends until its result has been viewed. */
  retainUntilViewed?: boolean
  /** The session's most recent meaningful input (for display fallback). */
  lastInput?: PetStateInput
  /** Latest inner whisper woken by this session's model output (碎碎念). */
  whisper?: {
    /** Whisper copy. */
    text: string
    /** Epoch ms when it appeared (view-side TTL applies). */
    at: number
  }
}

/**
 * Cordis service exposing the pet RPC domain. Lazy: nothing is scanned or
 * written until an economic event or interaction arrives; event listeners
 * update only in-memory state, and persistence happens on economic changes
 * (turn rewards, feeds, config/name changes) — never on a read.
 */
export class PetService extends Service {
  static inject: string[] = []

  private readonly machine: PetStateMachine
  private readonly stateConfig: PetStateConfig
  private readonly ledger: PetLedger
  private readonly registry: PetRegistry
  private readonly persistDir: string
  private enabled: boolean
  /** Status-decoration master switch (M5, #567); mirrored from settings. */
  private decorationEnabled: boolean
  /** The freshest plugin-authored announcement (dsh-usage linkage). */
  private announcement: PetAnnouncement | undefined
  private disposeActivity: (() => void) | undefined
  /** Session whose most recent meaningful event currently drives the global pet. */
  private displaySession: Session | undefined
  /**
   * Effective voice-pack overrides for the currently selected pet (M4,
   * #677). Cached per pet id; the registry is an immutable snapshot, so the
   * global pack and each entry's pack cannot change behind the cache.
   */
  private voiceCache: { petId: string; overrides: VoicePackOverrides } | undefined
  /**
   * Per-session activity, most recent last (Map insertion order). Settled
   * records are pruned above 128; live conversations are never evicted by
   * the legacy bubble-stack cap. Disposed sessions are removed immediately.
   */
  private readonly sessionById = new Map<string, Session>()
  private readonly sessionActivity = new Map<Session, SessionActivity>()
  private activityRevision = 0
  /**
   * Sessions whose reward source is the official event stream. This metadata
   * outlives transient visual resets so a derived legacy `done` cannot reward
   * the same turn again after the pet is disabled and re-enabled.
   */
  private readonly officialEventSessions = new WeakSet<Session>()
  /**
   * Resolve the settings namespace this plugin's own config is served as, when
   * the caller can read it off the composition. A plugin's settings ARE its own
   * config, so the namespace is the row's id — and an aggregate bundle renames
   * child rows (`pet` becomes `web-ui-pet`), which is why it cannot be assumed
   * to be {@link PET_SETTINGS_NAMESPACE}. `apply` sets this; absent means the
   * plugin runs outside a Loader and the package's own id stands.
   */
  settingsNamespaceProvider: (() => string | undefined) | undefined = undefined

  constructor(ctx: Context, config: PetConfig = {}) {
    super(ctx, 'pet')
    this.persistDir = config.persistDir ?? petHomeDir()
    this.registry = config.registry
      ?? loadPetRegistry({
        packageRoot: petPackageRoot(import.meta.url),
        ...(config.pets === undefined ? {} : { extra: config.pets }),
      })
    if (this.registry.entries.length === 0) {
      throw new Error('[dsh-pet] no valid pet manifests found; nothing to render')
    }
    let persist = loadPetPersist(this.persistDir)
    if (this.registry.byId(persist.petId) === undefined) {
      // The selected pet no longer exists (removed or a fresh install with a
      // copied pet.json): fall back to the registry default.
      persist = { ...persist, petId: this.registry.defaultEntry().id }
    }
    const selected = this.registry.byId(persist.petId) ?? this.registry.defaultEntry()
    const voiceRemarks = mergeVoicePacks(this.registry.globalVoice, selected.voice)?.remarks
    const ledgerConfig: LedgerConfig = {
      affinity: config.affinity,
      treats: config.treats,
      remarks: selected.remarks,
      voiceRemarks,
    }
    this.ledger = new PetLedger(persist, ledgerConfig)
    this.stateConfig = { ...defaultPetStateConfig, ...(config.state ?? {}) }
    this.machine = new PetStateMachine(this.stateConfig)
    this.enabled = config.enabled ?? true
    this.decorationEnabled = config.decorationEnabled ?? true

    this.syncActivity()
  }

  /**
   * The draw-time voice-pool provider handed to every projection runtime.
   * It re-resolves when the selected pet changes, so live engines re-voice
   * on the next draw without being rebuilt (M4, #677).
   */
  private voicePools(): VoicePoolsProvider {
    return () => {
      const entry = this.activeEntry()
      if (this.voiceCache !== undefined && this.voiceCache.petId === entry.id) {
        return this.voiceCache.overrides
      }
      const overrides = mergeVoicePacks(this.registry.globalVoice, entry.voice)?.overrides ?? {}
      this.voiceCache = { petId: entry.id, overrides }
      return overrides
    }
  }

  /** Whether the pet service consumes session activity while enabled. */
  isEnabled(): boolean {
    return this.enabled
  }

  /** RPC: current pet state snapshot. */
  async state(currentSessionId?: string): Promise<PetStateView> {
    return this.view(currentSessionId)
  }

  /** A foreground conversation was viewed; polling alone never acknowledges it. */
  async markSessionViewed(sessionId: string, revision: number): Promise<{ ok: true }> {
    if (typeof sessionId !== 'string' || !sessionId || sessionId.length > 200
      || !Number.isSafeInteger(revision) || revision < 1) throw new Error('invalid-viewed-session')
    for (const [session, activity] of this.sessionActivity) {
      if (String(session.id) === sessionId && this.awaitingView(activity) === revision) {
        activity.retainUntilViewed = false
      }
    }
    return { ok: true }
  }

  private awaitingView(activity?: SessionActivity): number | undefined {
    return activity?.retainUntilViewed && ['idle', 'done', 'failed'].includes(activity.lastInput?.phase ?? '')
      ? activity.revision : undefined
  }

  /**
   * RPC: keep or release one conversation's main-agent pet ("对话专宠").
   * A kept pet stays visible after its result was viewed and the user left the
   * conversation; keeping only suppresses that retirement, so the companion
   * still follows the normal primary/secondary sizing. A subagent session is
   * refused: `view()` never honours the flag for one (see sessionKept), so
   * storing it would report a "kept" pet that can never be kept.
   * @param sessionId - the conversation to keep or release.
   * @param keep - true keeps the pet visible; false releases it.
   * @returns the stored flag plus the whole kept list (the browser mirrors it).
   */
  async setSessionKept(sessionId: string, keep: boolean): Promise<{ ok: true; keep: boolean; sessions: string[] }> {
    if (typeof sessionId !== 'string' || sessionId === '' || sessionId.length > 200) throw new Error('invalid-kept-session')
    const live = [...this.sessionActivity.keys()].find(session => String(session.id) === sessionId)
    if (live?.header?.origin === 'subagent') throw new Error('subagent-session-not-keepable')
    this.ledger.setSessionKept(sessionId, keep)
    this.flush()
    return { ok: true, keep, sessions: this.keptSessions() }
  }

  /** An empty id restores automatic matching while preserving the conversation's keep state. */
  async setSessionPet(sessionId: string, petId: string) {
    if (!sessionId || sessionId.length > 200 || (petId && !this.registry.byId(petId))) throw new Error('invalid-session-pet')
    if (this.ledger.setSessionPet(sessionId, petId)) {
      this.flush()
      signalMotion()
    }
    return { ok: true, sessionId, petId }
  }

  /** The persisted kept conversation ids (read-only view). */
  keptSessions(): string[] {
    return [...(this.ledger.snapshot.keptSessions ?? [])]
  }

  /** Whether one session's own main-agent pet is kept (subagent sessions never are). */
  private sessionKept(session: Session): boolean {
    if (session.header?.origin === 'subagent') return false
    return this.ledger.snapshot.keptSessions?.includes(String(session.id)) === true
  }

  /**
   * RPC: one plugin-authored announcement bubble (dsh-usage linkage). The
   * payload is validated into a bounded PetAnnouncement; a malformed one is
   * dropped silently — a sibling plugin's bug must never surface as pet
   * breakage. The announcement is in-memory only.
   */
  announce(input: unknown): { ok: boolean } {
    const parsed = parseAnnouncement(input, Date.now())
    if (parsed === undefined) return { ok: false }
    this.announcement = parsed
    return { ok: true }
  }

  /** Current persisted display config (read-only view). */
  display(): PetDisplayConfig {
    return { ...this.ledger.snapshot.display }
  }

  /** RPC: the registry entries the browser half renders and selects from. */
  async pets(id?: string, summary = false): Promise<PetDefinition[]> {
    const entries = id === undefined ? this.registry.entries : this.registry.entries.filter(entry => entry.id === id)
    return entries.map(entry => {
      const pet = petEntryView(entry, this.registry.globalVoice)
      if (!summary || pet.renderer !== 'frames2d') return pet
      const { frames2d, gameplay, ...small } = pet
      return small
    })
  }

  /** The loaded registry (the asset routes serve its entries). */
  registrySnapshot(): PetRegistry {
    return this.registry
  }

  /** RPC: structured registry diagnostics (pet-center M2, issue #623). */
  async diagnostics(): Promise<{ diagnostics: PetRegistryDiagnostic[] }> {
    return { diagnostics: this.registry.diagnostics }
  }

  /**
   * The active status decoration view (M5, #567): the default 'whale' entry
   * (user directories override built-ins by id), gated by the master switch.
   */
  private activeDecoration(): DecorationView | undefined {
    if (!this.decorationEnabled) return undefined
    const entry = this.registry.decorationById?.(DEFAULT_DECORATION_ID)
    return entry === undefined ? undefined : decorationView(entry)
  }

  /** The selected pet's registry entry. */
  activeEntry(): NonNullable<PetRegistry['entries'][number]> {
    return this.registry.byId(this.selectedPetId()) ?? this.registry.defaultEntry()
  }

  /** Currently selected pet id (persisted). */
  selectedPetId(): string {
    return this.ledger.snapshot.petId
  }

  /** The display name of one pet (user rename or manifest displayName). */
  petName(petId: string = this.selectedPetId()): string {
    const stored = this.ledger.snapshot.names[petId]
    if (stored !== undefined && stored.trim() !== '') return stored
    return this.registry.byId(petId)?.displayName ?? DEFAULT_PET_NAME
  }

  /** RPC: switch the selected pet (persisted, settings document mirrored). */
  async setPetId(petId: string, fallback = false): Promise<{ ok: true; petId: string } | { ok: false; error: string }> {
    const entry = this.registry.byId(petId)
    if (entry === undefined) return { ok: false, error: 'unknown-pet' }
    this.ledger.setPetId(entry.id)
    if (!fallback) this.ledger.setDisplay({ ...this.display(), perSessionModels: false }, true)
    const voiceRemarks = mergeVoicePacks(this.registry.globalVoice, entry.voice)?.remarks
    this.ledger.setRemarks(entry.remarks, voiceRemarks)
    this.flush()
    this.syncSettingsFromPet({
      petId: entry.id, perSessionModels: this.display().perSessionModels,
      ...(this.display().sharedPlayback === false ? playbackConfig(this.display()) : {}),
    })
    signalMotion()
    return { ok: true, petId: entry.id }
  }

  /** Start or stop the session-activity listeners that drive the pet. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    this.syncActivity()
    if (!enabled) this.resetActivity()
  }

  private syncActivity(): void {
    if (this.disposeActivity !== undefined) {
      this.disposeActivity()
      this.disposeActivity = undefined
    }
    if (!this.enabled) return
    this.disposeActivity = (() => {
      const disposers = [
        this.ctx.on('session/event', (session: Session, event: SessionEvent) => {
          const runtime = this.activityOf(session).runtime
          // `activity/status` is an optional compatibility input. It is not
          // declared as a durable event type by this package because current
          // Harness installations publish the official session vocabulary.
          if ((event.type as string) === 'activity/status') {
            if (runtime.stream?.input !== undefined) return
            const payload = ((event as unknown as { data?: unknown }).data ?? {}) as ActivityStatusEventLike
            if (typeof payload.phase !== 'string' || !isActivityPhase(payload.phase)) return
            this.applyActivity(session, {
              phase: payload.phase,
              ...(typeof payload.line === 'string' ? { line: payload.line } : {}),
              ...(typeof payload.phrase === 'string' ? { phrase: payload.phrase } : {}),
            })
            // On a legacy-only stream the compatibility event owns turn
            // rewards. Once any official activity is observed, turn/end owns
            // them and a derived legacy `done` cannot double-count.
            if (payload.phase === 'done' && !runtime.officialEventsSeen) {
              this.rewardLegacyTurn()
            }
            return
          }

          if (event.type === 'request/context') {
            this.assignSessionPet(session)
            this.assignSessionColor(session)
          }
          const transition = projectOfficialEvent(event, runtime)
          if (transition === undefined) return
          runtime.officialEventsSeen = true
          this.officialEventSessions.add(session)
          this.applyActivity(session, transition.input, transition.whisper)
          if (transition.completedTurn !== undefined) {
            this.rewardTurn(String(session.id), transition.completedTurn)
          }
        }),
        this.ctx.on('agent/assistant-stream', ({ agent, frame }: { agent: { session: Session }; frame: AssistantStreamFrame }) => {
          const session = agent.session
          const runtime = this.activityOf(session).runtime
          const transition = projectAssistantStreamFrame(frame, runtime)
          if (transition === undefined) return
          runtime.officialEventsSeen = true
          this.officialEventSessions.add(session)
          this.applyActivity(session, transition.input, transition.whisper)
        }),
        this.ctx.on('session/disposed', (session: Session) => {
          const id = String(session.id)
          if (this.sessionById.get(id) === session) this.sessionById.delete(id)
          this.ledger.forgetSession(id)
          const pinned = this.ledger.setSessionPet(id, '')
          if (this.ledger.setSessionPet(id, '', 'matchedPets') || pinned) this.flush()
          // A removed conversation has no pet to keep; dropping the flag keeps a
          // deleted session from leaving a synthesized ghost pet behind.
          if (this.ledger.snapshot.keptSessions?.includes(String(session.id))) {
            this.ledger.setSessionKept(String(session.id), false)
            this.flush()
          }
          this.officialEventSessions.delete(session)
          this.sessionActivity.delete(session)
          if (session !== this.displaySession) return
          // The display session is gone: fall back to the most recent
          // remaining session's last input, or settle to idle when none.
          this.displaySession = undefined
          const remaining = [...this.sessionActivity.entries()].at(-1)
          if (remaining !== undefined) {
            const [nextSession, activity] = remaining
            this.displaySession = nextSession
            if (activity.lastInput !== undefined) this.machine.onActivityStatus(activity.lastInput)
            this.machine.onSessionActive()
          } else {
            this.machine.onSessionDisposed()
          }
        }),
      ]
      return () => { for (const dispose of disposers) dispose() }
    })()
  }

  /** Drop transient activity because terminal events missed while disabled cannot be replayed safely. */
  private resetActivity(): void {
    this.displaySession = undefined
    this.sessionActivity.clear()
    this.sessionById.clear()
    this.machine.onSessionDisposed()
  }

  /** Return the per-session activity record, creating it on first sight. */
  private activityOf(session: Session): SessionActivity {
    let activity = this.sessionActivity.get(session)
    if (activity === undefined) {
      const runtime = emptyProjectionRuntime(this.voicePools())
      runtime.officialEventsSeen = this.officialEventSessions.has(session)
      activity = {
        runtime,
        machine: new PetStateMachine(this.stateConfig),
        revision: 0,
      }
      this.sessionActivity.set(session, activity)
      this.sessionById.set(String(session.id), session)
    }
    return activity
  }

  /**
   * Commit one activity: the session's own machine renders its bubble, and
   * the session becomes the host-global display session (most recent
   * meaningful event wins the sprite animation).
   */
  private applyActivity(session: Session, input: PetStateInput, whisper?: string): void {
    const activity = this.activityOf(session)
    this.assignSessionColor(session)
    activity.revision = ++this.activityRevision
    if (!['idle', 'done', 'failed'].includes(input.phase)) activity.retainUntilViewed = true
    const previous = activity.lastInput
    const changed = previous?.phase !== input.phase || previous.generation !== input.generation
      || previous.toolKind !== input.toolKind || previous.toolCategory !== input.toolCategory
      || previous.waveKey !== input.waveKey || previous.workCue !== input.workCue
    if (!previous) this.assignSessionPet(session)
    activity.lastInput = input
    if (whisper !== undefined) activity.whisper = { text: whisper, at: Date.now() }
    activity.machine.onActivityStatus(input)
    activity.machine.onSessionActive()
    // Move to the tail so map order reads most-recent-last, then trim the
    // oldest session states beyond the bubble cap. The display session is
    // reassigned below, so trimming its stale predecessor is safe.
    this.sessionActivity.delete(session)
    this.sessionActivity.set(session, activity)
    // Never evict a live conversation just because another one starts.
    if (this.sessionActivity.size > 128) {
      for (const [candidate, record] of this.sessionActivity) {
        if (candidate !== session && !record.retainUntilViewed && record.machine.render().animation === 'idle') { this.sessionActivity.delete(candidate); this.sessionById.delete(String(candidate.id)) }
        if (this.sessionActivity.size <= 128) break
      }
    }
    this.displaySession = session
    this.machine.onActivityStatus(input)
    this.machine.onSessionActive()
    if (changed) signalMotion()
  }

  /** RPC: pet or feed the pet. */
  async interact(kind: PetInteraction): Promise<PetInteractResult> {
    const nowMs = Date.now()
    const result = this.ledger.interact(kind, nowMs)
    if (this.ledger.takeDirty()) this.flush()
    return result
  }

  /* ---------------------------------------------------------------- *
   * Gameplay verbs (miku-pet generalization). The manifest block lives
   * on the registry entry; dynamic state persists per pet id. Verbs
   * settle and persist; the state view projects without writing.
   * ---------------------------------------------------------------- */

  /** The active pet's gameplay block, if it declares one. */
  private gameplayDef(targetId = this.selectedPetId()): PetGameplayManifest | undefined {
    return this.registry.byId(targetId)?.gameplay
  }

  /** The persisted (or fresh) gameplay state of the selected pet. */
  private gameplayState(def: PetGameplayManifest, now: number, petId = this.selectedPetId()): { petId: string; state: PetGameplayState } {
    const stored = this.ledger.snapshot.gameplay[petId]
    return {
      petId,
      state: stored === undefined
        ? initialGameplayState(def, now)
        // Spread first so the settle remainders (restoreCarryMs / incomeCarryMs)
        // survive a verb. Enumerating the fields dropped them, so every verb
        // floored the elapsed time and threw the remainder away -- which starves
        // any interval longer than the gap between verbs (30 s sleep restore,
        // 30 min passive income).
        : { ...stored, stats: { ...stored.stats }, currencies: { ...stored.currencies } },
    }
  }

  /** Display view of one gameplay state (rounded stats; treats ride the shared treat ledger). */
  private gameplayViewOf(state: PetGameplayState, def: PetGameplayManifest): PetGameplayStateView {
    const stats: Record<string, number> = {}
    for (const [name, value] of Object.entries(state.stats)) stats[name] = Math.round(value)
    // A persisted mode the manifest no longer declares (a pet.json edit after
    // the pet was parked in it) reads as "no mode". Otherwise the client would
    // latch a mode it cannot resolve: the mode chip prints a raw i18n key, and
    // the client's roam roll — suppressed while any mode is active — would
    // never fire again.
    const mode = state.mode !== null && def !== undefined && !isDeclaredMode(def, state.mode) ? null : state.mode
    return { stats, mode }
  }

  /**
   * Move gameplay 'treats' currency (the unified post-wallet currency) from
   * the engine's settle work area into the shared treat ledger, capped by
   * the stock cap. The engine keeps its generic currency record for settle
   * math; this drain is the only bridge to the wallet-free economy.
   */
  private drainGameplayTreats(state: PetGameplayState): void {
    const pending = Math.floor(state.currencies[GAMEPLAY_TREATS_CURRENCY] ?? 0)
    delete state.currencies[GAMEPLAY_TREATS_CURRENCY]
    if (pending > 0) this.ledger.grantTreats(pending)
  }

  /** Persist the mutated gameplay state of one verb call. */
  private commitGameplay(petId: string, state: PetGameplayState): void {
    this.ledger.setGameplay(petId, state)
    if (this.ledger.takeDirty()) this.flush()
  }

  /**
   * RPC: a touch on the pet. 'zone' names a touch zone (roll a branch);
   * omitted means a plain click while a touch animation holds (clickBoost).
   */
  async gameplayTouch(zone?: string, targetId = this.selectedPetId()): Promise<PetGameplayVerbResult> {
    const def = this.gameplayDef(targetId)
    if (def === undefined) return { ok: false, error: 'no-gameplay' }
    const now = Date.now()
    const { petId, state } = this.gameplayState(def, now, targetId)
    settleGameplay(state, def, now, { sessionActive: this.machine.render().sessionActive })
    if (zone === undefined) {
      const boost = def.touch?.clickBoost
      if (boost === undefined) return { ok: false, error: 'no-touch' }
      const amount = boost.min + Math.floor(Math.random() * (boost.max - boost.min + 1))
      if (amount > 0) applyGameplayEffects(state, def, [{ stat: boost.stat, amount }])
      this.drainGameplayTreats(state)
      this.commitGameplay(petId, state)
      return { ok: true, hit: false, view: this.gameplayViewOf(state, def) }
    }
    const target = def.touch?.zones.find(entry => entry.name === zone)
    if (target === undefined) return { ok: false, error: 'unknown-zone' }
    const branch = rollTouchBranch(target, Math.random)
    if (branch === undefined) {
      this.drainGameplayTreats(state)
      this.commitGameplay(petId, state)
      return { ok: true, hit: false, view: this.gameplayViewOf(state, def) }
    }
    if (branch.effects !== undefined) applyGameplayEffects(state, def, branch.effects)
    const phrase = branch.phrases !== undefined && branch.phrases.length > 0
      ? branch.phrases[Math.floor(Math.random() * branch.phrases.length)]
      : undefined
    this.drainGameplayTreats(state)
    this.commitGameplay(petId, state)
    return {
      ok: true,
      hit: true,
      ...(branch.state === undefined ? {} : { state: branch.state }),
      ...(branch.stateMs === undefined ? {} : { stateMs: branch.stateMs }),
      ...(phrase === undefined ? {} : { phrase }),
      view: this.gameplayViewOf(state, def),
    }
  }

  /**
   * RPC: enter or leave a gameplay mode (null clears it). Every mode the
   * manifest declares is accepted: 'work', 'sleep', or one of the extra
   * 'modes' entries (a bath, a play session…).
   */
  async gameplaySetMode(mode: string | null, targetId = this.selectedPetId()): Promise<PetGameplayVerbResult> {
    const def = this.gameplayDef(targetId)
    if (def === undefined) return { ok: false, error: 'no-gameplay' }
    if (mode === 'work' && def.work === undefined) return { ok: false, error: 'no-work' }
    if (mode === 'sleep' && def.sleep === undefined) return { ok: false, error: 'no-sleep' }
    if (mode !== null && !isDeclaredMode(def, mode)) return { ok: false, error: 'unknown-mode' }
    const now = Date.now()
    const { petId, state } = this.gameplayState(def, now, targetId)
    settleGameplay(state, def, now, { sessionActive: this.machine.render().sessionActive })
    // Switching modes restarts the restore cadence: a leftover carry from the
    // previous mode must not advance the new mode's first tick.
    if (state.mode !== mode) state.restoreCarryMs = 0
    state.mode = mode
    this.drainGameplayTreats(state)
    this.commitGameplay(petId, state)
    return { ok: true, view: this.gameplayViewOf(state, def) }
  }

  /** RPC: one work-round adjudication (only while the work mode holds). */
  async gameplayWorkTick(targetId = this.selectedPetId()): Promise<PetGameplayVerbResult> {
    const def = this.gameplayDef(targetId)
    if (def?.work === undefined) return { ok: false, error: 'no-work' }
    const now = Date.now()
    const { petId, state } = this.gameplayState(def, now, targetId)
    if (state.mode !== 'work') return { ok: false, error: 'not-working' }
    settleGameplay(state, def, now, { sessionActive: this.machine.render().sessionActive })
    const outcome = rollWorkOutcome(def.work, Math.random)
    const effects = outcome === 'success' ? def.work.success?.effects : def.work.fail?.effects
    if (effects !== undefined) applyGameplayEffects(state, def, effects)
    this.drainGameplayTreats(state)
    this.commitGameplay(petId, state)
    return { ok: true, outcome, view: this.gameplayViewOf(state, def) }
  }

  /** RPC: buy one shop item (effects, currency swap, or a lottery draw). */
  async gameplayBuy(itemId: string, targetId = this.selectedPetId()): Promise<PetGameplayVerbResult> {
    const def = this.gameplayDef(targetId)
    if (def === undefined) return { ok: false, error: 'no-gameplay' }
    const item = def.shop?.items.find(entry => entry.id === itemId)
    if (item === undefined) return { ok: false, error: 'unknown-item' }
    const now = Date.now()
    const { petId, state } = this.gameplayState(def, now, targetId)
    settleGameplay(state, def, now, { sessionActive: this.machine.render().sessionActive })
    // The unified currency is the shared treat ledger (wallet removed): shop
    // prices and prizes ride the same balance the panel shows and feeding
    // consumes, capped by the stock cap.
    const treats = item.currency === GAMEPLAY_TREATS_CURRENCY
    const balance = treats ? this.ledger.snapshot.treats.treats : (state.currencies[item.currency] ?? 0)
    if (balance < item.price) {
      return { ok: false, error: 'insufficient-funds', view: this.gameplayViewOf(state, def) }
    }
    if (treats) this.ledger.spendTreats(item.price)
    else state.currencies[item.currency] = balance - item.price
    if (item.effects !== undefined) applyGameplayEffects(state, def, item.effects)
    let prize: PetGameplayVerbResult['prize']
    if (item.lottery !== undefined) {
      if (item.lottery.effects !== undefined) applyGameplayEffects(state, def, item.lottery.effects)
      const tier = drawLotteryTier(item.lottery, Math.random)
      const prizeCurrency = tier.currency ?? item.lottery.currency ?? item.currency
      if (prizeCurrency === GAMEPLAY_TREATS_CURRENCY) this.ledger.grantTreats(tier.prize)
      else state.currencies[prizeCurrency] = (state.currencies[prizeCurrency] ?? 0) + tier.prize
      prize = { amount: tier.prize, currency: prizeCurrency }
    }
    this.drainGameplayTreats(state)
    this.commitGameplay(petId, state)
    return { ok: true, ...(prize === undefined ? {} : { prize }), view: this.gameplayViewOf(state, def) }
  }

  /** RPC: show or hide the pet. */
  async setVisible(visible: boolean): Promise<{ ok: true; display: PetDisplayConfig }> {
    this.ledger.setDisplay({ ...this.ledger.snapshot.display, visible })
    this.flush()
    this.syncSettingsFromPet({ visible })
    return { ok: true, display: this.ledger.snapshot.display }
  }

  /**
   * The persisted skin for one entry, when the manifest still declares it: a
   * stale id (skin removed from the manifest, pet swapped) reads as "default"
   * rather than pinning a track the browser half cannot resolve.
   */
  private persistedSkin(entry: NonNullable<PetRegistry['entries'][number]>): string | undefined {
    const stored = this.ledger.petSkin(entry.id)
    if (stored === undefined) return undefined
    return entry.frames2d?.skins?.some(skin => skin.id === stored) === true ? stored : undefined
  }

  /**
   * RPC: select the current pet's frames2d skin (`undefined` restores the
   * pet's default look). The choice is stored per pet, so every later state
   * view (reload, client restart, pet re-selection) serves it back.
   */
  async setSkin(skin: string | undefined): Promise<{ ok: true; skin?: string } | { ok: false; error: string }> {
    const entry = this.activeEntry()
    const declared = entry.frames2d?.skins ?? []
    if (skin === undefined) {
      this.ledger.setPetSkin(entry.id, undefined)
      this.flush()
      return { ok: true }
    }
    if (!declared.some(candidate => candidate.id === skin)) return { ok: false, error: 'unknown-skin' }
    this.ledger.setPetSkin(entry.id, skin)
    this.flush()
    return { ok: true, skin }
  }

  /** RPC: update display config (size / position / bubble scale). Pixel values are clamped to whole pixels. */
  async setConfig(patch: Partial<PetDisplayConfig>, expectedPetId?: unknown): Promise<{ ok: true; display: PetDisplayConfig }> {
    if (expectedPetId !== undefined && expectedPetId !== this.selectedPetId()) throw new Error('pet-changed-reopen-settings')
    for (const [key, value] of Object.entries(patch)) {
      if (['size', 'right', 'bottom', 'bubbleScale', 'animationFps', 'animationRunFpsLimit', 'animationActionFps', 'animationRunFpsCeiling', 'animationRunFpsFloor', 'animationTickSlope', 'animationTickIntercept'].includes(key) && (typeof value !== 'number' || !Number.isFinite(value))) throw new Error('invalid-' + key)
      if (['animationRunFpsLimit', 'animationActionFps', 'animationRunFpsCeiling', 'animationRunFpsFloor'].includes(key) && value !== 0 && (value as number) < 1) throw new Error('invalid-' + key)
      if (key === 'animationTickSlope' && ((value as number) < MIN_TICK_SLOPE || (value as number) > MAX_TICK_SLOPE)) throw new Error('invalid-animationTickSlope')
      if (key === 'animationTickIntercept' && ((value as number) < MIN_TICK_INTERCEPT || (value as number) > MAX_TICK_INTERCEPT)) throw new Error('invalid-animationTickIntercept')
      if (['visible', 'desktopEnabled', 'multiPetEnabled', 'perSessionModels', 'sharedPlayback', 'companionMode', 'bubbleOnly', 'hoverPanelEnabled'].includes(key) && typeof value !== 'boolean') throw new Error('invalid-' + key)
      if (key === 'animationMode' && !['fixed', 'native', 'tick'].includes(value as string)) throw new Error('invalid-animationMode')
    }
    const previous = this.ledger.snapshot.display
    const next = { ...previous, ...patch }
    next.animationRunFpsLimit = optionalFps(next.animationRunFpsLimit)
    next.animationActionFps = optionalFps(next.animationActionFps)
    next.animationRunFpsCeiling = optionalFps(next.animationRunFpsCeiling)
    next.animationRunFpsFloor = optionalFps(next.animationRunFpsFloor)
    // A floor above the ceiling would pin every speed to the ceiling; when both
    // are set, the ceiling wins and the floor is pulled down to it.
    if (next.animationRunFpsCeiling > 0 && next.animationRunFpsFloor > next.animationRunFpsCeiling) {
      next.animationRunFpsFloor = next.animationRunFpsCeiling
    }
    next.animationFps = animationFps(next.animationFps)
    next.animationMode = animationMode(next.animationMode)
    next.animationTickSlope = tickSlope(next.animationTickSlope)
    next.animationTickIntercept = tickIntercept(next.animationTickIntercept)
    next.size = Math.round(Math.min(DISPLAY_SIZE_MAX, Math.max(DISPLAY_SIZE_MIN, next.size)))
    next.right = Math.round(Math.min(DISPLAY_INSET_MAX, Math.max(0, next.right)))
    next.bottom = Math.round(Math.min(DISPLAY_INSET_MAX, Math.max(0, next.bottom)))
    next.bubbleScale = Math.min(BUBBLE_SCALE_MAX, Math.max(BUBBLE_SCALE_MIN, next.bubbleScale))
    this.ledger.setDisplay(next, patch.perSessionModels !== undefined)
    this.flush()
    // Only mirror changed Host fields. A late position or FPS write must not
    // re-select the character that happened to be active during that edit.
    const fields = Object.entries(this.ledger.snapshot.display).filter(([key, value]) =>
      key !== 'sharedPlayback' && key !== 'companionMode'
      && (Object.hasOwn(patch, key) || previous[key as keyof PetDisplayConfig] !== value))
    if (fields.length) this.syncSettingsFromPet(Object.fromEntries(fields))
    signalMotion()
    return { ok: true, display: this.ledger.snapshot.display }
  }

  /** RPC: rename the selected pet (trimmed, 1–20 chars, per-pet storage). */
  async setName(name: string): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
    const trimmed = name.trim()
    if (trimmed === '') return { ok: false, error: 'name-empty' }
    if (trimmed.length > PET_NAME_MAX_LENGTH) return { ok: false, error: 'name-too-long' }
    this.ledger.setPetName(this.selectedPetId(), trimmed)
    this.flush()
    return { ok: true, name: trimmed }
  }

  /**
   * Apply a committed settings section to the persisted selection and display
   * config. Called by the settings surface on every change; values are
   * clamped exactly like the setConfig RPC so both write paths converge.
   * @param section - the resolved settings section.
   */
  applySettingsSection(section: PetSettingsSection): void {
    this.decorationEnabled = section.decorationEnabled ?? true
    const selected = typeof section.petId === 'string' ? this.registry.byId(section.petId) : undefined
    const selectionChanged = selected !== undefined && selected.id !== this.selectedPetId()
    if (selected !== undefined) {
      this.ledger.setPetId(selected.id)
      this.ledger.setRemarks(selected.remarks)
    } else if (section.petId !== undefined) {
      // The stored selection names a pet the registry no longer has: keep the
      // current selection and repair the settings document.
      this.syncSettingsFromPet({ petId: this.selectedPetId() })
    }
    const next = { ...this.ledger.snapshot.display }
    // A pet picker commit still carries the previous pet's form values.
    if (!selectionChanged) {
      next.animationRunFpsLimit = optionalFps(section.animationRunFpsLimit ?? next.animationRunFpsLimit)
      next.animationActionFps = optionalFps(section.animationActionFps ?? next.animationActionFps)
      next.animationRunFpsCeiling = optionalFps(section.animationRunFpsCeiling ?? next.animationRunFpsCeiling)
      next.animationRunFpsFloor = optionalFps(section.animationRunFpsFloor ?? next.animationRunFpsFloor)
      if (next.animationRunFpsCeiling > 0 && next.animationRunFpsFloor > next.animationRunFpsCeiling) {
        next.animationRunFpsFloor = next.animationRunFpsCeiling
      }
      next.animationFps = animationFps(section.animationFps ?? next.animationFps)
      next.animationMode = animationMode(section.animationMode ?? next.animationMode)
      next.animationTickSlope = tickSlope(section.animationTickSlope ?? next.animationTickSlope)
      next.animationTickIntercept = tickIntercept(section.animationTickIntercept ?? next.animationTickIntercept)
    }
    next.desktopEnabled = section.desktopEnabled ?? next.desktopEnabled ?? true
    next.multiPetEnabled = section.multiPetEnabled ?? next.multiPetEnabled ?? false
    // 1.7 mirrored its default true into both stores. Only a deliberate choice
    // in the new picker enables automatic assignment, even on the very first poll.
    next.perSessionModels = this.ledger.snapshot.modelSelectionConfirmed === true && next.perSessionModels === true
    next.bubbleOnly = section.bubbleOnly ?? next.bubbleOnly ?? false
    next.hoverPanelEnabled = section.hoverPanelEnabled ?? next.hoverPanelEnabled ?? false
    // Preserve the pet's own hide/show choice when the plugin master switch
    // is disabled. The effective visibility is computed only in the view.
    next.visible = section.visible
    next.size = Math.round(Math.min(DISPLAY_SIZE_MAX, Math.max(DISPLAY_SIZE_MIN, section.size)))
    next.right = Math.round(Math.min(DISPLAY_INSET_MAX, Math.max(0, section.right)))
    next.bottom = Math.round(Math.min(DISPLAY_INSET_MAX, Math.max(0, section.bottom)))
    next.bubbleScale = Math.min(BUBBLE_SCALE_MAX, Math.max(BUBBLE_SCALE_MIN, section.bubbleScale ?? next.bubbleScale))
    this.ledger.setDisplay(next)
    this.flush()
    if (selectionChanged && next.sharedPlayback === false) this.syncSettingsFromPet(playbackConfig(next))
    signalMotion()
  }

  /** Mirror the persisted display config into the settings document (best-effort). */
  private syncSettingsFromPet(patch: Partial<PetDisplayConfig> & { petId?: string }): void {
    const settings = this.ctx.get('settings', false) as { update(ns: string, patch: object): Promise<void> } | undefined
    if (settings === undefined) return
    const ns = this.settingsNamespaceProvider?.() ?? PET_SETTINGS_NAMESPACE
    void settings.update(ns, patch).catch(() => {
      // A settings write failure must not break the pet's own persistence.
    })
  }

  /** Award the turn reward once per completed turn (idempotent per session + turn). */
  private rewardTurn(sessionId: string, turn: number): void {
    if (this.ledger.rewardTurn(sessionId, turn, Date.now())) this.flush()
  }

  /** Preserve turn rewards for installations that only emit legacy activity. */
  private rewardLegacyTurn(): void {
    if (this.ledger.rewardLegacyTurn(Date.now())) this.flush()
  }

  /** Resolve the role once, before constructing either surface's view. */
  private role(sessionId: string): { entry: PetEntry; source: PetSource } {
    const { sessionPets, matchedPets, display } = this.ledger.snapshot
    if (!display.perSessionModels) return { entry: this.activeEntry(), source: 'fixed' }
    const lookup = (map?: Record<string, string>) => map && Object.hasOwn(map, sessionId)
      ? this.registry.byId(map[sessionId]!) : undefined
    const pin = lookup(sessionPets)
    if (pin) return { entry: pin, source: 'session' }
    const model = lookup(matchedPets)
    return model ? { entry: model, source: 'model' } : { entry: this.activeEntry(), source: 'fallback' }
  }

  /** Always send the resolved identity, timing, animation and optional gameplay together. */
  private companion(id: string, primary: boolean, state: PetStateSnapshot, activity?: SessionActivity) {
    const { entry, source } = this.role(id)
    const { playback, display, sharedMotion } = this.ledger.snapshot
    const personal = display.sharedPlayback === false
      ? (playback && Object.hasOwn(playback, entry.id) ? playback[entry.id] : sharedMotion) : undefined
    const whisper = (entry.id !== 'whale-girl-refined' || (state.phase !== 'failed' && state.phase !== 'waiting' && state.toolCategory !== 'ask'))
      && activity?.whisper && Date.now() - activity.whisper.at < WHISPER_TTL_MS ? activity.whisper.text : undefined
    const def = entry.gameplay
    let gameplay: PetGameplayStateView | undefined
    if (def) {
      const now = Date.now()
      const copy = this.gameplayState(def, now, entry.id).state
      settleGameplay(copy, def, now, { sessionActive: state.sessionActive })
      gameplay = this.gameplayViewOf(copy, def)
    }
    return {
      sessionId: id, primary,
      pet: { id: entry.id, displayName: entry.displayName, description: entry.description },
      name: this.petName(entry.id), skin: this.persistedSkin(entry), gameplay,
      petSource: source, playback: personal,
      ...(source === 'model' || source === 'session' ? { petId: entry.id } : {}),
      ...(this.sessionById.get(id)?.header?.origin === 'subagent' ? { keepable: false } : {}),
      phase: state.phase, generation: state.generation, waveKey: state.waveKey, toolCategory: state.toolCategory,
      workCue: state.workCue, animationStartedAt: state.animationStartedAt, toolKind: state.toolKind,
      animation: boundAnimation(entry.id, state, entry.frames2d?.tracks),
      sessionActive: state.sessionActive, awaitingView: this.awaitingView(activity),
      bubble: state.bubble, whisper, performance: this.footerPerformance(id),
      color: this.sessionColor(id),
    }
  }

  private view(currentSessionId?: string): PetStateView {
    const selected = currentSessionId === undefined ? this.displaySession : this.sessionById.get(currentSessionId)
    const selectedId = currentSessionId ?? (selected ? String(selected.id) : '')
    const activity = selected && this.sessionActivity.get(selected)
    const snapshot = currentSessionId === undefined ? this.machine.render()
      : activity?.machine.render() ?? new PetStateMachine(this.stateConfig).render()
    const current = this.companion(selectedId, true, snapshot, activity)
    const companions: PetCompanionView[] = []
    if (this.ledger.snapshot.display.multiPetEnabled) {
      for (const [session, record] of this.sessionActivity) {
        const id = String(session.id)
        if (session.header?.origin === 'subagent' && id !== selectedId) continue
        const state = id === selectedId ? snapshot : record.machine.render()
        if (state.animation === 'idle' && !record.retainUntilViewed && !this.sessionKept(session)) continue
        companions.push(id === selectedId ? current : this.companion(id, false, state, record))
      }
      // A kept conversation can be cold after a restart. Its last confirmed
      // assignment survives independently of the current conversation's pet.
      const present = new Set(companions.map(c => c.sessionId))
      for (const id of this.keptSessions()) {
        if (present.has(id) || this.sessionById.get(id)?.header?.origin === 'subagent') continue
        present.add(id)
        companions.push(id === selectedId ? current : this.companion(id, false, {
          animation: 'idle', phase: 'idle', sessionActive: false, animationStartedAt: 0,
        }))
      }
      if (!companions.some(c => c.primary)) companions.unshift(current)
    }
    // One bubble per concurrently active TOP-LEVEL session. The GUI's current
    // session leads the stack when reported (the browser half passes its
    // session list's 'current'); everything else keeps the most recent
    // meaningful event order. Only an explicitly selected subagent renders
    // its own bubble; background children stay out of the desktop list.
    // Sessions whose own machine has settled (no bubble
    // copy) drop out, so a finished turn does not leave a stale bubble behind.
    const sessions: PetSessionView[] = []
    // Focused requests need one bubble. Avoid copying and reversing the
    // entire session history at the cadence of token and tool events.
    const candidates = currentSessionId === undefined ? [...this.sessionActivity.entries()].reverse()
      : selected && activity ? [[selected, activity] as const] : []
    for (const [session, activity] of candidates) {
      if (sessions.length >= MAX_SESSION_BUBBLES) break
      if (session.header?.origin === 'subagent' && String(session.id) !== currentSessionId) continue
      const perSession = activity.machine.render()
      if (perSession.bubble === undefined) continue
      // Each session's whisper rides its own bubble while fresh; an expired
      // whisper simply stops appearing (the client's 2 s poll drops it).
      const { entry } = this.role(String(session.id))
      const whisper = activity.whisper
      const freshWhisper = (entry.id !== 'whale-girl-refined' || (perSession.phase !== 'failed' && perSession.phase !== 'waiting' && perSession.toolCategory !== 'ask'))
        && whisper !== undefined && Date.now() - whisper.at < WHISPER_TTL_MS
        ? whisper.text
        : undefined
      sessions.push({
        sessionId: String(session.id),
        animation: boundAnimation(entry.id, perSession, entry.frames2d?.tracks),
        bubble: perSession.bubble,
        phase: perSession.phase,
        ...(freshWhisper === undefined ? {} : { whisper: freshWhisper }),
      })
    }
    const decoration = this.activeDecoration()
    // Read-only: the ledger settles on economic events only, never on a read,
    // so polling the state cannot trigger pet.json writes.
    // An expired announcement simply stops appearing (the client's 2 s poll
    // drops it); no timer owns its removal.
    const announcement = this.announcement !== undefined && announcementFresh(this.announcement, Date.now())
      ? this.announcement
      : undefined
    return {
      primary: true, selectedPetId: this.selectedPetId(), petSource: current.petSource,
      animation: current.animation, animationStartedAt: current.animationStartedAt,
      generation: snapshot.generation, waveKey: snapshot.waveKey, toolCategory: snapshot.toolCategory,
      workCue: snapshot.workCue, toolKind: snapshot.toolKind,
      ...(snapshot.bubble === undefined ? {} : { bubble: snapshot.bubble }),
      phase: snapshot.phase,
      sessionActive: snapshot.sessionActive,
      sessions: currentSessionId === undefined ? sessions : sessions.filter(s => s.sessionId === currentSessionId),
      currentSessionId,
      keptSessions: this.keptSessions(),
      // A subagent conversation never takes the keep path, so the browser half
      // hides the care panel's keep action for its sprite instead of offering
      // a toggle the host refuses. No reported conversation = nothing to keep.
      keepable: !(selected?.header?.origin === 'subagent'),
      awaitingView: selected ? this.awaitingView(this.sessionActivity.get(selected)) : undefined,
      companions,
      color: { palette: 'ds' },
      ...(decoration === undefined ? {} : { decoration }),
      ...(announcement === undefined ? {} : { announcement }),
      affinity: this.ledger.affinityView(Date.now()),
      performance: current.performance,
      display: { ...this.ledger.snapshot.display, ...current.playback, visible: this.isEnabled() && this.ledger.snapshot.display.visible },
      ...(current.playback ? { selectedDisplay: this.display() } : {}),
      pet: current.pet, name: current.name,
      ...(current.skin ? { skin: current.skin } : {}),
      treats: {
        stocked: this.ledger.snapshot.treats.treats,
        max: this.ledger.treatMax,
      },
      ...(current.gameplay === undefined ? {} : { gameplay: current.gameplay }),
    }
  }

  /** Reads the SAME durable projection as the footer. Never estimates tokens. */
  private footerPerformance(currentSessionId?: string): PetStateView['performance'] {
    try {
      const sessions = this.ctx.get('sessions', false) as { get(id: string): Session | undefined } | undefined
      const session = currentSessionId === undefined ? this.displaySession
        : this.sessionById.get(currentSessionId) ?? sessions?.get(currentSessionId)
      if (session === undefined) return undefined
      const projections = this.ctx.get('sessionProjections', false) as { stateOf(session: Session, key: string): unknown } | undefined
      const rate = footerTokensPerSecond(projections?.stateOf(session, 'sessionStats'))
      return rate === undefined ? undefined : { tokensPerSecond: rate, source: 'sessionStats', sessionId: String(session.id) }
    } catch { return undefined }
  }

  private sessionColor(id: string): SessionColor {
    const colors = this.ledger.snapshot.sessionColors
    return colors && Object.hasOwn(colors, id) ? colors[id]! : { palette: 'ds' }
  }

  /** Empty headers during reconnect keep the session's previous confirmed identity. */
  private assignSessionPet(session: Session): void {
    const id = String(session.id)
    if (!id || id.length > 200) return
    let config: { model?: unknown; provider?: unknown } | undefined
    try { config = session.requestContext?.() ?? session.requestHeader?.()?.config } catch { return }
    if (typeof config?.model !== 'string' || !config.model.trim()) return
    const mapped = modelPetId(config.model, config.provider)
    if (this.ledger.setSessionPet(id, mapped && this.registry.byId(mapped) ? mapped : '', 'matchedPets')) {
      this.flush()
      if (this.ledger.snapshot.display.perSessionModels) signalMotion()
    }
  }

  private assignSessionColor(session: Session): void {
    if (session.header?.origin === 'subagent') return
    const id = String(session.id)
    if (!id || id.length > 200 || Object.hasOwn(this.ledger.snapshot.sessionColors ?? {}, id)) return
    let config: { model?: unknown; provider?: unknown } | undefined
    try { config = session.requestContext?.() ?? session.requestHeader?.()?.config } catch {}
    // Wait for the actual request header rather than permanently assigning the
    // unknown model's fallback during turn/start.
    if (!config || typeof config.model !== 'string' || !config.model) return
    const occupied = [...this.sessionActivity.entries()].filter(([s, a]) => s !== session
      && s.header?.origin !== 'subagent' && (a.retainUntilViewed || a.machine.render().animation !== 'idle'))
      .map(([s]) => this.sessionColor(String(s.id)))
    this.ledger.setSessionColor(id, chooseSessionColor(modelPalette(config.model, config.provider) ?? 'ds', occupied))
    this.ledger.takeDirty()
    this.flush()
  }

  private flush(): void {
    try {
      savePetPersist(this.ledger.snapshot, this.persistDir)
    } catch {
      // Persistence is best-effort; the in-memory ledger keeps working.
    }
  }
}

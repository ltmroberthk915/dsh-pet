/**
 * dsh-pet host half — mounts the pet service and its HTTP routes. The
 * browser half (the './client' entry) renders the selected pet and drives it
 * through the same-origin '/api/pet/*' JSON endpoints plus the '/pet/<id>/*'
 * media route. The host builds the multi-pet registry once at startup from
 * the package assets, the hatch-pet custom pets directory, and composed
 * config entries; adding a pet means dropping a manifest + atlas into one of
 * those sources, never touching host or client code. Install via
 * 'dsh plugin --profile web add link:<dsh-web>/packages/dsh-pet'; the
 * cordis.patch.yml inserts this plugin row.
 * @module dsh-pets-multiworkers
 */

import { Context, type Volatile } from '@deepseek-ai/cordis'
// Type-only: pulls the settings service's Context merge (ctx.settings).
import type {} from '@deepseek-ai/dsh-settings'
import type {} from '@deepseek-ai/dsh-host-webserver'
import z from '@deepseek-ai/schemastery'
import { PET_SETTINGS_NAMESPACE, PetService, type PetConfig, type PetSettingsSection } from './service.ts'
import { makePetRoutes } from './routes.ts'
import { loadPetRegistry, petPackageRoot } from './registry.ts'
import { BUBBLE_SCALE_MAX, BUBBLE_SCALE_MIN, BUBBLE_SCALE_STEP, DEFAULT_PET_ID, DISPLAY_INSET_MAX, DISPLAY_SIZE_MAX, DISPLAY_SIZE_MIN, type PetDisplayConfig } from './persist.ts'
import { mountOnce } from './mount-once.ts'
import { createDesktopCompanion } from './desktop-companion.ts'
import { DEFAULT_TICK_SLOPE, DEFAULT_TICK_INTERCEPT, DEFAULT_RUN_FPS_CEILING, DEFAULT_RUN_FPS_FLOOR, MIN_TICK_SLOPE, MAX_TICK_SLOPE, MIN_TICK_INTERCEPT, MAX_TICK_INTERCEPT } from './animation.ts'

export { PetService, MAX_SESSION_BUBBLES } from './service.ts'
export type {
  PetConfig,
  PetInteractResult,
  PetSettingsSection,
  PetSessionView,
  PetStateView,
} from './service.ts'
export {
  AFFINITY_MAX,
  AFFINITY_RANKS,
  applyInteraction,
  applyTurnReward,
  emptyAffinity,
  rankOf,
} from './affinity.ts'
export type {
  AffinityConfig,
  AffinityState,
  InteractionOutcome,
  PetInteraction,
} from './affinity.ts'
export {
  animationForPhase,
  PetStateMachine,
  rowOf,
} from './state.ts'
export type {
  ActivityPhase,
  PetAnimation,
  PetStateConfig,
  PetStateInput,
  PetStateSnapshot,
} from './state.ts'
export {
  consumeTreat,
  defaultTreatConfig,
  emptyTreatLedger,
  settleTreatGrants,
} from './treats.ts'
export type { TreatConfig, TreatLedger, TreatSettlement } from './treats.ts'
export {
  BUILTIN_REMARKS,
  REMARK_KINDS,
  REMARK_LINE_MAX,
  REMARK_LINES_MAX,
  RemarkPicker,
  builtinRemark,
  normalizePetRemarks,
} from './remarks.ts'
export type { PetRemarks, PetRemarksManifest, RemarkKind } from './remarks.ts'
export {
  DEFAULT_PET_ID,
  DEFAULT_PET_NAME,
  PET_NAME_MAX_LENGTH,
  defaultDisplayConfig,
  emptyPersist,
  loadPetPersist,
  petHomeDir,
  savePetPersist,
} from './persist.ts'
export type { PetDisplayConfig, PetPersist } from './persist.ts'
export {
  DEFAULT_FRAME_COUNTS,
  DEFAULT_PET_CELL,
  DEFAULT_PET_COLUMNS,
  DEFAULT_PET_ROW_COUNT,
  DEFAULT_TRACK_PATTERNS,
  PET_ROW_ORDER,
  SINGLE_PET_IDS,
  codexPetsDir,
  loadPetRegistry,
  petEntryView,
  petPackageRoot,
  resolvePetManifest,
} from './registry.ts'
export type {
  PetDefinition,
  PetEntry,
  PetManifest,
  PetRegistry,
  PetRegistryOptions,
  PetTrackDef,
  PetTrackOverride,
} from './registry.ts'

export {
  makePetRoutes,
  PET_API_PREFIX,
  PET_ASSET_PREFIX,
} from './routes.ts'

/** Stable cordis plugin name (matches cordis.patch.yml insert id). */
export const name = 'pet'

/** Services required before the pet can mount its surfaces. */
export const inject = ['webServer']

/**
 * Defaults of the fields the pet's settings page edits. They are the schema
 * defaults of the pet row's own config, i.e. what a field the profile entry
 * never set resolves to.
 */
export const PET_FORM_DEFAULTS = {
  visible: true,
  size: 160,
  right: 24,
  bottom: 20,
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
  petId: DEFAULT_PET_ID,
  enabled: true,
  decorationEnabled: true,
} as const

/**
 * One settings field as the config carries it. The Host commits an edit into
 * the running config through a live reference rather than remounting the row,
 * so a field usually arrives as that reference; a plain value appears when the
 * plugin runs outside a Loader (tests, direct mounts).
 */
export type LiveField<T> = Volatile<T> | T

/** The pet's settings fields, as a profile entry's config declares them. */
export interface PetFormConfig {
  /** Master switch for the plugin (browser half + host routes). */
  enabled?: LiveField<boolean>
  /** Status-decoration master switch (pet-center M5, #567); defaults to on. */
  decorationEnabled?: LiveField<boolean>
  /** Master switch for the pet surface. */
  visible?: LiveField<boolean>
  /** Scale of the rendered pet in px (sprite cell height). */
  size?: LiveField<number>
  /** Horizontal inset from the viewport right edge, px. */
  right?: LiveField<number>
  /** Vertical inset from the viewport bottom edge, px. */
  bottom?: LiveField<number>
  /** Bubble typography multiplier on the automatic size following (#1549). */
  bubbleScale?: LiveField<number>
  animationFps?: LiveField<number>
  animationRunFpsLimit?: LiveField<number>
  animationActionFps?: LiveField<number>
  /** Upper bound on tick-mode running speed; 0 disables. */
  animationRunFpsCeiling?: LiveField<number>
  /** Lower bound on tick-mode running speed; 0 disables. */
  animationRunFpsFloor?: LiveField<number>
  animationMode?: LiveField<'fixed' | 'native' | 'tick'>
  animationTickSlope?: LiveField<number>
  animationTickIntercept?: LiveField<number>
  desktopEnabled?: LiveField<boolean>
  multiPetEnabled?: LiveField<boolean>
  /** Map each conversation's model to its vendor pet. */
  perSessionModels?: LiveField<boolean>
  bubbleOnly?: LiveField<boolean>
  hoverPanelEnabled?: LiveField<boolean>
  /** Selected pet id (a registry entry; the service clamps stale values). */
  petId?: LiveField<string | undefined>
}

/**
 * Plugin configuration. Under the 0.1.7 settings model a plugin's own Cordis
 * Config IS its settings page: the Host derives one form per profile entry
 * from this schema, so the fields the pet card edits live here with the
 * defaults the card inherits, next to the tuning block a profile may still
 * declare.
 *
 * Every page field is `volatile()` on purpose. The Host serves exactly the
 * volatile fields of a Config and refuses writes to any other path, and a
 * volatile field is the one it can commit into the RUNNING config: the pet
 * reads the edited value from the live reference instead of being remounted
 * for each edit (see `syncSettings` in `apply`). petId stays a plain string
 * because the service clamps the value against the registry, so a stored
 * selection naming a removed pet cannot invalidate the entry.
 */
export const Config = z.object({
  visible: z.boolean().default(PET_FORM_DEFAULTS.visible).volatile(),
  size: z.number().step(1).min(DISPLAY_SIZE_MIN).max(DISPLAY_SIZE_MAX).default(PET_FORM_DEFAULTS.size).volatile(),
  right: z.number().step(1).min(0).max(DISPLAY_INSET_MAX).default(PET_FORM_DEFAULTS.right).volatile(),
  bottom: z.number().step(1).min(0).max(DISPLAY_INSET_MAX).default(PET_FORM_DEFAULTS.bottom).volatile(),
  bubbleScale: z.number().step(BUBBLE_SCALE_STEP).min(BUBBLE_SCALE_MIN).max(BUBBLE_SCALE_MAX).default(PET_FORM_DEFAULTS.bubbleScale).volatile(),
  animationFps: z.number().min(1).default(12).volatile(),
  animationRunFpsLimit: z.number().min(0).default(0).volatile(),
  animationActionFps: z.number().min(0).default(0).volatile(),
  animationRunFpsCeiling: z.number().min(0).default(DEFAULT_RUN_FPS_CEILING).volatile(),
  animationRunFpsFloor: z.number().min(0).default(DEFAULT_RUN_FPS_FLOOR).volatile(),
  animationMode: z.union(['fixed', 'native', 'tick']).default('fixed').volatile(),
  animationTickSlope: z.number().min(MIN_TICK_SLOPE).max(MAX_TICK_SLOPE).default(DEFAULT_TICK_SLOPE).volatile(),
  animationTickIntercept: z.number().min(MIN_TICK_INTERCEPT).max(MAX_TICK_INTERCEPT).default(DEFAULT_TICK_INTERCEPT).volatile(),
  desktopEnabled: z.boolean().default(true).volatile(),
  multiPetEnabled: z.boolean().default(false).volatile(),
  perSessionModels: z.boolean().default(false).volatile(),
  bubbleOnly: z.boolean().default(false).volatile(),
  hoverPanelEnabled: z.boolean().default(false).volatile(),
  // An absent profile choice must leave the selection persisted in pet.json
  // intact across restarts (aggregate rows have no served Host pet form).
  petId: z.string().volatile(),
  enabled: z.boolean().default(PET_FORM_DEFAULTS.enabled).volatile(),
  decorationEnabled: z.boolean().default(PET_FORM_DEFAULTS.decorationEnabled).volatile(),
})

/**
 * Read one live config field.
 * @param field - the field's live reference, plain value, or nothing at all.
 * @param fallback - value used when the field is absent.
 * @returns the current field value.
 */
function readLive<T>(field: LiveField<T> | undefined, fallback: T): T {
  if (field === undefined) return fallback
  const ref = field as { get?: () => T | undefined }
  return typeof ref.get === 'function' ? ref.get() ?? fallback : field as T
}

/**
 * Resolve one display field of the section. The precedence is deliberate:
 *
 * 1. an explicit profile value (`committed`) — the user's own choice, and the
 *    only signal that carries a value equal to the schema default on purpose;
 * 2. a live value the row committed at runtime, i.e. one that differs from the
 *    schema default, which is all an untouched field ever resolves to;
 * 3. what the pet's own `pet.json` already holds (`persisted`), so a field the
 *    profile never touched keeps the position the user dragged instead of
 *    snapping back to the schema default on the next mount.
 *
 * Step 3 is what makes a drag survive a restart. The display fields carry
 * schema defaults (`right: 24`, `bottom: 20` — the bottom-right corner), and a
 * config that never set them reads back exactly like one that set them to the
 * defaults, so without `persisted` the startup section resets the layout every
 * time the profile commits none — which is what an aggregate install does.
 * @param key - the display field to resolve.
 * @param live - the row config's own field, absent when the entry declares none.
 * @param persisted - the display the pet already shows (its own `pet.json`).
 * @param committed - the profile layer's explicit display values, when known.
 * @returns the value the pet runs with.
 */
function displayField<K extends keyof PetDisplayConfig & keyof typeof PET_FORM_DEFAULTS>(
  key: K,
  live: LiveField<PetDisplayConfig[K]> | undefined,
  persisted: Partial<PetDisplayConfig>,
  committed: Partial<PetDisplayConfig>,
): PetDisplayConfig[K] {
  const explicit = committed[key]
  if (explicit !== undefined) return explicit
  const value = readLive<PetDisplayConfig[K]>(live, PET_FORM_DEFAULTS[key])
  if (value !== PET_FORM_DEFAULTS[key]) return value
  const kept = persisted[key]
  return kept === undefined ? value : kept
}

/**
 * The settings section the pet runs with: the effective values of the row's
 * own config. `fallbackPetId` covers a mount whose config names no pet at all
 * (a direct mount outside a Loader) — under a Loader the schema default is
 * always present, so the persisted selection stands whenever the config
 * carries it. `persisted` and `committed` give the display fields the same
 * treatment; see {@link displayField}.
 * @param config - the effective config of the pet row.
 * @param fallbackPetId - pet id to use when the config names none.
 * @param persisted - the display the pet already shows (its own `pet.json`).
 * @param committed - the profile layer's explicit display values, when known.
 * @returns the resolved settings section.
 */
export function petSettingsSection(
  config: PetFormConfig,
  fallbackPetId: string,
  persisted: Partial<PetDisplayConfig> = {},
  committed: Partial<PetDisplayConfig> & { petId?: string } = {},
): PetSettingsSection {
  return {
    visible: displayField('visible', config.visible, persisted, committed),
    size: displayField('size', config.size, persisted, committed),
    right: displayField('right', config.right, persisted, committed),
    bottom: displayField('bottom', config.bottom, persisted, committed),
    bubbleScale: displayField('bubbleScale', config.bubbleScale, persisted, committed),
    animationFps: displayField('animationFps', config.animationFps, persisted, committed),
    animationRunFpsLimit: displayField('animationRunFpsLimit', config.animationRunFpsLimit, persisted, committed),
    animationActionFps: displayField('animationActionFps', config.animationActionFps, persisted, committed),
    animationRunFpsCeiling: displayField('animationRunFpsCeiling', config.animationRunFpsCeiling, persisted, committed),
    animationRunFpsFloor: displayField('animationRunFpsFloor', config.animationRunFpsFloor, persisted, committed),
    animationMode: displayField('animationMode', config.animationMode, persisted, committed),
    animationTickSlope: displayField('animationTickSlope', config.animationTickSlope, persisted, committed),
    animationTickIntercept: displayField('animationTickIntercept', config.animationTickIntercept, persisted, committed),
    desktopEnabled: displayField('desktopEnabled', config.desktopEnabled, persisted, committed),
    multiPetEnabled: displayField('multiPetEnabled', config.multiPetEnabled, persisted, committed),
    perSessionModels: displayField('perSessionModels', config.perSessionModels, persisted, committed),
    bubbleOnly: displayField('bubbleOnly', config.bubbleOnly, persisted, committed),
    hoverPanelEnabled: displayField('hoverPanelEnabled', config.hoverPanelEnabled, persisted, committed),
    petId: committed.petId ?? readLive(config.petId, fallbackPetId),
    enabled: readLive(config.enabled, PET_FORM_DEFAULTS.enabled),
    decorationEnabled: readLive(config.decorationEnabled, PET_FORM_DEFAULTS.decorationEnabled),
  }
}

/** The settings row ids a pet install is served under, most specific first. */
const PET_SETTINGS_ROW_IDS: readonly string[] = ['web-ui-pet', 'ui-pet', PET_SETTINGS_NAMESPACE]

/**
 * The fields this host half reads off one settings descriptor. The settings
 * service serves one descriptor per plugin row (see `describe`), and a plugin's
 * own config IS its settings page, so the two that matter here are the row's
 * namespace and the profile layer's explicit values.
 */
interface ServedSettingsRow {
  /** The profile entry's id, which is also this plugin's settings namespace. */
  ns: string
  /** The profile layer's explicit values; absent fields were never committed. */
  user?: Partial<PetDisplayConfig> & { petId?: string }
}

/**
 * The settings row serving this plugin's own config, or undefined when the
 * settings service is not mounted (a direct mount) or serves no row for the pet.
 *
 * Every settings write has to address this row's id, and that id is not the
 * package's plugin name: an aggregate bundle renames child rows (`pet` becomes
 * `web-ui-pet`). The browser half resolves the same id through its own
 * `servedEntryId`, so both halves write to one namespace.
 * @param ctx - the plugin's context.
 * @returns the serving row, when there is one.
 */
function servedRow(ctx: Context): ServedSettingsRow | undefined {
  try {
    const settings = ctx.get('settings', false) as { describe(): readonly ServedSettingsRow[] } | undefined
    if (settings === undefined) return undefined
    const rows = settings.describe()
    for (const id of PET_SETTINGS_ROW_IDS) {
      const row = rows.find(candidate => candidate.ns === id)
      if (row !== undefined) return row
    }
    return undefined
  } catch {
    return undefined
  }
}

/** Register the pet service and its API + asset routes on the context. */
// Keep the guard shared with the former package during name migration.
export const apply = mountOnce('@ltmroberthk915/dsh-pet', applyImpl)

/** Plugin config: the tuning block a profile may declare plus the pet's settings fields. */
export type PetPluginConfig = Omit<PetConfig, 'enabled' | 'decorationEnabled'> & PetFormConfig

function applyImpl(ctx: Context, config: PetPluginConfig = {}): void {
  const registry = config.registry
    ?? loadPetRegistry({
      singlePet: true,
      packageRoot: petPackageRoot(import.meta.url),
      ...(config.pets === undefined ? {} : { extra: config.pets }),
    })
  const service = new PetService(ctx, {
    ...config,
    enabled: readLive(config.enabled, PET_FORM_DEFAULTS.enabled),
    decorationEnabled: readLive(config.decorationEnabled, PET_FORM_DEFAULTS.decorationEnabled),
    registry,
  })
  // The mirror back into the settings document (see syncSettingsFromPet) has to
  // address the row that serves this plugin's config, which an aggregate bundle
  // renames; the id is resolved lazily, once the composition serves it.
  service.settingsNamespaceProvider = () => servedRow(ctx)?.ns

  // The effective settings ARE this row's own config: the Host serves one form
  // per profile entry from `Config` above, and every edit is committed into the
  // running config, so the plugin re-reads the section here instead of holding
  // a separate settings document (0.1.6 registered one through
  // settings.installSection/register and re-resolved it on every change). The
  // display fields additionally read the persisted layout and the profile layer,
  // so a mount with a config that never set them cannot reset a dragged
  // position to the schema defaults (see displayField).
  const current = (): PetSettingsSection =>
    petSettingsSection(config, service.selectedPetId(), service.display(), servedRow(ctx)?.user)
  // The browser half talks to the pet through same-origin JSON endpoints and
  // loads each pet's atlas from the registry's own media route (RPC domains
  // are platform-registered, so the pet serves its own API — the same
  // pattern as dsh-remote-web-ui's /api/pair family). The routes are
  // registered while the plugin is enabled; toggling the setting off makes
  // the pet API disappear until it is re-enabled.
  const desktop = createDesktopCompanion({
    routes: () => routes,
    enabled: () => {
      const display = service.display()
      return service.isEnabled() && display.visible && display.desktopEnabled !== false
    },
  })
  const routes = makePetRoutes({ service, ctx, desktop })
  ctx.effect(() => () => desktop.dispose(), 'pet: desktop companion')
  let disposeRoutes: (() => void) | undefined
  const syncRoutes = (): void => {
    const enabled = current().enabled ?? true
    if (disposeRoutes === undefined && enabled) {
      disposeRoutes = ctx.effect(
        () => {
          const disposers = routes.map((route) => ctx.webServer.register(route))
          return () => { for (const dispose of disposers) dispose() }
        },
        'pet: routes',
      )
    } else if (disposeRoutes !== undefined && !enabled) {
      disposeRoutes()
      disposeRoutes = undefined
    }
  }
  // Apply the row's config to the running service: pet.json mirrors the live
  // display the drag / hide / summon interactions write (see
  // syncSettingsFromPet), so a section the settings surface never touched
  // resolves back to exactly what the pet already shows (the composition
  // 'base' of the pre-0.1.7 section).
  const syncSettings = (): void => {
    const section = current()
    service.applySettingsSection(section)
    service.setEnabled(section.enabled ?? true)
    syncRoutes()
    desktop.configure({ enabled: section.enabled !== false && section.visible && section.desktopEnabled !== false })
  }
  // A settings edit lands in this row's live config reference and is announced
  // here; the entry is NOT remounted for it, so the pet applies the new section
  // itself (the pre-0.1.7 host ran the section's onChange hook for this).
  ctx.on('loader/volatile-update', () => { syncSettings() })
  ctx.inject(['settings'], (settingsCtx) => {
    // The pet ships its own settings card (the browser half's
    // 'settings.section' page), so the Host must not also generate a page for
    // this entry from Config.
    settingsCtx.effect(() => {
      try {
        return settingsCtx.settings.configure({ auto: false }, ctx.fiber)
      } catch {
        return () => {}
      }
    }, 'pet: settings page policy')
  })
  syncSettings()
}

declare module '@deepseek-ai/cordis' {
  interface Events {
    /**
     * Volatile config values were committed into the running fiber without a
     * remount; dispatched to the owning fiber only. Declared by the Loader and
     * restated here because this package carries no dependency on its types.
     */
    'loader/volatile-update'(paths: readonly (readonly string[])[]): void
  }
}

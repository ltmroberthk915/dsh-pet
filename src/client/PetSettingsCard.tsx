import { PlaybackSettings } from "./PlaybackSettings.tsx"
/**
 * The pet settings card: pet selection plus display layout, staged over the
 * 'pet' profile entry's own configuration (a plugin's settings ARE its Cordis
 * Config since 0.1.7, so the Host serves one form per profile entry).
 * Rendered as an always-open first-level settings page; the section wrapper
 * below mounts it as the content of the top-level 'settings.section' nav
 * entry. The petId choices come from the registry endpoint ('/api/pet/pets') —
 * the same list the sprite renders from — so the card carries no per-pet
 * knowledge.
 */

import type { ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
// Type-only: pulls the settings-surface SlotMap merge (the 'settings.section' entry).
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { PluginSettingsCard, ValueField, BooleanField, ChoiceField } from './PluginSettingsCard.tsx'
import { CardForm, booleanField, choiceField, type CardActions, type CardShell, type FieldState as CardFieldState } from './settings-form.ts'
import { petNumberField } from './pet-setting-fields.ts'
import sectionCss from './settings-section.module.css'
import { petJson, petServiceFailure, type PetServiceStatus } from './pet-api.ts'

/** The pet's settings fields this card edits (the namespace's full schema). */
export interface PetSettings {
  /** Master switch for the plugin. */
  enabled?: boolean
  /** Master switch. */
  visible?: boolean
  /** Scale of the rendered pet in px (sprite cell height). */
  size?: number
  /** Horizontal inset from the viewport right edge, px. */
  right?: number
  /** Vertical inset from the viewport bottom edge, px. */
  bottom?: number
  /** Bubble typography multiplier on the automatic size following (#1549). */
  bubbleScale?: number
  /** Selected pet id (a registry entry). */
  petId?: string
  /** Status-decoration master switch (pet-center M5, #567). */
  decorationEnabled?: boolean
}

/** What the pet settings card renders. */
export interface PetSettingsCardState extends CardShell {
  serviceStatus: PetServiceStatus
  currentSessionId?: string
  automatic?: boolean
  /** The aggregate shell has no Host settings form; pet selection uses its own persisted API. */
  petSelectionFallback: boolean
  /** Plugin master switch. */
  enabled: CardFieldState
  /** Master switch. */
  visible: CardFieldState
  /** Pet scale. */
  size: CardFieldState
  /** Right inset. */
  right: CardFieldState
  /** Bottom inset. */
  bottom: CardFieldState
  /** Bubble typography multiplier. */
  bubbleScale: CardFieldState
  /** Selected pet. */
  petId: CardFieldState
  /** Status-decoration master switch. */
  decorationEnabled: CardFieldState
  /** Pet choices (registry ids + display names), loaded from the host. */
  petChoices: readonly { value: string; label: string }[]
}

/** The registration-side face the card's slot entry injects. */
export interface PetSettingsCardFace extends CardActions {
  hooks: {
    /** Card snapshot bound by the renderer as usePetSettingsCard. */
    petSettingsCard: SnapshotStore<PetSettingsCardState>
  }
}

/** One registry choice as served by '/api/pet/pets'. */
interface PetChoice {
  id: string
  displayName: string
}

/** Fetch the registry list (the same data the sprite renders from). */
async function fetchPetChoices(): Promise<PetChoice[]> {
  const list = await petJson<PetChoice[]>('/api/pet/pets?summary=1')
  if (!Array.isArray(list) || !list.length || list.some(pet => typeof pet.id !== 'string' || typeof pet.displayName !== 'string')) {
    throw new Error('pet registry unavailable')
  }
  return list
}

/** The persisted state the fallback mirrors: the selection and its visibility. */
interface PetState {
  /** Selected registry id. */
  petId: string
  automatic: boolean
  /** Whether the pet is currently rendered. */
  visible: boolean
}

/** Read the selection and visibility from the same persisted state the pet renders. */
async function fetchPetState(): Promise<PetState> {
  const body = await petJson<{ selectedPetId?: string; pet?: { id?: unknown }; display?: { visible?: unknown; perSessionModels?: boolean } }>('/api/pet/state')
  if (typeof body.pet?.id !== 'string') throw new Error('pet state has no selected pet')
  // A Host without the display block predates the visibility switch; the pet shows.
  return { petId: body.selectedPetId ?? body.pet.id, automatic: body.display?.perSessionModels === true, visible: body.display?.visible !== false }
}

/** Bridges the 'pet' scope onto the card's staged form. */
export class PetSettingsCardController {
  private readonly form: CardForm<PetSettings>
  private readonly store: SnapshotStore<PetSettingsCardState>
  // The choice list rides a mutable array shared with the choiceField spec,
  // so loading the registry re-validates and re-formats the petId field
  // without rebuilding the form.
  private readonly petChoices: string[] = []
  private readonly petLabels = new Map<string, string>()
  private selectedPetId: string | undefined
  private automatic = false
  private selectedVisible: boolean | undefined
  private stagedPetId: string | undefined
  private stagedVisible: boolean | undefined
  private savingPet = false
  private petSaveFailed = false
  private loaded = false
  private serviceStatus: PetServiceStatus = 'loading'
  private disposed = false
  /** Pending deferred-load or retry timer; cancelled by dispose(). */
  private pendingTimer: number | undefined
  private saveTimer: number | undefined
  private autoSaving = false

  private queueSave(delay = 0): void {
    window.clearTimeout(this.saveTimer)
    if (this.disposed) return
    this.saveTimer = window.setTimeout(() => { this.saveTimer = undefined; void this.save() }, delay)
  }

  private async save(): Promise<void> {
    window.clearTimeout(this.saveTimer); this.saveTimer = undefined
    const state = this.projection()
    if (this.disposed || this.autoSaving || !state.writable || !state.exposed || !state.dirty || state.invalid) return
    this.autoSaving = true
    try { if (this.fallback()) await this.saveFallback(); else await this.form.save() }
    finally {
      this.autoSaving = false
      // Edits made during a write remain staged; serialize the next write.
      const current = this.projection()
      if (current.dirty && !current.invalid) this.queueSave(current.failed ? 3000 : 0)
    }
  }

  /** @param scope - the bound configuration form for the 'pet' entry. */
  constructor(scope: ConfigForm<PetSettings>, private readonly currentSessionId?: () => string | undefined) {
    this.form = new CardForm(scope, [
      booleanField('enabled'),
      booleanField('decorationEnabled'),
      booleanField('visible'),
      petNumberField('size'),
      petNumberField('right'),
      petNumberField('bottom'),
      petNumberField('bubbleScale'),
      choiceField('petId', this.petChoices),
    ])
    this.store = this.form.bind(() => this.projection())
    // Client plugins are applied synchronously during shell startup. Defer
    // the first registry request until that pass completes so transport
    // plugins (notably remote-web-ui on a paired non-loopback origin) can
    // install their fetch channel before /api/pet/pets is issued.
    this.pendingTimer = window.setTimeout(() => {
      this.pendingTimer = undefined
      if (this.disposed) return
      void this.refreshService()
    }, 0)
  }

  /** Retry throughout installation/reload; retain drafts until a verified save. */
  private async refreshService(): Promise<void> {
    const [state, choices] = await Promise.allSettled([
      fetchPetState(), this.loaded ? Promise.resolve(undefined) : fetchPetChoices(),
    ])
    if (this.disposed) return
    if (choices.status === 'fulfilled' && choices.value) {
      const list = choices.value
      this.petChoices.splice(0, this.petChoices.length, ...list.map(choice => choice.id))
      for (const choice of list) this.petLabels.set(choice.id, choice.displayName)
      this.loaded = true
    }
    if (state.status === 'fulfilled') {
      this.selectedPetId = state.value.petId
      this.automatic = state.value.automatic
      this.selectedVisible = state.value.visible
      this.serviceStatus = choices.status === 'rejected' ? petServiceFailure(choices.reason) : 'ready'
    } else {
      this.serviceStatus = petServiceFailure(state.reason)
    }
    this.store.set(this.projection())
    if (this.projection().dirty && this.serviceStatus === 'ready' && !this.autoSaving) this.queueSave()
    this.pendingTimer = window.setTimeout(() => {
      this.pendingTimer = undefined
      if (!this.disposed) void this.refreshService()
    }, 3000)
  }

  private fallback(): boolean {
    const shell = this.form.shell()
    return shell.available && !shell.exposed && this.selectedPetId !== undefined
  }

  /**
   * The visibility the fallback switch renders: the staged draft when the user
   * moved it, the persisted value otherwise. There is no user layer to override
   * here, so the field is never marked overridden.
   */
  private fallbackVisible(): CardFieldState {
    const value = this.stagedVisible ?? this.selectedVisible
    return { text: value === undefined ? '' : String(value), overridden: false, invalid: false }
  }

  /**
   * Persist the staged selection and visibility through the pet API — the only
   * writer available when the aggregate shell serves this card, since there is
   * no Host settings form to mutate — then confirm the read-back before the
   * drafts are cleared.
   */
  private async saveFallback(): Promise<void> {
    const petId = this.stagedPetId
    const visible = this.stagedVisible
    if (this.savingPet || this.serviceStatus !== 'ready' || !this.loaded || this.disposed) return
    if (petId === undefined && visible === undefined) return
    if (petId !== undefined && !this.petChoices.includes(petId)) return
    this.savingPet = true
    this.petSaveFailed = false
    this.store.set(this.projection())
    try {
      if (petId !== undefined) {
        const result = await petJson<{ ok?: boolean; petId?: string }>('/api/pet/set-pet', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ petId, ...(this.automatic ? { fallback: true } : {}) }),
        })
        if (result.ok !== true || result.petId !== petId) {
          throw new Error('pet selection was not persisted')
        }
      }
      if (visible !== undefined) {
        await petJson('/api/pet/set-visible', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ visible }),
        })
      }
      const persisted = await fetchPetState()
      if (petId !== undefined && persisted.petId !== petId) throw new Error('pet selection was not persisted')
      if (visible !== undefined && persisted.visible !== visible) throw new Error('pet visibility was not persisted')
      this.selectedPetId = persisted.petId
      this.selectedVisible = persisted.visible
      if (this.stagedPetId === petId) this.stagedPetId = undefined
      if (this.stagedVisible === visible) this.stagedVisible = undefined
    } catch {
      this.petSaveFailed = true
    } finally {
      this.savingPet = false
      if (!this.disposed) this.store.set(this.projection())
    }
  }

  private projection(): PetSettingsCardState {
    const fallback = this.fallback()
    const shell = this.form.shell()
    const configuredPet = this.form.field('petId')
    let currentSessionId: string | undefined
    // The settings surface can mount while the session store is still loading.
    try { currentSessionId = this.currentSessionId?.() } catch { /* refreshed on the next read */ }
    return {
      ...shell,
      ...(fallback ? {
        exposed: true,
        writable: this.serviceStatus === 'ready' && this.loaded,
        dirty: this.stagedPetId !== undefined && this.stagedPetId !== this.selectedPetId
          || this.stagedVisible !== undefined && this.stagedVisible !== this.selectedVisible,
        invalid: this.serviceStatus !== 'ready' || !this.loaded || this.stagedPetId !== undefined && !this.petChoices.includes(this.stagedPetId),
        saving: this.savingPet,
        failed: this.petSaveFailed,
        failedReason: undefined,
      } : {}),
      petSelectionFallback: fallback,
      serviceStatus: this.serviceStatus,
      currentSessionId,
      automatic: this.automatic,
      enabled: this.form.field('enabled'),
      decorationEnabled: this.form.field('decorationEnabled'),
      visible: fallback ? this.fallbackVisible() : this.form.field('visible'),
      size: this.form.field('size'),
      right: this.form.field('right'),
      bottom: this.form.field('bottom'),
      bubbleScale: this.form.field('bubbleScale'),
      petId: fallback
        ? { text: this.stagedPetId ?? this.selectedPetId ?? '', overridden: false, invalid: this.stagedPetId !== undefined && !this.petChoices.includes(this.stagedPetId) }
        : configuredPet.text === '' && this.selectedPetId !== undefined
          ? { ...configuredPet, text: this.selectedPetId }
          : configuredPet,
      petChoices: this.petChoices.map(id => ({ value: id, label: this.petLabels.get(id) ?? id })),
    }
  }

  /**
   * Build the face the card's slot registration injects.
   * @returns the card's snapshot and its form actions.
   */
  inject(): PetSettingsCardFace {
    const actions = this.form.actions()
    return {
      hooks: { petSettingsCard: this.store },
      edit: (field, value) => {
        if (!this.fallback()) { actions.edit(field, value); this.queueSave(['size', 'right', 'bottom', 'bubbleScale'].includes(field) ? 250 : 0); return }
        if (field === 'petId') this.stagedPetId = value === '' ? undefined : value
        else if (field === 'visible') this.stagedVisible = value === '' ? undefined : value === 'true'
        else return
        this.petSaveFailed = false
        this.store.set(this.projection())
        this.queueSave()
      },
      resetField: (field) => {
        if (!this.fallback()) { actions.resetField(field); this.queueSave(); return }
        if (field === 'petId') this.stagedPetId = undefined
        else if (field === 'visible') this.stagedVisible = undefined
        else return
        this.petSaveFailed = false
        this.store.set(this.projection())
        this.queueSave()
      },
      save: () => { void this.save() },
      discard: () => {
        if (!this.fallback()) return actions.discard()
        this.stagedPetId = undefined
        this.stagedVisible = undefined
        this.petSaveFailed = false
        this.store.set(this.projection())
      },
    }
  }

  /**
   * Release the card's scope subscription, bound stores and pending load
   * timers; the slot disposer calls this on teardown.
   */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    window.clearTimeout(this.saveTimer)
    if (this.pendingTimer !== undefined) {
      window.clearTimeout(this.pendingTimer)
      this.pendingTimer = undefined
    }
    this.form.dispose()
  }
}

/** Props the renderer binds for the pet settings card. */
export type PetSettingsCardProps =
  PropsLocale<'pet'>
  & InjectFace<PetSettingsCardFace>

/**
 * Render the pet settings card.
 * @param props - locale copy, the card snapshot, and its form actions.
 * @returns the card.
 */
export function PetSettingsCard(props: PetSettingsCardProps) {
  const { t } = props
  const state = props.usePetSettingsCard(snapshot => snapshot)
  const disabled = !state.writable
  const serviceNotice = t(state.serviceStatus === 'authorization' ? 'settings.serviceAuthorization'
    : state.serviceStatus === 'loading' ? 'settings.serviceLoading' : 'settings.serviceUnavailable')
  const fieldProps = {
    overriddenLabel: t('settings.overridden'),
    resetLabel: t('settings.reset'),
    invalidLabel: t('settings.invalidNumber'),
    disabled,
  }
  return (
    <PluginSettingsCard
      t={(key, params) => key === 'settings.notExposed' || key === 'settings.readOnly' && state.petSelectionFallback && state.serviceStatus !== 'ready' ? serviceNotice : t(key, params)}
      titleKey="settings.title"
      descriptionKey="settings.description"
      descriptionNode={state.petSelectionFallback ? t('settings.petHint') : undefined}
      state={state}
      onSave={props.save}
      onDiscard={props.discard}
      alwaysOpen
      hideFooter
    >
      {state.invalid && (!state.petSelectionFallback || state.serviceStatus === 'ready') && <p role="status" style={{ color: '#c58b2a', lineHeight: 1.6 }}>{t('settings.invalidDraft')}</p>}
      {state.petSelectionFallback ? null : <BooleanField
        id="settings-pet-enabled"
        label={t('settings.enabled')}
        hint={t('settings.enabledHint')}
        inheritLabel={t('settings.inherit')}
        onLabel={t('settings.on')}
        offLabel={t('settings.off')}
        {...fieldProps}
        {...state.enabled}
        onEdit={(text) => { props.edit('enabled', text) }}
        onReset={() => { props.resetField('enabled') }}
      />}
      {state.petSelectionFallback ? null : <BooleanField
        id="settings-pet-decoration"
        label={t('settings.decoration')}
        hint={t('settings.decorationHint')}
        inheritLabel={t('settings.inherit')}
        onLabel={t('settings.on')}
        offLabel={t('settings.off')}
        {...fieldProps}
        {...state.decorationEnabled}
        onEdit={(text) => { props.edit('decorationEnabled', text) }}
        onReset={() => { props.resetField('decorationEnabled') }}
      />}
      <ChoiceField
        id="settings-pet-pet"
        label={state.automatic ? '自动匹配时的备用宠物' : t('settings.pet')}
        hint={state.automatic ? '模型无法匹配时使用这个形象。若希望所有对话始终显示它，请关闭下方的按模型自动换形象。' : t('settings.petHint')}
        inheritLabel={t('settings.inherit')}
        {...fieldProps}
        {...state.petId}
        choices={state.petChoices}
        disabled={disabled || state.petChoices.length === 1}
        onEdit={(text) => { props.edit('petId', text) }}
        onReset={() => { props.resetField('petId') }}
      />
      <BooleanField
        id="settings-pet-visible"
        label={t('settings.visible')}
        hint={t('settings.visibleHint')}
        inheritLabel={t('settings.inherit')}
        onLabel={t('settings.on')}
        offLabel={t('settings.off')}
        {...fieldProps}
        {...state.visible}
        onEdit={(text) => { props.edit('visible', text) }}
        onReset={() => { props.resetField('visible') }}
      />
      {state.petSelectionFallback ? null : <ValueField
        id="settings-pet-size"
        label={t('settings.size')}
        hint={t('settings.sizeHint')}
        numeric
        {...fieldProps}
        {...state.size}
        invalidLabel={t('settings.invalidSize')}
        onEdit={(text) => { props.edit('size', text) }}
        onReset={() => { props.resetField('size') }}
      />}
      {state.petSelectionFallback ? null : <ValueField
        id="settings-pet-right"
        label={t('settings.right')}
        hint={t('settings.rightHint')}
        numeric
        {...fieldProps}
        {...state.right}
        invalidLabel={t('settings.invalidInset')}
        onEdit={(text) => { props.edit('right', text) }}
        onReset={() => { props.resetField('right') }}
      />}
      {state.petSelectionFallback ? null : <ValueField
        id="settings-pet-bottom"
        label={t('settings.bottom')}
        hint={t('settings.bottomHint')}
        numeric
        {...fieldProps}
        {...state.bottom}
        invalidLabel={t('settings.invalidInset')}
        onEdit={(text) => { props.edit('bottom', text) }}
        onReset={() => { props.resetField('bottom') }}
      />}
      {state.petSelectionFallback ? null : <ValueField
        id="settings-pet-bubble-scale"
        label={t('settings.bubbleScale')}
        hint={t('settings.bubbleScaleHint')}
        numeric
        {...fieldProps}
        {...state.bubbleScale}
        invalidLabel={t('settings.invalidBubbleScale')}
        onEdit={(text) => { props.edit('bubbleScale', text) }}
        onReset={() => { props.resetField('bubbleScale') }}
      />}
      <p role="status">{state.failed ? t('settings.autoSaveFailed') : state.saving ? t('settings.saving') : state.dirty ? t('settings.unsaved') : t('settings.autoSave')}{state.failedReason ? ' · ' + state.failedReason : ''}</p>
    </PluginSettingsCard>
  )
}

/** Props the settings section binds for the pet card page. */
export type PetSettingsSectionProps =
  PropsRuntime<'settings.section'>
  & PropsLocale<'pet'>
  & InjectFace<PetSettingsCardFace>

/** Render the pet settings card as a first-level settings page. */
export function PetSettingsSection(props: PetSettingsSectionProps): ReactNode {
  const { t, usePetSettingsCard, save, discard, edit, resetField } = props
  const selection = usePetSettingsCard(snapshot => snapshot)
  return (
    <ul className={sectionCss.sectionList}>
      <PetSettingsCard t={t} usePetSettingsCard={usePetSettingsCard} save={save} discard={discard} edit={edit} resetField={resetField} />
      <li style={{ listStyle: "none" }}><PlaybackSettings hasPetPicker sessionId={selection.currentSessionId} choices={selection.petChoices} /></li>
    </ul>
  )
}

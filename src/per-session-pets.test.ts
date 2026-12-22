import { describe, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Context } from '@deepseek-ai/cordis'
import { Config, petSettingsSection } from './index.ts'
import { loadPetPersist } from './persist.ts'
import { PetService } from './service.ts'
import { loadPetRegistry, petPackageRoot } from './registry.ts'

/**
 * S3 end-to-end: a conversation's model decides which character it draws.
 * Exercised through the real service so the ledger, registry and view all
 * participate.
 */
function setup(legacy?: unknown) {
  const ctx = new Context()
  const dir = mkdtempSync(join(tmpdir(), 'dsh-pet-s3-'))
  if (legacy) writeFileSync(join(dir, 'pet.json'), JSON.stringify(legacy))
  const registry = loadPetRegistry({
    packageRoot: petPackageRoot(import.meta.url), singlePet: true, petsDir: '', dshPetsDir: '',
  })
  const service = new PetService(ctx, { registry, persistDir: dir })
  ctx.provide('sessionProjections', { stateOf: () => ({ decodeTokens: 1000, decodeMs: 10000 }) })
  const session = (id: string, model: string) => ({
    id, header: {}, config: { model, provider: 'proxy' },
    requestHeader() { return { config: this.config } },
  })
  const work = (s: any) => ctx.emit('session/event', s, { type: 'activity/status', data: { phase: 'tool', line: 'x' } } as any)
  return { ctx, dir, registry, service, session, work }
}

describe('per-session pets by model vendor', () => {
  it('keeps a legacy manual selection from the first frame until explicit opt-in', async () => {
    const petId = 'blue-whale-business'
    const display = { multiPetEnabled: true, perSessionModels: true, animationMode: 'tick', animationTickSlope: 1, animationTickIntercept: -60 }
    const f = setup({ petId, display })
    const ds = f.session('deepseek', 'deepseek-v4.1-flash')
    f.work(ds)
    for (const current of [undefined, '', ds.id]) {
      const view = await f.service.state(current)
      expect(view.pet.id).toBe(petId)
      expect(view.petSource).toBe('fixed')
      expect(view.companions?.every(c => c.pet?.id === petId)).toBe(true)
    }
    const legacyProfile = { petId, ...display, animationMode: 'tick' as const }
    const activate = (service: PetService) => service.applySettingsSection(
      petSettingsSection(Config(legacyProfile), service.selectedPetId(), service.display(), legacyProfile),
    )
    activate(f.service)
    expect(loadPetPersist(f.dir).display.perSessionModels).toBe(false)
    const restored = new PetService(new Context(), { registry: f.registry, persistDir: f.dir })
    // The Host can replay the stale true on every restart and volatile update.
    activate(restored)
    activate(restored)
    expect((await restored.state(ds.id)).pet.id).toBe(petId)
    await restored.setConfig({ perSessionModels: true })
    expect((await restored.state(ds.id)).pet.id).toBe('whale-fish')
    await restored.setSessionPet(ds.id, 'gemini')
    const pinned = new PetService(new Context(), { registry: f.registry, persistDir: f.dir })
    activate(pinned)
    expect(await pinned.state(ds.id)).toMatchObject({ pet: { id: 'gemini' }, selectedPetId: petId, petSource: 'session' })
    await pinned.setSessionPet(ds.id, '')
    expect((await pinned.state(ds.id)).pet.id).toBe('whale-fish')
    await pinned.setPetId(petId)
    const fixed = new PetService(new Context(), { registry: f.registry, persistDir: f.dir })
    activate(fixed)
    expect((await fixed.state(ds.id)).pet.id).toBe(petId)
  })

  it('uses the resolved role and actual motion capabilities in single mode', async () => {
    const f = setup()
    await f.service.setPetId('blue-whale-business')
    await f.service.setConfig({ perSessionModels: true })
    const gem = f.session('s-gem', 'gemini-2.5-pro')
    f.ctx.emit('agent/assistant-stream', { agent: { session: gem }, frame: { type: 'chunk', chunk: { type: 'text-delta', text: 'x' } } } as any)
    expect(await f.service.state(gem.id)).toMatchObject({ pet: { id: 'gemini' }, animation: 'running-right', generation: 'text' })
    gem.config.model = ''
    f.ctx.emit('session/event', gem as any, { type: 'request/context' } as any)
    expect((await f.service.state(gem.id)).pet.id).toBe('gemini')
    gem.config.model = 'claude-sonnet'
    f.ctx.emit('session/event', gem as any, { type: 'request/context' } as any)
    expect((await f.service.state(gem.id)).pet.id).toBe('claude')
    await f.service.setPetId('gemini')
    expect((await f.service.state(gem.id)).animation).toBe('running-right')
  })

  it('does not echo a stale selection when synchronizing layout or animation edits', async () => {
    const f = setup()
    const updates: object[] = []
    f.ctx.provide('settings', { update: async (_ns: string, patch: object) => { updates.push(patch) } } as any)
    await f.service.setPetId('blue-whale-business')
    await f.service.setConfig({ right: 15, companionMode: true })
    await f.service.setVisible(false)
    expect(updates).toEqual([
      { petId: 'blue-whale-business', perSessionModels: false },
      { right: 15 },
      { visible: false },
    ])
  })

  it('shares timing by default and keeps personal presets intact', async () => {
    const f = setup({ petId: 'blue-whale-business', playback: { gemini: { animationMode: 'fixed', animationFps: 17 } } })
    await f.service.setConfig({ animationMode: 'tick', animationTickSlope: 1, animationTickIntercept: -60 })
    await f.service.setPetId('gemini')
    expect(f.service.display()).toMatchObject({ animationMode: 'tick', animationTickSlope: 1, animationTickIntercept: -60 })
    await f.service.setConfig({ sharedPlayback: false })
    expect(f.service.display()).toMatchObject({ animationMode: 'fixed', animationFps: 17 })
    await f.service.setConfig({ sharedPlayback: true })
    expect(f.service.display()).toMatchObject({ animationMode: 'tick', animationTickIntercept: -60 })
    const reloaded = new PetService(new Context(), { registry: f.registry, persistDir: f.dir })
    expect(reloaded.display()).toMatchObject({ animationMode: 'tick', animationTickIntercept: -60 })
  })

  it('draws each conversation with the character its model maps to', async () => {
    const f = setup()
    await f.service.setConfig({ multiPetEnabled: true, perSessionModels: true })
    const gem = f.session('s-gem', 'gemini-2.5-pro')
    const claude = f.session('s-claude', 'claude-sonnet-4')
    const ds = f.session('s-ds', 'deepseek-v4.1-flash')
    for (const s of [gem, claude, ds]) f.work(s)

    const unfiltered = await f.service.state()
    expect(unfiltered.companions?.filter(c => c.primary).map(c => c.sessionId)).toEqual([ds.id])
    expect(unfiltered.companions).toHaveLength(3)
    const state = await f.service.state('s-gem')
    const byId = new Map((state.companions ?? []).map(c => [c.sessionId, c]))
    expect(byId.get('s-gem')?.petId).toBe('gemini')
    expect(byId.get('s-claude')?.petId).toBe('claude')
    // The vendor this harness is named after maps to the fat fish.
    expect(byId.get('s-ds')?.petId).toBe('whale-fish')
  })

  it('falls back to the selected pet when perSessionModels is off', async () => {
    const f = setup()
    await f.service.setPetId('miku')
    await f.service.setConfig({ multiPetEnabled: true, perSessionModels: false })
    const gem = f.session('s-gem', 'gemini-2.5-pro')
    f.work(gem)
    const state = await f.service.state('s-gem')
    const primary = state.companions?.find(c => c.primary)
    expect(primary?.petId).toBeUndefined()
  })

  it('falls back to the selected pet for an unknown vendor', async () => {
    const f = setup()
    await f.service.setConfig({ multiPetEnabled: true, perSessionModels: true })
    const odd = f.session('s-odd', 'totally-unknown-model')
    f.work(odd)
    const state = await f.service.state('s-odd')
    expect(state.companions?.find(c => c.primary)?.petId).toBeUndefined()
  })

  it('never returns a pet id the registry cannot resolve', async () => {
    const f = setup()
    await f.service.setConfig({ multiPetEnabled: true, perSessionModels: true })
    const gem = f.session('s-gem', 'gemini-2.5-pro')
    f.work(gem)
    const state = await f.service.state('s-gem')
    for (const companion of state.companions ?? []) {
      if (companion.petId !== undefined) expect(f.registry.byId(companion.petId), companion.petId).toBeDefined()
    }
  })

  it('gives the primary companion the same pet as the session it stands for', async () => {
    // A desktop poll without a current id uses the last meaningful session.
    // That session should only appear once across primary and secondary pets.
    const f = setup()
    await f.service.setPetId('chatgpt')
    await f.service.setConfig({ multiPetEnabled: true, perSessionModels: true })
    const ds = f.session('s-ds', 'deepseek-v4.1-flash')
    f.work(ds)
    const state = await f.service.state()
    const primary = (state.companions ?? []).find(c => c.primary)
    expect(primary?.sessionId).toBe(ds.id)
    expect(primary?.petId).toBe('whale-fish')
    expect(state.companions).toHaveLength(1)
    expect(state.pet.id).toBe(primary?.petId)
  })

  it('keeps the subagent hidden and gives the parent its own vendor pet', async () => {
    const f = setup()
    await f.service.setConfig({ multiPetEnabled: true, perSessionModels: true })
    const parent = f.session('s-parent', 'gpt-5')
    const child = { ...f.session('s-child', 'claude-sonnet-4'), header: { origin: 'subagent' } }
    f.work(parent)
    f.work(child)
    const parentState = await f.service.state('s-parent')
    // A background child is not drawn, and the parent keeps its own character.
    expect(parentState.companions?.some(c => c.sessionId === 's-child')).toBe(false)
    expect(parentState.companions?.find(c => c.primary)?.petId).toBe('chatgpt')
  })
})

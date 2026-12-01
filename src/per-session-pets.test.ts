import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Context } from '@deepseek-ai/cordis'
import { PetService } from './service.ts'
import { loadPetRegistry, petPackageRoot } from './registry.ts'

/**
 * S3 end-to-end: a conversation's model decides which character it draws.
 * Exercised through the real service so the ledger, registry and view all
 * participate.
 */
function setup() {
  const ctx = new Context()
  const dir = mkdtempSync(join(tmpdir(), 'dsh-pet-s3-'))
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
  it('draws each conversation with the character its model maps to', async () => {
    const f = setup()
    await f.service.setConfig({ multiPetEnabled: true, perSessionModels: true })
    const gem = f.session('s-gem', 'gemini-2.5-pro')
    const claude = f.session('s-claude', 'claude-sonnet-4')
    const ds = f.session('s-ds', 'deepseek-v4.1-flash')
    for (const s of [gem, claude, ds]) f.work(s)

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
    // The desktop overlay polls /api/pet/state with no current session. The
    // primary companion then has sessionId '', and resolving the pet against ''
    // found no activity record, so it fell back to the global pick while a
    // second companion for the SAME conversation drew the mapped character.
    const f = setup()
    await f.service.setPetId('chatgpt')
    await f.service.setConfig({ multiPetEnabled: true, perSessionModels: true })
    const ds = f.session('s-ds', 'deepseek-v4.1-flash')
    f.work(ds)
    const state = await f.service.state()
    const primary = (state.companions ?? []).find(c => c.primary)
    expect(primary?.sessionId).toBe('')
    expect(primary?.petId).toBe('whale-fish')
    // And it must agree with the secondary companion for that same session.
    const secondary = (state.companions ?? []).find(c => c.sessionId === 's-ds')
    expect(secondary?.petId).toBe(primary?.petId)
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

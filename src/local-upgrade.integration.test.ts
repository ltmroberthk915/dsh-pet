import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer, request as httpRequest } from 'node:http'
import { mkdtempSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Context } from '@deepseek-ai/cordis'
import { PetService } from './service.ts'
import { makePetRoutes } from './routes.ts'
import { loadPetRegistry, petPackageRoot, SINGLE_PET_IDS } from './registry.ts'
import { loadPetPersist } from './persist.ts'

describe('installed desktop plugin integration', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-pet-upgrade-'))
  const ctx = new Context()
  const registry = loadPetRegistry({ packageRoot: petPackageRoot(import.meta.url), petsDir: '', dshPetsDir: '' })
  const service = new PetService(ctx, { registry, persistDir: dir })
  const routes = makePetRoutes({ service, ctx })
  let base = ''
  const server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname
    const route = routes.find(r => r.kind === 'exact' ? r.path === path : path.startsWith(r.path))
    if (route) void route.handler(req, res)
    else { res.writeHead(404); res.end() }
  })
  beforeAll(async () => { await new Promise<void>(resolve => server.listen(0,'127.0.0.1',resolve)); base='http://127.0.0.1:'+(server.address() as any).port })
  afterAll(async () => { await new Promise<void>(resolve => server.close(()=>resolve())) })
  it('loads the four shipped assets without reading custom user pets', () => {
    expect(registry.entries.map(p=>p.id)).toEqual(expect.arrayContaining(['blue-throated-bee-eater','ouo-neko','whale-girl','whale-girl-refined']))
    // The multi-pet registry ships its own assets, so its default is the
    // refined whale. DEFAULT_PET_ID used to name a bare 'whale-girl' that has no
    // asset directory; that fallback only appeared to work because the next
    // candidate happened to be the same character.
    expect(registry.defaultEntry().id).toBe('whale-girl-refined')
  })
  it('curated deployment exposes the whale and every AI sister, and serves decorations', () => {
    const single = loadPetRegistry({ packageRoot: petPackageRoot(import.meta.url), singlePet: true, petsDir: '', dshPetsDir: '' })
    expect(single.entries.map(p=>p.id).sort()).toEqual(SINGLE_PET_IDS.map(name => name === 'whale-refined' ? 'whale-girl-refined' : name).sort())
    expect(single.byId('gemini')).toBeDefined()
    expect(single.byId('claude')).toBeDefined()
    expect(single.defaultEntry().id).toBe('whale-girl-refined')
    expect(single.decorations?.length).toBeGreaterThan(0)
  })
  it('persists FPS, Tick and desktop settings through the real route', async () => {
    const patch={animationFps:24,animationMode:'tick',animationTickSlope:0.1,animationTickIntercept:4,animationRunFpsFloor:8,animationRunFpsCeiling:24,desktopEnabled:true,bubbleScale:1.2,companionMode:false,sharedPlayback:true}
    const r=await fetch(base+'/api/pet/set-config',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(patch)})
    expect(r.status).toBe(200)
    expect((await r.json() as any).display).toMatchObject(patch)
    expect(JSON.parse(readFileSync(join(dir,'pet.json'),'utf8')).display).toMatchObject(patch)
  })
  it('loads compact picker choices and resolves only the requested full manifest', async () => {
    const choices = await (await fetch(base + '/api/pet/pets?summary=1')).json()
    expect(choices).toHaveLength(registry.entries.length)
    for (const choice of choices) {
      expect(choice.displayName).toBeTruthy()
      expect(choice.frames2d).toBeUndefined()
      expect(choice.gameplay).toBeUndefined()
    }
    const role = await (await fetch(base + '/api/pet/pets?id=gemini')).json()
    expect(role).toHaveLength(1)
    expect(role[0].id).toBe('gemini')
    expect(role[0].frames2d.tracks.idle).toBeDefined()
    expect(await (await fetch(base + '/api/pet/pets?id=missing-character')).json()).toEqual([])
  })
  it('defaults hover panels off and persists both switch positions across reload', async () => {
    expect(service.display().hoverPanelEnabled).toBe(false)
    for (const enabled of [true, false]) {
      const response = await fetch(base + '/api/pet/set-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hoverPanelEnabled: enabled }) })
      expect(response.status).toBe(200)
      expect((await response.json()).display.hoverPanelEnabled).toBe(enabled)
      expect(loadPetPersist(dir).display.hoverPanelEnabled).toBe(enabled)
    }
    const response = await fetch(base + '/api/pet/set-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hoverPanelEnabled: 'true' }) })
    expect(response.status).toBe(400)
    expect(service.display().hoverPanelEnabled).toBe(false)
  })
  it('persists uncapped running, an optional cap and independent other-action FPS through the API', async () => {
    for (const limit of [30, 0]) {
      const patch = { animationFps: 294, animationRunFpsLimit: limit, animationActionFps: 144 }
      const response = await fetch(base + '/api/pet/set-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) })
      expect(response.status).toBe(200)
      expect((await response.json()).display).toMatchObject(patch)
      expect(loadPetPersist(dir).display).toMatchObject(patch)
      expect(loadPetPersist(dir).sharedMotion).toMatchObject(patch)
    }
    for (const value of [-1, .5, '60', null]) {
      for (const key of ['animationRunFpsLimit', 'animationActionFps']) {
        const response = await fetch(base + '/api/pet/set-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ [key]: value }) })
        expect(response.status).toBe(400)
      }
    }
    await service.setConfig({ animationFps: 24, animationRunFpsLimit: 0, animationActionFps: 0 })
  })
  it('rejects malformed JSON, non-JSON writes and invalid numeric settings', async () => {
    for(const [body,contentType,status] of [['{','application/json',400],['[]','application/json',400],['{}','text/plain',415],['{"animationFps":"60"}','application/json',400],['{"animationMode":"fast"}','application/json',400],['{"animationFps":1e400}','application/json',400]] as const) {
      const r=await fetch(base+'/api/pet/set-config',{method:'POST',headers:{'content-type':contentType},body})
      expect(r.status,body).toBe(status)
    }
    expect((await service.state()).display.animationFps).toBe(24)
  })
  it('blocks cross-origin writes while still accepting trusted desktop requests', async () => {
    const r=await fetch(base+'/api/pet/set-config',{method:'POST',headers:{'content-type':'application/json',origin:'https://evil.example'},body:'{"size":900}'})
    expect(r.status).toBe(403)
    expect((await service.state()).display.size).not.toBe(900)
  })
  it('rejects invalid linear parameters without changing saved settings', async () => {
    const before = service.display()
    for (const patch of [{ animationTickSlope: 0 }, { animationTickSlope: -1 }, { animationTickSlope: '0.2' },
      { animationTickSlope: 61 }, { animationTickIntercept: -61 }, { animationTickIntercept: 61 }, { animationTickIntercept: null }]) {
      const r = await fetch(base + '/api/pet/set-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) })
      expect(r.status).toBe(400)
      expect(service.display()).toEqual(before)
    }
  })
  it('serves pet media with no-sniff, blocks path escapes, and never serves host files', async () => {
    const r=await fetch(base+'/pet/whale-girl/spritesheet.webp')
    expect(r.status).toBe(200);expect(r.headers.get('x-content-type-options')).toBe('nosniff')
    const status=await new Promise<number>((resolve,reject)=>{
      httpRequest(base+'/pet/whale-girl/%2e%2e%2f%2e%2e%2fpet.json',r=>{r.resume();resolve(r.statusCode!)}).on('error',reject).end()
    })
    expect([403,404]).toContain(status)
  })
  it('serves every AI sister frame over the real asset route', async () => {
    // The renderer fetches each frame by its browser URL, so a manifest that
    // validates can still ship a pet that cannot paint. Walk one full track per
    // sister plus its manifest and confirm the bytes come back with an image
    // content type.
    const roster = JSON.parse(readFileSync(new URL('../docs/ai-sisters-roster.json', import.meta.url), 'utf8')) as {
      id: string
    }[]
    expect(roster).toHaveLength(16)
    for (const { id } of roster) {
      const entry = registry.byId(id)
      expect(entry, id).toBeDefined()
      const idle = entry!.frames2d!.tracks.idle!
      expect(idle.frames.length, id).toBeGreaterThan(0)
      for (const url of [entry!.manifestUrl, idle.frames[0]!, idle.frames[idle.frames.length - 1]!]) {
        const response = await fetch(base + url)
        expect(response.status, `${id} ${url}`).toBe(200)
        expect(response.headers.get('content-type'), `${id} ${url}`).toMatch(/image\/webp|application\/json/)
        const bytes = (await response.arrayBuffer()).byteLength
        expect(bytes, `${id} ${url}`).toBeGreaterThan(0)
      }
      // Every declared frame must be inside the served allow-list, or the
      // route would 404 mid-animation. Resolved track frames are full
      // '/pet/<id>/<rel>' URLs; servable holds the manifest-relative paths.
      const prefix = '/pet/' + encodeURIComponent(id) + '/'
      for (const [track, definition] of Object.entries(entry!.frames2d!.tracks)) {
        expect(definition.frames.length, `${id}:${track}`).toBeGreaterThan(0)
        for (const frame of definition.frames) {
          expect(frame.startsWith(prefix), `${id}:${track} ${frame}`).toBe(true)
          expect(entry!.servable, `${id}:${track} ${frame}`).toContain(frame.slice(prefix.length))
        }
      }
    }
  })
  it('takes Tick readings from the same sessionStats projection as the selected session footer', async () => {
    const selected={id:'selected'};const background={id:'background'}
    ctx.provide('sessions',{get:(id:string)=>id==='selected'?selected:background})
    ctx.provide('sessionProjections',{stateOf:(session:unknown,key:string)=>{
      expect(key).toBe('sessionStats')
      return session===selected?{decodeTokens:2640,decodeMs:10000}:{decodeTokens:100,decodeMs:10000}
    }})
    expect((await service.state('selected')).performance).toEqual({source:'sessionStats',tokensPerSecond:264,sessionId:'selected'})
    expect((await service.state('background')).performance?.tokensPerSecond).toBe(10)
  })
  it('distinguishes thinking, file writes and commands through real session events', async () => {
    await service.setPetId('whale-girl-refined')
    const session = { id: 'mapping', header: {} } as any
    const event = (type: string, data: any) => ctx.emit('session/event', session, { type, data } as any)
    let attempt = 0
    const stream = (type: string) => {
      ctx.emit('agent/assistant-stream', { agent: { session }, frame: { type: 'start', attemptId: 'mapping-' + ++attempt, revision: 1 } } as any)
      ctx.emit('agent/assistant-stream', { agent: { session }, frame: { type: 'chunk', attemptId: 'mapping-' + attempt, revision: 2, chunk: { type, text: 'x' } } } as any)
    }
    stream('reasoning-delta')
    expect((await service.state()).animation).toBe('running-right')
    ctx.emit('agent/assistant-stream', { agent: { session }, frame: { type: 'end', attemptId: 'mapping-1', revision: 3 } } as any)
    event('tool/call', { callId: 'cmd', name: 'exec_command', arguments: '{"command":"echo test"}' })
    expect((await service.state()).animation).toBe('running')
    event('tool/call', { callId: 'write', name: 'write_file', arguments: '{"path":"sample.txt"}' })
    expect((await service.state()).animation).toBe('running-left')
    expect((await service.state()).generation).toBeUndefined()
    event('tool/result', { message: { toolCallId: 'write' } })
    expect((await service.state()).animation).toBe('running')
    event('tool/result', { message: { toolCallId: 'cmd' } })
    expect((await service.state()).animation).toBe('review')
    stream('text-delta')
    expect((await service.state()).animation).toBe('running-right')
    event('turn/end', { reason: { kind: 'aborted' }, turn: 1 })
    expect((await service.state()).animation).toBe('idle')
    expect(registry.byId('whale-girl-refined')!.sequences?.idle).toEqual(['idle', 'running', 'idle', 'running', 'idle'])
  })
  it('keeps other characters mappings and restores their own speeds after switching and restarting', async () => {
    await service.setConfig({ sharedPlayback: false })
    await service.setPetId('whale-girl')
    await service.setConfig({ animationMode: 'fixed', animationFps: 8, animationTickSlope: 0.1, animationTickIntercept: 4 })
    await service.setPetId('whale-girl-refined')
    await service.setConfig({ animationMode: 'tick', animationFps: 24, animationTickSlope: 0.2, animationTickIntercept: -5 })
    await service.setPetId('whale-girl')
    expect(service.display()).toMatchObject({ animationMode: 'fixed', animationFps: 8, animationTickSlope: 0.1, animationTickIntercept: 4 })
    const session = { id: 'other-pet', header: {} } as any
    ctx.emit('agent/assistant-stream', { agent: { session }, frame: { type: 'chunk', chunk: { type: 'reasoning-delta', text: 'x' } } } as any)
    expect((await service.state()).animation).toBe('running')
    ctx.emit('agent/assistant-stream', { agent: { session }, frame: { type: 'chunk', chunk: { type: 'finish', reason: { kind: 'stop' } } } } as any)
    ctx.emit('session/event', session, { type: 'tool/call', data: { callId: 'other', name: 'powershell', arguments: '{}' } } as any)
    expect((await service.state()).animation).toBe('running-right')
    await service.setPetId('whale-girl-refined')
    expect(service.display()).toMatchObject({ animationMode: 'tick', animationFps: 24, animationTickSlope: 0.2, animationTickIntercept: -5 })
    const reloaded = new PetService(new Context(), { registry, persistDir: dir })
    expect(reloaded.display()).toMatchObject({ animationMode: 'tick', animationFps: 24, animationTickSlope: 0.2, animationTickIntercept: -5 })
    await reloaded.setPetId('whale-girl')
    expect(reloaded.display()).toMatchObject({ animationMode: 'fixed', animationFps: 8, animationTickSlope: 0.1, animationTickIntercept: 4 })
  })
  it('rejects a settings form saved after switching to another character', async () => {
    await service.setPetId('whale-girl-refined')
    const before = service.display()
    const r = await fetch(base + '/api/pet/set-config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ petId: 'whale-girl', animationFps: 60 }) })
    expect(r.status).toBe(400)
    expect(service.display()).toEqual(before)
  })
})

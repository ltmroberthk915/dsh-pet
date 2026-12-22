import { expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadPetRegistry, PET_ROW_ORDER, petPackageRoot, SINGLE_PET_IDS } from './registry.ts'
import { imageDimensions } from './image-dimensions.ts'
import { compactAtlas } from './client/compact-atlas.generated.ts'
import { companionFramePose, whaleFramePose } from './client/whale-stability.ts'

it('ships the whale and every AI sister as one curated companion set', () => {
  const root = petPackageRoot(import.meta.url)
  const registry = loadPetRegistry({ packageRoot:root, singlePet:true, petsDir:'', dshPetsDir:'' })
  expect(registry.warnings).toEqual([])
  // The curated deployment carries the refined whale plus the sixteen
  // model-mapped AI sisters. The whale keeps its own entry and stays
  // selectable; it is no longer the only companion.
  const expectedIds = SINGLE_PET_IDS.map(name => name === 'whale-refined' ? 'whale-girl-refined' : name).sort()
  expect(registry.entries.map(entry=>entry.id).sort()).toEqual(expectedIds)
  expect(registry.entries).toHaveLength(SINGLE_PET_IDS.length)
  for (const id of ['whale-girl-refined', 'blue-whale-business', 'gemini', 'claude', 'chatgpt', 'whale-fish']) {
    expect(registry.byId(id), id).toBeDefined()
  }
  // The whale remains the default until the per-model default lands.
  expect(registry.defaultEntry().id).toBe('whale-girl-refined')
  for (const pet of registry.entries) {
    expect(pet.frameDensity, pet.id).toBe(1)
    for (const path of pet.servable) expect(existsSync(join(pet.dir,path)),pet.id+':'+path).toBe(true)
  }
  const business = registry.byId('blue-whale-business')!
  expect(business.rows).toEqual([8,8,8,8,8,8,8,8,8])
  expect(imageDimensions(readFileSync(join(business.dir,'spritesheet.webp')))).toEqual({width:1536,height:1152})
  const whale = registry.byId('whale-girl-refined')!
  expect(whale.columns).toBe(32)
  expect(whale.compactPalettes).toBe(true)
  expect(compactAtlas.frames[0]![0]).toBe(0)
  for (const palette of ['ds','gpt','claude','glm','kimi']) {
    const path = 'compact/' + palette + '.png'
    expect(whale.servable).toContain(path)
    expect(imageDimensions(readFileSync(join(whale.dir,path)))).toEqual({
      width: compactAtlas.columns * whale.cell.width,
      height: compactAtlas.rows * whale.cell.height,
    })
  }
  expect(whale.rows.reduce((sum,count)=>sum+count,0)).toBe(252)
  expect(whale.tracks.idle.durations[0]).toBeGreaterThanOrEqual(4000)
  expect(whale.tracks.idle.durations.reduce((a,b)=>a+b,0)).toBeGreaterThanOrEqual(4800)
  for (const animation of PET_ROW_ORDER) {
    // The refined girl still uses one drawing cohort. The business whale has
    // a separately registered and light-matched pose for every in-between.
    expect(new Set(whale.tracks[animation].frames.map(frame=>frame%2)).size).toBe(1)
    const businessTrack = business.tracks[animation]
    expect([...businessTrack.frames].sort()).toEqual([0,1,2,3,4,5,6,7])
    const cycle = animation.startsWith('running-') ? 1280 : animation === 'waving' ? 1400
      : animation === 'jumping' || animation === 'failed' ? 1300 : 4000
    expect(businessTrack.durations.reduce((a,b)=>a+b,0)).toBe(cycle)
    for (const frame of whale.tracks[animation].frames) {
      const slot = compactAtlas.frames[PET_ROW_ORDER.indexOf(animation)]![frame]!
      expect(slot).toBeGreaterThanOrEqual(0)
      expect(slot).toBeLessThan(compactAtlas.columns * compactAtlas.rows)
      expect(whaleFramePose(animation,frame,32).scale).toBe(1)
      expect(whaleFramePose(animation,frame,32).planted).toBe(false)
    }
    for (const frame of businessTrack.frames) {
      const pose = companionFramePose(business.id,animation,frame)
      expect(pose.scale).toBeGreaterThanOrEqual(.95)
      expect(pose.scale).toBeLessThanOrEqual(1.085)
      expect(Math.abs(pose.brightness-1)).toBeLessThan(.061)
      if (animation === 'running-right') {
        const left = companionFramePose(business.id,'running-left',frame)
        expect(left).toEqual({...pose,offsetX:-pose.offsetX,angle:-pose.angle})
      }
    }
  }
  expect(business.voice?.overrides.whispers?.categories?.thinking).toEqual([])
})

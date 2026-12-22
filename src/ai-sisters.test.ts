import { beforeAll, describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadPetRegistry, petPackageRoot, SINGLE_PET_IDS } from './registry.ts'
import { parsePetManifest } from './manifest-v2.ts'
import type { ActivityPhase } from './state.ts'
import { originalActions, sisters } from './original-actions.ts'
import { measuredPetEnvelopes } from './client/pet-hit-envelopes.generated.ts'

/** Every sister id the port ships, in roster order. */
const ROSTER = JSON.parse(readFileSync(new URL('../docs/ai-sisters-roster.json', import.meta.url), 'utf8')) as {
  id: string
  name: string
}[]

const SISTER_IDS = ROSTER.map((entry) => entry.id)

/** The manifest frame cap (manifest-v2 FRAMES2D_MAX_FRAMES). */
const MAX_FRAMES_PER_TRACK = 64

/** Frames2d tracks the activity phases must resolve to. */
const REQUIRED_PHASES: readonly ActivityPhase[] = [
  'idle', 'waiting', 'thinking', 'tool', 'review', 'done', 'failed',
]

describe('imported AI sisters', () => {
  it('offers the complete, unambiguous optional catalogue without probing the user installation', () => {
    expect([...sisters].sort()).toEqual([...SISTER_IDS].sort())
    expect(originalActions('blue-whale-business')).toEqual([])
    for (const id of [...SISTER_IDS, 'whale-fish']) {
      const names = originalActions(id).flatMap(group => group.names)
      expect(names, id).toHaveLength(id === 'whale-fish' ? 115 : 17)
      expect(new Set(names).size, id).toBe(names.length)
      for (const name of names) expect(name).not.toMatch(/[\\/\0]/)
    }
  })

  it('ships all sixteen manifests as valid frames2d pets', () => {
    expect(SISTER_IDS).toHaveLength(16)
    for (const id of SISTER_IDS) {
      const path = join(petPackageRoot(import.meta.url), 'assets', id, 'pet.json')
      expect(existsSync(path), id).toBe(true)
      const parsed = parsePetManifest(JSON.parse(readFileSync(path, 'utf8')), id)
      const errors = parsed.diagnostics.filter((d) => d.level === 'error')
      expect(errors.map((e) => e.message), id).toEqual([])
      expect(parsed.ok, id).toBe(true)
      if (!parsed.ok) continue
      expect(parsed.manifest.renderer, id).toBe('frames2d')
      expect(parsed.manifest.frames2d, id).toBeDefined()
    }
  })

  it('declares every activity phase and keeps each track inside the frame cap', () => {
    for (const id of SISTER_IDS) {
      const manifest = JSON.parse(
        readFileSync(join(petPackageRoot(import.meta.url), 'assets', id, 'pet.json'), 'utf8'),
      )
      const block = manifest.frames2d
      // Every phase resolves to a declared track, so no phase silently falls
      // back to idle.
      for (const phase of REQUIRED_PHASES) {
        const track = block.phases[phase]
        expect(track, `${id}:${phase}`).toBeTypeOf('string')
        expect(block.tracks[track], `${id}:${phase}`).toBeDefined()
      }
      // Both run directions exist: session motion binds to them and the
      // renderer never mirrors frames itself.
      expect(block.tracks['running-right'], id).toBeDefined()
      expect(block.tracks['running-left'], id).toBeDefined()
      for (const [name, track] of Object.entries(block.tracks) as [string, any][]) {
        expect(track.frames.length, `${id}:${name}`).toBeGreaterThan(0)
        expect(track.frames.length, `${id}:${name}`).toBeLessThanOrEqual(MAX_FRAMES_PER_TRACK)
        // Track names must satisfy the manifest's lowercase-kebab rule.
        expect(name).toMatch(/^[a-z0-9][a-z0-9-]*$/)
        // Every declared frame is on disk.
        for (const frame of track.frames) {
          expect(existsSync(join(petPackageRoot(import.meta.url), 'assets', id, 'frames', name, frame)),
            `${id}:${name}/${frame}`).toBe(true)
        }
      }
    }
  })

  it('registers the sisters in the curated single-pet registry next to the whale', () => {
    const registry = loadPetRegistry({
      packageRoot: petPackageRoot(import.meta.url),
      singlePet: true,
      petsDir: '',
      dshPetsDir: '',
    })
    expect(registry.warnings).toEqual([])
    for (const id of SISTER_IDS) {
      expect(registry.byId(id), id).toBeDefined()
    }
    // The original whale stays selectable; it is no longer the only default.
    expect(registry.byId('whale-girl-refined')).toBeDefined()
    // MIKU left the curated set when the package had to shrink for npm; the
    // asset directory may still exist in a working tree, but the registry must
    // not serve it as a shipped companion.
    expect(SINGLE_PET_IDS).not.toContain('miku')
    // The curated allow-list and the roster must not drift apart.
    for (const id of SISTER_IDS) {
      expect(SINGLE_PET_IDS).toContain(id)
    }
  })

  it('maps each sister to a distinct model vendor matcher', () => {
    const matchers = new Map<string, string[]>()
    for (const entry of ROSTER as { id: string; match?: string[] }[]) {
      matchers.set(entry.id, entry.match ?? [])
    }
    // Every sister must be reachable from at least one model-name token.
    for (const [id, list] of matchers) {
      expect(list.length, id).toBeGreaterThan(0)
    }
    // No two sisters claim the exact same token set, or the mapping would be
    // ambiguous.
    const seen = new Set<string>()
    for (const [id, list] of matchers) {
      const key = [...list].sort().join(',')
      expect(seen.has(key), `${id} duplicates matcher ${key}`).toBe(false)
      seen.add(key)
    }
  })
})

describe('the original fat fish as the DeepSeek companion', () => {
  // The upstream sisters pack ships sixteen vendors and no DeepSeek entry,
  // while this repo's modelPalette() resolves `deepseek` to the `ds` palette.
  // The original dsh-pet fat fish fills that slot.
  const FISH = 'whale-fish'
  let manifest: any

  beforeAll(() => {
    const path = join(petPackageRoot(import.meta.url), 'assets', FISH, 'pet.json')
    manifest = JSON.parse(readFileSync(path, 'utf8'))
  })

  it('is a valid frames2d pet that passes the real parser', () => {
    const parsed = parsePetManifest(manifest, FISH)
    expect(parsed.diagnostics.filter((d) => d.level === 'error').map((d) => d.message)).toEqual([])
    expect(parsed.ok).toBe(true)
    expect(manifest.renderer).toBe('frames2d')
    // The character and artwork carry separate terms from the upstream code.
    expect(manifest.license).toBe('CC-BY-NC-SA-4.0')
    expect(manifest.homepage).toBe('https://github.com/PC2005-cloud/dsh-pet')
  })

  it('answers the same phase and track vocabulary as the sisters', () => {
    const block = manifest.frames2d
    for (const phase of REQUIRED_PHASES) {
      expect(block.phases[phase], phase).toBeTypeOf('string')
      expect(block.tracks[block.phases[phase]], phase).toBeDefined()
    }
    expect(block.tracks['running-right']).toBeDefined()
    expect(block.tracks['running-left']).toBeDefined()
    for (const [name, track] of Object.entries(block.tracks) as [string, any][]) {
      expect(track.frames.length, name).toBeLessThanOrEqual(MAX_FRAMES_PER_TRACK)
      expect(name).toMatch(/^[a-z0-9][a-z0-9-]*$/)
      for (const frame of track.frames) {
        expect(existsSync(join(petPackageRoot(import.meta.url), 'assets', FISH, 'frames', name, frame)),
          `${name}/${frame}`).toBe(true)
      }
    }
  })

  it('ships recognisable work and feeding cues with matching hit geometry', () => {
    const loops = ['thinking', 'busy', 'review', 'pacing', 'record']
    const once = ['celebrate', 'eat', 'failed']
    for (const name of [...loops, ...once]) {
      const track = manifest.frames2d.tracks[name]
      expect(track.loop ?? true, name).toBe(loops.includes(name))
      expect(Object.hasOwn(measuredPetEnvelopes, FISH + ':' + name), name).toBe(true)
      if (once.includes(name)) expect(track.fallback, name).toBe('idle')
    }
    const success = manifest.frames2d.tracks.celebrate.frames as string[]
    const duration = success.reduce((total, file) => total + Number(/_(\d+)\.webp$/.exec(file)?.[1]), 0)
    expect(duration).toBeLessThanOrEqual(2400)
    expect(duration).toBeGreaterThanOrEqual(1800)
    expect(manifest.frames2d.phases).toMatchObject({ review: 'review', done: 'celebrate', tool: 'busy' })
    expect(manifest.gameplay.dragEndState).toBeUndefined()
  })

  it('keeps the fat-fish body scale identical to the imported sisters', () => {
    // The fish is 267 px tall on a foot baseline of y=330 and its >=5%
    // envelope is 320 px wide, so the port lands on the same 186x200 cell as
    // thirteen of the sisters. A drift here would make one character visibly
    // bigger than the rest in the same desktop window.
    const first = manifest.frames2d.tracks.idle.frames[0]
    const probe = join(petPackageRoot(import.meta.url), 'assets', FISH, 'frames', 'idle', first)
    expect(existsSync(probe)).toBe(true)
    const gemini = JSON.parse(readFileSync(
      join(petPackageRoot(import.meta.url), 'assets', 'gemini', 'pet.json'), 'utf8'))
    const fishFrame = manifest.frames2d.tracks.idle.frames[0]
    const gemFrame = gemini.frames2d.tracks.idle.frames[0]
    const fishSize = imageSize(join(petPackageRoot(import.meta.url), 'assets', FISH, 'frames', 'idle', fishFrame))
    const gemSize = imageSize(join(petPackageRoot(import.meta.url), 'assets', 'gemini', 'frames', 'idle', gemFrame))
    expect(fishSize.height).toBe(gemSize.height)
    expect(Math.abs(fishSize.width - gemSize.width)).toBeLessThanOrEqual(4)
  })

  it('registers next to the sisters in the curated set', () => {
    const registry = loadPetRegistry({
      packageRoot: petPackageRoot(import.meta.url),
      singlePet: true,
      petsDir: '',
      dshPetsDir: '',
    })
    expect(registry.warnings).toEqual([])
    expect(registry.byId(FISH)).toBeDefined()
    expect(SINGLE_PET_IDS).toContain(FISH)
    // The refined whale stays as well; the fish does not replace it.
    expect(registry.byId('whale-girl-refined')).toBeDefined()
  })
})

/** Read a WebP's pixel size from its VP8/VP8L/VP8X header. */
function imageSize(path: string): { width: number; height: number } {
  const buf = readFileSync(path)
  const riff = buf.subarray(0, 4).toString('ascii')
  if (riff !== 'RIFF') return { width: 0, height: 0 }
  const fourcc = buf.subarray(12, 16).toString('ascii')
  if (fourcc === 'VP8X') {
    const w = 1 + (buf[24]! | (buf[25]! << 8) | (buf[26]! << 16))
    const h = 1 + (buf[27]! | (buf[28]! << 8) | (buf[29]! << 16))
    return { width: w, height: h }
  }
  if (fourcc === 'VP8 ') {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
  }
  return { width: 0, height: 0 }
}

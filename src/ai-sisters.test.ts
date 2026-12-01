import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadPetRegistry, petPackageRoot, SINGLE_PET_IDS } from './registry.ts'
import { parsePetManifest } from './manifest-v2.ts'
import type { ActivityPhase } from './state.ts'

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
    expect(registry.byId('miku')).toBeDefined()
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

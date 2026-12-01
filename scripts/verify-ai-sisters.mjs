/** Validate every imported sister against the real manifest parser + registry.
 *
 * The package is bundled into lib/index.js, so there is no standalone
 * lib/manifest-v2.js to import. Run this through vitest instead:
 *   node node_modules/vitest/vitest.mjs run src/ai-sisters.test.ts
 * This file stays as a quick fixture auditor for the on-disk frame sets.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const roster = JSON.parse(readFileSync('docs/ai-sisters-roster.json', 'utf8'))

let failed = 0
const summary = []
for (const entry of roster) {
  const dir = join('assets', entry.id)
  const manifestPath = join(dir, 'pet.json')
  if (!existsSync(manifestPath)) {
    console.error(`MISSING ${entry.id}: no pet.json`)
    failed++
    continue
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const tracks = manifest.frames2d?.tracks ?? {}

  let declared = 0
  let missing = 0
  const oversize = []
  for (const [name, track] of Object.entries(tracks)) {
    const frames = track.frames ?? []
    if (frames.length > 64) oversize.push(`${name}:${frames.length}`)
    for (const frame of frames) {
      declared++
      if (!existsSync(join(dir, 'frames', name, frame))) {
        missing++
        if (missing <= 3) console.error(`  ${entry.id}: missing frames/${name}/${frame}`)
      }
    }
  }

  const trackDirs = readdirSync(join(dir, 'frames'), { withFileTypes: true }).filter((d) => d.isDirectory())
  const onDisk = trackDirs.reduce((sum, d) => sum + readdirSync(join(dir, 'frames', d.name)).length, 0)
  const orphanDirs = trackDirs.filter((d) => tracks[d.name] === undefined).map((d) => d.name)

  const status = missing > 0 || oversize.length > 0 || orphanDirs.length > 0 ? 'FAIL' : 'ok'
  if (status === 'FAIL') failed++
  summary.push({ id: entry.id, status, declared, onDisk, missing, trackCount: trackDirs.length })
  console.log(
    `${status.padEnd(4)} ${entry.id.padEnd(14)} tracks=${String(trackDirs.length).padStart(2)} ` +
    `frames=${String(declared).padStart(4)} onDisk=${String(onDisk).padStart(4)} missing=${missing}` +
    (oversize.length ? ` OVER64=${oversize.join(',')}` : '') +
    (orphanDirs.length ? ` ORPHAN=${orphanDirs.join(',')}` : ''),
  )
}

const totalFrames = summary.reduce((s, r) => s + r.declared, 0)
console.log(`\n${summary.length} sisters, ${totalFrames} declared frames, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)

// The isolated desktop window refuses to launch when the payload checksums do
// not match the files on disk. `loadPayload()` is on the companion-host startup
// path, so a stale seal does not degrade gracefully — the pet window silently
// never appears, which is exactly how 1.7.0 shipped. This test runs the same
// check the host runs, so a build that rewrites desktop/overlay.js without
// resealing bridge-manifest.json fails here instead of on a user's desktop.
import { expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { petPackageRoot } from './registry.ts'

const require = createRequire(import.meta.url)

it('seals every desktop payload file with a matching checksum', () => {
  const root = petPackageRoot(import.meta.url)
  const { loadPayload } = require(join(root, 'desktop/archive-support.cjs'))
  // Throws 'Desktop file checksum mismatch: <name>' on a stale entry.
  const payload = loadPayload(root)
  expect(payload.manifest.version).toBe(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version)
})

it('lists every runtime file the desktop window needs', () => {
  const root = petPackageRoot(import.meta.url)
  const { loadPayload, runtimeFiles } = require(join(root, 'desktop/archive-support.cjs'))
  const { manifest } = loadPayload(root)
  // A missing entry is as fatal as a wrong one: loadPayload requires all of
  // runtimeFiles to be present before it returns.
  for (const name of runtimeFiles) expect(manifest.files[name], name).toMatch(/^[0-9a-f]{64}$/)
})

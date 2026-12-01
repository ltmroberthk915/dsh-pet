#!/usr/bin/env node
/**
 * Fetch the four upstream `dsh-pet-ai-sisters` asset packs (npm dist tarballs),
 * verify each against the SHA-512 pinned in the upstream `src/asset-packs.mjs`,
 * and extract them into a raw-source staging directory.
 *
 * The upstream npm bundle only ships config + avatar; the 272 `.webm` clips live
 * in these four `@linyucion/dsh-pet-ai-sisters-pack-<n>` tarballs. We never ship
 * those files ourselves — they are only the input to
 * `scripts/import-ai-sisters.py`, which re-encodes them into frames2d WebP.
 *
 * Usage:
 *   node scripts/fetch-ai-sisters-packs.mjs [--out <dir>] [--force]
 *
 * Defaults to `<repo>/artwork/ai-sisters-src` (git-ignored raw-source area).
 */

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(HERE, '..')

/** Mirrors upstream `src/asset-packs.mjs` v1.0.0, verified 2026-12-01. */
const ASSET_PACKS = [
  {
    id: 1,
    pkg: '@linyucion/dsh-pet-ai-sisters-pack-1',
    version: '1.0.0',
    sisters: ['gemini', 'kimi', 'chatgpt', 'claude'],
    sha512Hex:
      'c74b6c824b4988f3991d7c449652b6c9afb8726923bdd4b0d29d9ed313c0b32b4ea7c3c34e6698cbbc903ea38c87065e049f0f8b89f9cc550f021a973e825824',
    urls: [
      'https://registry.npmmirror.com/@linyucion/dsh-pet-ai-sisters-pack-1/-/dsh-pet-ai-sisters-pack-1-1.0.0.tgz',
      'https://registry.npmjs.org/@linyucion/dsh-pet-ai-sisters-pack-1/-/dsh-pet-ai-sisters-pack-1-1.0.0.tgz',
    ],
  },
  {
    id: 2,
    pkg: '@linyucion/dsh-pet-ai-sisters-pack-2',
    version: '1.0.0',
    sisters: ['grok', 'qwen', 'glm', 'doubao'],
    sha512Hex:
      '3113432b30ab343a2cdba3fb36ad67707c881392f7ce65d82b008f185bda8345fc5d870ad02230eede3177b867d9ab9fe2968e19c2ac7797e61b2206717e1f19',
    urls: [
      'https://registry.npmmirror.com/@linyucion/dsh-pet-ai-sisters-pack-2/-/dsh-pet-ai-sisters-pack-2-1.0.0.tgz',
      'https://registry.npmjs.org/@linyucion/dsh-pet-ai-sisters-pack-2/-/dsh-pet-ai-sisters-pack-2-1.0.0.tgz',
    ],
  },
  {
    id: 3,
    pkg: '@linyucion/dsh-pet-ai-sisters-pack-3',
    version: '1.0.0',
    sisters: ['claude-fish', 'claude-opus', 'qwq', 'yuanbao'],
    sha512Hex:
      '808ca5d90d88ec656fcbf44848969999e6ee9437906929ebe0da433dc7933d48cafdc83f055f1a9ac45c1f262cd797abe8e319a394cc6132b3d3229abc5d39f8',
    urls: [
      'https://registry.npmmirror.com/@linyucion/dsh-pet-ai-sisters-pack-3/-/dsh-pet-ai-sisters-pack-3-1.0.0.tgz',
      'https://registry.npmjs.org/@linyucion/dsh-pet-ai-sisters-pack-3/-/dsh-pet-ai-sisters-pack-3-1.0.0.tgz',
    ],
  },
  {
    id: 4,
    pkg: '@linyucion/dsh-pet-ai-sisters-pack-4',
    version: '1.0.0',
    sisters: ['nvidia', 'copilot', 'minimax', 'ernie'],
    sha512Hex:
      'ca7ea5dd372ee746b96c6e82a2261034ffb3c77870d902b22e0b7e140d75660cbb970ad9bc1e56e4077761d38b489d4b526906afa2def59de5fb3f295ea53b63',
    urls: [
      'https://registry.npmmirror.com/@linyucion/dsh-pet-ai-sisters-pack-4/-/dsh-pet-ai-sisters-pack-4-1.0.0.tgz',
      'https://registry.npmjs.org/@linyucion/dsh-pet-ai-sisters-pack-4/-/dsh-pet-ai-sisters-pack-4-1.0.0.tgz',
    ],
  },
]

function parseArgs(argv) {
  const out = { out: join(REPO_ROOT, 'artwork', 'ai-sisters-src'), force: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--out') out.out = resolve(argv[++i])
    else if (arg === '--force') out.force = true
    else if (arg === '--help' || arg === '-h') {
      console.log('node scripts/fetch-ai-sisters-packs.mjs [--out <dir>] [--force]')
      process.exit(0)
    } else throw new Error('unknown argument: ' + arg)
  }
  return out
}

async function fetchWithFallback(pack) {
  let lastErr
  for (const url of pack.urls) {
    try {
      process.stdout.write('  GET ' + url + '\n')
      const res = await fetch(url, {
        headers: { 'user-agent': 'dsh-pet-import-ai-sisters' },
        redirect: 'follow',
        signal: AbortSignal.timeout(180_000),
      })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length < 1024) throw new Error('suspiciously small body (' + buf.length + ' B)')
      return { buf, url }
    } catch (err) {
      lastErr = err
      process.stdout.write('  ! ' + (err instanceof Error ? err.message : String(err)) + '\n')
    }
  }
  throw lastErr ?? new Error('all mirrors failed for pack #' + pack.id)
}

function countFiles(root, ext) {
  let total = 0
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(dir, entry.name))
      else if (entry.name.endsWith(ext)) total++
    }
  }
  walk(root)
  return total
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const tarballDir = join(args.out, 'tarballs')
  const extractDir = join(args.out, 'pet')
  await mkdir(tarballDir, { recursive: true })
  await mkdir(extractDir, { recursive: true })

  const report = []
  for (const pack of ASSET_PACKS) {
    const tarball = join(tarballDir, 'pack-' + pack.id + '-' + pack.version + '.tgz')
    process.stdout.write('\n[pack #' + pack.id + '] ' + pack.pkg + '@' + pack.version + '\n')
    process.stdout.write('  sisters: ' + pack.sisters.join(', ') + '\n')

    let buf
    if (!args.force && existsSync(tarball)) {
      buf = await readFile(tarball)
      process.stdout.write('  cached ' + tarball + ' (' + (buf.length / 1048576).toFixed(1) + ' MB)\n')
    } else {
      const fetched = await fetchWithFallback(pack)
      buf = fetched.buf
      await writeFile(tarball, buf)
      process.stdout.write(
        '  saved ' + tarball + ' (' + (buf.length / 1048576).toFixed(1) + ' MB) from ' + fetched.url + '\n',
      )
    }

    const digest = createHash('sha512').update(buf).digest('hex')
    if (digest !== pack.sha512Hex) {
      throw new Error(
        'SHA-512 mismatch for pack #' + pack.id + '\n  expected ' + pack.sha512Hex + '\n  actual   ' + digest,
      )
    }
    process.stdout.write('  SHA-512 OK ' + digest.slice(0, 32) + '…\n')

    // npm tarballs wrap everything in `package/pet/<id>-animation`; stripping two
    // components lands `<id>-animation/` and `<id>-memes/` directly in extractDir.
    // The tarball's own package.json / README have too few components and are
    // skipped by tar, which is exactly what we want (they would collide anyway).
    execFileSync('tar', ['-xzf', tarball, '-C', extractDir, '--strip-components=2'], { stdio: 'inherit' })

    report.push({
      id: pack.id,
      pkg: pack.pkg,
      version: pack.version,
      sisters: pack.sisters,
      bytes: buf.length,
      sha512Hex: digest,
    })
  }

  const dirs = readdirSync(extractDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.endsWith('-animation'))
    .map((d) => d.name.slice(0, -'-animation'.length))
    .sort()
  const webmCount = countFiles(extractDir, '.webm')

  const summary = {
    fetchedAt: new Date().toISOString(),
    source: 'https://github.com/linyucion/dsh-pet-ai-sisters',
    upstreamVersion: '4.3.0',
    assetPacksVersion: '1.0.0',
    license: 'MIT (Copyright (c) 2026 linyucion)',
    outDir: args.out,
    packs: report,
    sisters: dirs,
    webmCount,
  }
  await writeFile(join(args.out, 'SOURCE.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8')

  process.stdout.write('\nDone: ' + dirs.length + ' sisters, ' + webmCount + ' webm clips -> ' + extractDir + '\n')
}

main().catch((err) => {
  process.stderr.write(
    '\nfetch-ai-sisters-packs failed: ' + (err instanceof Error ? err.stack : String(err)) + '\n',
  )
  process.exit(1)
})

#!/usr/bin/env node
/**
 * Download the original dsh-pet "blue-haired fat fish" (蓝毛大肥鱼) clips that
 * map onto this repo's 18-track frames2d vocabulary.
 *
 * Source: PC2005-cloud/dsh-pet (MIT, Copyright (c) 2026 PC2005-cloud)
 *   dsh-pet/assets/webm/<name>.webm — 115 clips, VP9 640x360 24fps yuva420p,
 *   241 frames each. Same spec family as the AI sisters pack, which is why the
 *   upstream sister README calls itself "1:1 aligned to the fat-fish baseline".
 *
 * Only the mapped subset is fetched; the remaining ~95 clips are gameplay
 * vignettes that this repo has no track for.
 *
 * Usage: node scripts/fetch-whale-clips.mjs [--out <dir>] [--force]
 */

import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(HERE, '..')

const RAW_BASE = 'https://raw.githubusercontent.com/PC2005-cloud/dsh-pet/main/dsh-pet/assets/webm/'

/**
 * Upstream clip -> the track it feeds here. Mirrors the sister mapping so both
 * character families answer the same phase/gameplay vocabulary.
 */
export const WHALE_TRACKS = {
  '待机呼吸休闲': 'idle',
  '东张西望': 'waiting',
  '写代码': 'running',
  '开心小跑': 'running-right',
  '点击回应-元气挥手': 'waving',
  '点击回应-开心跃动': 'jumping',
  '工作状态-垂头叹气冒汗': 'failed',
  '被鼠标拖拽悬空反馈': 'drag',
  '睡觉-开始': 'sleep-intro',
  '睡觉-循环': 'sleep',
  '睡觉-起来': 'standup',
  '鲸鱼吐泡泡特效': 'perk',
  '原地敲击桌面互动': 'knock',
  '照镜子': 'peek',
  '荡秋千': 'swing',
  '原地小憩沉眠': 'lounge',
  '打瞌睡被惊醒': 'doze',
}

function parseArgs(argv) {
  const out = { out: join(REPO_ROOT, 'artwork', 'whale-src'), force: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--out') out.out = resolve(argv[++i])
    else if (arg === '--force') out.force = true
    else throw new Error('unknown argument: ' + arg)
  }
  return out
}

async function fetchClip(name) {
  const url = RAW_BASE + encodeURIComponent(name + '.webm')
  const res = await fetch(url, {
    headers: { 'user-agent': 'dsh-pets-multiworkers-import' },
    redirect: 'follow',
    signal: AbortSignal.timeout(120_000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${name}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 10_000) throw new Error(`${name}: suspiciously small (${buf.length} B)`)
  // WebM/Matroska magic: 0x1A45DFA3
  if (buf.readUInt32BE(0) !== 0x1a45dfa3) throw new Error(`${name}: not a WebM container`)
  return buf
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const outDir = join(args.out, 'webm')
  await mkdir(outDir, { recursive: true })

  const report = []
  for (const [name, track] of Object.entries(WHALE_TRACKS)) {
    const target = join(outDir, name + '.webm')
    let buf
    let source
    if (!args.force && existsSync(target)) {
      buf = await readFile(target)
      source = 'cached'
    } else {
      buf = await fetchClip(name)
      await writeFile(target, buf)
      source = 'fetched'
    }
    const sha = createHash('sha256').update(buf).digest('hex')
    report.push({ clip: name, track, bytes: buf.length, sha256: sha, source })
    process.stdout.write(`${track.padEnd(14)} <- ${name.padEnd(22)} ${(buf.length / 1024).toFixed(0).padStart(5)} KB  ${source}\n`)
  }

  const total = report.reduce((sum, r) => sum + r.bytes, 0)
  await writeFile(join(args.out, 'SOURCE.json'), JSON.stringify({
    source: 'https://github.com/PC2005-cloud/dsh-pet',
    license: 'MIT (Copyright (c) 2026 PC2005-cloud)',
    assetPath: 'dsh-pet/assets/webm',
    fetchedAt: new Date().toISOString(),
    clips: report,
    totalBytes: total,
  }, null, 2) + '\n', 'utf8')

  process.stdout.write(`\n${report.length} clips, ${(total / 1048576).toFixed(1)} MB -> ${outDir}\n`)
}

main().catch((err) => {
  process.stderr.write('fetch-whale-clips failed: ' + (err instanceof Error ? err.stack : String(err)) + '\n')
  process.exit(1)
})

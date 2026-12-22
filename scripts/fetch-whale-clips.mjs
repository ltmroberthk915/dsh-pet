#!/usr/bin/env node
/**
 * Import all 115 original dsh-pet 蓝毛大肥鱼 WebMs at the pinned revision.
 * Only the work and interaction subset is also compiled into frames2d.
 * Character credit and terms are recorded in THIRD_PARTY_NOTICES.md.
 *
 * Usage: node scripts/fetch-whale-clips.mjs [--from <checkout>/dsh-pet/assets/webm] [--out <dir>] [--force]
 */

import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WHALE_CLIPS, WHALE_REVISION } from '../src/whale-catalog.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(HERE, '..')

const RAW_BASE = `https://raw.githubusercontent.com/PC2005-cloud/dsh-pet/${WHALE_REVISION}/dsh-pet/assets/webm/`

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
  '工作状态-思考冒泡': 'thinking',
  '工作状态-忙碌点按': 'busy',
  '工作状态-清点归档': 'review',
  '工作状态-原地踱步张望': 'pacing',
  '工作状态-雀跃庆祝': 'celebrate',
  '轻快记录': 'record',
  '吃白饭': 'eat',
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
    else if (arg === '--from') out.from = resolve(argv[++i])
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
  return Buffer.from(await res.arrayBuffer())
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const outDir = join(args.out, 'webm')
  await mkdir(outDir, { recursive: true })

  const names = Object.values(WHALE_CLIPS).flat()
  if (names.length !== 115 || new Set(names).size !== names.length
    || Object.keys(WHALE_TRACKS).some(name => !names.includes(name))) throw new Error('Inconsistent whale catalogue')
  const report = []
  for (const name of names) {
    const track = WHALE_TRACKS[name]
    const target = join(outDir, name + '.webm')
    let buf
    let source
    if (!args.force && existsSync(target)) {
      buf = await readFile(target)
      source = 'cached'
    } else if (args.from) {
      buf = await readFile(join(args.from, name + '.webm'))
      source = 'checkout'
    } else {
      buf = await fetchClip(name)
      source = 'fetched'
    }
    if (buf.length < 10_000 || buf.readUInt32BE(0) !== 0x1a45dfa3) throw new Error(`${name}: invalid WebM container`)
    if (source !== 'cached') await writeFile(target, buf)
    const sha = createHash('sha256').update(buf).digest('hex')
    report.push({ clip: name, track, bytes: buf.length, sha256: sha, source })
    process.stdout.write(`${(track ?? 'original').padEnd(14)} <- ${name.padEnd(22)} ${(buf.length / 1024).toFixed(0).padStart(5)} KB  ${source}\n`)
  }

  const total = report.reduce((sum, r) => sum + r.bytes, 0)
  await writeFile(join(args.out, 'SOURCE.json'), JSON.stringify({
    source: 'https://github.com/PC2005-cloud/dsh-pet',
    revision: WHALE_REVISION,
    license: 'CC BY-NC-SA 4.0 (character) / MIT (code, Copyright (c) 2026 PC2005-cloud)',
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

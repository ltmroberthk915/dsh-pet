#!/usr/bin/env node
/**
 * node scripts/package-originals.mjs            build the optional WebM archive
 * node scripts/package-originals.mjs --install  install directly from artwork/
 *
 * Reads the same action catalogue as the client menu and the clip endpoint.
 * The host accesses individual files only when a user requests a clip.
 */
import { createHash } from 'node:crypto'
import { crc32 } from 'node:zlib'
import {
  closeSync, constants, copyFileSync, existsSync, lstatSync, mkdirSync, openSync,
  readFileSync, renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { originalActions, sisters } from '../src/original-actions.ts'
import { resolveDshHome } from '../src/dsh-home.ts'

const root = resolve(import.meta.dirname, '..')
const install = process.argv[2] === '--install'
if (process.argv.length !== (install ? 3 : 2)) throw Error('Use --install for a local install or omit it to create a ZIP')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const entries = []

for (const id of [...sisters, 'whale-fish']) {
  const folder = id === 'whale-fish'
    ? join(root, 'artwork', 'whale-src', 'webm')
    : join(root, 'artwork', 'ai-sisters-src', 'pet', id + '-animation')
  const names = originalActions(id).flatMap(group => group.names)
  if (names.length !== (id === 'whale-fish' ? 115 : 17) || new Set(names).size !== names.length) {
    throw Error('Incomplete or duplicate original clips for ' + id)
  }
  for (const name of names) {
    if (!/^[a-z0-9-]+$/.test(id) || /[\\/\0]/.test(name)) throw Error('Invalid catalogue entry')
    const src = join(folder, name + '.webm')
    const bytes = readFileSync(src)
    if (bytes.length < 10000 || bytes.length > 8 * 1024 * 1024 || bytes.readUInt32BE(0) !== 0x1a45dfa3) {
      throw Error('Invalid WebM ' + src)
    }
    entries.push({ name: 'v1/' + id + '/' + name + '.webm', src, sha: hash(bytes) })
  }
}
const count = entries.length
if (count !== 387) throw Error('Expected 387 original WebMs')
const notices = join(root, 'THIRD_PARTY_NOTICES.md')
entries.push({ name: 'v1/THIRD_PARTY_NOTICES.md', src: notices, sha: hash(readFileSync(notices)) })
const sums = Buffer.from(entries.map(e => e.sha + '  ' + e.name.slice(3) + '\n').join(''))
entries.push({ name: 'v1/SHA256SUMS.txt', bytes: sums, sha: hash(sums) })

function check(target, sha) {
  const info = lstatSync(target, { throwIfNoEntry: false })
  if (!info) return false
  if (!info.isFile() || info.isSymbolicLink() || hash(readFileSync(target)) !== sha) {
    throw Error('Refusing to replace different local content at ' + target)
  }
  return true
}

function installFiles(destination) {
  // Check the entire existing tree before copying any new files.
  for (const folder of [destination, join(destination, 'v1'), ...new Set(entries.map(e => dirname(join(destination, e.name))))]) {
    const info = lstatSync(folder, { throwIfNoEntry: false })
    if (info && (!info.isDirectory() || info.isSymbolicLink())) throw Error('Unexpected extension directory ' + folder)
  }
  const pending = entries.filter(e => !check(join(destination, e.name), e.sha))
  for (const entry of pending) {
    const target = join(destination, entry.name)
    mkdirSync(dirname(target), { recursive: true })
    if (entry.src) copyFileSync(entry.src, target, constants.COPYFILE_EXCL)
    else writeFileSync(target, entry.bytes, { flag: 'wx' })
  }
  for (const e of entries) if (!check(join(destination, e.name), e.sha)) throw Error('Missing ' + e.name)
  console.log(JSON.stringify({ destination, clips: count, copiedFiles: pending.length, verifiedFiles: entries.length }))
}

// Store WebMs without recompression and keep at most one clip in memory.
// The UTF-8 flag preserves the original Chinese names in Explorer.
function pack(destination) {
  mkdirSync(dirname(destination), { recursive: true })
  const staging = destination + '.partial-' + process.pid
  const fd = openSync(staging, 'wx')
  const digest = createHash('sha256')
  const central = []
  let offset = 0
  const append = bytes => {
    writeFileSync(fd, bytes)
    digest.update(bytes)
    offset += bytes.length
  }
  try {
    try {
      for (const e of entries) {
        const name = Buffer.from(e.name)
        const data = e.bytes ?? readFileSync(e.src)
        if (hash(data) !== e.sha) throw Error('Source changed while packaging ' + e.name)
        const local = Buffer.alloc(30)
        local.writeUInt32LE(0x04034b50)
        local.writeUInt16LE(20, 4)
        local.writeUInt16LE(0x800, 6)
        local.writeUInt16LE(33, 12)
        local.writeUInt32LE(crc32(data), 14)
        local.writeUInt32LE(data.length, 18)
        local.writeUInt32LE(data.length, 22)
        local.writeUInt16LE(name.length, 26)
        const record = Buffer.alloc(46)
        record.writeUInt32LE(0x02014b50)
        record.writeUInt16LE(20, 4)
        local.copy(record, 6, 4, 30)
        record.writeUInt32LE(offset, 42)
        central.push(record, name)
        append(local)
        append(name)
        append(data)
      }
      const directory = Buffer.concat(central)
      const end = Buffer.alloc(22)
      end.writeUInt32LE(0x06054b50)
      end.writeUInt16LE(entries.length, 8)
      end.writeUInt16LE(entries.length, 10)
      end.writeUInt32LE(directory.length, 12)
      end.writeUInt32LE(offset, 16)
      append(directory)
      append(end)
    } finally { closeSync(fd) }
    const sha256 = digest.digest('hex')
    if (!check(destination, sha256)) renameSync(staging, destination)
    console.log(JSON.stringify({ destination, clips: count, bytes: offset, sha256 }))
  } finally {
    if (existsSync(staging)) rmSync(staging)
  }
}

if (install) installFiles(join(resolveDshHome(), 'pet-originals'))
else pack(join(root, 'output', 'dsh-pet-originals-v1.zip'))

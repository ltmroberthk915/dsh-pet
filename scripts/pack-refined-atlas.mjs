#!/usr/bin/env node
/** Lossless sprite packing for the refined whale. Run with Node 22.19+. */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { crc32, deflateSync, inflateSync } from 'node:zlib'
import { PET_PALETTES } from '../src/session-colors.ts'
import { rowOf } from '../lib/types/state.js'

const root = resolve(import.meta.dirname, '..')
const dir = join(root, 'assets/whale-refined')
const { sprite2d: sprite } = JSON.parse(readFileSync(join(dir, 'pet.json'), 'utf8'))
const { width, height } = sprite.cell
const rowBytes = width * 4
const signature = Buffer.from('89504e470d0a1a0a', 'hex')

// Handle only the 8-bit non-interlaced RGBA format of these source sheets.
// Preserve even the colour bytes under transparent pixels.
function paeth(left, above, corner) {
  const dl = Math.abs(above - corner)
  const du = Math.abs(left - corner)
  const dc = Math.abs(left + above - 2 * corner)
  return dl <= du && dl <= dc ? left : du <= dc ? above : corner
}

function decode(png, columns, rows) {
  assert(png.subarray(0, 8).equals(signature))
  const blocks = []
  for (let p = 8; p < png.length;) {
    const end = p + 8 + png.readUInt32BE(p)
    const type = png.toString('ascii', p + 4, p + 8)
    const data = png.subarray(p + 8, end)
    assert.equal(crc32(png.subarray(p + 4, end)), png.readUInt32BE(end))
    if (type === 'IHDR') {
      assert.equal(data.readUInt32BE(0), columns * width)
      assert.equal(data.readUInt32BE(4), rows * height)
      assert.deepEqual([...data.subarray(8)], [8, 6, 0, 0, 0])
    } else if (type === 'IDAT') blocks.push(data)
    else assert.equal(type, 'IEND')
    p = end + 4
  }
  const stride = rowBytes * columns
  const size = (stride + 1) * rows * height
  const bytes = inflateSync(Buffer.concat(blocks), { maxOutputLength: size })
  assert.equal(bytes.length, size)
  const rgba = Buffer.alloc(stride * rows * height)
  for (let offset = 0, p = 0; offset < rgba.length; offset += stride) {
    const filter = bytes[p++]
    assert(filter <= 4)
    for (let i = offset; i < offset + stride; i++) {
      const a = i >= offset + 4 ? rgba[i - 4] : 0
      const b = offset ? rgba[i - stride] : 0
      const c = offset && i >= offset + 4 ? rgba[i - stride - 4] : 0
      const predicted = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b
        : filter === 3 ? (a + b) >> 1 : paeth(a, b, c)
      rgba[i] = bytes[p++] + predicted
    }
  }
  return rgba
}

function chunk(type, bytes) {
  const data = Buffer.alloc(12 + bytes.length)
  data.writeUInt32BE(bytes.length)
  data.write(type, 4, 'ascii')
  bytes.copy(data, 8)
  data.writeUInt32BE(crc32(data.subarray(4, -4)), data.length - 4)
  return data
}

function encode(rgba, columns, rows) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(columns * width)
  header.writeUInt32BE(rows * height, 4)
  header[8] = 8
  header[9] = 6
  const stride = columns * rowBytes
  const bytes = Buffer.alloc((stride + 1) * rows * height)
  for (let offset = 0, p = 0; offset < rgba.length; offset += stride) {
    bytes[p++] = 4
    for (let i = offset; i < offset + stride; i++) {
      const a = i >= offset + 4 ? rgba[i - 4] : 0
      const b = offset ? rgba[i - stride] : 0
      const c = offset && i >= offset + 4 ? rgba[i - stride - 4] : 0
      bytes[p++] = rgba[i] - paeth(a, b, c)
    }
  }
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(bytes, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

function cellOffset(index, columns, y) {
  return ((Math.floor(index / columns) * height + y) * columns + index % columns) * rowBytes
}

function extract(sheet, columns, index) {
  const cell = Buffer.alloc(height * rowBytes)
  for (let y = 0; y < height; y++) {
    const p = cellOffset(index, columns, y)
    sheet.copy(cell, y * rowBytes, p, p + rowBytes)
  }
  return cell
}

// Keep original row and column addresses for pose and hit testing. The
// planted-legs overlay also needs the first idle cell at physical index 0.
const used = new Set([0])
for (const [name, track] of Object.entries(sprite.tracks)) {
  const row = rowOf(name)
  for (const col of track.frames) {
    assert(Number.isInteger(col) && col >= 0 && col < sprite.frames[row] && col < sprite.columns)
    used.add(row * sprite.columns + col)
  }
}
const keys = [...used].sort((a, b) => a - b)
const palettes = PET_PALETTES.map(name => {
  const file = name + '.png'
  const source = decode(readFileSync(join(dir, 'palettes', file)), sprite.columns, sprite.frames.length)
  return { file, cells: keys.map(index => extract(source, sprite.columns, index)) }
})

// Merge two drawings only if every palette agrees, including full alpha.
const frames = sprite.frames.map(() => Array(sprite.columns).fill(-1))
const packed = []
for (const [i, key] of keys.entries()) {
  let dest = packed.findIndex(j => palettes.every(({ cells }) => cells[i].equals(cells[j])))
  if (dest < 0) dest = packed.push(i) - 1
  frames[Math.floor(key / sprite.columns)][key % sprite.columns] = dest
}
const columns = Math.ceil(Math.sqrt(packed.length))
const rows = Math.ceil(packed.length / columns)
assert.equal(frames[0][0], 0)
const output = join(dir, 'compact')
mkdirSync(output, { recursive: true })
for (const { file, cells } of palettes) {
  const sheet = Buffer.alloc(columns * rows * height * rowBytes)
  for (const [index, i] of packed.entries()) {
    for (let y = 0; y < height; y++) {
      cells[i].copy(sheet, cellOffset(index, columns, y), y * rowBytes, (y + 1) * rowBytes)
    }
  }
  const encoded = encode(sheet, columns, rows)
  const check = decode(encoded, columns, rows)
  for (const [i, key] of keys.entries()) {
    const slot = frames[Math.floor(key / sprite.columns)][key % sprite.columns]
    assert(extract(check, columns, slot).equals(cells[i]), file + ' mismatched original cell ' + key)
  }
  writeFileSync(join(output, file), encoded)
  console.log(file, encoded.length, 'bytes, verified', keys.length, 'source cells')
}
const source = '// Generated by scripts/pack-refined-atlas.mjs. Logical row and column to packed slot.\n'
  + 'export const compactAtlas = {\n  columns: ' + columns + ',\n  rows: ' + rows + ',\n  frames: [\n'
  + frames.map(row => '    ' + JSON.stringify(row) + ',\n').join('') + '  ],\n}\n'
writeFileSync(join(root, 'src/client/compact-atlas.generated.ts'), source)
console.log({ cells: packed.length, columns, rows, width: columns * width, height: rows * height })

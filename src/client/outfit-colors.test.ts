import { expect, it } from 'vitest'
import { OUTFITS } from '../session-colors.ts'
import { dyeFrame, outfitStops } from './outfit-colors.ts'

it.each([[200, 90], [200, 108], [120, 43], [64, 32]])('keeps GLM jade eyes at height %i and face center %i', (height, center) => {
  const width = Math.round(.93 * height)
  const offset = (x: number, y: number) => 4 * (y * width + x)
  const art = new Uint8ClampedArray(width * height * 4)
  const cheek = Math.round(.51 * height), eye = cheek - Math.round(.04 * height)
  // From the idle drawing. Repeat the same pigment away from the face to
  // ensure that the hair and collar can still be dyed.
  const slate = [128, 131, 153, 255]
  const side = Math.round(.06 * height), radius = Math.round(.015 * height)
  for (let x = Math.floor(center - side * 1.5); x <= center + side * 1.5; x++) {
    art.set([249, 232, 226, 255], offset(x, cheek))
  }
  for (const x of [center - side, center + side]) {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) art.set(slate, offset(x + dx, eye + dy))
    }
  }
  art.set(slate, offset(center, eye - 5 * radius))
  art.set(slate, offset(center, cheek + 5 * radius))
  const paint = (pet: string, outfit: 'jade' | 'rose') => {
    const next = art.slice()
    dyeFrame(next, width, height, pet, outfit)
    return (x: number, y: number) => Array.from(next.slice(offset(x, y), offset(x, y) + 4))
  }
  const result = paint('glm', 'jade')
  for (const x of [center - side, center + side]) {
    expect(result(x, eye)).toEqual(slate)
    expect(paint('glm', 'rose')(x, eye)).not.toEqual(slate)
    expect(paint('kimi', 'jade')(x, eye)).not.toEqual(slate)
  }
  expect(result(center, eye - 5 * radius)).not.toEqual(slate)
  expect(result(center, cheek + 5 * radius)).not.toEqual(slate)
  expect(result(center, cheek)).toEqual([249, 232, 226, 255])
  // Dark bangs alone in a blink must not be mistaken for open eyes.
  const blink = [48, 47, 56, 255]
  for (let i = 0; i < art.length; i += 4) if (art[i] === slate[0]) art.set(blink, i)
  expect(paint('glm', 'jade')(center - side, eye)).not.toEqual(blink)
})

it('keeps bright hair ramps out of the uniform for every saved outfit', () => {
  const looks = OUTFITS.map(outfitStops)
  const uniforms = new Set(looks.map(look => look.fabric))
  expect(uniforms.size).toBe(4)
  // Keep the garment dark and close to neutral in the main drawing tones.
  // A gold, bright green or red ramp here used to overpower the white apron.
  for (const fabric of uniforms) {
    for (const rgb of fabric.slice(1, 5)) {
      const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
      expect(Math.max(...channels) - Math.min(...channels)).toBeLessThanOrEqual(55)
      expect(channels.reduce((a, b) => a + b) / 3).toBeLessThan(112)
    }
  }
})

it.each(['whale-fish', 'claude', 'grok'])('preserves skin, white and transparency across every dye on %s', id => {
  const samples = new Uint8ClampedArray([
    242, 219, 209, 255, 230, 162, 159, 255, 248, 210, 238, 255,
    204, 180, 160, 255, 255, 255, 255, 255, 75, 95, 152, 0,
  ])
  for (const outfit of OUTFITS) {
    const copy = samples.slice()
    dyeFrame(copy, 6, 1, id, outfit)
    expect(copy).toEqual(samples)
  }
})

it('places the dress on the moving body, keeps the hair at the sides and preserves alpha', () => {
  const width = 120, height = 100
  const offset = (x: number, y: number) => 4 * (y * width + x)
  const art = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 5; x < 65; x++) art.set([72, 76, 94, 255], offset(x, y))
  }
  art.set([72, 76, 94, 131], offset(40, 90))
  const looks = new Set<string>()
  for (const outfit of OUTFITS) {
    const pixels = art.slice()
    dyeFrame(pixels, width, height, 'whale-fish', outfit)
    const rgb = (x: number, y: number) => pixels.slice(offset(x, y), offset(x, y) + 3).join(',')
    const hair = rgb(35, 30), dress = rgb(35, 75)
    expect(dress).not.toBe(hair)
    expect(rgb(60, 75)).toBe(hair)
    expect(pixels[offset(40, 90) + 3]).toBe(131)
    looks.add(hair + '/' + dress)
  }
  expect(looks.size).toBe(12)
})

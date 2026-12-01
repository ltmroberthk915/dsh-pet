import { describe, expect, it } from 'vitest'
import { artworkRect, clampArtworkToDisplay, findOpenPosition, overlapArea, SECONDARY_SCALE, type PetRect } from '../desktop/pet-layout.js'

describe('desktop pet placement', () => {
  const display = { x: 0, y: 0, width: 800, height: 600 }
  it('uses visible sprite bounds and reduces secondary scale by another 15 percent', () => {
    expect(SECONDARY_SCALE).toBeCloseTo(0.527)
    expect(Math.round(163 * SECONDARY_SCALE)).toBe(86)
    expect(artworkRect({ x: 100, y: 100 }, { dimensions: { width: 420, height: 460 }, artwork: { width: 150, height: 163 } }))
      .toEqual({ x: 235, y: 262, width: 150, height: 163 })
  })
  it('keeps freely dragged edge positions when they are clear', () => {
    const rect = { x: -55.25, y: 550, width: 100, height: 100 }
    expect(findOpenPosition(rect, [], [display])).toEqual({ x: rect.x, y: rect.y })
  })
  it('finds the nearest clear gap without moving the existing pet', () => {
    const main = { x: 300, y: 300, width: 150, height: 163 }
    const rect = { x: 335.25, y: 377, width: 80, height: 86 }
    const next = { ...rect, ...findOpenPosition(rect, [main], [display]) }
    expect(overlapArea(next, main)).toBe(0)
    expect(next.x - rect.x).toBe(Math.round(next.x - rect.x))
    expect(next.y).toBe(473)
    expect(main).toEqual({ x: 300, y: 300, width: 150, height: 163 })
  })
  it('separates many new pets at a display corner and works on negative-coordinate monitors', () => {
    const area = { x: -800, y: -600, width: 800, height: 600 }
    const occupied: PetRect[] = [{ x: -154, y: -168, width: 150, height: 163 }]
    for (let i = 0; i < 16; i++) {
      const rect = { x: -84, y: -91, width: 80, height: 86 }
      const next = { ...rect, ...findOpenPosition(rect, occupied, [area]) }
      expect(occupied.every(other => overlapArea(next, other) === 0)).toBe(true)
      expect(next.x).toBeGreaterThanOrEqual(area.x)
      expect(next.y).toBeGreaterThanOrEqual(area.y)
      expect(next.x + next.width).toBeLessThanOrEqual(0)
      expect(next.y + next.height).toBeLessThanOrEqual(0)
      occupied.push(next)
    }
  })
  it('can use an adjacent display and terminates when the entire screen is full', () => {
    const occupied = [{ ...display }]
    const rect = { x: 700, y: 300, width: 80, height: 86 }
    const next = { ...rect, ...findOpenPosition(rect, occupied, [display, { ...display, x: 800 }]) }
    expect(overlapArea(next, occupied[0]!)).toBe(0)
    expect(next.x).toBeGreaterThanOrEqual(810)
    const full = findOpenPosition(rect, occupied, [display])
    expect(Number.isFinite(full.x) && Number.isFinite(full.y)).toBe(true)
  })

  // The window is mostly transparent padding, so a window that overlaps the
  // screen can still show nothing. A saved origin of y=-175 on a 1463x914
  // display left the 100px character 90px above the top edge.
  const geometry = { artwork: { width: 100, height: 100 }, dimensions: { width: 420, height: 320 } }
  const screen = { x: 0, y: 0, width: 1463, height: 914 }
  const within = (origin: { x: number; y: number }) => {
    const art = artworkRect(origin, geometry)
    return art.x >= screen.x && art.y >= screen.y
      && art.x + art.width <= screen.x + screen.width
      && art.y + art.height <= screen.y + screen.height
  }

  it('pulls a saved origin back so the character is not cut off at the top', () => {
    const clamped = clampArtworkToDisplay({ x: 672, y: -175 }, geometry, screen)
    expect(within(clamped)).toBe(true)
    // The artwork must end up flush with the top edge, not merely "more visible".
    expect(artworkRect(clamped, geometry).y).toBe(0)
  })

  it('leaves a legitimate position exactly where the user put it', () => {
    // x=1300 is deliberately absent: at 420 wide the artwork starts at x+160, so
    // that origin runs the character off the 1463px display and is clamped.
    for (const origin of [{ x: 672, y: 480 }, { x: 24, y: 24 }, { x: 1200, y: 700 }, { x: 0, y: 0 }]) {
      expect(clampArtworkToDisplay(origin, geometry, screen)).toEqual(origin)
      expect(within(origin)).toBe(true)
    }
  })

  it('recovers a position that is entirely off the display', () => {
    for (const origin of [{ x: 672, y: 2000 }, { x: -900, y: -900 }, { x: 5000, y: 300 }]) {
      expect(within(clampArtworkToDisplay(origin, geometry, screen))).toBe(true)
    }
  })
})

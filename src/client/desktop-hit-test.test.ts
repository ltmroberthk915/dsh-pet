// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installDesktopHitTesting } from './desktop-hit-test.ts'
import { petEnvelopes, envelopeRegions } from './pet-hit-envelope.ts'
import './desktop-bridge.d.ts'

let dispose: (() => void) | undefined
beforeEach(() => { vi.useFakeTimers(); document.body.replaceChildren() })
afterEach(() => { dispose?.(); dispose = undefined; vi.restoreAllMocks(); vi.useRealTimers() })
function target(x = 100, y = 80, width = 60, height = 70) {
  const button = document.createElement('button')
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(x, y, width, height))
  document.body.append(button)
  return button
}
function setup() {
  const interactive = vi.fn()
  dispose = installDesktopHitTesting({ interactive })
  vi.advanceTimersByTime(20)
  return interactive
}
describe('desktop pet hit regions', () => {
  it('keeps panel gaps interactive without intercepting clicks outside a clipped scroll area', async () => {
    const panel = document.createElement('div')
    panel.dataset.petCarePanel = 'true'
    const bounds = vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(12, 30, 214, 94))
    document.body.append(panel)
    panel.append(target(10, 175, 210, 30))
    const send = setup()
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 40, clientY: 70 }))
    expect(send).toHaveBeenLastCalledWith(true, [[12, 30, 214, 94]])
    bounds.mockReturnValue(new DOMRect(34, 130, 214, 94))
    panel.style.left = '34px'
    await Promise.resolve(); vi.advanceTimersByTime(20)
    expect(send).toHaveBeenLastCalledWith(false, [[34, 130, 214, 94]])
  })
  it('passes through transparent corners while retaining the pet contour and newly opened controls', async () => {
    const sprite = target(100, 80, 192, 128)
    sprite.dataset.dshPetHit = 'blue-whale-business'
    const send = setup()
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 101, clientY: 81 }))
    expect(send.mock.lastCall?.[0]).toBe(false)
    const regions = envelopeRegions(petEnvelopes['blue-whale-business']!, new DOMRect(100, 80, 192, 128))
    const [x, y, w, h] = regions[Math.floor(regions.length / 2)]!
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: x + w / 2, clientY: y + h / 2 }))
    expect(send.mock.lastCall?.[0]).toBe(true)
    const panelButton = target(400, 200, 50, 25)
    await Promise.resolve(); vi.advanceTimersByTime(20)
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 420, clientY: 210 }))
    expect(send.mock.lastCall?.[0]).toBe(true)
    panelButton.remove()
    await Promise.resolve(); vi.advanceTimersByTime(20)
    expect(send.mock.lastCall?.[0]).toBe(false)
  })
  it('keeps geometry available across false mouseleave and blur events', () => {
    target()
    const send = setup()
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 120, clientY: 90 }))
    expect(send).toHaveBeenLastCalledWith(true, [[100, 80, 60, 70]])
    document.dispatchEvent(new MouseEvent('mouseleave'))
    window.dispatchEvent(new Event('blur'))
    expect(send).toHaveBeenLastCalledWith(false, [[100, 80, 60, 70]])
    const calls = send.mock.calls.length
    document.dispatchEvent(new MouseEvent('mouseleave'))
    expect(send).toHaveBeenCalledTimes(calls + 1)
  })
  it('uses coordinates even when a forwarded mouse event targets the document', () => {
    target()
    const send = setup()
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 120, clientY: 90 }))
    expect(send.mock.lastCall?.[0]).toBe(true)
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 20, clientY: 20 }))
    expect(send.mock.lastCall?.[0]).toBe(false)
  })
  it('resynchronizes native input on a new outside position after a synthetic leave', () => {
    target()
    const send = setup()
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 120, clientY: 90 }))
    document.dispatchEvent(new MouseEvent('mouseleave'))
    const calls = send.mock.calls.length
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 20, clientY: 20 }))
    expect(send).toHaveBeenCalledTimes(calls + 1)
    expect(send.mock.lastCall?.[0]).toBe(false)
  })
  it('includes newly opened controls and drops removed controls', async () => {
    const send = setup()
    const button = target()
    await Promise.resolve(); vi.advanceTimersByTime(20)
    expect(send.mock.lastCall?.[1]).toEqual([[100, 80, 60, 70]])
    button.remove()
    await Promise.resolve(); vi.advanceTimersByTime(20)
    expect(send.mock.lastCall?.[1]).toEqual([])
  })
  it('bounds regions to the viewport and excludes hidden controls', () => {
    target(-10, -10, 30, 30)
    const hidden = target(); hidden.style.visibility = 'hidden'
    expect(setup().mock.lastCall?.[1]).toEqual([[0, 0, 20, 20]])
  })
  it('does not wake on animation style changes or duplicate mouse positions', async () => {
    const button = target()
    const send = setup()
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 120, clientY: 90 }))
    const calls = send.mock.calls.length
    for (let i = 0; i < 12; i++) {
      button.style.backgroundPosition = `${i}px 0px`
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: 120, clientY: 90 }))
    }
    await Promise.resolve(); vi.advanceTimersByTime(200)
    expect(send).toHaveBeenCalledTimes(calls)
    dispose?.()
    document.dispatchEvent(new MouseEvent('mouseleave'))
    expect(send).toHaveBeenCalledTimes(calls)
  })
  it('reuses measured geometry during mouse movement and refreshes it after resize', () => {
    const button = target()
    const send = setup()
    const measure = vi.mocked(button.getBoundingClientRect)
    const before = measure.mock.calls.length
    for (let i = 0; i < 100; i++) {
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: 110 + i, clientY: 90 }))
    }
    expect(measure).toHaveBeenCalledTimes(before)
    expect(send.mock.lastCall?.[0]).toBe(false)
    measure.mockReturnValue(new DOMRect(200, 80, 60, 70))
    window.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(20)
    expect(send.mock.lastCall).toEqual([true, [[200, 80, 60, 70]]])
    expect(measure.mock.calls.length).toBeGreaterThan(before)
  })
  it('refreshes a moved float without observing every animation frame style', async () => {
    const button = target()
    const float = document.createElement('div')
    float.dataset.dshPetDisplay = 'pet'
    document.body.append(float); float.append(button)
    const send = setup()
    vi.mocked(button.getBoundingClientRect).mockReturnValue(new DOMRect(200, 80, 60, 70))
    float.style.right = '30px'
    await Promise.resolve(); vi.advanceTimersByTime(20)
    expect(send.mock.lastCall?.[1]).toEqual([[200, 80, 60, 70]])
    const calls = send.mock.calls.length
    button.style.backgroundPosition = '10px 0px'
    await Promise.resolve(); vi.advanceTimersByTime(20)
    expect(send).toHaveBeenCalledTimes(calls)
  })
})

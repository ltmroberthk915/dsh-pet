/** Prove the binding fix works end-to-end, using the real source modules.
 *  Run through vitest so the TS sources resolve. */
import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { effectiveFps, playbackFrameDuration } from './animation.ts'
import { boundAnimation, sessionMotionPet } from './animation-bindings.ts'
import { petPackageRoot } from './registry.ts'

it('retimes the imported characters from token speed once bound', () => {
  const root = petPackageRoot(import.meta.url)
  const manifest = JSON.parse(readFileSync(join(root, 'assets', 'whale-fish', 'pet.json'), 'utf8'))
  const tracks = manifest.frames2d.tracks
  const runFrames = tracks['running-right'].frames.length
  const nativeMs = Number(tracks['running-right'].frames[0].split('_').pop().split('.')[0])

  expect(runFrames).toBe(61)
  expect(nativeMs).toBe(167)

  const fixed = { animationMode: 'fixed' as const, animationFps: 12, animationRunFpsLimit: 0 }
  const tick = { animationMode: 'tick' as const, animationTickSlope: 1, animationTickIntercept: -60, animationRunFpsLimit: 0 }

  // fixed mode deliberately ignores tok/s.
  const fixedFps = effectiveFps(fixed, 174)!
  expect(fixedFps).toBe(12)
  expect(playbackFrameDuration('running-right', nativeMs, fixedFps, 0, 0)).toBeCloseTo(1000 / 12, 5)

  // tick mode maps 174 tok/s -> 114 fps -> 8.77 ms per frame.
  const tickFps174 = effectiveFps(tick, 174)!
  expect(tickFps174).toBeCloseTo(114, 5)
  expect(playbackFrameDuration('running-right', nativeMs, tickFps174, 0, 0)).toBeCloseTo(8.77, 1)

  // And the same pet is now eligible for the whole session-motion path.
  expect(sessionMotionPet('whale-fish', tracks)).toBe(true)
  const bound = boundAnimation('whale-fish', {
    animation: 'idle', phase: 'idle', sessionActive: true, animationStartedAt: 0,
    generation: 'text',
  }, tracks)
  expect(bound).toBe('running-right')
})

it('a pet without run tracks stays on native timing', () => {
  const tracks = { idle: {} }
  expect(sessionMotionPet('custom-cat', tracks)).toBe(false)
  expect(boundAnimation('custom-cat', {
    animation: 'idle', phase: 'idle', sessionActive: true, animationStartedAt: 0,
    generation: 'text',
  }, tracks)).toBe('idle')
})

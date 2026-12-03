import { expect, it } from 'vitest'
import { boundAnimation, commandTool, hasRunTracks, sessionMotionPet } from './animation-bindings.ts'
import type { PetStateSnapshot } from './state.ts'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { petPackageRoot } from './registry.ts'

/** Minimal track maps: only the two run directions matter to the binding. */
const RUN_TRACKS = { 'running-right': {}, 'running-left': {}, idle: {} }
const NO_RUN_TRACKS = { idle: {}, waiting: {} }

it('classifies command tools using their names, without confusing file writes or other tools', () => {
  for (const name of ['exec_command', 'functions.exec', 'tools.bash', 'mcp__terminal__execute', 'run_command', 'write_stdin', 'powershell', 'pwsh']) expect(commandTool(name), name).toBe(true)
  for (const name of ['write_file', 'apply_patch', 'read_file', 'search', 'browser_click', 'describe_command']) expect(commandTool(name), name).toBe(false)
})

it('gives every companion with run tracks the same generation and tool gestures', () => {
  const cases: [Partial<PetStateSnapshot>, string][] = [
    [{ generation: 'reasoning' }, 'running-right'],
    [{ generation: 'text' }, 'running-right'],
    [{ generation: 'tool-arguments', toolCategory: 'write' }, 'running-left'],
    [{ generation: 'tool-arguments', toolCategory: 'edit' }, 'running-left'],
    [{ phase: 'tool', toolKind: 'command' }, 'running'],
    [{ phase: 'tool', toolCategory: 'read' }, 'review'],
    [{ phase: 'tool', toolCategory: 'ask' }, 'waiting'],
    [{ phase: 'thinking', toolKind: 'result' }, 'review'],
    [{ phase: 'done', animation: 'jumping' }, 'jumping'],
  ]
  // The id-only path recognises the original companions that still ship. MIKU
  // is no longer one of them.
  for (const id of ['whale-girl-refined', 'blue-whale-business']) {
    for (const [motion, expected] of cases) {
      expect(boundAnimation(id, { animation: 'idle', phase: 'idle', sessionActive: true, animationStartedAt: 0, ...motion }), id).toBe(expected)
    }
  }
})

it('binds by capability, so imported characters get the same session gestures', () => {
  // Regression: the binding used to be an id allow-list listing only the three
  // original companions. Every newly imported frames2d pet therefore kept
  // native run timing and the footer's tokens/s never reached the sprite.
  const snapshot: PetStateSnapshot = {
    animation: 'idle', phase: 'idle', sessionActive: true, animationStartedAt: 0, generation: 'text',
  }
  for (const id of ['gemini', 'claude', 'whale-fish', 'grok']) {
    expect(boundAnimation(id, snapshot, RUN_TRACKS), id).toBe('running-right')
  }
  // Still no binding when the pet genuinely lacks the run tracks.
  expect(boundAnimation('custom-cat', snapshot, NO_RUN_TRACKS)).toBe('idle')
  expect(boundAnimation('custom-cat', snapshot)).toBe('idle')
  // Waving and gameplay gating ride the same switch.
  expect(sessionMotionPet('gemini', RUN_TRACKS)).toBe(true)
  expect(sessionMotionPet('gemini', NO_RUN_TRACKS)).toBe(false)
  expect(sessionMotionPet('gemini')).toBe(false)
})

it('every shipped frames2d pet actually declares both run directions', () => {
  // The retiming in playbackFrameDuration() keys off these exact names, so a
  // character missing one silently loses token-speed pacing.
  const root = petPackageRoot(import.meta.url)
  for (const dir of ['gemini', 'kimi', 'chatgpt', 'claude', 'claude-fish', 'claude-opus',
    'grok', 'qwen', 'qwq', 'glm', 'doubao', 'yuanbao', 'nvidia', 'copilot', 'minimax',
    'ernie', 'whale-fish']) {
    const manifest = JSON.parse(readFileSync(join(root, 'assets', dir, 'pet.json'), 'utf8'))
    const tracks = manifest.frames2d?.tracks
    expect(hasRunTracks(tracks), dir).toBe(true)
    expect(sessionMotionPet(manifest.id, tracks), dir).toBe(true)
  }
})

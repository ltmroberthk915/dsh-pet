import { describe, expect, it } from 'vitest'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { AssistantStreamFrame } from '@deepseek-ai/dsh-agent'
import { readFileSync } from 'node:fs'
import { emptyProjectionRuntime, projectAssistantStreamFrame, projectOfficialEvent } from '../event-projection.ts'
import { PetStateMachine, type PetStateInput, type PetStateSnapshot } from '../state.ts'
import { SINGLE_PET_IDS } from '../registry.ts'
import { boundAnimation } from '../animation-bindings.ts'
import { agentWorking, availableIdleAct, resolveWorkTrack, waitingForUser } from './work-motion.ts'

const characters = SINGLE_PET_IDS.map(dir => {
  const pet = JSON.parse(readFileSync(new URL('../../assets/' + dir + '/pet.json', import.meta.url), 'utf8'))
  return { id: pet.id as string, tracks: pet.frames2d?.tracks as Record<string, unknown> | undefined }
}).filter(pet => !!pet.tracks)

function fixture() {
  let now = 10_000
  const machine = new PetStateMachine({}, () => now)
  const runtime = emptyProjectionRuntime()
  const apply = (transition?: { input: PetStateInput }) => {
    if (transition) machine.onActivityStatus(transition.input)
    return machine.render()
  }
  const event = (type:string, data: unknown = {}) => apply(projectOfficialEvent({ type, data } as SessionEvent, runtime, now))
  return {
    event,
    tool: (name: string, args = '{}') => event('tool/call', { name, callId:name, arguments:args }),
    stream: (frame:unknown) => apply(projectAssistantStreamFrame(frame as AssistantStreamFrame, runtime, now)),
    advance: (ms:number) => { now += ms; return machine.render() },
  }
}

describe('work cues from actual frames2d manifests', () => {
  it.each(characters)('binds $id with no phase fallback to a run during a lookup', ({ id, tracks }) => {
    const fish = id === 'whale-fish'
    const work = (s: PetStateSnapshot) =>
      resolveWorkTrack(id, tracks!, { ...s, animation: boundAnimation(id, s, tracks) })
    const call = (name:string, args?:string) => work(fixture().tool(name, args))
    expect(work(fixture().event('turn/start'))).toBe(fish ? 'thinking' : 'waiting')
    for (const name of ['read_file', 'grep', 'list_dir', 'find_file']) expect(call(name)).toBe(fish ? 'review' : 'peek')
    for (const name of ['job_output', 'read_task_output', 'read_logs', 'memory_recall', 'list_agents']) expect(call(name)).toBe(fish ? 'record' : 'running')
    for (const name of ['edit_file', 'mcp__filesystem__write_file', 'web.run', 'git_status', 'browser_click', 'subagent']) expect(call(name)).toBe('running-left')
    expect(call('exec_command')).toBe('running')
    expect(call('bash', '{"command":"pnpm test"}')).toBe(fish ? 'busy' : 'running')
    for (const name of ['ask_user', 'request_user_input']) expect(call(name)).toBe('waiting')
    expect(call('wait_agent')).toBe(fish ? 'pacing' : 'waiting')
    expect(work(fixture().event('tool/result', { message:{toolCallId:'x'} }))).toBe(fish ? 'review' : 'running')
    expect(work(fixture().event('turn/end', { reason:{kind:'completed'} }))).toBe(fish ? 'celebrate' : 'jumping')
    expect(work(fixture().event('turn/end', { reason:{kind:'error'} }))).toBe('failed')
    expect(work(fixture().event('turn/end', { reason:{kind:'aborted'} }))).toBe('idle')
  })

  it('gives the same art first-frame and ongoing meanings, with same-character fallbacks', () => {
    const tracks = { idle:{}, 'running-left':{}, 'running-right':{}, running:{}, peek:{} }
    const snapshot = { animation:'review', phase:'tool', workCue:'read-files' } as const
    expect(resolveWorkTrack('whale-fish', tracks, snapshot)).toBe('running')
    expect(resolveWorkTrack('gemini', tracks, snapshot)).toBe('peek')
    expect(resolveWorkTrack('unbound', { idle:{} }, snapshot)).toBeUndefined()
    expect(availableIdleAct('knock', 1_000_000, true)).toBe(false)
    expect(availableIdleAct('peek', 1_000_000, false)).toBe(false)
    expect(availableIdleAct('peek', 120_000, true)).toBe(true)
    expect(availableIdleAct('swing', 29_999, false)).toBe(false)
    expect(availableIdleAct('doze', 300_000, false)).toBe(true)
  })

  it('restores the real latest work after parallel approvals, preserving reminder time', () => {
    const f = fixture()
    f.tool('exec_command')
    const first = f.event('approval/asked', { id:'a', toolName:'exec_command' })
    expect(first).toMatchObject({ workCue:'approval', waveKey:'approval:a' })
    expect(waitingForUser(first)).toBe(true)
    f.advance(1000)
    f.event('approval/asked', { id:'b' })
    expect(f.tool('read_file').animationStartedAt).toBe(first.animationStartedAt)
    expect(f.event('approval/decided', { id:'a' })).toMatchObject({ waveKey:'approval:b' })
    expect(f.event('approval/decided', { id:'b' })).toMatchObject({ workCue:'read-files' })
    expect(waitingForUser(f.tool('wait_agent'))).toBe(false)
  })

  it('handles nested tool dispatch and only celebrates the complete turn', () => {
    const f = fixture()
    f.tool('exec_command')
    const nested = { name:'read_file', subCallId:'a' }
    expect(f.event('tool/ptc-dispatch-start', nested).workCue).toBe('read-files')
    expect(f.event('tool/ptc-dispatch', nested).workCue).toBe('command')
    expect(f.event('tool/result', { message:{toolCallId:'exec_command', isError:true} }).workCue).toBe('tool-error')
    expect(f.advance(1199).animation).toBe('failed')
    expect(agentWorking(f.advance(1))).toBe(false)
    f.event('turn/end', { reason:{kind:'completed'} })
    expect(agentWorking(f.advance(2399))).toBe(true)
    expect(agentWorking(f.advance(1))).toBe(false)
  })

  it('does not retime the same streamed motion or borrow old approvals after stop', () => {
    const f = fixture()
    const text = { type:'chunk', attemptId:'s', revision:1, chunk:{ type:'text-delta', text:'a' } }
    const first = f.stream(text)
    f.advance(100)
    expect(f.stream({ ...text, revision:2 }).animationStartedAt).toBe(first.animationStartedAt)
    f.event('approval/asked', { id:'a' })
    expect(f.stream({ ...text, revision:3 }).workCue).toBe('approval')
    f.event('turn/end', { reason:{kind:'aborted'} })
    expect(f.event('approval/decided', { id:'a' }).animation).toBe('idle')
    expect(f.event('tool/result', { message: { toolCallId:'late' } }).animation).toBe('idle')
    expect(f.event('assistant/message').animation).toBe('idle')
    expect(f.event('compaction/start', { turn:null }).workCue).toBe('compact')
    expect(f.event('compaction/end', { turn:null }).animation).toBe('idle')
  })

  it('keeps an actionable question visible until answered even during a parallel stream', () => {
    const f = fixture()
    const ask = f.tool('ask_user')
    f.advance(5_000)
    const next = f.stream({ type:'chunk', attemptId:'q', revision:1, chunk:{ type:'text-delta', text:'a' } })
    expect(next).toMatchObject({ workCue:'ask', animationStartedAt:ask.animationStartedAt })
    expect(f.event('tool/result', { message:{ toolCallId:'ask_user' } }).generation).toBe('text')
  })
})

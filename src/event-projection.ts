/**
 * Official session event projection — pure. Maps the durable DSH session
 * vocabulary onto the pet's visual phases and carries an optional completed-
 * turn reward for the ledger. Holds no state of its own; callers keep a
 * {@link ProjectionRuntime} per session and feed events in arrival order.
 *
 * Status copy comes from the chatter voice (big rotating pools, per-tool
 * families, real-argument hints), and the projection feeds the murmur engine
 * (碎碎念) with the SITUATION — thinking/writing during the stream, the
 * running tool family on tool calls, and the STRUCTURED outcome on
 * tool/result and turn/end — so the pet's inner voice always roughly knows
 * what is going on and never mis-fires on output text. The wall clock is
 * injected by the caller, keeping every projection reproducible.
 *
 * Since the 0.1.5-alpha.2 cohort the stream itself is no longer durable
 * vocabulary: per-chunk phase input arrives through the process-local
 * `agent/assistant-stream` publication ({@link projectAssistantStreamFrame}),
 * while the durable log settles one `assistant/message` (or `assistant/attempt`)
 * per attempt.
 * @module dsh-pets-multiworkers/event-projection
 */

import type { AssistantStreamFrame } from '@deepseek-ai/dsh-agent'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { PetStateInput, WorkCue } from './state.ts'
import { commandTool } from './animation-bindings.ts'
import {
  StatusVoice,
  toolArgHint,
  toolCategory,
  outputReader,
  WhisperEngine,
  whisperCategoryOf,
  looksLikeTestTool,
  type VoicePoolsProvider,
} from './chatter.ts'

/** Runtime shape of the optional legacy activity event. */
export interface ActivityStatusEventLike {
  phase?: string
  line?: string
  phrase?: string
}

/** Per-session facts needed to project the official event stream. */
export interface ProjectionRuntime {
  activeTools: Set<string>
  commandTools: Set<string>
  toolInputs: Map<string, PetStateInput>
  approvals: Map<string, PetStateInput>
  fallback?: PetStateInput
  stream?: { attemptId: string; revision: number; toolNames: Map<string, string>; input?: PetStateInput }
  closedAttempts: Set<string>
  stopped: boolean
  /** callIds whose tool looked like a test run, marked at tool/call (pet M6). */
  testCalls: Set<string>
  officialEventsSeen: boolean
  stepHadFailure: boolean
  /** Round-robin status copy voice (scene-stable, cadence-rotated). */
  voice: StatusVoice
  /** Inner-whisper engine fed by the projection's situation and outcomes. */
  whispers: WhisperEngine
}

/** One official event projection, optionally carrying a completed turn reward. */
export interface PetActivityTransition {
  input: PetStateInput
  completedTurn?: number
  /** A fresh inner whisper woken by this event, when any. */
  whisper?: string
}

/**
 * Fresh projection runtime for a newly seen session. The optional voice-pack
 * provider (pet-center M4, issue #677) hands both chatter engines their
 * pools; engines resolve overrides at draw time, so swapping the provider's
 * pack re-voices live runtimes without rebuilding them.
 */
export function emptyProjectionRuntime(pools?: VoicePoolsProvider): ProjectionRuntime {
  return {
    activeTools: new Set(),
    commandTools: new Set(),
    toolInputs: new Map(),
    approvals: new Map(),
    closedAttempts: new Set(),
    stopped: false,
    testCalls: new Set(),
    officialEventsSeen: false,
    stepHadFailure: false,
    voice: new StatusVoice(pools),
    whispers: new WhisperEngine(pools),
  }
}

/** Keep tool names readable inside the compact status bubble. */
function displayToolName(name: string): string {
  const compact = name.replace(/\s+/g, ' ').trim() || '工具'
  return compact.length <= 24 ? compact : compact.slice(0, 21) + '...'
}

/** Whether a legacy phase is part of the pet's supported vocabulary. */
export function isActivityPhase(phase: string): phase is PetStateInput['phase'] {
  return ['idle', 'waiting', 'thinking', 'tool', 'review', 'done', 'failed'].includes(phase)
}

/**
 * Project the durable DSH session vocabulary into the pet's visual phases.
 * Unknown and log-only events do not disturb the last meaningful activity.
 * @param nowMs - injected wall clock for copy rotation and whisper pacing.
 */
export function projectOfficialEvent(
  event: SessionEvent,
  runtime: ProjectionRuntime,
  nowMs: number = Date.now(),
): PetActivityTransition | undefined {
  // Approval events belong to the optional approval plugin's SessionEventMap.
  // They overlay the live input. Deciding a request restores the latest
  // activity, including any tools that completed while the prompt was open.
  const type: string = event.type
  if (type === 'approval/asked' || type === 'approval/decided') {
    const data = event.data as { id?: unknown }
    if (runtime.stopped || typeof data?.id !== 'string' || !data.id) return undefined
    if (type === 'approval/asked') {
      runtime.approvals.set(data.id, { phase: 'waiting', workCue: 'approval', toolCategory: 'ask',
        waveKey: 'approval:' + data.id, line: '等待你批准操作' })
    } else if (!runtime.approvals.delete(data.id)) return undefined
    return { input: pendingAttention(runtime) ?? runtime.stream?.input ?? runtime.fallback ?? { phase: 'idle' } }
  }
  const transition = projectDurableEvent(event, runtime, nowMs)
  if (transition === undefined) return undefined
  runtime.fallback = transition.input
  // Late parallel tool events update the fallback without replacing live model generation.
  const priority = pendingAttention(runtime) ?? runtime.stream?.input
  return priority === undefined ? transition : { ...transition, input: priority, whisper: undefined }
}

function pendingAttention(runtime: ProjectionRuntime): PetStateInput | undefined {
  if (runtime.approvals.size) return runtime.approvals.values().next().value
  if (!runtime.toolInputs.size) return undefined
  const current = currentTool(runtime)
  return current?.workCue === 'ask' ? current : undefined
}

function toolCue(name: string, category: ReturnType<typeof toolCategory>, isTest: boolean): WorkCue | undefined {
  if (category === 'ask') return 'ask'
  if (category === 'wait') return 'wait-agent'
  if (category === 'subagent') return 'delegate'
  if (category === 'memory') return 'recall'
  if (category === 'read' && outputReader(name)) return 'read-output'
  if (category === 'read' || category === 'grep' || category === 'find' || category === 'ls') return 'read-files'
  if (category === 'shell' || commandTool(name)) return isTest ? 'test' : 'command'
  return undefined
}

/** Prefer an outstanding user question over any parallel machine work. */
function currentTool(runtime: ProjectionRuntime): PetStateInput | undefined {
  let latest: PetStateInput | undefined
  for (const input of runtime.toolInputs.values()) {
    if (input.workCue === 'ask') return input
    latest = input
  }
  return latest
}

function closeStream(runtime: ProjectionRuntime): void {
  if (runtime.stream) {
    runtime.closedAttempts.add(runtime.stream.attemptId)
    if (runtime.closedAttempts.size > 16) runtime.closedAttempts.delete(runtime.closedAttempts.values().next().value!)
  }
  runtime.stream = undefined
}

function projectDurableEvent(event: SessionEvent, runtime: ProjectionRuntime, nowMs: number): PetActivityTransition | undefined {
  // Merge-extended events can be present without the corresponding plugin
  // installed in the build environment. Use only their structured fields.
  const extension: string = event.type
  // A cancelled command can finish after turn/end. Its result is no longer
  // evidence of live work, even when the last frame was a user prompt.
  if (runtime.stopped && (extension === 'tool/result' || extension === 'tool/call' || extension === 'assistant/message')) return undefined
  if (!runtime.stopped && (extension === 'llm/retry' || extension === 'llm/retry-started')) {
    if (runtime.activeTools.size || runtime.stream?.input) return undefined
    return { input: { phase: 'waiting', workCue: 'retry', line: '等待模型重试' } }
  }
  if ((extension === 'compaction/start' || extension === 'compaction/summary')
    && (!runtime.stopped || (event.data as { turn?: number | null })?.turn === null)) {
    return { input: { phase: 'thinking', toolKind: 'result', workCue: 'compact', line: '整理对话上下文' } }
  }
  if (extension === 'compaction/end' && runtime.fallback?.workCue === 'compact') {
    if ((event.data as { turn?: number | null })?.turn === null) return { input: currentTool(runtime) ?? { phase: 'idle' } }
    return { input: currentTool(runtime) ?? { phase: 'waiting', workCue: 'first-token', line: runtime.voice.scene('waiting', nowMs) } }
  }
  if (!runtime.stopped && (extension === 'tool/ptc-dispatch-start' || extension === 'tool/ptc-dispatch')) {
    // Programmatic calls have their own IDs. A nested lookup must not
    // masquerade as the command that launched it or close the parent call.
    const data = event.data as { subCallId?: unknown; name?: unknown }
    if (typeof data?.subCallId !== 'string' || typeof data.name !== 'string') return undefined
    const id = 'nested:' + data.subCallId
    if (extension === 'tool/ptc-dispatch-start') {
      const category = toolCategory(data.name)
      runtime.toolInputs.set(id, {
        phase: category === 'wait' ? 'waiting' : 'tool', toolCategory: category,
        workCue: toolCue(data.name, category, false),
        ...(category === 'ask' || category === 'subagent' ? { waveKey: id } : {}),
        line: runtime.voice.tool(data.name, displayToolName(data.name), '', nowMs),
      })
      runtime.activeTools.add(id)
    } else if (!runtime.activeTools.delete(id)) return undefined
    else runtime.toolInputs.delete(id)
    return { input: currentTool(runtime) ?? { phase: 'thinking', toolKind: 'result', workCue: 'review-result', line: runtime.voice.scene('toolResult', nowMs) } }
  }
  switch (event.type) {
    case 'turn/start':
      closeStream(runtime)
      runtime.stopped = false
      runtime.approvals.clear()
      runtime.toolInputs.clear()
      runtime.activeTools.clear()
      runtime.commandTools.clear()
      runtime.testCalls.clear()
      runtime.stepHadFailure = false
      return { input: { phase: 'waiting', workCue: 'prepare', line: runtime.voice.scene('prepare', nowMs) } }
    case 'step/start':
      closeStream(runtime)
      runtime.stopped = false
      runtime.approvals.clear()
      runtime.toolInputs.clear()
      runtime.activeTools.clear()
      runtime.commandTools.clear()
      runtime.testCalls.clear()
      runtime.stepHadFailure = false
      return { input: { phase: 'waiting', workCue: 'first-token', line: runtime.voice.scene('waiting', nowMs) } }
    case 'assistant/message':
      // The durable message is committed before the stream's end notification.
      if (runtime.stream) runtime.stream.input = undefined
      return { input: currentTool(runtime) ?? { phase: 'review', workCue: 'review-result', line: runtime.voice.scene('review', nowMs) } }
    case 'tool/call': {
      const callId = String(event.data.callId)
      runtime.activeTools.add(callId)
      if (commandTool(event.data.name)) runtime.commandTools.add(callId)
      // A test-looking call is remembered so its result (the only place the
      // outcome is known) can wake the test-green mood later.
      if (looksLikeTestTool(event.data.name, event.data.arguments)) runtime.testCalls.add(callId)
      const category = toolCategory(event.data.name)
      const whisper = runtime.whispers.feed(whisperCategoryOf(category), nowMs)
      const input: PetStateInput = {
        phase: category === 'wait' ? 'waiting' : 'tool', toolCategory: category,
        workCue: toolCue(event.data.name, category, runtime.testCalls.has(callId)),
        ...(runtime.commandTools.has(callId) ? { toolKind: 'command' as const } : {}),
        ...(category === 'ask' || category === 'subagent' ? { waveKey: callId } : {}),
        line: runtime.voice.tool(event.data.name, displayToolName(event.data.name), toolArgHint(event.data.name, event.data.arguments), nowMs),
      }
      runtime.toolInputs.set(callId, input)
      return {
        input: currentTool(runtime) ?? input,
        ...(whisper === undefined ? {} : { whisper }),
      }
    }
    case 'tool/result': {
      // Session format V4 moved the call identity and the outcome onto the
      // tool-role message root; the content blocks no longer carry either.
      const { message } = event.data
      const callId = String(message.toolCallId)
      const failed = event.data.error !== undefined || message.isError === true
      const wasTest = runtime.testCalls.delete(callId)
      runtime.activeTools.delete(callId)
      runtime.commandTools.delete(callId)
      runtime.toolInputs.delete(callId)
      runtime.stepHadFailure ||= failed
      const whisper = failed
        ? runtime.whispers.result('fail', nowMs)
        : wasTest
          ? runtime.whispers.result('pass', nowMs)
          : undefined
      const whisperSpread = whisper === undefined ? {} : { whisper }
      if (runtime.activeTools.size > 0) {
        const remaining = currentTool(runtime)
        return {
          input: {
            phase: 'tool', ...remaining,
            line: remaining?.toolCategory === 'wait' || remaining?.toolCategory === 'ask' ? remaining.line : runtime.voice.toolRemaining(runtime.activeTools.size, nowMs),
          },
          ...whisperSpread,
        }
      }
      return runtime.stepHadFailure
        ? { input: { phase: 'failed', workCue: 'tool-error', line: runtime.voice.scene('toolFailed', nowMs) }, ...whisperSpread }
        : { input: { phase: 'thinking', toolKind: 'result', workCue: 'review-result', line: runtime.voice.scene('toolResult', nowMs) }, ...whisperSpread }
    }
    case 'turn/end': {
      closeStream(runtime)
      runtime.stopped = true
      runtime.approvals.clear()
      runtime.toolInputs.clear()
      runtime.activeTools.clear()
      runtime.commandTools.clear()
      runtime.testCalls.clear()
      switch (event.data.reason.kind) {
        case 'completed': {
          const whisper = runtime.whispers.result('done', nowMs)
          return {
            input: { phase: 'done', line: runtime.voice.scene('done', nowMs) },
            completedTurn: event.data.turn,
            ...(whisper === undefined ? {} : { whisper }),
          }
        }
        case 'error': {
          const whisper = runtime.whispers.result('fail', nowMs)
          return {
            input: { phase: 'failed', line: runtime.voice.scene('failed', nowMs) },
            ...(whisper === undefined ? {} : { whisper }),
          }
        }
        case 'max-tokens':
          return { input: { phase: 'failed', line: runtime.voice.scene('maxTokens', nowMs) } }
        case 'interrupted':
          return { input: { phase: 'failed', line: runtime.voice.scene('interrupted', nowMs) } }
        case 'blocked':
          return { input: { phase: 'waiting', workCue: 'blocked', line: runtime.voice.scene('blocked', nowMs) } }
        case 'aborted':
          // A stopped session settles to idle without a bubble: the pet
          // visibly calms down and the session drops out of the bubble stack.
          return { input: { phase: 'idle' } }
        default:
          // TurnEndReasonMap is merge-extensible; a newer ending must not
          // leave the pet showing stale in-progress work.
          return { input: { phase: 'idle' } }
      }
    }
    default:
      return undefined
  }
}

/**
 * Project one live `agent/assistant-stream` publication into the pet's visual
 * phases. Chunk frames are the alpha.2 replacement for the retired durable
 * `assistant/chunk` event: a reasoning delta keeps the pet thinking, a text
 * delta moves it to review. Streaming tool arguments retain their tool family;
 * start/end delimit generation so a previous footer rate never speeds up IO.
 */
export function projectAssistantStreamFrame(
  frame: AssistantStreamFrame,
  runtime: ProjectionRuntime,
  nowMs: number = Date.now(),
): PetActivityTransition | undefined {
  const transition = projectStream(frame, runtime, nowMs)
  const attention = pendingAttention(runtime)
  return transition && attention ? { input: attention } : transition
}

function projectStream(frame: AssistantStreamFrame, runtime: ProjectionRuntime, nowMs: number): PetActivityTransition | undefined {
  const attemptId = String(frame.attemptId ?? 'legacy')
  if (frame.type === 'start') {
    if (runtime.closedAttempts.has(attemptId) || runtime.stream?.attemptId === attemptId) return undefined
    closeStream(runtime)
    runtime.stopped = false
    runtime.stream = { attemptId, revision: frame.revision, toolNames: new Map() }
    runtime.fallback = currentTool(runtime) ?? { phase: 'waiting', workCue: 'first-token', line: runtime.voice.scene('waiting', nowMs) }
    return { input: runtime.fallback }
  }
  if (runtime.stopped || runtime.closedAttempts.has(attemptId)) return undefined
  if (!runtime.stream) {
    if (frame.type !== 'chunk') return undefined
    // Also supports enabling the plugin midway through a live attempt.
    runtime.stream = { attemptId, revision: -1, toolNames: new Map() }
  }
  const stream = runtime.stream
  if (stream.attemptId !== attemptId || (Number.isFinite(frame.revision) && frame.revision <= stream.revision)) return undefined
  stream.revision = frame.revision
  if (frame.type === 'end') {
    closeStream(runtime)
    return { input: runtime.fallback ?? { phase: 'review', line: runtime.voice.scene('review', nowMs) } }
  }
  const { chunk } = frame
  const generate = (input: PetStateInput, category: Parameters<WhisperEngine['feed']>[0]): PetActivityTransition => {
    stream.input = input
    const whisper = runtime.whispers.feed(category, nowMs)
    return { input, ...(whisper === undefined ? {} : { whisper }) }
  }
  if (chunk.type === 'reasoning-delta' && chunk.text.length > 0) {
    return generate({ phase: 'thinking', generation: 'reasoning', line: runtime.voice.scene('thinking', nowMs) }, 'thinking')
  }
  if (chunk.type === 'text-delta' && chunk.text.length > 0) {
    return generate({ phase: 'review', generation: 'text', line: runtime.voice.scene('review', nowMs) }, 'writing')
  }
  if (chunk.type === 'tool-call-delta') {
    const id = String(chunk.id)
    if (chunk.name) stream.toolNames.set(id, chunk.name)
    if (!chunk.argumentsDelta && !chunk.name) return undefined
    const name = stream.toolNames.get(id) ?? ''
    const category = toolCategory(name)
    return generate({ phase: 'tool', generation: 'tool-arguments', toolCategory: category,
      line: runtime.voice.tool(name, displayToolName(name), '', nowMs) }, whisperCategoryOf(category))
  }
  if (chunk.type === 'finish') {
    stream.input = undefined
    return { input: runtime.fallback ?? { phase: 'review', line: runtime.voice.scene('review', nowMs) } }
  }
  return undefined
}

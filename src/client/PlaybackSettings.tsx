import { useEffect, useRef, useState } from 'react'
import { animationFps, animationMode, optionalFps, tickSlope, tickIntercept, effectiveFps, DEFAULT_TICK_SLOPE, DEFAULT_TICK_INTERCEPT, MIN_TICK_SLOPE, MAX_TICK_SLOPE, MIN_TICK_INTERCEPT, MAX_TICK_INTERCEPT, type AnimationMode } from '../animation.ts'
import type { PetStateView } from '../service.ts'
import { desktopConnection, desktopRequest } from './desktop-connection.ts'
import { petJson, petServiceFailure, type PetServiceStatus } from './pet-api.ts'
import { t } from './locales.ts'
import { BUBBLE_SCALE_MIN, BUBBLE_SCALE_MAX, BUBBLE_SCALE_STEP } from '../persist.ts'

async function request(action: string, body?: unknown, sessionId?: string): Promise<any> {
  const state = sessionId === undefined ? 'state' : 'state?current=' + encodeURIComponent(sessionId)
  return petJson('/api/pet/' + (action === 'config' ? 'set-config' : state), body === undefined ? {} : {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
}

/** Also works in aggregate profiles that do not expose a Host settings form. */
export function PlaybackSettings({ hasPetPicker = false, sessionId, choices = [] }: {
  hasPetPicker?: boolean
  sessionId?: string
  choices?: readonly { value: string; label: string }[]
} = {}) {
  const [snapshot, setSnapshot] = useState<PetStateView | null>(null)
  const [mode, setMode] = useState<AnimationMode>('fixed')
  const [fps, setFps] = useState('12')
  const [limitRunning, setLimitRunning] = useState(false)
  const [runLimit, setRunLimit] = useState('60')
  const [customActions, setCustomActions] = useState(false)
  const [actionFps, setActionFps] = useState('12')
  const [slope, setSlope] = useState(String(DEFAULT_TICK_SLOPE))
  const [intercept, setIntercept] = useState(String(DEFAULT_TICK_INTERCEPT))
  const [guardRunning, setGuardRunning] = useState(true)
  const [runCeiling, setRunCeiling] = useState('60')
  const [runFloor, setRunFloor] = useState('8')
  const [perSession, setPerSession] = useState(false)
  const [companion, setCompanion] = useState(false)
  const [reload, setReload] = useState(0)
  // Only fetched when the switch is off: with per-model pets on, this choice has
  // no effect on what is drawn, so there is nothing to pick.
  const [pets, setPets] = useState<{ id: string; displayName: string }[]>([])
  const [fallbackBusy, setFallbackBusy] = useState(false)
  const [desktop, setDesktop] = useState(true)
  const [multi, setMulti] = useState(false)
  const [bubbleOnly, setBubbleOnly] = useState(false)
  const [bubbleScale, setBubbleScale] = useState('1')
  const bubbleScaleEdited = useRef(false)
  const [hoverPanel, setHoverPanel] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editRevision, setEditRevision] = useState(0)
  const mounted = useRef(true)
  const epoch = useRef(0)
  const saveTimer = useRef<number | undefined>(undefined)
  const saveFlight = useRef(false)
  const pendingSave = useRef<{ payload: Record<string, unknown>; revision: number; epoch: number } | undefined>(undefined)
  const runSave = useRef<() => Promise<void>>(async () => {})
  const [serviceStatus, setServiceStatus] = useState<PetServiceStatus>('loading')
  useEffect(() => {
    let alive = true
    let timer: number | undefined
    let selected: string | undefined
    const refresh = () => request('state', undefined, hasPetPicker ? sessionId ?? '' : undefined).then((state: PetStateView) => {
      if (!alive) return
      if (typeof state.pet?.id !== 'string' || !state.display) throw new Error('Invalid pet service state')
      setSnapshot(state)
      setServiceStatus('ready')
      const selectedId = state.selectedPetId ?? state.pet.id
      const display = state.selectedDisplay ?? state.display
      if (selected !== selectedId) {
        epoch.current++; pendingSave.current = undefined; window.clearTimeout(saveTimer.current); setEditRevision(0); setMessage('')
        selected = selectedId
        setMode(animationMode(display.animationMode)); setFps(String(animationFps(display.animationFps)))
        const limit = optionalFps(display.animationRunFpsLimit), actions = optionalFps(display.animationActionFps)
        setLimitRunning(limit > 0); setRunLimit(String(limit || 60))
        setCustomActions(actions > 0); setActionFps(String(actions || 12))
        setSlope(String(tickSlope(display.animationTickSlope)))
        setIntercept(String(tickIntercept(display.animationTickIntercept)))
        // An absent field means this Host never reported the guard, not that the
        // user disabled it. Treating undefined as "off" would make the first
        // unrelated edit persist 0/0 and silently remove the protection.
        const reportsGuards = display.animationRunFpsCeiling !== undefined
          || display.animationRunFpsFloor !== undefined
        const ceiling = optionalFps(display.animationRunFpsCeiling)
        const floor = optionalFps(display.animationRunFpsFloor)
        setGuardRunning(reportsGuards ? (ceiling > 0 || floor > 0) : true)
        setRunCeiling(String(reportsGuards && floor > 0 ? ceiling : ceiling || 60))
        setRunFloor(String(reportsGuards ? floor : 8))
        setPerSession(display.perSessionModels === true)
        setCompanion(display.companionMode === true)
        setDesktop(display.desktopEnabled !== false)
        setMulti(display.multiPetEnabled === true)
        setBubbleOnly(display.bubbleOnly === true)
        setBubbleScale(String(display.bubbleScale ?? 1)); bubbleScaleEdited.current = false
        setHoverPanel(display.hoverPanelEnabled === true)
      } else if (!bubbleScaleEdited.current) {
        setBubbleScale(String(display.bubbleScale ?? 1))
      }
    }).catch((error) => {
      if (alive) { setServiceStatus(petServiceFailure(error)); setMessage('') }
    }).finally(() => {
      if (alive) timer = window.setTimeout(() => void refresh(), 2000)
    })
    void refresh()
    return () => { alive = false; window.clearTimeout(timer) }
  }, [hasPetPicker, sessionId, reload])
  const connected = serviceStatus === 'ready' && snapshot !== null
  const validLinear = slope.trim() !== '' && Number.isFinite(Number(slope)) && Number(slope) >= MIN_TICK_SLOPE && Number(slope) <= MAX_TICK_SLOPE
    && intercept.trim() !== '' && Number.isFinite(Number(intercept)) && Number(intercept) >= MIN_TICK_INTERCEPT && Number(intercept) <= MAX_TICK_INTERCEPT
  const positiveFps = (value: string) => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 1
  const validFps = positiveFps(fps)
  const validLimit = !limitRunning || positiveFps(runLimit)
  const validActions = !customActions || positiveFps(actionFps)
  const validCeiling = !guardRunning || runCeiling.trim() === '0' || positiveFps(runCeiling)
  const validFloor = !guardRunning || ((runFloor.trim() === '0' || positiveFps(runFloor)) && (!Number(runCeiling) || Number(runFloor) <= Number(runCeiling)))
  const savedLimit = limitRunning ? Number(runLimit) : 0
  const savedActions = customActions ? Number(actionFps) : 0
  const savedCeiling = guardRunning ? Number(runCeiling) : 0
  const savedFloor = guardRunning ? Number(runFloor) : 0
  const scaleValue = Number(bubbleScale), scaleSteps = scaleValue / BUBBLE_SCALE_STEP
  const validBubbleScale = bubbleScale.trim() !== '' && Number.isFinite(scaleValue)
    && scaleValue >= BUBBLE_SCALE_MIN && scaleValue <= BUBBLE_SCALE_MAX && Math.abs(scaleSteps - Math.round(scaleSteps)) < 1e-8
  const valid = validFps && validLimit && validActions && validBubbleScale && validCeiling && validFloor && (mode !== 'tick' || validLinear)
  runSave.current = async () => {
    const pending = pendingSave.current
    if (!pending || saveFlight.current || !connected || !mounted.current) return
    saveFlight.current = true; setSaving(true); setMessage('')
    let failed = false
    try {
      const result = await request('config', pending.payload)
      if (result.ok !== true || Object.entries(pending.payload).some(([key, value]) => key !== 'petId' && result.display?.[key] !== value)) throw new Error('设置未保存')
      if (pendingSave.current === pending) {
        pendingSave.current = undefined
        if (mounted.current && pending.epoch === epoch.current) {
          bubbleScaleEdited.current = false
          setMessage('已保存')
        }
      }
    } catch {
      failed = true
      if (mounted.current && pending.epoch === epoch.current) setMessage('自动保存失败，设置保留，稍后自动重试。')
    } finally {
      saveFlight.current = false
      if (mounted.current) {
        setSaving(false)
        if (pendingSave.current) { window.clearTimeout(saveTimer.current); saveTimer.current = window.setTimeout(() => void runSave.current(), failed ? 3000 : 0) }
      }
    }
  }
  useEffect(() => {
    if (!editRevision) return
    window.clearTimeout(saveTimer.current)
    if (!valid) { pendingSave.current = undefined; setMessage('输入有效后自动保存'); return }
    const linear = validLinear ? { animationTickSlope: Number(slope), animationTickIntercept: Number(intercept) } : {}
    pendingSave.current = { revision: editRevision, epoch: epoch.current, payload: { petId: snapshot?.selectedPetId ?? snapshot?.pet.id, companionMode: companion, animationMode: mode, animationFps: Number(fps), animationRunFpsLimit: savedLimit, animationActionFps: savedActions, animationRunFpsCeiling: savedCeiling, animationRunFpsFloor: savedFloor, perSessionModels: perSession, desktopEnabled: desktop, multiPetEnabled: multi, bubbleOnly, hoverPanelEnabled: hoverPanel, ...linear,
      ...(bubbleScaleEdited.current ? { bubbleScale: scaleValue } : {}) } }
    setMessage('待自动保存…')
    saveTimer.current = window.setTimeout(() => void runSave.current(), 0)
  }, [editRevision])
  useEffect(() => {
    if (connected && pendingSave.current && !saveFlight.current) { window.clearTimeout(saveTimer.current); saveTimer.current = window.setTimeout(() => void runSave.current(), 0) }
  }, [connected])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; window.clearTimeout(saveTimer.current) } }, [])
  async function resetPosition() {
    const bridge = desktopConnection(snapshot?.desktop)
    if (!bridge || busy || !connected) return
    setBusy(true)
    try {
      const result = await bridge.resetPosition()
      setMessage(result.active ? '宠物窗口已归位' : '请先启用独立桌面宠物。')
    } catch { setMessage('归位失败，请重试。') }
    finally { setBusy(false) }
  }
  const rate = snapshot?.performance?.tokensPerSecond
  const desktopStatus = snapshot?.desktop
  useEffect(() => {
    if (hasPetPicker || perSession || pets.length) return
    let alive = true
    petJson<{ id: string; displayName: string }[]>('/api/pet/pets?summary=1')
      .then(list => { if (alive && Array.isArray(list)) setPets(list) })
      .catch(() => {})
    return () => { alive = false }
  }, [hasPetPicker, perSession, pets.length])
  async function chooseFallback(petId: string) {
    if (busy || fallbackBusy || !connected || snapshot?.pet.id === petId) return
    setFallbackBusy(true); setMessage('')
    try {
      const result = await petJson<{ ok?: boolean; petId?: string }>('/api/pet/set-pet', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ petId }),
      })
      if (result.ok !== true || result.petId !== petId) throw new Error('未保存')
      setMessage('已保存')
    } catch { setMessage('切换形象失败，请重试。') }
    finally { setFallbackBusy(false) }
  }
  async function changeScope(sharedPlayback: boolean) {
    if (!snapshot || busy || saving || pendingSave.current) return
    setBusy(true)
    try {
      const result = await request('config', { petId: snapshot.selectedPetId ?? snapshot.pet.id, sharedPlayback })
      if (!result.ok || result.display?.sharedPlayback !== sharedPlayback) throw new Error('未保存')
      setReload(value => value + 1)
    } catch { setMessage('速度设置切换失败，请重试。') }
    finally { setBusy(false) }
  }
  async function chooseSessionPet(petId: string) {
    if (!sessionId || busy) return
    setBusy(true)
    try {
      const result = await petJson<{ ok: boolean; petId: string }>('/api/pet/session-pet', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, petId }),
      })
      if (!result.ok || result.petId !== petId) throw new Error('未保存')
      setReload(value => value + 1)
    } catch { setMessage('对话形象切换失败，请重试。') }
    finally { setBusy(false) }
  }
  function comfortablePlayback() {
    setMode('tick')
    setFps('12')
    setSlope(String(1 / 12))
    setIntercept('6')
    setLimitRunning(false)
    setGuardRunning(true)
    setRunFloor('8')
    setRunCeiling('24')
    setEditRevision(value => value + 1)
  }
  async function retryDesktop() {
    if (busy || !connected) return
    setBusy(true)
    try {
      await desktopRequest('retry')
      setMessage('正在重新准备独立窗口…')
    } catch { setMessage('重试失败，请稍后再试。') }
    finally { setBusy(false) }
  }
  return <section data-pet-controls style={{ padding: 16, border: '1px solid #7775', borderRadius: 12, display: 'grid', gap: 10, color: 'inherit', fontSize: 13 }}>
    <strong>{snapshot?.pet.displayName ?? '当前形象'} · 生成速度动画</strong>
    {serviceStatus !== 'ready' && <p role="status">{t(serviceStatus === 'authorization' ? 'settings.serviceAuthorization'
      : serviceStatus === 'loading' ? 'settings.serviceLoading' : 'settings.serviceUnavailable')}</p>}
    <fieldset disabled={!connected || busy} onChange={() => setEditRevision(value => value + 1)} style={{ display: 'grid', gap: 10, border: 0, padding: 0, margin: 0, minWidth: 0 }}>
    <label><input aria-label="按模型自动换形象" type="checkbox" checked={perSession} onChange={e => setPerSession(e.target.checked)} /> 按模型自动换形象</label>
    <div style={{ opacity: .8, lineHeight: 1.6 }}>{perSession
      ? '默认跟随对话模型，可在下方「当前对话形象」单独指定。DeepSeek 默认使用蓝毛大肥鱼，无法匹配时使用设置页上方的备用宠物。'
      : '所有对话统一使用指定的宠物，启动时直接显示该形象。'}</div>
    {snapshot?.petSource && <div>当前形象 · {snapshot.pet.displayName} · {({ fixed: '统一指定', session: '对话指定', model: '模型匹配', fallback: '备用形象' })[snapshot.petSource]}</div>}
    {perSession && sessionId && choices.length > 0 && <label>当前对话形象 <select aria-label="当前对话形象"
      value={snapshot?.petSource === 'session' ? snapshot.pet.id : ''} disabled={saving}
      onChange={e => { e.stopPropagation(); void chooseSessionPet(e.target.value) }}>
      <option value="">跟随模型</option>
      {choices.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
    </select></label>}
    <label>陪伴方式 <select aria-label="陪伴方式" value={companion ? 'companion' : 'work'} onChange={e => setCompanion(e.target.value === 'companion')}>
      <option value="work">工作优先</option><option value="companion">陪伴优先</option>
    </select></label>
    <div style={{ opacity: .8 }}>工作优先时减少空闲互动。两种方式都会在任务开始时让出画面。</div>
    <label><input aria-label="所有角色共用速度设置" type="checkbox" checked={snapshot?.display.sharedPlayback !== false} disabled={saving}
      onChange={e => { e.stopPropagation(); void changeScope(e.target.checked) }} /> 所有角色共用速度设置</label>
    {snapshot?.display.sharedPlayback === false && <div>正在编辑 {choices.find(c => c.value === snapshot.selectedPetId)?.label ?? snapshot.pet.displayName} 的独立速度。</div>}
    <button type="button" style={{ justifySelf: 'start' }} onClick={comfortablePlayback}>使用舒适工作预设 · 8–24 FPS</button>
    <label><input aria-label="仅显示状态气泡（无宠物图）" type="checkbox" checked={bubbleOnly} onChange={e => setBubbleOnly(e.target.checked)} /> 仅显示状态气泡（无宠物图）</label>
    <div style={{ opacity: .8 }}>隐藏形象，仅保留可拖动的任务状态气泡；空闲时常驻「随时就绪」。左键唤出 DSH，右键抚摸并展开看板。</div>
    {bubbleOnly && <>
      <label>气泡大小倍率 <input aria-label="气泡大小倍率" type="number" min={BUBBLE_SCALE_MIN} max={BUBBLE_SCALE_MAX} step={BUBBLE_SCALE_STEP} value={bubbleScale}
        onChange={e => { bubbleScaleEdited.current = true; setBubbleScale(e.target.value) }} style={{ width: 88 }} /></label>
      <div style={{ opacity: .8 }}>调整气泡文字、内边距和宽度，修改后自动保存。字号范围为 10–24px。</div>
    </>}
    {!validBubbleScale && <div role="alert">气泡大小倍率需为 0.5–2，按 0.05 递增；当前输入尚未提交保存。</div>}
    <label><input aria-label="悬停展开看板" type="checkbox" checked={hoverPanel} onChange={e => setHoverPanel(e.target.checked)} /> 悬停展开看板</label>
    <div style={{ opacity: .8 }}>默认关闭，鼠标经过时不展开补充能量、对话专宠和隐藏面板。右键抚摸并打开看板；开启后也可悬停展开。</div>
    <label>左右跑动模式 <select aria-label="播放模式" value={mode} onChange={e => setMode(e.target.value as AnimationMode)}>
      <option value="fixed">固定 FPS</option><option value="native">素材原速</option><option value="tick">Tick · 跟随底部 tok/s</option>
    </select></label>
    <label>{mode === 'tick' ? '无统计数据时的 FPS' : '左右跑动 FPS'} <input aria-label="动画 FPS" type="number" min="1" step="any" value={fps} disabled={mode === 'native'} onChange={e => setFps(e.target.value)} style={{ width: 88 }} /></label>
    {!validFps && <div role="alert">帧率需为不小于 1 的有效数字；当前输入尚未提交保存。</div>}
    <div style={{ opacity: .8, lineHeight: 1.6 }}>思考、回答及其他工具参数生成向右跑；写文件、编辑和补丁内容生成向左跑。左右跑动默认不设上限，所有形象使用同一规则。</div>
    <label><input aria-label="限制左右跑动帧率" type="checkbox" checked={limitRunning} onChange={e => setLimitRunning(e.target.checked)} /> 限制左右跑动帧率</label>
    {limitRunning && <label>左右跑动最高 FPS <input aria-label="左右跑动最高 FPS" type="number" min="1" step="any" value={runLimit} onChange={e => setRunLimit(e.target.value)} style={{ width: 88 }} /></label>}
    {!validLimit && <div role="alert">左右跑动上限需为不小于 1 的有效数字。</div>}
    <label><input aria-label="帧率护栏" type="checkbox" checked={guardRunning} onChange={e => setGuardRunning(e.target.checked)} /> 帧率护栏（推荐开启）</label>
    {guardRunning && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      <label>下限 <input aria-label="帧率下限" type="number" min="0" step="any" value={runFloor} onChange={e => setRunFloor(e.target.value)} style={{ width: 72 }} /> FPS</label>
      <label>上限 <input aria-label="帧率上限" type="number" min="0" step="any" value={runCeiling} onChange={e => setRunCeiling(e.target.value)} style={{ width: 72 }} /> FPS</label>
    </div>}
    {!validCeiling && <div role="alert">上限填 0 关闭，或填写至少 1 的数字。</div>}
    {!validFloor && <div role="alert">下限填 0 关闭，或填写至少 1 且不超过上限的数字。</div>}
    <div style={{ opacity: .8, lineHeight: 1.6 }}>Tick 公式没有天然上限：速度很高时它会让渲染器空转解码看不见的帧，速度很低时又慢到几乎不动。下限默认 8 FPS、上限默认 60 FPS，只在左右跑动上生效；设为 0 即关闭对应一侧。关闭护栏则完全按公式计算。</div>
    {snapshot?.pet.id === 'blue-whale-business' && <div style={{ opacity: .8 }}>商务小蓝鲸的形象和占位底板统一为设定大小的 75%，主宠物与后台小宠物均生效。</div>}
    {mode === 'tick' && <>
      <div>FPS = k × 底部 tok/s + b；{limitRunning ? `上限由你设为 ${runLimit} FPS。` : '未设置上限。'}</div>
      <label>斜率 k <input aria-label="斜率 k" type="number" min={MIN_TICK_SLOPE} max={MAX_TICK_SLOPE} step="any" value={slope} onChange={e => setSlope(e.target.value)} style={{ width: 180 }} /></label>
      <label>截距 b（FPS） <input aria-label="截距 b" type="number" min={MIN_TICK_INTERCEPT} max={MAX_TICK_INTERCEPT} step="any" value={intercept} onChange={e => setIntercept(e.target.value)} style={{ width: 96 }} /></label>
      <div style={{ opacity: .8, lineHeight: 1.6 }}>k 控制速度每增加 1 tok/s 时增加多少 FPS；b 控制起始帧率。跟随当前会话底栏统计，步骤完成后更新。</div>
      {!validLinear && <div role="alert">k 需在 {MIN_TICK_SLOPE}–{MAX_TICK_SLOPE} 之间，b 需在 {MIN_TICK_INTERCEPT}–{MAX_TICK_INTERCEPT} 之间。</div>}
      {validLinear && validLimit && validFps && <div>{rate === undefined ? `底栏暂无速度，使用备用 ${effectiveFps({ animationFps: Number(fps), animationRunFpsLimit: savedLimit, animationRunFpsCeiling: savedCeiling, animationRunFpsFloor: savedFloor })} FPS` : `预览：${rate} tok/s → ${effectiveFps({ animationMode: 'tick', animationTickSlope: Number(slope), animationTickIntercept: Number(intercept), animationRunFpsLimit: savedLimit, animationRunFpsCeiling: savedCeiling, animationRunFpsFloor: savedFloor }, rate)?.toFixed(1)} FPS`}</div>}
    </>}
    <label><input aria-label="自设其他动作速率" type="checkbox" checked={customActions} onChange={e => setCustomActions(e.target.checked)} /> 自设其他动作速率</label>
    {customActions && <label>其他动作 FPS <input aria-label="其他动作 FPS" type="number" min="1" step="any" value={actionFps} onChange={e => setActionFps(e.target.value)} style={{ width: 88 }} /></label>}
    <div style={{ opacity: .8 }}>用于待机、挥手、喂食等非左右跑动动作，与 tok/s 无关。可以自行填写 FPS，不设 12 或 60 FPS 上限；关闭时保留素材原速。</div>
    {!validActions && <div role="alert">其他动作帧率需为不小于 1 的有效数字。</div>}
    <label><input aria-label="多宠物模式" type="checkbox" checked={multi} onChange={e => setMulti(e.target.checked)} /> 多宠物模式</label>
    <div style={{ opacity: .8, lineHeight: 1.6 }}>{multi
      ? bubbleOnly ? '活跃对话各显示一个状态气泡，分别跟随所属任务。左键点气泡唤出 DSH 并查看对应对话；查看后切到其他对话时回收。' : '活跃对话各一只，分别跟随自己的 tok/s；主对话保持原大小，其余为 52.7% 且不弹气泡。新建、尺寸切换或拖动结束时自动避让。后台对话结束后，小宠物保留等待查看；点开对话或单击小宠物即可查看并变为主宠物，不需要输入文字。查看后切到其他对话时回收。'
      : '仅显示当前对话的宠物、动作、气泡与 tok/s。'}</div>
    {!hasPetPicker && !perSession && <label>统一使用的形象 <select aria-label="统一使用的形象" value={snapshot?.pet.id ?? ''} disabled={!connected || busy || fallbackBusy}
      onChange={e => { e.stopPropagation(); void chooseFallback(e.target.value) }} style={{ maxWidth: 240 }}>
      {(pets.length ? pets : [{ id: snapshot?.pet.id ?? '', displayName: snapshot?.pet.displayName ?? '当前形象' }])
        .map(pet => <option key={pet.id} value={pet.id}>{pet.displayName}</option>)}
    </select></label>}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{[['#c7edcc','GPT · 豆沙绿'],['#d97941','Claude · 橙'],['#24262d','Kimi · 黑'],['#570763','GLM · 暗清华紫'],['#6c9cda','DS · 原色']].map(([color,label]) => <span key={label}><i style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', background: color, border: '1px solid #888', marginRight: 4 }} />{label}</span>)}</div>
    <div style={{ opacity: .8 }}>多宠物模式下，蓝毛大肥鱼和 AI 姐妹从原色和 12 套发色与服装搭配中随机选取，保留原画肤色。同一对话保持同一配色。鲸鱼娘优先用模型对应色，撞色时也会换装。商务小蓝鲸沿用五套基础色。</div>
    <div style={{ opacity: .8, lineHeight: 1.6 }}>所有宠物共享累计：喂食次数、亲密度和小鱼干统一记录。各对话的完成奖励汇入同一份记录，切换对话、开关多宠物或重启都不会拆分或重置。</div>
    <label><input type="checkbox" checked={desktop} onChange={e => setDesktop(e.target.checked)} /> 独立桌面宠物</label>
    <div style={{ opacity: .8 }}>主窗口隐藏或最小化后继续显示；退出 DSH 后关闭。独立窗口异常时自动重试恢复，仍可手动重试或归位。</div>
    {desktopStatus?.supported && <div data-pet-desktop-status={desktopStatus.state}>
      {desktopStatus.state === 'starting' ? '正在首次准备独立窗口，请稍候…'
        : desktopStatus.state === 'error' ? desktopStatus.message ?? '独立窗口暂不可用，请重试。'
        : desktopStatus.active ? `独立窗口已运行 · ${desktopStatus.version}` : '独立窗口已随插件集成，保存并启用后自动显示。'}
      {desktopStatus.state === 'error' && <button type="button" disabled={busy} onClick={() => void retryDesktop()}>重试独立窗口</button>}
    </div>}
    {(desktopStatus?.supported || window.dshPetDesktop) && <div><button type="button" onClick={() => void resetPosition()} disabled={busy}>宠物窗口归位</button></div>}
    {desktopStatus && !desktopStatus.supported && !window.dshPetDesktop && <div>独立窗口支持 Windows 原生 DSH；当前环境使用应用内宠物。</div>}
    <div role="status">{saving ? '正在自动保存…' : message || '自动保存 · 修改即生效'}</div>
    </fieldset>
  </section>
}

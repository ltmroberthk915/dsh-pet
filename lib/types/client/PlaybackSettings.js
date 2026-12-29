import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { animationFps, animationMode, optionalFps, tickSlope, tickIntercept, effectiveFps, DEFAULT_TICK_SLOPE, DEFAULT_TICK_INTERCEPT, MIN_TICK_SLOPE, MAX_TICK_SLOPE, MIN_TICK_INTERCEPT, MAX_TICK_INTERCEPT } from "../animation.js";
import { desktopConnection, desktopRequest } from "./desktop-connection.js";
import { petJson, petServiceFailure } from "./pet-api.js";
import { t } from "./locales.js";
import { BUBBLE_SCALE_MIN, BUBBLE_SCALE_MAX, BUBBLE_SCALE_STEP } from "../persist.js";
async function request(action, body, sessionId) {
    const state = sessionId === undefined ? 'state' : 'state?current=' + encodeURIComponent(sessionId);
    return petJson('/api/pet/' + (action === 'config' ? 'set-config' : state), body === undefined ? {} : {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
}
/** Also works in aggregate profiles that do not expose a Host settings form. */
export function PlaybackSettings({ hasPetPicker = false, sessionId, choices = [] } = {}) {
    const [snapshot, setSnapshot] = useState(null);
    const [mode, setMode] = useState('fixed');
    const [fps, setFps] = useState('12');
    const [limitRunning, setLimitRunning] = useState(false);
    const [runLimit, setRunLimit] = useState('60');
    const [customActions, setCustomActions] = useState(false);
    const [actionFps, setActionFps] = useState('12');
    const [slope, setSlope] = useState(String(DEFAULT_TICK_SLOPE));
    const [intercept, setIntercept] = useState(String(DEFAULT_TICK_INTERCEPT));
    const [guardRunning, setGuardRunning] = useState(true);
    const [runCeiling, setRunCeiling] = useState('60');
    const [runFloor, setRunFloor] = useState('8');
    const [perSession, setPerSession] = useState(false);
    const [companion, setCompanion] = useState(false);
    const [reload, setReload] = useState(0);
    // Only fetched when the switch is off: with per-model pets on, this choice has
    // no effect on what is drawn, so there is nothing to pick.
    const [pets, setPets] = useState([]);
    const [fallbackBusy, setFallbackBusy] = useState(false);
    const [desktop, setDesktop] = useState(true);
    const [multi, setMulti] = useState(false);
    const [bubbleOnly, setBubbleOnly] = useState(false);
    const [bubbleScale, setBubbleScale] = useState('1');
    const bubbleScaleEdited = useRef(false);
    const [hoverPanel, setHoverPanel] = useState(false);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [saving, setSaving] = useState(false);
    const [editRevision, setEditRevision] = useState(0);
    const mounted = useRef(true);
    const epoch = useRef(0);
    const saveTimer = useRef(undefined);
    const saveFlight = useRef(false);
    const pendingSave = useRef(undefined);
    const runSave = useRef(async () => { });
    const [serviceStatus, setServiceStatus] = useState('loading');
    useEffect(() => {
        let alive = true;
        let timer;
        let selected;
        const refresh = () => request('state', undefined, hasPetPicker ? sessionId ?? '' : undefined).then((state) => {
            if (!alive)
                return;
            if (typeof state.pet?.id !== 'string' || !state.display)
                throw new Error('Invalid pet service state');
            setSnapshot(state);
            setServiceStatus('ready');
            const selectedId = state.selectedPetId ?? state.pet.id;
            const display = state.selectedDisplay ?? state.display;
            if (selected !== selectedId) {
                epoch.current++;
                pendingSave.current = undefined;
                window.clearTimeout(saveTimer.current);
                setEditRevision(0);
                setMessage('');
                selected = selectedId;
                setMode(animationMode(display.animationMode));
                setFps(String(animationFps(display.animationFps)));
                const limit = optionalFps(display.animationRunFpsLimit), actions = optionalFps(display.animationActionFps);
                setLimitRunning(limit > 0);
                setRunLimit(String(limit || 60));
                setCustomActions(actions > 0);
                setActionFps(String(actions || 12));
                setSlope(String(tickSlope(display.animationTickSlope)));
                setIntercept(String(tickIntercept(display.animationTickIntercept)));
                // An absent field means this Host never reported the guard, not that the
                // user disabled it. Treating undefined as "off" would make the first
                // unrelated edit persist 0/0 and silently remove the protection.
                const reportsGuards = display.animationRunFpsCeiling !== undefined
                    || display.animationRunFpsFloor !== undefined;
                const ceiling = optionalFps(display.animationRunFpsCeiling);
                const floor = optionalFps(display.animationRunFpsFloor);
                setGuardRunning(reportsGuards ? (ceiling > 0 || floor > 0) : true);
                setRunCeiling(String(reportsGuards && floor > 0 ? ceiling : ceiling || 60));
                setRunFloor(String(reportsGuards ? floor : 8));
                setPerSession(display.perSessionModels === true);
                setCompanion(display.companionMode === true);
                setDesktop(display.desktopEnabled !== false);
                setMulti(display.multiPetEnabled === true);
                setBubbleOnly(display.bubbleOnly === true);
                setBubbleScale(String(display.bubbleScale ?? 1));
                bubbleScaleEdited.current = false;
                setHoverPanel(display.hoverPanelEnabled === true);
            }
            else if (!bubbleScaleEdited.current) {
                setBubbleScale(String(display.bubbleScale ?? 1));
            }
        }).catch((error) => {
            if (alive) {
                setServiceStatus(petServiceFailure(error));
                setMessage('');
            }
        }).finally(() => {
            if (alive)
                timer = window.setTimeout(() => void refresh(), 2000);
        });
        void refresh();
        return () => { alive = false; window.clearTimeout(timer); };
    }, [hasPetPicker, sessionId, reload]);
    const connected = serviceStatus === 'ready' && snapshot !== null;
    const validLinear = slope.trim() !== '' && Number.isFinite(Number(slope)) && Number(slope) >= MIN_TICK_SLOPE && Number(slope) <= MAX_TICK_SLOPE
        && intercept.trim() !== '' && Number.isFinite(Number(intercept)) && Number(intercept) >= MIN_TICK_INTERCEPT && Number(intercept) <= MAX_TICK_INTERCEPT;
    const positiveFps = (value) => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 1;
    const validFps = positiveFps(fps);
    const validLimit = !limitRunning || positiveFps(runLimit);
    const validActions = !customActions || positiveFps(actionFps);
    const validCeiling = !guardRunning || runCeiling.trim() === '0' || positiveFps(runCeiling);
    const validFloor = !guardRunning || ((runFloor.trim() === '0' || positiveFps(runFloor)) && (!Number(runCeiling) || Number(runFloor) <= Number(runCeiling)));
    const savedLimit = limitRunning ? Number(runLimit) : 0;
    const savedActions = customActions ? Number(actionFps) : 0;
    const savedCeiling = guardRunning ? Number(runCeiling) : 0;
    const savedFloor = guardRunning ? Number(runFloor) : 0;
    const scaleValue = Number(bubbleScale), scaleSteps = scaleValue / BUBBLE_SCALE_STEP;
    const validBubbleScale = bubbleScale.trim() !== '' && Number.isFinite(scaleValue)
        && scaleValue >= BUBBLE_SCALE_MIN && scaleValue <= BUBBLE_SCALE_MAX && Math.abs(scaleSteps - Math.round(scaleSteps)) < 1e-8;
    const valid = validFps && validLimit && validActions && validBubbleScale && validCeiling && validFloor && (mode !== 'tick' || validLinear);
    runSave.current = async () => {
        const pending = pendingSave.current;
        if (!pending || saveFlight.current || !connected || !mounted.current)
            return;
        saveFlight.current = true;
        setSaving(true);
        setMessage('');
        let failed = false;
        try {
            const result = await request('config', pending.payload);
            if (result.ok !== true || Object.entries(pending.payload).some(([key, value]) => key !== 'petId' && result.display?.[key] !== value))
                throw new Error('设置未保存');
            if (pendingSave.current === pending) {
                pendingSave.current = undefined;
                if (mounted.current && pending.epoch === epoch.current) {
                    bubbleScaleEdited.current = false;
                    setMessage('已保存');
                }
            }
        }
        catch {
            failed = true;
            if (mounted.current && pending.epoch === epoch.current)
                setMessage('自动保存失败，设置保留，稍后自动重试。');
        }
        finally {
            saveFlight.current = false;
            if (mounted.current) {
                setSaving(false);
                if (pendingSave.current) {
                    window.clearTimeout(saveTimer.current);
                    saveTimer.current = window.setTimeout(() => void runSave.current(), failed ? 3000 : 0);
                }
            }
        }
    };
    useEffect(() => {
        if (!editRevision)
            return;
        window.clearTimeout(saveTimer.current);
        if (!valid) {
            pendingSave.current = undefined;
            setMessage('输入有效后自动保存');
            return;
        }
        const linear = validLinear ? { animationTickSlope: Number(slope), animationTickIntercept: Number(intercept) } : {};
        pendingSave.current = { revision: editRevision, epoch: epoch.current, payload: { petId: snapshot?.selectedPetId ?? snapshot?.pet.id, companionMode: companion, animationMode: mode, animationFps: Number(fps), animationRunFpsLimit: savedLimit, animationActionFps: savedActions, animationRunFpsCeiling: savedCeiling, animationRunFpsFloor: savedFloor, perSessionModels: perSession, desktopEnabled: desktop, multiPetEnabled: multi, bubbleOnly, hoverPanelEnabled: hoverPanel, ...linear,
                ...(bubbleScaleEdited.current ? { bubbleScale: scaleValue } : {}) } };
        setMessage('待自动保存…');
        saveTimer.current = window.setTimeout(() => void runSave.current(), 0);
    }, [editRevision]);
    useEffect(() => {
        if (connected && pendingSave.current && !saveFlight.current) {
            window.clearTimeout(saveTimer.current);
            saveTimer.current = window.setTimeout(() => void runSave.current(), 0);
        }
    }, [connected]);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; window.clearTimeout(saveTimer.current); }; }, []);
    async function resetPosition() {
        const bridge = desktopConnection(snapshot?.desktop);
        if (!bridge || busy || !connected)
            return;
        setBusy(true);
        try {
            const result = await bridge.resetPosition();
            setMessage(result.active ? '宠物窗口已归位' : '请先启用独立桌面宠物。');
        }
        catch {
            setMessage('归位失败，请重试。');
        }
        finally {
            setBusy(false);
        }
    }
    const rate = snapshot?.performance?.tokensPerSecond;
    const desktopStatus = snapshot?.desktop;
    useEffect(() => {
        if (hasPetPicker || perSession || pets.length)
            return;
        let alive = true;
        petJson('/api/pet/pets?summary=1')
            .then(list => { if (alive && Array.isArray(list))
            setPets(list); })
            .catch(() => { });
        return () => { alive = false; };
    }, [hasPetPicker, perSession, pets.length]);
    async function chooseFallback(petId) {
        if (busy || fallbackBusy || !connected || snapshot?.pet.id === petId)
            return;
        setFallbackBusy(true);
        setMessage('');
        try {
            const result = await petJson('/api/pet/set-pet', {
                method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ petId }),
            });
            if (result.ok !== true || result.petId !== petId)
                throw new Error('未保存');
            setMessage('已保存');
        }
        catch {
            setMessage('切换形象失败，请重试。');
        }
        finally {
            setFallbackBusy(false);
        }
    }
    async function changeScope(sharedPlayback) {
        if (!snapshot || busy || saving || pendingSave.current)
            return;
        setBusy(true);
        try {
            const result = await request('config', { petId: snapshot.selectedPetId ?? snapshot.pet.id, sharedPlayback });
            if (!result.ok || result.display?.sharedPlayback !== sharedPlayback)
                throw new Error('未保存');
            setReload(value => value + 1);
        }
        catch {
            setMessage('速度设置切换失败，请重试。');
        }
        finally {
            setBusy(false);
        }
    }
    async function chooseSessionPet(petId) {
        if (!sessionId || busy)
            return;
        setBusy(true);
        try {
            const result = await petJson('/api/pet/session-pet', {
                method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, petId }),
            });
            if (!result.ok || result.petId !== petId)
                throw new Error('未保存');
            setReload(value => value + 1);
        }
        catch {
            setMessage('对话形象切换失败，请重试。');
        }
        finally {
            setBusy(false);
        }
    }
    function comfortablePlayback() {
        setMode('tick');
        setFps('12');
        setSlope(String(1 / 12));
        setIntercept('6');
        setLimitRunning(false);
        setGuardRunning(true);
        setRunFloor('8');
        setRunCeiling('24');
        setEditRevision(value => value + 1);
    }
    async function retryDesktop() {
        if (busy || !connected)
            return;
        setBusy(true);
        try {
            await desktopRequest('retry');
            setMessage('正在重新准备独立窗口…');
        }
        catch {
            setMessage('重试失败，请稍后再试。');
        }
        finally {
            setBusy(false);
        }
    }
    return _jsxs("section", { "data-pet-controls": true, style: { padding: 16, border: '1px solid #7775', borderRadius: 12, display: 'grid', gap: 10, color: 'inherit', fontSize: 13 }, children: [_jsxs("strong", { children: [snapshot?.pet.displayName ?? '当前形象', " \u00B7 \u751F\u6210\u901F\u5EA6\u52A8\u753B"] }), serviceStatus !== 'ready' && _jsx("p", { role: "status", children: t(serviceStatus === 'authorization' ? 'settings.serviceAuthorization'
                    : serviceStatus === 'loading' ? 'settings.serviceLoading' : 'settings.serviceUnavailable') }), _jsxs("fieldset", { disabled: !connected || busy, onChange: () => setEditRevision(value => value + 1), style: { display: 'grid', gap: 10, border: 0, padding: 0, margin: 0, minWidth: 0 }, children: [_jsxs("label", { children: [_jsx("input", { "aria-label": "\u6309\u6A21\u578B\u81EA\u52A8\u6362\u5F62\u8C61", type: "checkbox", checked: perSession, onChange: e => setPerSession(e.target.checked) }), " \u6309\u6A21\u578B\u81EA\u52A8\u6362\u5F62\u8C61"] }), _jsx("div", { style: { opacity: .8, lineHeight: 1.6 }, children: perSession
                            ? '默认跟随对话模型，可在下方「当前对话形象」单独指定。DeepSeek 默认使用蓝毛大肥鱼，无法匹配时使用设置页上方的备用宠物。'
                            : '所有对话统一使用指定的宠物，启动时直接显示该形象。' }), snapshot?.petSource && _jsxs("div", { children: ["\u5F53\u524D\u5F62\u8C61 \u00B7 ", snapshot.pet.displayName, " \u00B7 ", ({ fixed: '统一指定', session: '对话指定', model: '模型匹配', fallback: '备用形象' })[snapshot.petSource]] }), perSession && sessionId && choices.length > 0 && _jsxs("label", { children: ["\u5F53\u524D\u5BF9\u8BDD\u5F62\u8C61 ", _jsxs("select", { "aria-label": "\u5F53\u524D\u5BF9\u8BDD\u5F62\u8C61", value: snapshot?.petSource === 'session' ? snapshot.pet.id : '', disabled: saving, onChange: e => { e.stopPropagation(); void chooseSessionPet(e.target.value); }, children: [_jsx("option", { value: "", children: "\u8DDF\u968F\u6A21\u578B" }), choices.map(choice => _jsx("option", { value: choice.value, children: choice.label }, choice.value))] })] }), _jsxs("label", { children: ["\u966A\u4F34\u65B9\u5F0F ", _jsxs("select", { "aria-label": "\u966A\u4F34\u65B9\u5F0F", value: companion ? 'companion' : 'work', onChange: e => setCompanion(e.target.value === 'companion'), children: [_jsx("option", { value: "work", children: "\u5DE5\u4F5C\u4F18\u5148" }), _jsx("option", { value: "companion", children: "\u966A\u4F34\u4F18\u5148" })] })] }), _jsx("div", { style: { opacity: .8 }, children: "\u5DE5\u4F5C\u4F18\u5148\u65F6\u51CF\u5C11\u7A7A\u95F2\u4E92\u52A8\u3002\u4E24\u79CD\u65B9\u5F0F\u90FD\u4F1A\u5728\u4EFB\u52A1\u5F00\u59CB\u65F6\u8BA9\u51FA\u753B\u9762\u3002" }), _jsxs("label", { children: [_jsx("input", { "aria-label": "\u6240\u6709\u89D2\u8272\u5171\u7528\u901F\u5EA6\u8BBE\u7F6E", type: "checkbox", checked: snapshot?.display.sharedPlayback !== false, disabled: saving, onChange: e => { e.stopPropagation(); void changeScope(e.target.checked); } }), " \u6240\u6709\u89D2\u8272\u5171\u7528\u901F\u5EA6\u8BBE\u7F6E"] }), snapshot?.display.sharedPlayback === false && _jsxs("div", { children: ["\u6B63\u5728\u7F16\u8F91 ", choices.find(c => c.value === snapshot.selectedPetId)?.label ?? snapshot.pet.displayName, " \u7684\u72EC\u7ACB\u901F\u5EA6\u3002"] }), _jsx("button", { type: "button", style: { justifySelf: 'start' }, onClick: comfortablePlayback, children: "\u4F7F\u7528\u8212\u9002\u5DE5\u4F5C\u9884\u8BBE \u00B7 8\u201324 FPS" }), _jsxs("label", { children: [_jsx("input", { "aria-label": "\u4EC5\u663E\u793A\u72B6\u6001\u6C14\u6CE1\uFF08\u65E0\u5BA0\u7269\u56FE\uFF09", type: "checkbox", checked: bubbleOnly, onChange: e => setBubbleOnly(e.target.checked) }), " \u4EC5\u663E\u793A\u72B6\u6001\u6C14\u6CE1\uFF08\u65E0\u5BA0\u7269\u56FE\uFF09"] }), _jsx("div", { style: { opacity: .8 }, children: "\u9690\u85CF\u5F62\u8C61\uFF0C\u4EC5\u4FDD\u7559\u53EF\u62D6\u52A8\u7684\u4EFB\u52A1\u72B6\u6001\u6C14\u6CE1\uFF1B\u7A7A\u95F2\u65F6\u5E38\u9A7B\u300C\u968F\u65F6\u5C31\u7EEA\u300D\u3002\u5DE6\u952E\u5524\u51FA DSH\uFF0C\u53F3\u952E\u629A\u6478\u5E76\u5C55\u5F00\u770B\u677F\u3002" }), bubbleOnly && _jsxs(_Fragment, { children: [_jsxs("label", { children: ["\u6C14\u6CE1\u5927\u5C0F\u500D\u7387 ", _jsx("input", { "aria-label": "\u6C14\u6CE1\u5927\u5C0F\u500D\u7387", type: "number", min: BUBBLE_SCALE_MIN, max: BUBBLE_SCALE_MAX, step: BUBBLE_SCALE_STEP, value: bubbleScale, onChange: e => { bubbleScaleEdited.current = true; setBubbleScale(e.target.value); }, style: { width: 88 } })] }), _jsx("div", { style: { opacity: .8 }, children: "\u8C03\u6574\u6C14\u6CE1\u6587\u5B57\u3001\u5185\u8FB9\u8DDD\u548C\u5BBD\u5EA6\uFF0C\u4FEE\u6539\u540E\u81EA\u52A8\u4FDD\u5B58\u3002\u5B57\u53F7\u8303\u56F4\u4E3A 10\u201324px\u3002" })] }), !validBubbleScale && _jsx("div", { role: "alert", children: "\u6C14\u6CE1\u5927\u5C0F\u500D\u7387\u9700\u4E3A 0.5\u20132\uFF0C\u6309 0.05 \u9012\u589E\uFF1B\u5F53\u524D\u8F93\u5165\u5C1A\u672A\u63D0\u4EA4\u4FDD\u5B58\u3002" }), _jsxs("label", { children: [_jsx("input", { "aria-label": "\u60AC\u505C\u5C55\u5F00\u770B\u677F", type: "checkbox", checked: hoverPanel, onChange: e => setHoverPanel(e.target.checked) }), " \u60AC\u505C\u5C55\u5F00\u770B\u677F"] }), _jsx("div", { style: { opacity: .8 }, children: "\u9ED8\u8BA4\u5173\u95ED\uFF0C\u9F20\u6807\u7ECF\u8FC7\u65F6\u4E0D\u5C55\u5F00\u8865\u5145\u80FD\u91CF\u3001\u5BF9\u8BDD\u4E13\u5BA0\u548C\u9690\u85CF\u9762\u677F\u3002\u53F3\u952E\u629A\u6478\u5E76\u6253\u5F00\u770B\u677F\uFF1B\u5F00\u542F\u540E\u4E5F\u53EF\u60AC\u505C\u5C55\u5F00\u3002" }), _jsxs("label", { children: ["\u5DE6\u53F3\u8DD1\u52A8\u6A21\u5F0F ", _jsxs("select", { "aria-label": "\u64AD\u653E\u6A21\u5F0F", value: mode, onChange: e => setMode(e.target.value), children: [_jsx("option", { value: "fixed", children: "\u56FA\u5B9A FPS" }), _jsx("option", { value: "native", children: "\u7D20\u6750\u539F\u901F" }), _jsx("option", { value: "tick", children: "Tick \u00B7 \u8DDF\u968F\u5E95\u90E8 tok/s" })] })] }), _jsxs("label", { children: [mode === 'tick' ? '无统计数据时的 FPS' : '左右跑动 FPS', " ", _jsx("input", { "aria-label": "\u52A8\u753B FPS", type: "number", min: "1", step: "any", value: fps, disabled: mode === 'native', onChange: e => setFps(e.target.value), style: { width: 88 } })] }), !validFps && _jsx("div", { role: "alert", children: "\u5E27\u7387\u9700\u4E3A\u4E0D\u5C0F\u4E8E 1 \u7684\u6709\u6548\u6570\u5B57\uFF1B\u5F53\u524D\u8F93\u5165\u5C1A\u672A\u63D0\u4EA4\u4FDD\u5B58\u3002" }), _jsx("div", { style: { opacity: .8, lineHeight: 1.6 }, children: "\u601D\u8003\u3001\u56DE\u7B54\u53CA\u5176\u4ED6\u5DE5\u5177\u53C2\u6570\u751F\u6210\u5411\u53F3\u8DD1\uFF1B\u5199\u6587\u4EF6\u3001\u7F16\u8F91\u548C\u8865\u4E01\u5185\u5BB9\u751F\u6210\u5411\u5DE6\u8DD1\u3002\u5DE6\u53F3\u8DD1\u52A8\u9ED8\u8BA4\u4E0D\u8BBE\u4E0A\u9650\uFF0C\u6240\u6709\u5F62\u8C61\u4F7F\u7528\u540C\u4E00\u89C4\u5219\u3002" }), _jsxs("label", { children: [_jsx("input", { "aria-label": "\u9650\u5236\u5DE6\u53F3\u8DD1\u52A8\u5E27\u7387", type: "checkbox", checked: limitRunning, onChange: e => setLimitRunning(e.target.checked) }), " \u9650\u5236\u5DE6\u53F3\u8DD1\u52A8\u5E27\u7387"] }), limitRunning && _jsxs("label", { children: ["\u5DE6\u53F3\u8DD1\u52A8\u6700\u9AD8 FPS ", _jsx("input", { "aria-label": "\u5DE6\u53F3\u8DD1\u52A8\u6700\u9AD8 FPS", type: "number", min: "1", step: "any", value: runLimit, onChange: e => setRunLimit(e.target.value), style: { width: 88 } })] }), !validLimit && _jsx("div", { role: "alert", children: "\u5DE6\u53F3\u8DD1\u52A8\u4E0A\u9650\u9700\u4E3A\u4E0D\u5C0F\u4E8E 1 \u7684\u6709\u6548\u6570\u5B57\u3002" }), _jsxs("label", { children: [_jsx("input", { "aria-label": "\u5E27\u7387\u62A4\u680F", type: "checkbox", checked: guardRunning, onChange: e => setGuardRunning(e.target.checked) }), " \u5E27\u7387\u62A4\u680F\uFF08\u63A8\u8350\u5F00\u542F\uFF09"] }), guardRunning && _jsxs("div", { style: { display: 'flex', flexWrap: 'wrap', gap: 12 }, children: [_jsxs("label", { children: ["\u4E0B\u9650 ", _jsx("input", { "aria-label": "\u5E27\u7387\u4E0B\u9650", type: "number", min: "0", step: "any", value: runFloor, onChange: e => setRunFloor(e.target.value), style: { width: 72 } }), " FPS"] }), _jsxs("label", { children: ["\u4E0A\u9650 ", _jsx("input", { "aria-label": "\u5E27\u7387\u4E0A\u9650", type: "number", min: "0", step: "any", value: runCeiling, onChange: e => setRunCeiling(e.target.value), style: { width: 72 } }), " FPS"] })] }), !validCeiling && _jsx("div", { role: "alert", children: "\u4E0A\u9650\u586B 0 \u5173\u95ED\uFF0C\u6216\u586B\u5199\u81F3\u5C11 1 \u7684\u6570\u5B57\u3002" }), !validFloor && _jsx("div", { role: "alert", children: "\u4E0B\u9650\u586B 0 \u5173\u95ED\uFF0C\u6216\u586B\u5199\u81F3\u5C11 1 \u4E14\u4E0D\u8D85\u8FC7\u4E0A\u9650\u7684\u6570\u5B57\u3002" }), _jsx("div", { style: { opacity: .8, lineHeight: 1.6 }, children: "Tick \u516C\u5F0F\u6CA1\u6709\u5929\u7136\u4E0A\u9650\uFF1A\u901F\u5EA6\u5F88\u9AD8\u65F6\u5B83\u4F1A\u8BA9\u6E32\u67D3\u5668\u7A7A\u8F6C\u89E3\u7801\u770B\u4E0D\u89C1\u7684\u5E27\uFF0C\u901F\u5EA6\u5F88\u4F4E\u65F6\u53C8\u6162\u5230\u51E0\u4E4E\u4E0D\u52A8\u3002\u4E0B\u9650\u9ED8\u8BA4 8 FPS\u3001\u4E0A\u9650\u9ED8\u8BA4 60 FPS\uFF0C\u53EA\u5728\u5DE6\u53F3\u8DD1\u52A8\u4E0A\u751F\u6548\uFF1B\u8BBE\u4E3A 0 \u5373\u5173\u95ED\u5BF9\u5E94\u4E00\u4FA7\u3002\u5173\u95ED\u62A4\u680F\u5219\u5B8C\u5168\u6309\u516C\u5F0F\u8BA1\u7B97\u3002" }), snapshot?.pet.id === 'blue-whale-business' && _jsx("div", { style: { opacity: .8 }, children: "\u5546\u52A1\u5C0F\u84DD\u9CB8\u7684\u5F62\u8C61\u548C\u5360\u4F4D\u5E95\u677F\u7EDF\u4E00\u4E3A\u8BBE\u5B9A\u5927\u5C0F\u7684 75%\uFF0C\u4E3B\u5BA0\u7269\u4E0E\u540E\u53F0\u5C0F\u5BA0\u7269\u5747\u751F\u6548\u3002" }), mode === 'tick' && _jsxs(_Fragment, { children: [_jsxs("div", { children: ["FPS = k \u00D7 \u5E95\u90E8 tok/s + b\uFF1B", limitRunning ? `上限由你设为 ${runLimit} FPS。` : '未设置上限。'] }), _jsxs("label", { children: ["\u659C\u7387 k ", _jsx("input", { "aria-label": "\u659C\u7387 k", type: "number", min: MIN_TICK_SLOPE, max: MAX_TICK_SLOPE, step: "any", value: slope, onChange: e => setSlope(e.target.value), style: { width: 180 } })] }), _jsxs("label", { children: ["\u622A\u8DDD b\uFF08FPS\uFF09 ", _jsx("input", { "aria-label": "\u622A\u8DDD b", type: "number", min: MIN_TICK_INTERCEPT, max: MAX_TICK_INTERCEPT, step: "any", value: intercept, onChange: e => setIntercept(e.target.value), style: { width: 96 } })] }), _jsx("div", { style: { opacity: .8, lineHeight: 1.6 }, children: "k \u63A7\u5236\u901F\u5EA6\u6BCF\u589E\u52A0 1 tok/s \u65F6\u589E\u52A0\u591A\u5C11 FPS\uFF1Bb \u63A7\u5236\u8D77\u59CB\u5E27\u7387\u3002\u8DDF\u968F\u5F53\u524D\u4F1A\u8BDD\u5E95\u680F\u7EDF\u8BA1\uFF0C\u6B65\u9AA4\u5B8C\u6210\u540E\u66F4\u65B0\u3002" }), !validLinear && _jsxs("div", { role: "alert", children: ["k \u9700\u5728 ", MIN_TICK_SLOPE, "\u2013", MAX_TICK_SLOPE, " \u4E4B\u95F4\uFF0Cb \u9700\u5728 ", MIN_TICK_INTERCEPT, "\u2013", MAX_TICK_INTERCEPT, " \u4E4B\u95F4\u3002"] }), validLinear && validLimit && validFps && _jsx("div", { children: rate === undefined ? `底栏暂无速度，使用备用 ${effectiveFps({ animationFps: Number(fps), animationRunFpsLimit: savedLimit, animationRunFpsCeiling: savedCeiling, animationRunFpsFloor: savedFloor })} FPS` : `预览：${rate} tok/s → ${effectiveFps({ animationMode: 'tick', animationTickSlope: Number(slope), animationTickIntercept: Number(intercept), animationRunFpsLimit: savedLimit, animationRunFpsCeiling: savedCeiling, animationRunFpsFloor: savedFloor }, rate)?.toFixed(1)} FPS` })] }), _jsxs("label", { children: [_jsx("input", { "aria-label": "\u81EA\u8BBE\u5176\u4ED6\u52A8\u4F5C\u901F\u7387", type: "checkbox", checked: customActions, onChange: e => setCustomActions(e.target.checked) }), " \u81EA\u8BBE\u5176\u4ED6\u52A8\u4F5C\u901F\u7387"] }), customActions && _jsxs("label", { children: ["\u5176\u4ED6\u52A8\u4F5C FPS ", _jsx("input", { "aria-label": "\u5176\u4ED6\u52A8\u4F5C FPS", type: "number", min: "1", step: "any", value: actionFps, onChange: e => setActionFps(e.target.value), style: { width: 88 } })] }), _jsx("div", { style: { opacity: .8 }, children: "\u7528\u4E8E\u5F85\u673A\u3001\u6325\u624B\u3001\u5582\u98DF\u7B49\u975E\u5DE6\u53F3\u8DD1\u52A8\u52A8\u4F5C\uFF0C\u4E0E tok/s \u65E0\u5173\u3002\u53EF\u4EE5\u81EA\u884C\u586B\u5199 FPS\uFF0C\u4E0D\u8BBE 12 \u6216 60 FPS \u4E0A\u9650\uFF1B\u5173\u95ED\u65F6\u4FDD\u7559\u7D20\u6750\u539F\u901F\u3002" }), !validActions && _jsx("div", { role: "alert", children: "\u5176\u4ED6\u52A8\u4F5C\u5E27\u7387\u9700\u4E3A\u4E0D\u5C0F\u4E8E 1 \u7684\u6709\u6548\u6570\u5B57\u3002" }), _jsxs("label", { children: [_jsx("input", { "aria-label": "\u591A\u5BA0\u7269\u6A21\u5F0F", type: "checkbox", checked: multi, onChange: e => setMulti(e.target.checked) }), " \u591A\u5BA0\u7269\u6A21\u5F0F"] }), _jsx("div", { style: { opacity: .8, lineHeight: 1.6 }, children: multi
                            ? bubbleOnly ? '活跃对话各显示一个状态气泡，分别跟随所属任务。左键点气泡唤出 DSH 并查看对应对话；查看后切到其他对话时回收。' : '活跃对话各一只，分别跟随自己的 tok/s；主对话保持原大小，其余为 52.7% 且不弹气泡。新建、尺寸切换或拖动结束时自动避让。后台对话结束后，小宠物保留等待查看；点开对话或单击小宠物即可查看并变为主宠物，不需要输入文字。查看后切到其他对话时回收。'
                            : '仅显示当前对话的宠物、动作、气泡与 tok/s。' }), !hasPetPicker && !perSession && _jsxs("label", { children: ["\u7EDF\u4E00\u4F7F\u7528\u7684\u5F62\u8C61 ", _jsx("select", { "aria-label": "\u7EDF\u4E00\u4F7F\u7528\u7684\u5F62\u8C61", value: snapshot?.pet.id ?? '', disabled: !connected || busy || fallbackBusy, onChange: e => { e.stopPropagation(); void chooseFallback(e.target.value); }, style: { maxWidth: 240 }, children: (pets.length ? pets : [{ id: snapshot?.pet.id ?? '', displayName: snapshot?.pet.displayName ?? '当前形象' }])
                                    .map(pet => _jsx("option", { value: pet.id, children: pet.displayName }, pet.id)) })] }), _jsx("div", { style: { display: 'flex', flexWrap: 'wrap', gap: 12 }, children: [['#c7edcc', 'GPT · 豆沙绿'], ['#d97941', 'Claude · 橙'], ['#24262d', 'Kimi · 黑'], ['#570763', 'GLM · 暗清华紫'], ['#6c9cda', 'DS · 原色']].map(([color, label]) => _jsxs("span", { children: [_jsx("i", { style: { display: 'inline-block', width: 12, height: 12, borderRadius: '50%', background: color, border: '1px solid #888', marginRight: 4 } }), label] }, label)) }), _jsx("div", { style: { opacity: .8 }, children: "\u591A\u5BA0\u7269\u6A21\u5F0F\u4E0B\uFF0C\u84DD\u6BDB\u5927\u80A5\u9C7C\u548C AI \u59D0\u59B9\u4ECE\u539F\u8272\u548C 12 \u5957\u53D1\u8272\u4E0E\u670D\u88C5\u642D\u914D\u4E2D\u968F\u673A\u9009\u53D6\uFF0C\u4FDD\u7559\u539F\u753B\u80A4\u8272\u3002\u540C\u4E00\u5BF9\u8BDD\u4FDD\u6301\u540C\u4E00\u914D\u8272\u3002\u9CB8\u9C7C\u5A18\u4F18\u5148\u7528\u6A21\u578B\u5BF9\u5E94\u8272\uFF0C\u649E\u8272\u65F6\u4E5F\u4F1A\u6362\u88C5\u3002\u5546\u52A1\u5C0F\u84DD\u9CB8\u6CBF\u7528\u4E94\u5957\u57FA\u7840\u8272\u3002" }), _jsx("div", { style: { opacity: .8, lineHeight: 1.6 }, children: "\u6240\u6709\u5BA0\u7269\u5171\u4EAB\u7D2F\u8BA1\uFF1A\u5582\u98DF\u6B21\u6570\u3001\u4EB2\u5BC6\u5EA6\u548C\u5C0F\u9C7C\u5E72\u7EDF\u4E00\u8BB0\u5F55\u3002\u5404\u5BF9\u8BDD\u7684\u5B8C\u6210\u5956\u52B1\u6C47\u5165\u540C\u4E00\u4EFD\u8BB0\u5F55\uFF0C\u5207\u6362\u5BF9\u8BDD\u3001\u5F00\u5173\u591A\u5BA0\u7269\u6216\u91CD\u542F\u90FD\u4E0D\u4F1A\u62C6\u5206\u6216\u91CD\u7F6E\u3002" }), _jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: desktop, onChange: e => setDesktop(e.target.checked) }), " \u72EC\u7ACB\u684C\u9762\u5BA0\u7269"] }), _jsx("div", { style: { opacity: .8 }, children: "\u4E3B\u7A97\u53E3\u9690\u85CF\u6216\u6700\u5C0F\u5316\u540E\u7EE7\u7EED\u663E\u793A\uFF1B\u9000\u51FA DSH \u540E\u5173\u95ED\u3002\u72EC\u7ACB\u7A97\u53E3\u5F02\u5E38\u65F6\u81EA\u52A8\u91CD\u8BD5\u6062\u590D\uFF0C\u4ECD\u53EF\u624B\u52A8\u91CD\u8BD5\u6216\u5F52\u4F4D\u3002" }), desktopStatus?.supported && _jsxs("div", { "data-pet-desktop-status": desktopStatus.state, children: [desktopStatus.state === 'starting' ? '正在首次准备独立窗口，请稍候…'
                                : desktopStatus.state === 'error' ? desktopStatus.message ?? '独立窗口暂不可用，请重试。'
                                    : desktopStatus.active ? `独立窗口已运行 · ${desktopStatus.version}` : '独立窗口已随插件集成，保存并启用后自动显示。', desktopStatus.state === 'error' && _jsx("button", { type: "button", disabled: busy, onClick: () => void retryDesktop(), children: "\u91CD\u8BD5\u72EC\u7ACB\u7A97\u53E3" })] }), (desktopStatus?.supported || window.dshPetDesktop) && _jsx("div", { children: _jsx("button", { type: "button", onClick: () => void resetPosition(), disabled: busy, children: "\u5BA0\u7269\u7A97\u53E3\u5F52\u4F4D" }) }), desktopStatus && !desktopStatus.supported && !window.dshPetDesktop && _jsx("div", { children: "\u72EC\u7ACB\u7A97\u53E3\u652F\u6301 Windows \u539F\u751F DSH\uFF1B\u5F53\u524D\u73AF\u5883\u4F7F\u7528\u5E94\u7528\u5185\u5BA0\u7269\u3002" }), _jsx("div", { role: "status", children: saving ? '正在自动保存…' : message || '自动保存 · 修改即生效' })] })] });
}

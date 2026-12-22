import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { originalActions } from "../original-actions.js";
import { petJson } from "./pet-api.js";
import { keepTargetId } from "./keep-store.js";
import styles from './pet.module.css';
export function OriginalMenu({ snapshot, pets, onSelect, busy }) {
    const groups = originalActions(snapshot.pet.id);
    const sessionId = keepTargetId(snapshot);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(false);
    async function setCharacter(petId) {
        if (!sessionId || saving)
            return;
        setSaving(true);
        setError(false);
        const body = { sessionId, petId };
        try {
            const result = window.dshPetOverlay
                ? await window.dshPetOverlay.call('session-pet', body)
                : await petJson('/api/pet/session-pet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
            setError(!result.ok);
        }
        catch {
            setError(true);
        }
        finally {
            setSaving(false);
        }
    }
    let index = 0;
    return _jsxs(_Fragment, { children: [sessionId && snapshot.display.perSessionModels && pets.length > 0 &&
                _jsxs("select", { className: styles.petSelect, "aria-label": "\u5F53\u524D\u4F1A\u8BDD\u5F62\u8C61", disabled: saving, value: snapshot.petSource === 'session' ? snapshot.pet.id : '', onChange: event => void setCharacter(event.target.value), children: [_jsx("option", { value: "", children: "\u5F53\u524D\u5BF9\u8BDD \u00B7 \u8DDF\u968F\u6A21\u578B" }), pets.map(p => _jsx("option", { value: p.id, children: p.displayName }, p.id))] }), error && _jsx("span", { role: "status", children: "\u672A\u80FD\u4FDD\u5B58\u4F1A\u8BDD\u5F62\u8C61" }), groups.length > 0 && !snapshot.display.bubbleOnly &&
                _jsxs("select", { className: styles.petSelect, value: "", disabled: busy, "aria-label": "\u539F\u7248\u52A8\u4F5C\u5E93", onChange: event => { if (event.target.value !== '')
                        onSelect(Number(event.target.value)); }, children: [_jsx("option", { value: "", disabled: true, children: busy ? '工作中 · 空闲后可点播' : '原版动作库 · 选择播放' }), groups.map(group => _jsx("optgroup", { label: group.label, children: group.names.map(name => _jsx("option", { value: index++, children: name }, name)) }, group.label))] })] });
}

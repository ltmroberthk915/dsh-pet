import { useState } from 'react'
import { originalActions } from '../original-actions.ts'
import type { PetDefinition } from '../registry.ts'
import type { PetStateView } from '../service.ts'
import { petJson } from './pet-api.ts'
import { keepTargetId } from './keep-store.ts'
import styles from './pet.module.css'

export function OriginalMenu({ snapshot, pets, onSelect, busy }: {
  snapshot: PetStateView
  pets: PetDefinition[]
  busy: boolean
  onSelect: (index: number) => void
}) {
  const groups = originalActions(snapshot.pet.id)
  const sessionId = keepTargetId(snapshot)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  async function setCharacter(petId: string) {
    if (!sessionId || saving) return
    setSaving(true)
    setError(false)
    const body = { sessionId, petId }
    try {
      const result = window.dshPetOverlay
        ? await window.dshPetOverlay.call('session-pet', body)
        : await petJson<{ok: boolean}>('/api/pet/session-pet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      setError(!result.ok)
    } catch { setError(true) }
    finally { setSaving(false) }
  }
  let index = 0
  return <>
    {sessionId && snapshot.display.perSessionModels && pets.length > 0 &&
      <select className={styles.petSelect} aria-label="当前会话形象" disabled={saving}
        value={snapshot.petSource === 'session' ? snapshot.pet.id : ''}
        onChange={event => void setCharacter(event.target.value)}>
        <option value="">当前对话 · 跟随模型</option>
        {pets.map(p => <option key={p.id} value={p.id}>{p.displayName}</option>)}
      </select>}
    {error && <span role="status">未能保存会话形象</span>}
    {groups.length > 0 && !snapshot.display.bubbleOnly &&
      <select className={styles.petSelect} value="" disabled={busy} aria-label="原版动作库"
        onChange={event => { if (event.target.value !== '') onSelect(Number(event.target.value)) }}>
        <option value="" disabled>{busy ? '工作中 · 空闲后可点播' : '原版动作库 · 选择播放'}</option>
        {groups.map(group => <optgroup key={group.label} label={group.label}>
          {group.names.map(name => <option key={name} value={index++}>{name}</option>)}
        </optgroup>)}
      </select>}
  </>
}

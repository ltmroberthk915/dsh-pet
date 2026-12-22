import { useEffect, useRef, useState } from 'react'
import type { PetDefinition } from '../registry.ts'
import type { PetStateView } from '../service.ts'
import { paletteAtlas } from './palette.ts'
import { resolveWorkTrack } from './work-motion.ts'
import { rememberImage, workFrames } from './run-cycles.ts'
import { petJson } from './pet-api.ts'

type Presented = { definition: PetDefinition; snapshot: PetStateView; url?: string }
const loaded = new Map<string, Promise<PetDefinition>>()
function loadDefinition(id: string): Promise<PetDefinition> {
  const cached = loaded.get(id)
  if (cached) return cached
  const result: Promise<PetDefinition> = window.dshPetOverlay
    ? window.dshPetOverlay.call('definition')
    : petJson<PetDefinition[]>('/api/pet/pets?id=' + encodeURIComponent(id)).then(entries => entries[0]!)
  const job = result.then(entry => {
    if (!entry?.frames2d || entry.id !== id) throw new Error('Stale character response')
    return entry
  }).catch(error => { loaded.delete(id); throw error })
  if (loaded.size >= (window.dshPetOverlay ? 2 : 6)) loaded.delete(loaded.keys().next().value!)
  loaded.set(id, job)
  return job
}

function entryFrame(definition: PetDefinition, state: PetStateView): string {
  if (!definition.frames2d) return paletteAtlas(definition.atlasUrl, definition.id, state.color, definition.compactPalettes)
  const { tracks, phases } = definition.frames2d
  const track = resolveWorkTrack(definition.id, tracks, state) ?? phases[state.phase] ?? phases.idle
  return workFrames(definition.id, tracks)[track]?.frames[0] ?? definition.atlasUrl
}

/** Commit an identity only after its actual entry pose has decoded. A newer
 * selection invalidates pending work, including a slow A → B → A response. */
export function useReadyPet(list: PetDefinition[], incoming: PetStateView | null) {
  const summary = list.find(d => d.id === incoming?.pet.id)
  const active = incoming?.display.visible && !incoming.display.bubbleOnly
  const deferred = active && !!summary && (summary.renderer === 'frames2d' && !summary.frames2d
    || typeof Image.prototype.decode === 'function' && (!summary.renderer || ['frames2d','sprite2d'].includes(summary.renderer)))
  const [ready, setReady] = useState<Presented>()
  const [failed, setFailed] = useState<string>()
  const latest = useRef(incoming)
  latest.current = incoming
  const previous = useRef<Presented | undefined>(undefined)
  const palette = summary?.renderer === 'frames2d' ? undefined : incoming?.color?.palette
  useEffect(() => {
    let stale = false, retry: ReturnType<typeof setTimeout> | undefined
    if (!deferred || !summary) { setReady(undefined); setFailed(undefined); return }
    const prepare = async () => {
      try {
        const definition = summary.renderer === 'frames2d' && !summary.frames2d ? await loadDefinition(summary.id) : summary
        if (stale || !latest.current) return
        const url = entryFrame(definition, latest.current)
        if (typeof Image.prototype.decode === 'function') {
          const image = new Image()
          image.src = url
          await image.decode()
          if (stale) return
          if (definition.frames2d) rememberImage(url, image)
        }
        if (latest.current?.pet.id === summary.id) {
          setReady({ definition, snapshot: latest.current, url })
          setFailed(undefined)
        }
      } catch {
        if (!stale) {
          setFailed(summary.id)
          retry = setTimeout(() => void prepare(), 3000)
        }
      }
    }
    void prepare()
    return () => { stale = true; clearTimeout(retry) }
  }, [summary, deferred, palette])
  const presented = !incoming || !summary || !active ? undefined
    : !deferred ? { definition: summary, snapshot: incoming, url: undefined }
    : ready?.definition.id === incoming.pet.id ? { ...ready, snapshot: incoming } : previous.current
  if (presented || !active) previous.current = presented
  return { definition: presented?.definition ?? (!active ? summary : undefined), snapshot: presented?.snapshot ?? incoming,
    preparedUrl: presented?.url, failed: failed !== undefined && failed === summary?.id }
}

import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import { createPetStore } from './pet-store.ts'
import { PetDockEntry } from './PetDockEntry.tsx'
import { t } from './locales.ts'
import { installDesktopHitTesting } from './desktop-hit-test.ts'
import type { PetStateView } from '../service.ts'
import type { PetDefinition } from '../registry.ts'
import { defaultPetRendererRegistry } from './renderers/registry.ts'
import { frames2dRenderer } from './renderers/frames2d.ts'
import { petRenderSize } from '../../desktop/pet-layout.js'

defaultPetRendererRegistry.register(frames2dRenderer)
// A sibling only needs its own isolated bridge after native creation.
window.opener = null
const bridge = window.dshPetOverlay!
const store = createPetStore().create()
let loading = false, version = 0
let knownPets: PetDefinition[] = []
let latest: PetStateView | undefined
function renderState() {
  if (!latest) return
  const pet = knownPets.find(p => p.id === latest!.pet.id)
  const width = latest.display.bubbleOnly ? 0 : Math.round(petRenderSize(latest.pet.id, latest.display.size) * (pet?.cell.width ?? 192) / (pet?.cell.height ?? 208))
  store.actions.setSnapshot({ ...latest, display: { ...latest.display, right: (window.innerWidth - width) / 2, bottom: 135 } })
}
async function refresh() {
  if (loading) return
  loading = true
  try {
    if (knownPets.length === 0) { knownPets = await bridge.call('pets'); store.actions.setPets(knownPets) }
    const before = version
    const next = await bridge.call('state')
    if (before === version) latest = next
    renderState()
    document.body.dataset.connected = 'true'
  } catch { document.body.dataset.connected = 'false' }
  finally { loading = false }
}
async function action(name: string, body?: unknown) {
  const result = await bridge.call(name, body)
  await refresh()
  return result
}
function interact(kind: 'pet' | 'feed') {
  action(kind).then(result => store.actions.setFeedback({ text: result.reaction, kind: result.delta > 0 ? kind : 'none', at: Date.now() })).catch(() => {})
}

function openSettings() {
  void bridge.openSettings?.().catch(() => {
    store.actions.setFeedback({ text: t('pet.settingsUnavailable'), kind: 'none', at: Date.now() })
  })
}

function App() {
  useEffect(() => {
    const unsubscribe = bridge.subscribe(state => {
      version++
      latest = state
      renderState()
      document.body.dataset.connected = 'true'
    }, () => { document.body.dataset.connected = 'false' }, () => { document.body.dataset.retiring = 'true' })
    void refresh()
    const stopHitTesting = installDesktopHitTesting(bridge)
    window.addEventListener('resize', renderState)
    return () => {
      unsubscribe()
      stopHitTesting()
      window.removeEventListener('resize', renderState)
    }
  }, [])
  return <>
    <PetDockEntry store={store} ensure={() => void refresh()} pet={() => interact('pet')} feed={() => interact('feed')}
      hide={() => void action('hide').catch(() => {})} summon={() => void action('show').catch(() => {})}
      dragEnd={() => {}} setSessionKeep={(id, keep) => void action('session-keep', { sessionId: id, keep }).catch(() => {})}
      openSession={id => void bridge.openMain(id)} feedbackDone={() => store.actions.setFeedback(null)} t={t}
      openSettings={bridge.openSettings ? openSettings : undefined}
      gameplay={{ touch: zone => action('touch', { zone }), setSkin: skin => action('skin', { skin }),
        setMode: mode => action('mode', { mode }), workTick: () => action('work-tick'), buy: item => action('buy', { item }) }} />
    <div className="pet-disconnected">连接恢复中…</div>
  </>
}
createRoot(document.getElementById('root')!).render(<App />)

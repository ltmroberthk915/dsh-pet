import type { DesktopStatus } from '../desktop-status.ts'

export async function desktopRequest<T = DesktopStatus>(action: string, body: unknown = {}): Promise<T> {
  const response = await fetch('/api/pet/desktop/' + action, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('Desktop request failed: ' + response.status)
  return response.json() as Promise<T>
}

/** Deliver each native click once. Retry a lost acknowledgement on the next
 * state poll without navigating again or disturbing a newer click. */
export function desktopNavigation(openSettings: () => void, openSession: (id: string) => void) {
  let delivered: { revision: number; ackSent: boolean } | undefined
  return (pending: DesktopStatus['pendingOpen']): void => {
    if (!pending) { delivered = undefined; return }
    const { revision } = pending
    if (!Number.isSafeInteger(revision) || revision < 1) return
    if (delivered?.revision !== revision) {
      if ('target' in pending && pending.target === 'settings') openSettings()
      else if ('sessionId' in pending && typeof pending.sessionId === 'string') openSession(pending.sessionId)
      else return
      delivered = { revision, ackSent: false }
    }
    if (delivered.ackSent) return
    const current = delivered
    current.ackSent = true
    void desktopRequest('ack-open', { revision }).catch(() => { current.ackSent = false })
  }
}

/** Disable the legacy host renderer before the package-owned window takes over. */
let legacyStop: Promise<unknown> | undefined
export function desktopConnection(status?: DesktopStatus): Pick<NonNullable<Window['dshPetDesktop']>, 'configure' | 'resetPosition'> | undefined {
  if (!status?.supported) return window.dshPetDesktop
  return {
    async configure(options) {
      legacyStop ??= window.dshPetDesktop?.configure({ enabled: false }) ?? Promise.resolve()
      try { await legacyStop } catch { legacyStop = undefined }
      return desktopRequest('configure', options)
    },
    resetPosition: () => desktopRequest('reset'),
  }
}

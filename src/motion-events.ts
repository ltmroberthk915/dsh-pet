import type { IncomingMessage, ServerResponse } from 'node:http'
import { writeJson } from './http.ts'

// Events carry no session data. Clients re-read their own focused projection.
// One outstanding request per surface, with ordinary polling as a recovery path.
let revision = 0
const waiting = new Set<() => void>()
export function signalMotion(): void {
  revision++
  for (const notify of waiting) notify()
}

export function waitForMotion(req: IncomingMessage, res: ServerResponse): void {
  const after = new URL(req.url ?? '/', 'http://pet.local').searchParams.get('after')
  if (after !== String(revision) || waiting.size >= 32) {
    writeJson(res, 200, { revision })
    return
  }
  const cleanup = () => {
    clearTimeout(timer)
    waiting.delete(send)
    res.removeListener('close', cleanup)
  }
  const send = () => {
    cleanup()
    if (!res.destroyed) writeJson(res, 200, { revision })
  }
  const timer = setTimeout(send, 3500)
  waiting.add(send)
  res.once('close', cleanup)
}

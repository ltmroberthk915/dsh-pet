import { app, BrowserWindow, ipcMain, screen, session } from 'electron'
import { readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { SECONDARY_SCALE, artworkRect, clampArtworkToDisplay, findOpenPosition, petRenderSize } from './pet-layout.js'

const PAGE = 'dsh-app://pet/index.html'
const DIR = fileURLToPath(new URL('.', import.meta.url))
const PREFIX = 'dsh-pet-v1:'
// Electron's default floating level is placed behind the Windows taskbar;
// that can also clear WS_EX_TOPMOST. Keep independent pets above that band.
const TOP_LEVEL = 'screen-saver'
const WIDTH = 420, HEIGHT = 460
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'"
const ACTIONS = {
  state: ['GET', '/api/pet/state'], pets: ['GET', '/api/pet/pets?summary=1'],
  'session-pet': ['POST', '/api/pet/session-pet'],
  'session-keep': ['POST', '/api/pet/session-keep'],
  pet: ['POST', '/api/pet/interact', { kind: 'pet' }], feed: ['POST', '/api/pet/interact', { kind: 'feed' }],
  hide: ['POST', '/api/pet/set-visible', { visible: false }], show: ['POST', '/api/pet/set-visible', { visible: true }],
  touch: ['POST', '/api/pet/gameplay/touch'], skin: ['POST', '/api/pet/set-skin'],
  mode: ['POST', '/api/pet/gameplay/mode'], 'work-tick': ['POST', '/api/pet/gameplay/work-tick'], buy: ['POST', '/api/pet/gameplay/buy'],
}

/** One bounded host poll feeds all independently draggable, sandboxed pets. */
export function installDesktopPet({ owner, request, openMain }) {
  const windows = new Map()
  let enabled = false, closing = false, currentSessionId, revision = 0
  let stateFlight, reconcileFlight, cache, cacheAt = 0, pollTimer, saveTimer, savedBounds
  let petDefinitions = [], definitionsFlight, motionTimer, watching = false, motionRevision = -1
  const byId = new Map()
  async function definition(id) {
    const summary = (await definitions()).find(p => p.id === id)
    if (!summary) throw new Error('Pet definition unavailable')
    if (summary.tracks && (summary.renderer !== 'frames2d' || summary.frames2d?.tracks)) return summary
    if (!byId.has(id)) {
      const load = request('/api/pet/pets?id=' + encodeURIComponent(id), 'GET').then(async response => {
        const entry = response.ok && (await response.json()).find(p => p.id === id)
        if (!entry) throw new Error('Pet definition unavailable')
        return entry
      }).catch(error => { byId.delete(id); throw error })
      if (byId.size >= 6) byId.delete(byId.keys().next().value)
      byId.set(id, load)
    }
    return byId.get(id)
  }
  let pointerTimer, lastPointer
  const recovery = new Map()
  const watchedOwners = new WeakSet()
  const positionFile = join(app.getPath('userData'), 'dsh-pet-window.json')
  const petSession = session.fromPartition('dsh-pet-v1')
  const sharedPreload = typeof petSession.registerPreloadScript === 'function'
  if (sharedPreload) petSession.registerPreloadScript({ type: 'frame', filePath: join(DIR, 'pet-preload.cjs') })
  petSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  petSession.setPermissionCheckHandler(() => false)
  petSession.on('will-download', event => event.preventDefault())
  const live = record => record && !record.win.isDestroyed()
  const primary = () => [...windows.values()].find(r => live(r) && r.view.primary && !r.retiring)
  function moveWindow(record, x, y) {
    // At fractional Windows DPI (e.g. 175%), setPosition round-trips the
    // current physical size through rounded DIP bounds. Each move can grow
    // the window by a pixel, shifting the centered pet away from the cursor.
    // Always supply the intended size along with the new position.
    record.win.setBounds({ x, y, ...record.geometry.dimensions })
  }
  function keepOnTop(record) {
    if (!live(record) || !enabled || closing || record.retiring || !record.win.isVisible()) return
    if (!record.win.isAlwaysOnTop() && Date.now() >= (record.nextTopRetry ?? 0)) {
      // Bound retries if a native window manager refuses the request. Our own
      // WM_WINDOWPOSCHANGED must not create a self-sustaining repair loop.
      record.nextTopRetry = Date.now() + 250
      record.win.setAlwaysOnTop(true, TOP_LEVEL)
      if (record.win.isAlwaysOnTop()) record.nextTopRetry = 0
    }
  }
  function scheduleTopRepair(record, raise = false) {
    if (!live(record) || closing || record.retiring) return
    record.raisePending ||= raise
    if (record.topRepair !== undefined) return
    // Native activation helpers can demote a window without an Electron event.
    // Repair only after a window event, without activating or continuously raising it.
    record.topRepair = setTimeout(() => {
      record.topRepair = undefined
      keepOnTop(record)
      if (record.raisePending && live(record) && enabled && !closing && !record.retiring && record.win.isVisible()) record.win.moveTop()
      record.raisePending = false
    }, 32)
  }
  function watchOwner(main) {
    if (watchedOwners.has(main)) return
    watchedOwners.add(main)
    const raisePets = () => {
      // Keep the pet available above a main-window attention prompt, without
      // moving keyboard focus or making pets owned/minimized with that window.
      for (const record of windows.values()) scheduleTopRepair(record, true)
    }
    main.on('focus', raisePets)
    main.on('always-on-top-changed', raisePets)
    if (process.platform === 'win32') main.hookWindowMessage(0x0047, () => {
      // Repeated native promotions can reorder an already-topmost main window
      // without changing its topmost flag or focus. Pets still take priority.
      if (main.isAlwaysOnTop()) raisePets()
    })
  }
  function syncPointer(record, cursor) {
    if (!live(record)) return
    let interactive = record.wantsInteractive
    if (!record.drag && !record.refreshDpi && record.hitRegions !== undefined) {
      cursor ??= screen.getCursorScreenPoint()
      const bounds = record.win.getBounds()
      const x = cursor.x - bounds.x, y = cursor.y - bounds.y
      interactive = record.hitRegions.some(([left, top, width, height]) =>
        x >= left && y >= top && x < left + width && y < top + height)
    }
    const ignore = record.retiring || record.refreshDpi === true || (!record.drag && !interactive)
    if (record.ignoreMouse === ignore) return
    record.ignoreMouse = ignore
    record.win.setIgnoreMouseEvents(ignore, { forward: true })
  }
  function moveDrag(record, final = false, sampledCursor) {
    if (!record.drag || !live(record) || record.refreshDpi || !final && Date.now() - record.lastMove < 8) return
    record.lastMove = Date.now()
    // Cursor and window bounds are already in DIP. Applying the system scale
    // again makes the pointer drift, especially after changing Windows DPI.
    const cursor = sampledCursor ?? screen.getCursorScreenPoint(), drag = record.drag
    if (!drag.moved && Math.abs(cursor.x - drag.cursor.x) <= 4 && Math.abs(cursor.y - drag.cursor.y) <= 4) return
    drag.moved = true
    const x = Math.round(drag.bounds.x + cursor.x - drag.cursor.x)
    const y = Math.round(drag.bounds.y + cursor.y - drag.cursor.y)
    const current = record.win.getBounds()
    if (current.x !== x || current.y !== y) moveWindow(record, x, y)
  }
  function endDrag(record, final = false) {
    if (!record.drag || !live(record)) return
    if (final) moveDrag(record, true)
    // Chromium can deliver down/up/click without a single pointermove.
    // Suppress only the trailing click. A fresh press always wins.
    if (record.drag.moved) record.ignoreClickUntil = Date.now() + 200
    record.drag = undefined
    separateOverlaps()
    savePosition(record)
    syncPointer(record)
  }
  function assertOwner(event) {
    const main = owner()
    if (!main || event.sender !== main.webContents || event.senderFrame !== main.webContents.mainFrame) throw new Error('Unowned pet request')
    const url = new URL(event.senderFrame.url)
    if (url.protocol !== 'dsh-app:' || url.hostname !== 'app') throw new Error('Invalid pet owner origin')
  }
  function assertPet(event) {
    const record = [...windows.values()].find(r => live(r) && r.win.webContents === event.sender)
    if (!record || event.senderFrame !== record.win.webContents.mainFrame || event.senderFrame.url !== PAGE) throw new Error('Unowned pet frame')
    return record
  }
  function measure(view) {
    if (view.display?.bubbleOnly) {
      const scale = Math.min(2, Math.max(10 / 12, (view.display.size / 160) * (view.display.bubbleScale ?? 1)))
      const width = 280 * scale, height = 32 * scale
      return { artwork: { width, height }, dimensions: { width: Math.max(340, Math.ceil(width + 64)), height: 380 } }
    }
    const size = petRenderSize(view.pet?.id, Number.isFinite(view.display?.size) ? Math.max(20, Math.min(1024, view.display.size)) : 160)
    const pet = petDefinitions.find(p => p.id === view.pet?.id)
    const ratio = pet?.cell?.width / pet?.cell?.height
    const width = size * (Number.isFinite(ratio) && ratio > 0 ? Math.min(8, ratio) : 1)
    const secondary = view.primary === false
    return { artwork: { width, height: size }, dimensions: {
      width: Math.max(300, secondary ? 300 : petRenderSize(view.pet?.id, WIDTH), Math.ceil(width + 80)),
      height: Math.max(secondary ? 300 : petRenderSize(view.pet?.id, HEIGHT), Math.ceil(size + (secondary ? 170 : 220))),
    } }
  }
  function fit(bounds, geometry) {
    const { dimensions, artwork } = geometry
    const rect = artworkRect(bounds, geometry)
    // The 16px test is a whole-window sanity check: it only catches a window
    // dragged almost entirely off a display. It is too lenient for the artwork,
    // which occupies a band inside a much taller transparent window.
    const visible = screen.getAllDisplays().some(({ bounds: area }) =>
      Math.min(rect.x + rect.width, area.x + area.width) - Math.max(rect.x, area.x) >= 16
      && Math.min(rect.y + rect.height, area.y + area.height) - Math.max(rect.y, area.y) >= 16)
    const area = screen.getDisplayNearestPoint({ x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) }).bounds
    const clamped = clampArtworkToDisplay(bounds, geometry, area)
    // Leave a legitimate user position untouched, including a fractional origin
    // at a screen edge, unless it would clip the character.
    if (visible && clamped.x === bounds.x && clamped.y === bounds.y) {
      return { x: Math.round(bounds.x), y: Math.round(bounds.y), ...dimensions }
    }
    return { x: Math.round(clamped.x), y: Math.round(clamped.y), ...dimensions }
  }
  function defaultBounds(geometry) {
    const area = screen.getPrimaryDisplay().workArea
    return fit({ x: area.x + area.width - geometry.dimensions.width - 20, y: area.y + area.height - geometry.dimensions.height }, geometry)
  }
  async function readPosition() {
    if (savedBounds) return savedBounds
    try {
      const value = JSON.parse(await readFile(positionFile, 'utf8'))
      if (Number.isFinite(value.x) && Number.isFinite(value.y)) savedBounds = value
    } catch {}
    return savedBounds
  }
  function savePosition(record) {
    if (!live(record) || !record.view.primary || record.retiring) return
    savedBounds = record.win.getBounds()
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      const data = JSON.stringify(savedBounds)
      void writeFile(positionFile + '.tmp', data, { mode: 0o600 }).then(() => rename(positionFile + '.tmp', positionFile)).catch(() => {})
    }, 250)
  }
  async function api(action, body) {
    if (!Object.hasOwn(ACTIONS, action)) throw new Error('Unknown pet action')
    const [method, base, fixed] = ACTIONS[action]
    const path = action === 'state' ? base + '?current=' + encodeURIComponent(currentSessionId ?? '') : base
    const payload = fixed ?? body ?? {}
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload) || JSON.stringify(payload).length > 4096) throw new Error('Invalid pet payload')
    const result = await request(path, method, method === 'GET' ? undefined : payload)
    if (!result.ok) throw new Error('Pet service unavailable: ' + result.status)
    return result.json()
  }
  async function definitions() {
    if (petDefinitions.length) return petDefinitions
    if (!definitionsFlight) definitionsFlight = api('pets').then(data => { if (Array.isArray(data)) petDefinitions = data; return petDefinitions }).finally(() => { definitionsFlight = undefined })
    return definitionsFlight
  }
  function desiredViews(state) {
    const { companions, desktop, selectedDisplay, ...common } = state
    if (!state.display?.multiPetEnabled || !companions?.length) return [{ ...common, key: 'single', primary: true, color: { palette: 'ds' } }]
    const kept = new Set(state.keptSessions)
    return companions.map(c => {
      const id = c.pet?.id ?? c.petId ?? common.pet.id
      const pet = c.pet ?? (id === common.pet.id ? common.pet : petDefinitions.find(p => p.id === id))
      if (!pet) throw new Error('Missing session pet')
      return { ...common, ...c, pet: { id, displayName: pet.displayName, description: pet.description },
      name: c.name ?? (id === common.pet.id ? common.name : pet.displayName),
      key: 'session:' + c.sessionId,
      keptSessions: kept.has(c.sessionId) ? [c.sessionId] : [],
      // Each window is one conversation: the keep gate rides its own record.
      keepable: c.keepable, generation: c.generation, waveKey: c.waveKey, workCue: c.workCue,
      toolCategory: c.toolCategory, toolKind: c.toolKind, skin: c.skin, gameplay: c.gameplay,
      awaitingView: c.awaitingView, animationStartedAt: c.animationStartedAt,
      bubble: c.bubble, performance: c.performance,
      sessions: c.bubble ? [{ sessionId: c.sessionId, animation: c.animation, phase: c.phase, bubble: c.bubble, whisper: c.whisper }] : [],
      announcement: c.primary ? state.announcement : undefined,
      display: { ...state.display, ...c.playback, size: Math.max(20, Math.round(state.display.size * (c.primary ? 1 : SECONDARY_SCALE))) } }
    })
  }
  function destroyAll() {
    clearTimeout(motionTimer)
    clearTimeout(pollTimer)
    clearInterval(pointerTimer); pointerTimer = undefined; lastPointer = undefined
    recovery.clear()
    byId.clear()
    cache = undefined
    cacheAt = 0
    petDefinitions = []
    for (const record of windows.values()) { clearInterval(record.returnTimer); if (live(record)) record.win.destroy() }
    windows.clear()
  }
  function recoverWindow(record) {
    if (!live(record) || record.retiring || !enabled || closing) return
    const previous = recovery.get(record.view.key)
    const failures = Date.now() - record.createdAt >= 30000 ? 0 : previous?.failures ?? 0
    recovery.set(record.view.key, { failures: failures + 1, retryAt: Date.now() + Math.min(30000, 1000 * 2 ** Math.min(failures, 5)) })
    if (record.view.primary) savedBounds = record.win.getBounds()
    record.win.destroy()
  }
  function publish(record) {
    const serialized = JSON.stringify(record.view)
    if (serialized === record.lastSent) return
    record.lastSent = serialized
    record.win.webContents.send(PREFIX + 'update', record.view)
  }
  function separateOverlaps() {
    const records = [...windows.values()].filter(record => live(record) && !record.retiring)
      .sort((a, b) => Number(b.view.primary) - Number(a.view.primary) || Number(!!b.drag) - Number(!!a.drag))
    const occupied = [], displays = screen.getAllDisplays().map(display => display.bounds)
    for (const record of records) {
      const bounds = record.win.getBounds(), rect = artworkRect(bounds, record.geometry)
      // The main pet remains the anchor; do not pull a pet out of the user's hand.
      const position = record.view.primary || record.drag ? rect : findOpenPosition(rect, occupied, displays)
      const x = Math.round(bounds.x + position.x - rect.x), y = Math.round(bounds.y + position.y - rect.y)
      if (x !== bounds.x || y !== bounds.y) moveWindow(record, x, y)
      occupied.push(artworkRect({ x, y }, record.geometry))
    }
  }
  function retire(record, destination) {
    if (!live(record) || record.retiring) return
    if (!live(destination) || record.view.primary || !cache?.display.multiPetEnabled) { record.win.destroy(); return }
    record.retiring = true
    record.win.setIgnoreMouseEvents(true, { forward: true })
    record.win.webContents.send(PREFIX + 'retire')
    const from = record.win.getBounds(), target = destination.win.getBounds(), start = Date.now()
    // Brief, event-driven return flight. There is no permanent motion timer.
    record.returnTimer = setInterval(() => {
      if (!live(record)) { clearInterval(record.returnTimer); return }
      const t = Math.min(1, (Date.now() - start) / 280), ease = 1 - (1 - t) ** 3
      moveWindow(record, Math.round(from.x + (target.x + (target.width - from.width) / 2 - from.x) * ease),
        Math.round(from.y + (target.y + target.height - from.height - from.y) * ease))
      if (t === 1) { clearInterval(record.returnTimer); record.win.destroy() }
    }, 25)
  }
  // A same-origin child can share its opener's renderer while retaining its
  // own transparent HWND, bounds, isolated preload and drag / hit regions.
  // Keep the first window independent and avoid an unbounded crash domain.
  function siblingHost() {
    if (!sharedPreload) return
    const groups = new Map()
    for (const item of windows.values()) {
      if (!live(item) || item.retiring || item.refreshDpi) continue
      const wc = item.win.webContents
      if (wc.getURL?.() !== PAGE || !wc.getOSProcessId) continue
      const pid = wc.getOSProcessId()
      if (!pid) continue
      if (!groups.has(pid)) groups.set(pid, [])
      groups.get(pid).push(item)
    }
    for (const group of groups.values()) {
      if (group.length < 6 && !group.some(item => item.view.primary || item.unresponsiveTimer || item.noSiblings)) return group[0]
    }
  }
  function openSibling(host, options) {
    const wc = host.win.webContents
    return new Promise(resolve => {
      const ticket = randomUUID()
      let pending, settled = false
      const finish = child => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        wc.removeListener('did-create-window', created)
        wc.removeListener('destroyed', cancelled)
        pending?.removeListener('closed', cancelled)
        host.opening = undefined
        if (!child) {
          host.noSiblings = true
          if (pending && !pending.isDestroyed()) pending.destroy()
        }
        resolve(child)
      }
      const created = (child, details) => {
        if (details.frameName !== ticket || details.url !== 'about:blank') { child.destroy(); return }
        // Wait for Chromium's initial empty document to commit before
        // navigating. Opening PAGE directly can skip the isolated preload.
        pending = child
        child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
        child.webContents.once('did-finish-load', () => finish(child))
        child.once('closed', cancelled)
      }
      const cancelled = () => finish(undefined)
      const timer = setTimeout(cancelled, 750)
      wc.on('did-create-window', created)
      wc.once('destroyed', cancelled)
      host.opening = { ticket, options }
      try { wc.send(PREFIX + 'sibling', ticket) } catch { cancelled() }
    })
  }
  async function create(view, anchor, index, restored) {
    const geometry = measure(view)
    const saved = view.primary ? await readPosition() : undefined
    if (!enabled || closing) return
    const base = restored ?? anchor ?? saved ?? defaultBounds(geometry)
    const spacing = Math.max(90, geometry.artwork.width + 18)
    const area = screen.getDisplayNearestPoint({ x: Math.round(base.x + WIDTH / 2), y: Math.round(base.y + HEIGHT / 2) }).bounds
    const centerX = base.x + (base.width ?? WIDTH) / 2
    const direction = centerX < area.x + area.width / 2 ? 1 : -1
    const available = direction === 1 ? area.x + area.width - centerX : centerX - area.x
    const columns = Math.max(1, Math.floor((available - geometry.artwork.width / 2 - 8) / spacing))
    const offset = Math.max(1, index)
    let x = base.x + ((base.width ?? WIDTH) - geometry.dimensions.width) / 2
    let y = base.y + (base.height ?? HEIGHT) - geometry.dimensions.height
    if (!view.primary && !restored) {
      x += direction * (((offset - 1) % columns) + 1) * spacing
      y -= Math.floor((offset - 1) / columns) * (geometry.artwork.height + 24)
      const left = (geometry.dimensions.width - geometry.artwork.width) / 2
      const top = geometry.dimensions.height - 135 - geometry.artwork.height
      // New companions start wholly visible; later user drags remain free.
      x = Math.min(area.x + area.width - left - geometry.artwork.width - 4, Math.max(area.x - left + 4, x))
      y = Math.min(area.y + area.height - top - geometry.artwork.height - 4, Math.max(area.y - top + 4, y))
    }
    const bounds = fit({ x, y }, geometry)
    const options = { ...bounds, title: 'DSH Pet', type: 'toolbar', frame: false, transparent: true, backgroundColor: '#00000000',
      alwaysOnTop: true, skipTaskbar: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      hasShadow: false, show: false, autoHideMenuBar: true,
      webPreferences: { ...(sharedPreload ? {} : {preload: join(DIR, 'pet-preload.cjs')}), session: petSession, nodeIntegration: false, contextIsolation: true,
        sandbox: true, webSecurity: true, backgroundThrottling: false, spellcheck: false, devTools: false } }
    const host = !view.primary && siblingHost()
    const sibling = host ? await openSibling(host, options) : undefined
    if (!enabled || closing) { sibling?.destroy(); return }
    const win = sibling ?? new BrowserWindow(options)
    const record = { win, view, geometry, wantsInteractive: false, ignoreMouse: true, lastMove: 0, createdAt: Date.now() }
    windows.set(view.key, record)
    // Forwarded mouse moves may stop arriving over a maximized Chromium
    // window. Native cursor checks keep the pet's hit area clickable anyway.
    pointerTimer ??= setInterval(() => {
      // One native read for the whole group; a stationary cursor needs no
      // repeated bounds reads. DOM/hit-region and window moves sync directly.
      const cursor = screen.getCursorScreenPoint()
      if (lastPointer?.x === cursor.x && lastPointer?.y === cursor.y) return
      lastPointer = cursor
      for (const item of windows.values()) {
        // Reuse the shared cursor sample when a transparent window loses
        // renderer move events during capture. No extra timer or idle work.
        if (item.drag && !item.retiring) moveDrag(item, false, cursor)
        else syncPointer(item, cursor)
      }
    }, 50)
    win.setAlwaysOnTop(true, TOP_LEVEL)
    win.setIgnoreMouseEvents(true, { forward: true })
    win.webContents.setWindowOpenHandler(details => {
      const pending = record.opening
      if (!pending || pending.used || pending.ticket !== details.frameName || details.url !== 'about:blank' ||
          details.postBody || details.features || win.webContents.getURL() !== PAGE || !enabled || closing || record.retiring) return { action: 'deny' }
      pending.used = true
      return { action: 'allow', overrideBrowserWindowOptions: pending.options, outlivesOpener: true }
    })
    win.webContents.on('will-navigate', (event, url) => { if (url !== PAGE) event.preventDefault() })
    win.webContents.on('will-redirect', event => event.preventDefault())
    win.webContents.on('will-attach-webview', event => event.preventDefault())
    win.on('closed', () => { clearInterval(record.returnTimer); clearTimeout(record.topRepair); clearTimeout(record.unresponsiveTimer); if (windows.get(view.key) === record) windows.delete(view.key); if (!windows.size) { clearInterval(pointerTimer); pointerTimer = undefined } })
    win.webContents.on('render-process-gone', () => recoverWindow(record))
    win.on('unresponsive', () => { record.unresponsiveTimer ??= setTimeout(() => recoverWindow(record), 5000) })
    win.on('responsive', () => { clearTimeout(record.unresponsiveTimer); record.unresponsiveTimer = undefined })
    win.on('move', () => { savePosition(record); syncPointer(record) })
    win.on('focus', () => scheduleTopRepair(record))
    win.on('blur', () => { endDrag(record); syncPointer(record); scheduleTopRepair(record) })
    win.on('always-on-top-changed', () => scheduleTopRepair(record))
    if (process.platform === 'win32') win.hookWindowMessage(0x0047, () => {
      if (!win.isAlwaysOnTop()) scheduleTopRepair(record)
    }) // WM_WINDOWPOSCHANGED
    try {
      await win.loadURL(PAGE)
      if (live(record) && enabled && !closing) {
        // Reconcile places the whole group before revealing any new window.
        record.showPending = true
        publish(record)
      }
    } catch (error) { if (live(record)) win.destroy(); throw error }
    return record
  }
  async function reconcile(state) {
    if (!enabled || closing) return
    if (state.display?.visible === false || state.display?.desktopEnabled === false) { enabled = false; revision++; destroyAll(); return }
    const token = revision, views = desiredViews(state), wanted = new Set(views.map(v => v.key))
    const oldPrimary = primary(), anchor = live(oldPrimary) ? oldPrimary.win.getBounds() : savedBounds
    let index = 0, layoutNeeded = false
    for (const view of [...views].sort((a, b) => Number(b.primary) - Number(a.primary))) {
      if (token !== revision || !enabled || closing) return
      const viewIndex = index++
      let record = windows.get(view.key)
      if (record?.retiring) { clearInterval(record.returnTimer); record.win.destroy(); record = undefined }
      if (live(record) && record.refreshDpi) {
        // A new HWND and renderer pick up the current per-monitor DPI. Keep
        // placement, but discard captured pointers and pixel hit rectangles
        // belonging to the old 200%/175% window.
        const restored = record.win.getBounds()
        record.win.destroy()
        await create(view, anchor, viewIndex, restored); layoutNeeded = true; continue
      }
      if (!live(record)) {
        if (Date.now() < (recovery.get(view.key)?.retryAt ?? 0)) continue
        await create(view, anchor, viewIndex); layoutNeeded = true; continue
      }
      const previous = record.geometry, geometry = measure(view), bounds = record.win.getBounds()
      record.view = view; record.geometry = geometry
      // The window can stay the same size while the artwork inside it grows: for
      // display.size up to 240 the height is pinned at 460, so a 100 -> 200 bump
      // keeps the dimensions and only enlarges the character. Keying the re-fit
      // on dimensions alone then never runs, leaving the bigger character to
      // grow upward past the screen edge. Re-fit on an artwork change too.
      const dimensionsChanged = previous.dimensions.width !== geometry.dimensions.width
        || previous.dimensions.height !== geometry.dimensions.height
      const artworkChanged = previous.artwork.width !== geometry.artwork.width
        || previous.artwork.height !== geometry.artwork.height
      if (dimensionsChanged) {
        record.win.setBounds(fit({ x: bounds.x + (previous.dimensions.width - geometry.dimensions.width) / 2,
          y: bounds.y + previous.dimensions.height - geometry.dimensions.height }, geometry))
      } else if (artworkChanged) {
        // Keep the artwork's bottom edge anchored while clamping its top.
        record.win.setBounds(fit({ x: bounds.x, y: bounds.y + previous.artwork.height - geometry.artwork.height }, geometry))
      }
      if (artworkChanged) layoutNeeded = true
      keepOnTop(record)
      if (!record.win.isVisible() && !record.showPending) record.win.showInactive()
      publish(record)
    }
    const destination = primary()
    for (const [key, record] of windows) if (!wanted.has(key)) retire(record, destination)
    if (layoutNeeded) separateOverlaps()
    for (const record of windows.values()) if (live(record) && record.showPending && !record.retiring) {
      record.showPending = false
      record.win.showInactive(); keepOnTop(record)
    }
  }
  async function fetchState(force = false) {
    if (!force && cache && Date.now() - cacheAt < 850) return cache
    if (stateFlight) { await stateFlight; return fetchState(force) }
    const token = revision
    stateFlight = api('state').then(async state => {
      if (token !== revision) return undefined
      cache = state; cacheAt = Date.now()
      if (enabled) {
        await definitions()
        if (reconcileFlight) await reconcileFlight
        if (token === revision) {
          reconcileFlight = reconcile(state)
          try { await reconcileFlight } finally { reconcileFlight = undefined }
        }
      }
      return state
    }).finally(() => { stateFlight = undefined })
    const result = await stateFlight
    return result ?? fetchState(true)
  }
  async function watchMotion() {
    clearTimeout(motionTimer)
    if (watching || !enabled || closing) return
    watching = true
    let delay = 70
    try {
      const response = await request('/api/pet/motion-events?after=' + motionRevision, 'GET')
      if (!response.ok) throw new Error('No activity notifications')
      const next = (await response.json()).revision
      if (!Number.isSafeInteger(next)) throw new Error('Invalid motion revision')
      if (next !== motionRevision && enabled && !closing) {
        motionRevision = next
        await fetchState(true)
      }
    } catch { delay = 5000 }
    finally {
      watching = false
      if (enabled && !closing) motionTimer = setTimeout(watchMotion, delay)
    }
  }
  function poll() {
    clearTimeout(pollTimer)
    if (!enabled || closing) return
    for (const record of windows.values()) keepOnTop(record)
    void fetchState().catch(() => {
      for (const record of windows.values()) if (live(record)) {
        record.lastSent = undefined
        record.win.webContents.send(PREFIX + 'disconnected')
      }
    }).finally(() => { if (enabled && !closing) pollTimer = setTimeout(poll, 1000) })
  }
  petSession.protocol.handle('dsh-app', async req => {
    const url = new URL(req.url)
    if (url.hostname !== 'pet' || req.method !== 'GET' || url.username || url.password) return new Response(null, { status: 403 })
    const staticFiles = { '/index.html': ['pet-window.html', 'text/html'], '/overlay.js': ['overlay.js', 'application/javascript'], '/overlay.css': ['overlay.css', 'text/css'] }
    if (Object.hasOwn(staticFiles, url.pathname)) {
      const [file, mime] = staticFiles[url.pathname]
      return new Response(await readFile(join(DIR, file)), { headers: { 'content-type': mime + '; charset=utf-8', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' } })
    }
    const runtime = ['/api/pet/runtime/live2d-vendor.js', '/api/pet/runtime/live2dcubismcore.min.js']
    if (url.pathname.startsWith('/api/pet/original/') || url.pathname.startsWith('/pet/') || url.pathname.startsWith('/api/pet/decoration/') || runtime.includes(url.pathname)) return request(url.pathname, 'GET')
    return new Response(null, { status: 404 })
  })
  async function configure(options) {
    if (!options || typeof options.enabled !== 'boolean' || (options.currentSessionId !== undefined && (typeof options.currentSessionId !== 'string' || options.currentSessionId.length > 200))) throw new Error('Invalid pet configuration')
    if (owner()) watchOwner(owner())
    if (enabled !== options.enabled || currentSessionId !== options.currentSessionId) { revision++; cacheAt = 0 }
    enabled = options.enabled; currentSessionId = options.currentSessionId
    if (!enabled) destroyAll()
    else { await fetchState(true); poll(); void watchMotion() }
    return { active: enabled && [...windows.values()].some(live) }
  }
  ipcMain.handle(PREFIX + 'configure', (event, options) => { assertOwner(event); return configure(options) })
  ipcMain.handle(PREFIX + 'call', async (event, action, body) => {
    const record = assertPet(event)
    if (action === 'state') return record.view
    if (action === 'pets') return definitions()
    if (action === 'definition') return definition(record.view.pet.id)
    if (action === 'session-pet' && body?.sessionId !== (record.view.sessionId || record.view.currentSessionId)) throw new Error('Mismatched conversation')
    const result = await api(action, ['touch','mode','work-tick','buy'].includes(action) ? { ...body, petId: record.view.pet.id } : body)
    cacheAt = 0
    if (action === 'hide') { enabled = false; revision++; setTimeout(destroyAll, 50); openMain() }
    else poll()
    return result
  })
  ipcMain.on(PREFIX + 'interactive', (event, interactive, regions) => {
    try {
      const record = assertPet(event)
      if (typeof interactive !== 'boolean' || record.retiring) return
      if (regions !== undefined) {
        if (!Array.isArray(regions) || regions.length > 256 || regions.some(rect =>
          !Array.isArray(rect) || rect.length !== 4 || rect.some(n => !Number.isFinite(n) || Math.abs(n) > 32768)
          || rect[2] < 0 || rect[3] < 0)) return
        record.hitRegions = regions
      }
      // Retain the newest hit regions during dragging and apply them on release.
      // A synthetic mouseleave/blur cannot punch through a pet under the cursor.
      record.wantsInteractive = interactive
      syncPointer(record)
    } catch {}
  })
  ipcMain.on(PREFIX + 'drag', (event, phase) => {
    try {
      const record = assertPet(event), win = record.win
      if (record.retiring || record.refreshDpi) return
      if (phase === 'start') {
        record.ignoreClickUntil = 0
        // Captured pointer events can be re-delivered after a native move.
        // Keep the original screen anchor for the entire held gesture.
        record.drag ??= { cursor: screen.getCursorScreenPoint(), bounds: win.getBounds() }
        syncPointer(record); keepOnTop(record); return
      }
      if (phase === 'end') { endDrag(record, true); return }
      if (phase === 'move') moveDrag(record)
    } catch {}
  })
  ipcMain.handle(PREFIX + 'open-main', (event, id) => {
    const record = assertPet(event)
    if (record.ignoreClickUntil > Date.now()) return
    if (id !== undefined && (typeof id !== 'string' || id.length > 200 || (id !== record.view.sessionId && id !== record.view.currentSessionId && !record.view.sessions?.some(s => s.sessionId === id)))) throw new Error('Invalid session')
    openMain(id)
    if (id) owner()?.webContents.send(PREFIX + 'open-session', id)
  })
  ipcMain.handle(PREFIX + 'open-settings', event => {
    const record = assertPet(event)
    if (record.retiring || record.refreshDpi) return
    const activated = openMain(undefined, 'settings')
    owner()?.webContents.send(PREFIX + 'open-settings')
    return activated
  })
  ipcMain.handle(PREFIX + 'owner-state', (event, id) => {
    assertOwner(event)
    if (id !== undefined) {
      if (typeof id !== 'string' || id.length > 200) throw new Error('Invalid session')
      if ((currentSessionId ?? '') !== id) { currentSessionId = id || undefined; revision++; cacheAt = 0 }
    }
    return fetchState()
  })
  function resetPosition() {
    const record = primary()
    if (!live(record)) return { active: false }
    const anchor = defaultBounds(record.geometry)
    record.win.setBounds(anchor); savePosition(record)
    let n = 0
    for (const other of windows.values()) if (live(other) && other !== record) {
      other.win.setBounds(fit({ x: anchor.x - (++n) * (other.geometry.artwork.width + 22), y: anchor.y }, other.geometry))
    }
    separateOverlaps()
    return { active: true }
  }
  ipcMain.handle(PREFIX + 'owner-reset', event => { assertOwner(event); return resetPosition() })
  const refit = (_event, _display, changedMetrics = []) => {
    const dpiChanged = changedMetrics.includes('scaleFactor')
    for (const record of windows.values()) if (live(record)) {
      if (dpiChanged) {
        record.refreshDpi = true
        record.drag = undefined
        record.hitRegions = undefined
        syncPointer(record)
      } else {
        record.win.setBounds(fit(record.win.getBounds(), record.geometry))
        if (record.drag) record.drag = { ...record.drag, cursor: screen.getCursorScreenPoint(), bounds: record.win.getBounds() }
      }
    }
    separateOverlaps()
    if (dpiChanged && enabled && !closing) { cacheAt = 0; poll() }
  }
  screen.on('display-removed', refit); screen.on('display-metrics-changed', refit)
  app.on('before-quit', () => { closing = true; enabled = false; revision++; clearTimeout(saveTimer); destroyAll() })
  return { configure, resetPosition, isActive: () => enabled && [...windows.values()].some(live) }
}

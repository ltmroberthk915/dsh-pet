const { contextBridge, ipcRenderer, webFrame } = require('electron')
if (process.isMainFrame && location.href === 'dsh-app://pet/index.html') {
  // Only the main process can ask this isolated preload to open a sibling.
  // No renderer page receives the ticket or a window-creation bridge.
  ipcRenderer.on('dsh-pet-v1:sibling', (_event, ticket) => {
    if (location.href === 'dsh-app://pet/index.html' && typeof ticket === 'string') {
      window.open('about:blank', ticket)
    }
  })
  let previousArt, releaseTimer
  contextBridge.exposeInMainWorld('dshPetOverlay', {
    call: (action, body) => ipcRenderer.invoke('dsh-pet-v1:call', action, body),
    drag: phase => ipcRenderer.send('dsh-pet-v1:drag', phase),
    interactive: (value, regions) => ipcRenderer.send('dsh-pet-v1:interactive', value, regions),
    openMain: id => ipcRenderer.invoke('dsh-pet-v1:open-main', id),
    openSettings: () => ipcRenderer.invoke('dsh-pet-v1:open-settings'),
    subscribe: (update, disconnected, retire) => {
      const onUpdate = (_event, state) => {
        // Drop unused decoded resources after a burst of changes. This only
        // runs in the dedicated pet renderer, never in the main DSH page.
        const art = state.pet.id + '/' + (state.color?.palette ?? '')
        if (previousArt && previousArt !== art) {
          clearTimeout(releaseTimer)
          releaseTimer = setTimeout(() => webFrame.clearCache?.(), 900)
        }
        previousArt = art
        update(state)
      }
      const onDisconnect = () => disconnected()
      const onRetire = () => retire()
      ipcRenderer.on('dsh-pet-v1:update', onUpdate)
      ipcRenderer.on('dsh-pet-v1:disconnected', onDisconnect)
      ipcRenderer.on('dsh-pet-v1:retire', onRetire)
      return () => {
        clearTimeout(releaseTimer)
        ipcRenderer.removeListener('dsh-pet-v1:update', onUpdate)
        ipcRenderer.removeListener('dsh-pet-v1:disconnected', onDisconnect)
        ipcRenderer.removeListener('dsh-pet-v1:retire', onRetire)
      }
    },
  })
}

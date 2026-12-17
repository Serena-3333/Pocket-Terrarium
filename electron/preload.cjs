const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pocket', {
  mode: mini => ipcRenderer.send('view', !!mini),
  passthrough: ignore => ipcRenderer.send('passthrough', !!ignore),
  move: phase => ipcRenderer.send('move', phase),
  hide: () => ipcRenderer.send('hide'),
  onView: fn => { ipcRenderer.on('view', (_, mini) => fn(mini)); },
  onWake: fn => { ipcRenderer.on('wake', () => fn()); },
  ready: () => ipcRenderer.send('ready')
});

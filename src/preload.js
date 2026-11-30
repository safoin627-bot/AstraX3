const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('astraxAPI', {
  loadExtension: () => ipcRenderer.invoke('load-extension'),
  getExtensions: () => ipcRenderer.invoke('get-extensions'),
  onDownloadStarted: (cb) => ipcRenderer.on('download-started', (_, d) => cb(d)),
  onDownloadProgress: (cb) => ipcRenderer.on('download-progress', (_, d) => cb(d)),
  onDownloadDone: (cb) => ipcRenderer.on('download-done', (_, d) => cb(d))
});

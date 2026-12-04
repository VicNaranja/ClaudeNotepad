// Puente seguro entre la interfaz y el proceso principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('storage', {
  load: () => ipcRenderer.sendSync('load-data'),
  save: (data) => ipcRenderer.invoke('save-data-async', data),
  saveSync: (data) => ipcRenderer.sendSync('save-data', data),
  setTheme: (theme) => ipcRenderer.send('set-theme', theme),
});

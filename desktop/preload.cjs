const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('auraDesktop', {
  getStatus: () => ipcRenderer.invoke('hub:getStatus'),
  saveConfig: (cfg) => ipcRenderer.invoke('hub:saveConfig', cfg),
  checkHa: (url) => ipcRenderer.invoke('hub:checkHa', url),
  testHa: (payload) => ipcRenderer.invoke('hub:testHa', payload),
  createOwner: (payload) => ipcRenderer.invoke('hub:createOwner', payload),
  deployFolder: (opts) => ipcRenderer.invoke('hub:deployFolder', opts),
  exportBundle: (opts) => ipcRenderer.invoke('hub:exportBundle', opts),
  importBundle: () => ipcRenderer.invoke('hub:importBundle'),
  openDataFolder: () => ipcRenderer.invoke('hub:openDataFolder'),
  openExternal: (url) => ipcRenderer.invoke('hub:openExternal', url),
  simulateToggle: (entityId) => ipcRenderer.invoke('hub:simulateToggle', entityId),
  projects: {
    list: () => ipcRenderer.invoke('projects:list'),
    get: (slug) => ipcRenderer.invoke('projects:get', slug),
    create: (payload) => ipcRenderer.invoke('projects:create', payload),
    save: (payload) => ipcRenderer.invoke('projects:save', payload),
    delete: (slug) => ipcRenderer.invoke('projects:delete', slug),
    importFile: () => ipcRenderer.invoke('projects:importFile'),
  },
  cloud: {
    getConfig: () => ipcRenderer.invoke('cloud:getConfig'),
    saveConfig: (cfg) => ipcRenderer.invoke('cloud:saveConfig', cfg),
    syncNow: () => ipcRenderer.invoke('cloud:syncNow'),
    exportBackup: () => ipcRenderer.invoke('cloud:exportBackup'),
    restoreBackup: () => ipcRenderer.invoke('cloud:restoreBackup'),
  },
});

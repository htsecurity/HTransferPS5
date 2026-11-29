const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('htransfer', {
    info: () => ipcRenderer.invoke('app:info'),
    list: () => ipcRenderer.invoke('backups:list'),
    create: (name, note, language) => ipcRenderer.invoke('backups:create', { name, note }, language),
    verify: id => ipcRenderer.invoke('backups:verify', id),
    export: (id, language) => ipcRenderer.invoke('backups:export', id, language),
    launch: () => ipcRenderer.invoke('transfer:open'),
    link: key => ipcRenderer.invoke('app:link', key),
    mcp: language => ipcRenderer.invoke('mcp:config', language),
    copyMcp: language => ipcRenderer.invoke('mcp:copy', language),
});

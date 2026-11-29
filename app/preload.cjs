const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('htransfer', {
    info: () => ipcRenderer.invoke('app:info'),
    list: () => ipcRenderer.invoke('backups:list'),
    create: (name, note) => ipcRenderer.invoke('backups:create', { name, note }),
    verify: id => ipcRenderer.invoke('backups:verify', id),
    export: id => ipcRenderer.invoke('backups:export', id),
    launch: () => ipcRenderer.invoke('transfer:open'),
    link: key => ipcRenderer.invoke('app:link', key),
    mcp: () => ipcRenderer.invoke('mcp:config'),
    copyMcp: () => ipcRenderer.invoke('mcp:copy'),
});

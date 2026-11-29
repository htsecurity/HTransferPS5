const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('htransfer', {
    info: () => ipcRenderer.invoke('app:info'),
    list: () => ipcRenderer.invoke('backups:list'),
    create: (name, note, language) => ipcRenderer.invoke('backups:create', { name, note }, language),
    verify: id => ipcRenderer.invoke('backups:verify', id),
    export: (id, language) => ipcRenderer.invoke('backups:export', id, language),
    launch: () => ipcRenderer.invoke('transfer:open'),
    installTransfer: () => ipcRenderer.invoke('transfer:install'),
    onTransferProgress: callback => {
        ipcRenderer.on('transfer:progress', (_event, stage) => callback(stage));
    },
    selectSave: language => ipcRenderer.invoke('save:select', language),
    engineStatus: () => ipcRenderer.invoke('engine:status'),
    installEngine: () => ipcRenderer.invoke('engine:install'),
    inspectStory: language => ipcRenderer.invoke('save:inspect-story', language),
    editStory: (changes, language) => ipcRenderer.invoke('save:edit-story', changes, language),
    searchSaves: query => ipcRenderer.invoke('search:find', query),
    openSaveSource: (kind, value) => ipcRenderer.invoke('search:open', kind, value),
    link: key => ipcRenderer.invoke('app:link', key),
    mcp: language => ipcRenderer.invoke('mcp:config', language),
    copyMcp: language => ipcRenderer.invoke('mcp:copy', language),
});

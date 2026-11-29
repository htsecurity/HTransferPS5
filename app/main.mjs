import { app, BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BackupLibrary, defaultLibraryRoot } from '../lib/library.mjs';
import { detectTransferApp, openTransferApp } from '../lib/transfer.mjs';
import { translate } from './localization.mjs';

const base = dirname(fileURLToPath(import.meta.url));
const entry = join(base, 'index.html');
const library = new BackupLibrary(process.env.HTRANSFER_LIBRARY_ROOT || defaultLibraryRoot());
const links = {
    garlic: 'https://github.com/earthonion/GarlicTransfer/releases',
    mcp: 'https://github.com/htsecurity/HTransferPS5/blob/main/docs/MCP.es.md',
    'mcp-en': 'https://github.com/htsecurity/HTransferPS5/blob/main/docs/MCP.md',
    sony: 'https://www.playstation.com/es-es/support/hardware/transfer-games-saved-data-ps4-ps5/',
    'sony-en': 'https://www.playstation.com/en-us/support/hardware/transfer-games-saved-data-ps4-ps5/',
};
let window;

function handler(name, fn) {
    ipcMain.handle(name, async (event, ...args) => {
        if (event.sender !== window?.webContents || event.senderFrame?.url !== pathToFileURL(entry).href) {
            throw new Error('Solicitud fuera de la ventana de HTransferPS5.');
        }
        return fn(...args);
    });
}

async function chooseDirectory(language) {
    const selected = await dialog.showOpenDialog(window, {
        properties: ['openDirectory'], title: translate(language, 'Seleccionar carpeta'),
        buttonLabel: translate(language, 'Seleccionar'),
    });
    return selected.canceled ? null : selected.filePaths[0];
}

function configuration(language) {
    const selected = language === 'es' ? 'es' : 'en';
    const example = selected === 'es' ? 'ruta' : 'path';
    const entry = app.isPackaged ? `/${example}/HTransferPS5/mcp/server.mjs` : join(base, '..', 'mcp', 'server.mjs');
    return JSON.stringify({
        mcpServers: { htransferps5: { command: 'node', args: [entry], env: { HTRANSFER_LANGUAGE: selected } } },
    }, null, 2);
}

handler('app:info', async () => ({ platform: process.platform, transfer: await detectTransferApp() }));
handler('backups:list', () => library.list());
handler('backups:create', async (input, language) => {
    if (!input || typeof input.name !== 'string' || typeof input.note !== 'string') throw new Error('Nombre o nota incorrectos.');
    const source = await chooseDirectory(language);
    return source ? library.create({ source, name: input.name, note: input.note }) : null;
});
handler('backups:verify', id => library.verify(id));
handler('backups:export', async (id, language) => {
    const destination = await chooseDirectory(language);
    return destination ? library.exportBackup(id, destination) : null;
});
handler('transfer:open', () => openTransferApp());
handler('app:link', async key => {
    if (!Object.hasOwn(links, key)) throw new Error('Enlace desconocido.');
    await shell.openExternal(links[key]);
});
handler('mcp:copy', language => clipboard.writeText(configuration(language)));
handler('mcp:config', configuration);

function createWindow() {
    window = new BrowserWindow({
        width: 1350, height: 900, minWidth: 720, minHeight: 580,
        backgroundColor: '#111821', title: 'HTransferPS5',
        icon: join(base, '..', 'assets', 'icon.png'),
        webPreferences: { preload: join(base, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', event => event.preventDefault());
    window.on('closed', () => { window = undefined; });
    void window.loadFile(entry);
}

app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => { if (!window) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

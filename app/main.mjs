import { app, BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron';
import { basename, dirname, join, parse } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BackupLibrary, defaultLibraryRoot } from '../lib/library.mjs';
import { detectTransferApp, openTransferApp } from '../lib/transfer.mjs';
import { installGarlicTransfer } from '../lib/install.mjs';
import { installStoryEngine, preparedEngine } from '../lib/editor-engine.mjs';
import { detectPython, editStorySave, inspectSave, inspectStorySave } from '../lib/save-editor.mjs';
import { publicSaveSourceUrl, searchPublicSaves } from '../lib/save-search.mjs';
import { translate } from './localization.mjs';

const base = dirname(fileURLToPath(import.meta.url));
const entry = join(base, 'index.html');
const library = new BackupLibrary(process.env.HTRANSFER_LIBRARY_ROOT || defaultLibraryRoot());
const links = {
    garlic: 'https://github.com/earthonion/GarlicTransfer/releases',
    python: 'https://www.python.org/downloads/',
    mcp: 'https://github.com/htsecurity/HTransferPS5/blob/main/docs/MCP.es.md',
    'mcp-en': 'https://github.com/htsecurity/HTransferPS5/blob/main/docs/MCP.md',
    sony: 'https://www.playstation.com/es-es/support/hardware/transfer-games-saved-data-ps4-ps5/',
    'sony-en': 'https://www.playstation.com/en-us/support/hardware/transfer-games-saved-data-ps4-ps5/',
};
let window;
let selectedSave;
let transferInstallation;
let engineInstallation;

function handler(name, fn) {
    ipcMain.handle(name, async (event, ...args) => {
        if (event.sender !== window?.webContents || event.senderFrame?.url !== pathToFileURL(entry).href) {
            throw new Error('Solicitud fuera de la ventana de HTransferPS5.');
        }
        return fn(...args);
    });
}

function featureHandler(name, fn) {
    handler(name, async (...args) => {
        try {
            return await fn(...args);
        } catch (error) {
            throw new Error(/^[A-Z_]+$/.test(error.code ?? '') ? error.code : 'FEATURE_FAILED');
        }
    });
}

function engineOptions() {
    return {
        cacheRoot: join(app.getPath('userData'), 'editor'),
        editorPath: app.isPackaged ? join(process.resourcesPath, 'save-lab') : join(base, '..', 'vendor', 'save-lab'),
    };
}

async function storyOptions(language, selection) {
    if (selection?.summary.kind !== 'jsav') throw Object.assign(new Error(), { code: 'STORY_REQUIRED' });
    const settings = engineOptions();
    const engine = await preparedEngine(settings);
    if (!engine) throw Object.assign(new Error(), { code: 'INVALID_ENGINE' });
    return {
        source: selection.file, expectedSha256: selection.summary.sha256,
        engine, editorPath: join(settings.editorPath, 'save_lab.py'), language,
    };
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
featureHandler('transfer:install', async () => {
    const owner = window.webContents;
    const scriptPath = join(app.isPackaged ? process.resourcesPath : join(base, '..'), 'scripts', 'prepare-garlictransfer-macos.sh');
    if (!transferInstallation) {
        transferInstallation = installGarlicTransfer({ scriptPath, onProgress: stage => {
            if (!owner.isDestroyed()) owner.send('transfer:progress', stage);
        }}).finally(() => { transferInstallation = undefined; });
    }
    return transferInstallation;
});
featureHandler('save:select', async language => {
    const owner = window;
    const selection = await dialog.showOpenDialog(owner, {
        properties: ['openFile'], title: translate(language, 'Elegir archivo'),
    });
    if (selection.canceled || owner !== window) return null;
    const file = selection.filePaths[0];
    const summary = await inspectSave(file);
    if (owner !== window) return null;
    selectedSave = { file, summary };
    return summary;
});
featureHandler('engine:status', async () => {
    const [installed, python] = await Promise.all([preparedEngine(engineOptions()), detectPython()]);
    return { installed: Boolean(installed), python: python?.version ?? null };
});
featureHandler('engine:install', async () => {
    if (!engineInstallation) {
        engineInstallation = installStoryEngine(engineOptions()).finally(() => { engineInstallation = undefined; });
    }
    await engineInstallation;
});
featureHandler('save:inspect-story', async language => inspectStorySave(await storyOptions(language, selectedSave)));
featureHandler('save:edit-story', async (changes, language) => {
    const owner = window;
    const selection = selectedSave;
    const options = await storyOptions(language, selection);
    if (owner !== window) return null;
    const { dir, name, ext } = parse(selection.file);
    const destination = await dialog.showSaveDialog(owner, {
        title: translate(language, 'Guardar una copia editada'),
        defaultPath: join(dir, `${name}-edited${ext || '.jsav'}`),
    });
    if (destination.canceled || owner !== window || selection !== selectedSave) return null;
    const result = await editStorySave({ ...options, changes, destination: destination.filePath });
    return { name: basename(destination.filePath), changed: result.changed };
});
featureHandler('search:find', query => searchPublicSaves(query));
featureHandler('search:open', (kind, value) => shell.openExternal(publicSaveSourceUrl(kind, value)));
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
    window.on('closed', () => { window = undefined; selectedSave = undefined; });
    void window.loadFile(entry);
}

app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => { if (!window) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

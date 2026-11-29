import { displayLanguage, localizeMarkup, translate } from './localization.mjs';

const bridge = window.htransfer;
const pageNames = {
    home: 'Inicio', library: 'Biblioteca', transfer: 'Transferencia',
    editor: 'Editor de guardados', discover: 'Buscar guardados', mcp: 'Conectar IA',
};
const progressLabels = {
    checking: 'Comprobando la instalación…', downloading: 'Descargando GarlicTransfer…',
    verifying: 'Verificando la descarga…', preparing: 'Preparando el acceso a la red local…',
    installing: 'Instalando GarlicTransfer…',
};
const fileKinds = { jsav: 'Guardado descifrado (JSAV)', zip: 'Archivo ZIP', json: 'Documento JSON', binary: 'Archivo binario' };
const featureErrors = {
    INVALID_FILE: 'No se pudo leer el archivo seleccionado.',
    FILE_TOO_LARGE: 'El archivo supera el límite de 128 MB.',
    FILE_CHANGED: 'El contenido cambió. Vuelve a seleccionar el archivo antes de editarlo.',
    STORY_REQUIRED: 'Selecciona un guardado descifrado de GTA VI.',
    UNSUPPORTED_SAVE: 'Selecciona un guardado descifrado de GTA VI.',
    EDITOR_FAILED: 'No se pudo procesar el guardado. Comprueba que es un archivo válido del modo historia de GTA VI.',
    EDITOR_UNAVAILABLE: 'No se pudo encontrar el editor incluido.',
    PYTHON_UNAVAILABLE: 'Instala Python 3.10 o posterior para abrir guardados de GTA VI.',
    INVALID_ENGINE: 'Prepara el editor para descargar y verificar el motor Save Garage.',
    ENGINE_DOWNLOAD_FAILED: 'No se pudo descargar el motor Save Garage. Revisa la conexión y vuelve a intentarlo.',
    ENGINE_HASH_MISMATCH: 'La descarga del motor no coincide con la versión verificada.',
    ENGINE_CACHE_CONFLICT: 'No se pudo actualizar la carpeta local del motor.',
    INVALID_ENGINE_MANIFEST: 'No se pudo verificar la información del motor incluido.',
    INVALID_CHANGES: 'Revisa los valores que quieres cambiar.',
    NO_CHANGES: 'Elige al menos un cambio para guardar la copia.',
    OUTPUT_EXISTS: 'Elige un nombre nuevo. Ya existe un archivo con ese nombre.',
    INVALID_DESTINATION: 'Elige una carpeta local que permita crear la copia.',
    DOWNLOAD_FAILED: 'No se pudo descargar y verificar el instalador oficial de GarlicTransfer.',
    INSTALL_FAILED: 'No se pudo instalar GarlicTransfer. Consulta las descargas oficiales.',
    INSTALL_CONFLICT: 'Otra aplicación ocupa la ubicación de GarlicTransfer.',
    UNSUPPORTED_PLATFORM: 'La instalación automática de GarlicTransfer requiere macOS.',
    INVALID_SEARCH_QUERY: 'Introduce el título del juego con un máximo de 96 caracteres.',
    SEARCH_RATE_LIMIT: 'GitHub limitó las búsquedas. Espera un momento y vuelve a intentarlo.',
    SEARCH_TIMEOUT: 'La búsqueda en GitHub tardó demasiado.',
    SEARCH_UNAVAILABLE: 'La búsqueda en GitHub no está disponible en este momento.',
    SEARCH_INVALID_RESPONSE: 'GitHub devolvió una respuesta que no se pudo leer.',
    SEARCH_RESPONSE_TOO_LARGE: 'GitHub devolvió una respuesta demasiado grande.',
};
const iconPaths = {
    home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
    transfer: '<path d="M3 7h17m-5-5 5 5-5 5m6 5H4m5 5-5-5 5-5"/>',
    spark: '<path d="M12 2c1.3 6.2 3.8 8.7 10 10-6.2 1.3-8.7 3.8-10 10-1.3-6.2-3.8-8.7-10-10 6.2-1.3 8.7-3.8 10-10Z"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
    laptop: '<rect x="4" y="3" width="16" height="13" rx="1"/><path d="m4 16-2 4a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1l-2-4"/>',
    upload: '<path d="M4 11v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M12 15V3m-5 5 5-5 5 5"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    shield: '<path d="M12 22S4 18 4 11V5l8-3 8 3v6c0 7-8 11-8 11Z"/><path d="m9 12 2 2 4-4"/>',
    external: '<path d="M13 4h7v7m0-7-9 9m8 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h1"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    download: '<path d="M5 16v4h14v-4m-7-13v12m-5-5 5 5 5-5"/>',
};
const node = id => document.getElementById(id);
const dialog = node('create-dialog');
const form = node('create-form');
const languageSelect = node('language');
const drawStaticText = localizeMarkup(document.body);
const savedLanguage = localStorage.getItem('htransfer-language');
let language = displayLanguage(savedLanguage ?? navigator.language);
const t = (message, values) => translate(language, message, values);
const statuses = new Map();
const pending = new Set();
let backups = [];
let desktopInfo = null;
let transferStage;
let saveFile;
let storyReport;
let engine;
let preparingEngine = false;
let saveSearch;
let searchingSaves = false;
let page = 'home';
let noticeTimeout;

function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const template = document.createElement('template');
    template.innerHTML = `<svg>${iconPaths[name]}</svg>`;
    svg.append(...template.content.firstElementChild.childNodes);
    return svg;
}

for (const element of document.querySelectorAll('[data-icon], [data-icon-end]')) {
    if (element.dataset.icon) element.prepend(icon(element.dataset.icon));
    if (element.dataset.iconEnd) element.append(icon(element.dataset.iconEnd));
}

function setMode(mode) {
    const receive = mode !== 'send';
    node('receive-steps').hidden = !receive;
    node('send-steps').hidden = receive;
    for (const button of document.querySelectorAll('.switch button')) {
        button.setAttribute('aria-pressed', String(button.dataset.mode === (receive ? 'receive' : 'send')));
    }
}

function showPage(name, mode) {
    if (!Object.hasOwn(pageNames, name)) return;
    page = name;
    for (const [key] of Object.entries(pageNames)) node(key).hidden = key !== name;
    for (const button of document.querySelectorAll('#nav button')) {
        if (button.dataset.page === name) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
    }
    node('page-name').textContent = t(pageNames[name]);
    if (mode) setMode(mode);
    window.scrollTo(0, 0);
}

function notice(text, isError = false) {
    clearTimeout(noticeTimeout);
    const element = node('notice');
    element.textContent = text;
    element.classList.toggle('error', isError);
    element.hidden = false;
    noticeTimeout = setTimeout(() => { element.hidden = true; }, isError ? 8000 : 4600);
}

function prettyBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    return new Intl.NumberFormat(language, { maximumFractionDigits: 1, style: 'unit', unit: bytes >= 1024 ** 2 ? 'megabyte' : 'kilobyte', unitDisplay: 'short' })
        .format(bytes / (bytes >= 1024 ** 2 ? 1024 ** 2 : 1024));
}

function textElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    return el;
}

function actionButton(label, glyph, style, action, id) {
    const button = textElement('button', style, label);
    button.type = 'button';
    button.dataset.action = action;
    if (id) button.dataset.id = id;
    button.prepend(icon(glyph));
    return button;
}

function backupRow(backup) {
    const row = textElement('article', 'backup', '');
    const check = statuses.get(backup.id);
    row.classList.toggle('verified', check === 'ok');
    const graphic = textElement('span', 'backup-icon', '');
    graphic.append(icon('folder'));
    const copy = textElement('div', 'backup-copy', '');
    const when = new Date(backup.createdAt);
    const date = Number.isFinite(+when) ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(when) : t('Fecha desconocida');
    const count = t(backup.fileCount === 1 ? '{count} archivo' : '{count} archivos', { count: backup.fileCount });
    copy.append(textElement('h3', '', backup.name), textElement('p', '', `${date} · ${count} · ${prettyBytes(backup.bytes)}`));
    if (backup.note && page === 'library') copy.append(textElement('p', 'note', backup.note));
    if (check === 'ok') copy.append(textElement('p', 'result-good', t('Integridad verificada')));
    if (check === 'bad') copy.append(textElement('p', 'result-bad', t('Hay archivos con cambios')));
    const actions = textElement('div', 'row-actions', '');
    const verify = actionButton(t(pending.has(backup.id) ? 'Comprobando…' : 'Verificar'), 'shield', 'primary compact', 'verify', backup.id);
    verify.disabled = pending.has(backup.id);
    const exportButton = actionButton(t('Exportar'), 'download', 'secondary compact optional-label', 'export', backup.id);
    exportButton.title = t('Exportar copia');
    exportButton.setAttribute('aria-label', t('Exportar {name}', { name: backup.name }));
    actions.append(verify, exportButton);
    row.append(graphic, copy, actions);
    return row;
}

function emptyList(text) {
    const holder = textElement('div', 'empty', '');
    const art = textElement('span', '', '');
    art.append(icon('folder'));
    holder.append(art, textElement('strong', '', t(text)));
    if (!backups.length) holder.append(textElement('p', '', t('Crea tu primera copia desde una carpeta de GarlicTransfer.')), actionButton(t('Crear copia'), 'database', 'secondary compact', 'create'));
    return holder;
}

function renderBackups() {
    const query = node('search').value.toLocaleLowerCase(language).trim();
    const visible = backups.filter(b => b.name.toLocaleLowerCase(language).includes(query));
    node('recent-list').replaceChildren(...(backups.length ? backups.slice(0, 3).map(backupRow) : [emptyList('Aún no hay copias')]));
    node('library-list').replaceChildren(...(visible.length ? visible.map(backupRow) : [emptyList(query ? 'No hay resultados' : 'Aún no hay copias')]));
    node('library-count').textContent = t(visible.length === 1 ? '{count} copia' : '{count} copias', { count: visible.length });
}

async function refreshBackups() {
    backups = (await bridge.list()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    renderBackups();
}

async function refreshConnection() {
    desktopInfo = await bridge.info();
    drawConnection();
}

function drawConnection() {
    if (!desktopInfo) return;
    const { platform, transfer } = desktopInfo;
    const isMac = platform === 'darwin';
    node('platform').textContent = isMac ? 'macOS' : platform === 'win32' ? 'Windows' : 'Linux';
    node('connection').classList.toggle('connected', Boolean(transfer.installed && transfer.compatible));
    node('install-transfer').hidden = !isMac || transfer.installed;
    drawTransferProgress();
    node('connection-label').textContent = t(!isMac ? 'Transferencia manual' : transfer.compatible ? 'GarlicTransfer disponible' : 'Revisar GarlicTransfer');
    node('transfer-status').textContent = t(!isMac ? 'Abre GarlicTransfer por separado para recibir o enviar guardados desde este equipo.'
        : !transfer.installed ? 'Instala GarlicTransfer para recibir o enviar archivos desde la consola.'
        : !transfer.compatible ? 'Se encontró una aplicación que no se pudo verificar. Consulta las descargas oficiales.'
        : transfer.localNetworkUsage ? 'Versión {version}. El paquete declara el uso de la red local.'
        : 'Versión {version}. El paquete no declara el uso de la red local. Si la consola no aparece, revisa el permiso en Ajustes del Sistema.', { version: transfer.version });
    for (const button of document.querySelectorAll('[data-action="launch"]')) {
        const label = transfer.compatible ? 'Abrir GarlicTransfer'
            : isMac && !transfer.installed && button.closest('#home') ? 'Configurar GarlicTransfer'
            : 'Ver GarlicTransfer';
        button.replaceChildren(icon('external'), document.createTextNode(t(label)));
    }
    const receiveCopy = document.querySelector('[data-page="transfer"][data-mode="receive"] small');
    receiveCopy.textContent = t(isMac ? 'Descarga tus guardados al Mac con GarlicTransfer.' : 'Descarga tus guardados con GarlicTransfer.');
}

function drawTransferProgress() {
    const progress = node('install-progress');
    progress.hidden = !Object.hasOwn(progressLabels, transferStage);
    progress.textContent = progress.hidden ? '' : t(progressLabels[transferStage]);
}

function drawEditor() {
    node('file-panel').hidden = !saveFile;
    const story = saveFile?.kind === 'jsav';
    node('story-panel').hidden = !story;
    if (!saveFile) return;
    node('file-name').textContent = saveFile.name;
    node('file-summary').textContent = `${t(fileKinds[saveFile.kind])} · ${prettyBytes(saveFile.bytes)}`;
    node('file-sha').textContent = saveFile.sha256;
    const preview = node('file-preview');
    preview.hidden = !saveFile.preview;
    preview.textContent = saveFile.preview ?? '';
    if (!story) return;
    const status = preparingEngine ? 'Descargando y verificando el motor Save Garage…'
        : !engine ? 'Comprobando el editor…'
        : !engine.python ? 'Instala Python 3.10 o posterior para abrir guardados de GTA VI.'
        : !engine.installed ? 'Prepara el editor para descargar y verificar el motor Save Garage.'
        : 'Editor preparado. Abre el guardado para ver sus datos y editar una copia.';
    node('engine-status').textContent = t(status);
    node('install-engine').hidden = !engine?.python || engine.installed;
    node('get-python').hidden = !engine || Boolean(engine.python);
    node('recheck-engine').hidden = preparingEngine || Boolean(engine?.python);
    node('inspect-story').hidden = !engine?.installed || !engine.python || Boolean(storyReport);
    node('story-form').hidden = !storyReport;
    drawStory();
}

function drawStory() {
    const target = node('story-report');
    target.replaceChildren();
    if (!storyReport) return;
    const { cheats, players, capacities, levels, world } = storyReport;
    const decimal = new Intl.NumberFormat(language, { maximumFractionDigits: 4 });
    const facts = textElement('div', 'story-facts', '');
    facts.append(textElement('p', '', t('{unlocked} de {known} trucos desbloqueados', cheats)));
    for (const [key, label] of [['jason', 'Perfil de Jason'], ['lucia', 'Perfil de Lucía']]) {
        if (Number.isFinite(players[key]?.profile)) {
            facts.append(textElement('p', '', `${t(label)} · ${decimal.format(players[key].profile)}`));
        }
    }
    const cheatList = textElement('ul', 'cheat-rows', '');
    for (const cheat of cheats.entries ?? []) {
        const state = t(cheat.unlocked ? 'Desbloqueado' : 'Bloqueado');
        const row = textElement('li', '', '');
        row.append(textElement('span', '', cheat.name), textElement('small', '', state));
        cheatList.append(row);
    }
    const cheatDetails = textElement('details', '', '');
    cheatDetails.append(textElement('summary', '', t('Lista de trucos')), cheatList);
    const statDetails = textElement('details', '', '');
    statDetails.append(textElement('summary', '', t('Atributos y datos de la partida')),
        textElement('pre', '', JSON.stringify({ players, capacities, levels, world }, null, 2)));
    target.append(facts, cheatDetails, statDetails);
}

async function refreshEditor() {
    engine = await bridge.engineStatus();
    drawEditor();
}

function drawSaveSearch() {
    const status = node('discover-status');
    const target = node('discover-results');
    status.hidden = !searchingSaves && !saveSearch;
    status.textContent = t(searchingSaves ? 'Buscando en GitHub…'
        : saveSearch?.incomplete ? 'GitHub devolvió resultados parciales.'
        : saveSearch?.items.length === 1 ? '1 proyecto encontrado'
        : saveSearch?.items.length ? '{count} proyectos encontrados' : 'No se encontraron proyectos.',
    { count: saveSearch?.items.length });
    target.replaceChildren();
    if (searchingSaves || !saveSearch) return;
    for (const item of saveSearch.items) {
        const row = textElement('article', 'search-result', '');
        const copy = textElement('div', 'result-copy', '');
        copy.append(textElement('h3', '', item.repo));
        if (item.description) copy.append(textElement('p', '', item.description));
        copy.append(textElement('small', '', t('{count} estrellas en GitHub', { count: item.stars })));
        const links = textElement('div', 'actions', '');
        links.append(
            actionButton(t('Repositorio'), 'external', 'secondary compact', 'open-repository', item.repo),
            actionButton(t('Versiones'), 'download', 'secondary compact', 'open-releases', item.repo),
        );
        row.append(copy, links);
        target.append(row);
    }
}

async function verify(id) {
    if (pending.has(id)) return;
    pending.add(id);
    renderBackups();
    try {
        const result = await bridge.verify(id);
        statuses.set(id, result.ok ? 'ok' : 'bad');
        notice(result.ok ? t(result.checked === 1 ? '{count} archivo verificado.' : '{count} archivos verificados.', { count: result.checked })
            : t('{missing} ausentes, {changed} modificados y {unexpected} adicionales.', {
                missing: result.missing.length, changed: result.changed.length, unexpected: result.unexpected.length,
            }), !result.ok);
    } finally {
        pending.delete(id);
        renderBackups();
    }
}

const actions = {
    create: () => { form.reset(); dialog.showModal(); },
    'close-dialog': () => dialog.close(),
    launch: async button => {
        if (desktopInfo?.platform === 'darwin' && !desktopInfo.transfer.installed && button.closest('#home')) {
            showPage('transfer');
            return;
        }
        if (!desktopInfo?.transfer.compatible) return bridge.link('garlic');
        const result = await bridge.launch();
        if (result.opened) notice(t('GarlicTransfer se ha abierto.'));
        else notice(t('No se pudo abrir GarlicTransfer.'), true);
    },
    'install-transfer': async () => {
        try {
            await bridge.installTransfer();
            notice(t('GarlicTransfer está instalado. Ábrelo para autorizar la red local cuando macOS lo solicite.'));
        } finally {
            transferStage = undefined;
            drawTransferProgress();
            await refreshConnection();
        }
    },
    'select-save': async () => {
        const picked = await bridge.selectSave(language);
        if (!picked) return;
        saveFile = picked;
        storyReport = undefined;
        node('story-form').reset();
        drawEditor();
        if (picked.kind === 'jsav') await refreshEditor();
    },
    'refresh-engine': refreshEditor,
    'get-python': () => bridge.link('python'),
    'install-engine': async () => {
        preparingEngine = true;
        drawEditor();
        try { await bridge.installEngine(); }
        finally { preparingEngine = false; await refreshEditor(); }
    },
    'inspect-story': async () => {
        const currentFile = saveFile;
        const report = await bridge.inspectStory(language);
        if (saveFile !== currentFile) return;
        storyReport = report;
        drawEditor();
    },
    'search-web': () => {
        const title = node('game-title');
        if (title.reportValidity()) return bridge.openSaveSource('web', title.value.trim());
    },
    'open-repository': button => bridge.openSaveSource('repo', button.dataset.id),
    'open-releases': button => bridge.openSaveSource('releases', button.dataset.id),
    verify: button => verify(button.dataset.id),
    export: async button => {
        const result = await bridge.export(button.dataset.id, language);
        if (result) notice(t('Copia exportada a la carpeta elegida.'));
    },
    refresh: refreshConnection,
    official: () => bridge.link(language === 'en' ? 'sony-en' : 'sony'),
    'mcp-docs': () => bridge.link(language === 'en' ? 'mcp-en' : 'mcp'),
    'copy-config': async () => { await bridge.copyMcp(language); notice(t('Configuración copiada.')); },
};

function reportError(error) {
    const message = error?.message?.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') ?? 'Vuelve a intentarlo.';
    notice(t(/^\w+$/.test(message) ? featureErrors[message] ?? 'Vuelve a intentarlo.' : message), true);
}

async function drawLanguage() {
    document.documentElement.lang = language;
    languageSelect.value = language;
    drawStaticText(language);
    node('page-name').textContent = t(pageNames[page]);
    node('notice').hidden = true;
    drawConnection();
    renderBackups();
    drawEditor();
    drawSaveSearch();
    if (bridge) {
        const selected = language;
        const config = await bridge.mcp(selected);
        if (language === selected) node('config').textContent = config;
    }
}

languageSelect.addEventListener('change', () => {
    language = displayLanguage(languageSelect.value);
    localStorage.setItem('htransfer-language', language);
    drawLanguage().catch(reportError);
});

node('search').addEventListener('input', renderBackups);
document.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.page) { showPage(button.dataset.page, button.dataset.mode); renderBackups(); }
    else if (button.dataset.mode) setMode(button.dataset.mode);
    if (!Object.hasOwn(actions, button.dataset.action)) return;
    button.disabled = true;
    try { await actions[button.dataset.action](button); }
    catch (error) { reportError(error); }
    finally { button.disabled = false; }
});

form.addEventListener('submit', async event => {
    event.preventDefault();
    const name = form.elements.name.value.trim();
    const note = form.elements.note.value.trim();
    if (!name) { form.elements.name.focus(); return; }
    dialog.close();
    try {
        const backup = await bridge.create(name, note, language);
        if (backup) { await refreshBackups(); notice(t('Copia guardada en la biblioteca.')); }
    } catch (error) { reportError(error); }
});

node('discover-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (searchingSaves) return;
    searchingSaves = true;
    saveSearch = undefined;
    const button = event.currentTarget.querySelector('[type="submit"]');
    button.disabled = true;
    drawSaveSearch();
    try { saveSearch = await bridge.searchSaves(node('game-title').value.trim()); }
    catch (error) { reportError(error); }
    finally {
        searchingSaves = false;
        button.disabled = false;
        drawSaveSearch();
    }
});

node('story-form').addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const changes = {};
    for (const key of ['unlockCheats', 'maxAttributes', 'fullArmour']) {
        if (data.has(key)) changes[key] = true;
    }
    for (const key of ['health', 'jasonProfile', 'luciaProfile']) {
        const value = data.get(key);
        if (value !== '') changes[key] = Number(value);
    }
    if (!Object.keys(changes).length) { reportError(new Error('NO_CHANGES')); return; }
    const options = node('story-options');
    options.disabled = true;
    try {
        const result = await bridge.editStory(changes, language);
        if (result) notice(t(result.changed ? 'Copia editada guardada en {name}.' : '{name} ya tenía los valores solicitados. Se guardó una copia.', result));
    } catch (error) { reportError(error); }
    finally { options.disabled = false; }
});

drawLanguage().catch(reportError);
if (bridge) {
    bridge.onTransferProgress(stage => { transferStage = stage; drawTransferProgress(); });
    for (const operation of [refreshBackups(), refreshConnection()]) {
        operation.catch(reportError);
    }
} else notice(t('Abre HTransferPS5 como aplicación de escritorio.'), true);

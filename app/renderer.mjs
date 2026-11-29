import { displayLanguage, localizeMarkup, translate } from './localization.mjs';

const bridge = window.htransfer;
const pageNames = { home: 'Inicio', library: 'Biblioteca', transfer: 'Transferencia', mcp: 'Conectar IA' };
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
    node('connection-label').textContent = t(!isMac ? 'Transferencia manual' : transfer.compatible ? 'GarlicTransfer disponible' : 'Revisar GarlicTransfer');
    node('transfer-status').textContent = t(!isMac ? 'Abre GarlicTransfer por separado para recibir o enviar guardados desde este equipo.'
        : !transfer.installed ? 'Instala GarlicTransfer para recibir o enviar archivos desde la consola.'
        : !transfer.compatible ? 'Se encontró una aplicación que no se pudo verificar. Consulta las descargas oficiales.'
        : transfer.localNetworkUsage ? 'Versión {version}. El paquete declara el uso de la red local.'
        : 'Versión {version}. El paquete no declara el uso de la red local. Si la consola no aparece, revisa el permiso en Ajustes del Sistema.', { version: transfer.version });
    for (const button of document.querySelectorAll('[data-action="launch"]')) {
        button.replaceChildren(icon('external'), document.createTextNode(t(transfer.compatible ? 'Abrir GarlicTransfer' : 'Ver GarlicTransfer')));
    }
    const receiveCopy = document.querySelector('[data-page="transfer"][data-mode="receive"] small');
    receiveCopy.textContent = t(isMac ? 'Descarga tus guardados al Mac con GarlicTransfer.' : 'Descarga tus guardados con GarlicTransfer.');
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
    launch: async () => {
        if (!desktopInfo?.transfer.compatible) return bridge.link('garlic');
        const result = await bridge.launch();
        if (result.opened) notice(t('GarlicTransfer se ha abierto.'));
        else notice(t('No se pudo abrir GarlicTransfer.'), true);
    },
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
    notice(t(message), true);
}

async function drawLanguage() {
    document.documentElement.lang = language;
    languageSelect.value = language;
    drawStaticText(language);
    node('page-name').textContent = t(pageNames[page]);
    node('notice').hidden = true;
    drawConnection();
    renderBackups();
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

drawLanguage().catch(reportError);
if (bridge) {
    for (const operation of [refreshBackups(), refreshConnection()]) {
        operation.catch(reportError);
    }
} else notice(t('Abre HTransferPS5 como aplicación de escritorio.'), true);

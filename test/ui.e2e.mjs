import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { _electron } from 'playwright';

const root = await mkdtemp(join(tmpdir(), 'htransfer-ui-'));
const source = join(root, 'synthetic');
const destination = join(root, 'export');
const library = join(root, 'library');
await mkdir(source);
await mkdir(destination);
await writeFile(join(source, 'sdimg_DEMO'), 'Synthetic test fixture, not a game save.');

let desktop;
try {
    desktop = await _electron.launch({ args: ['.'], env: { ...process.env, HTRANSFER_LIBRARY_ROOT: library } });
    const page = await desktop.firstWindow();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    const language = page.locator('#language');
    await language.selectOption('es');
    await page.getByRole('heading', { name: 'Tus partidas, a salvo.' }).waitFor();
    await page.getByText('Aún no hay copias', { exact: true }).filter({ visible: true }).waitFor();
    await desktop.evaluate(({ dialog }, folder) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
    }, source);
    await page.locator('.hero').getByRole('button', { name: 'Crear copia' }).click();
    await page.getByRole('dialog').getByLabel('Nombre', { exact: true }).fill('PS5 Demo');
    await page.getByRole('dialog').getByLabel('Nota opcional', { exact: true }).fill('Datos sintéticos de prueba');
    await page.getByRole('button', { name: 'Elegir carpeta y guardar' }).click();
    await page.getByRole('heading', { name: 'PS5 Demo' }).filter({ visible: true }).waitFor();
    await page.getByRole('button', { name: 'Verificar' }).filter({ visible: true }).click();
    await page.getByText('Integridad verificada', { exact: true }).filter({ visible: true }).waitFor();
    await desktop.evaluate(({ dialog }, folder) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
    }, destination);
    await page.getByRole('button', { name: 'Exportar PS5 Demo' }).filter({ visible: true }).click();
    await page.getByText('Copia exportada a la carpeta elegida.', { exact: true }).waitFor();
    assert.equal((await readdir(destination)).length, 1);
    if (process.env.HTRANSFER_QA) {
        await page.evaluate(() => { document.querySelector('#notice').hidden = true; });
        await page.screenshot({ path: join(process.env.HTRANSFER_QA, 'desktop.png') });
    }
    await page.getByRole('button', { name: 'Biblioteca', exact: true }).click();
    const search = page.getByRole('searchbox');
    await search.fill('no está');
    await page.getByText('No hay resultados', { exact: true }).waitFor();
    await search.fill('demo');
    await page.getByRole('heading', { name: 'PS5 Demo' }).filter({ visible: true }).waitFor();
    await page.getByRole('button', { name: 'Transferencia', exact: true }).click();
    await page.getByRole('button', { name: 'Enviar a PS5' }).click();
    await page.getByText('Confirma desde la PS5.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Conectar IA', exact: true }).click();
    await page.getByRole('button', { name: 'Copiar configuración' }).click();
    await page.getByText('Configuración copiada.', { exact: true }).waitFor();
    const config = await desktop.evaluate(async ({ clipboard }) => JSON.parse(await clipboard.readText()));
    assert.equal(config.mcpServers.htransferps5.command, 'node');
    assert.match(config.mcpServers.htransferps5.args[0], /mcp[/\\]server\.mjs$/);
    assert.equal(config.mcpServers.htransferps5.env.HTRANSFER_LANGUAGE, 'es');
    await language.selectOption('en');
    await page.getByRole('heading', { name: 'Connect AI' }).waitFor();
    await page.getByRole('button', { name: 'Copy configuration' }).click();
    await page.getByText('Configuration copied.', { exact: true }).waitFor();
    const englishConfig = await desktop.evaluate(async ({ clipboard }) => JSON.parse(await clipboard.readText()));
    assert.equal(englishConfig.mcpServers.htransferps5.env.HTRANSFER_LANGUAGE, 'en');
    await page.getByRole('button', { name: 'Transfer', exact: true }).click();
    await page.getByText('Confirm on your PS5.', { exact: true }).waitFor();
    await page.reload();
    await page.getByRole('heading', { name: 'Back up your PS5 saves.' }).waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    if (process.env.HTRANSFER_QA) {
        await page.getByRole('heading', { name: 'PS5 Demo' }).filter({ visible: true }).waitFor();
        await page.screenshot({ path: join(process.env.HTRANSFER_QA, 'desktop.en.png') });
    }
    await page.getByRole('button', { name: 'Library', exact: true }).click();
    await page.getByRole('button', { name: 'Export PS5 Demo', exact: true }).waitFor();
    await language.selectOption('es');
    await page.setViewportSize({ width: 420, height: 860 });
    await page.getByRole('button', { name: 'Inicio', exact: true }).click();
    await page.getByRole('heading', { name: 'Tus partidas, a salvo.' }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (process.env.HTRANSFER_QA) {
        await page.evaluate(() => { document.querySelector('#notice').hidden = true; });
        await page.screenshot({ path: join(process.env.HTRANSFER_QA, 'narrow.png') });
    }
    assert.deepEqual(errors, []);
    console.log('Electron smoke passed: create, verify, export, search, restore guide, MCP clipboard, language switching and persistence, narrow layout.');
} finally {
    await desktop?.close();
    await setTimeout(100);
    await rm(root, { recursive: true, force: true });
}

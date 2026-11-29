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
    await page.getByRole('heading', { name: 'Tus partidas, a salvo.' }).waitFor();
    await page.getByText('Aún no hay copias', { exact: true }).filter({ visible: true }).waitFor();
    await desktop.evaluate(({ dialog }, folder) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
    }, source);
    await page.locator('.hero').getByRole('button', { name: 'Crear copia' }).click();
    await page.getByRole('dialog').getByLabel('Nombre', { exact: true }).fill('Ejemplo de respaldo');
    await page.getByRole('dialog').getByLabel('Nota opcional', { exact: true }).fill('Datos sintéticos de prueba');
    await page.getByRole('button', { name: 'Elegir carpeta y guardar' }).click();
    await page.getByRole('heading', { name: 'Ejemplo de respaldo' }).filter({ visible: true }).waitFor();
    await page.getByRole('button', { name: 'Verificar' }).filter({ visible: true }).click();
    await page.getByText('Integridad verificada', { exact: true }).filter({ visible: true }).waitFor();
    await desktop.evaluate(({ dialog }, folder) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
    }, destination);
    await page.getByRole('button', { name: 'Exportar Ejemplo de respaldo' }).filter({ visible: true }).click();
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
    await search.fill('ejemplo');
    await page.getByRole('heading', { name: 'Ejemplo de respaldo' }).filter({ visible: true }).waitFor();
    await page.getByRole('button', { name: 'Transferencia', exact: true }).click();
    await page.getByRole('button', { name: 'Enviar a PS5' }).click();
    await page.getByText('Confirma desde la PS5.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Conectar IA', exact: true }).click();
    await page.getByRole('button', { name: 'Copiar configuración' }).click();
    await page.getByText('Configuración copiada.', { exact: true }).waitFor();
    const config = await desktop.evaluate(async ({ clipboard }) => JSON.parse(await clipboard.readText()));
    assert.equal(config.mcpServers.htransferps5.command, 'node');
    assert.match(config.mcpServers.htransferps5.args[0], /mcp[/\\]server\.mjs$/);
    await page.setViewportSize({ width: 420, height: 860 });
    await page.getByRole('button', { name: 'Inicio', exact: true }).click();
    await page.getByRole('heading', { name: 'Tus partidas, a salvo.' }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (process.env.HTRANSFER_QA) {
        await page.evaluate(() => { document.querySelector('#notice').hidden = true; });
        await page.screenshot({ path: join(process.env.HTRANSFER_QA, 'narrow.png') });
    }
    assert.deepEqual(errors, []);
    console.log('Electron smoke passed: create, verify, export, search, restore guide, MCP clipboard, narrow layout.');
} finally {
    await desktop?.close();
    await setTimeout(100);
    await rm(root, { recursive: true, force: true });
}

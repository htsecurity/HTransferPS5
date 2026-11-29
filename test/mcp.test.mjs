import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { BackupLibrary } from '../lib/library.mjs';

test('the stdio MCP exposes only read-only summaries and verification counts', async (t) => {
  const base = await realpath(await mkdtemp(path.join(os.tmpdir(), 'htransfer-mcp-')));
  const root = path.join(base, 'library');
  const source = path.join(base, 'private-profile');
  const save = 'sdimg_private-file.bin';
  const note = 'Synthetic private note';
  await mkdir(source);
  await writeFile(path.join(source, save), 'synthetic save');
  const backup = await new BackupLibrary(root).create({ source, name: 'Mi copia', note });

  const client = new Client({ name: 'htransfer-test', version: '1.0.0' });
  t.after(async () => {
    await client.close();
    await rm(base, { recursive: true, force: true });
  });

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../mcp/server.mjs', import.meta.url))],
    env: { HTRANSFER_LIBRARY_ROOT: root },
  });
  await client.connect(transport);

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(({ name }) => name).sort(), ['get_backup', 'list_backups', 'verify_backup']);
  assert.equal(tools.every(({ annotations }) => annotations?.readOnlyHint && annotations.openWorldHint === false), true);

  const publicSummary = {
    id: backup.id,
    name: backup.name,
    createdAt: backup.createdAt,
    fileCount: backup.fileCount,
    bytes: backup.bytes,
  };
  const listed = await client.callTool({ name: 'list_backups', arguments: {} });
  assert.deepEqual(listed.structuredContent, { backups: [publicSummary] });
  const details = await client.callTool({ name: 'get_backup', arguments: { id: backup.id } });
  assert.deepEqual(details.structuredContent, publicSummary);

  await writeFile(path.join(root, backup.id, 'data', save), 'changed');
  const verification = await client.callTool({ name: 'verify_backup', arguments: { id: backup.id } });
  assert.deepEqual(verification.structuredContent, { ok: false, missing: 0, changed: 1, unexpected: 0, checked: 1 });

  for (const response of [listed, details, verification]) {
    for (const privateValue of [base, save, note]) {
      assert.equal(JSON.stringify(response).includes(privateValue), false);
    }
  }

  const invalid = await client.callTool({ name: 'get_backup', arguments: { id: '../private' } });
  assert.equal(invalid.isError, true);
  const withPath = await client.callTool({ name: 'verify_backup', arguments: { id: backup.id, path: source } });
  assert.equal(withPath.isError, true);
});

test('the MCP can present tool descriptions and lookup errors in Spanish', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'htransfer-mcp-es-'));
  const client = new Client({ name: 'htransfer-test-es', version: '1.0.0' });
  t.after(async () => {
    await client.close();
    await rm(root, { recursive: true, force: true });
  });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../mcp/server.mjs', import.meta.url))],
    env: { HTRANSFER_LIBRARY_ROOT: root, HTRANSFER_LANGUAGE: 'es' },
  }));
  const { tools } = await client.listTools();
  assert.equal(tools.find(tool => tool.name === 'list_backups').title, 'Listar copias locales');
  const missing = await client.callTool({ name: 'get_backup', arguments: { id: '9b708f8a-2e2e-4656-b0a1-1482e076610c' } });
  assert.equal(missing.isError, true);
  assert.equal(missing.content[0].text, 'No se encontró la copia.');
});

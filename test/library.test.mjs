import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { link, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { BackupLibrary, defaultLibraryRoot } from '../lib/library.mjs';

async function fixture(t) {
  const base = await realpath(await mkdtemp(path.join(os.tmpdir(), 'htransfer-library-')));
  t.after(() => rm(base, { recursive: true, force: true }));
  const root = path.join(base, 'library');
  const source = path.join(base, 'source');
  const destination = path.join(base, 'exports');
  await Promise.all([mkdir(source), mkdir(destination)]);
  return { base, root, source, destination, library: new BackupLibrary(root) };
}

async function put(root, relative, data) {
  const file = path.join(root, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
}

test('the same portable library location is used by local integrations', () => {
  const environment = { ...process.env };
  const platform = process.platform;

  try {
    delete process.env.HTRANSFER_LIBRARY_ROOT;
    delete process.env.XDG_DATA_HOME;
    delete process.env.APPDATA;
    Object.defineProperty(process, 'platform', { value: 'linux' });
    assert.equal(defaultLibraryRoot(), path.join(os.homedir(), '.local', 'share', 'HTransferPS5', 'library'));
    process.env.XDG_DATA_HOME = path.resolve('custom-xdg');
    assert.equal(defaultLibraryRoot(), path.join(process.env.XDG_DATA_HOME, 'HTransferPS5', 'library'));
    process.env.XDG_DATA_HOME = 'relative-xdg';
    assert.equal(defaultLibraryRoot(), path.join(os.homedir(), '.local', 'share', 'HTransferPS5', 'library'));

    Object.defineProperty(process, 'platform', { value: 'win32' });
    assert.equal(defaultLibraryRoot(), path.join(os.homedir(), 'AppData', 'Roaming', 'HTransferPS5', 'library'));
    process.env.APPDATA = path.resolve('custom-appdata');
    assert.equal(defaultLibraryRoot(), path.join(process.env.APPDATA, 'HTransferPS5', 'library'));

    Object.defineProperty(process, 'platform', { value: 'darwin' });
    assert.equal(defaultLibraryRoot(),
      path.join(os.homedir(), 'Library', 'Application Support', 'HTransferPS5', 'library'));
    process.env.HTRANSFER_LIBRARY_ROOT = 'override-library';
    assert.equal(defaultLibraryRoot(), 'override-library');
  } finally {
    Object.defineProperty(process, 'platform', { value: platform });
    for (const name of ['HTRANSFER_LIBRARY_ROOT', 'XDG_DATA_HOME', 'APPDATA']) {
      if (environment[name] === undefined) delete process.env[name];
      else process.env[name] = environment[name];
    }
  }
});

test('an organized library backup preserves save and transfer metadata paths', async (t) => {
  const { source, library, root } = await fixture(t);
  const savePath = 'profile/Saves/user/PPSA12345/nested/sdimg_save.bin';
  const files = {
    [savePath]: 'encrypted save',
    'profile/Transfer-Metadata/metadata.db': 'metadata',
    'profile/Transfer-Metadata/manifest.json': '{}',
    'profile/Transfer-Metadata/31/manifest.json': '{}',
  };

  await Promise.all(Object.entries(files).map(([file, data]) => put(source, file, data)));
  await put(source, 'profile/config.ini', 'private configuration');
  await put(source, 'profile/Transfer-Metadata/dt-source.log', 'private log');
  await put(source, 'profile/Transfer-Metadata/generated-upload-manifest.json', '{}');
  await put(source, 'profile/Other Needed Data/Backups/31/sdimg_previous.bin', 'staged data');
  await put(source, 'unrelated/manifest.json', '{}');

  assert.deepEqual(await library.list(), []);
  const backup = await library.create({ source, name: '  Carrera  ', note: 'Partida inicial' });
  assert.deepEqual(await library.list(), [backup]);
  assert.equal(backup.name, 'Carrera');
  assert.equal(backup.note, 'Partida inicial');
  assert.equal(backup.fileCount, 4);
  assert.equal(backup.bytes, 26);
  assert.equal(Number.isFinite(Date.parse(backup.createdAt)), true);
  const entry = await library.details(backup.id);
  assert.deepEqual(entry.files.map(({ path }) => path).sort(), Object.keys(files).sort());
  assert.deepEqual(entry.files.find(({ path }) => path === savePath), {
    path: savePath,
    bytes: 14,
    sha256: createHash('sha256').update('encrypted save').digest('hex'),
  });
  assert.equal(await readFile(path.join(source, savePath), 'utf8'), 'encrypted save');
  if (process.platform !== 'win32') {
    assert.equal((await lstat(path.join(root, backup.id))).mode & 0o077, 0);
  }
});

test('legacy entry folders and isolated game folders retain their relative layout', async (t) => {
  const { source, library } = await fixture(t);
  await put(source, 'legacy/metadata.db', 'metadata');
  await put(source, 'legacy/manifest.json', '{}');
  await put(source, 'legacy/123/manifest.json', '{}');
  await put(source, 'legacy/123/data/sdimg_save', 'save');
  const full = await library.create({ source, name: 'Legacy' });
  assert.deepEqual((await library.details(full.id)).files.map(({ path }) => path).sort(), [
    'legacy/123/data/sdimg_save', 'legacy/123/manifest.json', 'legacy/manifest.json', 'legacy/metadata.db',
  ]);

  const game = await library.create({ source: path.join(source, 'legacy', '123'), name: 'Individual' });
  assert.deepEqual((await library.details(game.id)).files.map(({ path }) => path).sort(), [
    'data/sdimg_save', 'manifest.json',
  ]);
});

test('an empty source and overlapping roots cannot publish a backup', async (t) => {
  const { source, library } = await fixture(t);
  await put(source, 'manifest.json', '{}');
  await assert.rejects(library.create({ source, name: 'Empty' }), { code: 'NO_SAVES' });
  assert.deepEqual(await library.list(), []);

  await put(source, 'sdimg_save', 'save');
  const nestedLibrary = new BackupLibrary(path.join(source, 'uncreated', 'library'));
  await assert.rejects(nestedLibrary.create({ source, name: 'Nested' }), { code: 'OVERLAP' });
  assert.deepEqual((await readdir(source)).sort(), ['manifest.json', 'sdimg_save']);
});

async function tryFileSymlink(target, file) {
  try {
    await symlink(target, file, 'file');
    return true;
  } catch (error) {
    if (process.platform !== 'win32' || error.code !== 'EPERM') throw error;
    return false;
  }
}

test('the source scan excludes symlinks, hard links, and hidden staging files', async (t) => {
  const { base, source, library } = await fixture(t);
  await put(base, 'private/sdimg_secret', 'synthetic private file');
  await put(source, 'game/sdimg_real', 'save');
  await put(source, '.private/sdimg_cached', 'hidden file');
  const directoryLink = process.platform === 'win32' ? 'junction' : 'dir';
  await symlink(path.join(base, 'private'), path.join(source, 'linked-folder'), directoryLink);
  await tryFileSymlink(path.join(base, 'private', 'sdimg_secret'), path.join(source, 'sdimg_link'));
  await link(path.join(base, 'private', 'sdimg_secret'), path.join(source, 'sdimg_hardlink'));
  await symlink(source, path.join(base, 'linked-source'), directoryLink);

  const backup = await library.create({ source, name: 'Safe' });
  assert.deepEqual((await library.details(backup.id)).files.map(({ path }) => path), ['game/sdimg_real']);
  await assert.rejects(library.create({ source: path.join(base, 'linked-source'), name: 'Unsafe' }),
    { code: 'INVALID_DIRECTORY' });
});

test('verification detects missing files, matching-size changes, symlinks and additions', async (t) => {
  const { source, library, root } = await fixture(t);
  await put(source, 'sdimg_missing', 'save');
  await put(source, 'sdimg_changed', 'save');
  await put(source, 'sdimg_link', 'save');
  const backup = await library.create({ source, name: 'Verify' });
  assert.deepEqual(await library.verify(backup.id), {
    ok: true, missing: [], changed: [], unexpected: [], checked: 3,
  });

  const data = path.join(root, backup.id, 'data');
  await rm(path.join(data, 'sdimg_missing'));
  await put(data, 'sdimg_changed', 'fake');
  await rm(path.join(data, 'sdimg_link'));
  if (!(await tryFileSymlink(path.join(source, 'sdimg_link'), path.join(data, 'sdimg_link')))) {
    await mkdir(path.join(data, 'sdimg_link'));
  }
  await put(data, 'added', 'extra');

  assert.deepEqual(await library.verify(backup.id), {
    ok: false,
    missing: ['sdimg_missing'],
    changed: ['sdimg_changed', 'sdimg_link'],
    unexpected: ['added'],
    checked: 3,
  });
});

test('exports create independent copies, reserve distinct folders and clean up failed exports', async (t) => {
  const { source, root, destination, library } = await fixture(t);
  await put(source, 'nested/sdimg_save', 'save');
  const backup = await library.create({ source, name: '../ Un juego' });
  const [{ path: first }, { path: second }] = await Promise.all([
    library.exportBackup(backup.id, destination),
    library.exportBackup(backup.id, destination),
  ]);

  assert.equal(path.dirname(first), destination);
  assert.equal(path.dirname(second), destination);
  assert.notEqual(first, second);
  assert.deepEqual(await readdir(first), ['nested']);
  assert.equal(await readFile(path.join(first, 'nested', 'sdimg_save'), 'utf8'), 'save');
  await put(first, 'nested/sdimg_save', 'independent');
  assert.equal(await readFile(path.join(second, 'nested', 'sdimg_save'), 'utf8'), 'save');
  assert.equal((await library.verify(backup.id)).ok, true);

  await put(path.join(root, backup.id, 'data'), 'nested/sdimg_save', 'damaged');
  await assert.rejects(library.exportBackup(backup.id, destination), { code: 'INTEGRITY' });
  assert.equal((await readdir(destination)).length, 2);
});

test('a damaged manifest cannot redirect local operations outside the backup', async (t) => {
  const { source, root, destination, library } = await fixture(t);
  await put(source, 'sdimg_save', 'save');
  const backup = await library.create({ source, name: 'Broken' });
  const manifestPath = path.join(root, backup.id, 'backup.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.files[0].path = '../../../source/sdimg_save';
  await writeFile(manifestPath, JSON.stringify(manifest));

  await assert.rejects(library.details(backup.id), { code: 'INVALID_BACKUP' });
  await assert.rejects(library.verify(backup.id), { code: 'INVALID_BACKUP' });
  await assert.rejects(library.exportBackup(backup.id, destination), { code: 'INVALID_BACKUP' });
  await assert.rejects(library.details('../source'), { code: 'INVALID_ID' });
  assert.deepEqual(await readdir(destination), []);

  const valid = await library.create({ source, name: 'Intact' });
  assert.deepEqual(await library.list(), [valid]);
});

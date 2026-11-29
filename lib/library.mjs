import { createHash, randomUUID } from 'node:crypto';
import { constants, createWriteStream } from 'node:fs';
import { lstat, mkdir, mkdtemp, open, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const savePattern = /^sdimg_.+/;
const transferFiles = new Set(['metadata.db', 'manifest.json']);
const skippedDirectories = new Set(['other needed data', 'transfer-metadata', 'node_modules']);

export function defaultLibraryRoot() {
  const { HTRANSFER_LIBRARY_ROOT, XDG_DATA_HOME, APPDATA } = process.env;
  if (HTRANSFER_LIBRARY_ROOT) return HTRANSFER_LIBRARY_ROOT;

  const home = os.homedir();
  let dataHome;
  switch (process.platform) {
    case 'darwin':
      dataHome = path.join(home, 'Library', 'Application Support');
      break;
    case 'win32':
      dataHome = APPDATA || path.join(home, 'AppData', 'Roaming');
      break;
    default:
      dataHome = XDG_DATA_HOME && path.isAbsolute(XDG_DATA_HOME)
        ? XDG_DATA_HOME
        : path.join(home, '.local', 'share');
  }

  return path.join(dataHome, 'HTransferPS5', 'library');
}

function backupError(code, message) {
  return Object.assign(new Error(message), { code });
}

function resolvedPath(value) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) {
    throw backupError('INVALID_DIRECTORY', 'Selecciona una carpeta válida.');
  }

  return path.resolve(value);
}

function safeRelativePath(value) {
  return typeof value === 'string' &&
    !/[\\:\u0000-\u001f\u007f]/.test(value) &&
    value.split('/').every((part) => part && part !== '.' && part !== '..');
}

function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!path.isAbsolute(relative) &&
    relative !== '..' && !relative.startsWith('..' + path.sep));
}

function pathsOverlap(first, second) {
  return isWithin(first, second) || isWithin(second, first);
}

async function resolvedDirectory(directory) {
  if (!(await lstat(directory)).isDirectory()) {
    throw backupError('INVALID_DIRECTORY', 'Selecciona una carpeta normal, sin enlaces simbólicos.');
  }
  return realpath(directory);
}

async function ensureCanonicalDirectory(directory) {
  if (await resolvedDirectory(directory) !== directory) {
    throw backupError('INVALID_DIRECTORY', 'La ruta de la carpeta ha cambiado o contiene un enlace simbólico.');
  }
}

async function resolveThroughExistingParents(directory) {
  try {
    return await realpath(directory);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return path.join(await resolveThroughExistingParents(path.dirname(directory)), path.basename(directory));
  }
}

async function* walk(root, allowDirectory, relative = '') {
  const directory = path.join(root, relative);
  await ensureCanonicalDirectory(directory);
  const entries = await readdir(directory, { withFileTypes: true });

  for (const entry of entries) {
    const child = path.posix.join(relative, entry.name);
    yield { relative: child, entry };
    if (entry.isDirectory() && safeRelativePath(child) && allowDirectory(child)) {
      yield* walk(root, allowDirectory, child);
    }
  }
}

async function isRegularFile(file) {
  const stats = await lstat(file);
  return stats.isFile() && stats.nlink === 1;
}

async function importFiles(source) {
  const saves = new Set();
  const possibleMetadata = new Map();
  const saveAncestors = new Set();
  const organizedProfiles = new Set();
  const allowDirectory = (relative) => {
    const name = path.posix.basename(relative);
    return !name.startsWith('.') && !skippedDirectories.has(name.toLowerCase());
  };

  for await (const { relative, entry } of walk(source, allowDirectory)) {
    if (!entry.isFile() || !safeRelativePath(relative)) continue;
    if (transferFiles.has(entry.name)) {
      possibleMetadata.set(relative, path.posix.dirname(relative));
    }
    if (!savePattern.test(entry.name) || !(await isRegularFile(path.join(source, relative)))) continue;

    saves.add(relative);
    const directories = relative.split('/').slice(0, -1);
    for (let count = 0; count <= directories.length; count += 1) {
      saveAncestors.add(directories.slice(0, count).join('/') || '.');
    }
    const organizedIndex = directories.indexOf('Saves');
    if (organizedIndex !== -1) {
      organizedProfiles.add(directories.slice(0, organizedIndex).join('/'));
    }
  }

  if (!saves.size) {
    throw backupError('NO_SAVES', 'La carpeta no contiene archivos de partida sdimg_*.');
  }

  const selected = [...saves];
  for (const [relative, directory] of possibleMetadata) {
    if (saveAncestors.has(directory) && await isRegularFile(path.join(source, relative))) {
      selected.push(relative);
    }
  }

  // Organized GarlicTransfer profiles keep transfer manifests beside the Saves tree.
  for (const profile of organizedProfiles) {
    const transfer = path.posix.join(profile, 'Transfer-Metadata');
    const directory = path.join(source, transfer);
    const entry = await lstat(directory).catch((error) => {
      if (error.code === 'ENOENT') return undefined;
      throw error;
    });
    if (!entry?.isDirectory()) continue;

    const allowEntry = (relative) => /^\d+$/.test(relative);
    for await (const { relative, entry } of walk(directory, allowEntry)) {
      const sharedMetadata = transferFiles.has(relative);
      const entryManifest = /^\d+\/manifest\.json$/.test(relative);
      if (entry.isFile() && (sharedMetadata || entryManifest) &&
          await isRegularFile(path.join(directory, relative))) {
        selected.push(path.posix.join(transfer, relative));
      }
    }
  }

  return selected.sort();
}

async function openRegularFile(file) {
  const directory = path.dirname(file);
  await ensureCanonicalDirectory(directory);
  const before = await lstat(file);
  if (!before.isFile() || before.nlink !== 1) {
    throw backupError('INVALID_FILE', 'El archivo ha cambiado o contiene un enlace.');
  }
  const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
  const handle = await open(file, flags);

  try {
    const stats = await handle.stat();
    const current = await lstat(file);
    await ensureCanonicalDirectory(directory);
    if (!current.isFile() || !stats.isFile() || stats.nlink !== 1 ||
        stats.dev !== before.dev || stats.ino !== before.ino ||
        stats.dev !== current.dev || stats.ino !== current.ino) {
      throw backupError('INVALID_FILE', 'El archivo ha cambiado o contiene un enlace.');
    }
    return { handle, stats };
  } catch (error) {
    await handle.close();
    throw error;
  }
}

async function digestFile(file, destination) {
  const { handle, stats } = await openRegularFile(file);
  const hash = createHash('sha256');
  let bytes = 0;

  try {
    const input = handle.createReadStream({ autoClose: false });
    if (destination) {
      const hashing = new Transform({
        transform(chunk, _encoding, callback) {
          bytes += chunk.length;
          hash.update(chunk);
          callback(null, chunk);
        },
      });
      await pipeline(input, hashing, createWriteStream(destination, { flags: 'wx', mode: 0o600 }));
    } else {
      for await (const chunk of input) {
        bytes += chunk.length;
        hash.update(chunk);
      }
    }

    const after = await handle.stat();
    await ensureCanonicalDirectory(path.dirname(file));
    if (after.size !== bytes || stats.size !== bytes || stats.mtimeMs !== after.mtimeMs ||
        stats.ctimeMs !== after.ctimeMs) {
      throw backupError('INVALID_FILE', 'El archivo cambió mientras se realizaba la copia.');
    }

    return { bytes, sha256: hash.digest('hex') };
  } finally {
    await handle.close();
  }
}

async function copyFile(source, destination) {
  const directory = path.dirname(destination);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await ensureCanonicalDirectory(directory);
  return digestFile(source, destination);
}

function summary(record) {
  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    fileCount: record.files.length,
    bytes: record.files.reduce((total, file) => total + file.bytes, 0),
    note: record.note,
  };
}

function invalidBackup() {
  return backupError('INVALID_BACKUP', 'El registro de la copia está dañado.');
}

function assertValidRecord(record, id) {
  if (!record || record.version !== 1 || record.id !== id || typeof record.name !== 'string' ||
      !record.name.length || record.name.length > 120 || typeof record.note !== 'string' ||
      record.note.length > 2000 || typeof record.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(record.createdAt)) || !Array.isArray(record.files)) {
    throw invalidBackup();
  }

  const files = new Set();
  let hasSave = false;
  for (const file of record.files) {
    if (!file || !safeRelativePath(file.path) || files.has(file.path) ||
        !Number.isSafeInteger(file.bytes) || file.bytes < 0 ||
        typeof file.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(file.sha256)) {
      throw invalidBackup();
    }
    const name = path.posix.basename(file.path);
    const isSave = savePattern.test(name);
    if (!isSave && !transferFiles.has(name)) throw invalidBackup();
    hasSave ||= isSave;
    files.add(file.path);
  }
  if (!hasSave) throw invalidBackup();
}

function exportPrefix(record) {
  const name = record.name.normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).toLowerCase();
  return (name || 'copia') + '-' + record.id.slice(0, 8) + '-';
}

export class BackupLibrary {
  constructor(root = defaultLibraryRoot()) {
    this.root = resolvedPath(root);
  }

  async #libraryRoot(create = false) {
    if (create) await mkdir(this.root, { recursive: true, mode: 0o700 });
    return resolvedDirectory(this.root);
  }

  async #readRecord(root, id) {
    const folder = path.join(root, id);
    try {
      await ensureCanonicalDirectory(folder);
      const { handle } = await openRegularFile(path.join(folder, 'backup.json'));
      try {
        const record = JSON.parse(await handle.readFile('utf8'));
        assertValidRecord(record, id);
        return record;
      } finally {
        await handle.close();
      }
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw backupError('NOT_FOUND', 'No se encontró la copia.');
      }
      if (error instanceof SyntaxError || ['ELOOP', 'INVALID_DIRECTORY', 'INVALID_FILE'].includes(error.code)) {
        throw invalidBackup();
      }
      throw error;
    }
  }

  async #findRecord(id) {
    if (typeof id !== 'string' || !idPattern.test(id)) {
      throw backupError('INVALID_ID', 'El identificador de la copia no es válido.');
    }
    const root = await this.#libraryRoot().catch((error) => {
      if (error.code === 'ENOENT') throw backupError('NOT_FOUND', 'No se encontró la copia.');
      throw error;
    });
    return { folder: path.join(root, id), record: await this.#readRecord(root, id) };
  }

  async list() {
    const root = await this.#libraryRoot().catch((error) => {
      if (error.code === 'ENOENT') return undefined;
      throw error;
    });
    if (!root) return [];

    const entries = await readdir(root, { withFileTypes: true });
    const backups = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || !idPattern.test(entry.name)) continue;

      try {
        backups.push(summary(await this.#readRecord(root, entry.name)));
      } catch (error) {
        if (!['INVALID_BACKUP', 'NOT_FOUND'].includes(error.code)) throw error;
      }
    }
    return backups.sort((left, right) => right.createdAt.localeCompare(left.createdAt) ||
      left.id.localeCompare(right.id));
  }

  async create({ source, name, note = '' }) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
      throw backupError('INVALID_NAME', 'Escribe un nombre de entre 1 y 120 caracteres.');
    }
    if (typeof note !== 'string' || note.length > 2000) {
      throw backupError('INVALID_NOTE', 'Las notas admiten hasta 2.000 caracteres.');
    }

    const sourceDirectory = await resolvedDirectory(resolvedPath(source));
    if (pathsOverlap(await resolveThroughExistingParents(this.root), sourceDirectory)) {
      throw backupError('OVERLAP', 'La carpeta de origen debe estar fuera de la biblioteca.');
    }
    const selected = await importFiles(sourceDirectory);
    const root = await this.#libraryRoot(true);
    if (pathsOverlap(root, sourceDirectory)) {
      throw backupError('OVERLAP', 'La carpeta de origen debe estar fuera de la biblioteca.');
    }

    const record = {
      version: 1,
      id: randomUUID(),
      name: name.trim(),
      createdAt: new Date().toISOString(),
      note,
      files: [],
    };
    const temporary = await mkdtemp(path.join(root, '.creating-'));

    try {
      for (const relative of selected) {
        const copied = await copyFile(path.join(sourceDirectory, relative), path.join(temporary, 'data', relative));
        record.files.push({ path: relative, ...copied });
      }
      await writeFile(path.join(temporary, 'backup.json'), JSON.stringify(record, null, 2) + '\n',
        { flag: 'wx', mode: 0o600 });
      await rename(temporary, path.join(root, record.id));
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }

    return summary(record);
  }

  async details(id) {
    const { record } = await this.#findRecord(id);
    return { ...summary(record), files: record.files };
  }

  async #audit(folder, record, destination) {
    const directory = path.join(folder, 'data');
    const observed = new Map();
    const expectedPaths = new Set(record.files.map((file) => file.path));
    const missing = [];
    const changed = [];
    const unexpected = [];

    try {
      for await (const { relative, entry } of walk(directory, () => true)) {
        if (expectedPaths.has(relative)) {
          observed.set(relative, entry);
        } else if (!entry.isDirectory() || !safeRelativePath(relative)) {
          unexpected.push(relative);
        }
      }
    } catch (error) {
      if (error.code === 'ENOENT') {
        return { ok: false, missing: [...expectedPaths].sort(), changed, unexpected, checked: record.files.length };
      }
      if (error.code === 'INVALID_DIRECTORY') {
        return { ok: false, missing, changed: [...expectedPaths].sort(), unexpected, checked: record.files.length };
      }
      throw error;
    }

    for (const expected of record.files) {
      const entry = observed.get(expected.path);
      if (!entry) {
        missing.push(expected.path);
        continue;
      }
      if (!entry.isFile()) {
        changed.push(expected.path);
        continue;
      }

      try {
        const file = path.join(directory, expected.path);
        const result = destination ? await copyFile(file, path.join(destination, expected.path)) : await digestFile(file);
        if (result.bytes !== expected.bytes || result.sha256 !== expected.sha256) changed.push(expected.path);
      } catch (error) {
        if (error.code === 'ENOENT') {
          missing.push(expected.path);
        } else if (['ELOOP', 'INVALID_DIRECTORY', 'INVALID_FILE'].includes(error.code)) {
          changed.push(expected.path);
        } else {
          throw error;
        }
      }
    }

    return {
      ok: missing.length === 0 && changed.length === 0 && unexpected.length === 0,
      missing: missing.sort(),
      changed: changed.sort(),
      unexpected: unexpected.sort(),
      checked: record.files.length,
    };
  }

  async verify(id) {
    const { folder, record } = await this.#findRecord(id);
    return this.#audit(folder, record);
  }

  async exportBackup(id, destination) {
    const { folder, record } = await this.#findRecord(id);
    const directory = await resolvedDirectory(resolvedPath(destination));
    if (isWithin(path.dirname(folder), directory)) {
      throw backupError('OVERLAP', 'La carpeta de exportación debe estar fuera de la biblioteca.');
    }
    const exported = await mkdtemp(path.join(directory, exportPrefix(record)));

    try {
      const verification = await this.#audit(folder, record, exported);
      if (!verification.ok) {
        throw backupError('INTEGRITY', 'La copia tiene archivos dañados, ausentes o añadidos.');
      }
    } catch (error) {
      await rm(exported, { recursive: true, force: true });
      throw error;
    }

    return { path: exported };
  }
}

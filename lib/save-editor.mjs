import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { link, lstat, mkdtemp, open, readdir, realpath, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const INPUT_LIMIT = 128 * 1024 * 1024;
const JSON_LIMIT = 1024 * 1024;
const PREVIEW_LIMIT = 8 * 1024;
const JSAV = Buffer.from('JSAV');
const ZIP_SIGNATURES = [0x504b0304, 0x504b0506, 0x504b0708];
const PYTHON_FLAGS = ['-I', '-B', '-S', '-X', 'utf8'];
const LAB_BOOTSTRAP = `
import sys
sys.path.append(sys.argv[1])
from lab_messages import LabError
from save_lab import main

LabError.localized = lambda error, language: 'HTRANSFER_SAVE_LAB:' + error.message_id
raise SystemExit(main(sys.argv[2:]))
`;

class SaveEditorError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function sameFile(first, second) {
  return second.isFile() && first.dev === second.dev && first.ino === second.ino &&
    first.size === second.size && first.mtimeMs === second.mtimeMs && first.ctimeMs === second.ctimeMs;
}

async function readSave(file, snapshot) {
  let handle;
  let copy;
  try {
    if (typeof file !== 'string' || !path.isAbsolute(file)) throw new SaveEditorError('INVALID_FILE');
    const filename = path.join(await realpath(path.dirname(file)), path.basename(file));
    const before = await lstat(filename);
    if (!before.isFile()) throw new SaveEditorError('INVALID_FILE');
    const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
    handle = await open(filename, flags);
    if (!sameFile(before, await handle.stat())) throw new SaveEditorError('INVALID_FILE');
    if (before.size > INPUT_LIMIT) throw new SaveEditorError('FILE_TOO_LARGE');

    if (snapshot) {
      const signature = Buffer.alloc(JSAV.length);
      const { bytesRead } = await handle.read(signature, 0, JSAV.length, 0);
      if (bytesRead !== JSAV.length || !signature.equals(JSAV)) throw new SaveEditorError('UNSUPPORTED_SAVE');
      copy = await open(snapshot, 'wx', 0o600);
    }

    const hash = createHash('sha256');
    const head = Buffer.alloc(Math.min(before.size, before.size <= JSON_LIMIT && !snapshot ? JSON_LIMIT : 4));
    let bytes = 0;
    const stream = handle.createReadStream({ autoClose: false, start: 0 });
    for await (const chunk of stream) {
      if (bytes + chunk.length > INPUT_LIMIT) throw new SaveEditorError('FILE_TOO_LARGE');
      if (bytes < head.length) chunk.copy(head, bytes);
      bytes += chunk.length;
      hash.update(chunk);
      if (copy) await copy.writeFile(chunk);
    }
    if (bytes !== before.size || !sameFile(before, await handle.stat()) || !sameFile(before, await lstat(filename))) {
      throw new SaveEditorError('INVALID_FILE');
    }
    return { head, bytes, sha256: hash.digest('hex') };
  } catch (error) {
    throw error instanceof SaveEditorError ? error : new SaveEditorError('INVALID_FILE');
  } finally {
    await Promise.all([handle?.close(), copy?.close()]);
  }
}

/** Identify a local file from its contents and return a bounded preview for UTF-8 JSON. */
export async function inspectSave(file) {
  const { head, bytes, sha256 } = await readSave(file);
  const summary = { name: path.basename(file), bytes, sha256 };
  const hex = head.subarray(0, 64).toString('hex').match(/../g)?.join(' ') ?? '';
  if (head.subarray(0, 4).equals(JSAV)) return { kind: 'jsav', ...summary };
  if (head.length >= 4 && ZIP_SIGNATURES.includes(head.readUInt32BE())) return { kind: 'zip', ...summary, preview: hex };
  if (bytes <= JSON_LIMIT) {
    try {
      const decoder = new TextDecoder('utf-8', { fatal: true });
      const text = decoder.decode(head);
      JSON.parse(text);
      const preview = bytes <= PREVIEW_LIMIT ? text : decoder.decode(head.subarray(0, PREVIEW_LIMIT), { stream: true });
      return { kind: 'json', ...summary, preview };
    } catch {
      // The file does not contain a complete UTF-8 JSON document.
    }
  }
  return { kind: 'binary', ...summary, preview: hex };
}

function pythonEnv() {
  const allowed = new Set(['SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP', 'TMPDIR']);
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => allowed.has(key.toUpperCase())));
}

async function pythonCandidates() {
  const windows = process.platform === 'win32';
  const directories = (process.env.PATH ?? '').split(path.delimiter).filter((directory) => path.isAbsolute(directory));
  if (windows) {
    const roots = [
      process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', 'Python'),
      process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Python'),
      process.env.ProgramFiles,
    ];
    for (const root of roots.filter(Boolean)) {
      const items = await readdir(root, { withFileTypes: true }).catch(() => []);
      directories.push(...items.filter((item) => item.isDirectory() && /^python(?:3\d+|core-3\.)/i.test(item.name))
        .map((item) => path.join(root, item.name)));
    }
  } else {
    directories.push('/opt/homebrew/bin', '/usr/local/bin', '/usr/bin');
  }
  if (process.platform === 'darwin') {
    directories.push('/Library/Frameworks/Python.framework/Versions/Current/bin',
      '/Library/Developer/CommandLineTools/usr/bin', '/Applications/Xcode.app/Contents/Developer/usr/bin');
  }
  return [...new Set(directories)]
    .filter((directory) => !windows || !/[/\\]WindowsApps(?:[/\\]|$)/i.test(directory))
    .filter((directory) => process.platform !== 'darwin' || directory !== '/usr/bin')
    .map((directory) => path.join(directory, windows ? 'python.exe' : 'python3'));
}

/** Find a local Python 3.10+ interpreter without using an installer or shell. */
export async function detectPython() {
  for (const executable of await pythonCandidates()) {
    try {
      if (!(await stat(executable)).isFile()) continue;
      const { stdout } = await run(executable, [...PYTHON_FLAGS, '-c', 'import sys; print(".".join(map(str, sys.version_info[:3])))'], {
        cwd: path.dirname(executable), env: pythonEnv(), windowsHide: true, timeout: 2500, maxBuffer: 8192,
      });
      const version = stdout.trim();
      const match = /^3\.(\d+)\.\d+$/.exec(version);
      if (match && Number(match[1]) >= 10) return { executable, version };
    } catch {
      // Try the next installed candidate if this executable cannot run.
    }
  }
  return null;
}

const LAB_ERROR_CODES = new Map([
  ['missing_engine_module', 'INVALID_ENGINE'],
  ['engine_hash_mismatch', 'INVALID_ENGINE'],
  ['engine_module_loaded', 'INVALID_ENGINE'],
  ['output_exists', 'OUTPUT_EXISTS'],
  ['output_filesystem', 'INVALID_DESTINATION'],
]);

async function callLab({ editorPath, engine, language }, command, source, args) {
  if (typeof editorPath !== 'string' || !path.isAbsolute(editorPath) || path.basename(editorPath) !== 'save_lab.py') {
    throw new SaveEditorError('EDITOR_UNAVAILABLE');
  }
  const editorDir = await realpath(path.dirname(editorPath)).catch(() => null);
  if (!editorDir ||
      !(await lstat(path.join(editorDir, 'save_lab.py')).catch(() => null))?.isFile()) {
    throw new SaveEditorError('EDITOR_UNAVAILABLE');
  }
  if (typeof engine !== 'string' || !path.isAbsolute(engine) || !(await stat(engine).catch(() => null))?.isDirectory()) {
    throw new SaveEditorError('INVALID_ENGINE');
  }
  const engineDir = await realpath(engine).catch(() => null);
  if (!engineDir) throw new SaveEditorError('INVALID_ENGINE');
  const python = await detectPython();
  if (!python) throw new SaveEditorError('PYTHON_UNAVAILABLE');
  try {
    const { stdout } = await run(python.executable, [
      ...PYTHON_FLAGS, '-c', LAB_BOOTSTRAP, editorDir,
      '--lang', language === 'en' ? 'en' : 'es', '--engine', engineDir, command, source, ...args,
    ], {
      cwd: path.dirname(source), env: pythonEnv(), windowsHide: true,
      timeout: 45_000, killSignal: 'SIGKILL', maxBuffer: 1024 * 1024,
    });
    const result = JSON.parse(stdout);
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new SaveEditorError('EDITOR_FAILED');
    return result;
  } catch (error) {
    if (error.code === 'ENOENT') throw new SaveEditorError('PYTHON_UNAVAILABLE');
    const marker = /^Error: HTRANSFER_SAVE_LAB:(\w+)\s*$/m.exec(error.stderr ?? '')?.[1];
    throw new SaveEditorError(LAB_ERROR_CODES.get(marker) ?? 'EDITOR_FAILED');
  }
}

async function withStorySnapshot(source, parent, operation) {
  const directory = await mkdtemp(path.join(parent, '.htransfer-story-'))
    .catch(() => { throw new SaveEditorError('INVALID_DESTINATION'); });
  try {
    const snapshot = path.join(directory, 'input.jsav');
    const input = await readSave(source, snapshot);
    return await operation(snapshot, input);
  } finally {
    await rm(directory, { recursive: true, force: true, maxRetries: 2 });
  }
}

/** Read the Save Lab story report from an isolated snapshot of the selected file. */
export async function inspectStorySave(options = {}) {
  return withStorySnapshot(options.source, os.tmpdir(), async (source, input) => {
    if (options.expectedSha256 && input.sha256 !== options.expectedSha256) throw new SaveEditorError('FILE_CHANGED');
    const result = await callLab(options, 'inspect', source, ['--list-cheats']);
    if (result.sha256 !== input.sha256 || result.bytes !== input.bytes) throw new SaveEditorError('EDITOR_FAILED');
    return result;
  });
}

const EDIT_FLAGS = new Map([
  ['unlockCheats', '--unlock-cheats'], ['maxAttributes', '--max-attributes'], ['fullArmour', '--full-armour'],
]);
const EDIT_VALUES = new Map([
  ['health', ['--health', 1, 250]],
  ['jasonProfile', ['--jason-profile', -100, 0.25]],
  ['luciaProfile', ['--lucia-profile', -100, 0.25]],
]);

function editArguments(changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new SaveEditorError('INVALID_CHANGES');
  const args = [];
  for (const [name, value] of Object.entries(changes)) {
    if (EDIT_FLAGS.has(name) && typeof value === 'boolean') {
      if (value) args.push(EDIT_FLAGS.get(name));
      continue;
    }
    const option = EDIT_VALUES.get(name);
    if (!option || !Number.isFinite(value) || value < option[1] || value > option[2]) {
      throw new SaveEditorError('INVALID_CHANGES');
    }
    args.push(`${option[0]}=${value}`);
  }
  if (args.length === 0) throw new SaveEditorError('NO_CHANGES');
  return args;
}

async function newDestination(file) {
  if (typeof file !== 'string' || !path.isAbsolute(file) || !path.basename(file)) {
    throw new SaveEditorError('INVALID_DESTINATION');
  }
  try {
    const filename = path.join(await realpath(path.dirname(file)), path.basename(file));
    const existing = await lstat(filename).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (existing) throw new SaveEditorError('OUTPUT_EXISTS');
    return filename;
  } catch (error) {
    throw error instanceof SaveEditorError ? error : new SaveEditorError('INVALID_DESTINATION');
  }
}

/** Apply the supported changes and publish the verified output as a new file. */
export async function editStorySave(options = {}) {
  const args = editArguments(options.changes);
  const destination = await newDestination(options.destination);
  return withStorySnapshot(options.source, path.dirname(destination), async (source, input) => {
    if (options.expectedSha256 && input.sha256 !== options.expectedSha256) throw new SaveEditorError('FILE_CHANGED');
    const output = path.join(path.dirname(source), 'output.jsav');
    const result = await callLab(options, 'edit', source, ['--output', output, ...args]);
    const { head, sha256 } = await readSave(output).catch(() => { throw new SaveEditorError('EDITOR_FAILED'); });
    if (!head.subarray(0, 4).equals(JSAV) || result.input_sha256 !== input.sha256 || result.output_sha256 !== sha256 ||
        result.changed !== (input.sha256 !== sha256) || !Number.isSafeInteger(result.changes_logged) || result.changes_logged < 0) {
      throw new SaveEditorError('EDITOR_FAILED');
    }
    try {
      await link(output, destination);
    } catch (error) {
      throw new SaveEditorError(error.code === 'EEXIST' ? 'OUTPUT_EXISTS' : 'INVALID_DESTINATION');
    }
    return result;
  });
}

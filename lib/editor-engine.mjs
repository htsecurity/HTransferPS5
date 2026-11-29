import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

// Immutable official Save Garage v1.36.2; each module has its own pinned hash.
const SOURCE = 'https://raw.githubusercontent.com/NotHGM/save-garage/7c4d01b421b4ed39a26c8929ee87b15729e70075/engine/';
const VERSION = '1.36.2';
const MAX_BYTES = 4 * 1024 * 1024;

function problem(code) {
    return Object.assign(new Error(code), { code });
}

function digest(data) {
    return createHash('sha256').update(data).digest('hex');
}

async function manifest(editorPath) {
    const parsed = JSON.parse(await fs.readFile(path.join(editorPath, 'engine-sha256.json'), 'utf8'));
    const entries = Object.entries(parsed);
    if (!entries.length || entries.length > 100 || entries.some(([name, hash]) => !/^[a-z][a-z0-9_]*$/.test(name) || !/^[a-f0-9]{64}$/.test(hash))) {
        throw problem('INVALID_ENGINE_MANIFEST');
    }
    return entries;
}

async function filesMatch(folder, entries) {
    try {
        if (!(await fs.lstat(folder)).isDirectory()) return false;
        for (const [name, hash] of entries) {
            const file = path.join(folder, `${name}.py`);
            const stat = await fs.lstat(file);
            if (!stat.isFile() || stat.size > MAX_BYTES || digest(await fs.readFile(file)) !== hash) return false;
        }
        return true;
    } catch (error) {
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
        throw error;
    }
}

async function downloadModule(name, hash, fetchImpl) {
    const response = await fetchImpl(`${SOURCE}${name}.py`, { redirect: 'error', signal: AbortSignal.timeout(25000) });
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > MAX_BYTES) {
        await response.body?.cancel();
        throw problem('ENGINE_DOWNLOAD_FAILED');
    }
    let bytes = 0;
    const chunks = [];
    for await (const chunk of response.body) {
        bytes += chunk.byteLength;
        if (bytes > MAX_BYTES) throw problem('ENGINE_DOWNLOAD_FAILED');
        chunks.push(Buffer.from(chunk));
    }
    const body = Buffer.concat(chunks);
    if (digest(body) !== hash) throw problem('ENGINE_HASH_MISMATCH');
    return body;
}

export async function preparedEngine({ cacheRoot, editorPath }) {
    const target = path.join(cacheRoot, `save-garage-${VERSION}`);
    return await filesMatch(path.join(target, 'engine'), await manifest(editorPath)) ? target : null;
}

export async function installStoryEngine({ cacheRoot, editorPath, fetchImpl = fetch }) {
    const entries = await manifest(editorPath);
    const target = path.join(cacheRoot, `save-garage-${VERSION}`);
    const engine = path.join(target, 'engine');
    if (await filesMatch(engine, entries)) return target;
    await fs.mkdir(cacheRoot, { recursive: true, mode: 0o700 });
    if (!(await fs.lstat(cacheRoot)).isDirectory()) throw problem('ENGINE_CACHE_CONFLICT');
    const stage = await fs.mkdtemp(path.join(cacheRoot, '.engine-'));
    const stagedEngine = path.join(stage, 'engine');
    try {
        await fs.mkdir(stagedEngine, { mode: 0o700 });
        for (const [name, hash] of entries) {
            let body;
            try { body = await downloadModule(name, hash, fetchImpl); }
            catch (error) {
                if (error.code === 'ENGINE_HASH_MISMATCH' || error.code === 'ENGINE_DOWNLOAD_FAILED') throw error;
                throw problem('ENGINE_DOWNLOAD_FAILED');
            }
            await fs.writeFile(path.join(stagedEngine, `${name}.py`), body, { flag: 'wx', mode: 0o600 });
        }
        try { await fs.rename(stage, target); }
        catch (error) {
            if ((error.code === 'EEXIST' || error.code === 'ENOTEMPTY' || error.code === 'EPERM') && await filesMatch(engine, entries)) return target;
            throw problem('ENGINE_CACHE_CONFLICT');
        }
        return target;
    } finally {
        await fs.rm(stage, { recursive: true, force: true });
    }
}

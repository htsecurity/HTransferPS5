import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { installStoryEngine, preparedEngine } from '../lib/editor-engine.mjs';

async function fixture(t) {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), 'htransfer-engine-'));
    t.after(() => fs.rm(base, { recursive: true, force: true }));
    const options = { cacheRoot: path.join(base, 'cache'), editorPath: base };
    const body = '# synthetic test module\n';
    const hash = createHash('sha256').update(body).digest('hex');
    await fs.writeFile(path.join(base, 'engine-sha256.json'), JSON.stringify({ world: hash }));
    return { options, body };
}

test('installs only the pinned engine modules and uses the verified cache', async t => {
    const { options, body } = await fixture(t);
    const first = await installStoryEngine({ ...options, fetchImpl: async (url, request) => {
        assert.equal(new URL(url).hostname, 'raw.githubusercontent.com');
        assert.match(url, /\/7c4d01b[a-f\d]+\/engine\/world\.py$/);
        assert.equal(request.redirect, 'error');
        return new Response(body);
    } });
    assert.equal(await preparedEngine(options), first);
    assert.equal(await fs.readFile(path.join(first, 'engine', 'world.py'), 'utf8'), body);
    assert.equal(await installStoryEngine({ ...options, fetchImpl: () => assert.fail('downloaded cached module') }), first);
    await fs.writeFile(path.join(first, 'engine', 'world.py'), 'wrong contents');
    assert.equal(await preparedEngine(options), null);
});

test('rejects a different module before exposing a final directory', async t => {
    const { options } = await fixture(t);
    await assert.rejects(installStoryEngine({ ...options, fetchImpl: async () => new Response('wrong') }), { code: 'ENGINE_HASH_MISMATCH' });
    assert.equal(await preparedEngine(options), null);
    assert.deepEqual(await fs.readdir(options.cacheRoot), []);
});

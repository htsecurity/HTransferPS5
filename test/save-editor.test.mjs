import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { detectPython, editStorySave, inspectSave, inspectStorySave } from '../lib/save-editor.mjs';

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

async function fixture(t) {
  const base = await mkdtemp(path.join(os.tmpdir(), 'htransfer-editor-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  return realpath(base);
}

test('inspection identifies saves from their bytes and hashes the entire selected file', async (t) => {
  const base = await fixture(t);
  for (const [name, data, kind] of [
    ['SARC0001', Buffer.from('JSAV\x00\x01story'), 'jsav'],
    ['backup.dat', Buffer.from('PK\x03\x04stuff'), 'zip'],
    ['empty.zip', Buffer.from('PK\x05\x06'), 'zip'],
    ['save.jsav', Buffer.from('unknown payload'), 'binary'],
    ['fake.json', Buffer.from('{not JSON}'), 'binary'],
    ['manifest.txt', Buffer.from('\ufeff {"nome":"Lucía","progress":100}'), 'json'],
  ]) {
    const file = path.join(base, name);
    await writeFile(file, data);
    assert.deepEqual(await inspectSave(file), {
      kind, name, bytes: data.length, sha256: sha256(data),
      ...(kind === 'json' ? { preview: ' {"nome":"Lucía","progress":100}' }
        : kind === 'jsav' ? {} : { preview: data.toString('hex').match(/../g).join(' ') }),
    });
  }
});

test('inspection truncates previews and bounds regular file reads', async (t) => {
  const base = await fixture(t);
  const json = path.join(base, 'metadata');
  const jsonBytes = Buffer.from(JSON.stringify({ name: 'é'.repeat(10000) }));
  await writeFile(json, jsonBytes);
  const report = await inspectSave(json);
  assert.equal(report.kind, 'json');
  assert.equal(report.bytes, jsonBytes.length);
  assert.equal(report.sha256, sha256(jsonBytes));
  assert.ok(Buffer.byteLength(report.preview) <= 8192);
  assert.equal(report.preview.includes('\ufffd'), false);

  const big = path.join(base, 'big');
  await writeFile(big, '');
  await truncate(big, 128 * 1024 * 1024 + 1);
  await assert.rejects(inspectSave(big), { code: 'FILE_TOO_LARGE' });
  await assert.rejects(inspectSave(base), { code: 'INVALID_FILE' });

  if (process.platform !== 'win32') {
    const alias = path.join(base, 'alias');
    await symlink(json, alias);
    await assert.rejects(inspectSave(alias), { code: 'INVALID_FILE' });
  }
});

test('invalid edit selections fail before launching Python or writing output', async (t) => {
  const base = await fixture(t);
  const source = path.join(base, 'SARC0001');
  const destination = path.join(base, 'edit');
  const request = { source, destination };
  await writeFile(source, 'JSAV story');

  await assert.rejects(editStorySave({ ...request, changes: {} }), { code: 'NO_CHANGES' });
  await assert.rejects(editStorySave({ ...request, changes: { unlockCheats: 'true' } }), { code: 'INVALID_CHANGES' });
  await assert.rejects(editStorySave({ ...request, changes: { allowBeforeEnding: true } }), { code: 'INVALID_CHANGES' });
  await assert.rejects(editStorySave({ ...request, changes: { health: 251 } }), { code: 'INVALID_CHANGES' });
  await assert.rejects(editStorySave({ ...request, changes: { jasonProfile: Number.NaN } }), { code: 'INVALID_CHANGES' });
  await assert.rejects(inspectStorySave({ source, expectedSha256: sha256('old file') }), { code: 'FILE_CHANGED' });
  await assert.rejects(editStorySave({ ...request, changes: { health: 100 }, expectedSha256: sha256('old file') }), { code: 'FILE_CHANGED' });
  await assert.rejects(editStorySave({ ...request, destination: source, changes: { health: 100 } }), { code: 'OUTPUT_EXISTS' });
  await writeFile(source, 'encrypted');
  await assert.rejects(inspectStorySave({ source }), { code: 'UNSUPPORTED_SAVE' });
  await assert.rejects(editStorySave({ ...request, changes: { health: 100 } }), { code: 'UNSUPPORTED_SAVE' });
  await assert.rejects(readFile(destination), { code: 'ENOENT' });
});

test('the isolated CLI uses a copy, accepts profile zero and negative decimals, and publishes the verified result', async (t) => {
  if (!(await detectPython())) return t.skip('Python 3.10 or later is required for the CLI integration test.');
  const base = await fixture(t);
  const source = path.join(base, 'Lucía’s story');
  const destination = path.join(base, 'Lucía’s edited story');
  const engine = path.join(base, 'Save Garage');
  const editorPath = path.join(base, 'save_lab.py');
  const original = 'JSAV synthetic story'.repeat(5000);
  const edited = 'JSAV changed story';
  await mkdir(engine);
  await writeFile(source, original);
  await writeFile(path.join(base, 'lab_messages.py'), 'class LabError(Exception):\n    pass\n');
  await writeFile(editorPath, `
import hashlib
import json
import os
import sys
from pathlib import Path

def hash_bytes(data):
    return hashlib.sha256(data).hexdigest()

def main(args):
    assert args[:4] == ['--lang', 'en', '--engine', ${JSON.stringify(engine)}]
    assert sys.flags.isolated and sys.flags.no_site and sys.dont_write_bytecode
    assert os.environ.get('HTRANSFER_TEST_CREDENTIAL') is None
    action, selected, *options = args[4:]
    source = Path(selected)
    assert str(source) != ${JSON.stringify(source)} and source.name != 'Lucía’s story'
    data = source.read_bytes()
    assert data == b'JSAV synthetic story' * 5000
    if action == 'inspect':
        assert options == ['--list-cheats']
        print(json.dumps({'sha256': hash_bytes(data), 'bytes': len(data), 'players': {}}))
    else:
        assert action == 'edit' and options[0] == '--output'
        assert set(options[2:]) == {'--unlock-cheats', '--health=250', '--jason-profile=0', '--lucia-profile=-1e-7'}
        output = Path(options[1])
        assert str(output) != ${JSON.stringify(destination)}
        result = b'JSAV changed story'
        output.write_bytes(result)
        print(json.dumps({'input_sha256': hash_bytes(data), 'output_sha256': hash_bytes(result), 'changed': True, 'changes_logged': 1}))
    return 0
`);

  const previousCredential = process.env.HTRANSFER_TEST_CREDENTIAL;
  process.env.HTRANSFER_TEST_CREDENTIAL = 'synthetic test credential';
  t.after(() => {
    if (previousCredential === undefined) delete process.env.HTRANSFER_TEST_CREDENTIAL;
    else process.env.HTRANSFER_TEST_CREDENTIAL = previousCredential;
  });
  const request = { source, engine, editorPath, language: 'en' };
  assert.deepEqual(await inspectStorySave(request), { sha256: sha256(original), bytes: original.length, players: {} });
  const changes = { unlockCheats: true, fullArmour: false, health: 250, jasonProfile: 0, luciaProfile: -1e-7 };
  const edit = { ...request, destination, changes };
  assert.deepEqual(await editStorySave(edit), {
    input_sha256: sha256(original), output_sha256: sha256(edited), changed: true, changes_logged: 1,
  });
  assert.equal(await readFile(source, 'utf8'), original);
  assert.equal(await readFile(destination, 'utf8'), edited);
  await assert.rejects(editStorySave(edit), { code: 'OUTPUT_EXISTS' });
});

test('the bundled CLI rejects a modified engine before executing any of its code', async (t) => {
  if (!(await detectPython())) return t.skip('Python 3.10 or later is required for the CLI integration test.');
  const base = await fixture(t);
  const source = path.join(base, 'story.jsav');
  const destination = path.join(base, 'edited.jsav');
  const engineRoot = path.join(base, 'Save Garage');
  const engine = path.join(engineRoot, 'engine');
  const marker = path.join(base, 'unexpected-module-execution');
  const editorPath = fileURLToPath(new URL('../vendor/save-lab/save_lab.py', import.meta.url));
  await mkdir(engine, { recursive: true });
  await writeFile(source, 'JSAV synthetic story');
  await writeFile(path.join(engine, 'challenges.py'), `from pathlib import Path\nPath(${JSON.stringify(marker)}).touch()\n`);
  const request = { source, engine: engineRoot, editorPath };

  await assert.rejects(inspectStorySave({ ...request, language: 'es' }), { code: 'INVALID_ENGINE' });
  await assert.rejects(editStorySave({ ...request, language: 'en', destination, changes: { health: 100 } }), { code: 'INVALID_ENGINE' });
  await assert.rejects(readFile(marker), { code: 'ENOENT' });
  await assert.rejects(readFile(destination), { code: 'ENOENT' });
  assert.equal(await readFile(source, 'utf8'), 'JSAV synthetic story');
});

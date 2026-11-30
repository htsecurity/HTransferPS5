import assert from 'node:assert/strict';
import childProcess, { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, renameSync, symlinkSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createGarlicTransferInstaller, installGarlicTransfer } from '../lib/install.mjs';

const asset = Buffer.from('controlled test disk image');
const release = {
  url: 'https://github.com/earthonion/GarlicTransfer/releases/download/v0.4.5/GarlicTransfer-0.4.5-universal.dmg',
  size: asset.length,
  sha256: createHash('sha256').update(asset).digest('hex'),
};
const skip = os.platform() !== 'darwin' && 'macOS tools are required';

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'htransfer-install-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  t.mock.method(os, 'homedir', () => root);
  t.mock.method(os, 'tmpdir', () => root);
  // Every way the code reaches /Applications (lstat, access, plutil) goes to the test's own folder, so the suite
  // never depends on a GarlicTransfer installed on the machine running it (it passed on a developer's Mac with one
  // and failed on CI without).
  const isSystem = target => typeof target === 'string' &&
    (target === '/Applications' || target.startsWith('/Applications/'));
  const toFixture = target => isSystem(target) ? path.join(root, 'system-apps', path.relative('/Applications', target)) : target;
  const lstat = fs.lstat;
  t.mock.method(fs, 'lstat', (target, ...args) => lstat(toFixture(target), ...args));
  const access = fs.access;
  t.mock.method(fs, 'access', (target, ...args) => access(toFixture(target), ...args));
  const execFile = childProcess.execFile;
  t.mock.method(childProcess, 'execFile', (file, args, ...rest) =>
    execFile(file, Array.isArray(args) ? args.map(toFixture) : args, ...rest));

  const scriptPath = path.join(root, 'prepare-test.sh');
  await fs.writeFile(scriptPath, `#!/bin/bash
set -euo pipefail
app="GarlicTransfer-prepared.fixture/GarlicTransfer.app"
mkdir -p "$app/Contents/MacOS"
printf '#!/bin/sh\\nexit 0\\n' > "$app/Contents/MacOS/GarlicTransfer"
chmod 700 "$app/Contents/MacOS/GarlicTransfer"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>com.earthonion.garlictransfer</string>
  <key>CFBundleExecutable</key><string>GarlicTransfer</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.4.5</string>
  <key>NSLocalNetworkUsageDescription</key><string>Transfer local backups.</string>
</dict></plist>
PLIST
/usr/bin/xattr -w com.apple.quarantine "$(/usr/bin/xattr -p com.apple.quarantine "$1")" "$app"
`);

  return {
    root,
    scriptPath,
    appPath: path.join(root, 'Applications', 'GarlicTransfer.app'),
    install: createGarlicTransferInstaller(release),
  };
}

function response(content = asset, declaredSize = asset.length) {
  return new Response(content, { headers: { 'Content-Length': String(declaredSize) } });
}

test('rejects automatic installation on Linux and Windows', async (t) => {
  for (const platform of ['linux', 'win32']) {
    const mock = t.mock.method(os, 'platform', () => platform);
    await assert.rejects(installGarlicTransfer(), { code: 'UNSUPPORTED_PLATFORM' });
    mock.mock.restore();
  }
});

test('installs a verified download through a GitHub asset redirect and preserves quarantine', { skip }, async (t) => {
  const { root, appPath, scriptPath, install } = await fixture(t);
  const calls = [];
  const stages = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url.hostname);
    assert.equal(options.redirect, 'manual');
    return calls.length === 1
      ? Response.redirect('https://release-assets.githubusercontent.com/github-production-release-asset/test')
      : response();
  });

  assert.deepEqual(await install({ scriptPath, onProgress: stage => stages.push(stage) }), {
    installed: true, alreadyInstalled: false,
  });
  assert.deepEqual(calls, ['github.com', 'release-assets.githubusercontent.com']);
  assert.deepEqual(stages, ['checking', 'downloading', 'verifying', 'preparing', 'installing']);
  assert.match(execFileSync('/usr/bin/xattr', ['-p', 'com.apple.quarantine', appPath], { encoding: 'utf8' }), /^[0-9a-f]{4};[0-9a-f]+;HTransferPS5;/);
  assert.deepEqual(await fs.readdir(path.dirname(appPath)), ['GarlicTransfer.app']);
  assert.deepEqual((await fs.readdir(root)).sort(), ['Applications', 'prepare-test.sh']);
});

test('keeps a valid installation without downloading again', { skip }, async (t) => {
  const { appPath, scriptPath, install } = await fixture(t);
  t.mock.method(globalThis, 'fetch', async () => response());
  await install({ scriptPath });
  const systemLocation = path.join(os.homedir(), 'system-apps');
  await fs.mkdir(systemLocation);
  await fs.rename(appPath, path.join(systemLocation, 'GarlicTransfer.app'));
  t.mock.method(globalThis, 'fetch', () => assert.fail('Downloaded over an existing installation'));

  assert.deepEqual(await install(), { installed: true, alreadyInstalled: true });
  await assert.rejects(fs.lstat(appPath), { code: 'ENOENT' });
});

test('rejects redirects outside the official asset hosts before making another request', { skip }, async (t) => {
  const { root, scriptPath, install } = await fixture(t);
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url.hostname);
    return Response.redirect('https://example.test/asset.dmg');
  });

  await assert.rejects(install({ scriptPath }), { code: 'DOWNLOAD_FAILED' });
  assert.deepEqual(calls, ['github.com']);
  assert.deepEqual(await fs.readdir(root), ['prepare-test.sh']);
});

test('rejects an invalid declared size, a short or oversized body, and a SHA-256 mismatch', { skip }, async (t) => {
  const { root, scriptPath, install } = await fixture(t);
  const invalid = [
    () => response(asset, asset.length + 1),
    () => response(asset.subarray(1)),
    () => response(Buffer.concat([asset, asset])),
    () => response(Buffer.alloc(asset.length)),
  ];
  for (const makeResponse of invalid) {
    const fetch = t.mock.method(globalThis, 'fetch', async () => makeResponse());
    await assert.rejects(install({ scriptPath }), { code: 'DOWNLOAD_FAILED' });
    fetch.mock.restore();
  }
  assert.deepEqual(await fs.readdir(root), ['prepare-test.sh']);
});

test('keeps an Applications symlink and its target untouched', { skip }, async (t) => {
  const { root, appPath, scriptPath, install } = await fixture(t);
  const external = path.join(root, 'external');
  await fs.mkdir(external);
  await fs.symlink(external, path.dirname(appPath));
  t.mock.method(globalThis, 'fetch', () => assert.fail('Download started for an unsafe destination'));

  await assert.rejects(install({ scriptPath }), { code: 'INSTALL_CONFLICT' });
  assert.deepEqual(await fs.readdir(external), []);
});

test('keeps a bundle path that is already occupied by a symlink', { skip }, async (t) => {
  const { root, appPath, scriptPath, install } = await fixture(t);
  const external = path.join(root, 'external');
  await fs.mkdir(external);
  await fs.mkdir(path.dirname(appPath));
  await fs.symlink(external, appPath);
  t.mock.method(globalThis, 'fetch', () => assert.fail('Download started for an existing app path'));

  await assert.rejects(install({ scriptPath }), { code: 'INSTALL_CONFLICT' });
  assert.equal(await fs.readlink(appPath), external);
  assert.deepEqual(await fs.readdir(external), []);
});

test('keeps an empty bundle directory created just before publishing', { skip }, async (t) => {
  const { appPath, scriptPath, install } = await fixture(t);
  t.mock.method(globalThis, 'fetch', async () => response());

  await assert.rejects(install({
    scriptPath,
    onProgress(stage) {
      if (stage === 'installing') mkdirSync(appPath);
    },
  }), { code: 'INSTALL_CONFLICT' });
  assert.deepEqual(await fs.readdir(appPath), []);
  assert.deepEqual(await fs.readdir(path.dirname(appPath)), ['GarlicTransfer.app']);
});


test('requires the bundled preparation script before requesting the download', { skip }, async (t) => {
  const { root, install } = await fixture(t);
  let requested = false;
  t.mock.method(globalThis, 'fetch', async () => {
    requested = true;
    return response();
  });

  await assert.rejects(install({ scriptPath: path.join(root, 'missing.sh') }), { code: 'INSTALL_FAILED' });
  assert.equal(requested, false);
});

test('rejects a staged bundle replaced by a symlink before publishing', { skip }, async (t) => {
  const { root, appPath, scriptPath, install } = await fixture(t);
  const target = path.join(root, 'external');
  await fs.mkdir(target);
  t.mock.method(globalThis, 'fetch', async () => response());

  await assert.rejects(install({
    scriptPath,
    onProgress(stage) {
      if (stage !== 'installing') return;
      const applications = path.dirname(appPath);
      const name = readdirSync(applications).find(entry => entry.startsWith('.htransfer-install-'));
      const staged = path.join(applications, name, 'GarlicTransfer.app');
      renameSync(staged, path.join(applications, name, 'original.app'));
      symlinkSync(target, staged);
    },
  }), { code: 'INSTALL_CONFLICT' });
  await assert.rejects(fs.lstat(appPath), { code: 'ENOENT' });
  assert.deepEqual(await fs.readdir(target), []);
});

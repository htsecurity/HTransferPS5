import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import * as transfer from '../lib/transfer.mjs';

const systemBundle = '/Applications/GarlicTransfer.app';

async function fixture(t) {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'htransfer-test-'));
  t.after(() => fs.rm(home, { recursive: true, force: true }));
  t.mock.method(os, 'homedir', () => home);
  const lstat = fs.lstat;
  t.mock.method(fs, 'lstat', (target, ...options) => {
    const isolatedTarget = target === systemBundle || target.startsWith(`${systemBundle}/`)
      ? path.join(home, 'system-apps', path.relative('/Applications', target))
      : target;
    return lstat(isolatedTarget, ...options);
  });
  return path.join(home, 'Applications', 'GarlicTransfer.app');
}

async function writeBundle(app, { localNetworkUsage = '', identifier = 'com.earthonion.garlictransfer' } = {}) {
  await fs.mkdir(path.join(app, 'Contents', 'MacOS'), { recursive: true });
  await fs.writeFile(path.join(app, 'Contents', 'MacOS', 'GarlicTransfer'), '#!/bin/sh\nexit 0\n', { mode: 0o700 });
  await fs.writeFile(path.join(app, 'Contents', 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>${identifier}</string>
  <key>CFBundleExecutable</key><string>GarlicTransfer</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.4.2</string>
  ${localNetworkUsage}
</dict></plist>`);
}

function interceptOpen(t, error) {
  const calls = [];
  const execFile = childProcess.execFile;
  t.mock.method(childProcess, 'execFile', (file, args, options, callback) => {
    if (file !== '/usr/bin/open') return execFile(file, args, options, callback);
    calls.push(args);
    queueMicrotask(() => callback(error, '', ''));
  });
  return calls;
}

const skip = os.platform() !== 'darwin' && 'macOS plutil is required';

test('detects a valid app with a Local Network usage description', { skip }, async (t) => {
  const app = await fixture(t);
  await writeBundle(app, { localNetworkUsage: '<key>NSLocalNetworkUsageDescription</key><string>Transfer local backups.</string>' });
  assert.deepEqual(await transfer.detectTransferApp(), {
    installed: true,
    compatible: true,
    version: '0.4.2',
    localNetworkUsage: true,
    reason: 'ready',
  });
});

test('opens the verified app with Launch Services when the description is absent', { skip }, async (t) => {
  const app = await fixture(t);
  await writeBundle(app);
  const calls = interceptOpen(t);
  assert.deepEqual(await transfer.openTransferApp(), {
    installed: true,
    compatible: true,
    version: '0.4.2',
    localNetworkUsage: false,
    reason: 'local-network-usage-missing',
    opened: true,
  });
  assert.deepEqual(calls, [['-a', app]]);
});

test('does not treat a non-string usage description as configured', { skip }, async (t) => {
  const app = await fixture(t);
  await writeBundle(app, { localNetworkUsage: '<key>NSLocalNetworkUsageDescription</key><true/>' });
  const status = await transfer.detectTransferApp();
  assert.equal(status.compatible, true);
  assert.equal(status.localNetworkUsage, false);
  assert.equal(status.reason, 'local-network-usage-missing');
});

test('reports a missing bundle', { skip }, async (t) => {
  await fixture(t);
  assert.deepEqual(await transfer.openTransferApp(), {
    installed: false,
    compatible: false,
    version: null,
    localNetworkUsage: false,
    reason: 'not-installed',
    opened: false,
  });
});

test('refuses to open a bundle with a different identifier', { skip }, async (t) => {
  const app = await fixture(t);
  await writeBundle(app, { identifier: 'example.invalid' });
  const calls = interceptOpen(t);
  assert.deepEqual(await transfer.openTransferApp(), {
    installed: true,
    compatible: false,
    version: null,
    localNetworkUsage: false,
    reason: 'invalid-bundle',
    opened: false,
  });
  assert.deepEqual(calls, []);
});

test('refuses to open a symlink at the expected bundle path', { skip }, async (t) => {
  const app = await fixture(t);
  const target = path.join(os.homedir(), 'GarlicTransfer.app');
  await writeBundle(target);
  await fs.mkdir(path.dirname(app));
  await fs.symlink(target, app);
  const calls = interceptOpen(t);
  const status = await transfer.openTransferApp();
  assert.equal(status.reason, 'invalid-bundle');
  assert.equal(status.opened, false);
  assert.deepEqual(calls, []);
});

test('returns a public failure when Launch Services rejects opening the app', { skip }, async (t) => {
  const app = await fixture(t);
  await writeBundle(app);
  interceptOpen(t, new Error(`Failed to open ${app}`));
  const status = await transfer.openTransferApp();
  assert.equal(status.opened, false);
  assert.equal(status.reason, 'open-failed');
  assert.equal(JSON.stringify(status).includes(app), false);
});

test('returns an unsupported status off macOS', async (t) => {
  t.mock.method(os, 'platform', () => 'linux');
  assert.deepEqual(await transfer.detectTransferApp(), {
    installed: false,
    compatible: false,
    version: null,
    localNetworkUsage: false,
    reason: 'unsupported-platform',
  });
});

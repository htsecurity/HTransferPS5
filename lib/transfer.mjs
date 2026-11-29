import childProcess from 'node:child_process';
import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const APP_NAME = 'GarlicTransfer';
const APP_ID = 'com.earthonion.garlictransfer';
const APP_BUNDLE = `${APP_NAME}.app`;
const SYSTEM_BUNDLE = `/Applications/${APP_BUNDLE}`;
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[\da-zA-Z][\da-zA-Z.-]*)?$/;

const readPlist = promisify((plistPath, callback) => childProcess.execFile(
  '/usr/bin/plutil', ['-convert', 'json', '-o', '-', '--', plistPath],
  { timeout: 5000, maxBuffer: 256 * 1024 }, callback,
));

const requestOpenApp = promisify((appPath, callback) => childProcess.execFile(
  '/usr/bin/open', ['-a', appPath], { timeout: 15000 }, callback,
));

function unavailable(reason, installed = false) {
  return { installed, compatible: false, version: null, localNetworkUsage: false, reason };
}

async function readAppStatus(appPath) {
  const contents = path.join(appPath, 'Contents');
  const macOS = path.join(contents, 'MacOS');
  const executable = path.join(macOS, APP_NAME);
  const plistPath = path.join(contents, 'Info.plist');

  for (const directory of [contents, macOS]) {
    if (!(await fs.lstat(directory)).isDirectory()) return unavailable('invalid-bundle', true);
  }
  if (!(await fs.lstat(executable)).isFile() || !(await fs.lstat(plistPath)).isFile()) {
    return unavailable('invalid-bundle', true);
  }
  await fs.access(executable, constants.X_OK);

  const plist = JSON.parse(await readPlist(plistPath));
  const version = plist?.CFBundleShortVersionString;
  if (plist?.CFBundleIdentifier !== APP_ID || plist.CFBundleExecutable !== APP_NAME ||
      plist.CFBundlePackageType !== 'APPL' || typeof version !== 'string' ||
      version.length > 64 || !VERSION_PATTERN.test(version)) {
    return unavailable('invalid-bundle', true);
  }

  const usage = plist.NSLocalNetworkUsageDescription;
  const localNetworkUsage = typeof usage === 'string' && usage.trim().length > 0;
  return {
    installed: true,
    compatible: true,
    version,
    localNetworkUsage,
    reason: localNetworkUsage ? 'ready' : 'local-network-usage-missing',
  };
}

async function findTransferApp() {
  if (os.platform() !== 'darwin') return { status: unavailable('unsupported-platform') };

  let installed = false;
  let fallback;
  for (const appPath of [SYSTEM_BUNDLE, path.join(os.homedir(), 'Applications', APP_BUNDLE)]) {
    let bundle;
    try {
      bundle = await fs.lstat(appPath);
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') installed = true;
      continue;
    }
    installed = true;
    if (!bundle.isDirectory()) continue;

    try {
      if (!(await fs.lstat(path.dirname(appPath))).isDirectory()) continue;
      const status = await readAppStatus(appPath);
      if (status.localNetworkUsage) return { appPath, status };
      if (status.compatible) fallback ??= { appPath, status };
    } catch {
      // The bundle may be unreadable, incomplete, or in the process of being replaced.
    }
  }

  return fallback ?? { status: unavailable(installed ? 'invalid-bundle' : 'not-installed', installed) };
}

export async function detectTransferApp() {
  const { status } = await findTransferApp();
  return status;
}

export async function openTransferApp() {
  const { appPath, status } = await findTransferApp();
  if (!appPath) return { ...status, opened: false };

  try {
    await requestOpenApp(appPath);
    return { ...status, opened: true };
  } catch {
    return { ...status, reason: 'open-failed', opened: false };
  }
}

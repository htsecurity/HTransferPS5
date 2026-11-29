import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { constants, createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { detectTransferApp } from './transfer.mjs';

const release = {
  url: 'https://github.com/earthonion/GarlicTransfer/releases/download/v0.4.5/GarlicTransfer-0.4.5-universal.dmg',
  size: 180158004,
  sha256: '9aa81e2d96fa3117e9acb059ca2e3719957067087e5e68379a066365d8f6b68f',
};
const assetHosts = new Set(['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com']);
const bundleName = 'GarlicTransfer.app';
const quarantineKey = 'com.apple.quarantine';
const commandEnv = { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'C' };
const exec = promisify(execFile);
const directoryFlags = constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW;

// Use inherited directory descriptors and RENAME_EXCL to publish atomically without overwriting.
const publishScript = `
ObjC.bindFunction('renameatx_np', ['int', ['int', 'char *', 'int', 'char *', 'unsigned int']]);
if ($.renameatx_np(4, 'GarlicTransfer.app', 3, 'GarlicTransfer.app', 4) !== 0) {
  throw new Error('Cannot publish app bundle');
}
`;

class InstallError extends Error {
  constructor(code, message, cause) {
    super(message, { cause });
    this.code = code;
  }
}

function run(command, args, options = {}) {
  return exec(command, args, { timeout: 30000, maxBuffer: 256 * 1024, env: commandEnv, ...options });
}

async function getReleaseResponse(url) {
  const signal = AbortSignal.timeout(5 * 60 * 1000);
  for (let redirects = 0; redirects <= 4; redirects++) {
    if (url.protocol !== 'https:' || !assetHosts.has(url.hostname) || url.port || url.username || url.password) {
      throw new Error('Unexpected release asset URL');
    }
    const response = await fetch(url, {
      redirect: 'manual',
      credentials: 'omit',
      headers: { 'Accept-Encoding': 'identity' },
      signal,
    });
    if (response.status === 200 && response.body) return response;

    await response.body?.cancel().catch(() => {});
    const location = response.headers.get('location');
    if (!location || ![301, 302, 303, 307, 308].includes(response.status)) {
      throw new Error('Unable to retrieve the release asset');
    }
    url = new URL(location, url);
  }
  throw new Error('Too many release asset redirects');
}

async function downloadRelease({ url, size, sha256 }, destination, onProgress) {
  try {
    const response = await getReleaseResponse(new URL(url));
    const declaredSize = response.headers.get('content-length');
    if (declaredSize !== null && declaredSize !== String(size)) {
      await response.body.cancel().catch(() => {});
      throw new Error('Unexpected release asset size');
    }

    const hash = createHash('sha256');
    let received = 0;
    const checksum = new Transform({
      transform(chunk, encoding, callback) {
        received += chunk.length;
        if (received > size) return callback(new Error('Release asset exceeds expected size'));
        hash.update(chunk);
        callback(null, chunk);
      },
    });
    await pipeline(response.body, checksum, createWriteStream(destination, { flags: 'wx', mode: 0o600 }));
    onProgress('verifying');
    if (received !== size || hash.digest('hex') !== sha256) throw new Error('Release asset failed verification');
  } catch (error) {
    throw new InstallError('DOWNLOAD_FAILED', 'The official GarlicTransfer disk image could not be downloaded and verified.', error);
  }
}

async function lstatIfPresent(filename) {
  try {
    return await fs.lstat(filename);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function sameDirectory(current, expected) {
  return current?.isDirectory() && current.dev === expected.dev && current.ino === expected.ino;
}

async function hasExistingInstall(applications) {
  if ((await detectTransferApp()).compatible) return true;

  const directory = await lstatIfPresent(applications);
  if (directory && (!directory.isDirectory() || await lstatIfPresent(path.join(applications, bundleName)))) {
    throw new InstallError('INSTALL_CONFLICT', 'The GarlicTransfer destination is already occupied.');
  }
  return false;
}

async function prepareBundle(scriptPath, workspace, diskImage) {
  const timestamp = Math.floor(Date.now() / 1000).toString(16);
  await run('/usr/bin/xattr', ['-w', quarantineKey, `0001;${timestamp};HTransferPS5;`, diskImage]);
  await run('/bin/bash', [scriptPath, diskImage], {
    cwd: workspace,
    env: { ...commandEnv, TMPDIR: path.dirname(workspace) },
    timeout: 3 * 60 * 1000,
  });

  const outputs = (await fs.readdir(workspace, { withFileTypes: true })).filter(
    entry => entry.isDirectory() && /^GarlicTransfer-prepared\.[a-zA-Z\d]+$/.test(entry.name),
  );
  if (outputs.length !== 1) throw new Error('No prepared GarlicTransfer bundle was found');
  const bundle = path.join(workspace, outputs[0].name, bundleName);
  if (!(await fs.lstat(bundle)).isDirectory()) throw new Error('The prepared bundle is invalid');

  return bundle;
}

async function publishBundle(applicationsHandle, stagingHandle) {
  const child = spawn('/usr/bin/osascript', ['-l', 'JavaScript', '-e', publishScript], {
    env: commandEnv,
    signal: AbortSignal.timeout(15000),
    stdio: ['ignore', 'ignore', 'ignore', applicationsHandle.fd, stagingHandle.fd],
  });
  const [status] = await once(child, 'close');
  if (status !== 0) throw new Error('Could not move the prepared bundle into Applications');
}

async function installPreparedBundle(prepared, applications, onProgress) {
  try {
    await fs.mkdir(applications, { mode: 0o755 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }

  const applicationsHandle = await fs.open(applications, directoryFlags);
  let staging;
  let stagingHandle;
  let stagingIdentity;
  try {
    const applicationsIdentity = await applicationsHandle.stat();
    staging = await fs.mkdtemp(path.join(applications, '.htransfer-install-'));
    stagingHandle = await fs.open(staging, directoryFlags);
    stagingIdentity = await stagingHandle.stat();

    const stagedBundle = path.join(staging, bundleName);
    await run('/usr/bin/ditto', ['--rsrc', '--extattr', '--qtn', '--acl', prepared, stagedBundle]);
    const bundleIdentity = await fs.lstat(stagedBundle);
    if (!bundleIdentity.isDirectory()) throw new Error('The staged bundle is invalid');

    const readQuarantine = async bundle => (await run('/usr/bin/xattr', ['-px', quarantineKey, bundle])).stdout.trim();
    const quarantine = await readQuarantine(prepared);
    if (!quarantine) throw new Error('The prepared app is missing quarantine metadata');
    // ditto can normalize the quarantine flags and clear its download provenance.
    await run('/usr/bin/xattr', ['-wx', quarantineKey, quarantine, stagedBundle]);
    if (quarantine !== await readQuarantine(stagedBundle)) {
      throw new Error('The staged app has lost its quarantine metadata');
    }

    onProgress('installing');
    if (!sameDirectory(await lstatIfPresent(applications), applicationsIdentity) ||
        !sameDirectory(await lstatIfPresent(staging), stagingIdentity) ||
        !sameDirectory(await lstatIfPresent(stagedBundle), bundleIdentity)) {
      throw new InstallError('INSTALL_CONFLICT', 'The GarlicTransfer destination changed during installation.');
    }

    try {
      await publishBundle(applicationsHandle, stagingHandle);
      return { installed: true, alreadyInstalled: false };
    } catch (error) {
      if (await hasExistingInstall(applications)) return { installed: true, alreadyInstalled: true };
      throw error;
    }
  } finally {
    if (stagingIdentity && sameDirectory(await lstatIfPresent(staging).catch(() => null), stagingIdentity)) {
      await fs.rm(staging, { recursive: true, force: true }).catch(() => {});
    }
    await stagingHandle?.close().catch(() => {});
    await applicationsHandle.close().catch(() => {});
  }
}

export function createGarlicTransferInstaller(asset) {
  const releaseAsset = { url: asset.url, size: asset.size, sha256: asset.sha256 };

  return async function installGarlicTransfer({ scriptPath, onProgress = () => {} } = {}) {
    if (os.platform() !== 'darwin') {
      throw new InstallError('UNSUPPORTED_PLATFORM', 'Automatic GarlicTransfer installation requires macOS.');
    }

    let workspace;
    try {
      onProgress('checking');
      const applications = path.join(await fs.realpath(os.homedir()), 'Applications');
      if (await hasExistingInstall(applications)) return { installed: true, alreadyInstalled: true };
      if (typeof scriptPath !== 'string' || !path.isAbsolute(scriptPath) || !(await lstatIfPresent(scriptPath))?.isFile()) {
        throw new Error('The bundled preparation script is unavailable');
      }

      workspace = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'htransfer-install-'));
      const diskImage = path.join(workspace, 'GarlicTransfer.dmg');
      onProgress('downloading');
      await downloadRelease(releaseAsset, diskImage, onProgress);
      onProgress('preparing');
      const prepared = await prepareBundle(scriptPath, workspace, diskImage);
      if (await hasExistingInstall(applications)) return { installed: true, alreadyInstalled: true };
      return await installPreparedBundle(prepared, applications, onProgress);
    } catch (error) {
      if (error instanceof InstallError) throw error;
      throw new InstallError('INSTALL_FAILED', 'The official GarlicTransfer app could not be prepared or installed.', error);
    } finally {
      if (workspace) await fs.rm(workspace, { recursive: true, force: true }).catch(() => {});
    }
  };
}

export const installGarlicTransfer = createGarlicTransferInstaller(release);

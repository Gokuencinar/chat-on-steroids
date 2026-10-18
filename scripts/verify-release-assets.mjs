import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';

/** The files release.yml publishes, in its SHA256SUMS.txt order. */
export const RELEASE_FILES = [
  'Chat-On-Steroids-Setup-x64.exe',
  'Chat-On-Steroids-Extension.zip',
  'Chat-On-Steroids-Native-Sources.tar.gz',
  'Actualizar-ChatOnSteroids.cmd',
  'Chat-On-Steroids-Firefox.xpi',
  'firefox-updates.json'
];
const EXTENSION = 'Chat-On-Steroids-Extension.zip';
const FIREFOX = 'Chat-On-Steroids-Firefox.xpi';
const FIREFOX_UPDATES = 'firefox-updates.json';
const FIREFOX_ID = 'companion@chatonsteroids.app';
const FORK_RELEASES = 'https://github.com/Gokuencinar/chat-on-steroids/releases';

function sha256(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(file).on('data', chunk => hash.update(chunk)).on('error', reject).on('end', () => resolve(hash.digest('hex')));
  });
}

/**
 * What a user downloads, checked after publishing: every file is there and matches the published
 * checksum, and the published extension package is the tagged version with its build stamp (#568, #572).
 * Returns the problems in plain sentences; an empty list means the release is sound.
 */
export async function verifyReleaseAssets({ dir, tag }) {
  const sumsFile = path.join(dir, 'SHA256SUMS.txt');
  if (!existsSync(sumsFile)) return ['SHA256SUMS.txt is missing from the release.'];
  const sums = new Map(readFileSync(sumsFile, 'utf8').split('\n').map(line => line.trim().split(/\s+\*?/)).filter(parts => parts.length === 2)
    .map(([hash, name]) => [name, hash.toLowerCase()]));
  const problems = [];
  for (const name of RELEASE_FILES) {
    const file = path.join(dir, name);
    if (!existsSync(file)) { problems.push(`${name} is missing from the release.`); continue; }
    if (!sums.has(name)) { problems.push(`${name} is not listed in SHA256SUMS.txt.`); continue; }
    if (await sha256(file) !== sums.get(name)) problems.push(`${name} does not match its SHA256SUMS.txt checksum.`);
  }
  const wanted = tag.replace(/^v/, '');
  const extension = path.join(dir, EXTENSION);
  let chromiumStamp = '';
  if (existsSync(extension)) {
    const entries = unzipSync(readFileSync(extension));
    const stamp = entries['build-stamp.txt'] ? strFromU8(entries['build-stamp.txt']).trim() : '';
    chromiumStamp = stamp;
    if (!stamp) problems.push(`${EXTENSION} is missing build-stamp.txt.`);
    const manifest = entries['manifest.json'] ? JSON.parse(strFromU8(entries['manifest.json'])) : null;
    const version = manifest?.version ?? null;
    if (version !== wanted) problems.push(`The extension in ${EXTENSION} is version ${version ?? 'unknown'}, not ${wanted}.`);
  }
  // Firefox installs what firefox-updates.json names, after checking its hash: both must be this tag's.
  const firefox = path.join(dir, FIREFOX);
  const updates = path.join(dir, FIREFOX_UPDATES);
  if (existsSync(firefox) && existsSync(updates)) {
    let manifest = null;
    let firefoxStamp = '';
    let hasSignatureMetadata = false;
    try {
      const entries = unzipSync(readFileSync(firefox));
      manifest = entries['manifest.json'] ? JSON.parse(strFromU8(entries['manifest.json'])) : null;
      firefoxStamp = entries['build-stamp.txt'] ? strFromU8(entries['build-stamp.txt']).trim() : '';
      // AMO publishes either its classic JAR signature or COSE metadata.
      // These markers detect accidentally publishing an unsigned ZIP; they are
      // not a cryptographic verification of Mozilla's signature (Firefox does that).
      const names = new Set(Object.keys(entries).map(name => name.toLowerCase()));
      hasSignatureMetadata =
        (names.has('meta-inf/mozilla.rsa') && names.has('meta-inf/mozilla.sf') && names.has('meta-inf/manifest.mf')) ||
        (names.has('meta-inf/cose.sig') && names.has('meta-inf/cose.manifest'));
    } catch { /* Report a malformed XPI without crashing the release-verification job. */ }
    const version = manifest?.version ?? null;
    if (version !== wanted) problems.push(`The add-on in ${FIREFOX} is version ${version ?? 'unknown'}, not ${wanted}.`);
    if (!firefoxStamp) problems.push(`${FIREFOX} is missing build-stamp.txt.`);
    else if (chromiumStamp && firefoxStamp !== chromiumStamp)
      problems.push(`${FIREFOX} does not match the Chromium extension's build stamp.`);
    if (!hasSignatureMetadata) problems.push(`${FIREFOX} has no Mozilla signature metadata.`);
    // A valid XPI can still silently update to upstream unless the signed
    // package's own update_url points to the fork's published update manifest.
    if (manifest && (manifest.browser_specific_settings?.gecko?.id !== FIREFOX_ID ||
        manifest.browser_specific_settings.gecko.update_url !== `${FORK_RELEASES}/latest/download/${FIREFOX_UPDATES}`))
      problems.push(`${FIREFOX} does not identify the fork add-on and its update URL.`);
    let offered = [];
    try { offered = JSON.parse(readFileSync(updates, 'utf8')).addons?.[FIREFOX_ID]?.updates ?? []; } catch { /* reported below */ }
    const hash = `sha256:${await sha256(firefox)}`;
    if (!Array.isArray(offered) || !offered.some(update => update.version === wanted && update.update_hash === hash &&
        update.update_link === `${FORK_RELEASES}/download/v${wanted}/${FIREFOX}`)) {
      problems.push(`${FIREFOX_UPDATES} does not offer ${FIREFOX} of ${tag} with its checksum.`);
    }
  }
  return problems;
}

async function main() {
  const [dir, tag, report] = process.argv.slice(2);
  if (!dir || !tag) throw new Error('Usage: node scripts/verify-release-assets.mjs <folder> <tag> [report.md]');
  const problems = await verifyReleaseAssets({ dir, tag });
  if (report) writeFileSync(report, problems.map(problem => `- ${problem}`).join('\n') + '\n');
  if (problems.length) {
    for (const problem of problems) console.error(problem);
    process.exitCode = 1;
  } else console.log(`${tag}: all ${RELEASE_FILES.length} files match SHA256SUMS.txt and the extension package is the tagged build.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();

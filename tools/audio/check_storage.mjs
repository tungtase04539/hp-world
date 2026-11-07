import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// lookup is deliberately independent of the filesystem and Git storage backend.
export function checkStorage(manifest, lookup) {
  const errors = [];
  for (const entry of manifest.entries) for (const tier of ['full', 'lite']) {
    const expected = entry[tier], actual = lookup(expected.path);
    const label = `${entry.id} ${tier} (${expected.path})`;
    if (!actual) { errors.push(`${label}: missing`); continue; }
    if (actual.bytes !== expected.bytes) errors.push(`${label}: bytes ${actual.bytes}, expected ${expected.bytes}`);
    if (actual.sha256 !== expected.sha256) errors.push(`${label}: sha256 ${actual.sha256}, expected ${expected.sha256}`);
  }
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length !== 2 || args[0] !== '--root' || !args[1] || args[1].startsWith('--')) {
    console.error('Usage: node tools/audio/check_storage.mjs --root <directory>'); process.exitCode = 1;
  } else {
    const root = path.resolve(args[1]);
    const manifest = JSON.parse(fs.readFileSync(new URL('../../content/audio/manifest.json', import.meta.url), 'utf8'));
    const lookup = relative => {
      const target = path.resolve(root, relative);
      if (!target.startsWith(root + path.sep)) return null;
      try {
        const bytes = fs.readFileSync(target);
        return { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
      } catch (error) {
        if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) return null;
        throw error;
      }
    };
    let count = 0;
    for (const kind of new Set(manifest.entries.map(entry => entry.kind))) {
      const entries = manifest.entries.filter(entry => entry.kind === kind);
      const errors = checkStorage({ entries }, lookup); count += errors.length;
      console.log(`Audio storage ${kind}: ${entries.length} entries, ${entries.length * 2} tier paths, ${errors.length} errors`);
      if (errors.length) console.error(errors.join('\n'));
    }
    console.log(`Audio storage: ${manifest.entries.length} entries at ${manifest.storageSha}; ${count} errors`);
    if (count) process.exitCode = 1;
  }
}

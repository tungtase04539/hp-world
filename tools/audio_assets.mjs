import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { assertProductionState, readApproval } from './audio_production_gate.mjs';
export function checkAudioAssets(root = new URL('../', import.meta.url)) {
  const file = new URL('content/audio/manifest.json', root);
  if (!fs.existsSync(file)) return { files: 0 };
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!/^[0-9a-f]{40}$/.test(catalog.storageSha)) throw Error('Invalid B3 audio storage SHA');
  assertProductionState(catalog, readApproval(root));
  let files = 0;
  for (const entry of catalog.entries) for (const variant of ['full','lite']) {
    const meta = entry[variant];
    if (!/^(assets|assets_lite)\/audio\/(music|voice|sfx|ambience)\/[a-z0-9_-]+\.ogg$/.test(meta.path)) throw Error('Unsafe audio path');
    const data = execFileSync('git', ['show', `${catalog.storageSha}:${meta.path}`], { cwd: root, maxBuffer: 8*1048576 });
    if (data.length !== meta.bytes || createHash('sha256').update(data).digest('hex') !== meta.sha256) throw Error(`Audio hash mismatch: ${meta.path}`);
    files++;
  }
  return { files, storageSha: catalog.storageSha };
}

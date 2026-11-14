// The unique insertion anchors below are intentionally confined to a disposable overlay.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const at = process.argv.indexOf('--out');
assert.ok(at >= 0 && process.argv[at + 1], 'use --out DIR');
const out = path.resolve(process.argv[at + 1]);
fs.mkdirSync(out, { recursive: true });
await import('../../../net/register.mjs');
const { lmTarget, lmBudget } = await import('../../../../js/lm/ds_baodai.js');
const overlay = fs.mkdtempSync(path.join(os.tmpdir(), 'm2l2-lm-overlay-'));
function insert(file, anchor, row) {
  const target = path.join(overlay, file), source = fs.readFileSync(target, 'utf8');
  assert.equal(source.split(anchor).length - 1, 1, 'unique anchor: ' + file);
  fs.writeFileSync(target, source.replace(anchor, anchor + '\n  ds_baodai: ' + JSON.stringify(row) + ','));
}
try {
  for (const dir of ['js', 'lib', 'tests/net']) fs.cpSync(path.join(ROOT, dir), path.join(overlay, dir), { recursive: true });
  // RGCLEAN3a registered tables accompany their copied source modules.
  for (const file of ['content/v2/ui/landmark_labels.json', 'content/v2/ui/npc_labels.json', 'content/v2/ui/world_labels.json']) {
    fs.mkdirSync(path.dirname(path.join(overlay, file)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, file), path.join(overlay, file));
  }
  // The existing default opera import reaches this one content module through i18n.
  // Copy it unchanged so eager imports remain real and cannot produce false errors.
  fs.mkdirSync(path.join(overlay, 'content/talent/group'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'content/talent/group/catalog.js'), path.join(overlay, 'content/talent/group/catalog.js'));
  fs.mkdirSync(path.join(overlay, 'tools'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'tools/lm_check.mjs'), path.join(overlay, 'tools/lm_check.mjs'));
  // This pinned checkout has no root package.json; give only the overlay an ESM manifest.
  if (fs.existsSync(path.join(ROOT, 'package.json'))) fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(overlay, 'package.json'));
  else fs.writeFileSync(path.join(overlay, 'package.json'), JSON.stringify({ private: true, type: 'module' }) + '\n');
  insert('js/lm/index.js', 'export const TARGETS = {', lmTarget);
  insert('js/lm/registry.js', 'export const LM_BUDGETS = Object.freeze({', lmBudget);
  const result = spawnSync(process.execPath, [path.join(overlay, 'tools/lm_check.mjs'), 'ds_baodai', '--both', '--json', path.join(out, 'lm_check.json')],
    { cwd: overlay, env: process.env, stdio: 'inherit', timeout: 540_000 });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally { fs.rmSync(overlay, { recursive: true, force: true }); }

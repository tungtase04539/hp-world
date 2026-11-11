import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const sampleRoot = fileURLToPath(new URL('./samples/', import.meta.url));
export const provenance = JSON.parse(fs.readFileSync(new URL('./samples.json', import.meta.url), 'utf8'));

// Intent, independent of parseAllowlist: 33 captured permissions, one captured
// reference-only specimen, 167 simple permissions and 119 reference-only specs.
export function createInventory(dir) {
  assert.equal(provenance.samples.length, 34);
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const { name } of provenance.samples) {
    fs.copyFileSync(path.join(sampleRoot, name), path.join(dir, name));
    files.push(name);
  }
  const tick = String.fromCharCode(96);
  for (let i = 0; i < 167; i++) {
    const name = 'KNOWN_' + String(i).padStart(3, '0') + '.md';
    fs.writeFileSync(path.join(dir, name), '## Files\n- May edit: ' + tick + 'js/nx87/' + i + '.js' + tick + '\n## Read only\n- js/denied.js\n');
    files.push(name);
  }
  const unknown = ['INFRA_OVERLAP.md'];
  for (let i = 0; i < 119; i++) {
    const name = 'UNKNOWN_' + String(i).padStart(3, '0') + '.md';
    fs.writeFileSync(path.join(dir, name), '# Reference only\nRead js/nx87/' + i + '.js\nREQUIRES: js/denied.js :: input\n');
    files.push(name);
    unknown.push(name);
  }
  fs.mkdirSync(path.join(dir, 'wt', 'unrelated'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'wt', 'unrelated', 'TRAP.md'), '## Files\n- js/nested-trap.js\n');
  fs.writeFileSync(path.join(dir, 'ignored.txt'), '## Files\n- js/sibling-trap.js\n');
  fs.writeFileSync(path.join(dir, 'ignored.json'), '{"reference":"js/sibling-trap.js"}\n');
  return { total: 320, parsed: 200, unknown: unknown.sort(), files: files.sort() };
}

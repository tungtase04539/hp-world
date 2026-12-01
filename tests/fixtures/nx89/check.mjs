import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { loadConsumer } from './consumer.mjs';
import { cases } from './contracts.mjs';
const args = process.argv.slice(2), get = (key) => args[args.indexOf(key) + 1];
assert.ok(args.includes('--source') && args.includes('--out'));
const rows = [], source = path.resolve(get('--source'));
for (const [name, run] of cases) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx89-check-'));
  try {
    const { M, sourceHash, seamHash, loadedHash } = await loadConsumer(source, root);
    await run(M, root); rows.push({ name, pass: true, sourceHash, seamHash, loadedHash });
  } catch (e) { rows.push({ name, pass: false, error: e.stack }); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}
const pass = rows.every((r) => r.pass);
fs.writeFileSync(get('--out'), JSON.stringify({ source, pass, rows }, null, 2) + '\n');
process.exitCode = pass ? 0 : 1;

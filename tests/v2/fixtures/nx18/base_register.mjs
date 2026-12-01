// Read-only pinned production overlay, restricted to NX18's five consumers.
// Candidate tests/fixtures and unchanged dependencies stay in this worktree.
import { register } from 'node:module';
import { syncBuiltinESMExports } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
register('./base_loader.mjs', import.meta.url);
const root = new URL('../../../../', import.meta.url);
const files = ['stevedore', 'crane', 'pilot', 'welder', 'truck'].map(n => `js/jobs4/port/${n}_props.js`);
const paths = new Map(files.map(file => [path.resolve(fileURLToPath(root), file), file]));
const source = (input, options) => {
  const absolute = input instanceof URL ? fileURLToPath(input) : typeof input === 'string' ? path.resolve(input) : null;
  const file = paths.get(absolute); if (!file) return null;
  const value = execFileSync('git', ['show', `3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31:${file}`],
    { cwd: fileURLToPath(root), timeout: 10000, maxBuffer: 1 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
  const encoding = typeof options === 'string' ? options : options?.encoding;
  return encoding ? value.toString(encoding) : value;
};
// Source-reading guards must also see pinned bytes, not candidate source text.
const readSync = fs.readFileSync, readAsync = fs.promises.readFile;
fs.readFileSync = (file, options) => source(file, options) ?? readSync(file, options);
fs.promises.readFile = async (file, options) => source(file, options) ?? readAsync(file, options);
syncBuiltinESMExports();

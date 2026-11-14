import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { after } from 'node:test';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const temporary = [];
after(() => { for (const dir of temporary) fs.rmSync(dir, { recursive: true, force: true }); });
export const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
export const writeJson = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
export const nqPack = () => readJson(path.join(ROOT, 'content/schoolpacks/thpt_ngo_quyen/pack.json'));
export function workspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-test-'));
  temporary.push(dir);
  fs.mkdirSync(path.join(dir, 'content'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'content/schoolpacks'), path.join(dir, 'content/schoolpacks'), { recursive: true });
  return dir;
}
export function run(tool, args, root) {
  const result = spawnSync(process.execPath, [path.join(ROOT, 'tools/schoolpack', tool + '.mjs'), ...args, ...(root ? ['--root', root] : [])], {
    cwd: ROOT, encoding: 'utf8', timeout: 180000,
  });
  if (result.error) throw result.error;
  return { ...result, output: result.stdout + result.stderr };
}
export function fill(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) fill(full);
    else if (/\.(json|md)$/.test(e.name)) fs.writeFileSync(full, fs.readFileSync(full, 'utf8').replaceAll('TODO', 'Mẫu'));
  }
}

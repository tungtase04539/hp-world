// Run the unmodified lm_check.mjs against a disposable, unshipped registration.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2), outArg = args[args.indexOf('--out') + 1];
if (!args.includes('--out') || !outArg) throw Error('Use --out <external directory>');
const out = path.resolve(outArg);
await fs.mkdir(out, { recursive: true });
const realOut = await fs.realpath(out), realRoot = await fs.realpath(ROOT);
if (realOut === realRoot || realOut.startsWith(realRoot + path.sep)) throw Error('Overlay must be outside the repository');
const overlay = path.join(realOut, 'overlay');
await fs.mkdir(overlay); // Do not reuse or delete an existing directory.
let code = 1;
try {
  for (const name of ['js', 'lib', 'tests/net', 'tools/lm_check.mjs', 'content/talent/group/catalog.js']) {
    const dest = path.join(overlay, name); await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.cp(path.join(ROOT, name), dest, { recursive: true });
  }
  let packageSource = 'copied';
  try { await fs.copyFile(path.join(ROOT, 'package.json'), path.join(overlay, 'package.json')); }
  catch (e) {
    if (e.code !== 'ENOENT') throw e;
    // This native checkout uses Node's ESM detection and has no root package.
    await fs.writeFile(path.join(overlay, 'package.json'), '{"type":"module"}\n');
    packageSource = 'base has no package.json; overlay-only ESM descriptor';
  }
  const sheet = JSON.parse(await fs.readFile(path.join(ROOT, 'docs/v2/design/D9/data/landmarks.json'), 'utf8'));
  const find = x => x?.id === 'ds_lm_tuonglong' ? x : x && typeof x === 'object' ? Object.values(x).map(find).find(Boolean) : undefined;
  const title = find(sheet)?.name?.vi;
  if (!title) throw Error('Missing sheet title');
  const anchors = [];
  async function insert(file, anchor, addition, prefix = '') {
    let source = await fs.readFile(path.join(overlay, file), 'utf8');
    const count = source.split(anchor).length - 1; anchors.push({ file, anchor, count });
    if (count !== 1) throw Error('Expected exactly one anchor in ' + file);
    source = prefix + source.replace(anchor, anchor + addition);
    await fs.writeFile(path.join(overlay, file), source);
  }
  await insert('js/lm/index.js', 'export const TARGETS = {',
    "\n  ds_tuonglong: { key: 'tuonglong', title: " + JSON.stringify(title) + ', legacy: {}, site: DS_LM.site },',
    "import { DS_LM } from './ds_tuonglong.js';\n");
  await insert('js/lm/registry.js', 'export const LM_BUDGETS = Object.freeze({',
    '\n  ds_tuonglong: { 3: 30000, 1: 10000, calls: 5 },');
  await fs.writeFile(path.join(out, 'overlay-evidence.json'), JSON.stringify({ packageSource, anchors, command:
    ['node', path.join(overlay, 'tools/lm_check.mjs'), 'ds_tuonglong', '--both', '--json', path.join(out, 'lm_check.json')] }, null, 2) + '\n');
  const r = spawnSync(process.execPath, [path.join(overlay, 'tools/lm_check.mjs'), 'ds_tuonglong', '--both', '--json', path.join(out, 'lm_check.json')],
    { cwd: overlay, stdio: 'inherit', timeout: 850000 });
  if (r.error) console.error(r.error.message);
  code = r.status ?? 1;
} finally {
  await fs.rm(overlay, { recursive: true, force: true });
}
process.exitCode = code;

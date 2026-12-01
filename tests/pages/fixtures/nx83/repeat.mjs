import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {runTest, ROOT, regression, regressionNames, originals} from './nx83_lifetime.mjs';

const argv = process.argv.slice(2);
const get = (key, fallback) => argv.includes(key) ? argv[argv.indexOf(key) + 1] : fallback;
const isolated = +get('--isolated', '10'), contended = +get('--contended', '10');
if (!Number.isInteger(isolated) || !Number.isInteger(contended) || isolated !== 10 || contended !== 10) throw new Error('NX83 requires exactly 10 runs per mode');
const out = path.resolve(get('--out', '/work/evidence/nxse/repeats.json'));
const evidence = out.slice(0, -path.extname(out).length) + '-logs'; fs.mkdirSync(evidence, {recursive: true});
const files = [regression, ...Object.keys(originals), ...fs.readdirSync(new URL('./', import.meta.url)).map(n => 'tests/pages/fixtures/nx83/' + n),
  'tests/helpers/env_gate.mjs', 'tools/build_pages.mjs', 'tools/ci_brand_grep.mjs', 'tools/data/brand_grep_allow.json'].sort();
files.push('tests/fixtures/j13a_standing_adapter.mjs'); files.sort();
const hashes = () => Object.fromEntries(files.map(file => [file, createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex')]));
const frozen = hashes(), digest = createHash('sha256').update(JSON.stringify(frozen)).digest('hex');
fs.writeFileSync(path.join(evidence, 'frozen.json'), JSON.stringify({digest, files: frozen}, null, 2) + '\n');
const result = {digest, startedAt: new Date().toISOString(), files: frozen, rows: [], ok: false};
const save = () => fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
save();
for (const [mode, count] of [['isolated', isolated], ['contended', contended]]) {
  for (let iteration = 1; iteration <= count; iteration++) {
    if (JSON.stringify(hashes()) !== JSON.stringify(frozen)) throw new Error('NX83 source hashes changed during matrix');
    const dir = path.join(evidence, `${mode}-${String(iteration).padStart(2, '0')}`);
    process.env.NX83_DIGEST = digest; process.env.NX83_ITERATION = String(iteration);
    const row = await runTest(regression, regressionNames, {evidence: path.join(dir, 'regression'), mode, observe: false,
      env: {NX83_EVIDENCE_DIR: path.join(dir, 'consumers'), NX83_RUN_MODE: mode, NX83_DIGEST: digest, NX83_ITERATION: String(iteration)}});
    result.rows.push(row);
    const inventory = path.join(dir, 'consumers', 'originals-complete.json');
    if (fs.existsSync(inventory)) {
      const children = JSON.parse(fs.readFileSync(inventory, 'utf8'));
      if (children.length !== Object.keys(originals).length) row.issues.push('missing complete original child');
      for (const child of children) {
        result.rows.push(child);
        if (!child.ok || child.mode !== mode || child.iteration !== String(iteration) || child.digest !== digest) row.issues.push('original child failure/revision mismatch');
      }
    } else row.issues.push('missing original child inventory');
    row.ok = row.ok && row.issues.length === 0;
    save();
    process.stdout.write(JSON.stringify({file: regression, mode, iteration, digest, ok: row.ok, code: row.code, signal: row.signal, ms: row.durationMs}) + '\n');
    if (!row.ok) { process.exitCode = 1; break; }
  }
  if (process.exitCode) break;
}
result.finishedAt = new Date().toISOString();
result.hashesUnchanged = JSON.stringify(hashes()) === JSON.stringify(frozen);
result.ok = result.hashesUnchanged && result.rows.length === 60 && result.rows.every(r => r.ok && r.digest === digest) &&
  [regression, ...Object.keys(originals)].every(file => ['isolated', 'contended'].every(mode => result.rows.filter(r => r.file === file && r.mode === mode).length === 10));
save();
if (!result.ok) process.exitCode = 1;

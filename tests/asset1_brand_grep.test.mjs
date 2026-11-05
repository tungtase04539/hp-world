import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import * as gate from '../tools/ci_brand_grep.mjs';
await import('./net/register.mjs');
const root = fileURLToPath(new URL('../', import.meta.url));
const empty = {version: 1, hits: []};
const fixture = t => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asset1-brand-')); fs.mkdirSync(path.join(dir, 'js')); t.after(() => fs.rmSync(dir, {recursive: true, force: true})); return dir; };
const scan = (dir, allowlist = [], baseline = empty) => gate.scanBrands(dir, {allowlist, baseline});

test('distinctive names, real short brand spellings and title-case sign names remain blocked', t => {
  const dir = fixture(t);
  const cases = ["const s='BIDV'", 'const s="Shell"', "const s='SHELL'", "const s='Bamboo Airways'", "const s='ACB'", '// VIB', "const s='LG'", '// ILA', 'const BIDV_RED=1', 'const vpbank_dbp=1', 'const r=/SAMSUNG["\']/'];
  for (const code of cases) { fs.writeFileSync(path.join(dir, 'js/sign.js'), code); assert.ok(scan(dir).hits.length, code); }
});
test('identifiers, ordinary prose and encoded data do not become brand names', t => {
  const dir = fixture(t);
  const code = ['const colA=0,tpB=1,ghN=2,AcB=3,lg=4,LEAF_SHARP=5;', 'const shader=`#ifdef HP_SHARP\nfloat sharp;`;', "const s=['Seven stamps: a postcard','Seven-stop itinerary','Bamboo rod','bamboo pole','sharp.','citizen','-apple-system','64 MB texture budget'];", 'const vibrate=()=>0;', "const data='" + 'a'.repeat(147) + '+VCB/' + 'a'.repeat(148) + "';"].join('\n');
  fs.writeFileSync(path.join(dir, 'js/collisions.js'), code);
  assert.deepEqual(scan(dir).hits, []);
});
test('lexer keeps regex quotes opaque and traverses nested template expressions', () => {
  assert.equal(typeof gate.contextHits, 'function');
  const code = 'const r=/["\'`/]/g; const x=`HP_SHARP ${`ok ${"BIDV"}`} ${/"/.test(x)}`; // VIB';
  const result = gate.contextHits(code, gate.brandHits);
  assert.equal(result.state, 'code');
  assert.deepEqual(result.hits.map(h => h.token), ['BIDV', 'VIB']);
});
test('every runtime JS file ends in code context without a lexer error', () => {
  assert.equal(typeof gate.lexJavaScript, 'function');
  for (const file of fs.readdirSync(path.join(root, 'js'), {recursive: true}).filter(f => f.endsWith('.js'))) {
    assert.equal(gate.lexJavaScript(fs.readFileSync(path.join(root, 'js', file), 'utf8')).state, 'code', file);
  }
});
test('allowlist rejects sign producers, mixed-file wildcards, unknown categories and missing fields', () => {
  assert.equal(typeof gate.validateAllowlist, 'function');
  const entry = {file: 'js/device.js', token: 'iPhone', category: 'platform', reason: 'UA detection', line_sha256: 'a'.repeat(64)};
  for (const file of ['js/world.js', 'js/shopsigns.js', 'js/lm/opera.js']) assert.throws(() => gate.validateAllowlist([{...entry, file}]), /Forbidden/);
  assert.throws(() => gate.validateAllowlist([{...entry, line_sha256: undefined}]), /Mixed file/);
  assert.throws(() => gate.validateAllowlist([{...entry, category: 'anything'}]), /category/);
  for (const key of ['file', 'token', 'category', 'reason']) { const e = {...entry}; delete e[key]; assert.throws(() => gate.validateAllowlist([e]), /requires/); }
});
test('line-pinned exemption is stale after an edit and never covers a second line', t => {
  const dir = fixture(t), text = 'const ua=/iPhone/;';
  assert.equal(typeof gate.lineHash, 'function');
  const entry = {file: 'js/device.js', token: 'iPhone', category: 'platform', reason: 'UA detection', line_sha256: gate.lineHash(text)};
  const target = path.join(dir, entry.file);
  fs.writeFileSync(target, text); assert.deepEqual(scan(dir, [entry]).hits, []); assert.deepEqual(scan(dir, [entry]).stale, []);
  fs.appendFileSync(target, '\nconst sign="iPhone";'); assert.equal(scan(dir, [entry]).hits.length, 1);
  fs.writeFileSync(target, text + ' // changed'); assert.equal(scan(dir, [entry]).stale.length, 1);
  fs.unlinkSync(target); assert.deepEqual(scan(dir, [entry]).stale, []);
});
test('retired baseline rejects every entry, including the former A6 exception', t => {
  const dir = fixture(t);
  assert.throws(() => scan(dir, [], {version: 1, hits: [{file: 'js/world.js', text: 'anything', reason: 'cho A6'}]}), /zero entries/);
});
test('CLI with a partial root ignores absent allowed files but still reports new sign text', t => {
  const dir = fixture(t), tool = path.join(root, 'tools/ci_brand_grep.mjs');
  fs.writeFileSync(path.join(dir, 'js/example.js'), 'const colA=1;');
  const run = () => spawnSync(process.execPath, [tool, '--root', dir], {encoding: 'utf8'});
  assert.equal(run().status, 0);
  fs.appendFileSync(path.join(dir, 'js/example.js'), '\nconst sign="BIDV";'); const result = run();
  assert.equal(result.status, 1); assert.match(result.stderr, /BIDV/);
});

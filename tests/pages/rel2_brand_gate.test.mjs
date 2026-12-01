import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {planBuild} from '../../tools/build_pages.mjs';
import {brandHits, contextHits, lineHash} from '../../tools/ci_brand_grep.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ALLOW = 'tools/data/brand_grep_allow.json';
// Read a neutral device/platform token at runtime; never copy a business name
// into a committed regression fixture. Check it against the detector itself.
const token = JSON.parse(fs.readFileSync(path.join(ROOT, ALLOW), 'utf8'))
  .filter(e => e.category === 'platform').map(e => e.token.toUpperCase())
  .find(value => /^[A-Z]{4,}$/.test(value) && brandHits(value).some(h => h.text.toUpperCase() === value));
assert.ok(token, 'the detector must recognize the runtime-selected platform token');
const source = `export const sign = ${JSON.stringify(token)};`;
const allowEntry = (file = 'js/x.js', line = source) => ({file, token, category: 'platform',
  reason: 'Neutral platform name in this fixture UI help line only', line_sha256: lineHash(line)});

function fixture(t) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'rel2-brand-'));
  t.after(() => fs.rmSync(repo, {recursive: true, force: true}));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
  const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true}); fs.writeFileSync(path.join(repo, file), text); };
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'fixture'); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'test'); git('config', 'user.email', 'test@example.invalid');
  write('storage.txt', 'empty storage fixture\n'); const storage = commit();
  write('tools/pages_manifest.json', JSON.stringify({include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}]}));
  write('index.html', '<!doctype html><script type="module" src="js/x.js"></script>');
  write('js/assets.js', `const ASSETS_SHA = '${storage}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  write('js/glbparts.js', 'export const GLB_PART_BYTES = 1000;');
  write('js/world.js', 'export const W = 0;'); write('js/vehicles.js', 'export const V = 0;');
  write('js/x.js', source); write(ALLOW, '[]');
  commit();
  return {repo, write, commit, head: () => git('rev-parse', 'HEAD'), plan: (rev = 'HEAD') => planBuild({repo, commit: rev})};
}
const brandErrors = plan => plan.errors.filter(e => e.startsWith('brand: '));
const hasHit = (plan, file = 'js/x.js', line = 1) => brandErrors(plan).includes(`brand: ${file}:${line}: ${token}`);

test('REL2 brand: a committed shipped sign literal is refused with file, line and token', t => {
  const f = fixture(t), p = f.plan();
  assert.ok(hasHit(p), 'brand: shipped sign literal must be refused');
});

test('REL2 brand: a platform line hash allows only that exact line', t => {
  const f = fixture(t);
  f.write(ALLOW, JSON.stringify([allowEntry()])); f.commit();
  assert.deepEqual(f.plan().errors, [], 'the exact platform help line is allowed');
  f.write('js/x.js', source + `\nexport const another = ${JSON.stringify(token)};`); f.commit();
  assert.ok(hasHit(f.plan(), 'js/x.js', 2), 'brand: the allow entry must not cover a second line');
  f.write('js/x.js', source + ' // edited'); f.commit();
  const stale = f.plan();
  assert.ok(hasHit(stale), 'brand: editing a pinned line must restore the refusal');
  assert.ok(brandErrors(stale).some(e => /stale allowlist entry/.test(e)), 'brand: stale pins must be refused');
});

for (const file of ['js/shopsigns.js', 'js/world.js', 'js/lm/example.js']) {
  test(`REL2 brand: allow entries for sign producer ${file} are refused`, t => {
    const f = fixture(t);
    f.write(ALLOW, JSON.stringify([allowEntry(file)])); f.commit();
    assert.ok(brandErrors(f.plan()).some(e => e.includes('Forbidden allowlist file: ' + file)), 'brand: sign producers must never get an exception');
  });
}

test('REL2 brand: allowlist and source both come from the selected commit', t => {
  const f = fixture(t), before = f.head();
  f.write(ALLOW, JSON.stringify([allowEntry()]));
  f.write('js/x.js', 'export const sign = "ordinary help";');
  assert.ok(hasHit(f.plan(before)), 'brand: dirty allowlist and clean working source must not hide committed text');
  f.write('js/x.js', source); const allowed = f.commit();
  f.write(ALLOW, '[]');
  f.write('js/x.js', source + `\nexport const changed = ${JSON.stringify(token)};`);
  assert.deepEqual(f.plan(allowed).errors, [], 'dirty source/allowlist must not affect an allowed committed snapshot');
  assert.ok(hasHit(f.plan(before)), 'an older commit must retain its own refusal');
});

test('REL2 brand: scan original committed comments, but only selected runtime files', t => {
  const f = fixture(t);
  f.write('js/x.js', `export const value = 1; // ${token}`); f.commit();
  const p = f.plan();
  assert.ok(!p.plan.find(e => e.path === 'js/x.js').content.includes(token), 'releaseText removed the comment');
  assert.ok(hasHit(p), 'brand: original committed source must still be scanned');
  f.write('tools/pages_manifest.json', JSON.stringify({include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}], exclude: [{glob: 'js/x.js'}]}));
  f.write('index.html', '<!doctype html><title>fixture</title>'); f.commit();
  assert.deepEqual(f.plan().errors, [], 'a file excluded from the release is not scanned');
});

test('REL2 brand: malformed allowlists and nonempty retired baselines fail closed', t => {
  const f = fixture(t);
  f.write('js/x.js', 'export const value = 1;');
  f.write(ALLOW, JSON.stringify([{...allowEntry(), reason: ''}])); f.commit();
  assert.ok(brandErrors(f.plan()).some(e => /Allowlist requires/.test(e)), 'brand: malformed allowlists must refuse the build');
  f.write(ALLOW, '[]');
  f.write('tools/data/brand_grep_baseline.json', JSON.stringify({version: 1, hits: [{file: 'js/x.js'}]})); f.commit();
  assert.ok(brandErrors(f.plan()).some(e => /Retired baseline must contain zero entries/.test(e)));
});

test('REL2 brand: benchmark device detection has one exact platform-line exception', () => {
  const file = 'js/gfx/bench.js';
  const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n').filter(line => line.includes('const platform='));
  assert.equal(lines.length, 1);
  const tokens = [...new Set(contextHits(lines[0], brandHits).hits.map(hit => hit.token.toLowerCase()))];
  assert.equal(tokens.length, 1, 'derive the exception token from the detector and the actual platform line');
  const entries = JSON.parse(fs.readFileSync(path.join(ROOT, ALLOW), 'utf8')).filter(e => e.file === file);
  assert.equal(entries.length, 1, 'brand: the newly merged benchmark platform line needs one exact exception');
  assert.equal(entries[0].token.toLowerCase(), tokens[0]);
  assert.equal(entries[0].category, 'platform');
  assert.equal(entries[0].line_sha256, lineHash(lines[0]));
  assert.ok(entries[0].reason.trim());
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {checkContent, compileRules, PROVENANCE, releaseText, signFindings, signLikeLiterals, isPathData, normSign, selectFiles, checkRefs, planBuild} from '../../tools/build_pages.mjs';
import * as pages from '../../tools/build_pages.mjs';
import {checkReleaseAssetRefs} from '../../tools/release_asset_refs.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const MANIFEST = JSON.parse(read('tools/pages_manifest.json'));

test('REL2 R1: facade provenance is owner-recorded and passes the shipped-content guard', () => {
  const file = 'assets/facades/manifest.json', source = read(file);
  const shipped = releaseText(file, source);
  assert.deepEqual(checkContent(file, shipped.check, compileRules(MANIFEST)).errors, [], 'R1: shipped facade provenance must pass checkContent');
  assert.doesNotMatch(shipped.out, PROVENANCE);
  const {provenance} = JSON.parse(shipped.out);
  assert.equal(provenance.mapImageryInputs, false);
  assert.ok(!Object.hasOwn(provenance, 'googleInputs'));
  for (const key of ['tool', 'terms', 'inputs']) assert.ok(typeof provenance[key] === 'string' && provenance[key].trim(), key);
  assert.equal(provenance.status, 'ghi nguồn: chủ dự án 04/11/2026');
  assert.doesNotMatch(read('tools/facade_repack.mjs'), /googleInputs/);
});

const scopedTargets = new Map([
  ['js/act3d/textures.js', ['R3', 1]],
  ['js/guide.js', ['R4', 2]],
  ['js/act3d/chess-pieces.js', ['OTHER ACT1F', 2]],
]);
for (const [file, [item, count]] of scopedTargets) {
  test(`REL2 ${item}: only exact non-sign literals in ${file} are allowed`, () => {
    const source = read(file), shipped = releaseText(file, source).check;
    assert.deepEqual(signFindings(file, source, compileRules(MANIFEST), shipped).fresh, [], `${item}: non-sign data needs an exact path-scoped exception`);
    const entries = MANIFEST.signTextAllowed.filter(e => e?.path === file);
    assert.equal(entries.length, count, `${item}: exact number of scoped entries`);
    for (const entry of entries) {
      assert.ok(entry.reason.trim(), 'every exception has a reason');
      const occurrences = source.split('\n').flatMap((line, index) => signLikeLiterals(line)
        .filter(text => text === normSign(entry.text)).map(() => ({line, number: index + 1})));
      assert.equal(occurrences.length, 1, `${file}: ${entry.text} must match exactly one literal on one line`);
      if (file === 'js/guide.js') assert.ok(occurrences[0].line.includes('const cc0='), 'R4: both exceptions belong to the CC0 credits line');
    }
  });
}

test('REL2 scoped sign exceptions never allow the same literal in another file', () => {
  const rules = compileRules(MANIFEST);
  const entries = MANIFEST.signTextAllowed.filter(e => e && typeof e === 'object');
  assert.equal(entries.filter(e => ['js/act3d/textures.js', 'js/guide.js'].includes(e.path)).length, 3);
  for (const entry of entries) {
    if (isPathData(entry.text)) continue;
    const source = `export const value = ${JSON.stringify(entry.text)};`;
    assert.ok(signFindings('js/x.js', source, rules, releaseText('js/x.js', source).check).fresh.length, `${entry.path}: exception must not leak into js/x.js`);
  }
  assert.deepEqual(signFindings('js/x.js', "const label='100 CC0 SFX';", rules).fresh, ['100 CC0 SFX']);
  assert.deepEqual(signFindings('js/guide.js', "drawSign('100 CC0 SFX');", rules).fresh, []);
  assert.deepEqual(signFindings('js/guide.js', "drawSign('100 cc0 sfx');", rules).fresh, ['100 cc0 sfx'], 'scoped entries must not inherit uppercase matching from legacy global strings');
});

test('REL2 scoped sign entries reject missing fields, non-exact paths and shop-sign producers', () => {
  const base = {include: [{glob: 'js/**/*.js'}]}, entry = {path: 'js/data.js', text: 'REL2 TEST LABEL', reason: 'test-only data'};
  const compile = value => compileRules({...base, signTextAllowed: [value]});
  for (const key of ['path', 'text', 'reason']) {
    const missing = {...entry}; delete missing[key];
    assert.throws(() => compile(missing), /signTextAllowed/, key);
    assert.throws(() => compile({...entry, [key]: '  '}), /signTextAllowed/, key);
  }
  for (const file of ['js/world.js', 'js/shopsigns.js', 'js/lm/opera.js', 'JS/WORLD.JS', 'js/*.js', '../js/data.js', 'js/../js/data.js', '/js/data.js']) {
    assert.throws(() => compile({...entry, path: file}), /signTextAllowed/, file);
  }
});

test('REL2 preserves legacy global signs except the approved SENS1 retirements', () => {
  const strings = MANIFEST.signTextAllowed.filter(e => typeof e === 'string');
  // SENS1 owner decision: retire these exact unit names and allow two generic
  // signs. Reconstruct the immutable REL2 pin to preserve every other byte/order.
  const retired = [
    [24, 'BAN CHỈ HUY QUÂN SỰ QUẬN LÊ CHÂN'],
    [48, 'BỘ TƯ LỆNH — CÔNG TY HÀNG HẢI'],
    [69, 'CHI CỤC KIỂM ĐỊNH HẢI QUAN 2'],
    [86, 'CÔNG AN THÀNH PHỐ HẢI PHÒNG'],
    [105, 'CỬA HÀNG XĂNG DẦU — BỘ TƯ LỆNH'],
    [110, 'DOANH TRẠI QUÂN ĐỘI NHÂN DÂN VIỆT NAM'],
    [168, 'KHU TẬP THỂ QUÂN ĐỘI — NGÕ 126A HẠ LÝ'],
    [198, 'NHÀ KHÁCH HẢI QUÂN'],
    [199, 'NHÀ KHÁCH QUÂN KHU 3'],
    [202, 'NHÀ MÁY X46'],
    [203, 'NHÀ MÁY X46 - HẢI QUÂN'],
    [237, 'QUÂN CHỦNG HẢI QUÂN'],
  ];
  const generic = ['NHÀ KHÁCH', 'TRỤ SỞ CƠ QUAN'];
  // RGCLEAN3a Task 4 / RF Q2 decision: only these four appended phrases are approved.
  const q2 = ['Lịch diễn', 'Đêm nhạc', 'Tạm đóng', 'Giai điệu phố cảng'];
  for (const [, text] of retired) assert.ok(!strings.includes(text), text);
  for (const text of generic) assert.ok(strings.includes(text), text);
  for (const text of q2) assert.equal(strings.filter(value => value === text).length, 1, text);
  assert.deepEqual(strings.slice(-q2.length), q2);
  assert.equal(strings.length, 510 - retired.length + generic.length + q2.length);
  const restored = strings.filter(text => !generic.includes(text) && !q2.includes(text));
  for (const [index, text] of retired) restored.splice(index, 0, text);
  assert.equal(createHash('sha256').update(JSON.stringify(restored)).digest('hex'), 'd5d805f0b43d5bfee9b7b3364cf2b16b0eb62f9f8b5787963f996069f05e803f');
  const text = 'REL2 TEST LABEL', source = `const label=${JSON.stringify(text)};`;
  const base = {include: [{glob: 'js/**/*.js'}]};
  assert.ok(signFindings('js/x.js', source, compileRules(base)).fresh.length);
  for (const file of ['js/x.js', 'js/y.js']) assert.deepEqual(signFindings(file, source, compileRules({...base, signTextAllowed: [text]})).fresh, []);
  assert.deepEqual(signFindings('js/x.js', "drawSign('rel2 test label');", compileRules({...base, signTextAllowed: [text]})).fresh, [], 'legacy global sign-call case handling stays unchanged');
});

// os.devNull (\\.\nul) is not a usable git config path on Windows: use an empty file there.
let emptyGitConfig = os.devNull;
if (process.platform === 'win32') {
  const dir = fs.mkdtempSync(path.join(path.resolve(os.tmpdir()), 'rel2-gitcfg-'));
  emptyGitConfig = path.join(dir, 'empty.gitconfig'); fs.writeFileSync(emptyGitConfig, '');
  process.on('exit', () => fs.rmSync(dir, {recursive: true, force: true}));
}
function fixtureGitEnv() {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  return Object.assign(env, {GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: emptyGitConfig, GIT_CONFIG_SYSTEM: emptyGitConfig, GIT_TERMINAL_PROMPT: '0'});
}
const tracked = execFileSync('git', ['-C', ROOT, 'ls-files', '-z'], {env: fixtureGitEnv(), timeout: 30_000, killSignal: 'SIGKILL', encoding: 'utf8', maxBuffer: 16 * 1024 * 1024}).split('\0').filter(Boolean);
const selected = new Set(selectFiles(tracked, compileRules(MANIFEST)).files);
const fishFile = 'js/hobby/fish_world.js', fishSource = read(fishFile);
const fishIcons = [...new Set([...fishSource.matchAll(/['"](ic-[a-z-]+-24\.svg)['"]/g)].map(m => 'assets/uikit/activities/icons/' + m[1]))];
const selectedAsset = file => {
  assert.ok(tracked.includes(file) && fs.existsSync(path.join(ROOT, file)), file + ': runtime asset must exist in the tracked tree');
  assert.ok(selected.has(file), file + ': runtime asset must be selected for release');
};

test('REL2 R5: the float icon and all concatenated fishing icons ship', () => {
  selectedAsset('assets/uikit/activities/icons/ic-phao-can-24.svg');
  assert.ok(fishIcons.length >= 3, 'read the three runtime icon choices from fish_world.js');
  for (const file of fishIcons) selectedAsset(file);
  const include = MANIFEST.include.find(e => e.glob === 'assets/uikit/activities/icons/*.svg');
  assert.ok(include?.why.includes('assets/uikit/activities/PROVENANCE.md'));
});

test('REL2 R6: the fishing icon and every fish ID used by the module have shipped artwork', async () => {
  selectedAsset('assets/uikit/activities/icons/ic-cau-ca-24.svg');
  const spec = fishSource.match(/import \{[^}]*\bFISH\b[^}]*\} from '([^']+)'/)[1];
  const {FISH} = await import(new URL(spec, pathToFileURL(path.join(ROOT, fishFile))));
  assert.ok(FISH.length > 0);
  assert.ok(fishSource.includes("fish.id.replace('fish_','fish-').replaceAll('_','-')+'-256.png'"), 'keep the inventory in sync with the actual URL expression');
  const provenance = read('assets/uikit/activities/PROVENANCE.md');
  assert.match(provenance, /self-made/);
  for (const fish of FISH) {
    const file = 'assets/uikit/activities/fish/' + fish.id.replace('fish_', 'fish-').replaceAll('_', '-') + '-256.png';
    selectedAsset(file);
    assert.ok(provenance.includes(fish.vi.toLocaleLowerCase('vi')), fish.id + ': species appears in self-made provenance');
    assert.ok(MANIFEST.include.find(e => e.glob === file)?.why.includes('assets/uikit/activities/PROVENANCE.md'), file + ': PNG needs an exact include with provenance');
  }
});

test('REL2 fishing source has no missing module or static asset reference', () => {
  const text = releaseText(fishFile, fishSource).out;
  const refs = checkRefs(new Map([['index.html', `<script type="module" src="${fishFile}"></script>`], [fishFile, text]]), selected);
  assert.deepEqual(refs.missing.filter(e => e.startsWith(fishFile + ' →')), []);
  assert.deepEqual(checkReleaseAssetRefs(new Map([[fishFile, text]]), selected).missing, [], 'static fishing URLs must also pass the real asset-reference gate');
});

test('REL2 kite runtime URLs all ship with exact PNG provenance and exact HUD icon includes', async () => {
  const meshFile = 'js/hobby/kite_mesh.js', source = read(meshFile), hud = read('js/hobby/kite_hud.js');
  const spec = source.match(/import \{KITE_DESIGNS\} from '([^']+)'/)[1];
  const {KITE_DESIGNS} = await import(new URL(spec, pathToFileURL(path.join(ROOT, meshFile))));
  const sizes = source.match(/size=tier>=2\?(\d+):(\d+)/).slice(1).map(Number);
  assert.ok(source.includes("'../../assets/uikit/activities/kite-'+design.name+'-'+size+'.png'"));
  assert.match(read('assets/uikit/activities/PROVENANCE.md'), /self-made.*Source: activities3d/);
  assert.match(source, /Original skins:.*self-made/);
  for (const [id, design] of Object.entries(KITE_DESIGNS)) {
    if (design.paint || id === source.match(/if\(id==='([^']+)'\)/)?.[1]) continue; // procedural skin has no image URL
    for (const size of sizes) {
      const file = `assets/uikit/activities/kite-${design.name}-${size}.png`;
      selectedAsset(file);
      assert.ok(MANIFEST.include.find(e => e.glob === file)?.why.includes('assets/uikit/activities/PROVENANCE.md'), file + ': exact self-made PNG include');
    }
  }
  const statIcons = vm.runInNewContext(hud.match(/for\(const \[label,ico\] of ([^\n]+)\)\{/)[1], {tr: (_vi, en) => en}, {timeout: 1000}).map(([, name]) => name);
  const icons = new Set([...statIcons, ...[...hud.matchAll(/\bicon\('([^']+)'\)/g)].map(m => m[1])]);
  assert.ok(icons.size >= 6, 'all HUD icon choices must be derived from the consumer');
  for (const name of icons) {
    const file = `assets/uikit/activities/ic-${name}-24.svg`;
    selectedAsset(file);
    assert.ok(MANIFEST.include.find(e => e.glob === file)?.why.includes('assets/uikit/activities/PROVENANCE.md'));
  }
});

test('REL2 R7: the real planBuild text path strips fixture references from the release', () => {
  const result = planBuild({repo: ROOT, manifest: MANIFEST});
  const file = 'js/act3d/seat.js', shipped = result.plan.find(e => e.path === file);
  assert.ok(shipped?.content, 'seat.js must be a planned code entry');
  assert.doesNotMatch(shipped.content, /tests\//, 'R7: no tests/ reference may remain in the real planned seat.js');
  assert.match(shipped.content, /if\(id===["']fixture["']\)\{return;?\}/);
  assert.deepEqual(result.errors.filter(e => e.startsWith(file + ' →')), []);
  assert.deepEqual(result.plan.filter(e => e.kind === 'code' && e.content?.includes('tests/fixtures/')).map(e => e.path), []);
});

test('REL2 R7 dev: the QA branch still resolves a fixture exporting createGame', async () => {
  const file = 'js/act3d/seat.js', source = read(file);
  const spec = source.match(/if\(id==='fixture'\)\{if\(!qaAllowed\(\)\|\|!qa\)return;module=await import\('([^']+)'\)/)?.[1];
  assert.ok(spec, 'the original QA-gated dev import must remain');
  const fixtureURL = new URL(spec, pathToFileURL(path.join(ROOT, file)));
  assert.ok(fs.existsSync(fixtureURL));
  assert.equal(typeof (await import(fixtureURL)).createGame, 'function');
  const {qaAllowed} = await import('../../js/qagate.js');
  assert.equal(qaAllowed(new URL('http://127.0.0.1/?qa=1')), true);
  assert.equal(qaAllowed(new URL('https://public.example/?qa=1')), false);
});

test('REL2 R7: qaOnlyStrip requires exactly one original-source match and a quote-free replacement', () => {
  const entry = MANIFEST.qaOnlyStrip?.find(e => e.path === 'js/act3d/seat.js');
  assert.ok(entry, 'R7: a reasoned qaOnlyStrip entry must exist');
  assert.equal(entry.replace, '{return;}'); assert.ok(entry.reason.trim());
  assert.equal(typeof pages.qaOnlySource, 'function');
  const rules = compileRules(MANIFEST), source = read(entry.path);
  assert.equal(source.split(entry.find).length - 1, 1);
  assert.throws(() => pages.qaOnlySource(entry.path, source.replace(entry.find, ''), rules), /qaOnlyStrip.*exactly once/);
  assert.throws(() => pages.qaOnlySource(entry.path, source + entry.find, rules), /qaOnlyStrip.*exactly once/);
  for (const replace of ["{'bad';}", '{"bad";}', '{`bad`;}', '{import(x);}', '{IMPORT(x);}']) {
    assert.throws(() => compileRules({...MANIFEST, qaOnlyStrip: [{...entry, replace}]}), /qaOnlyStrip/);
  }
  for (const key of ['path', 'find', 'replace', 'reason']) {
    const bad = {...entry}; delete bad[key];
    assert.throws(() => compileRules({...MANIFEST, qaOnlyStrip: [bad]}), /qaOnlyStrip/);
  }
  const createdByReplacement = compileRules({...MANIFEST, qaOnlyStrip: [entry, {...entry, find: '{return;}'}]});
  assert.throws(() => pages.qaOnlySource(entry.path, entry.find, createdByReplacement), /qaOnlyStrip.*exactly once/, 'each entry must match original source, not output of an earlier edit');
  const overlapping = compileRules({...MANIFEST, qaOnlyStrip: [entry, entry]});
  assert.throws(() => pages.qaOnlySource(entry.path, source, overlapping), /qaOnlyStrip.*overlap/);
});

function qaFixture(t) {
  const owned = fs.mkdtempSync(path.join(path.resolve(os.tmpdir()), 'rel2-qa-'));
  t.after(() => fs.rmSync(owned, {recursive: true, force: true}));
  const repo = path.join(owned, 'repo'), inert = path.join(owned, 'empty');
  fs.mkdirSync(repo); fs.mkdirSync(inert);
  const git = (...args) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', '-c', `core.hooksPath=${inert}`, '-c', `init.templateDir=${inert}`, '-c', 'gc.auto=0', '-c', 'maintenance.auto=false', '-C', repo, ...args],
    {env: fixtureGitEnv(), timeout: 30_000, killSignal: 'SIGKILL', encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
  const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true}); fs.writeFileSync(path.join(repo, file), text); };
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'fixture'); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'test'); git('config', 'user.email', 'test@example.invalid');
  write('storage.txt', 'empty storage fixture\n'); const storage = commit();
  write('tools/pages_manifest.json', JSON.stringify({include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}, {glob: 'tests/probe.mjs'}]}));
  write('index.html', '<!doctype html><script type="module" src="js/x.js"></script>');
  write('js/assets.js', `const ASSETS_SHA = '${storage}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  write('js/glbparts.js', 'export const GLB_PART_BYTES = 1000;');
  write('js/world.js', 'export const W = 0;'); write('js/vehicles.js', 'export const V = 0;');
  write('js/x.js', 'export const value = 1;'); write('tests/probe.mjs', 'export const value = 1;');
  return {repo, write, commit, plan: () => planBuild({repo})};
}

test('REL2 R7 guard: all shipped references resolving into tests/ are refused, even unreferenced modules', t => {
  const cases = [
    ['js/x.js', "import '../tests/probe.mjs';"],
    ['js/orphan.js', "export {value} from '../tests/probe.mjs';"],
    ['js/nested/x.js', "void import('../../tests/probe.mjs?qa=1');"],
    ['js/x.js', "new Worker(new URL('../tests/probe.mjs', import.meta.url));"],
    ['index.html', '<script type="module" src="/tests/probe.mjs"></script>'],
  ];
  for (const [file, source] of cases) {
    const f = qaFixture(t); f.write(file, source); f.commit();
    assert.ok(f.plan().errors.some(e => e.startsWith(file + ' →') && /tests\/.*bị CẤM/.test(e)), 'R7: release must clearly refuse a tests/ reference in ' + file);
  }
});

test('REL2 R7 guard: an exact include cannot ship a file under tests/', t => {
  const f = qaFixture(t); f.commit();
  assert.ok(f.plan().errors.some(e => /tests\/probe\.mjs: khớp include nhưng bị CẤM/.test(e)), 'R7: tests/ remains forbidden even without a reference');
});

test('REL2: fishing map pins built by concatenation in js/life2.js are in the release plan', () => {
  assert.ok(read('js/life2.js').includes("'assets/uikit/activities/pins/pin-cau-ca-'+theme+'-'+size+'.svg'"));
  const pins = fs.readdirSync(path.join(ROOT, 'assets/uikit/activities/pins')).filter(f => f.endsWith('.svg'));
  assert.equal(pins.length, 4);
  for (const f of pins) selectedAsset('assets/uikit/activities/pins/' + f);
});

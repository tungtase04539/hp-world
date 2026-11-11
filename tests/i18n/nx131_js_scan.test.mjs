import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { checkSource } from '../../tools/check_i18n.mjs';
import { lexJavaScript, scanBrandText, validateAllowlist, brandHits } from '../../tools/ci_brand_grep.mjs';
import { dictionaries } from '../../js/i18n.js';
import { BRAND_WATCH } from '../../js/brands.js';

// On the dispatch commit use the existing scanner: red must describe missing
// behaviour, never a module-not-found error for the implementation being added.
const scannerURL = new URL('../../tools/check_i18n_js.mjs', import.meta.url);
const scanner = fs.existsSync(scannerURL) ? await import(scannerURL) : null;
const scan = source => scanner ? scanner.scanJsLiterals(source, { file: 'js/example.js' })
  : checkSource(source, { file: 'js/example.js' });

test('NX131 coverage: bare Vietnamese UI literal is a finding', () => {
  assert.equal(scan("button.textContent = 'Mưa rào';").length, 1,
    'existing scanner misses the bare Vietnamese literal Mưa rào');
});

test('NX131 coverage: one-language tr is a finding even without accents', () => {
  assert.equal(scan("tr('x');").length, 1,
    'existing scanner misses the one-language translator call tr(x)');
});

const root = fileURLToPath(new URL('../../', import.meta.url));
const fixture = name => fs.readFileSync(new URL(`./fixtures/nx131/${name}`, import.meta.url), 'utf8');
const actualI18n = fs.readFileSync(new URL('../../js/i18n.js', import.meta.url), 'utf8');
const properNames = { rows: [
  { vi: 'Hải Phòng', source: 'js/landmarks.js: reviewed exact city name' },
  { vi: 'Bánh đa cua', source: 'content/v2/foods.json: banh_da_cua' },
] };
const modules = {
  'js/i18n.js': actualI18n,
  'js/nx131/helpers.js': fixture('helpers.js'),
};
const options = { file: 'js/nx131/candidate.js', modules, properNames };
const owned = (name, fn) => test(name, { skip: !scanner && 'Candidate implementation is absent on base' }, fn);
const literals = findings => findings.map(f => f.literal);

owned('candidate has exactly the two uncovered findings; all fixture code stays inert', () => {
  assert.equal(globalThis.__nx131_fixture_executed, undefined);
  assert.equal(globalThis.__nx131_helper_executed, undefined);
  const found = scanner.scanJsLiterals(fixture('candidate.js'), options);
  assert.deepEqual(found.map(f => [f.literal, f.rule]), [
    ['Mưa rào', 'unpaired-vietnamese'], ['x', 'missing-partner'],
  ]);
  assert.equal(globalThis.__nx131_fixture_executed, undefined);
  assert.equal(globalThis.__nx131_helper_executed, undefined);
});

owned('escapes, NFD, multiline text, template expressions and negative binding cases', () => {
  const source = fixture('negative.js');
  const found = scanner.scanJsLiterals(source, options);
  assert.equal(found.filter(f => f.literal === 'Mưa rào').length, 7);
  for (const text of ['Mưa\nrào', 'gió mùa', 'Mưa nhỏ', 'Thiếu bản Anh', 'Nhãn rỗng', 'Thiếu tiếng Anh', 'Bản Anh rỗng', 'Bị che khuất', 'Giả dịch', 'settingsTitle', 'Tên giả', 'Hải Phòng đang mưa']) {
    assert.ok(literals(found).includes(text), `Missing finding: ${text}`);
  }
  assert.ok(found.some(f => f.rule === 'blank-partner'));
  assert.equal(found.filter(f => f.rule === 'placeholder-mismatch').length, 3);
  assert.ok(found.some(f => f.literal === 'x' && f.rule === 'missing-partner'));
  assert.ok(found.some(f => f.literal.startsWith('Mưa ${') && f.literal.endsWith(' rào')));
  assert.ok(!literals(found).includes('東京'));
  for (const f of found) {
    assert.equal(f.path, options.file);
    assert.ok(f.line > 0 && f.column > 0);
    assert.match(f.fingerprint, /^[a-f0-9]{64}$/);
    assert.equal(f.fingerprint, scanner.fingerprint(f.path, f.rule, f.literal, f.occurrence));
  }
  const cooked = scanner.scanJsLiterals(String.raw`'\u{1ea3}';'\341';'\u0061\u0301';`, options);
  assert.deepEqual(literals(cooked), ['ả', 'á', 'á']);
  assert.equal(scanner.scanJsLiterals('`Mưa\r\nrào`;', options)[0].literal, 'Mưa\nrào');
});

owned('comments and regex are opaque while division and embedded template code remain visible', () => {
  const source = String.raw`
    // 'Mưa rào'; tr('x');
    /* tr('x'); 'Mưa rào' */
    const a = /Mưa rào ['"\x60]/;
    const e = /='Mưa rào'/;
    if (ok) /'Mưa rào'/.test(x);
    const b = value / 2 + 'Mưa rào';
    const d = {} / 'Mưa nhỏ' / 2;
    const c = \`\${'gió mùa'}\`;
  `.replaceAll('\\`', '`').replaceAll('\\${', '${');
  assert.deepEqual(literals(scanner.scanJsLiterals(source, options)), ['Mưa rào', 'Mưa nhỏ', 'gió mùa']);
});

owned('resolved keys, local catalogues, imported aliases and nested valid helpers', () => {
  const source = `
    import {t, tf} from '../i18n.js';
    import * as I from '../i18n.js';
    import {tr as say} from './helpers.js';
    t('settingsTitle'); tf('settingsTitle', {}); I.t('settingsTitle'); I['t']('settingsTitle'); t?.('settingsTitle');
    say(ctx, 'Đang tải', 'Loading');
    const lang='vi';
    function render() {
      const TEXT={vi:{hello:'Xin chào {name}'},en:{hello:'Hello {name}'}};
      const t=key=>TEXT[lang][key];
      t('hello');
      const tf=(key,params)=>TEXT[lang][key];
      tf('hello',{name:'visitor'});
      const tr=(vi,en)=>lang==='en'?en:vi;
      return tr('Đã xong', 'Done');
    }
    function declaration(vi,en) { return lang==='en'?en:vi; }
    declaration('Mở cửa', 'Open');
    const ROWS={hello:{vi:'Xin chào',en:'Hello'}};
    const localT=key=>ROWS[key]?.[lang];
    localT('hello');
    const VI={a:'Chào'}, EN={a:'Hello'};
    const vi='Tên mới',en='New name';const shorthand={vi,en};
    const computed={['vi']:'Đang chờ',['en']:'Waiting'};
  `;
  assert.deepEqual(scanner.scanJsLiterals(source, options), []);
  const reordered = 'const tr=(vi,en)=>lang==="en"?en:vi;tr(`Chào ${a} ${b}`,`Hello ${b} ${a}`);';
  assert.deepEqual(scanner.scanJsLiterals(reordered, options), []);
});

owned('fake names, unresolved imports, lexical shadowing, mutations and unknown catalogues fail closed', () => {
  const cases = [
    ["const tr=(vi,en)=>vi; tr('x','y');", 'x'],
    ["const t=k=>k; t('settingsTitle');", 'settingsTitle'],
    ["import {t} from './missing.js';t('settingsTitle');", 'settingsTitle'],
    ["import {t} from './fake.js';t('settingsTitle');", 'settingsTitle'],
    ["import {t} from '../i18n.js';function f(t){return t('settingsTitle');}", 'settingsTitle'],
    ["import {t} from '../i18n.js';const f=(t)=>t('settingsTitle');", 'settingsTitle'],
    ["import {t} from '../i18n.js';const o={f(t){return t('settingsTitle');}};", 'settingsTitle'],
    ["import {tr as say} from './helpers.js';function f(say){return say('x','y');}", 'x'],
    ["const tr=(vi,en)=>lang==='en'?en:vi;const o={['f'](tr){return tr('x','y');}};", 'x'],
    ["import {t} from '../i18n.js';{t('settingsTitle');let t=x=>x;}", 'settingsTitle'],
    ["import {t} from '../i18n.js';t=other;t('settingsTitle');", 'settingsTitle'],
    ["const tr=(vi,en)=>lang==='en'?en:vi;tr=other;tr('x','y');", 'x'],
    ["const lang='vi',D={vi:{x:'Xin chào'},en:{x:''}}; const t=k=>D[lang][k];t('x');", 'x'],
    ["const lang='vi',D={vi:{x:'Xin chào'}}; const t=k=>D[lang][k];t('x');", 'x'],
    ["obj.tr('x','y');", 'x'],
    ["obj['tr']('x','y');", 'x'],
    ["tr?.('x');", 'x'],
    ["const tr=(ctx,vi,en)=>ctx.lang==='en'?en:vi;tr(ctx,'x');", 'x'],
    ["const tr=(vi,en)=>lang==='en'?en:vi;tr('x',unknown());", 'x'],
    ["const tr=(vi,en)=>lang==='en'?en:vi;tr('x {n} {n}','y {n}');", 'x {n} {n}'],
    ["const D={vi:{x:'Xin chào'},en:{x:'Hello'}};D.en.x='';const t=k=>D[lang][k];t('x');", 'x'],
    ["const D={vi:{x:'Xin chào'},en:{x:'Hello'}};Object.assign(D,{en:{}});const t=k=>D[lang][k];t('x');", 'x'],
    ["const D={vi:{x:'Xin chào'},en:{x:'Hello'}};const tr=k=>D[lang][k];tr('x');", 'x'],
  ];
  for (const [source, expected] of cases) {
    const found = scanner.scanJsLiterals(source, { ...options, modules: { ...modules, 'js/nx131/fake.js': "export const t=k=>k;throw Error('inert');" } });
    assert.ok(found.some(f => f.literal === expected), source);
  }
  const cycle = scanner.scanJsLiterals("import {t} from './cycle-a.js';t('x');", { ...options, modules: {
    'js/nx131/cycle-a.js': "export {t} from './cycle-b.js';",
    'js/nx131/cycle-b.js': "export {t} from './cycle-a.js';",
  } });
  assert.ok(cycle.some(f => f.literal === 'x' && f.rule === 'unresolved-translator'));
  const fakeGlobal = scanner.scanJsLiterals("import {t} from '../i18n.js';t('settingsTitle');", { ...options, modules: { 'js/i18n.js': "export function t(key){return key;} throw Error('inert');" } });
  assert.ok(fakeGlobal.some(f => f.literal === 'settingsTitle'));
  const replacedDependency = scanner.scanJsLiterals("import {t} from '../i18n.js';t('socialOff');", { ...options, modules: { ...modules, 'js/i18n_dot1.js': 'export const VI={socialOff:"Chào"}, EN={socialOff:""};' } });
  assert.ok(replacedDependency.some(f => f.literal === 'socialOff'), 'a shipped root cannot certify a replaced dependency');
});

owned('only exact reviewed names are exempt; no blanket accents or non-ASCII exemption', () => {
  assert.deepEqual(scanner.scanJsLiterals("'Hải Phòng';'Bánh đa cua';", options), []);
  assert.deepEqual(literals(scanner.scanJsLiterals("'Hải Phòng!';'bánh đa cua';'Mưa rào';'東京';", options)), ['Hải Phòng!', 'bánh đa cua', 'Mưa rào']);
  assert.throws(() => scanner.scanJsLiterals("'Hải Phòng'", { properNames: [{ vi: 'Hải Phòng' }] }), /source/);
  assert.equal(scanner.scanJsLiterals("tr('Hải Phòng')", options).length, 1);
});

owned('syntax and technical-token policy does not hide UI array or ternary literals', () => {
  const technical = String.raw`import {x} from './mô-đun.js'; const x={'Mưa rào':1}; obj['Mưa rào']; 'shader_key'; '#fff'; 'image/png'; '/assets/a.glb'; 'https://example.invalid/a';`;
  assert.deepEqual(scanner.scanJsLiterals(technical, options), []);
  const ui = "['Mưa rào']; ready ? 'Mưa rào' : 'Mưa nhỏ'; '<h1>Mưa rào</h1>'; 'Mưa_rào'; 'assets/Mưa.png';";
  assert.equal(scanner.scanJsLiterals(ui, options).length, 6);
  assert.equal(scanner.scanJsLiterals("'unterminated", options)[0].rule, 'syntax-error');
});

const inventory = files => {
  const owners = Object.fromEntries(Object.entries(files).map(([file, source]) => {
    const findings = scanner.scanJsLiterals(source, { file }); return [file, { count: findings.length, findings }];
  }));
  return { version: 1, files: Object.keys(files).length, total: Object.values(owners).reduce((n, row) => n + row.count, 0), owners };
};
owned('stable fingerprints and per-owner ratchet: add, remove, move, substitution, duplicates', () => {
  const original = inventory({ 'js/a.js': "'Mưa rào';'Mưa rào';", 'js/b.js': "'Gió mùa';" });
  const baseline = scanner.createBaseline(original, { sourceSha: 'a'.repeat(40), properNames });
  const compare = files => scanner.compareBaseline(inventory(files), baseline);
  assert.equal(compare({ 'js/a.js': "// harmless line shift\n\n'Mưa rào';'Mưa rào';", 'js/b.js': "'Gió mùa';" }).pass, true);
  assert.equal(compare({ 'js/a.js': "'Mưa rào';", 'js/b.js': "'Gió mùa';" }).pass, true);
  assert.equal(compare({ 'js/a.js': "'Mưa rào';'Mưa rào';'Mưa rào';", 'js/b.js': "'Gió mùa';" }).pass, false);
  assert.equal(compare({ 'js/a.js': '', 'js/b.js': "'Gió mùa';'Mưa rào';" }).pass, false, 'fixing A cannot buy debt in B');
  assert.equal(compare({ 'js/a.js': "'Mưa nhỏ';'Mưa rào';", 'js/b.js': "'Gió mùa';" }).pass, false, 'same-total substitution is new debt');
  assert.equal(compare({ 'js/c.js': "'Mưa rào';'Mưa rào';", 'js/b.js': "'Gió mùa';" }).pass, false, 'moving owners creates findings');
  assert.equal(compare({}).pass, true);
  const changed = structuredClone(baseline); changed.owners['js/a.js'].findings[0].fingerprint = '0'.repeat(64);
  assert.throws(() => scanner.compareBaseline(original, changed), /fingerprint/);
  assert.throws(() => scanner.compareBaseline(original, { version: 2 }), /baseline/);
  assert.throws(() => scanner.createBaseline(original, { sourceSha: 'HEAD', properNames }), /SHA/);
});

owned('CLI groups strict inventory by owner and never writes the baseline in CI', () => {
  // Keep temporary fixtures inside the owned fixture subtree for the Mac job.
  const temporary = fs.mkdtempSync(path.join(root, 'tests/i18n/fixtures/nx131/cli-'));
  try {
    fs.mkdirSync(path.join(temporary, 'js')); fs.mkdirSync(path.join(temporary, 'tools'));
    fs.writeFileSync(path.join(temporary, 'js/a.js'), "throw Error('inert'); 'Mưa rào';");
    const baseline = scanner.createBaseline(scanner.scanRepository(temporary), { sourceSha: 'a'.repeat(40), properNames });
    const baselineFile = path.join(temporary, 'tools/i18n_js_baseline.json');
    fs.writeFileSync(baselineFile, JSON.stringify(baseline));
    const before = fs.readFileSync(baselineFile);
    const run = args => spawnSync(process.execPath, [fileURLToPath(scannerURL), '--root', temporary, ...args], { encoding: 'utf8', timeout: 30000, maxBuffer: 4 * 1024 * 1024 });
    let result = run(['--json']); assert.equal(result.status, 1); assert.equal(JSON.parse(result.stdout).owners['js/a.js'].count, 1);
    result = run(['--ci', '--json']); assert.equal(result.status, 0); assert.equal(JSON.parse(result.stdout).ratchet.pass, true);
    fs.appendFileSync(path.join(temporary, 'js/a.js'), "'Gió mùa';");
    result = run(['--ci', '--json']); assert.equal(result.status, 1); assert.equal(JSON.parse(result.stdout).ratchet.growth.length, 1);
    fs.writeFileSync(path.join(temporary, 'js/a.js'), "'Gió mùa';");
    result = run(['--ci', '--json']); assert.equal(result.status, 1, 'same-total substitution fails CLI');
    fs.writeFileSync(path.join(temporary, 'js/a.js'), '');
    result = run(['--ci', '--json']); assert.equal(result.status, 0);
    assert.deepEqual(fs.readFileSync(baselineFile), before);
    result = run(['--ci', '--create-baseline']); assert.equal(result.status, 2);
  } finally { fs.rmSync(temporary, { recursive: true, force: true }); }
});

owned('actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline', () => {
  const baselineURL = new URL('../../tools/i18n_js_baseline.json', import.meta.url);
  assert.ok(fs.existsSync(baselineURL), 'reviewed baseline must exist');
  const baseline = JSON.parse(fs.readFileSync(baselineURL, 'utf8'));
  assert.equal(baseline.version, 1);
  const one = scanner.scanRepository(root, { properNames: baseline.properNames });
  const two = scanner.scanRepository(root, { properNames: baseline.properNames });
  assert.equal(JSON.stringify(one), JSON.stringify(two));
  assert.deepEqual(Object.fromEntries(Object.entries(one.owners).map(([p, row]) => [p, row.count])), Object.fromEntries(Object.entries(two.owners).map(([p, row]) => [p, row.count])));
  assert.ok(one.files > 100);
  assert.equal(one.total, Object.values(one.owners).reduce((n, row) => n + row.count, 0));
  assert.equal(Object.values(one.owners).flatMap(row => row.findings).filter(f => f.rule === 'syntax-error').length, 0);
  assert.equal(scanner.compareBaseline(one, baseline).pass, true);
  for (const row of baseline.properNames.rows) {
    assert.ok(row.source && row.evidence?.path && row.evidence?.line, 'exceptions need source-backed review');
    const text = fs.readFileSync(path.join(root, row.evidence.path), 'utf8');
    assert.ok(text.includes(row.vi), `Missing proper-name source: ${row.vi}`);
  }
});

owned('owned provides and immutable requires are present as current-file contracts', () => {
  const requires = [
    ['tools/check_i18n.mjs', /export function checkSource\(/],
    ['tools/ci_brand_grep.mjs', /export function lexJavaScript\(/],
    ['tools/ci_brand_grep.mjs', /export function scanBrandText\(/],
    ['tools/ci_brand_grep.mjs', /export function validateAllowlist\(/],
    ['tools/ci_brand_grep.mjs', /export function brandHits\(/],
    ['js/i18n.js', /export const dictionaries\b/],
  ];
  for (const [file, regex] of requires) assert.match(fs.readFileSync(path.join(root, file), 'utf8'), regex);
  assert.deepEqual(checkSource("import {t} from './i18n.js';t('settingsTitle');", { file: 'js/probe.js', modules }), []);
  assert.ok(checkSource("t('nx131MissingKey');", { file: 'js/probe.js' }).some(message => message.includes('nx131MissingKey')));
  assert.ok(dictionaries.vi.settingsTitle.trim() && dictionaries.en.settingsTitle.trim());
  assert.notEqual(dictionaries.vi.settingsTitle, dictionaries.en.settingsTitle);
  const spans = lexJavaScript("const r=/Mưa rào/;const x='Mưa rào';/* Mưa rào */").spans;
  for (const kind of ['regex', 'string', 'comment']) assert.ok(spans.some(span => span.kind === kind));
  assert.deepEqual(validateAllowlist([]), []);
  assert.throws(() => validateAllowlist([{}]), /requires/i);
  const sample = BRAND_WATCH.find(value => brandHits(value).length);
  assert.ok(sample);
  assert.ok(scanBrandText('js/nx131/probe.js', `button.textContent=${JSON.stringify(sample.toUpperCase())};`).hits.length);
  assert.equal(typeof scanner.scanJsLiterals, 'function');
  assert.match(fs.readFileSync(scannerURL, 'utf8'), /export function scanJsLiterals\(/);
  assert.match(fs.readFileSync(new URL('../../tools/i18n_js_baseline.json', import.meta.url), 'utf8'), /"version"\s*:\s*1/);
  assert.match(fs.readFileSync(new URL('../../docs/NX131_REPORT.md', import.meta.url), 'utf8'), /^STATUS:\s*GO\s*$/m);
});

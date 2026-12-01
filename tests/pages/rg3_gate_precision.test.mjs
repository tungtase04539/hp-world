await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { default: path } = await import('node:path');
const { tmpdir } = await import('node:os');
const { fileURLToPath } = await import('node:url');
const { execFileSync } = await import('node:child_process');
const gate = await import('../../tools/build_pages.mjs');
const { scanBrandText } = await import('../../tools/ci_brand_grep.mjs');
const { BRAND_WATCH } = await import('../../js/brands.js');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const realFiles = ['lib/jsm/libs/basis/basis_transcoder.js', 'js/gfx/kits/worker.js'];
const isPathData = text => gate.isPathData?.(text) ?? false;
const inlineRefs = source => {
  const files = new Map([['index.html', '<script type="module" src="js/x.js"></script>'], ['js/x.js', source]]);
  return gate.checkRefs(files, new Set(files.keys()));
};

test('RG3 Node-only builtin edges and SVG path data are not release refusals', () => {
  const files = new Map([
    ['index.html', realFiles.map(file => `<script type="module" src="${file}"></script>`).join('')],
    ...realFiles.map(file => [file, fs.readFileSync(new URL(file, new URL('../../', import.meta.url)), 'utf8')]),
  ]);
  const all = new Set(execFileSync('git', ['-C', ROOT, 'ls-files', '-z'], {
    encoding: 'utf8', timeout: 10000, maxBuffer: 16 * 1024 * 1024,
  }).split('\0').filter(Boolean));
  const r = gate.checkRefs(files, all);
  assert.deepEqual(r.missing.filter(m => /bare specifier/.test(m)), [], 'RG3 builtin edge refused: ' + JSON.stringify(r.missing));
  assert.deepEqual(r.nodeOnly ?? [], [
    { from: 'js/gfx/kits/worker.js', spec: 'node:worker_threads', kind: 'dynamic-import' },
    { from: 'lib/jsm/libs/basis/basis_transcoder.js', spec: 'fs', kind: 'require-call' },
    { from: 'lib/jsm/libs/basis/basis_transcoder.js', spec: 'path', kind: 'require-call' },
  ]);
});

test('RG3 conditional require and dynamic builtin subpaths are recorded, sorted and deduplicated', () => {
  const r = inlineRefs("if (typeof process<'u'){const p=require('path')} await import('node:fs/promises'); require('path');");
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.nodeOnly ?? [], [
    { from: 'js/x.js', spec: 'node:fs/promises', kind: 'dynamic-import' },
    { from: 'js/x.js', spec: 'path', kind: 'require-call' },
  ]);
  for (const spec of ['fs', 'node:fs', 'fs/promises', 'node:fs/promises']) {
    assert.deepEqual(inlineRefs(`require(${JSON.stringify(spec)}); import(${JSON.stringify(spec)});`).missing, []);
  }
});

for (const [source, spec] of [
  ["import fs from 'fs';", 'fs'],
  ["import {readFile} from 'node:fs';", 'node:fs'],
  ["export * from 'path';", 'path'],
  ["require.resolve('fs');", 'fs'],
  ["import('ws');", 'ws'],
  ["require('ws');", 'ws'],
  ["import x from 'three';", 'three'],
  ["new URL('fs', import.meta.url);", 'fs'],
]) test(`RG3 browser edge stays refused: ${source}`, () => {
  const r = inlineRefs(source);
  assert.ok(r.missing.some(message => message.includes(`bare specifier '${spec}' không có trong importmap`)));
  assert.deepEqual(r.nodeOnly ?? [], []);
});

test('RG3 HTML inline module edges keep their kinds; HTML attributes stay file references', () => {
  const files = new Map([['index.html', '<script type="module">require("fs");import("node:path");</script><script src="fs"></script>']]);
  const r = gate.checkRefs(files, new Set(files.keys()));
  assert.deepEqual(r.nodeOnly ?? [], [
    { from: 'index.html', spec: 'fs', kind: 'require-call' },
    { from: 'index.html', spec: 'node:path', kind: 'dynamic-import' },
  ]);
  assert.deepEqual(r.missing, ['index.html → fs (fs) không có trong bản dựng']);
});

test('RG3 importmap mappings of builtins retain priority and missing-target refusals', () => {
  for (const [spec, key] of [['fs', 'fs'], ['node:fs/promises', 'node:fs/']]) {
    const mapped = key.endsWith('/') ? './js/' : './js/mapped.js';
    const target = key.endsWith('/') ? 'js/promises' : 'js/mapped.js';
    for (const source of [`require(${JSON.stringify(spec)});`, `import(${JSON.stringify(spec)});`]) {
      const files = new Map([
        ['index.html', `<script type="importmap">${JSON.stringify({imports: {[key]: mapped}})}</script><script type="module" src="js/x.js"></script>`],
        ['js/x.js', source],
      ]);
      const absent = gate.checkRefs(files, new Set(files.keys()));
      assert.ok(absent.missing.some(message => message.includes(`(${target}) không có trong bản dựng`)));
      assert.deepEqual(absent.nodeOnly ?? [], []);
      const present = gate.checkRefs(files, new Set([...files.keys(), target]));
      assert.deepEqual(present.missing, []);
      assert.ok(present.reached.has(target));
      assert.deepEqual(present.nodeOnly ?? [], []);
    }
  }
});

test('RG3 builtin audit covers unreferenced shipped modules without changing reachability', () => {
  const files = new Map([['index.html', '<title>fixture</title>'], ['js/unreferenced.js', "require('fs');"]]);
  const r = gate.checkRefs(files, new Set(files.keys()));
  assert.deepEqual(r.missing, []);
  assert.deepEqual([...r.reached], ['index.html']);
  assert.deepEqual(r.nodeOnly ?? [], [{ from: 'js/unreferenced.js', spec: 'fs', kind: 'require-call' }]);
});

test('RG3 SVG path grammar consumes the whole string and requires decimal coordinates', () => {
  for (const text of [
    'M10 20 L30 40 Z', 'm1.5,2 l3-4 z 5 6', 'M0 0 C1 2 3 4 5 6 A7 7 0 0 1 9 9 Z',
    'M+.5,-.5L+3.-4.z', 'M1 2H3V4C5S6Q7T8A9Z',
    'm1 2h3v4c5s6q7t8a9z',
  ]) {
    assert.equal(isPathData(text), true, text);
    assert.deepEqual(gate.signLikeLiterals(`const value=${JSON.stringify(text)};`), [], text);
    assert.deepEqual(gate.signCallLiterals(`drawSign(${JSON.stringify(text)});`), [], text);
  }
  for (const text of [
    '', 'L1 2 3 4', ' M1 2 3 4', 'M1e3 2 3 4', 'm1 2 x3 4',
    'M1 2 3 4 H M', 'M1E3 2 L3 4', 'M1 2 L3 Z',
    'M1 2 L3 4 &', 'M1 2 L3 4 ${x}', 'M1.2.3 4 5', 'M1 2 L3 4 +',
    'M1 2 L3 4\t', 'M1 2 L3 4\u00a0',
  ]) assert.equal(isPathData(text), false, text);
});

test('RG3 the real musician literals skip paths and retain other eligible text', () => {
  const source = fs.readFileSync(new URL('../../js/jobs4/service/musician.js', import.meta.url), 'utf8');
  const paths = [...source.matchAll(/(['"])([^'"\n]*)\1/g)].map(match => match[2]).filter(isPathData);
  assert.ok(paths.length >= 24, `expected at least 24 paths, got ${paths.length}`);
  for (const scan of [gate.signLikeLiterals, gate.signCallLiterals]) {
    assert.deepEqual(scan(source).filter(isPathData), []);
    assert.ok(scan(source + "\ndrawSign('PHỞ');").includes('PHỞ'));
  }
});

test('RG3 text suffixes and malformed path commands remain fresh sign findings', () => {
  const token = BRAND_WATCH.find(text => /^[A-Z]{4,}$/.test(text) && scanBrandText('fixture.js', JSON.stringify(text)).hits.length);
  assert.ok(token);
  const strings = ['M10 20 L30 40 PHỞ', 'M1 2 3 4 H M', 'M1E3 2 L3 4', 'M1 2 L3 Z', 'M1 2 L3 4 ' + token];
  const source = strings.map(text => `drawSign(${JSON.stringify(text)});`).join('\n');
  const rules = gate.compileRules({include: [{glob: '**/*'}]});
  const findings = gate.signFindings('js/rg3.js', source, rules);
  for (const text of strings) {
    assert.equal(isPathData(text), false);
    assert.ok(gate.signLikeLiterals(source).includes(text));
    assert.ok(gate.signCallLiterals(source).includes(text));
    assert.ok(findings.fresh.includes(text));
  }
  assert.deepEqual(findings.known, []);
  assert.ok(scanBrandText('js/rg3.js', source).hits.length);
});

test('RG3 shipped filtering, templates and sign policy retain their existing decisions', () => {
  const source = "// drawSign('PHỞ');\nconst path='M10 20 L30 40 Z';\ndrawSign('LỐP XE');\ndrawSign(`M1 2 L3 4 ${external}`);";
  const shipped = gate.releaseText('js/rg3.js', source).out;
  for (const scan of [gate.signLikeLiterals, gate.signCallLiterals]) {
    assert.deepEqual(scan(source, shipped), ['LỐP XE']);
  }
});

test('RG3 plan and build summary expose builtin edges and per-file path counts', t => {
  const repo = fs.mkdtempSync(path.join(tmpdir(), 'rg3-plan-'));
  t.after(() => fs.rmSync(repo, {recursive: true, force: true}));
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], {
    encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'],
    env: {...process.env, GIT_AUTHOR_DATE: '2026-11-13T00:00:00Z', GIT_COMMITTER_DATE: '2026-11-13T00:00:00Z'},
  }).trim();
  const write = (file, source) => {
    fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
    fs.writeFileSync(path.join(repo, file), source);
  };
  git('init', '-q', '--initial-branch=fixture');
  git('config', 'user.name', 'fixture'); git('config', 'user.email', 'fixture@example.invalid');
  write('storage.txt', 'empty storage\n'); git('add', '.'); git('commit', '-qm', 'fixture');
  const storage = git('rev-parse', 'HEAD');
  write('tools/pages_manifest.json', JSON.stringify({include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}]}));
  write('index.html', '<script type="module" src="js/x.js"></script>');
  write('js/assets.js', `const ASSETS_SHA = '${storage}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  write('js/glbparts.js', 'export const GLB_PART_BYTES=1000;');
  write('js/world.js', 'export const W=0;'); write('js/vehicles.js', 'export const V=0;');
  write('js/x.js', "if(typeof process<'u'){require('path')} await import('node:fs/promises');\nconst a='M10 20 L30 40 Z', b='M10 20 L30 40 Z', c='m1.5,2 l3-4 z 5 6';\n// 'M0 0L1 1Z'\n");
  git('add', '.'); git('commit', '-qm', 'fixture');
  const planned = gate.planBuild({repo, date: new Date('2026-11-13T00:00:00Z')});
  assert.deepEqual(planned.errors, []);
  assert.deepEqual(planned.pathDataSkipped ?? {}, {'js/x.js': 3});
  assert.deepEqual(planned.nodeOnly ?? [], [
    {from: 'js/x.js', spec: 'node:fs/promises', kind: 'dynamic-import'},
    {from: 'js/x.js', spec: 'path', kind: 'require-call'},
  ]);
  const built = gate.buildPages({repo, out: path.join(repo, 'dist')});
  assert.deepEqual(built.summary.nodeOnly ?? [], planned.nodeOnly);
  assert.deepEqual(built.summary.pathDataSkipped ?? {}, planned.pathDataSkipped);
  const receipt = JSON.parse(fs.readFileSync(path.join(repo, 'dist.build.json'), 'utf8'));
  assert.deepEqual(receipt.summary.nodeOnly, planned.nodeOnly);
  assert.deepEqual(receipt.summary.pathDataSkipped, planned.pathDataSkipped);
});

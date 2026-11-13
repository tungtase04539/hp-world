await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const {fileURLToPath} = await import('node:url');
const {spawnSync} = await import('node:child_process');
const {planBuild, compileRules, checkContent, signFindings, releaseText} = await import('../../tools/build_pages.mjs');
const {classifySourceText, createSourceModules} = await import('../../tools/source_text_context.mjs');
const {scanBrandText} = await import('../../tools/ci_brand_grep.mjs');
const {BRAND_WATCH} = await import('../../js/brands.js');
const {data, importT, reads, unsafe, nestedUnsafe} = await import('./fixtures/txp2c/shapes.mjs');
const FIXTURES = fileURLToPath(new URL('./fixtures/txp2c/', import.meta.url));
function fixture(t) {
  fs.mkdirSync(FIXTURES, {recursive: true});
  const repo = fs.mkdtempSync(path.join(FIXTURES, '.repo-'));
  t.after(() => fs.rmSync(repo, {recursive: true, force: true}));
  const git = (...args) => {
    const r = spawnSync('git', ['-C', repo, ...args], {encoding: 'utf8', timeout: 20000});
    assert.ifError(r.error); assert.equal(r.status, 0, r.stdout + r.stderr);
    return r.stdout.trim();
  };
  const write = (file, source) => { const p = path.join(repo, file); fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, source); };
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'fixture'); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'fixture'); git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  write('storage.txt', 'empty storage\n'); const storage = commit();
  write('tools/pages_manifest.json', JSON.stringify({include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}]}));
  write('index.html', '<!doctype html><title>fixture</title>');
  write('js/assets.js', `const ASSETS_SHA = '${storage}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  write('js/glbparts.js', 'export const GLB_PART_BYTES = 1000;');
  write('js/world.js', 'export const W=0;'); write('js/vehicles.js', 'export const V=0;');
  write('tools/data/brand_grep_allow.json', '[]');
  write('js/data.js', "export const T=Object.freeze(['CÀ PHÊ','PHỞ']);");
  write('js/use.js', "import {T} from './data.js?v=2';for(const t of T)drawSign(t);");
  return {repo, git, write, commit, plan: commit => planBuild({repo, commit, date: new Date('2026-11-13T00:00:00Z')})};
}

test('TXP2c plan accepts a cross-module generic table at the selected commit', t => {
  const f = fixture(t), a = f.commit(), plan = f.plan(a), errs = plan.errors;
  assert.deepEqual(errs.filter(e => /js\/use\.js/.test(e)), [], 'TXP2c cross-module table refused: ' + JSON.stringify(errs));
  assert.deepEqual(errs, []);
});

const token = BRAND_WATCH.find(t => /^[A-Z]{4,}$/.test(t));
assert.ok(token);
function provider(files, shipped = Object.keys(files)) {
  const counts = new Map();
  const modules = createSourceModules({list: () => shipped, read: p => {
    counts.set(p, (counts.get(p) || 0) + 1);
    return files[p] ?? null;
  }});
  return {modules, counts};
}
function classify(files, file = 'js/use.js', shipped) {
  const {modules, counts} = provider(files, shipped);
  const source = files[file], rules = {...compileRules({include: [{glob: '**/*'}]}), sourceModules: modules};
  return {modules, counts, rules, context: classifySourceText({path: file, source, modules}),
    errors: checkContent(file, releaseText(file, source).check, rules, source).errors};
}
const accepted = files => {
  const result = classify(files);
  assert.deepEqual(result.errors, [], JSON.stringify(files));
  assert.deepEqual(result.context.errors, []);
  assert.deepEqual(result.context.signs.filter(s => s.unknown), []);
  return result;
};
const refused = files => {
  const result = classify(files);
  assert.ok(result.errors.some(e => /source-context/.test(e)), JSON.stringify(files));
  assert.deepEqual(result.context.errors, [], 'No parse-error witness');
  assert.ok(result.context.signs.some(s => s.unknown && s.reason));
  for (const s of result.context.signs.filter(s => s.unknown && s.nonLiteral)) {
    assert.ok(s.nonLiteral.reason && s.nonLiteral.line > 0 && s.nonLiteral.column > 0);
  }
  return result;
};

test('TXP2c named and namespace table reads retain each literal and its exporter origin', () => {
  for (const use of reads) {
    const {context} = accepted({'js/data.js': data, 'js/use.js': use});
    assert.deepEqual([...new Set(context.signs.map(s => s.text))], use.endsWith('T[0]);') ? ['CÀ PHÊ'] : ['CÀ PHÊ', 'PHỞ']);
    for (const sign of context.signs) {
      assert.equal(sign.reason, 'Finite literal set');
      assert.ok(sign.finiteSet.size >= 1);
      for (const origin of sign.origins) {
        assert.equal(origin.path, 'js/data.js');
        assert.equal(data.slice(origin.start + 1, origin.end - 1), sign.text);
        assert.ok(origin.line > 0 && origin.column > 0);
      }
    }
  }
});

test('TXP2c default exports and four named re-export hops are proven, a fifth is unknown', () => {
  for (const declaration of ["const T=Object.freeze(['CÀ PHÊ','PHỞ']);export default T;", "const T=['CÀ PHÊ','PHỞ'];export {T as default};"]) {
    accepted({'js/data.js': declaration, 'js/use.js': "import T from './data.js';drawSign(T[i]);"});
  }
  const files = {'js/data.js': data};
  for (let i = 1; i <= 5; i++) files[`js/h${i}.js`] = `export {${i === 1 ? 'T' : 'U'} as U} from './${i === 1 ? 'data' : 'h' + (i - 1)}.js?rev=1';`;
  files['js/use.js'] = "import {U} from './h4.js';for(const t of U)drawSign(t);";
  accepted(files);
  files['js/use.js'] = "import {U} from './h5.js';drawSign(U[i]);";
  refused(files);
  files['js/use.js'] = reads[0];
  files['js/mutate.js'] = "import {U} from './h5.js';U.push(external);";
  refused(files);
});

test('TXP2c nested literal containers, scalar consts and local shadowing are handled lexically', () => {
  for (const use of [importT + 'drawSign(T[i].name);', importT + 'for(const row of T)drawSign(row.name);', importT + 'T.forEach(row=>drawSign(row.name));']) {
    accepted({'js/data.js': "export const T=Object.freeze([{name:'CÀ PHÊ'},{name:'PHỞ'}]);", 'js/use.js': use});
  }
  accepted({'js/data.js': "export const T=Object.freeze({a:{name:'CÀ PHÊ'},b:{name:'PHỞ'}});", 'js/use.js': importT + 'drawSign(T[key].name);'});
  accepted({'js/data.js': "export const T=Object.freeze({['a']:'CÀ PHÊ',['b']:'PHỞ'});", 'js/use.js': importT + 'drawSign(T[key]);'});
  accepted({'js/data.js': "export const T={constructor:'CÀ PHÊ',prototype:'PHỞ'};", 'js/use.js': importT + 'drawSign(T[key]);'});
  accepted({'js/data.js': 'export const T=[`CÀ PHÊ`,"PHỞ",-1,+1];', 'js/use.js': reads[1]});
  accepted({'js/data.js': "const T='CÀ PHÊ';export {T};", 'js/use.js': importT + 'drawSign(T);'});
  accepted({'js/data.js': "throw Error('must never execute');" + data, 'js/use.js': reads[0]});
  accepted({'js/data.js': data, 'js/use.js': reads[0], 'js/other.js': importT + 'function unrelated(T){T.push(external);}'});
});

test('TXP2c every shipped importer must preserve the root and all nested containers', () => {
  for (const other of unsafe) refused({'js/data.js': data, 'js/use.js': reads[0], 'js/other.js': other});
  for (const other of nestedUnsafe) refused({'js/data.js': "export const T=[{name:'CÀ PHÊ'},{name:'PHỞ'}];", 'js/use.js': importT + 'drawSign(T[i].name);', 'js/other.js': other});
  for (const other of [
    "import * as ns from './data.js';Object.values(ns)[0].push(external);",
    "import * as ns from './data.js';Object.values(ns)[9].push(external);",
    "import * as ns from './data.js';Object.entries(ns)[9][1].push(external);",
    "import * as ns from './data.js';helper(Object.values(ns));",
  ]) refused({'js/data.js': data, 'js/use.js': reads[0], 'js/other.js': other});
  refused({'js/data.js': "export const T={'2':'PHỞ','1':{name:'CÀ PHÊ'}};", 'js/use.js': importT + "drawSign(T['1'].name);", 'js/other.js': importT + 'Object.values(T)[0].name=external;'});
});

test('TXP2c exporter mutation, alias and escape cannot earn authority from const or freeze', () => {
  for (const tail of ['T.push(external);', 'helper(T);', 'const alias=T;', 'export function leak(){return T;}', 'delete T[0];', 'Object.assign(T,external);']) {
    refused({'js/data.js': data + tail, 'js/use.js': reads[0]});
  }
  for (const source of ["export let T=['CÀ PHÊ','PHỞ'];", "export const T=['CÀ PHÊ',external];", "export const T=[...external];", "export const T=['CÀ PHÊ',null];", "export const T={get name(){return 'CÀ PHÊ';}};", "const Object={freeze:helper};export const T=Object.freeze(['CÀ PHÊ','PHỞ']);", "Object.freeze=helper;" + data]) {
    refused({'js/data.js': source, 'js/use.js': reads[0]});
  }
});

test('TXP2c harmless namespace, dynamic, length, in and aggregate reads preserve the table', () => {
  for (const other of [
    importT + "const size=T.length;const has='0' in T;Object.keys(T);Object.values(T);Object.entries(T);",
    "import * as ns from './data.js';const size=ns.T.length;",
    "(await import('./data.js')).T[0];",
    "const ns=await import('./data.js');ns.T[0];",
    "import('./data.js').then(ns=>{ns.T[0];});",
    "import('./data.js').then(ns=>ns.T[0]);",
    "await import('./data.js');",
  ]) accepted({'js/data.js': data, 'js/use.js': reads[0], 'js/other.js': other});
  for (const other of [
    "import * as ns from './data.js';for(const table of Object.values(ns))table[0];",
    "import * as ns from './data.js';Object.values(ns).forEach(table=>{table[0];});",
    "import * as ns from './data.js';for(const entry of Object.entries(ns))entry[1][0];",
  ]) accepted({'js/data.js': data, 'js/use.js': reads[0], 'js/other.js': other});
  accepted({'js/data.js': data, 'js/use.js': "import {T} from '/js/data.js#literal';drawSign(T[i]);"});
  accepted({'js/data.mjs': data, 'js/use.js': "import {T} from './data.mjs?literal';drawSign(T[i]);"});
});

test('TXP2c replaced or escaped shared intrinsics cannot certify imported table operations', () => {
  for (const other of ['Object.freeze=helper;', 'const alias=Object;alias.freeze=helper;', 'Array.prototype.forEach=helper;', 'const prototype=Array.prototype;prototype.forEach=helper;', 'globalThis.Object.freeze=helper;', "const g=globalThis;g['Object'].freeze=helper;"]) {
    const use = /Array/.test(other) ? reads[3] : reads[0];
    refused({'js/data.js': data, 'js/use.js': use, 'js/other.js': other});
  }
  accepted({'js/data.js': data, 'js/use.js': reads[0], 'js/other.js': 'globalThis.state=1;function f(Object){Object.freeze=helper;}'});
  for (const other of [importT + 'T.__proto__.forEach=helper;', importT + 'const prototype=T.__proto__;prototype.forEach=helper;']) {
    refused({'js/data.js': data, 'js/use.js': reads[3], 'js/other.js': other});
  }
  refused({'js/data.js': "export const T=['CÀ PHÊ','PHỞ'];", 'js/use.js': reads[0], 'js/other.js': 'Array.prototype[Symbol.iterator]=helper;'});
});

test('TXP2c identical literal offsets in distinct exporters keep both source paths', () => {
  const files = {'js/data.js': data, 'js/second.js': data,
    'js/use.js': "import {T as A} from './data.js';import {T as B} from './second.js';function label(t){drawSign(t);}label(A[i]);label(B[i]);"};
  const {context} = accepted(files);
  assert.deepEqual([...new Set(context.signs.flatMap(s => s.origins.map(o => o.path)))].sort(), ['js/data.js', 'js/second.js']);
});

test('TXP2c HTML inline module consumers participate in both proof and invalidation', () => {
  const files = {'js/data.js': data, 'js/use.js': reads[0], 'index.html': '<!doctype html><script type="module">import {T} from "./js/data.js";T[0];</script>'};
  accepted(files);
  const html = classify({...files, 'index.html': '<!doctype html><script type="module">import {T} from "./js/data.js";for(const t of T)drawSign(t);</script>'}, 'index.html');
  assert.deepEqual(html.errors, []);
  assert.deepEqual([...new Set(html.context.signs.map(s => s.text))], ['CÀ PHÊ', 'PHỞ']);
  for (const use of ['T.push(external);', 'helper(T);']) refused({...files, 'index.html': `<script type="module">import {T} from './js/data.js';${use}</script>`});
  refused({...files, 'index.html': "<script type='module'>const ns=await import('./js/data.js');helper(ns);</script>"});
});

test('TXP2c targets outside list and source snapshots cannot supply literals', () => {
  const files = {'js/data.js': data, 'js/use.js': reads[0]};
  const missing = classify(files, 'js/use.js', ['js/use.js']);
  assert.ok(missing.errors.some(e => /source-context/.test(e)));
  assert.equal(missing.counts.has('js/data.js'), false);
  assert.ok(classifySourceText({path: 'js/use.js', source: reads[0]}).signs.some(s => s.unknown));
  const {modules} = provider(files);
  assert.ok(classifySourceText({path: 'js/use.js', source: reads[0] + 'helper(T);', modules}).signs.some(s => s.unknown));
});

test('TXP2c providers memoize sources and keep caches separate across snapshots and call order', () => {
  const files = {'js/data.js': data, 'js/use.js': reads[0], 'js/other.js': reads[1]};
  const {modules, counts} = provider(files);
  const run = path => classifySourceText({path, source: files[path], modules});
  const first = run('js/use.js'); run('js/other.js');
  assert.deepEqual(run('js/use.js'), first);
  assert.ok([...counts.values()].every(n => n === 1));
  const changed = {...files, 'js/data.js': data + 'helper(T);'};
  refused(changed);
  assert.deepEqual(run('js/use.js'), first);
  const unsafeFiles = {...files, 'js/second.js': importT + 'drawSign(T[i]);', 'js/patch.js': 'Object.freeze=helper;'};
  const left = provider(unsafeFiles).modules, right = provider(unsafeFiles).modules;
  const analyze = (modules, path) => classifySourceText({path, source: unsafeFiles[path], modules});
  const l1 = analyze(left, 'js/use.js'), l2 = analyze(left, 'js/second.js');
  assert.deepEqual(analyze(right, 'js/second.js'), l2);
  assert.deepEqual(analyze(right, 'js/use.js'), l1);
});

test('TXP2c imported literal sets retain both TXP2 member bounds and escaped-literal refusal', () => {
  const distinct = Array.from({length: 2049}, (_, i) => 'CÀ PHÊ ' + i);
  let r = refused({'js/data.js': `export const T=${JSON.stringify(distinct)};`, 'js/use.js': reads[1]});
  assert.ok(r.context.signs.some(s => /members > 2048/.test(s.reason)));
  const many = Array(65537).fill('CÀ PHÊ');
  r = refused({'js/data.js': `export const T=${JSON.stringify(many)};`, 'js/use.js': reads[1]});
  assert.ok(r.context.signs.some(s => /member evaluations > 65536/.test(s.reason)));
  refused({'js/data.js': String.raw`export const T=['PHỞ','C\u00c0 PHÊ'];`, 'js/use.js': reads[1]});
});

test('TXP2c runtime-selected brand literals still name the offending member and hit the raw scan', () => {
  const source = `export const T=Object.freeze(['CÀ PHÊ',${JSON.stringify(token)}]);`;
  const r = classify({'js/data.js': source, 'js/use.js': reads[0]});
  assert.ok(r.errors.some(e => e.includes(token)));
  assert.ok(r.context.signs.some(s => s.text === token && !s.unknown));
  assert.ok(signFindings('js/use.js', reads[0], r.rules).fresh.includes(token));
  assert.ok(scanBrandText('js/data.js', source).hits.length);
});

test('TXP2c plans bind tables, policy and importer census to each selected git commit', t => {
  const f = fixture(t), a = f.commit(), pa = f.plan(a);
  assert.deepEqual(pa.errors, []);
  f.write('js/data.js', `export const T=Object.freeze(['CÀ PHÊ',${JSON.stringify(token)}]);`);
  const b = f.commit(), pb = f.plan(b);
  assert.ok(pb.errors.some(e => /js\/use\.js/.test(e) && e.includes(token)));
  assert.ok(pb.errors.some(e => e.startsWith('brand: js/data.js:') && e.includes(token)));
  f.write('js/data.js', data + 'helper(T);');
  const digest = p => p; // Includes rules/provider: repeated public plans remain deep-equal.
  assert.deepEqual(digest(f.plan(b)), digest(pb));
  assert.deepEqual(digest(f.plan(a)), digest(pa));
  f.git('update-ref', 'refs/heads/unrelated', b);
  assert.deepEqual(digest(f.plan(a)), digest(pa));
  f.write('js/data.js', data); f.write('js/other.js', importT + 'T.push(external);');
  const c = f.commit();
  assert.ok(f.plan(c).errors.some(e => /js\/use\.js:.*source-context/.test(e)));
  assert.deepEqual(digest(f.plan(a)), digest(pa));
  f.write('tools/pages_manifest.json', JSON.stringify({include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}], exclude: [{glob: 'js/data.js'}, {glob: 'js/other.js'}]}));
  const d = f.commit();
  assert.ok(f.plan(d).errors.some(e => /js\/use\.js:.*source-context/.test(e)));
  assert.deepEqual(digest(f.plan(b)), digest(pb));
});

test('TXP2c provider and source inspection read each selected blob object at most once per plan', async t => {
  const f = fixture(t);
  f.write('js/duplicate.js', data); f.write('js/data.js', data);
  const a = f.commit();
  // Both parts belong to this disposable repo; no historical Git input is required.
  const objects = ['js/data.js', 'js/use.js', 'js/assets.js', 'js/glbparts.js'].map(p => f.git('rev-parse', [a, p].join(':')));
  assert.equal(f.git('rev-parse', [a, 'js/duplicate.js'].join(':')), objects[0]);
  const cp = (await import('node:child_process')).default;
  const {syncBuiltinESMExports} = await import('node:module');
  const original = cp.execFileSync, counts = new Map();
  cp.execFileSync = function(command, args, options) {
    const i = command === 'git' ? args.indexOf('cat-file') : -1;
    if (i >= 0 && args.includes(f.repo)) {
      const ids = args[i + 1] === 'blob' ? [args[i + 2]] : String(options?.input || '').trim().split('\n');
      for (const oid of ids) if (objects.includes(oid)) counts.set(oid, (counts.get(oid) || 0) + 1);
    }
    return original.call(this, command, args, options);
  };
  syncBuiltinESMExports();
  try {
    assert.deepEqual(f.plan(a).errors, []);
    assert.deepEqual(objects.map(oid => counts.get(oid)), objects.map(() => 1));
  } finally { cp.execFileSync = original; syncBuiltinESMExports(); }
});

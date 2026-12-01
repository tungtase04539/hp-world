import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const tool = new URL('../../tools/qa/mac/lm_face_census.mjs', import.meta.url);
const root = new URL('../../', import.meta.url);
// Independent oracle: XY-plane counterclockwise triangle, facing positive Z.
const triangle = () => ({ p: [0, 0, 0, 2, 0, 0, 0, 3, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1], i: [0, 1, 2] });
const categories = ['degenerate', 'opposed', 'aligned', 'ambiguous', 'zeroNormal', 'invalidNormal', 'invalidIndex', 'invalidPosition', 'numericOverflow'];
const counts = overrides => Object.fromEntries(categories.map(key => [key, overrides[key] || 0]));
const run = (args, extra = {}) => spawnSync(process.execPath, args, {
  cwd: fileURLToPath(root), encoding: 'utf8', timeout: 90000, killSignal: 'SIGKILL', maxBuffer: 8 * 1024 * 1024, ...extra,
});
const preloadEnv = source => ({ ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --import=data:text/javascript;base64,${Buffer.from(source).toString('base64')}` });
const replaceBuilder = source => preloadEnv(`import {registerHooks} from 'node:module';
  if(process.argv.includes('--child'))registerHooks({load(url,context,next){
    return url===${JSON.stringify(new URL('js/lm/rap78.js', root).href)}?{format:'module',source:${JSON.stringify(source)},shortCircuit:true}:next(url,context);
  }});`);

test('NX253 face census exports and independent geometry oracle', { timeout: 300000 }, async t => {
  let census;
  try { census = await import(tool); }
  catch (error) { assert.fail(`NX253: missing new module tools/qa/mac/lm_face_census.mjs (${error.code || error.message})`); }
  assert.equal(census.FACE_CENSUS_SCHEMA, 'hp.lm.face-census/1');
  assert.equal(typeof census.auditFaces, 'function');
  assert.equal(typeof census.summarizeFaces, 'function');
  const { auditFaces, summarizeFaces } = census;

  await t.test('CCW aligned and reversed winding use geometry, not normal length', () => {
    const a = auditFaces(triangle());
    assert.deepEqual(a.counts, counts({ aligned: 1 }));
    assert.equal(a.rawTris, 1);
    assert.equal(a.vertexCount, 3);
    assert.equal(a.indexCount, 3);
    assert.deepEqual(a.ranges.crossLengthSquared, [36, 36]);
    assert.deepEqual(a.ranges.agreement, [1, 1]);
    assert.deepEqual(a.examples, {});
    assert.deepEqual(a.validation.errors, []);
    const reversed = { ...triangle(), i: [0, 2, 1] };
    const b = auditFaces(reversed);
    assert.deepEqual(b.counts, counts({ opposed: 1 }));
    assert.deepEqual(b.examples.opposed, [0]);
    assert.deepEqual(b.ranges.agreement, [-1, -1]);
  });

  await t.test('duplicate indices and collinear vertices are degenerate', () => {
    const a = auditFaces({ ...triangle(), i: [0, 0, 2, 2, 1, 1] });
    assert.deepEqual(a.counts, counts({ degenerate: 2 }));
    assert.deepEqual(a.examples.degenerate, [0, 1]);
    const b = auditFaces({ ...triangle(), p: [1, 2, 3, 2, 4, 6, 3, 6, 9] });
    assert.deepEqual(b.counts, counts({ degenerate: 1 }));
    assert.deepEqual(b.ranges.crossLengthSquared, [0, 0]);
  });

  await t.test('scale, translation and the absolute/relative area thresholds', () => {
    for (const scale of [1e-4, 1, 1e6]) {
      const packet = triangle();
      packet.p = packet.p.map((v, j) => v * scale + [17 * scale, -23 * scale, 31 * scale][j % 3]);
      const a = auditFaces(packet);
      assert.deepEqual(a.counts, counts({ aligned: 1 }));
      const expected = Math.max(1e-24, (13 * scale * scale) ** 2 * 1e-24);
      assert.ok(Math.abs(a.degenerateCrossLengthSquared - expected) <= expected * 1e-12);
      assert.ok(Math.abs(a.ranges.crossLengthSquared[0] / (36 * scale ** 4) - 1) < 1e-12);
    }
    for (const [height, category] of [[1e-12, 'degenerate'], [1.01e-12, 'aligned']]) {
      const a = auditFaces({ ...triangle(), p: [0, 0, 0, 1, 0, 0, 0, height, 0] });
      assert.equal(a.counts[category], 1);
    }
    const relative = auditFaces({ ...triangle(), p: [0, 0, 0, 1e6, 0, 0, 0, 0.99e-6, 0] });
    assert.equal(relative.degenerateCrossLengthSquared, 1e24 * 1e-24);
    assert.equal(relative.counts.degenerate, 1);
  });

  await t.test('mean authored normal is normalized and diagonal geometry is respected', () => {
    const packet = { p: [0, 0, 0, 1, 0, 1, 0, 1, 0], n: [-1, 0, 1, -1, 0, 1, -100, 0, 100], i: [0, 1, 2] };
    const a = auditFaces(packet);
    assert.equal(a.counts.aligned, 1);
    assert.ok(Math.abs(a.ranges.agreement[0] - 1) < 1e-14);
    // Mean (2, 0, -1): two small forward normals cannot outvote a large reverse normal.
    const weighted = auditFaces({ ...triangle(), n: [2, 0, 1, 2, 0, 1, 2, 0, -5] });
    assert.equal(weighted.counts.opposed, 1);
    assert.ok(Math.abs(weighted.ranges.agreement[0] + 1 / Math.sqrt(5)) < 1e-14);
  });

  await t.test('zero, cancelled, nonfinite, missing and perpendicular normals remain distinct', () => {
    for (const n of [Array(9).fill(0), [0, 0, 1, 0, 0, -1, 0, 0, 0]]) {
      const a = auditFaces({ ...triangle(), n });
      assert.deepEqual(a.counts, counts({ zeroNormal: 1 }));
      assert.deepEqual(a.examples.zeroNormal, [0]);
    }
    for (const bad of [NaN, Infinity]) {
      const a = auditFaces({ ...triangle(), n: [0, 0, bad, 0, 0, 1, 0, 0, 1] });
      assert.deepEqual(a.counts, counts({ invalidNormal: 1 }));
      assert.equal(a.validation.nonFiniteNormals, 1);
    }
    const missing = auditFaces({ ...triangle(), n: [] });
    assert.equal(missing.counts.invalidNormal, 1);
    assert.ok(missing.validation.errors.some(message => message.includes('n.length')));
    const perpendicular = auditFaces({ ...triangle(), n: [1, 0, 0, 1, 0, 0, 1, 0, 0] });
    assert.deepEqual(perpendicular.counts, counts({ ambiguous: 1 }));
    for (const [dot, category] of [[-.051, 'opposed'], [-.049, 'ambiguous'], [.049, 'ambiguous'], [.051, 'aligned']]) {
      const normal = [Math.sqrt(1 - dot * dot), 0, dot];
      assert.equal(auditFaces({ ...triangle(), n: [...normal, ...normal, ...normal] }).counts[category], 1);
    }
  });

  await t.test('malformed indices, cardinalities and nonfinite positions are never discarded', () => {
    const a = auditFaces({ ...triangle(), i: [0, 1, 3, 0, -1, 2, 0, 1.5, 2, 0, NaN, 2, 0, 1, Infinity, 1, 2] });
    assert.equal(a.rawTris, 17 / 3);
    assert.equal(a.indexCount, 17);
    assert.deepEqual(a.counts, counts({ invalidIndex: 5 }));
    assert.deepEqual(a.examples.invalidIndex, [0, 1, 2, 3, 4]);
    assert.equal(a.validation.invalidIndexValues, 5);
    assert.equal(a.validation.trailingIndexValues, 2);
    assert.ok(a.validation.errors.some(message => message.includes('i.length')));
    const b = auditFaces({ ...triangle(), p: [0, 0, 0, 2, 0, NaN, 0, 3, 0, 9] });
    assert.equal(b.validation.trailingPositionValues, 1);
    assert.equal(b.validation.nonFinitePositions, 1);
    assert.deepEqual(b.counts, counts({ invalidPosition: 1 }));
    assert.ok(b.validation.errors.some(message => message.includes('p.length')));
    assert.throws(() => auditFaces({ p: 'bad', n: [], i: [] }), /p.*array/i);
    const overflow = auditFaces({ ...triangle(), p: [0, 0, 0, 1e200, 0, 0, 0, 1e200, 0] });
    assert.equal(overflow.counts.numericOverflow, 1);
    assert.doesNotMatch(JSON.stringify(overflow), /NaN|Infinity/);
  });

  await t.test('ordinary and typed inputs are unchanged, output and example caps are deterministic', () => {
    const plain = triangle(); plain.i = Array.from({ length: 15 }, () => [0, 2, 1]).flat();
    for (const values of Object.values(plain)) Object.freeze(values);
    Object.freeze(plain);
    const before = JSON.stringify(plain);
    const a = auditFaces(plain);
    const typed = { p: new Float64Array(plain.p), n: new Float32Array(plain.n), i: new Uint32Array(plain.i) };
    const copies = Object.values(typed).map(values => [...values]);
    assert.deepEqual(auditFaces(typed), a);
    assert.deepEqual(Object.values(typed).map(values => [...values]), copies);
    assert.equal(JSON.stringify(plain), before);
    assert.equal(a.counts.opposed, 15);
    assert.deepEqual(a.examples.opposed, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.equal(JSON.stringify(a), JSON.stringify(auditFaces(plain)));
    assert.equal(auditFaces({ p: [], n: [], i: [] }).rawTris, 0);
  });

  await t.test('material/band aggregates preserve buffer provenance and ignore input order', () => {
    const row = (module, material, band, builder, packet, metadata = {}) => ({ tier: 1, module, file: module + '.js', material, band, builder, metadata, audit: auditFaces(packet) });
    const rows = [row('b', 'stone', 'core', 0, triangle()), row('a', 'flat', 'near', 3, { ...triangle(), i: [0, 2, 1] }, { side: 'DOUBLE_SIDED', alphaTest: .5, nearR: 220 }),
      row('a', 'flat', 'core', 0, triangle()), row('a', 'flat', 'near', 1, { ...triangle(), i: [0, 0, 0] })];
    const snapshot = structuredClone(rows), a = summarizeFaces(rows);
    assert.deepEqual(a.map(bucket => [bucket.module, bucket.material, bucket.band]), [['a', 'flat', 'core'], ['a', 'flat', 'near'], ['b', 'stone', 'core']]);
    assert.equal(a[1].rawTris, 2);
    assert.deepEqual(a[1].counts, counts({ degenerate: 1, opposed: 1 }));
    assert.deepEqual(a[1].examples.opposed, [{ builder: 3, triangle: 0 }]);
    assert.deepEqual(a[1].examples.degenerate, [{ builder: 1, triangle: 0 }]);
    assert.deepEqual(a[1].buffers.map(buffer => buffer.builder), [1, 3]);
    assert.ok(a[1].metadata.some(metadata => metadata.side === 'DOUBLE_SIDED' && metadata.alphaTest === .5 && metadata.nearR === 220));
    assert.deepEqual(rows, snapshot);
    assert.equal(JSON.stringify(a), JSON.stringify(summarizeFaces([...rows].reverse())));
    assert.deepEqual(summarizeFaces([]), []);
  });

  await t.test('namespace import performs no census, I/O, DOM, GPU or child work', () => {
    const probe = `import * as fs from 'node:fs'; import * as cp from 'node:child_process'; import {syncBuiltinESMExports,registerHooks} from 'node:module';
      const source=fs.readFileSync(new URL(${JSON.stringify(tool.href)}),'utf8');
      registerHooks({load(url,context,next){return url===${JSON.stringify(tool.href)}?{format:'module',source,shortCircuit:true}:next(url,context)}});
      const fail=()=>{throw Error('NX253 unexpected side effect')};
      for(const key of ['readFileSync','writeFileSync','readdirSync','statSync','openSync'])fs.default[key]=fail;
      for(const key of ['readFile','writeFile','readdir','stat','open'])fs.default.promises[key]=fail;
      for(const key of ['spawn','spawnSync','exec','execFile','execSync','execFileSync','fork'])cp.default[key]=fail;
      syncBuiltinESMExports();globalThis.fetch=fail;globalThis.document=new Proxy({}, {get:fail});
      const ns=await import(${JSON.stringify(tool.href)});if(ns.FACE_CENSUS_SCHEMA!=='hp.lm.face-census/1')fail();
      const a=ns.auditFaces(${JSON.stringify(triangle())});if(a.counts.aligned!==1)fail();`;
    const child = run(['--input-type=module', '-e', probe]);
    assert.equal(child.status, 0, child.error?.message || child.stderr);
    assert.equal(child.stdout, '');
  });

  await t.test('CLI smoke audits an explicit real-builder subset in both isolated tiers', () => {
    const child = run([fileURLToPath(tool), '--modules', 'rap78,thcsnq', '--out', '-']);
    assert.equal(child.status, 0, child.error?.message || child.stderr);
    const report = JSON.parse(child.stdout);
    assert.equal(report.schema, census.FACE_CENSUS_SCHEMA);
    assert.equal(report.complete, true);
    assert.deepEqual(report.attempts.map(row => [row.tier, row.module, row.status]), [[1, 'rap78', 'OK'], [1, 'thcsnq', 'OK'], [3, 'rap78', 'OK'], [3, 'thcsnq', 'OK']]);
    assert.ok(report.attempts.every(row => row.rawTris > 0 && row.builders > 0 && row.buffers > 0));
    assert.ok(report.buckets.length > 0);
    assert.ok(report.buckets.every(row => ['rap78', 'thcsnq'].includes(row.module)));
    for (const file of ['js/lm/registry.js', 'js/lm/index.js', 'js/lm/kit.js', 'js/lm/rap78.js', 'js/lm/thcsnq.js']) assert.match(report.sources[file], /^[0-9a-f]{64}$/);
    assert.ok(Buffer.byteLength(child.stdout) <= 256 * 1024);
    assert.equal(report.limits.childDeadlineMs, 180000);
    assert.equal(report.limits.childOutputBytes, 512 * 1024 * 1024);
    assert.equal(report.virtual.webgl, false);
    assert.equal(report.virtual.worldBoot, false);
    assert.equal(report.virtual.network, false);
  });

  await t.test('a builder exception retains partial geometry, real sanitized message and ranked BUILD_ERROR', () => {
    const source = `export default {build(k){const B=k.builder();B.mat('flat').poly([[0,0,0],[1,0,0],[0,1,0]]);
      throw Error('NX253 injected builder problem at '+new URL(import.meta.url).pathname+'\\n    at hidden frame');}};`;
    const child = run([fileURLToPath(tool), '--modules', 'rap78', '--out', '-'], { env: replaceBuilder(source) });
    assert.equal(child.status, 0, child.error?.message || child.stderr);
    const report = JSON.parse(child.stdout);
    assert.equal(report.complete, true);
    assert.equal(report.attempts.length, 2);
    for (const attempt of report.attempts) {
      assert.equal(attempt.status, 'BUILD_ERROR');
      assert.equal(attempt.buildInvocations, 1);
      assert.equal(attempt.rawTris, null);
      assert.equal(attempt.observedRawTris, 1);
      assert.equal(attempt.message, 'NX253 injected builder problem at js/lm/rap78.js');
    }
    assert.equal(report.buckets.length, 2);
    assert.ok(report.buckets.every(bucket => bucket.rawTris === 1));
    assert.ok(report.findings.slice(0, 2).every(finding => finding.kind === 'BUILD_ERROR'));
    assert.ok(!child.stdout.includes(fileURLToPath(root)));
    assert.doesNotMatch(child.stdout, /hidden frame/);
    const importFailure = run([fileURLToPath(tool), '--modules', 'rap78', '--out', '-'], {
      env: replaceBuilder("throw Error('NX253 injected import failure');"),
    });
    assert.equal(importFailure.status, 0, importFailure.error?.message || importFailure.stderr);
    const failed = JSON.parse(importFailure.stdout);
    assert.ok(failed.attempts.every(attempt => attempt.status === 'BUILD_ERROR' && attempt.buildInvocations === 0 && attempt.rawTris === null));
    assert.deepEqual(failed.buckets, []);
  });

  await t.test('missing, malformed, corrupt and incomplete child frames cannot claim completion', () => {
    const fixtures = [
      ['missing', "process.exit(0)", /Missing.*child|Missing child/i],
      ['header', "process.stdout.write('unframed\\n');process.exit(0)", /Invalid child frame header/],
      ['length', "process.stdout.write('HP_FACE_CENSUS/1 99 '+ '0'.repeat(64)+'\\n{}\\n');process.exit(0)", /Invalid child frame length/],
      ['hash', "process.stdout.write('HP_FACE_CENSUS/1 2 '+ '0'.repeat(64)+'\\n{}\\n');process.exit(0)", /Invalid child frame hash/],
      ['coverage', `const body=JSON.stringify({schema:'hp.lm.face-census/1',tier:1,modules:[],attempts:[],rows:[]});
        process.stdout.write('HP_FACE_CENSUS/1 '+Buffer.byteLength(body)+' '+createHash('sha256').update(body).digest('hex')+'\\n'+body+'\\n');process.exit(0)`, /Incomplete child module coverage/],
    ];
    for (const [name, source, message] of fixtures) {
      const env = preloadEnv(`import {createHash} from 'node:crypto';const at=process.argv.indexOf('--child');
        if(at>=0&&process.argv[at+1]==='1'){${source}}`);
      const child = run([fileURLToPath(tool), '--modules', 'rap78', '--out', '-'], { env });
      assert.equal(child.status, 2, name + ': ' + (child.error?.message || child.stderr));
      const report = JSON.parse(child.stdout);
      assert.equal(report.complete, false, name);
      assert.equal(report.attempts.length, 2, name);
      assert.equal(report.attempts[0].status, 'CHILD_ERROR', name);
      assert.equal(report.attempts[0].rawTris, null, name);
      assert.match(report.attempts[0].message, message, name);
      assert.equal(report.attempts[1].status, 'OK', name);
      assert.ok(report.buckets.every(bucket => bucket.tier === 3), name);
    }
  });

  await t.test('deadline and output-limit errors fail closed with the required child bounds', () => {
    // Fault-inject OS child results without waiting 180 seconds or allocating
    // half a GiB. Assert the actual spawn options before returning each result.
    for (const code of ['ETIMEDOUT', 'ENOBUFS']) {
      const env = preloadEnv(`import cp from 'node:child_process';import {syncBuiltinESMExports} from 'node:module';
        if(!process.argv.includes('--child')){cp.spawnSync=(command,args,opt)=>{
          if(opt.timeout!==180000||opt.maxBuffer!==512*1024*1024||opt.killSignal!=='SIGKILL')throw Error('NX253 child bound mismatch');
          return {error:Object.assign(Error('injected child failure'),{code:${JSON.stringify(code)}}),status:null,signal:'SIGKILL',stdout:Buffer.alloc(0),stderr:Buffer.alloc(0)};
        };syncBuiltinESMExports();}`);
      const child = run([fileURLToPath(tool), '--modules', 'rap78', '--out', '-'], { env });
      assert.equal(child.status, 2, child.error?.message || child.stderr);
      const report = JSON.parse(child.stdout);
      assert.equal(report.complete, false);
      assert.equal(report.attempts.length, 2);
      assert.ok(report.attempts.every(attempt => attempt.status === 'CHILD_ERROR' && attempt.rawTris === null));
      assert.ok(report.findings.every(finding => finding.kind === 'CHILD_ERROR'));
      assert.match(report.attempts[0].message, code === 'ETIMEDOUT' ? /180s deadline/ : /ENOBUFS/);
    }
  });

  await t.test('malformed builder buffers are incomplete audit attempts, with no invented triangles', () => {
    const source = `export default {build(k){k.builder().bufs.set('flat|core',{mk:'flat',bk:'core',p:'bad',n:[],i:[]});}};`;
    const child = run([fileURLToPath(tool), '--modules', 'rap78', '--out', '-'], { env: replaceBuilder(source) });
    assert.equal(child.status, 2, child.error?.message || child.stderr);
    const report = JSON.parse(child.stdout);
    assert.equal(report.complete, false);
    assert.ok(report.attempts.every(attempt => attempt.status === 'AUDIT_ERROR' && attempt.rawTris === null));
    assert.ok(report.attempts.every(attempt => /p.*array/.test(attempt.auditMessage)));
    assert.deepEqual(report.buckets, []);
  });

  await t.test('the CPU child blocks network, asset images, workers and WebGL before builder work can use them', () => {
    const source = `export default {build(k){
      for(const action of [()=>fetch('https://example.invalid/'),()=>document.createElementNS('unused','img'),
        ()=>new Worker('unused'),()=>new WebSocket('unused'),()=>document.createElement('canvas').getContext('webgl2')]){
        let denied=false;try{action()}catch(error){denied=/CPU face census forbids/.test(error.message)}
        if(!denied)throw Error('NX253 forbidden capability escaped');
      }
      k.builder().mat('flat').poly([[0,0,0],[1,0,0],[0,1,0]]);
    }};`;
    const child = run([fileURLToPath(tool), '--modules', 'rap78', '--out', '-'], { env: replaceBuilder(source) });
    assert.equal(child.status, 0, child.error?.message || child.stderr);
    const report = JSON.parse(child.stdout);
    assert.equal(report.complete, true);
    assert.ok(report.attempts.every(attempt => attempt.status === 'OK' && attempt.rawTris === 1));
  });

  await t.test('oversized reports reduce examples to three while retaining every bucket and triangle', () => {
    const source = `export default {build(k){const B=k.builder();for(let j=0;j<120;j++)B.bufs.set('sample'+j+'|core',{
      mk:'sample'+j,bk:'core',p:[0,0,0,2,0,0,0,3,0],n:[0,0,1,0,0,1,0,0,1],i:Array.from({length:20},()=>[0,2,1]).flat()
    });}};`;
    const child = run([fileURLToPath(tool), '--modules', 'rap78', '--out', '-'], { env: replaceBuilder(source) });
    assert.equal(child.status, 0, child.error?.message || child.stderr);
    const report = JSON.parse(child.stdout);
    assert.equal(report.complete, true);
    assert.equal(report.buckets.length, 240);
    assert.equal(report.findings.length, 240);
    assert.ok(report.attempts.every(attempt => attempt.buffers === 120 && attempt.rawTris === 2400));
    assert.deepEqual(report.examples, { limit: 3, truncated: true, sizeReduction: true });
    assert.ok(report.buckets.every(bucket => bucket.counts.opposed === 20 && bucket.examples.opposed.length === 3));
    assert.ok(report.findings.every(finding => finding.examples.length === 3));
    assert.ok(Buffer.byteLength(child.stdout) <= 256 * 1024);
  });
});

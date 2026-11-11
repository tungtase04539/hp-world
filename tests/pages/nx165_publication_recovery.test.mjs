import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync, spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BUILD = process.env.NX165_BUILD_MODULE || pathToFileURL(path.join(ROOT, 'tools/build_pages.mjs')).href;
const PUBLISH = pathToFileURL(path.join(ROOT, 'tools/pages_publish.mjs')).href;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = {include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}]};
const evidence = process.env.NX165_EVIDENCE;
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
Object.assign(cleanEnv, {GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_SYSTEM: os.devNull,
  GIT_AUTHOR_DATE: '2026-11-01T00:00:00Z', GIT_COMMITTER_DATE: '2026-11-01T00:00:00Z'});

function command(command, args, options = {}) {
  const r = spawnSync(command, args, {env: cleanEnv, encoding: 'utf8', timeout: 25_000,
    maxBuffer: 2 * 1024 * 1024, ...options});
  if (r.error) throw r.error;
  return r;
}
function fixture() {
  const root = fs.mkdtempSync(path.join(process.env.NX165_TMP_ROOT || os.tmpdir(), 'nx165-'));
  const repo = path.join(root, 'repo'), out = path.join(root, 'release');
  fs.mkdirSync(repo);
  const git = (...a) => {
    const r = command('git', ['-c', 'commit.gpgsign=false', '-c', `core.hooksPath=${os.devNull}`, '-C', repo, ...a]);
    assert.equal(r.status, 0, r.stderr); return r.stdout.trim();
  };
  const write = (name, content) => { const f = path.join(repo, name); fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, content); };
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'fixture'); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'fixture'); git('config', 'user.email', 'fixture@example.invalid');
  write('storage.txt', 'self-made empty storage\n'); const storage = commit();
  write('index.html', '<!doctype html><!-- source-only --><script type="module" src="js/world.js"></script>');
  write('js/world.js', '/* source-only */ export const value=1;');
  write('js/vehicles.js', 'export const value=2;');
  write('js/assets.js', `const ASSETS_SHA = '${storage}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  write('js/glbparts.js', 'export const GLB_PART_BYTES=1024;');
  const oldCommit = commit(); write('js/world.js', '/* source-only */ export const value=3;'); const newCommit = commit();
  const child = path.join(root, 'child.mjs'), preload = path.join(root, 'inject.mjs'), trace = path.join(root, 'trace.jsonl');
  fs.writeFileSync(child, `import fs from 'node:fs';\nimport {buildPages} from ${JSON.stringify(BUILD)};\nconst options=JSON.parse(process.env.NX165_OPTIONS);\ntry {const result=process.env.NX165_ACTION==='recover'?(await import(${JSON.stringify(PUBLISH)})).recoverPagesPublication(options):buildPages(options);console.log(JSON.stringify({ok:true,sha:result.sha,summary:result.summary,out:result.out,result}));}\ncatch(error){console.error(error.stack);process.exitCode=17;}\n`);
  fs.writeFileSync(preload, preloadSource());
  const run = (commit = newCommit, fault = null, extra = {}) => command(process.execPath, ['--import', preload, child], {
    env: {...cleanEnv, NX165_OPTIONS: JSON.stringify({repo, out, commit, manifest, ...extra}),
      NX165_OUT: out, NX165_TRACE: trace, NX165_FAULT: JSON.stringify(fault), NX165_ACTION: extra.action || 'build'},
  });
  return {root, repo, out, git, write, commit, oldCommit, newCommit, child, preload, trace, run,
    cleanup: () => fs.rmSync(root, {recursive: true, force: true})};
}
function preloadSource() {
  return String.raw`import fs from 'node:fs';
const RealDate=Date;
globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-11-02T00:00:00.000Z']));}static now(){return new RealDate('2026-11-02T00:00:00.000Z').getTime();}};
const out=process.env.NX165_OUT, trace=process.env.NX165_TRACE;
const fault=JSON.parse(process.env.NX165_FAULT||'null');
const rename=fs.renameSync, write=fs.writeFileSync, rm=fs.rmSync, unlink=fs.unlinkSync, append=fs.appendFileSync;
const faults=Array.isArray(fault)?fault:[fault];const fired=new Set(),counts={};
function event(point,detail={}){
 const count=counts[point]=(counts[point]||0)+1;
 append(trace,JSON.stringify({point,count,...detail})+'\n');
 const fault=faults.find((f,i)=>f&&!fired.has(i)&&f.point===point&&count===(f.count||1));
 if(fault){
  fired.add(faults.indexOf(fault));
  if(fault.mode==='partial-cleanup-kill'){const name=fs.readdirSync(detail.path).sort()[0];rm(detail.path+'/'+name,{recursive:true});process.kill(process.pid,'SIGKILL');}
  if(fault.mode==='partial-throw'||fault.mode==='partial-kill'){write(detail.file,'{');if(fault.mode==='partial-kill')process.kill(process.pid,'SIGKILL');}
  if(fault.mode==='kill')process.kill(process.pid,'SIGKILL');
  if(fault.mode==='barrier'){write(out+'.barrier',point);Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,25000);throw Error('barrier deadline');}
  const error=Error('NX165 injected '+point);error.code=fault.code||'EIO';throw error;
 }
}
fs.renameSync=function(from,to){
 const a=String(from),b=String(to);let point;
 if(a===out+'.tmp'&&b===out)point='candidate-rename';
 else if(a===out&&b===out+'.hpwpub/old')point='old-tree-rename';
 else if(a===out+'.build.json'&&b===out+'.hpwpub/old.build.json')point='old-receipt-rename';
 else if(b===out+'.build.json')point='receipt-rename';
 else if(a===out+'.hpwpub/old'&&b===out)point='rollback-tree-rename';
 else if(a===out&&b===out+'.tmp')point='rollback-candidate-rename';
 if(b===out+'.hpwpub/journal.json'||b===out+'.hpwpub'){const j=JSON.parse(fs.readFileSync(b===out+'.hpwpub'?a+'/journal.json':a,'utf8'));event('before:phase:'+j.phase,{journal:j});}
 if(point)event('before:'+point);
 const result=rename.call(this,from,to);
 if(b===out+'.hpwpub/journal.json'||b===out+'.hpwpub'){
  const j=JSON.parse(fs.readFileSync(b===out+'.hpwpub'?b+'/journal.json':b,'utf8'));event('phase:'+j.phase,{journal:j});
 }
 if(point)event('after:'+point);
 return result;
};
fs.writeFileSync=function(file,...args){
 const p=String(file);let point;
 if(p===out+'.build.json')point='direct-receipt-write';
 else if(p.startsWith(out+'.build.json.')&&p.endsWith('.tmp'))point='receipt-temp-write';
 else if(p.startsWith(out+'.hpwpub/new.build.json.')||p.startsWith(out+'.tmp/.hpw_pages_publish/new.build.json.'))point='snapshot-write';
 else if(p===out+'.tmp/js/world.js')point='candidate-bytes-write';
 if(point)event('before:'+point,{file:p});
 const result=write.call(this,file,...args);
 if(point)event('after:'+point,{file:p});return result;
};
fs.rmSync=function(file,...args){const p=String(file),owned=p===out||p===out+'.hpwpub/old';if(owned)event('before:remove-tree',{path:p});const result=rm.call(this,file,...args);if(owned)event('after:remove-tree',{path:p});return result;};
fs.unlinkSync=function(file,...args){const old=String(file)===out+'.hpwpub/old.build.json';if(old)event('before:cleanup-receipt');const result=unlink.call(this,file,...args);if(old)event('after:cleanup-receipt');return result;};
`;
}
function pair(out) {
  if (!fs.existsSync(out)) return {tree: null, receipt: fs.existsSync(out + '.build.json') ? sha(fs.readFileSync(out + '.build.json')) : null};
  const files = [];
  function walk(dir, prefix = '') {
    for (const name of fs.readdirSync(dir).sort()) {
      const file = path.join(dir, name), rel = prefix + name, stat = fs.lstatSync(file);
      assert.ok(!stat.isSymbolicLink(), rel);
      if (stat.isDirectory()) { files.push([rel + '/', null]); walk(file, rel + '/'); }
      else files.push([rel, sha(fs.readFileSync(file))]);
    }
  }
  walk(out);
  return {tree: sha(JSON.stringify(files)), receipt: fs.existsSync(out + '.build.json') ? sha(fs.readFileSync(out + '.build.json')) : null, files};
}
function retain(name, data, f) {
  if (!evidence) return;
  fs.mkdirSync(evidence, {recursive: true});
  fs.writeFileSync(path.join(evidence, name + '.json'), JSON.stringify(data, null, 2) + '\n');
  if (f && fs.existsSync(f.trace)) fs.copyFileSync(f.trace, path.join(evidence, name + '.trace.jsonl'));
}

test('NX165 buildPages preserves the old complete pair when tmp -> out rename fails', () => {
  const f = fixture(); let old, actual, result;
  try {
    const initial = f.run(f.oldCommit); assert.equal(initial.status, 0, initial.stderr);
    old = pair(f.out);
    result = f.run(f.newCommit, {point: 'before:candidate-rename', mode: 'throw'});
    assert.equal(result.status, 17, result.stdout + result.stderr);
    actual = pair(f.out);
    retain('rename-regression', {old, actual, result}, f);
    assert.deepEqual(actual, old, 'failed publication must preserve every old path/byte and the exact old receipt');
  } finally { retain('rename-regression-final', {old, actual, result}, f); f.cleanup(); }
});

function baseline(f) {
  assert.equal(f.run(f.oldCommit).status, 0);
  const old = pair(f.out), saved = path.join(f.root, 'saved-old');
  fs.cpSync(f.out, saved, {recursive: true}); fs.copyFileSync(f.out + '.build.json', saved + '.build.json');
  const newer = f.run(f.newCommit); assert.equal(newer.status, 0, newer.stderr);
  const next = pair(f.out);
  const reset = (first = false) => {
    for (const suffix of ['', '.tmp', '.build.json', '.hpwpub', '.hpwpub.lock', '.barrier']) {
      const file = f.out + suffix;
      assert.equal(path.dirname(file), f.root);
      fs.rmSync(file, {recursive: true, force: true});
    }
    if (!first) { fs.cpSync(saved, f.out, {recursive: true}); fs.copyFileSync(saved + '.build.json', f.out + '.build.json'); }
    fs.writeFileSync(f.trace, '');
  };
  return {old, next, reset};
}
function freshRecovery(f) {
  const r = f.run(f.newCommit, null, {action: 'recover'});
  assert.equal(r.status, 0, r.stdout + r.stderr); return r;
}
const phasePoints = ['prepared', 'old-moved', 'new-installed', 'receipt-installed', 'committed', 'cleaned'].map(p => 'phase:' + p);
const movePoints = ['old-tree-rename', 'old-receipt-rename', 'candidate-rename', 'receipt-rename'].flatMap(p => ['before:' + p, 'after:' + p]);
const cleanupPoints = ['before:remove-tree', 'after:remove-tree', 'before:cleanup-receipt', 'after:cleanup-receipt'];
const forwardPoint = point => point === 'phase:committed' || point === 'phase:cleaned' || cleanupPoints.includes(point) || point === 'before:phase:cleaned';

for (const mode of ['throw', 'kill']) {
  test(`NX165 full persisted-phase and filesystem-action matrix: ${mode}`, () => {
    const f = fixture(), rows = [];
    try {
      const b = baseline(f);
      const points = [...phasePoints, ...movePoints, 'before:phase:committed', 'before:phase:cleaned', ...cleanupPoints];
      for (const {first, priorJournal} of [{first: false, priorJournal: false}, {first: false, priorJournal: true}, {first: true, priorJournal: false}]) {
        for (const point of points.filter(p => !first || !/old-tree|old-receipt|remove-tree|cleanup-receipt/.test(p))) {
          b.reset(first);
          if (priorJournal) { const setup = f.run(f.oldCommit); assert.equal(setup.status, 0, setup.stderr); fs.writeFileSync(f.trace, ''); }
          const result = f.run(f.newCommit, {point, mode});
          assert.equal(mode === 'kill' ? result.signal : result.status, mode === 'kill' ? 'SIGKILL' : 17, `${point}: ${result.stdout}\n${result.stderr}`);
          const expected = forwardPoint(point) ? b.next : first ? {tree: null, receipt: null} : b.old;
          if (mode === 'throw') assert.deepEqual(pair(f.out), expected, `${first ? 'first' : 'replace'} ${point}: automatic exception recovery`);
          const before = pair(f.out), recovery = freshRecovery(f), actual = pair(f.out);
          assert.deepEqual(actual, expected, `${first ? 'first' : 'replace'} ${point}: fresh-process recovery`);
          const journal = JSON.parse(fs.readFileSync(f.out + '.hpwpub/journal.json'));
          assert.equal(journal.version, 'pages-publish/1');
          assert.deepEqual(Object.keys(journal.new).sort(), ['receiptSha256', 'treeDev', 'treeIno', 'treeSha256']);
          assert.equal(journal.new.treeSha256, b.next.tree);
          assert.equal(journal.new.receiptSha256, b.next.receipt);
          const recoveredSnapshot = snapshot(f.root, ['release', 'release.tmp', 'release.build.json', 'release.hpwpub']);
          const again = freshRecovery(f);
          assert.deepEqual(snapshot(f.root, ['release', 'release.tmp', 'release.build.json', 'release.hpwpub']), recoveredSnapshot, 'repeat recovery changes no path or byte');
          if (first && !forwardPoint(point)) {
            assert.ok(fs.existsSync(f.out + '.tmp/.hpw_pages_tmp'), 'first failure retains an owned candidate');
            const candidate = pair(f.out + '.tmp');
            assert.equal(sha(JSON.stringify(candidate.files.filter(([p]) => p !== '.hpw_pages_tmp'))), b.next.tree);
          }
          rows.push({first, priorJournal, point, mode, before, expected, actual, recovery, again});
          retain(`matrix-${mode}-${first ? 'first' : priorJournal ? 'journal' : 'legacy'}-${point.replaceAll(':', '-')}`, rows.at(-1), f);
        }
      }
      retain('matrix-' + mode, {old: b.old, new: b.next, rows});
    } finally { retain('matrix-' + mode + '-partial', rows, f); f.cleanup(); }
  });
}
function snapshot(root, names) {
  const rows = [];
  function visit(file, rel) {
    const s = fs.lstatSync(file);
    if (s.isSymbolicLink()) { rows.push([rel, 'link', fs.readlinkSync(file)]); return; }
    if (s.isDirectory()) { rows.push([rel, 'dir']); for (const n of fs.readdirSync(file).sort()) visit(path.join(file, n), rel + '/' + n); }
    else rows.push([rel, 'file', sha(fs.readFileSync(file))]);
  }
  for (const name of names) if (fs.existsSync(path.join(root, name))) visit(path.join(root, name), name);
  return rows;
}

test('NX165 rollback failure retains both verified identities for later fresh recovery', () => {
  const f = fixture();
  try {
    const b = baseline(f); b.reset();
    const result = f.run(f.newCommit, [{point: 'after:receipt-rename', mode: 'throw'}, {point: 'before:rollback-tree-rename', mode: 'throw'}]);
    assert.equal(result.status, 17); assert.match(result.stderr, /recovery retained/);
    assert.ok(fs.existsSync(f.out + '.hpwpub/old'));
    assert.ok(fs.existsSync(f.out + '.hpwpub/old.build.json'));
    assert.ok(fs.existsSync(f.out + '.hpwpub/new.build.json'));
    freshRecovery(f); assert.deepEqual(pair(f.out), b.old); freshRecovery(f);
    retain('rollback-failure', {result, old: b.old, new: b.next, recovered: pair(f.out)}, f);
    // The restored operation can be followed by another real build.
    const retry = f.run(f.newCommit); assert.equal(retry.status, 0, retry.stderr); assert.deepEqual(pair(f.out), b.next);
  } finally { f.cleanup(); }
});

test('NX165 process death inside rollback, including marker recreation gap, is restartable', () => {
  const f = fixture(), rows = [];
  try {
    const b = baseline(f);
    for (const point of ['before:rollback-candidate-rename', 'after:rollback-candidate-rename', 'before:rollback-tree-rename', 'after:rollback-tree-rename']) {
      b.reset();
      const result = f.run(f.newCommit, [{point: 'after:receipt-rename', mode: 'throw'}, {point, mode: 'kill'}]);
      assert.equal(result.signal, 'SIGKILL', result.stderr);
      freshRecovery(f); assert.deepEqual(pair(f.out), b.old); freshRecovery(f);
      rows.push({point, result, actual: pair(f.out)}); retain('rollback-kill-' + point.replaceAll(':', '-'), rows.at(-1), f);
    }
  } finally { retain('rollback-kills', rows); f.cleanup(); }
});

for (const phase of ['prepared', 'old-moved', 'new-installed', 'receipt-installed', 'committed', 'cleaned']) {
  test(`NX165 parent terminates a child at persisted ${phase} barrier; live contenders refuse`, async () => {
    const f = fixture(); let child; let timer;
    try {
      const b = baseline(f); b.reset();
      const env = {...cleanEnv, NX165_OPTIONS: JSON.stringify({repo: f.repo, out: f.out, commit: f.newCommit, manifest}),
        NX165_OUT: f.out, NX165_TRACE: f.trace, NX165_FAULT: JSON.stringify({point: 'phase:' + phase, mode: 'barrier'})};
      child = spawn(process.execPath, ['--import', f.preload, f.child], {env, stdio: ['ignore', 'pipe', 'pipe']});
      let stdout = '', stderr = ''; child.stdout.on('data', b => { stdout += b; }); child.stderr.on('data', b => { stderr += b; });
      const exit = new Promise((resolve, reject) => { child.once('exit', (code, signal) => resolve({code, signal})); child.once('error', reject); });
      timer = setTimeout(() => child.kill('SIGKILL'), 28_000);
      const deadline = performance.now() + 10_000;
      while (!fs.existsSync(f.out + '.barrier') && performance.now() < deadline && child.exitCode === null && child.signalCode === null) await new Promise(r => setTimeout(r, 10));
      assert.ok(fs.existsSync(f.out + '.barrier'), stdout + stderr);
      const before = snapshot(f.root, ['release', 'release.tmp', 'release.build.json', 'release.hpwpub']);
      const conflict = f.run(f.newCommit); assert.equal(conflict.status, 17); assert.match(conflict.stderr, /live lock owner/);
      const conflictingRecovery = f.run(f.newCommit, null, {action: 'recover'}); assert.equal(conflictingRecovery.status, 17); assert.match(conflictingRecovery.stderr, /live lock owner/);
      assert.deepEqual(snapshot(f.root, ['release', 'release.tmp', 'release.build.json', 'release.hpwpub']), before, 'contenders preserve the active operation');
      child.kill('SIGKILL'); const killed = await exit; assert.equal(killed.signal, 'SIGKILL');
      freshRecovery(f); const expected = ['committed', 'cleaned'].includes(phase) ? b.next : b.old;
      assert.deepEqual(pair(f.out), expected); freshRecovery(f);
      retain('parent-kill-' + phase, {phase, killed, conflict, conflictingRecovery, expected, actual: pair(f.out), stdout, stderr}, f);
    } finally {
      clearTimeout(timer);
      if (child && child.exitCode === null && child.signalCode === null) { child.kill('SIGKILL'); await new Promise(r => child.once('exit', r)); }
      f.cleanup();
    }
  });
}

test('NX165 successful builds preserve headers, stripping, receipt keys and return shape', () => {
  const f = fixture();
  try {
    const a = f.run(f.oldCommit); assert.equal(a.status, 0, a.stderr); const old = pair(f.out);
    const b = f.run(f.newCommit); assert.equal(b.status, 0, b.stderr); const next = pair(f.out);
    assert.notEqual(old.tree, next.tree); assert.notEqual(old.receipt, next.receipt);
    const headers = fs.readFileSync(path.join(f.out, '_headers'), 'utf8');
    assert.match(headers, /X-Robots-Tag: noindex/); assert.match(headers, /microphone=\(self\)/);
    assert.doesNotMatch(fs.readFileSync(path.join(f.out, 'index.html'), 'utf8'), /source-only|<!--/);
    assert.doesNotMatch(fs.readFileSync(path.join(f.out, 'js/world.js'), 'utf8'), /source-only|\/\*/);
    assert.match(fs.readFileSync(path.join(f.out, 'js/world.js'), 'utf8'), /value=3/);
    const r = JSON.parse(fs.readFileSync(f.out + '.build.json'));
    assert.deepEqual(Object.keys(r), ['sha', 'assetsSha', 'builtAt', 'summary', 'skippedIp', 'skippedRelease', 'partBytes', 'split', 'provenance', 'provenanceHits', 'signKnown', 'files']);
    assert.equal(r.sha, f.newCommit); assert.equal(r.files.length, r.summary.files);
    assert.equal(JSON.parse(b.stdout).sha, f.newCommit);
    assert.equal(JSON.parse(b.stdout).out, f.out);
    assert.deepEqual(JSON.parse(b.stdout).summary, r.summary);
    assert.ok(!fs.existsSync(f.out + '.tmp'));
    freshRecovery(f); assert.deepEqual(pair(f.out), next);
    retain('successful-build', {old, new: next, receipt: r, headers}, f);
  } finally { f.cleanup(); }
});

test('NX165 invalid plans preserve old pairs and create no parent/out/tmp/receipt/lock residue', () => {
  const f = fixture();
  try {
    assert.equal(f.run(f.oldCommit).status, 0); const old = pair(f.out);
    f.write('js/world.js', 'export const value="audit/";'); const bad = f.commit();
    const parent = path.join(f.root, 'never-created'), out = path.join(parent, 'release');
    for (const target of [out, f.out]) {
      const result = f.run(bad, null, {out: target}); assert.equal(result.status, 17); assert.match(result.stderr, /TỪ CHỐI DỰNG/);
      assert.ok(!fs.existsSync(parent)); assert.deepEqual(pair(f.out), old);
    }
    f.write('js/world.js', 'export const value=3;');
    f.write('assets/audio/unhashed.json', '{}'); const audio = f.commit();
    const result = f.run(audio, null, {out, manifest: {include: [...manifest.include, {glob: 'assets/audio/unhashed.json'}]}});
    assert.equal(result.status, 17); assert.match(result.stderr, /TỪ CHỐI DỰNG:[\s\S]*unverified audio/);
    assert.ok(!fs.existsSync(parent)); assert.deepEqual(pair(f.out), old);
    for (const suffix of ['', '.tmp', '.build.json', '.hpwpub', '.hpwpub.lock']) assert.ok(!fs.existsSync(out + suffix));
    retain('invalid-plan', {old, result, parentAbsent: !fs.existsSync(parent)}, f);
  } finally { f.cleanup(); }
});

test('NX165 partial backup cleanup and both committed journal writes recover forward', () => {
  const f = fixture(), rows = [];
  try {
    const b = baseline(f);
    for (const fault of [{point: 'before:remove-tree', mode: 'partial-cleanup-kill'},
      {point: 'phase:committed', count: 2, mode: 'kill'}, {point: 'phase:committed', count: 2, mode: 'throw'}]) {
      b.reset(); const result = f.run(f.newCommit, fault);
      assert.equal(fault.mode === 'throw' ? result.status : result.signal, fault.mode === 'throw' ? 17 : 'SIGKILL', result.stderr);
      freshRecovery(f); assert.deepEqual(pair(f.out), b.next); freshRecovery(f);
      rows.push({fault, result, actual: pair(f.out)}); retain('cleanup-' + fault.mode, rows.at(-1), f);
    }
  } finally { retain('partial-cleanup', rows); f.cleanup(); }
});

test('NX165 partial receipt writes and candidate byte failures preserve complete old pairs', () => {
  const f = fixture(), rows = [];
  try {
    const b = baseline(f);
    for (const fault of [
      {point: 'before:candidate-bytes-write', mode: 'throw'},
      {point: 'before:snapshot-write', mode: 'partial-throw'}, {point: 'before:snapshot-write', mode: 'partial-kill'},
      {point: 'before:receipt-temp-write', mode: 'partial-throw'}, {point: 'before:receipt-temp-write', mode: 'partial-kill'},
      {point: 'after:receipt-temp-write', mode: 'throw'}, {point: 'after:receipt-temp-write', mode: 'kill'},
    ]) {
      b.reset(); const result = f.run(f.newCommit, fault);
      assert.equal(fault.mode.includes('kill') ? result.signal : result.status, fault.mode.includes('kill') ? 'SIGKILL' : 17, result.stderr);
      freshRecovery(f); assert.deepEqual(pair(f.out), b.old); freshRecovery(f);
      assert.ok(!fs.readdirSync(f.root).some(name => /^release\.build\.json\..*\.tmp$/.test(name)), 'owned atomic receipt temporary file is cleaned');
      rows.push({fault, result, actual: pair(f.out)}); retain('write-failure-' + fault.point.replaceAll(':', '-') + '-' + fault.mode, rows.at(-1), f);
      const retry = f.run(f.newCommit); assert.equal(retry.status, 0, retry.stderr); assert.deepEqual(pair(f.out), b.next);
    }
  } finally { retain('write-failures', rows); f.cleanup(); }
});

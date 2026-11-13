import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
// Keep string literals opaque while balancing call arguments. A nested object's
// tmpRoot, a comment or a string containing one cannot satisfy the call contract.
function tokens(source) {
  return [...source.matchAll(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|\.\.\.|\|\||\?\?|=>|[^\s]/g)]
    .map(m => m[0]).filter(t => !t.startsWith('//') && !t.startsWith('/*'));
}
function endGroup(ts, start) {
  const stack = [], close = { '(': ')', '[': ']', '{': '}' };
  for (let i = start; i < ts.length; i++) {
    if (close[ts[i]]) stack.push(close[ts[i]]);
    else if ([')', ']', '}'].includes(ts[i])) {
      if (ts[i] !== stack.pop()) throw Error('unbalanced call expression');
      if (!stack.length) return i;
    }
  }
  throw Error('unterminated call expression');
}
function splitTop(ts) {
  const result = []; let start = 0;
  for (let i = 0; i < ts.length; i++) {
    if (['(', '[', '{'].includes(ts[i])) i = endGroup(ts, i);
    else if (ts[i] === ',') { result.push(ts.slice(start, i)); start = i + 1; }
  }
  if (start < ts.length) result.push(ts.slice(start));
  return result;
}
function binding(ts, name) {
  const found = [];
  for (let i = 0; i < ts.length - 3; i++) {
    if (ts[i] !== 'const' || ts[i + 1] !== name || ts[i + 2] !== '=') continue;
    let end = i + 3;
    while (end < ts.length && ![';', ','].includes(ts[end])) {
      if (['(', '[', '{'].includes(ts[end])) end = endGroup(ts, end);
      end++;
    }
    found.push(ts.slice(i + 3, end));
  }
  // Ambiguous/shadowed roots require an explicit, unambiguous local binding.
  return found.length === 1 ? found[0] : null;
}
function callArgs(ts, name) {
  const open = ts.indexOf('(');
  if (open < 0 || ts.slice(0, open).join('') !== name || endGroup(ts, open) !== ts.length - 1) return null;
  return splitTop(ts.slice(open + 1, -1));
}
function safeRoot(value, source, seen = new Set()) {
  if (!value) return false;
  const ts = value[0] === 'await' ? value.slice(1) : value;
  if (ts.some(t => /fixtures|FIXTURES/.test(t))) return false;
  if (ts.length === 1 && /^[A-Za-z_$][\w$]*$/.test(ts[0])) {
    if (seen.has(ts[0])) return false;
    return safeRoot(binding(source, ts[0]), source, new Set([...seen, ts[0]]));
  }
  if (callArgs(ts, 'os.tmpdir')?.length === 0) return true;
  // Existing explicit environment overrides retain an OS-temp default.
  if (ts[0] === 'process' && ts.slice(0, 5).join('').match(/^process\.env\.[A-Za-z_][\w]*$/) && ['||', '??'].includes(ts[5])) {
    return safeRoot(ts.slice(6), source, seen);
  }
  const mkdtemp = callArgs(ts, 'fs.mkdtemp');
  if (mkdtemp?.length === 1) return safeRoot(mkdtemp[0], source, seen);
  const join = callArgs(ts, 'path.join');
  if (join?.length >= 2 && join.slice(1).every(part => part.length === 1 && /^['"][A-Za-z0-9_-]+['"]$/.test(part[0]))) {
    return safeRoot(join[0], source, seen);
  }
  return false;
}
function censusViolations(source) {
  const ts = tokens(source), violations = [];
  for (let i = 0; i < ts.length - 1; i++) {
    if (ts[i] !== 'runRouteCensus' || ts[i + 1] !== '(') continue;
    const end = endGroup(ts, i + 1), args = splitTop(ts.slice(i + 2, end));
    let safe = false;
    if (args.length === 1 && args[0][0] === '{' && args[0].at(-1) === '}') {
      const props = splitTop(args[0].slice(1, -1));
      const roots = props.map((part, index) => ({ part, index })).filter(({ part }) => /^(?:tmpRoot|'tmpRoot'|"tmpRoot")$/.test(part[0]));
      if (roots.length === 1) {
        const { part, index } = roots[0];
        const value = part.length === 1 ? part : part[1] === ':' ? part.slice(2) : null;
        safe = !props.slice(index + 1).some(p => p[0] === '...') && safeRoot(value, ts);
      }
    }
    if (!safe) violations.push('runRouteCensus call ' + (violations.length + 1) + ' lacks an explicit safe tmpRoot');
    i = end;
  }
  return violations;
}
function memoryViolations(nx80, nx82, helper) {
  const failures = [], compact = s => tokens(s).join('');
  const a = compact(nx80), b = compact(nx82), scope = compact(helper);
  if (!scope.includes("'/sys/fs/cgroup/cgroup.procs'") || !scope.includes('newSet(members.map(p=>p.pid))') || !scope.includes('cgroupPids.every(') || !scope.includes('tracked.has(pid)') || !scope.includes('cgroupShared:!soleTenant') || !scope.includes('cgroupSoleTenantCurrent:soleTenant&&') || !scope.includes('sum+p.rss')) failures.push('missing cgroup sole-tenant membership proof');
  if (!a.includes("fixtureMemory(members,cgroupPids,group['memory.current'])") || !a.includes('if(scoped.cgroupSoleTenantCurrent!==null)cgroupSoleTenantPeak=Math.max(') || !a.includes("if(rssPeak>6656*1024*1024||cgroupSoleTenantPeak>6656*1024*1024)errors.push('cgroup memory budget')")) failures.push('nx80 container memory.current can decide a tree budget without sole-tenant proof');
  if (!b.includes("fixtureMemory(tree,cgroupPids,memory['memory.current'])") || !b.includes('if(scoped.cgroupSoleTenantCurrent!==null)cgroupSoleTenantPeak=Math.max(') || !b.includes("assert.ok(row.rssPeak<=6656*1024*1024,'cgroup memory budget')") || !b.includes("assert.ok(row.cgroupSoleTenantPeak<=6656*1024*1024,'cgroup memory budget')") || !b.includes("if(!row.cgroupShared)assert.ok(row.cgroupSamplePeak<=6656*1024*1024,'cgroup memory budget')")) failures.push('nx82 container memory.current can decide a tree budget without sole-tenant proof');
  if (/memoryCurrentPeak[<>]/.test(a) || /cgroupPeak[<>]/.test(b) || (b.match(/row\.cgroupSamplePeak[<>=]/g) || []).length !== 1) failures.push('an additional raw container budget comparison bypasses the sole-tenant guard');
  return failures;
}
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(dir, entry.name)) : entry.isFile() && /\.(?:mjs|js)$/.test(entry.name) ? [path.join(dir, entry.name)] : []);
}

test('CIFLAKY static scanner distinguishes owned temp roots from shared defaults', () => {
  const safe = "const parent=process.env.OUT||os.tmpdir();const tmpRoot=await fs.mkdtemp(path.join(parent,'nx102-owned-'));runRouteCensus({...options,tmpRoot});";
  assert.deepEqual(censusViolations(safe), []);
  for (const unsafe of [
    'runRouteCensus()', 'runRouteCensus({})', 'runRouteCensus({nested:{tmpRoot:os.tmpdir()}})',
    'runRouteCensus({tmpRoot:fixtures})', "runRouteCensus({tmpRoot:fileURLToPath(FIXTURES)})",
    "const tmpRoot=fixtures;runRouteCensus({tmpRoot});", 'runRouteCensus({tmpRoot:os.tmpdir(),...options})',
    'const tmpRoot=os.tmpdir();function bad(){const tmpRoot=fixtures;runRouteCensus({tmpRoot});}',
    'let tmpRoot=os.tmpdir();tmpRoot=fixtures;runRouteCensus({tmpRoot});',
    'runRouteCensus({/*tmpRoot:os.tmpdir()*/})', "runRouteCensus({note:'tmpRoot:os.tmpdir()'})",
  ]) assert.equal(censusViolations(unsafe).length, 1, unsafe);
  assert.deepEqual(censusViolations("// runRouteCensus()\nconst note='runRouteCensus()';"), []);
});

test('CIFLAKY every server/test runRouteCensus call supplies a non-fixture tmpRoot', () => {
  const failures = files(path.join(root, 'server/test')).flatMap(file => censusViolations(fs.readFileSync(file, 'utf8')).map(reason => path.relative(root, file) + ': ' + reason));
  assert.deepEqual(failures, []);
});

test('CIFLAKY fixture budgets retain tree RSS and a sole-tenant cgroup check', () => {
  const read = rel => fs.existsSync(path.join(root, rel)) ? fs.readFileSync(path.join(root, rel), 'utf8') : '';
  const a = read('tests/fixtures/nx80/runner.mjs'), b = read('tests/fixtures/nx82/consumer_runner.mjs'), helper = read('tests/fixtures/nx80/memory.mjs');
  assert.deepEqual(memoryViolations(a, b, helper), []);
  assert.ok(memoryViolations(a.replace('rssPeak > 6656', 'memoryCurrentPeak > 6656'), b, helper).length > 0, 'raw container gate must be rejected');
  assert.ok(memoryViolations(a, b.replace('if(!row.cgroupShared)', 'if(true)'), helper).length > 0, 'unguarded container assertion must be rejected');
  assert.ok(memoryViolations(a, b, helper.replace('tracked.has(pid)', 'true')).length > 0, 'membership proof cannot be removed');
  assert.ok(memoryViolations(a, b, helper.replace('new Set(members.map(p => p.pid))', 'new Set(cgroupPids)')).length > 0, 'the tracked set must come from the owned process tree');
  assert.ok(memoryViolations(a, b + '\nassert.ok(row.cgroupSamplePeak<=6656*1024*1024);', helper).length > 0, 'adding an unguarded raw assertion must fail even when a guarded one remains');
});

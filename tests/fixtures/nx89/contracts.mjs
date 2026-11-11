// Owned synthetic controls. No daemon, container engine, host paths or network.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { suiteResult, writePassingRun } from './consumer.mjs';

const resource = (kind = 'OOM', confirmed = false) => ({ kind, source: kind === 'TIMEOUT' ? 'deadline' : confirmed ? 'docker-oom' : 'outer-signal', confidence: kind === 'TIMEOUT' || confirmed ? 'confirmed' : 'suspected' });
const entry = (name, n = 0, opts = {}) => ({ id: `tests/nx89_${name}.test.mjs`, file: `tests/nx89_${name}.test.mjs`, group: 'net', cwd: '/w', args: [], rel: `tests/nx89_${name}.test.mjs`, serial: false, browser: false, n, ...opts });
const row = (e, status = 'pass', res) => ({ ...e, status, code: status === 'fail' ? 1 : 0, signal: null, why: '', failures: [], pass: status === 'pass' ? 1 : 0, fail: status === 'fail' ? 1 : 0, skipped: status === 'skip' ? 1 : 0, ...(res ? { resource: res } : {}) });
const junit = (body = '', fail = 0) => `<testsuites><testcase name="control">${body}</testcase><!-- tests 1 --><!-- pass ${1 - fail} --><!-- fail ${fail} --><!-- skipped 0 --><!-- todo 0 --><!-- cancelled 0 --></testsuites>\n`;
const detail = "[Error: test failed] { code: 'ERR_TEST_FAILURE', failureType: 'testCodeFailure', cause: 'test failed', exitCode: null, signal: 'SIGKILL' }";
const failure = (s = detail) => ({ type: 'testCodeFailure', message: 'test failed', detail: s });
const tap = (extra = '') => `TAP version 13\nnot ok 1 - control\n  ---\n  failureType: 'testCodeFailure'\n  exitCode: ~\n  signal: 'SIGKILL'\n  error: 'test failed'\n  code: 'ERR_TEST_FAILURE'\n${extra}  ...\n1..1\n# tests 1\n# pass 0\n# fail 1\n# skipped 0\n# todo 0\n# cancelled 0\n`;

export const cases = [
  ['resource classifier accepts only structured evidence, deadlines take priority', async (M) => {
    assert.equal(typeof M.classifyResourceOutcome, 'function');
    const classify = (result = { code: 1 }, failures = [], container = {}) => M.classifyResourceOutcome({ result, failures, container });
    assert.deepEqual(classify({ code: null, signal: 'SIGKILL' }), resource());
    assert.deepEqual(classify({ code: null, signal: 'SIGKILL', timedOut: true }, [failure()], { oomKilled: true }), resource('TIMEOUT'));
    assert.deepEqual(classify({ code: 1 }, [failure()]), { kind: 'OOM', source: 'node-test-signal', confidence: 'suspected' });
    assert.deepEqual(classify({ code: 1 }, [failure()], { oomKilled: true }), resource('OOM', true));
    assert.deepEqual(classify({ code: 137, signal: 'SIGKILL' }, [], { oomKilled: true }), resource('OOM', true));
    for (const result of [undefined, { missing: true }, { code: 137 }, { code: 1 }, { code: 0 }]) {
      assert.equal(M.classifyResourceOutcome({ result, failures: [], container: { oomKilled: true, exitCode: 137 } }), null);
    }
    const variants = [detail.replace("'test failed', exitCode", "'assertion', exitCode"), detail.replace('exitCode: null', 'exitCode: 137'), detail.replace("'SIGKILL'", "'SIGTERM'"), detail.replace("code: 'ERR_TEST_FAILURE'", "code: 'ERR_ASSERTION'"), detail.replace("cause: 'test failed'", "cause: { code: 'ERR_TEST_FAILURE', cause: 'test failed', exitCode: null, signal: 'SIGKILL' }"), `AssertionError: ${detail}`, `${detail}\nstack: SIGKILL`, detail.replace('signal:', 'message:'), detail.replace("signal: 'SIGKILL'", "signal: (() => { throw Error('must not execute') })()")];
    for (const s of variants) assert.equal(classify({ code: 1 }, [failure(s)]), null, s);
    assert.equal(classify({ code: 1 }, [{ ...failure(), type: 'AssertionError' }]), null);
    assert.deepEqual(classify({ code: 1 }, [failure("[Error: test failed] {\n signal: 'SIGKILL',\n exitCode: null,\n cause: 'test failed',\n failureType: 'testCodeFailure',\n code: 'ERR_TEST_FAILURE'\n}")]), { kind: 'OOM', source: 'node-test-signal', confidence: 'suspected' });
    assert.deepEqual(classify({ code: 1 }, M.parseTap(tap()).failures), { kind: 'OOM', source: 'node-test-signal', confidence: 'suspected' });
    assert.equal(classify({ code: 1 }, M.parseTap(tap().replace('exitCode: ~', "exitCode: 'null'")).failures), null, 'quoted null is a string, not a null exitCode');
    const parsed = M.parseTap(tap()).failures[0];
    assert.equal(parsed.code, 'ERR_TEST_FAILURE'); assert.equal(parsed.exitCode, null); assert.equal(parsed.signal, 'SIGKILL');
    const decoy = M.parseTap("not ok 1 - parent\n  ---\n  failureType: 'testCodeFailure'\n  error: |-\n    test failed\n    code: 'ERR_TEST_FAILURE'\n    exitCode: ~\n    signal: 'SIGKILL'\n  stack: |-\n    signal: 'SIGKILL'\n  ...\n").failures;
    assert.equal(classify({ code: 1 }, decoy), null);
    const embedded = M.parseTap(`TAP version 13\nnot ok 1 - outer assertion\n  ---\n  failureType: 'testCodeFailure'\n  error: |-\n    AssertionError: expected child success\n    not ok 1 - grandchild\n      ---\n      failureType: 'testCodeFailure'\n      exitCode: ~\n      signal: 'SIGKILL'\n      error: 'test failed'\n      code: 'ERR_TEST_FAILURE'\n      ...\n  code: 'ERR_ASSERTION'\n  stack: |-\n    at fixture (fixture.mjs:1:1)\n  ...\n1..1\n# tests 1\n# pass 0\n# fail 1\n# skipped 0\n`).failures;
    assert.equal(embedded.length, 1, 'grandchild TAP inside the assertion YAML scalar is opaque');
    assert.equal(classify({ code: 1 }, embedded), null);
  }],
  ['collect keeps missing/incomplete reports as ordinary fail and uses TAP fallback', async (M, root) => {
    const entries = Array.from({ length: 6 }, (_, n) => entry(String(n), n));
    fs.mkdirSync(path.join(root, 'j'), { recursive: true }); fs.mkdirSync(path.join(root, 'f'), { recursive: true });
    const records = entries.slice(1).map((e) => ({ n: e.n, id: e.id, code: e.n === 3 ? 1 : 0, signal: null, timedOut: false, ms: 1 }));
    records[4].missing = true;
    fs.writeFileSync(path.join(root, 'results.ndjson'), records.map((r) => JSON.stringify(r)).join('\n') + '\n');
    fs.writeFileSync(path.join(root, 'j/2.xml'), '<testsuites>');
    fs.writeFileSync(path.join(root, 'j/3.xml'), '<testsuites>'); fs.writeFileSync(path.join(root, 'f/3.log'), tap());
    fs.writeFileSync(path.join(root, 'j/4.xml'), junit());
    const info = M.nx89Witness.collect(root, entries);
    assert.equal(info[0].status, 'fail'); assert.match(info[0].why, /không có kết quả.*container/); assert.equal(info[0].resource, undefined);
    for (const n of [1, 2]) { assert.equal(info[n].status, 'fail'); assert.equal(info[n].resource, undefined); }
    assert.equal(info[3].resource.kind, 'OOM'); assert.equal(info[3].status, 'fail');
    assert.equal(info[4].status, 'pass'); assert.equal(info[5].status, 'missing');
    const finish = M.nx89Witness.extras().finishSuite;
    assert.equal(typeof finish, 'function'); fs.writeFileSync(path.join(root, 'DONE'), 'fixture\n');
    const r = finish('1'.repeat(40), root, {}, entries, { code: 137, oomKilled: true, exitCode: 137 }, 1, Date.now());
    assert.equal(r.info[0].resource, undefined); assert.equal(r.info[0].status, 'fail');
    assert.deepEqual(r.resource[entries[3].id], resource('OOM', true));
    assert.deepEqual(Object.keys(r.resource), [entries[3].id]);
    assert.equal(r.status[entries[4].id], 'pass'); assert.equal(r.status[entries[5].id], undefined);
    fs.writeFileSync(path.join(root, 'j/4.xml'), junit().replace('tests 1', 'tests 2'));
    assert.equal(M.nx89Witness.collect(root, entries)[4].status, 'fail', 'closed XML without a complete count is not a pass');
    fs.writeFileSync(path.join(root, 'j/4.xml'), junit('<failure type="testCodeFailure" message="assertion">fixture</failure>'));
    assert.equal(M.nx89Witness.collect(root, entries)[4].status, 'fail', 'exit 0 cannot erase a recorded assertion');
  }],
  ['memory planner validates budgets and clamps requests 1/8/16 independently', async (M) => {
    assert.equal(typeof M.planMemoryLanes, 'function');
    for (const n of [1, 8, 16]) {
      const p = M.planMemoryLanes({ memoryMiB: 5120, requested: { normal: n, server: n, browser: n } });
      assert.deepEqual([p.normal, p.server, p.browser, p.serial, p.memoryMiB], [Math.min(n, 4), Math.min(n, 4), Math.min(n, 2), 1, 5120]); assert.ok(p.notes.length);
    }
    for (const m of [NaN, Infinity, -Infinity, 0, -1, 1024, '5120', null]) assert.throws(() => M.planMemoryLanes({ memoryMiB: m, requested: { normal: 8, server: 8, browser: 8 } }));
    for (const n of [0, -1, 1.5, NaN, Infinity, '8', null, undefined]) for (const phase of ['normal', 'server', 'browser']) assert.throws(() => M.planMemoryLanes({ memoryMiB: 5120, requested: { normal: 8, server: 8, browser: 8, [phase]: n } }));
    for (const n of [0, -1, NaN, Infinity, '1024', null, undefined]) assert.throws(() => M.planMemoryLanes({ memoryMiB: 5120, requested: { normal: 8, server: 8, browser: 8 }, laneMiB: { normal: n, server: 1024, browser: 1536 } }));
    for (const reserveMiB of [-1, NaN, Infinity, '1024']) assert.throws(() => M.planMemoryLanes({ memoryMiB: 5120, reserveMiB, requested: { normal: 8, server: 8, browser: 8 } }));
    assert.deepEqual(['normal', 'server', 'browser'].map((k) => M.planMemoryLanes({ memoryMiB: 1100, requested: { normal: 8, server: 8, browser: 8 } })[k]), [1, 1, 1]);
    const p = M.planMemoryLanes({ memoryMiB: 8192, reserveMiB: 2048, requested: { normal: 16, server: 16, browser: 16 }, laneMiB: { normal: 2048, server: 1024, browser: 3072 } });
    assert.deepEqual([p.normal, p.server, p.browser], [3, 6, 2]);
  }],
  ['actual suite plan and runner consume memory caps in phase order', async (M, root) => {
    const make = M.nx89Witness.extras().makeSuitePlan;
    assert.equal(typeof make, 'function');
    const files = ['tests/nx89_normal.test.mjs', 'server/test/nx89_server.test.js', 'tests/pages/nx89_browser.test.mjs', 'tests/nx89_serial.test.mjs'];
    const p = make('1'.repeat(40), {}, { conc: 16 }, { files, browser: new Set([files[2]]), serial: { serialOnly: [files[3]], strict: [], notBrowser: [], browserConc: 16 } });
    assert.deepEqual([p.conc, p.serverConc, p.browserConc, p.memoryMiB], [4, 4, 2, 5120]);
    const small = make(p.sha, {}, { conc: 1 }, { files, browser: new Set([files[2]]), serial: { serialOnly: [], strict: [], notBrowser: [], browserConc: 16 } });
    assert.deepEqual([small.conc, small.serverConc, small.browserConc], [1, 1, 1]);
    // Exercise real runner grouping/pools, replacing only individual file IO.
    const phases = ['normal', 'server', 'browser', 'serial'], all = [], active = {}, maxima = {}, order = [];
    for (let n = 0; n < 9; n++) for (const phase of phases) all.push(entry(`${phase}_${n}`, all.length, { cwd: phase === 'server' ? '/w/server' : '/w', browser: phase === 'browser', serial: phase === 'serial', phase }));
    p.entries = all; const file = path.join(root, 'plan.json'); fs.writeFileSync(file, JSON.stringify(p));
    let exit;
    await M.nx89Witness.runner(file, { exit: (code) => { exit = code; }, runFile: async (e) => {
      order.push(e.phase); active[e.phase] = (active[e.phase] || 0) + 1; maxima[e.phase] = Math.max(maxima[e.phase] || 0, active[e.phase]);
      assert.equal(Object.entries(active).filter(([, n]) => n).length, 1, 'phases cannot overlap');
      await new Promise((resolve) => setTimeout(resolve, 2)); active[e.phase]--;
    } });
    assert.deepEqual(maxima, { normal: 4, server: 4, browser: 2, serial: 1 });
    assert.deepEqual([...new Set(order)], phases); assert.equal(exit, 0); assert.ok(fs.existsSync(path.join(root, 'DONE')));
  }],
  ['container fake IO preserves inspect-before-rm and RUNFILE-after-rm on every exit', async (M, root) => {
    assert.equal(typeof M.planMemoryLanes, 'function', 'base lacks owned container IO injection; never call its real Docker path');
    for (const outcome of ['success', 'error', 'throw', 'timeout', 'inspect-error', 'inspect-unknown', 'inspect-throw', 'cleanup-error', 'cleanup-throw']) {
      const dir = path.join(root, outcome); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({ memoryMiB: 8192 }));
      const runfile = path.join(dir, 'owned-running'), calls = [], child = new EventEmitter(); child.kill = () => { queueMicrotask(() => child.emit('exit', null)); return true; };
      const options = { runfile, timeoutMs: outcome === 'timeout' ? 2 : 1000,
        spawnProcess: (cmd, args) => { calls.push({ cmd, args }); if (outcome === 'throw') throw Error('fixture spawn'); queueMicrotask(() => { if (outcome === 'error') child.emit('error', Error('fixture spawn')); else if (outcome !== 'timeout') child.emit('exit', 0); }); return child; },
        dockerCommand: (args) => {
          calls.push({ cmd: 'docker', args }); assert.ok(fs.existsSync(runfile), `RUNFILE remains during ${args[0]}`);
          if (args[0] === 'inspect' && outcome === 'inspect-throw') throw Error('fixture inspect');
          if (args[0] === 'rm' && outcome === 'cleanup-throw') throw Error('fixture cleanup');
          if (args[0] === 'inspect') return outcome === 'inspect-error' ? { status: 1, stdout: '' } : { status: 0, stdout: outcome === 'inspect-unknown' ? '{broken' : JSON.stringify({ OOMKilled: true, ExitCode: 137 }) };
          return { status: outcome === 'cleanup-error' && args[0] === 'rm' ? 1 : 0, stdout: '' };
        } };
      const c = await M.nx89Witness.container('1'.repeat(40), dir, [], options), run = calls[0].args;
      assert.ok(!run.includes('--rm')); assert.equal(run[run.indexOf('--memory') + 1], '8192m'); assert.equal(run[run.indexOf('--memory-swap') + 1], '8192m');
      for (const [flag, value] of [['--network', 'none'], ['--cap-drop', 'ALL'], ['--security-opt', 'no-new-privileges'], ['--user', '10001:10001']]) assert.equal(run[run.indexOf(flag) + 1], value);
      const inspect = calls.findIndex((x) => x.args[0] === 'inspect'), rm = calls.findIndex((x) => x.args[0] === 'rm');
      assert.ok(inspect > 0 && rm > inspect); assert.equal(c.timedOut, outcome === 'timeout');
      assert.deepEqual(c.oomKilled, outcome.startsWith('inspect-') ? null : true); assert.equal(c.exitCode, outcome.startsWith('inspect-') ? null : 137);
      assert.equal(fs.existsSync(runfile), outcome.startsWith('cleanup-'));
      if (outcome.startsWith('cleanup-')) {
        const retained = fs.readFileSync(runfile, 'utf8'), before = calls.length;
        assert.throws(() => M.nx89Witness.container('2'.repeat(40), dir, [], options), /running|cleanup/);
        assert.equal(calls.length, before); assert.equal(fs.readFileSync(runfile, 'utf8'), retained, 'never overwrite unresolved recovery evidence');
        assert.ok(c.cleanupError); M.nx89Witness.cleanupStale({ runfile, dockerCommand: () => ({ status: 1, stdout: '' }) }); assert.ok(fs.existsSync(runfile));
        const staleCalls = []; M.nx89Witness.cleanupStale({ runfile, dockerCommand: (args) => { staleCalls.push(args); assert.ok(fs.existsSync(runfile)); return { status: 0, stdout: args[0] === 'inspect' ? '1' : '' }; } });
        assert.deepEqual(staleCalls.map((x) => x[0]), ['inspect', 'rm']); assert.equal(fs.existsSync(runfile), false);
      }
    }
  }],
  ['failed docker run clears absent RUNFILE and permits the next container', async (M, root) => {
    for (const outcome of ['both-absent', 'inspect-absent', 'rm-absent', 'throw-absent']) {
      const dir = path.join(root, outcome); fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({ memoryMiB: 5120 }));
      const runfile = path.join(dir, 'running'), calls = []; let runs = 0;
      const opts = { runfile, timeoutMs: 1000,
        spawnProcess: () => { const p = new EventEmitter(); runs++; queueMicrotask(() => p.emit('exit', runs === 1 ? 125 : 0)); return p; },
        dockerCommand: (args) => {
          calls.push(args[0]); assert.ok(fs.existsSync(runfile));
          if (runs === 2) return { status: 0, stdout: args[0] === 'inspect' ? '{"OOMKilled":false,"ExitCode":0}' : '' };
          if (outcome === 'throw-absent') throw Error('Error response from daemon: NO SUCH CONTAINER: owned');
          if (args[0] === 'inspect') return outcome === 'rm-absent' ? { status: 0, stdout: '{"OOMKilled":false,"ExitCode":125}' } : { status: 1, stderr: 'Error: No such object: owned' };
          return { status: 1, stderr: outcome === 'inspect-absent' ? 'daemon unavailable' : 'Error: nO sUcH cOnTaInEr: owned' };
        } };
      const failed = await M.nx89Witness.container('1'.repeat(40), dir, [], opts);
      assert.equal(failed.code, 125); assert.equal(failed.cleanupError, undefined);
      assert.equal(fs.existsSync(runfile), false, outcome);
      const next = await M.nx89Witness.container('2'.repeat(40), dir, [], opts);
      assert.equal(next.code, 0); assert.equal(next.cleanupError, undefined); assert.equal(runs, 2);
      assert.equal(fs.existsSync(runfile), false); assert.deepEqual(calls, ['inspect', 'rm', 'inspect', 'rm']);
    }
  }],
  ['failed removal retains RUNFILE for an existing or unknown container', async (M, root) => {
    for (const known of [true, false]) {
      const dir = path.join(root, String(known)); fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({ memoryMiB: 5120 }));
      const runfile = path.join(dir, 'running');
      const opts = { runfile, timeoutMs: 1000,
        spawnProcess: () => { const p = new EventEmitter(); queueMicrotask(() => p.emit('exit', 125)); return p; },
        dockerCommand: (args) => args[0] === 'inspect' && known ? { status: 0, stdout: '{"OOMKilled":false,"ExitCode":125}' } : { status: 1, stderr: 'daemon unavailable' } };
      const result = await M.nx89Witness.container('1'.repeat(40), dir, [], opts);
      assert.match(result.cleanupError, /running retained/); const record = fs.readFileSync(runfile, 'utf8');
      assert.throws(() => M.nx89Witness.container('2'.repeat(40), dir, [], opts), /running retained/);
      assert.equal(fs.readFileSync(runfile, 'utf8'), record);
    }
  }],
  ['stale absent containers clear RUNFILE while unknown and unowned containers retain it', async (M, root) => {
    const runfile = path.join(root, 'running'), record = JSON.stringify({ name: 'hp-ci-owned-fixture', pid: process.pid });
    for (const outcome of ['absent', 'throw-absent', 'rm-absent', 'unknown', 'throw-unknown', 'unowned', 'rm-failed']) {
      fs.writeFileSync(runfile, record); const calls = [];
      M.nx89Witness.cleanupStale({ runfile, dockerCommand: (args) => {
        calls.push(args[0]); assert.ok(fs.existsSync(runfile));
        if (outcome === 'throw-absent') throw Error('No Such Object: owned');
        if (outcome === 'throw-unknown') throw Error('daemon unavailable');
        if (args[0] === 'inspect') {
          if (outcome === 'absent' || outcome === 'unknown') return { status: 1, stderr: outcome === 'absent' ? 'NO SUCH OBJECT: owned' : 'daemon unavailable' };
          return { status: 0, stdout: outcome === 'unowned' ? '0' : '1' };
        }
        return { status: 1, stderr: outcome === 'rm-absent' ? 'No such container: owned' : 'removal denied' };
      } });
      const absent = outcome.includes('absent');
      assert.equal(fs.existsSync(runfile), !absent, outcome);
      if (!absent) assert.equal(fs.readFileSync(runfile, 'utf8'), record);
      assert.deepEqual(calls, outcome.startsWith('rm-') ? ['inspect', 'rm'] : ['inspect']);
    }
  }],
  ['live stale remote cleanup retains ownership and recovery evidence', async (M, root) => {
    if (typeof M.createRemoteRunner !== 'function') {
      assert.match(String(M.nx89Witness.cleanupStale), /runfile.*dockerCommand/); return;
    }
    const cleanup = M.nx89Witness.cleanupStale;
    assert.match(String(cleanup), /sshCommand/, 'remote cleanup must remain present and injectable; never invoke real SSH');
    const runfile = path.join(root, 'owned-remote-running'), name = 'hp-ci-123abcd-0123456789abcdef';
    const record = { host: 'vps2', name, pid: process.pid };
    for (const outcome of ['success', 'error', 'throw']) {
      fs.writeFileSync(runfile, JSON.stringify(record)); const calls = [];
      cleanup({ runfile, dockerCommand: () => assert.fail('remote recovery must not call local Docker'), sshCommand: (cmd, args, opts) => {
        assert.ok(fs.existsSync(runfile), 'record remains until remote cleanup succeeds'); calls.push({ cmd, args, opts });
        if (outcome === 'throw') throw Error('owned transport failure');
        return { status: outcome === 'success' ? 0 : 1 };
      } });
      assert.equal(calls.length, 1); assert.equal(calls[0].cmd, 'ssh'); assert.equal(calls[0].opts.timeout, 60000);
      const command = calls[0].args.at(-1);
      assert.ok(command.includes(name)); assert.match(command, /docker inspect/); assert.match(command, /docker rm -f/);
      assert.match(command, /exit 1/, 'unknown or unowned remote container must retain recovery evidence');
      assert.equal(fs.existsSync(runfile), outcome !== 'success');
      if (outcome !== 'success') assert.deepEqual(JSON.parse(fs.readFileSync(runfile, 'utf8')), record);
    }
    for (const invalid of ['hp-ci-invalid', `${name};false`]) {
      fs.writeFileSync(runfile, JSON.stringify({ ...record, name: invalid }));
      cleanup({ runfile, sshCommand: () => assert.fail('unsafe remote name'), dockerCommand: () => assert.fail('unsafe remote name') });
      assert.ok(fs.existsSync(runfile));
    }
  }],
  ['cycle baseline/still log every resource id; next ordinary assertion is newly confirmed', async (M, root) => {
    M._test.setSandbox(root); const e = entry('resource'), controls = Array.from({ length: 8 }, (_, i) => entry(`pass${i}`, i + 1)), info = [row(e, 'fail', resource('OOM', true)), ...controls.map((e) => row(e))];
    let calls = 0; M.nx89Witness.replaceSuite(async () => { calls++; return suiteResult(M, structuredClone(info), [e, ...controls]); });
    const st = {}; await M.nx89Witness.cycle('1'.repeat(40), st); assert.equal(calls, 1); assert.equal(st.resource[e.id], 'OOM'); assert.equal(st.pending, undefined);
    await M.nx89Witness.cycle('2'.repeat(40), st); assert.equal(calls, 2);
    let log = fs.readFileSync(M._test.paths().L, 'utf8'); assert.equal((log.match(/^CI_OOM .* n=1 confirmed=1:/gm) || []).length, 2); assert.doesNotMatch(log, /^CI_OK /m);
    info[0] = row(e, 'fail'); const schedule = [];
    M.nx89Witness.replaceSuite(async (sha, dir, s, opts) => { schedule.push({ sha, opts }); return suiteResult(M, structuredClone(info), [e, ...controls]); });
    await M.nx89Witness.cycle('3'.repeat(40), st);
    assert.equal(schedule.length, 2, 'promoted assertion gets ordinary confirmation rerun'); assert.deepEqual(schedule[1].opts.only, [e.id]);
    assert.equal(st.resource[e.id], undefined); assert.ok(st.pending.some((p) => p.ids.includes(e.id))); log = fs.readFileSync(M._test.paths().L, 'utf8'); assert.match(log, /^CI_FAIL 3333333 /m);
    assert.equal(st.flakeSeen?.[e.id], undefined);
  }],
  ['cycle samples resource sets once at conc 1; assertions bypass a second flaky rerun', async (M, root) => {
    M._test.setSandbox(root); const resources = Array.from({ length: 45 }, (_, i) => entry(`r${String(i).padStart(2, '0')}`, i)), controls = Array.from({ length: 60 }, (_, i) => entry(`p${i}`, 100 + i));
    const info = [...resources.map((e) => row(e, 'fail', resource())), ...controls.map((e) => row(e))], sample = M.spread(resources.map((e) => e.id), 12), ordinary = sample[0], calls = [];
    M.nx89Witness.replaceSuite(async (sha, dir, st, opts) => {
      calls.push({ sha, opts }); if (calls.length === 1) return suiteResult(M, structuredClone(info), [...resources, ...controls]);
      assert.equal(calls.length, 2, 'resource assertion already confirmed, no second flaky rerun');
      assert.equal(opts.conc, 1); assert.equal(opts.byId, true); assert.deepEqual(opts.only, sample);
      const rerun = resources.filter((e) => sample.includes(e.id)).map((e, i) => row(e, i === 0 || i === 1 ? 'fail' : 'pass', i === 1 ? resource('TIMEOUT') : undefined));
      rerun[0].failures = [{ type: 'testCodeFailure', message: 'fixture assertion', code: 'ERR_ASSERTION' }];
      return suiteResult(M, rerun);
    });
    const st = { tested: 'a'.repeat(40), results: Object.fromEntries(info.map((x) => [x.id, 'pass'])), pending: [] };
    await M.nx89Witness.cycle('b'.repeat(40), st);
    assert.equal(calls.length, 2); assert.equal(st.flakeSeen, undefined); assert.equal(Object.keys(st.resource).length, 44); assert.equal(st.resource[ordinary], undefined);
    for (const e of resources) assert.equal(st.results[e.id], 'fail');
    assert.deepEqual(st.pending.flatMap((p) => p.ids), [ordinary]);
    const log = fs.readFileSync(M._test.paths().L, 'utf8'); assert.doesNotMatch(log, /^CI_OK |^CI_FLAKY /m);
    const logged = log.split('\n').filter((l) => /^CI_OOM |^CI_TIMEOUT /.test(l)).join(' ');
    for (const id of resources.map((e) => e.id).filter((id) => id !== ordinary)) assert.ok(logged.includes(id), `untruncated resource log: ${id}`);
  }],
  ['resource rerun lost results cannot become a confirmed code regression', async (M, root) => {
    M._test.setSandbox(root); const e = entry('lost-rerun'), controls = Array.from({ length: 4 }, (_, n) => entry(`safe${n}`, n + 1)); let n = 0;
    M.nx89Witness.replaceSuite(async () => ++n === 1 ? suiteResult(M, [row(e, 'fail', resource()), ...controls.map((e) => row(e))], [e, ...controls]) : suiteResult(M, [{ ...row(e, 'fail'), code: null, failures: [{ type: 'testCodeFailure', message: 'partial assertion' }] }], [e]));
    const st = { tested: 'a'.repeat(40), results: Object.fromEntries([e, ...controls].map((e) => [e.id, 'pass'])), pending: [] };
    await M.nx89Witness.cycle('b'.repeat(40), st);
    assert.equal(n, 2); assert.equal(st.resource[e.id], 'OOM'); assert.deepEqual(st.pending, []); assert.equal(st.flakeSeen, undefined);
  }],
  ['cycle retains ordinary skip, flaky, fixed and gone controls without stale resources', async (M, root) => {
    M._test.setSandbox(root); const es = ['flaky', 'assertion', 'skip', 'fixed', 'gone', 'still'].map((name, i) => entry(name, i)), [flaky, assertion, skip, fixed, gone, still] = es, calls = [];
    const current = [row(flaky, 'fail'), row(assertion, 'fail'), row(skip, 'skip'), row(fixed), row(still, 'fail')];
    fs.writeFileSync(path.join(root, 'ci/serial.json'), JSON.stringify({ flaky: [flaky.id] }));
    M.nx89Witness.replaceSuite(async (sha, dir, st, opts) => { calls.push({ sha, opts }); return suiteResult(M, calls.length === 1 ? structuredClone(current) : [row(assertion), row(skip, 'skip')], es.filter((e) => e.id !== gone.id)); });
    const st = { tested: 'a'.repeat(40), results: Object.fromEntries(es.map((e) => [e.id, [fixed, gone, still].includes(e) ? 'fail' : 'pass'])), resource: { [fixed.id]: 'OOM', [gone.id]: 'TIMEOUT' }, pending: [] };
    await M.nx89Witness.cycle('b'.repeat(40), st);
    assert.deepEqual(st.resource, {}); assert.equal(st.flakeSeen[assertion.id], 1); assert.equal(st.flakeSeen[flaky.id], undefined); assert.equal(st.results[skip.id], 'skip');
    assert.deepEqual(st.pending.flatMap((p) => p.ids), [skip.id]); assert.equal(calls.length, 2);
    const log = fs.readFileSync(M._test.paths().L, 'utf8'); for (const kind of ['CI_GONE', 'CI_GREEN', 'CI_SKIP', 'CI_FLAKY']) assert.ok(log.includes(kind));
  }],
  ['resource-only ids cannot leave old pending/creating jobs or trigger follow-up jobs', async (M, root) => {
    M._test.setSandbox(root); const id = entry('pending').id, st = { tested: '1'.repeat(40), results: { [id]: 'fail' }, resource: { [id]: 'OOM' }, pending: [{ ids: [id], tag: 'NX89' }], cifix: { 1: { state: 'creating', ids: [id], p: { ids: [id] } } } };
    M._test.flushPending(st, '');
    assert.deepEqual(st.pending, []); assert.deepEqual(fs.readdirSync(M._test.paths().QV2), []); assert.deepEqual(fs.readdirSync(M._test.paths().JOBS), []);
    assert.equal(st.cifix[1].state, 'closed');
    st.cifix[2] = { state: 'open', ids: [id], round: 1 };
    M._test.reviewFixes(st, `NOIBO_MERGED CIFIX2 ${'2'.repeat(40)}\n`);
    assert.equal(st.pending.length, 0); assert.equal(st.cifix[2].state, 'open');
  }],
  ['resource rerun assertion follows actual drift/bisect/CIFIX consumers exactly once', async (M, root) => {
    M._test.setSandbox(root);
    // Keep the executable fixture inside the checkout: /tmp may be mounted noexec.
    const bin = fs.mkdtempSync(fileURLToPath(new URL('./.nx89-git-', import.meta.url)));
    fs.writeFileSync(path.join(bin, 'git'), `#!${process.execPath}\n${fs.readFileSync(new URL('./fake-git.cjs', import.meta.url), 'utf8')}`, { mode: 0o700 });
    const keys = ['PATH', 'NX89_GIT_EVENTS', 'NX89_GIT_COMMITS'], saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    const events = path.join(root, 'git-io.ndjson'), commits = ['1', '2', '3'].map((s) => s.repeat(40));
    Object.assign(process.env, { PATH: `${bin}${path.delimiter}${process.env.PATH}`, NX89_GIT_EVENTS: events, NX89_GIT_COMMITS: JSON.stringify(commits) });
    try {
      const e = entry('bisect'), pass = Array.from({ length: 8 }, (_, n) => row(entry(`control${n}`, n + 1))), calls = [];
      const assertion = { ...row(e, 'fail'), failures: [{ type: 'testCodeFailure', message: 'fixture assertion', code: 'ERR_ASSERTION' }] };
      M.nx89Witness.replaceSuite(async (sha, dir, st, opts) => {
        calls.push({ sha, opts });
        if (calls.length === 1) return suiteResult(M, [row(e, 'fail', resource()), ...pass], [e, ...pass]);
        if (dir.includes('rerun-resource')) return suiteResult(M, [assertion], [e]);
        assert.ok(!dir.endsWith('/rerun'), 'assertion on resource rerun must bypass ordinary flaky rerun');
        return suiteResult(M, [sha === commits[1] ? assertion : row(e)], [e]);
      });
      const st = { tested: 'a'.repeat(40), results: Object.fromEntries([e, ...pass].map((x) => [x.id, 'pass'])), pending: [] };
      await M.nx89Witness.cycle(commits[2], st);
      assert.equal(calls.length, 5); assert.deepEqual(calls.map((c) => c.sha), [commits[2], commits[2], st.pending[0].prev, commits[0], commits[1]]);
      assert.deepEqual(st.pending[0].ids, [e.id]); assert.equal(st.pending[0].merge, commits[1]); assert.equal(st.pending[0].tag, 'NX89S');
      assert.deepEqual(st.resource, {}); assert.equal(st.flakeSeen, undefined);
      M._test.flushPending(st, ''); assert.ok(fs.existsSync(path.join(M._test.paths().QV2, '09-CIFIX1.job'))); assert.deepEqual(st.cifix[1].ids, [e.id]);
      const io = fs.readFileSync(events, 'utf8').trim().split('\n').map(JSON.parse); assert.ok(io.some((args) => args[0] === 'rev-list')); assert.ok(io.some((args) => args[0] === 'diff'));
    } finally { for (const k of keys) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; fs.rmSync(bin, { recursive: true, force: true }); }
  }],
  ['plain passing cycles still emit CI_OK and resource-to-skip retains skip behavior', async (M, root) => {
    M._test.setSandbox(root); const e = entry('ok'), st = { tested: 'a'.repeat(40), results: { [e.id]: 'pass' } };
    M.nx89Witness.replaceSuite(async () => suiteResult(M, [row(e)], [e]));
    await M.nx89Witness.cycle('b'.repeat(40), st); assert.match(fs.readFileSync(M._test.paths().L, 'utf8'), /^CI_OK bbbbbbb /m);
    assert.deepEqual(M.classify({ now: { [e.id]: 'skip' }, prev: { [e.id]: 'fail' }, prevResource: { [e.id]: 'OOM' } }).still, [e.id]);
  }],
  ['live remote transport carries memory plan and per-run Docker evidence into real finishSuite', async (M, root) => {
    assert.equal(typeof M.planMemoryLanes, 'function');
    if (typeof M.createRemoteRunner !== 'function') {
      // The tracked runner owns finishSuite; remote ownership is tested on the live candidate by check.mjs.
      const e = entry('tracked-finish'), r = writePassingRun({ ...M, nx89Witness: M.nx89Witness }, path.join(root, 'local'), [e]);
      assert.equal(r.status[e.id], 'pass'); assert.equal(typeof M.nx89Witness.extras().finishSuite, 'function'); return;
    }
    M._test.setSandbox(root);
    const files = ['tests/nx89_kill.test.mjs', 'tests/nx89_timeout.test.mjs', 'tests/nx89_loss.test.mjs', 'tests/nx89_pass.test.mjs'], fixtures = { files, browser: new Set(), serial: { serialOnly: [], strict: [], notBrowser: [], browserConc: 2 } };
    const sha = '1'.repeat(40), plan = (sha, st, opts) => M.nx89Witness.extras().makeSuitePlan(sha, st, opts, fixtures), calls = [];
    const runner = M.createRemoteRunner({ requested: 'vps2', recordFile: path.join(root, 'owned-running'), files: () => ({}), plan, resourceCheck: () => null,
      logLine: (s) => assert.fail(`unexpected transport retry: ${s}`), local: () => assert.fail('unexpected local fallback'),
      exec: async (cmd, args, opts = {}) => {
        calls.push({ cmd, args, input: opts.input });
        if (opts.stdoutFile) {
          const p = plan(sha, {}, { conc: 16 }), records = [], artifacts = { 'container.log': 'owned fixture\n' };
          for (const e of p.entries) {
            if (e.id.includes('_loss')) continue;
            const killed = e.id.includes('_kill'), timedOut = e.id.includes('_timeout');
            records.push({ n: e.n, id: e.id, code: killed ? 1 : timedOut ? null : 0, signal: timedOut ? 'SIGKILL' : null, timedOut, ms: 1 });
            artifacts[`j/${e.n}.xml`] = timedOut ? '<testsuites>' : killed ? junit(`<failure type="testCodeFailure" message="test failed">${detail}</failure>`, 1) : junit();
          }
          artifacts['results.ndjson'] = records.map((x) => JSON.stringify(x)).join('\n') + '\n';
          fs.writeFileSync(opts.stdoutFile, [JSON.stringify({ meta: { sha, imageId: `sha256:${'2'.repeat(64)}`, deps: {}, container: { code: 137, oomKilled: true, exitCode: 137 } } }), ...Object.entries(artifacts).map(([name, data]) => JSON.stringify({ name, data: Buffer.from(data).toString('base64') })), JSON.stringify({ end: sha })].join('\n') + '\n');
        }
        return { code: 0, stdout: args.at(-1).includes('cat-file') ? 'HPCI_PRESENT\n' : '' };
      } });
    const r = await runner.run(sha, path.join(root, 'remote'), {});
    assert.deepEqual(r.resource[files[0]], resource('OOM', true)); assert.deepEqual(r.resource[files[1]], resource('TIMEOUT')); assert.equal(r.resource[files[2]], undefined);
    assert.equal(r.status[files[2]], 'fail'); assert.equal(r.status[files[3]], 'pass');
    const uploaded = JSON.parse(JSON.parse(calls.find((c) => c.input).input)['out/plan.json']);
    assert.deepEqual([uploaded.memoryMiB, uploaded.conc, uploaded.serverConc, uploaded.browserConc], [5120, 4, 4, 2]);
    assert.equal(calls.filter((c) => c.args.at(-1).includes('cat-file')).length, 1);
  }],
];

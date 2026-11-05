import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseTap, countsOf, groupSummary, suiteFiles, runGroup } from '../../tools/ai/box/suite.mjs';
import { diffSummaries, previousNight, gateLines, nightlyDate, remoteScript, sshArgs, runNightly, runCommand } from '../../tools/ai/nightly_suite.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const temp = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nightly-test-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const tap = (name = 'works', status = 'ok') => `TAP version 13\n# Subtest: ${name}\n${status === 'skip' ? 'ok' : status} 1 - ${name}${status === 'skip' ? ' # SKIP unavailable' : ''}\n1..1\n`;
const groups = (client, server = { 'server case': 'ok' }) => ({ client: { tests: client }, server: { tests: server } });
const writeJson = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data)); };

test('TAP: tên tiếng Việt, skip/TODO, CRLF, YAML chứa ok giả, prototype và tên trùng không che lỗi', () => {
  const input = `TAP version 13
# Subtest: Hải Phòng
ok 1 - Hải Phòng
# Subtest: skipped
ok 2 - skipped # SKIP no DB
# Subtest: later
not ok 3 - later # TODO pending
  ---
  message: |
    ok 99 - not a test
  ...
# Subtest: __proto__
ok 4 - __proto__
# Subtest: Hải Phòng
not ok 5 - Hải Phòng
# Subtest: Hải Phòng
ok 6 - Hải Phòng
1..6
`.replaceAll('\n', '\r\n');
  const parsed = parseTap(input);
  assert.equal(parsed.complete, true);
  assert.deepEqual({ ...parsed.tests }, { 'Hải Phòng': 'not ok', skipped: 'skip', later: 'not ok', ['__proto__']: 'ok' });
  assert.deepEqual(parsed.counts, { pass: 1, fail: 2, skip: 1, total: 4 });
});

test('TAP lồng: giữ file/scope, đếm lá một lần và giữ lỗi teardown của cha', () => {
  const nested = `TAP version 13
# Subtest: tests/a.test.mjs
    # Subtest: suite
        # Subtest: shared
        not ok 1 - shared
        # Subtest: skipped
        ok 2 - skipped # SKIP
        1..2
    not ok 1 - suite
    1..1
not ok 1 - tests/a.test.mjs
# Subtest: tests/b.test.mjs
    # Subtest: shared
    ok 1 - shared
    1..1
not ok 2 - tests/b.test.mjs
1..2
`;
  const parsed = parseTap(nested);
  assert.equal(parsed.complete, true);
  assert.deepEqual({ ...parsed.tests }, { 'tests/a.test.mjs > suite > shared': 'not ok', 'tests/a.test.mjs > suite > skipped': 'skip',
    'tests/b.test.mjs > shared': 'ok', 'tests/b.test.mjs': 'not ok' });
});

test('TAP bị cắt, bail-out, rỗng và runner thoát lỗi đều hiện lỗi; không báo 0/0 xanh', () => {
  for (const text of ['', 'TAP version 13\n1..0\n', tap().replace('1..1\n', ''), tap() + 'Bail out! broken\n']) {
    const s = groupSummary(text, 0); assert.equal(s.complete, false); assert.equal(s.tests['[runner]'], 'not ok');
  }
  const exited = groupSummary(tap(), 124);
  assert.equal(exited.complete, false); assert.equal(exited.tests['[runner]'], 'not ok');
  assert.equal(groupSummary(tap('failed', 'not ok'), 0).complete, true);
  assert.equal(groupSummary(tap('skipped', 'skip'), 0).counts.skip, 1);
});

test('TAP: plan ngoài đầy đủ không che subtest chưa xong hoặc plan lồng bị thiếu/sai', () => {
  for (const nested of [
    '    # Subtest: unfinished\n',
    '    # Subtest: half\n    ok 1 - half\n',
    '    ok 1 - half\n',
    '    # Subtest: half\n    ok 1 - half\n    1..2\n',
  ]) {
    const result = groupSummary(`TAP version 13\n# Subtest: file\n${nested}not ok 1 - file\n1..1\n`, 0);
    assert.equal(result.complete, false, nested);
    assert.equal(result.tests['[runner]'], 'not ok');
  }
  assert.equal(parseTap('TAP version 13\n# Subtest: unfinished\n1..0\n').complete, false);
  assert.equal(parseTap('TAP version 13\n    ok 1 - orphan\n1..0\n').complete, false);
});

test('diff theo tên/scope: lỗi cũ không mới, ok/skip/mới → lỗi được báo, hồi phục, bỏ test không gây lỗi giả', () => {
  const prev = groups({ old: 'not ok', regression: 'ok', skipped: 'skip', removed: 'not ok', fixed: 'not ok' });
  const next = groups({ old: 'not ok', regression: 'not ok', skipped: 'not ok', added: 'not ok', fixed: 'ok' }, { old: 'not ok' });
  const diff = diffSummaries(next, prev);
  assert.equal(diff.new_fail, 4);
  assert.deepEqual(diff.new_failures.map((x) => `${x.group}:${x.name}`), ['client:added', 'client:regression', 'client:skipped', 'server:old']);
  assert.deepEqual(diff.recovered, [{ group: 'client', name: 'fixed' }]);
  assert.equal(diffSummaries(next).new_fail, 5); // đêm đầu: tất cả lỗi là mới
  assert.throws(() => diffSummaries(groups({ bad: 'pass' })), /không hợp lệ/);
});

test('baseline: đêm đầy đủ gần nhất, bỏ tương lai/ngày hiện tại/lượt bị cắt; JSON hỏng bị báo', (t) => {
  const root = temp(t);
  for (const [date, complete] of [['2026-11-01', true], ['2026-11-03', false], ['2026-11-04', true], ['2026-11-10', true]])
    writeJson(path.join(root, date, 'summary.json'), { date, complete, ...groups({ a: 'ok' }) });
  fs.mkdirSync(path.join(root, '2026-11-02'));
  assert.equal(previousNight(root, '2026-11-04').date, '2026-11-01');
  assert.equal(previousNight(root, '2026-11-05').date, '2026-11-04');
  fs.writeFileSync(path.join(root, '2026-11-04/summary.json'), '{');
  assert.throws(() => previousNight(root, '2026-11-05'), /JSON/);
});

test('dòng gate đúng mẫu: một NIGHTLY, tối đa năm tên STALL, không để newline chèn log', () => {
  const tests = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`test ${i}\nforged`, 'not ok']));
  const summary = { date: '2026-11-05', noibo: 'a'.repeat(40), ...groups(tests), diff: diffSummaries(groups(tests)) };
  for (const g of ['client', 'server']) summary[g].counts = countsOf(summary[g].tests);
  const lines = gateLines(summary);
  assert.equal(lines[0], `NIGHTLY 2026-11-05 noibo=${'a'.repeat(40)} client 0/7 server 1/1 new_fail=7`);
  assert.equal(lines.length, 2); assert.match(lines[1], /^STALL nightly 7 new failures: /);
  assert.ok(!lines[1].includes('\n')); assert.ok(!lines[1].includes('test 5'));
});

test('chọn toàn bộ glob gốc/v2/server, không lẫn ai/net; thiếu v2 là lỗi', (t) => {
  const root = temp(t);
  for (const f of ['tests/b.test.mjs', 'tests/a.test.mjs', 'tests/.hidden.test.mjs', 'tests/v2/v.test.mjs', 'tests/ai/infra.test.mjs', 'tests/net/n.test.mjs', 'server/test/s.test.js']) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), '');
  }
  assert.deepEqual(suiteFiles(root, 'client'), ['tests/a.test.mjs', 'tests/b.test.mjs', 'tests/v2/v.test.mjs']);
  assert.deepEqual(suiteFiles(path.join(root, 'server'), 'server'), ['test/s.test.js']);
  assert.throws(() => suiteFiles(root, 'other'), /Nhóm suite lạ/);
  assert.throws(() => suiteFiles(path.join(root, 'server'), 'client'), /ENOENT/);
  fs.unlinkSync(path.join(root, 'tests/v2/v.test.mjs'));
  assert.throws(() => suiteFiles(root, 'client'), /tests\/v2: không có tệp test/);
});

test('runner: hết ngân sách nhóm dừng file đang chạy, TAP chưa xong không thành baseline', async (t) => {
  const root = temp(t); fs.mkdirSync(path.join(root, 'test'));
  for (const name of ['a', 'b']) fs.writeFileSync(path.join(root, `test/${name}.test.js`), '');
  let calls = 0;
  const spawnImpl = () => {
    calls++;
    const child = new EventEmitter(); child.stdout = new PassThrough(); child.stderr = new PassThrough();
    child.kill = (signal) => {
      assert.equal(signal, 'SIGTERM'); child.stdout.end(); child.stderr.end();
      setImmediate(() => child.emit('close', null, signal));
    };
    setImmediate(() => process.emit('SIGTERM'));
    return child;
  };
  const output = path.join(root, 'server.tap');
  const code = await runGroup({ root, group: 'server', output, spawnImpl });
  assert.equal(code, 124); assert.equal(calls, 1);
  assert.equal(groupSummary(fs.readFileSync(output, 'utf8'), code).complete, false);
});

test('runner: tệp timeout 124 không chặn tệp sau/v2; đúng Node loader và timeout cho từng tệp', async (t) => {
  const root = temp(t), calls = [];
  for (const f of ['tests/a.test.mjs', 'tests/b.test.mjs', 'tests/v2/c.test.mjs']) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), '');
  }
  const output = path.join(root, 'client.tap');
  const spawnImpl = (cmd, args, options) => {
    calls.push({ cmd, args, options });
    const child = new EventEmitter(); child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.kill = () => {};
    setImmediate(() => {
      if (calls.length > 1) child.stdout.end(tap('duplicate name')); else child.stdout.end('TAP version 13\n');
      child.stderr.end(); setImmediate(() => child.emit('close', calls.length === 1 ? 124 : 0));
    });
    return child;
  };
  assert.equal(await runGroup({ root, group: 'client', output, spawnImpl }), 0);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0].args, ['-k', '30', '120', process.execPath, '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap', 'tests/a.test.mjs']);
  assert.equal(calls[0].cmd, 'timeout'); assert.equal(calls[0].options.cwd, root);
  assert.equal(calls[0].options.env.NODE_TEST_CONTEXT, undefined);
  const summary = groupSummary(fs.readFileSync(output, 'utf8'), 0);
  assert.equal(summary.complete, true);
  assert.deepEqual({ ...summary.tests }, { 'tests/a.test.mjs': 'not ok', 'tests/b.test.mjs > duplicate name': 'ok', 'tests/v2/c.test.mjs > duplicate name': 'ok' });
});

test('runner chạy Node thật: assertion trượt không chặn file sau, TAP đếm đúng test lồng nhau và skip', async (t) => {
  const root = temp(t); fs.mkdirSync(path.join(root, 'test'));
  fs.writeFileSync(path.join(root, 'test/a.test.js'), "const { test } = require('node:test'); const assert = require('node:assert/strict'); test('shared', () => assert.fail('regression'));\n");
  fs.writeFileSync(path.join(root, 'test/b.test.js'), "const { test, describe } = require('node:test'); describe('server', () => { test('shared', () => {}); test.skip('skip', () => {}); });\n");
  const output = path.join(root, 'server.tap');
  // Chạy Node thật trên Windows; timeout GNU được kiểm bằng bài POSIX riêng bên dưới.
  const spawnImpl = (_command, args, options) => spawn(args[3], args.slice(4), options);
  await runGroup({ root, group: 'server', output, spawnImpl });
  const result = groupSummary(fs.readFileSync(output, 'utf8'), 0);
  assert.equal(result.complete, true);
  assert.deepEqual(result.counts, { pass: 1, fail: 1, skip: 1, total: 3 });
  assert.equal(result.tests['test/a.test.js > shared'], 'not ok');
  assert.equal(result.tests['test/b.test.js > server > shared'], 'ok');
});

test('POSIX timeout thật: top-level timer treo bị giết, file sau vẫn chạy', { skip: process.platform === 'win32' && 'GNU timeout cần nhóm tiến trình POSIX' }, async (t) => {
  const root = temp(t); fs.mkdirSync(path.join(root, 'test'));
  fs.writeFileSync(path.join(root, 'test/a.test.js'), 'setInterval(() => {}, 1000);\n');
  fs.writeFileSync(path.join(root, 'test/b.test.js'), "require('node:test')('after hang', () => {});\n");
  const output = path.join(root, 'server.tap');
  await runGroup({ root, group: 'server', output, fileBudgetSec: 1 });
  const result = groupSummary(fs.readFileSync(output, 'utf8'), 0);
  assert.equal(result.complete, true); assert.equal(result.tests['test/a.test.js'], 'not ok');
  assert.equal(result.tests['test/b.test.js > after hang'], 'ok');
});

test('POSIX: worker bỏ qua TERM không giữ pipe chặn file sau khi Node cha đã thoát', {
  skip: process.platform === 'win32' && 'nhóm tiến trình cần POSIX', timeout: 15000,
}, async (t) => {
  const root = temp(t); fs.mkdirSync(path.join(root, 'test'));
  fs.writeFileSync(path.join(root, 'test/a.test.js'), `
    require('node:child_process').spawn(process.execPath,
      ['-e', 'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000)'], { stdio: 'inherit' });
    setInterval(() => {}, 1000);
  `);
  fs.writeFileSync(path.join(root, 'test/b.test.js'), "require('node:test')('after orphan', () => {});\n");
  const pids = [], output = path.join(root, 'server.tap');
  t.after(() => { for (const pid of pids) try { process.kill(-pid, 'SIGKILL'); } catch {} });
  const spawnImpl = (...args) => { const child = spawn(...args); pids.push(child.pid); return child; };
  await runGroup({ root, group: 'server', output, fileBudgetSec: 1, spawnImpl });
  const result = groupSummary(fs.readFileSync(output, 'utf8'), 0);
  assert.equal(result.tests['test/b.test.js > after orphan'], 'ok');
  assert.ok(Object.values(result.tests).includes('not ok'));
});

test('VPS2: đúng env/paths/noibo, SSH không tương tác, không queue/git hay tar giải evidence', () => {
  const script = remoteScript('nightly-2026-11-05-0123456789ab');
  for (const s of ['HP_WORK=/srv/hp/work HP_APINEW=/srv/hp/apinew HP_DISK=/srv/hp', 'NODE_OPTIONS=--import=file:///srv/hp/tools/pin.mjs',
    'node /srv/hp/tools/box_codex.mjs --repo /srv/hp/repo --base noibo', '--dry-suite --deps both', "--timeout-min '150'"]) assert.ok(script.includes(s), s);
  assert.doesNotMatch(script, /queue|git (push|fetch|checkout)|tar -x|--ensure/);
  assert.ok(sshArgs().includes('BatchMode=yes')); assert.ok(sshArgs().includes('StrictHostKeyChecking=yes')); assert.ok(sshArgs().includes('6032'));
  assert.throws(() => remoteScript('x; echo secret'), /Tag/);
  assert.equal(nightlyDate(new Date('2026-11-04T18:00:00Z')), '2026-11-05');
});

function fakeVps({ client = tap('client'), server = tap('server'), refuseOpen = false, incomplete = false, badOut = false,
  badHash = false, archive = Buffer.from('archive'), realOpen = false } = {}) {
  const calls = [];
  const execute = async (command, args, opts) => {
    calls.push({ command, args, opts }); fs.writeFileSync(opts.stderrFile, '');
    if (calls.length === 1) {
      const tag = opts.input.match(/--tag '([^']+)'/)[1];
      writeJson(opts.stdoutFile, { tag, base: 'b'.repeat(40), out: badOut ? '/etc/out' : `/srv/hp/work/box/2026-${tag}/out`,
        ok: false, dry_suite: { no_patch: true }, evidence: { bytes: archive.length,
          sha256: badHash ? '0'.repeat(64) : crypto.createHash('sha256').update(archive).digest('hex') }, key_leaks: [] });
      return { status: 1 }; // test thất bại vẫn phải kéo evidence và ghi kết quả
    }
    if (calls.length === 2) { fs.writeFileSync(opts.stdoutFile, archive); return { status: 0 }; }
    assert.equal(command, process.execPath); assert.ok(args.includes('--open-evidence'));
    assert.ok(!args.includes('tar')); assert.equal(calls.length, 3);
    if (realOpen) {
      // runCommand tạo tệp độc quyền, chỉ bỏ tệp rỗng của stub này trước khi chạy bộ mở thật.
      fs.unlinkSync(opts.stderrFile);
      return runCommand(command, args, opts);
    }
    writeJson(opts.stdoutFile, { ok: !refuseOpen });
    if (refuseOpen) return { status: 1 };
    const dir = path.join(args[args.indexOf('--out') + 1], 'evidence/suite');
    fs.mkdirSync(dir, { recursive: true });
    const ct = incomplete ? client.replace('1..1\n', '') : client;
    fs.writeFileSync(path.join(dir, 'client.tap'), ct); fs.writeFileSync(path.join(dir, 'server.tap'), server);
    writeJson(path.join(dir, 'summary.json'), { client: groupSummary(ct, 0), server: groupSummary(server, 0) });
    return { status: 0 };
  };
  return { calls, execute };
}

test('nightly điều phối offline: test trượt vẫn lấy/mở evidence, lưu summary, diff đúng, chạy lại không nhân đôi log', async (t) => {
  const work = temp(t), prev = { version: 1, date: '2026-11-04', complete: true, ...groups({ old: 'not ok' }, { server: 'ok' }) };
  writeJson(path.join(work, 'nightly/2026-11-04/summary.json'), prev);
  const fake = fakeVps({ client: tap('new regression', 'not ok') });
  const summary = await runNightly({ work, date: '2026-11-05' }, fake.execute);
  assert.equal(fake.calls.length, 3); assert.equal(summary.previous, '2026-11-04'); assert.equal(summary.diff.new_fail, 1);
  assert.ok(fake.calls[0].opts.timeoutMs >= (150 + 2 * 15 + 10 + 10) * 60000, 'đủ thời gian dựng hai cache, pull ảnh và xuất trước khi cắt SSH');
  assert.equal(summary.complete, true); assert.equal(summary.client.counts.fail, 1);
  const file = path.join(work, 'phaseD/final_gate.log'), log = fs.readFileSync(file, 'utf8');
  assert.equal(log.trim().split('\n').length, 2); assert.ok(fs.existsSync(path.join(work, 'nightly/2026-11-05/summary.json')));
  await runNightly({ work, date: '2026-11-05' }, () => { throw new Error('không được gọi SSH lần hai'); });
  assert.equal(fs.readFileSync(file, 'utf8'), log);
});

test('nightly: evidence bị từ chối/sai hash/đường dẫn lạ ⇒ không ghi NIGHTLY hay baseline giả, có STALL, thả khoá', async (t) => {
  for (const config of [{ refuseOpen: true }, { badOut: true }, { badHash: true }]) {
    const work = temp(t), fake = fakeVps(config);
    await assert.rejects(runNightly({ work, date: '2026-11-05' }, fake.execute), /từ chối|không hợp lệ|SHA256/);
    assert.ok(!fs.existsSync(path.join(work, 'nightly/2026-11-05/summary.json')));
    const log = fs.readFileSync(path.join(work, 'phaseD/final_gate.log'), 'utf8');
    assert.match(log, /^STALL nightly runner /); assert.doesNotMatch(log, /^NIGHTLY/m);
    assert.ok(!fs.existsSync(path.join(work, 'nightly/.nightly.lock')));
  }
});

// Ustar fixture nhỏ: chỉ TẠO archive, luôn mở bằng --open-evidence của công cụ thật.
function evidenceArchive(files) {
  const chunks = [];
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content), header = Buffer.alloc(512);
    header.write(`evidence/suite/${name}`, 0);
    for (const [offset, length, value] of [[100, 8, 0o644], [108, 8, 0], [116, 8, 0], [124, 12, data.length], [136, 12, 0]])
      header.write(value.toString(8).padStart(length - 1, '0') + '\0', offset);
    header.fill(32, 148, 156); header.write('0', 156); header.write('ustar\0', 257); header.write('00', 263);
    const checksum = header.reduce((sum, byte) => sum + byte, 0);
    header.write(checksum.toString(8).padStart(6, '0') + '\0 ', 148);
    chunks.push(header, data, Buffer.alloc((512 - data.length % 512) % 512));
  }
  return zlib.gzipSync(Buffer.concat([...chunks, Buffer.alloc(1024)]));
}

test('nightly từ SSH giả qua bộ mở evidence THẬT: TAP có lỗi vẫn tạo diff, summary sai bị chặn', async (t) => {
  const client = tap('integration regression', 'not ok'), server = tap('server');
  for (const mismatch of [false, true]) {
    const work = temp(t);
    const raw = { version: 1, client: groupSummary(mismatch ? tap('forged') : client, 0), server: groupSummary(server, 0) };
    const archive = evidenceArchive({ 'client.tap': client, 'server.tap': server, 'summary.json': JSON.stringify(raw) });
    const fake = fakeVps({ archive, realOpen: true });
    if (mismatch) await assert.rejects(runNightly({ work, date: '2026-11-05' }, fake.execute), /TAP\/summary client không khớp/);
    else {
      const summary = await runNightly({ work, date: '2026-11-05' }, fake.execute);
      assert.equal(summary.complete, true); assert.equal(summary.diff.new_fail, 1);
      assert.equal(summary.client.tests['integration regression'], 'not ok');
    }
  }
});

test('nightly: khoá đang sống chặn SSH, thả khoá sau lỗi để lượt tiếp theo chạy được', async (t) => {
  const work = temp(t), lock = path.join(work, 'nightly/.nightly.lock');
  fs.mkdirSync(path.dirname(lock)); fs.writeFileSync(lock, String(process.pid));
  const fake = fakeVps();
  await assert.rejects(runNightly({ work, date: '2026-11-05' }, fake.execute), /Nightly đang chạy/);
  assert.equal(fake.calls.length, 0);
  fs.unlinkSync(lock);
  await assert.rejects(runNightly({ work, date: '2026-11-05' }, async () => { throw new Error('SSH unavailable'); }), /SSH unavailable/);
  assert.ok(!fs.existsSync(lock));
  const summary = await runNightly({ work, date: '2026-11-05' }, fake.execute);
  assert.equal(summary.complete, true);
});

test('nightly: TAP bị cắt vẫn báo lỗi runner, không dùng làm baseline hôm sau; ngày sai không mở SSH', async (t) => {
  const work = temp(t), fake = fakeVps({ incomplete: true });
  const summary = await runNightly({ work, date: '2026-11-05' }, fake.execute);
  assert.equal(summary.complete, false); assert.equal(summary.diff.new_fail, 1);
  assert.equal(previousNight(path.join(work, 'nightly'), '2026-11-06'), null);
  await assert.rejects(runNightly({ work, date: '2026-02-30' }, fake.execute), /YYYY-MM-DD/);
  assert.equal(fake.calls.length, 3);
});

test('truyền stdout nhị phân nguyên byte, chặn trần và mã thoát; CLI help không SSH', async (t) => {
  const dir = temp(t);
  const opts = (name) => ({ stdoutFile: path.join(dir, `${name}.out`), stderrFile: path.join(dir, `${name}.err`), timeoutMs: 5000 });
  const result = await runCommand(process.execPath, ['-e', 'process.stdout.write(Buffer.from([0,255,10,13])); process.exitCode=1'], opts('binary'));
  assert.equal(result.status, 1); assert.deepEqual(fs.readFileSync(path.join(dir, 'binary.out')), Buffer.from([0, 255, 10, 13]));
  await assert.rejects(runCommand(process.execPath, ['-e', 'process.stdout.write(Buffer.alloc(10000))'], { ...opts('cap'), capBytes: 1024 }), /vượt trần/);
  await assert.rejects(runCommand(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { ...opts('timeout'), timeoutMs: 200 }), /quá thời gian/);
  const help = spawnSync(process.execPath, ['tools/ai/nightly_suite.mjs', '--help'], { cwd: ROOT, encoding: 'utf8', timeout: 10000 });
  assert.equal(help.status, 0, help.stderr); assert.match(help.stdout, /VPS2/);
});

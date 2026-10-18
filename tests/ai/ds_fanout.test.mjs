// tests/ai/ds_fanout.test.mjs — kiểm thử CHẤP NHẬN (Claude Opus viết trước) cho tools/ai/ds_fanout.mjs. Offline: ds_cc giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fanout } from '../../tools/ai/ds_fanout.mjs';
import { mkTmp, gitRepo, FAKE_DS_CC } from './fixtures/tmp.mjs';

const N = (p) => path.resolve(p).toLowerCase();
const argvOf = (job) => JSON.parse(fs.readFileSync(job.out, 'utf8')).argv;
const times = (job) => { const j = JSON.parse(fs.readFileSync(job.out, 'utf8')); return [j.t0, j.t1]; };

test('song song có trần: 4 việc read, concurrency 2 → tối đa 2 chạy cùng lúc, kết quả đúng thứ tự', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'repo'); fs.mkdirSync(cwd);
  const jobs = ['a', 'b', 'c', 'd'].map((id) => ({ id, profile: 'read', cwd, task: `FAKE sleep 400\nFAKE reply {"summary":"${id}"}` }));
  const t0 = Date.now();
  const r = await fanout(jobs, { concurrency: 2, workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC, jsonKey: 'summary' });
  const wall = Date.now() - t0;
  assert.deepEqual(r.jobs.map((j) => j.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(r.jobs.map((j) => j.json?.summary), ['a', 'b', 'c', 'd']);
  assert.equal(r.n, 4); assert.equal(r.okCount, 4); assert.equal(r.parsedCount, 4); assert.equal(r.concurrency, 2);
  const iv = r.jobs.map(times);
  const maxOverlap = Math.max(...iv.map(([s]) => iv.filter(([a, b]) => a <= s && s < b).length));
  assert.ok(maxOverlap <= 2, `chồng ${maxOverlap}`);
  assert.ok(wall < 4 * 400 + 1500, `quá chậm: ${wall} ms (phải song song)`);
  assert.ok(fs.existsSync(path.join(d, 'w', 'fanout.json')), 'ghi fanout.json trong workRoot');
});

test('edit: mỗi việc một bản sao riêng từ src; bản gốc không đổi; có diff, lessons', async (t) => {
  const d = mkTmp(t);
  const src = gitRepo(path.join(d, 'src'), { 'a.js': 'export const a = 1;\n' });
  const task = 'FAKE write a.js "export const a = 2;\\n"\nFAKE@e2 write b.js "export const b = 3;\\n"\nFAKE commit sửa\nFAKE reply {"summary":"xong","lessons":["bài học 1"]}';
  const r = await fanout([{ id: 'e1', profile: 'edit', src, task }, { id: 'e2', profile: 'edit', src, task }], { workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC, jsonKey: 'summary' });
  const [e1, e2] = r.jobs;
  assert.equal(e1.ok, true); assert.equal(e2.ok, true);
  assert.notEqual(N(e1.cwd), N(e2.cwd));
  assert.ok(N(e1.cwd).startsWith(N(path.join(d, 'w'))), 'bản sao nằm trong workRoot');
  assert.equal(fs.readFileSync(path.join(src, 'a.js'), 'utf8'), 'export const a = 1;\n', 'src không bị sửa');
  assert.deepEqual(e1.diff.files, ['a.js']);
  assert.deepEqual(e2.diff.files.sort(), ['a.js', 'b.js']);
  assert.equal(e2.diff.nonTestLines, 3);
  assert.deepEqual(e1.lessons, ['bài học 1']);
  assert.ok(/^[0-9a-f]{40}$/.test(e1.base), 'ghi base = HEAD lúc chuẩn bị');
  assert.equal(execFileSync('git', ['-C', e1.cwd, 'log', '--oneline'], { encoding: 'utf8' }).trim().split('\n').length, 2);
});

test('edit không có src (và không dedicated) → lỗi riêng việc đó, việc khác vẫn chạy', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'repo'); fs.mkdirSync(cwd);
  const r = await fanout([
    { id: 'bad', profile: 'edit', cwd, task: 'FAKE reply {"summary":"không được chạy"}' },
    { id: 'good', profile: 'read', cwd, task: 'FAKE reply {"summary":"ok"}' },
  ], { workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC, jsonKey: 'summary' });
  assert.match(r.jobs[0].error || '', /src|dedicated/);
  assert.equal(r.jobs[0].ok, false);
  assert.equal(r.jobs[1].ok, true);
  assert.equal(r.okCount, 1);
  // dedicated: true cho phép sửa thẳng trong cwd (thư mục chỉ dành cho việc này)
  const own = gitRepo(path.join(d, 'own'), { 'x.js': '1\n' });
  const r2 = await fanout([{ id: 'own', profile: 'edit', cwd: own, dedicated: true, task: 'FAKE write x.js "2\\n"\nFAKE reply {"summary":"ok"}' }], { workRoot: path.join(d, 'w2'), dsCc: FAKE_DS_CC });
  assert.equal(r2.jobs[0].ok, true); assert.equal(N(r2.jobs[0].cwd), N(own));
  assert.deepEqual(r2.jobs[0].diff.files, ['x.js']);
});

test('hai việc edit dùng chung một cwd → từ chối trước khi chạy', async (t) => {
  const d = mkTmp(t);
  const own = gitRepo(path.join(d, 'own'), { 'x.js': '1\n' });
  await assert.rejects(fanout([
    { id: 'a', profile: 'edit', cwd: own, dedicated: true, task: 'x' },
    { id: 'b', profile: 'edit', cwd: own, dedicated: true, task: 'x' },
  ], { workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC }), /chung|shared|same/i);
});

test('kiểm tra đầu vào: id trùng, profile lạ, thiếu task, model khác flash', async (t) => {
  const d = mkTmp(t);
  const o = { workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC };
  await assert.rejects(fanout([{ id: 'a', profile: 'read', cwd: d, task: 'x' }, { id: 'a', profile: 'read', cwd: d, task: 'x' }], o), /id/);
  await assert.rejects(fanout([{ id: 'a', profile: 'write', cwd: d, task: 'x' }], o), /profile/);
  await assert.rejects(fanout([{ id: 'a', profile: 'read', cwd: d }], o), /task/);
  await assert.rejects(fanout([{ id: 'a', profile: 'read', cwd: d, task: 'x', model: 'pro' }], o), /flash/);
  await assert.rejects(fanout([{ id: 'a', profile: 'read', cwd: d, task: 'x' }], { ...o, model: 'pro' }), /flash/);
});

test('truyền đúng cho ds_cc: --model flash, --no-lessons mặc định, deny chung + riêng, max-turns; usage/usd cộng dồn', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'repo'); fs.mkdirSync(cwd);
  const r = await fanout([
    { id: 'x', profile: 'test', cwd, task: 'FAKE usage 1000000 0 0\nFAKE reply không có json', deny: 'Bash(git log:*)', maxTurns: 33 },
    { id: 'y', profile: 'read', cwd, task: 'FAKE usage 0 1000000 0\nFAKE reply {"summary":"y"}' },
  ], { workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC, deny: ['Read(//c/secret/**)'], jsonKey: 'summary' });
  const a = argvOf(r.jobs[0]);
  assert.equal(a[a.indexOf('--model') + 1], 'flash');
  assert.ok(a.includes('--no-lessons'));
  assert.equal(a[a.indexOf('--max-turns') + 1], '33');
  assert.equal(a[a.indexOf('--profile') + 1], 'test');
  const deny = a[a.indexOf('--deny') + 1].split(';');
  assert.ok(deny.includes('Read(//c/secret/**)') && deny.includes('Bash(git log:*)'));
  assert.equal(r.jobs[0].parsed, false); assert.match(r.jobs[0].textTail, /không có json/);
  assert.equal(r.jobs[1].parsed, true);
  assert.deepEqual(r.usage, { hit: 1000000, miss: 1000000, out: 0 });
  assert.ok(Math.abs(r.usd - (r.jobs[0].usd + r.jobs[1].usd)) < 1e-9);
  assert.ok(r.usd > 0);
  // keepLessons: true → không truyền --no-lessons
  const r2 = await fanout([{ id: 'z', profile: 'read', cwd, task: 'FAKE reply x' }], { workRoot: path.join(d, 'w2'), dsCc: FAKE_DS_CC, keepLessons: true });
  assert.ok(!argvOf(r2.jobs[0]).includes('--no-lessons'));
});

test('CLI: --jobs tệp JSON (taskFile tương đối), in MỘT dòng JSON, mã thoát 1 khi có việc hỏng', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'repo'); fs.mkdirSync(cwd);
  fs.writeFileSync(path.join(d, 't1.md'), 'FAKE reply {"summary":"một"}');
  fs.writeFileSync(path.join(d, 'jobs.json'), JSON.stringify({ defaults: { profile: 'read', cwd }, jobs: [{ id: 'j1', taskFile: 't1.md' }, { id: 'j2', task: 'FAKE exit 2' }] }));
  const cli = path.resolve('tools/ai/ds_fanout.mjs');
  let out, code = 0;
  try { out = execFileSync(process.execPath, [cli, '--jobs', path.join(d, 'jobs.json'), '--work-root', path.join(d, 'w'), '--json-key', 'summary', '--concurrency', '2'],
    { encoding: 'utf8', env: { ...process.env, DS_CC_SCRIPT: FAKE_DS_CC, NODE_TEST_CONTEXT: '' } }); } catch (e) { out = e.stdout; code = e.status; }
  assert.equal(code, 1);
  const lines = out.trim().split('\n');
  assert.equal(lines.length, 1, 'đúng một dòng stdout');
  const j = JSON.parse(lines[0]);
  assert.equal(j.n, 2); assert.equal(j.okCount, 1); assert.equal(j.ok, false);
  const full = JSON.parse(fs.readFileSync(j.out, 'utf8'));
  assert.equal(full.jobs[0].json.summary, 'một');
});

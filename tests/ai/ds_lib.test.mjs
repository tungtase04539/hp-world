// tests/ai/ds_lib.test.mjs — tools/ai/ds_lib.mjs, offline (ds_cc giả: tests/ai/fixtures/fake_ds_cc.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { parseArgs, list, splitCmd, extractJson, pool, usageFromCc, costUsd, isPeak, runDsCc, prepWorkdir, diffStat, tapSummary, runCmdLine, headSha } from '../../tools/ai/ds_lib.mjs';
import { mkTmp, gitRepo, FAKE_DS_CC } from './fixtures/tmp.mjs';

test('parseArgs: giá trị, cờ, =, lặp lại → mảng', () => {
  const o = parseArgs(['--k', '3', '--dry', '--x=1', '--a', 'p', '--a', 'q', 'pos']);
  assert.deepEqual(o, { _: ['pos'], k: '3', dry: true, x: '1', a: ['p', 'q'] });
  assert.deepEqual(list(o.a), ['p', 'q']); assert.deepEqual(list(o.k), ['3']); assert.deepEqual(list(o.none), []);
});

test('splitCmd: nháy kép/đơn, khoảng trắng, chuỗi rỗng', () => {
  assert.deepEqual(splitCmd('node --test "a b.js" \'c d\' x'), ['node', '--test', 'a b.js', 'c d', 'x']);
  assert.deepEqual(splitCmd('  a   ""  b '), ['a', '', 'b']);
  assert.throws(() => splitCmd('a "b'));
});

test('extractJson: lấy JSON CUỐI có khoá; ưu tiên khối ```json; bỏ mảng', () => {
  const t = 'trước {"x":1} giữa ```json\n{"mustFix":[{"id":"A"}]}\n``` sau {"mustFix":[],"y":"}"}';
  assert.deepEqual(extractJson(t, 'mustFix'), { mustFix: [{ id: 'A' }] });
  assert.deepEqual(extractJson('a {"summary":"s {x}"} b {"other":1}', 'summary'), { summary: 's {x}' });
  assert.equal(extractJson('không có json', 'k'), null);
  assert.deepEqual(extractJson('x {"a":{"b":2}} y'), { a: { b: 2 } });
});

test('pool: đúng thứ tự, không vượt trần, lỗi một việc không làm hỏng việc khác', async () => {
  let cur = 0, peak = 0;
  const r = await pool([50, 10, 30, 20, 5], 2, async (ms, i) => {
    cur++; peak = Math.max(peak, cur);
    await new Promise((res) => setTimeout(res, ms));
    cur--; if (i === 3) throw new Error('hỏng'); return i * 10;
  });
  assert.equal(peak, 2);
  assert.deepEqual(r, [0, 10, 20, { error: 'hỏng' }, 40]);
  assert.deepEqual(await pool([], 4, async () => 1), []);
});

test('usageFromCc + costUsd (thấp điểm/cao điểm ×2)', () => {
  const u = usageFromCc({ result: { modelUsage: { a: { cacheReadInputTokens: 1e6, inputTokens: 5e5, cacheCreationInputTokens: 5e5, outputTokens: 1e6 } } } });
  assert.deepEqual(u, { hit: 1e6, miss: 1e6, out: 1e6 });
  const offPeak = '2026-10-18T12:00:00Z', peak = '2026-10-19T02:00:00Z';   // CN 12h UTC / thứ Hai 02h UTC
  assert.equal(isPeak(new Date(offPeak)), false); assert.equal(isPeak(new Date(peak)), true);
  assert.equal(costUsd(u, offPeak), 0.753); assert.equal(costUsd(u, peak), 1.506);
  assert.deepEqual(usageFromCc(null), { hit: 0, miss: 0, out: 0 });
});

test('runDsCc với ds_cc giả: luôn --model flash, --no-lessons, --deny; đọc tệp --out', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'job1'); fs.mkdirSync(cwd);
  const r = await runDsCc({ cwd, profile: 'read', task: 'FAKE reply xong {"summary":"ok","lessons":["a"]}\nFAKE turns 4\nFAKE usage 2000 300 40', tag: 'j1', deny: ['Read(x)', 'Bash(y:*)'], noLessons: true, dsCc: FAKE_DS_CC });
  assert.equal(r.ok, true); assert.equal(r.turns, 4);
  assert.deepEqual(r.usage, { hit: 2000, miss: 300, out: 40 });
  assert.match(r.text, /"summary":"ok"/);
  const N = (p) => path.resolve(p).toLowerCase();
  assert.ok(N(r.out).startsWith(N(d)) && N(r.taskFile).startsWith(N(d)) && !N(r.taskFile).startsWith(N(cwd) + path.sep), 'task/out nằm CẠNH thư mục làm việc');
  const argv = JSON.parse(fs.readFileSync(r.out, 'utf8')).argv;
  assert.equal(argv[argv.indexOf('--model') + 1], 'flash');
  assert.ok(argv.includes('--no-lessons'));
  assert.equal(argv[argv.indexOf('--deny') + 1], 'Read(x);Bash(y:*)');
  await assert.rejects(runDsCc({ cwd, profile: 'read', task: 'x', model: 'pro', dsCc: FAKE_DS_CC }), /flash/);
});

test('runDsCc: tiến trình chết không ghi --out → ok=false, không ném', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'j'); fs.mkdirSync(cwd);
  const r = await runDsCc({ cwd, profile: 'read', task: 'FAKE exit 3', dsCc: FAKE_DS_CC });
  assert.equal(r.ok, false); assert.equal(r.code, 3); assert.equal(r.text, '');
});

test('prepWorkdir copy/worktree + diffStat; không ghi đè', (t) => {
  const d = mkTmp(t);
  const src = gitRepo(path.join(d, 'src'), { 'a.js': 'export const a = 1;\n', '.gitignore': 'nm/\nbig/\n' });
  fs.mkdirSync(path.join(src, 'nm')); fs.writeFileSync(path.join(src, 'nm/m.js'), '1');   // bị ignore (kiểu node_modules)
  fs.mkdirSync(path.join(src, 'big')); fs.writeFileSync(path.join(src, 'big/skip.txt'), 'x');
  const c = prepWorkdir({ src, dest: path.join(d, 'c1'), mode: 'copy', exclude: ['big'], copyPaths: ['nm', 'big'] });
  assert.ok(fs.existsSync(path.join(c, 'a.js')) && fs.existsSync(path.join(c, 'nm/m.js')) && !fs.existsSync(path.join(c, 'big')));
  const c0 = prepWorkdir({ src, dest: path.join(d, 'c0'), mode: 'copy' });   // copy = chỉ tệp git theo dõi: tệp bị gitignore không vào
  assert.ok(fs.existsSync(path.join(c0, 'a.js')) && !fs.existsSync(path.join(c0, 'nm')) && !fs.existsSync(path.join(c0, 'big')));
  assert.throws(() => prepWorkdir({ src, dest: c }), /đã tồn tại/);
  const base = headSha(c);
  fs.writeFileSync(path.join(c, 'a.js'), 'export const a = 2;\n');
  fs.mkdirSync(path.join(c, 'tests')); fs.writeFileSync(path.join(c, 'tests/a.test.mjs'), 'x\ny\n');
  const s = diffStat(c, base);
  assert.deepEqual(s.files.sort(), ['a.js', 'tests/a.test.mjs']);
  assert.deepEqual(s.testFiles, ['tests/a.test.mjs']); assert.equal(s.nonTestLines, 2);
  assert.equal(fs.readFileSync(path.join(src, 'a.js'), 'utf8'), 'export const a = 1;\n', 'bản gốc không đổi');
  const w = prepWorkdir({ src, dest: path.join(d, 'w1'), mode: 'worktree', copyPaths: ['nm'] });
  assert.ok(fs.existsSync(path.join(w, 'a.js')) && fs.existsSync(path.join(w, 'nm/m.js')));
  assert.equal(headSha(w), headSha(src));
});

test('runCmdLine + tapSummary', async (t) => {
  const d = mkTmp(t);
  fs.writeFileSync(path.join(d, 'x.test.mjs'), "import test from 'node:test';\ntest('ok', () => {});\ntest('hỏng', () => { throw new Error('x'); });\n");
  const r = await runCmdLine('node --test --test-reporter=tap x.test.mjs', { cwd: d });
  assert.notEqual(r.code, 0);
  const s = tapSummary(r.out);
  assert.equal(s.pass, 1); assert.equal(s.fail, 1); assert.deepEqual(s.failed, ['hỏng']);
});

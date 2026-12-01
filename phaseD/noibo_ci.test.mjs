import '../tests/fixtures/nx89/isolate.mjs';
import * as HPW from './env.mjs';
// noibo_ci.test.mjs — test các hàm thuần của noibo_ci.mjs (không docker, không git): node --test noibo_ci.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { parseTag, classify, mergedRecently, shouldRun, bisect, bisectSampled, spread, nextCifix, openCifix, fixSlots, parseJunit, parseTap, buildPlan, reproCmd, jobText, specText, listFiles,
  countsOf, skipRegressed, judgeSkips, isMass, envVerdict, ungrouped, parseDeletions, isBad, _test } from './noibo_ci.mjs';
import { loadConsumer, assertFailureSplit, cycleFailures, assertResourceCycle } from '../tests/fixtures/nx89/consumer.mjs';
import { expected as syntheticExpected, syntheticCollect } from '../tests/fixtures/nx89/synthetic.mjs';
import { cases as nx89Cases } from '../tests/fixtures/nx89/contracts.mjs';

for (const [name, run] of nx89Cases) test(`NX89 ${name}`, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nx89-contract-'));
  try { const { M } = await loadConsumer(new URL('./noibo_ci.mjs', import.meta.url), d); await run(M, d); }
  finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('NX89 self-contained collect preserves the exact 33/2/1/12 failure split', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nx89-collect-'));
  try { const { M } = await loadConsumer(new URL('./noibo_ci.mjs', import.meta.url), d); assertFailureSplit(syntheticCollect(M, d), syntheticExpected); }
  finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('NX89 successful serial reruns never turn the 33 structured kills into flakes', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nx89-cycle-'));
  try { const { M } = await loadConsumer(new URL('./noibo_ci.mjs', import.meta.url), d); assertResourceCycle(await cycleFailures(M, d, syntheticCollect(M, d), syntheticExpected), syntheticExpected); }
  finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('parseTag: tiêu đề merge first-parent của noibo', () => {
  assert.equal(parseTag('merge(X0eT2F): tái sinh residency XB3 theo kit hiện tại into noibo'), 'X0eT2F');
  assert.equal(parseTag('merge(G5gcFUB): nghề vận tải G5g (taxi/xe ôm) into noibo'), 'G5gcFUB');
  assert.equal(parseTag('Merge(CD12Rc): chẩn đoán'), 'CD12Rc');
  assert.equal(parseTag('fix(I1cF): ghim lại hash js/lm/index.js'), 'I1cF');
  assert.equal(parseTag('test(G21): v2_migrate_schema chỉ so bảng'), 'G21');
  assert.equal(parseTag('XB1R: làm mới plan_core_data.js sau gộp'), 'XB1R');
  assert.equal(parseTag('G15b: kiểm kê bảng migration_220'), 'G15b');
  assert.equal(parseTag('QATRI: phân loại'), 'QATRI');
  assert.equal(parseTag('fix(qa): expand native map details'), null);   // phạm vi chữ thường không phải tag việc
  assert.equal(parseTag("Merge branch 'dot3' into noibo"), null);
  assert.equal(parseTag('feat(cityx): vùng thành phố mới'), null);
  assert.equal(parseTag('merge(a/b;rm): x'), null);                   // ký tự lạ ⇒ không dùng làm tên tệp
  assert.equal(parseTag(''), null);
});

test('bisect: lịch sử tổng hợp — mỗi nhóm tệp ra đúng merge hỏng đầu tiên, không chạy lại hai đầu đã biết', async () => {
  const breaks = { A: 3, B: 7, C: 7, D: 0, E: 9 };   // tệp hỏng từ commit chỉ số này trở đi (9 = tip)
  const calls = [];
  const testAt = (i, files) => { calls.push([i, [...files]]); return files.filter((f) => i >= breaks[f]); };
  const g = await bisect(10, ['E', 'C', 'A', 'B', 'D'], testAt);
  assert.deepEqual(g, [{ index: 0, files: ['D'] }, { index: 3, files: ['A'] }, { index: 7, files: ['B', 'C'] }, { index: 9, files: ['E'] }]);
  assert.ok(calls.every(([i]) => i >= 0 && i < 9), 'không chạy ở sha trước (-1) hay tip (9)');
  assert.ok(calls.length <= 4 * Math.ceil(Math.log2(10)), `số lần chạy ${calls.length}`);
  for (const [, files] of calls) assert.ok(files.length >= 1);
  // một merge duy nhất ⇒ không cần chạy
  let n = 0; assert.deepEqual(await bisect(1, ['X'], () => { n++; return []; }), [{ index: 0, files: ['X'] }]); assert.equal(n, 0);
  // testAt bất đồng bộ + lịch sử không đơn điệu (chập chờn) vẫn trả kết quả, không treo
  const g2 = await bisect(6, ['F'], async (i) => (i % 2 ? ['F'] : []));
  assert.equal(g2.length, 1); assert.ok(g2[0].index >= 0 && g2[0].index <= 5);
  assert.deepEqual(await bisect(0, ['A'], testAt), []);
});

test('classify: mới hỏng / đã biết / chập chờn / sửa xong / tệp mới', () => {
  const prev = { a: 'pass', b: 'fail', c: 'pass', d: 'fail', 'tests/wave7_x.test.mjs#pages': 'pass', f: 'pass' };
  const now = { a: 'fail', b: 'fail', c: 'pass', d: 'pass', 'tests/wave7_x.test.mjs#pages': 'fail', newfile: 'fail', g: 'pass' };
  const r = classify({ now, prev, flaky: ['tests/wave7_x.test.mjs'] });
  assert.deepEqual(r.newFail, ['a', 'newfile']);
  assert.deepEqual(r.still, ['b']);
  assert.deepEqual(r.fixed, ['d']);
  assert.deepEqual(r.flakyIgnored, ['tests/wave7_x.test.mjs#pages']);
  // tệp chập chờn đạt lại không báo "sửa xong"; tệp đã xoá (vắng ở now) không phải sửa xong
  assert.deepEqual(classify({ now: { x: 'pass' }, prev: { x: 'fail', gone: 'fail' }, flaky: ['x'] }).fixed, []);
  assert.deepEqual(classify({ now: {}, prev: { gone: 'fail' } }).fixed, []);
  // skip tính như hỏng: pass→skip = mới; skip→skip / fail→skip = đã biết; skip→pass = sửa xong; tệp mất = gone
  const s = classify({ now: { a: 'skip', b: 'skip', c: 'pass', d: 'skip' }, prev: { a: 'pass', b: 'skip', c: 'skip', d: 'fail', e: 'pass', 'f#pages': 'pass' } });
  assert.deepEqual([s.newFail, s.still, s.fixed, s.gone], [['a'], ['b', 'd'], ['c'], ['e', 'f#pages']]);
  assert.equal(isBad('skip'), true); assert.equal(isBad('pass'), false); assert.equal(isBad(undefined), false);
});

test('skip hồi quy: số đếm mốc của lần đạt trước — không chạy test nào / skip tăng ⇒ "skip"; tệp mới, không đọc được số ⇒ giữ "pass"', () => {
  assert.deepEqual(countsOf({ pass: 3, fail: 0, skipped: 1, todo: 2 }), { ran: 3, skipped: 1 });
  assert.equal(countsOf({ pass: null, fail: null }), null);
  assert.match(skipRegressed({ ran: 5, skipped: 0 }, { ran: 0, skipped: 5 }), /không chạy test nào/);
  assert.match(skipRegressed({ ran: 5, skipped: 1 }, { ran: 4, skipped: 2 }), /skip tăng 1→2/);
  assert.equal(skipRegressed({ ran: 5, skipped: 1 }, { ran: 7, skipped: 1 }), null);   // thêm test, skip giữ nguyên
  assert.equal(skipRegressed({ ran: 0, skipped: 3 }, { ran: 0, skipped: 3 }), null);   // vốn skip hết (vd GPU) ⇒ không đổi
  assert.equal(skipRegressed(null, { ran: 0, skipped: 3 }), null);
  // mẫu thật: g3a_stage trên ảnh không Chromium — "# SKIP ENV …", rc=0
  const info = [
    { id: 'tests/v2/g3a_stage.test.mjs', status: 'pass', pass: 0, fail: 0, skipped: 1, why: '' },
    { id: 'tests/v2/g3c_layout.test.mjs', status: 'pass', pass: 2, fail: 0, skipped: 3, why: '' },
    { id: 'tests/v2/ok.test.mjs', status: 'pass', pass: 9, fail: 0, skipped: 0, why: '' },
    { id: 'tests/v2/new.test.mjs', status: 'pass', pass: 0, fail: 0, skipped: 2, why: '' },
    { id: 'tests/v2/bad.test.mjs', status: 'fail', pass: 1, fail: 1, skipped: 0, why: 'mã thoát 1' },
    { id: 'tests/v2/gone.test.mjs', status: 'missing', pass: null, fail: null, skipped: null, why: '' }];
  const ref = { 'tests/v2/g3a_stage.test.mjs': { ran: 4, skipped: 0 }, 'tests/v2/g3c_layout.test.mjs': { ran: 5, skipped: 0 }, 'tests/v2/ok.test.mjs': { ran: 9, skipped: 0 } };
  assert.deepEqual(judgeSkips(info, ref), { 'tests/v2/g3a_stage.test.mjs': 'skip', 'tests/v2/g3c_layout.test.mjs': 'skip', 'tests/v2/ok.test.mjs': 'pass', 'tests/v2/new.test.mjs': 'pass', 'tests/v2/bad.test.mjs': 'fail' });
  assert.match(info[0].why, /không chạy test nào/); assert.match(info[1].why, /skip tăng 0→3/);
});

test('hỏng hàng loạt: ngưỡng + phán quyết mẫu ở sha trước + mẫu rải đều', () => {
  assert.equal(isMass({ fail: 578, total: 1145, prevFail: 0.05 }), true);    // register.mjs hỏng: 50,5 %
  assert.equal(isMass({ fail: 572, total: 1145, prevFail: 0.05 }), false);
  assert.equal(isMass({ fail: 15, total: 19, prevFail: 0 }), false);         // quá ít tệp (--files)
  assert.equal(isMass({ fail: 900, total: 1145, prevFail: 0.3 }), false);    // vốn đã hỏng nhiều
  assert.equal(envVerdict(10, 0), 'code'); assert.equal(envVerdict(10, 4), 'code'); assert.equal(envVerdict(10, 5), 'env'); assert.equal(envVerdict(0, 0), 'env');
  const ids = Array.from({ length: 100 }, (_, i) => `t${String(i).padStart(3, '0')}`);
  const sp = spread(ids, 10);
  assert.equal(sp.length, 10); assert.equal(new Set(sp).size, 10); assert.equal(sp[0], 't000'); assert.equal(sp[9], 't090');
  assert.deepEqual(spread(['b', 'a', 'a'], 10), ['a', 'b']);
});

test('shouldRun: 2 lần lỗi môi trường trên cùng tip ⇒ ngừng tới khi tip đổi (--once vẫn ép được)', () => {
  const base = { tip: 'bbb', tested: 'aaa', log: '', seen: 'bbb', now: new Date(2026, 10, 8, 3, 0) };
  assert.equal(shouldRun({ ...base, envFail: { tip: 'bbb', n: 1 } }).run, true);
  assert.equal(shouldRun({ ...base, envFail: { tip: 'bbb', n: 2 } }).run, false);
  assert.equal(shouldRun({ ...base, envFail: { tip: 'zzz', n: 5 } }).run, true);
  assert.equal(shouldRun({ ...base, envFail: { tip: 'bbb', n: 2 }, force: true }).run, true);
});

test('bisectSampled: tập lớn — cùng kết quả như bisect đầy đủ, ít lượt-tệp hơn nhiều', async () => {
  const files = Array.from({ length: 300 }, (_, i) => `tests/net/f${String(i).padStart(3, '0')}.test.mjs`);
  const brk = Object.fromEntries(files.map((f, i) => [f, i < 290 ? 4 : i < 297 ? 1 : 8]));   // 290 tệp do merge 4 (register.mjs), 7 do merge 1, 3 do tip
  const mk = () => { const st = { runs: 0, fileRuns: 0 }; return { st, at: (i, fs_) => { st.runs++; st.fileRuns += fs_.length; return fs_.filter((f) => i >= brk[f]); } }; };
  const a = mk(), b = mk();
  const full = await bisect(9, files, a.at), smp = await bisectSampled(9, files, b.at, { max: 16 });
  assert.deepEqual(smp, full);
  assert.deepEqual(smp.map((g) => [g.index, g.files.length]), [[1, 7], [4, 290], [8, 3]]);
  assert.ok(b.st.fileRuns < a.st.fileRuns * 0.75, `lượt-tệp ${b.st.fileRuns} vs ${a.st.fileRuns}`);
  // nhiều merge (33) ⇒ lợi lớn hơn: ~2 lượt phần còn lại thay vì log2(n) lượt cả tập
  const brk3 = Object.fromEntries(files.map((f, i) => [f, i < 295 ? 20 : 7])), c = mk(), e = mk();
  const at3 = (o) => (i, fs_) => { o.st.runs++; o.st.fileRuns += fs_.length; return fs_.filter((f) => i >= brk3[f]); };
  assert.deepEqual(await bisectSampled(33, files, at3(e)), await bisect(33, files, at3(c)));
  assert.ok(e.st.fileRuns < c.st.fileRuns / 2, `lượt-tệp ${e.st.fileRuns} vs ${c.st.fileRuns}`);
  // mọi chỉ số chạy nằm trong [0, n-2] (không chạy lại sha trước/tip)
  const seen = []; await bisectSampled(9, files, (i, fs_) => { seen.push(i); return fs_.filter((f) => i >= brk[f]); }, { max: 16 });
  assert.ok(seen.every((i) => i >= 0 && i <= 7), String(seen));
  // tệp ở mẫu và ngoài mẫu cùng merge, merge 0, và tập nhỏ ⇒ như bisect
  const brk2 = Object.fromEntries(files.map((f, i) => [f, i % 3 ? 0 : 6]));
  const r2 = await bisectSampled(9, files, (i, fs_) => fs_.filter((f) => i >= brk2[f]));
  assert.deepEqual(r2, await bisect(9, files, (i, fs_) => fs_.filter((f) => i >= brk2[f])));
  assert.deepEqual(await bisectSampled(3, ['b', 'a'], (i, fs_) => (i >= 1 ? fs_ : [])), [{ index: 1, files: ['a', 'b'] }]);
});

test('debounce: NOIBO_MERGED < 3 phút ⇒ chờ; tip phải đứng yên một vòng', () => {
  const at = (h, m) => new Date(2026, 10, 7, h, m, 30);
  const log = 'BOXQ_DONE 003-XB2c rc=0  22:37 (vps2)\nNOIBO_MERGED XB8a a45ffd4e 21:01\nADV_START X 22:00 (auto)\nNOIBO_MERGED X0eT2F 149a2560 22:14\nAPPROACH_OK H2Q 23:11 (x)\n';
  assert.equal(mergedRecently(log, at(22, 14)), true);
  assert.equal(mergedRecently(log, at(22, 16)), true);
  assert.equal(mergedRecently(log, at(22, 17)), false);
  assert.equal(mergedRecently('', at(22, 14)), false);
  assert.equal(mergedRecently('NOIBO_MERGED A b 23:59\n', at(0, 1)), true);    // qua nửa đêm
  assert.equal(mergedRecently('NOIBO_MERGED A b 23:59\n', at(0, 5)), false);
  const base = { tip: 'bbb', tested: 'aaa', log, now: at(23, 30) };
  assert.equal(shouldRun({ ...base, seen: 'aaa' }).run, false);              // tip vừa đổi
  assert.equal(shouldRun({ ...base, seen: 'bbb' }).run, true);
  assert.equal(shouldRun({ ...base, seen: 'bbb', now: at(22, 15) }).run, false);   // đang gộp dồn
  assert.equal(shouldRun({ ...base, tested: 'bbb', seen: 'bbb' }).run, false);     // đã kiểm
  assert.equal(shouldRun({ ...base, tested: 'bbb', seen: null, force: true }).run, true);
  assert.equal(shouldRun({ ...base, tip: '' }).run, false);
});

test('CIFIX: đánh số tiếp theo + trần 2 việc mở', () => {
  assert.equal(nextCifix([]), 1);
  assert.equal(nextCifix(['CIFIX1.md', '09-CIFIX3.job', 'CIFIX2-in', 'QA5.md', '09-CIFIX9.sent']), 10);
  assert.equal(nextCifix(['09-CIFIX10.done', 'CIFIX9.md']), 11);
  const cifix = { 1: { ids: ['a'] }, 2: { ids: ['b'] }, 3: { ids: ['c'] }, 4: { ids: ['d'], state: 'closed' }, 12: { ids: ['e'] }, 5: { ids: ['f'] } };
  const glog = 'NOIBO_MERGED CIFIX1F 0123abcd 10:00\nABANDON CIFIX3 rc=1: lý do 11:00\n';
  const results = { a: 'fail', b: 'fail', c: 'fail', d: 'fail', e: 'fail', f: 'pass' };
  // 1 gộp (qua việc theo sau CIFIX1F), 3 bỏ, 4 đóng, 5 đã xanh ⇒ mở: 2, 12 (CIFIX1 không đóng nhầm CIFIX12)
  assert.deepEqual(openCifix(cifix, glog, results), [2, 12]);
  assert.equal(fixSlots([2, 12]), 0); assert.equal(fixSlots([2]), 1); assert.equal(fixSlots([]), 2);
  assert.deepEqual(openCifix({ 1: { ids: ['a'] } }, 'NOIBO_MERGED CIFIX12 ab 10:00\n', { a: 'fail' }), [1]);
});

// Mẫu chụp thật: node v24 --test-reporter=junit/tap trên 4 tệp (đạt, hỏng trong describe, skip/todo, lỗi import, treo bị giết), đường dẫn đổi sang /w.
const JUNIT = `<?xml version="1.0" encoding="utf-8"?>
<testsuites>
	<testcase name="a ok" time="0.000486" classname="test" file="/w/t/a.test.mjs"/>
	<testsuite name="grp" time="0.000781" disabled="0" errors="0" tests="2" failures="1" skipped="1" hostname="DESKTOP-SSQ6U75">
		<testcase name="a inner fail" time="0.000549" classname="test" file="/w/t/a.test.mjs" failure="1 == 2">
			<failure type="testCodeFailure" message="1 == 2">
Error [ERR_TEST_FAILURE]: 1 == 2
    at new Promise (&lt;anonymous>)
    at Array.map (&lt;anonymous>) {
  code: 'ERR_TEST_FAILURE',
  failureType: 'testCodeFailure',
  cause: AssertionError [ERR_ASSERTION]: 1 == 2
      at TestContext.&lt;anonymous> (file:///w/t/a.test.mjs:3:66)
}
			</failure>
		</testcase>
		<testcase name="a skip" time="0.000069" classname="test" file="/w/t/a.test.mjs">
			<skipped type="skipped" message="nope"/>
		</testcase>
	</testsuite>
	<testcase name="b todo" time="0.000123" classname="test" file="/w/t/b.test.mjs">
		<skipped type="todo" message="true"/>
	</testcase>
	<testcase name="so sánh x > y &amp; &quot;z&quot;" time="0.1" classname="test" file="/w/t/b.test.mjs" failure="expected 1 > 2">
		<failure type="testCodeFailure" message="expected 1 > 2"/>
	</testcase>
	<testcase name="t/sub/c.test.mjs" time="0.103088" classname="test" file="/w/t/sub/c.test.mjs" failure="test failed">
		<failure type="testCodeFailure" message="test failed">
[Error: test failed] { code: 'ERR_TEST_FAILURE', failureType: 'testCodeFailure', cause: 'test failed', exitCode: 1, signal: null }
		</failure>
	</testcase>
	<!-- tests 7 -->
	<!-- suites 1 -->
	<!-- pass 1 -->
	<!-- fail 3 -->
	<!-- cancelled 0 -->
	<!-- skipped 1 -->
	<!-- todo 1 -->
	<!-- duration_ms 59912.0864 -->
</testsuites>
`;
const TAP = `TAP version 13
# Subtest: a ok
ok 1 - a ok
  ---
  duration_ms: 0.4856
  type: 'test'
  ...
# Subtest: grp
    # Subtest: a inner fail
    not ok 1 - a inner fail
      ---
      duration_ms: 0.5486
      type: 'test'
      location: '/w/t/a.test.mjs:3:30'
      failureType: 'testCodeFailure'
      error: '1 == 2'
      code: 'ERR_ASSERTION'
      name: 'AssertionError'
      stack: |-
        TestContext.<anonymous> (file:///w/t/a.test.mjs:3:66)
        Test.runInAsyncScope (node:async_hooks:227:14)
      ...
    # Subtest: a skip
    ok 2 - a skip # SKIP nope
      ---
      duration_ms: 0.0693
      type: 'test'
      ...
    1..2
not ok 2 - grp
  ---
  duration_ms: 0.7815
  type: 'suite'
  location: '/w/t/a.test.mjs:3:6'
  failureType: 'subtestsFailed'
  error: '1 subtest failed'
  code: 'ERR_TEST_FAILURE'
  ...
# Subtest: t\\\\d.test.mjs
not ok 3 - t\\\\d.test.mjs
  ---
  duration_ms: 59845.2549
  type: 'test'
  location: '/w/t/d.test.mjs:1:1'
  failureType: 'testCodeFailure'
  exitCode: 143
  signal: ~
  error: |-
    test failed
    second line
  code: 'ERR_TEST_FAILURE'
  ...
1..3
# tests 5
# suites 1
# pass 2
# fail 2
# cancelled 0
# skipped 1
# todo 0
# duration_ms 59912.0864
`;

test('parseJunit: mẫu chụp thật — tổng, tệp hỏng, thuộc tính có ">" và thực thể XML', () => {
  const r = parseJunit(JUNIT);
  assert.equal(r.complete, true);
  assert.deepEqual([r.tests, r.pass, r.fail, r.skipped, r.todo, r.cancelled], [7, 1, 3, 1, 1, 0]);
  assert.equal(r.cases, 6);
  assert.deepEqual(r.failures.map((f) => f.name), ['a inner fail', 'so sánh x > y & "z"', 't/sub/c.test.mjs']);
  assert.equal(r.failures[0].file, '/w/t/a.test.mjs');
  assert.equal(r.failures[0].message, '1 == 2');
  assert.match(r.failures[0].detail, /at new Promise \(<anonymous>\)/);
  assert.equal(r.failures[1].message, 'expected 1 > 2');
  assert.match(r.failures[2].detail, /exitCode: 1/);
  // tệp junit cụt (container bị giết giữa chừng) ⇒ complete=false, vẫn đọc được phần đã có
  const cut = parseJunit(JUNIT.slice(0, JUNIT.indexOf('<testcase name="b todo"')));
  assert.equal(cut.complete, false); assert.equal(cut.failures.length, 1); assert.equal(cut.pass, null);
  assert.deepEqual(parseJunit('').failures, []);
  // skip (không tính todo) kèm lý do — cho CI_SKIP/failures.txt
  assert.deepEqual(r.skips, [{ name: 'a skip', message: 'nope' }]);
  const env = parseJunit('<testsuites>\n<testcase name="G3a stage" time="0.001" classname="test" file="/w/tests/v2/g3a_stage.test.mjs">\n<skipped type="skipped" message="ENV G3a stage browser: missing Chromium — x &amp; y"/>\n</testcase>\n<!-- tests 1 -->\n<!-- pass 0 -->\n<!-- fail 0 -->\n<!-- skipped 1 -->\n</testsuites>\n');
  assert.deepEqual(env.skips, [{ name: 'G3a stage', message: 'ENV G3a stage browser: missing Chromium — x & y' }]);
  assert.deepEqual(countsOf(env), { ran: 0, skipped: 1 });
});

test('parseTap: mẫu chụp thật — tổng, not ok lồng nhau, bỏ suite subtestsFailed, error nhiều dòng', () => {
  const r = parseTap(TAP);
  assert.deepEqual([r.tests, r.pass, r.fail, r.skipped, r.todo], [5, 2, 2, 1, 0]);
  assert.deepEqual(r.failures.map((f) => f.name), ['a inner fail', 't\\d.test.mjs']);
  assert.equal(r.failures[0].message, '1 == 2');
  assert.equal(r.failures[0].location, '/w/t/a.test.mjs:3:30');
  assert.equal(r.failures[1].message, 'test failed\nsecond line');
  assert.deepEqual(parseTap('').failures, []);
  assert.deepEqual(r.skips, [{ name: 'a skip', message: 'nope' }]);
  assert.deepEqual(parseTap('ok 1 - G3c stage layout # SKIP Stage layout needs playwright-core (PW_PATH) and Chromium\n# pass 0\n# skipped 1\n').skips,
    [{ name: 'G3c stage layout', message: 'Stage layout needs playwright-core (PW_PATH) and Chromium' }]);
});

test('buildPlan: nhóm theo lệnh primer §5 + tệp ngoài primer + serialOnly + lọc + thứ tự chậm trước', () => {
  const files = ['tests/v2/a.test.mjs', 'tests/b.test.mjs', 'tests/net/c.test.mjs', 'tests/pages/d.test.mjs', 'tests/wave7_e.test.mjs', 'tests/mapdata_repro.test.mjs',
    'tests/ai/f.test.mjs', 'tests/talent/core/g.test.mjs', 'server/test/h.test.js', 'server/test/sub/i.test.js', 'server/test/helpers/client.mjs', 'tests/fixtures/x.test.mjs',
    'tests/v2/harness.mjs', 'tests/gpu_safety.test.ps1', 'tests/v2/a.test.mjs'];
  const p = buildPlan(files, { serialOnly: ['server/test/h.test.js', 'tests/wave7_e.test.mjs#pages'] });
  const by = Object.fromEntries(p.map((e) => [e.id, e]));
  assert.deepEqual(Object.keys(by).sort(), ['server/test/h.test.js', 'server/test/sub/i.test.js', 'tests/ai/f.test.mjs', 'tests/b.test.mjs', 'tests/mapdata_repro.test.mjs',
    'tests/mapdata_repro.test.mjs#mapdata', 'tests/net/c.test.mjs', 'tests/pages/d.test.mjs', 'tests/talent/core/g.test.mjs', 'tests/v2/a.test.mjs', 'tests/wave7_e.test.mjs',
    'tests/wave7_e.test.mjs#pages']);
  assert.equal(by['tests/b.test.mjs'].group, 'net'); assert.deepEqual(by['tests/b.test.mjs'].args, ['--import', './tests/net/register.mjs']);
  assert.equal(by['tests/wave7_e.test.mjs'].group, 'net'); assert.equal(by['tests/wave7_e.test.mjs#pages'].group, 'pages');
  assert.deepEqual(by['tests/wave7_e.test.mjs#pages'].args, []);
  assert.equal(by['tests/ai/f.test.mjs'].group, 'extra'); assert.equal(by['tests/talent/core/g.test.mjs'].group, 'extra');
  assert.equal(by['server/test/h.test.js'].cwd, '/w/server'); assert.equal(by['server/test/h.test.js'].rel, 'test/h.test.js');
  assert.equal(by['server/test/sub/i.test.js'].group, 'server+');
  assert.equal(by['server/test/h.test.js'].serial, true); assert.equal(by['tests/wave7_e.test.mjs#pages'].serial, true); assert.equal(by['tests/wave7_e.test.mjs'].serial, false);
  assert.deepEqual(p.map((e) => e.n), p.map((_, i) => i));
  assert.equal(reproCmd(by['server/test/h.test.js']), 'cd server && node --test --test-concurrency=1 test/h.test.js');
  assert.equal(reproCmd(by['tests/b.test.mjs']), 'node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/b.test.mjs');
  // --files: theo tệp (mọi nhóm); bisect: theo id
  assert.deepEqual(buildPlan(files, { only: ['tests/wave7_e.test.mjs'] }).map((e) => e.id).sort(), ['tests/wave7_e.test.mjs', 'tests/wave7_e.test.mjs#pages']);
  assert.deepEqual(buildPlan(files, { only: ['tests/wave7_e.test.mjs'], byId: true }).map((e) => e.id), ['tests/wave7_e.test.mjs']);
  // thời lượng lần trước: chậm nhất trước, chưa biết = 30 s
  const d = buildPlan(['tests/v2/a.test.mjs', 'tests/v2/b.test.mjs', 'tests/v2/c.test.mjs'], { durations: { 'tests/v2/a.test.mjs': 1000, 'tests/v2/b.test.mjs': 90000 } });
  assert.deepEqual(d.map((e) => e.id), ['tests/v2/b.test.mjs', 'tests/v2/c.test.mjs', 'tests/v2/a.test.mjs']);
});

test('buildPlan: tools/** (cf_ops…) có nhóm riêng, tệp lạ vào "other" + ungrouped báo; cờ trình duyệt/strict', () => {
  const files = ['tools/ops/cf_ops.test.mjs', 'tools/char/meshy/merge.test.mjs', 'tools/qa/optional_touch_geometry.test.mjs', 'js/lm/x.test.js', 'server/src/y.test.js',
    'tools/qa/node_modules/z/a.test.js', 'tests/v2/g3a_stage.test.mjs', 'tests/wave7_e.test.mjs', 'tests/v2/a.test.mjs'];
  const p = buildPlan(files, { browser: new Set(['tests/v2/g3a_stage.test.mjs', 'tests/wave7_e.test.mjs']), strict: ['tests/v2/a.test.mjs'] });
  const by = Object.fromEntries(p.map((e) => [e.id, e]));
  assert.equal(by['tools/ops/cf_ops.test.mjs'].group, 'tools'); assert.equal(by['tools/ops/cf_ops.test.mjs'].cwd, '/w');
  assert.equal(by['tools/char/meshy/merge.test.mjs'].group, 'tools'); assert.equal(by['js/lm/x.test.js'].group, 'other'); assert.equal(by['server/src/y.test.js'].group, 'other');
  assert.equal(by['tools/qa/node_modules/z/a.test.js'], undefined);
  assert.deepEqual(ungrouped(files), ['js/lm/x.test.js', 'server/src/y.test.js']);
  assert.deepEqual(ungrouped(['tests/v2/a.test.mjs', 'tools/ai/meshy.test.mjs', 'server/test/sub/q.test.js', 'tests/talent/a/b.test.mjs']), []);
  assert.equal(by['tests/v2/g3a_stage.test.mjs'].browser, true); assert.equal(by['tests/wave7_e.test.mjs#pages'].browser, true); assert.equal(by['tests/v2/a.test.mjs'].browser, false);
  assert.equal(by['tests/v2/a.test.mjs'].strict, true); assert.equal(by['tests/v2/g3a_stage.test.mjs'].strict, false);
  assert.equal(reproCmd(by['tests/v2/a.test.mjs']), 'HP_TEST_STRICT=1 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/a.test.mjs');
});

test('parseDeletions: merge first-parent đã xoá tệp test (mới nhất trước)', () => {
  const t = '@@aaaaaaaa11111111111111111111111111111111\tmerge(X9): bỏ test cũ into noibo\n\ntests/old.test.mjs\ntests/v2/b.test.mjs\n@@bbbbbbbb22222222222222222222222222222222\tmerge(Y1): x\n\ntests/old.test.mjs\n';
  const d = parseDeletions(t);
  assert.equal(d['tests/old.test.mjs'].sha.slice(0, 8), 'aaaaaaaa'); assert.equal(d['tests/v2/b.test.mjs'].subject, 'merge(X9): bỏ test cũ into noibo');
  assert.equal(parseTag(d['tests/v2/b.test.mjs'].subject), 'X9'); assert.deepEqual(parseDeletions(''), {});
});

test('việc CIFIX: tệp hàng đợi đúng dạng ARGS hộp, đặc tả có luật không làm yếu test + dòng STATUS', () => {
  const j = jobText({ k: 3, tag: 'XB8a', merge: 'a45ffd4e0000', n: 2, now: '12:00' });
  assert.match(j, /^# LANE: VPS2 — CIFIX3:/);
  assert.match(j, /^NEED_MB=6656$/m); assert.match(j, /^CPUS=4$/m); assert.doesNotMatch(j, /WAIT_LOG/);
  for (const a of ['--base noibo', '--tag CIFIX3 ', `--task-file ${HPW.HPW_WORK}/phaseD/jobs/CIFIX3.md`, '--model gpt-6.1-sol', '--effort max', '--timeout-min 120',
    '--deps both', '--assets lite', `--attach ${HPW.HPW_WORK}/box-attach/CIFIX3-in`, `--attach ${HPW.HPW_WORK}/box-attach/primer)`]) assert.ok(j.includes(a), a);
  assert.match(j, /^ARGS=\(--repo \S+ .*\)$/m);
  const s = specText({ k: 3, tag: 'XB8a', merge: 'a45ffd4e', subject: 'merge(XB8a): HLOD', tip: '4150ce4b', prev: '149a2560', hasSpec: true,
    entries: [{ id: 'tests/v2/a.test.mjs', cmd: 'node --test --test-concurrency=1 tests/v2/a.test.mjs', why: 'mã thoát 1' }], round: 2, prevFix: 'CIFIX1' });
  assert.match(s, /KHÔNG làm yếu, xoá, skip/); assert.match(s, /docs\/CIFIX3_REPORT\.md/); assert.match(s, /STATUS: GO/); assert.match(s, /STATUS: NO-GO: <lý do>/);
  assert.match(s, /\/work\/attach\/CIFIX3-in\/failures\.txt/); assert.match(s, /Vòng 2/);
  // hộp không có merge thủ phạm (git archive + 1 commit gốc) và không thấy đường dẫn máy chủ ⇒ tư liệu nằm trong attach
  for (const f of ['culprit.diff', 'culprit_log.txt', 'orig_spec.md']) assert.match(s, new RegExp(`/work/attach/CIFIX3-in/${f.replace('.', '\\.')}`), f);
  assert.doesNotMatch(s, /`git (?:show|diff) [^`]*a45ffd4e/); assert.doesNotMatch(s, /C:\/Users|hp-world-work/);
  assert.doesNotMatch(s, /\[SKIP\]/);
  const s2 = specText({ k: 4, tag: null, merge: 'a45ffd4e', tip: 't', prev: 'p', hasSpec: false, entries: [{ id: 'tests/v2/g3a_stage.test.mjs', cmd: 'c', why: 'không chạy test nào', skip: true }] });
  assert.doesNotMatch(s2, /orig_spec\.md/); assert.match(s2, /không tìm thấy đặc tả gốc/); assert.match(s2, /\*\*\[SKIP\]\*\*/); assert.match(s2, /skip không phải là đạt/);
  assert.doesNotMatch(s, /\[MỚI\]/);
  const s3 = specText({ k: 5, tag: 'I1fB', merge: 'acefeb0c', tip: '31e5f30', prev: 'd7e6afb5', hasSpec: true, entries: [{ id: 'tests/v2/i1f_engine.test.mjs', cmd: 'c', why: 'mã thoát 1', fresh: true }] });
  assert.match(s3, /i1f_engine\.test\.mjs` — `c` \*\*\[MỚI\]\*\* \(mã thoát 1\)/); assert.match(s3, /CHƯA CÓ ở d7e6afb/);
  // hàng loạt (register.mjs hỏng ⇒ ~578 tệp): đặc tả gọn, danh sách đủ ở ids.txt
  const big = specText({ k: 6, tag: 'E10', merge: 'm', tip: 't', prev: 'p', entries: Array.from({ length: 578 }, (_, i) => ({ id: `tests/net/f${i}.test.mjs`, cmd: 'c', why: 'mã thoát 1' })) });
  assert.equal((big.match(/^- `tests\/net\//gm) || []).length, 60); assert.match(big, /và 518 tệp nữa — danh sách đủ .*\/work\/attach\/CIFIX6-in\/ids\.txt/); assert.ok(big.length < 12000, String(big.length));
  assert.equal(listFiles(['a', 'b', 'c'], 2), 'a b +1');
});

test('CIFIX phía ghi: không có hàng đợi ⇒ không cấp số, không ghi gì; đặt chỗ trước, hàng đợi ghi cuối; dừng giữa chừng ⇒ làm nốt đúng số, không trùng', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'noibo-ci-')).replace(/\\/g, '/');
  try {
    _test.setSandbox(d);
    const P = _test.paths(), ids = ['tests/v2/a.test.mjs'], results = { 'tests/v2/a.test.mjs': 'fail' };
    const item = { ids, tag: 'ZZT9', merge: '0'.repeat(40), subject: 'merge(ZZT9): x into noibo', tip: '1'.repeat(40), prev: '2'.repeat(40), run: `${d}/no-run`, round: 1, note: '' };
    // 1) hàng đợi mất ⇒ ném, state + pending nguyên vẹn, không có CIFIX nào
    fs.rmSync(P.QV2, { recursive: true });
    let st = { tested: item.tip, results, pending: [{ ...item }] };
    assert.throws(() => _test.flushPending(st, ''), /hàng đợi/);
    assert.equal(st.pending.length, 1); assert.equal(st.cifix, undefined); assert.deepEqual(fs.readdirSync(P.JOBS), []); assert.deepEqual(fs.readdirSync(P.ATT), []);
    // 2) có hàng đợi ⇒ CIFIX1 mở, tệp hàng đợi + đặc tả + tư liệu, state đã lưu
    fs.mkdirSync(P.QV2);
    _test.flushPending(st, ''); _test.saveState(st);
    assert.deepEqual(fs.readdirSync(P.QV2), ['09-CIFIX1.job']); assert.ok(fs.existsSync(`${P.JOBS}/CIFIX1.md`));
    for (const f of ['failures.txt', 'culprit.diff', 'culprit_log.txt', 'ids.txt']) assert.ok(fs.existsSync(`${P.ATT}/CIFIX1-in/${f}`), f);
    const disk = _test.loadState(); assert.equal(disk.cifix[1].state, 'open'); assert.equal(disk.cifix[1].p, undefined); assert.deepEqual(disk.pending, []);
    assert.match(fs.readFileSync(P.L, 'utf8'), /^CI_FIXJOB CIFIX1 ZZT9 \d\d:\d\d$/m);
    // 3) lượt trước chết sau khi đặt chỗ CIFIX2 (state 'creating' đã lưu, chưa có tệp) ⇒ làm nốt CIFIX2, không cấp CIFIX3
    st = _test.loadState(); st.cifix[2] = { ids: ['tests/v2/b.test.mjs'], state: 'creating', p: { ...item, ids: ['tests/v2/b.test.mjs'] } }; st.results['tests/v2/b.test.mjs'] = 'skip';
    _test.saveState(st); st = _test.loadState();
    _test.flushPending(st, '');
    assert.deepEqual(fs.readdirSync(P.QV2).sort(), ['09-CIFIX1.job', '09-CIFIX2.job']); assert.equal(_test.loadState().cifix[2].state, 'open');
    // 4) 'creating' mà tệp hàng đợi đã có (chết giữa rename và lưu state) ⇒ chỉ đánh dấu mở, không ghi lại
    st = _test.loadState(); st.cifix[3] = { ids: ['tests/v2/c.test.mjs'], state: 'creating', p: { ...item, ids: ['tests/v2/c.test.mjs'] } }; st.results['tests/v2/c.test.mjs'] = 'fail';
    fs.writeFileSync(`${P.QV2}/09-CIFIX3.sent`, 'x'); _test.saveState(st); st = _test.loadState();
    _test.flushPending(st, '');
    assert.equal(_test.loadState().cifix[3].state, 'open'); assert.ok(!fs.existsSync(`${P.JOBS}/CIFIX3.md`)); assert.ok(!fs.existsSync(`${P.QV2}/09-CIFIX3.job`));
    // 5) đã đủ 2 mở (cap) ⇒ nhóm mới chờ (HOLD), không cấp số
    st = _test.loadState(); st.cifix[1].state = 'closed'; st.results['tests/v2/d.test.mjs'] = 'fail'; st.pending = [{ ...item, ids: ['tests/v2/d.test.mjs'] }];
    _test.flushPending(st, '');
    assert.equal(st.pending.length, 1); assert.equal(Object.keys(st.cifix).length, 3); assert.match(fs.readFileSync(P.L, 'utf8'), /^CI_FIXJOB_HOLD 1 nhóm chờ/m);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

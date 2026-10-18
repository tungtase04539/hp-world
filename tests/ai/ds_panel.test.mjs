// tests/ai/ds_panel.test.mjs — kiểm thử CHẤP NHẬN (Claude Opus viết trước) cho tools/ai/ds_panel.mjs. Offline: ds_cc giả.
// Hành vi của từng "người phản biện" giả được nhúng trong BRIEF (chèn nguyên văn vào mọi đề), lọc theo hậu tố tag = tên lăng kính.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { panel, mergeFindings, reviewTask, LENSES } from '../../tools/ai/ds_panel.mjs';
import { mkTmp, FAKE_DS_CC } from './fixtures/tmp.mjs';

const F = (id, severity, evidence, issue = `vấn đề ${id}`) => ({ id, severity, issue, evidence, fix: 'sửa' });

test('LENSES có 3 lăng kính mặc định', () => {
  assert.deepEqual(Object.keys(LENSES).sort(), ['correctness', 'security', 'uxops']);
  for (const v of Object.values(LENSES)) assert.ok(typeof v === 'string' && v.length > 40);
});

test('reviewTask: tiêu đề, tệp diff, lăng kính, phạm vi, schema; brief là danh sách soi THÊM, chèn nguyên văn', () => {
  const t = reviewTask({ title: 'MP-9 thử', scope: ['server/src', 'js/shared'], lens: LENSES.security, brief: 'BRIEF-DÒNG-1\nFAKE reply x', diffFile: 'PATCH.diff' });
  for (const s of ['MP-9 thử', 'PATCH.diff', LENSES.security, 'server/src', 'js/shared', '"mustFix"', 'severity', 'BRIEF-DÒNG-1', 'KHÔNG thu hẹp phạm vi']) assert.ok(t.includes(s), `thiếu: ${s}`);
  assert.ok(/^FAKE reply x$/m.test(t), 'brief chèn nguyên văn, không thụt lề');
  const t2 = reviewTask({ title: 'X' });
  assert.ok(t2.includes('CHANGE.diff'), 'mặc định CHANGE.diff');
  assert.ok(!t2.includes('KHÔNG thu hẹp phạm vi'), 'không có brief thì không có mục brief');
  assert.ok(/\bcd\b/.test(t2) && /lượt|turns/i.test(t2), 'có quy tắc giới hạn làm việc (không cd, hết lượt)');
});

test('mergeFindings: gộp KHÁC lăng kính khi cùng tệp ±12 dòng hoặc lời gần giống; giữ mức nặng nhất; D1.. theo mức', () => {
  const m = mergeFindings([
    { lens: 'security', mustFix: [F('S1', 3, 'server/src/net/gateway.js:100'), F('S2', 2, 'js/a.js:5', 'khung chat không giới hạn độ dài tin nhắn gửi lên máy chủ')] },
    { lens: 'correctness', mustFix: [F('C1', 4, 'src/net/gateway.js:110 (đã chạy test)'), F('C2', 1, 'js/b.js:1', 'khung chat không giới hạn độ dài tin nhắn gửi máy chủ')] },
    { lens: 'uxops', mustFix: [F('U1', 2, 'gateway.js:300'), F('U2', 3, 'docs/x.md:1', 'một điều hoàn toàn khác biệt về giao diện')] },
  ]);
  const ids = m.map((f) => f.dsId);
  assert.deepEqual(ids, ids.map((_, i) => `D${i + 1}`));
  const sev = m.map((f) => +f.severity);
  assert.deepEqual(sev, [...sev].sort((a, b) => b - a));
  const g = m.find((f) => f.mergedIds.includes('S1'));
  assert.ok(g.mergedIds.includes('C1'), 'gateway.js:100 và :110 (khác lăng kính) phải gộp');
  assert.equal(g.id, 'C1'); assert.equal(+g.severity, 4); assert.deepEqual(g.lenses.sort(), ['correctness', 'security']);
  assert.ok(!g.mergedIds.includes('U1'), ':300 cách xa → không gộp');
  const s2 = m.find((f) => f.mergedIds.includes('S2'));
  assert.ok(s2.mergedIds.includes('C2'), 'lời gần giống (Jaccard ≥ 0,45) → gộp');
  assert.equal(m.length, 4);
});

test('mergeFindings: CÙNG lăng kính thì không gộp', () => {
  const m = mergeFindings([{ lens: 'security', mustFix: [F('A', 2, 'x.js:10'), F('B', 2, 'x.js:11')] }]);
  assert.equal(m.length, 2);
});

test('panel: 3 lăng kính song song, 1 người không ra JSON → cứu bằng salvageFn; gộp + tổng chi phí + panel.json', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'ws'); fs.mkdirSync(cwd); fs.writeFileSync(path.join(cwd, 'CHANGE.diff'), 'diff');
  const brief = [
    'FAKE sleep 1500',
    'FAKE@security reply {"mustFix":[{"id":"SEC-A","severity":4,"issue":"lách giới hạn tốc độ","evidence":"server/src/gateway.js:40","fix":"x"}],"niceToHave":["n1"],"lessons":["bài học S"]}',
    'FAKE@correctness reply {"mustFix":[{"id":"COR-A","severity":3,"issue":"tốc độ không bị kiểm khi đổi xe","evidence":"server/src/gateway.js:45","fix":"y"}]}',
    'FAKE@uxops reply Tôi hết lượt, chưa kịp viết JSON. Lỗi: nút chat che joystick (css/style.css:257).',
  ].join('\n');
  const calls = [];
  const salvageFn = async (text, lens) => { calls.push(lens); return { mustFix: [{ id: 'UX-A', severity: 2, issue: 'chat che joystick', evidence: 'css/style.css:257', fix: 'z' }], usd: 0.001 }; };
  const t0 = Date.now();
  const r = await panel({ cwd, title: 'thử', brief, workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC, salvageFn });
  assert.ok(Date.now() - t0 < 3500, 'các lăng kính chạy song song (tuần tự sẽ ≥ 4,5 s)');
  assert.deepEqual(calls, ['uxops']);
  const by = Object.fromEntries(r.reviewers.map((x) => [x.lens, x]));
  assert.equal(by.security.parsed, true); assert.equal(by.uxops.parsed, false); assert.equal(by.uxops.salvaged, true);
  assert.equal(by.security.count, 1); assert.equal(by.uxops.count, 1);
  assert.equal(r.findings.length, 2, 'SEC-A và COR-A cùng tệp cách 5 dòng → gộp');
  assert.equal(r.findings[0].dsId, 'D1'); assert.equal(r.findings[0].id, 'SEC-A');
  assert.deepEqual(r.findings[0].lenses.sort(), ['correctness', 'security']);
  assert.deepEqual(r.niceToHave, ['n1']);
  assert.deepEqual(r.lessons, ['bài học S']);
  assert.ok(r.usd > 0.001 - 1e-9, 'usd gồm cả chi phí cứu JSON');
  assert.ok(fs.existsSync(path.join(d, 'w', 'panel.json')));
  const argv = JSON.parse(fs.readFileSync(by.security.out, 'utf8')).argv;
  assert.equal(argv[argv.indexOf('--profile') + 1], 'test', 'phản biện dùng hồ sơ test (chỉ đọc + chạy test)');
  assert.equal(argv[argv.indexOf('--max-turns') + 1], '150');
});

test('panel: salvage:false → không cứu; lenses tuỳ chọn (tên hoặc {name, lens})', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'ws'); fs.mkdirSync(cwd);
  const r = await panel({ cwd, title: 't', brief: 'FAKE reply không json', lenses: ['security', { name: 'tests', lens: 'TEST COVERAGE — missing regression tests for changed code' }],
    workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC, salvage: false, salvageFn: async () => { throw new Error('không được gọi'); } });
  assert.deepEqual(r.reviewers.map((x) => x.lens), ['security', 'tests']);
  assert.ok(r.reviewers.every((x) => !x.parsed && !x.salvaged && x.textTail.includes('không json')));
  assert.equal(r.findings.length, 0);
});

test('CLI: in MỘT dòng JSON; --lens-file; mã thoát 0 khi mọi người phản biện ra JSON', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'ws'); fs.mkdirSync(cwd);
  fs.writeFileSync(path.join(d, 'brief.md'), 'FAKE reply {"mustFix":[]}');
  fs.writeFileSync(path.join(d, 'lenses.json'), JSON.stringify({ perf: 'PERFORMANCE — per-frame allocations and hot loops in the changed code' }));
  const cli = path.resolve('tools/ai/ds_panel.mjs');
  const out = execFileSync(process.execPath, [cli, '--cwd', cwd, '--title', 'thử CLI', '--brief', path.join(d, 'brief.md'), '--lens-file', path.join(d, 'lenses.json'),
    '--lenses', 'security,perf', '--work-root', path.join(d, 'w'), '--no-salvage'], { encoding: 'utf8', env: { ...process.env, DS_CC_SCRIPT: FAKE_DS_CC } });
  const lines = out.trim().split('\n');
  assert.equal(lines.length, 1);
  const j = JSON.parse(lines[0]);
  assert.equal(j.ok, true); assert.equal(j.findings, 0);
  assert.deepEqual(Object.keys(j.perLens).sort(), ['perf', 'security']);
  assert.ok(fs.existsSync(j.out));
});

// tests/ai/ds_bestof.test.mjs — kiểm thử CHẤP NHẬN (Claude Opus viết trước) cho tools/ai/ds_bestof.mjs. Offline: ds_cc giả.
// Ứng viên c1..ck = id việc fanout (tag + tên thư mục kết thúc bằng id) → chỉ thị FAKE@c1 / FAKE@c2 … điều khiển từng ứng viên.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { bestOf, rankCandidates, fixTask } from '../../tools/ai/ds_bestof.mjs';
import { mkTmp, gitRepo, FAKE_DS_CC } from './fixtures/tmp.mjs';

const J = (s) => JSON.stringify(s);
const OWN = (expr) => `import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../lib.mjs';\ntest('own', () => { assert.ok(${expr}); });\n`;
// c1: sửa SAI nhưng test tự viết vẫn xanh (đúng kiểu thất bại đo được 18/10: test của chính fixer không phân biệt được);
// c2: sửa đúng nhưng dài; c3: sửa đúng, gọn.
const TASK = [
  `FAKE@c1 write lib.mjs ${J('export const add = (a, b) => (a === 0 && b === 0 ? 0 : a - b);\n')}`,
  `FAKE@c1 write tests/add_own.test.mjs ${J(OWN('add(0, 0) === 0'))}`,
  `FAKE@c2 write lib.mjs ${J('// cộng hai số\nexport const add = (a, b) => {\n  const s = a + b;\n  return s;\n};\n')}`,
  `FAKE@c2 write tests/add_own.test.mjs ${J(OWN('add(2, 3) === 5'))}`,
  `FAKE@c3 write lib.mjs ${J('export const add = (a, b) => a + b;\n')}`,
  `FAKE@c3 write tests/add_own.test.mjs ${J(OWN('add(1, 1) === 2'))}`,
  'FAKE commit sửa add',
  'FAKE reply {"summary":"đã sửa add","lessons":["bài học"]}',
].join('\n');

function setup(t) {
  const d = mkTmp(t);
  const src = gitRepo(path.join(d, 'src'), { 'lib.mjs': 'export const add = (a, b) => a - b;\n', 'README.md': 'x\n',
    'tests/suite.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../lib.mjs';\ntest('suite', () => { assert.equal(typeof add, 'function'); });\n" });
  fs.mkdirSync(path.join(d, 'acc'));
  fs.writeFileSync(path.join(d, 'acc', 'add.test.mjs'), "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../lib.mjs';\ntest('acc', () => { assert.equal(add(2, 3), 5); assert.equal(add(-1, 1), 0); });\n");
  return { d, src };
}

test('kiểm thử chấp nhận của Opus chọn đúng: c3 (đúng + gọn); c1 sai bị loại; tệp chấp nhận bị gỡ; patch ghi ra', async (t) => {
  const { d, src } = setup(t);
  const r = await bestOf({
    src, k: 3, task: TASK, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w'),
    accept: ['node --test --test-reporter=tap _acc/add.test.mjs'], acceptFiles: [{ src: path.join(d, 'acc', 'add.test.mjs'), dest: '_acc/add.test.mjs' }],
  });
  const by = Object.fromEntries(r.candidates.map((c) => [c.id, c]));
  assert.deepEqual(Object.keys(by), ['c1', 'c2', 'c3']);
  assert.equal(by.c1.score.acceptOk, false); assert.equal(by.c2.score.acceptOk, true); assert.equal(by.c3.score.acceptOk, true);
  assert.ok(by.c1.score.ownOk && by.c2.score.ownOk && by.c3.score.ownOk, 'test tự viết của cả 3 đều xanh');
  assert.equal(by.c1.score.suiteOk, null, 'không có suite → null');
  assert.equal(r.selected, 'c3');
  assert.deepEqual(r.ranking, ['c3', 'c2', 'c1']);
  for (const c of r.candidates) assert.ok(!fs.existsSync(path.join(c.dir, '_acc')), `gỡ _acc khỏi ${c.id}`);
  assert.equal(fs.readFileSync(path.join(src, 'lib.mjs'), 'utf8'), 'export const add = (a, b) => a - b;\n', 'src không đổi');
  assert.ok(fs.readFileSync(r.patch, 'utf8').includes('a + b'));
  assert.equal(by.c3.report.summary, 'đã sửa add');
  assert.deepEqual(by.c3.lessons, ['bài học']);
  assert.ok(r.usd > 0 && r.wallMs >= 0);
  assert.ok(fs.existsSync(path.join(d, 'w', 'bestof.json')));
  assert.equal(by.c1.score.accept[0].fail, 1, 'kết quả TAP của lệnh chấp nhận');
});

test('KHÔNG có kiểm thử chấp nhận: chỉ dựa test tự viết + diff nhỏ → chọn nhầm c1 (bài học: phải có test độc lập)', async (t) => {
  const { d, src } = setup(t);
  const r = await bestOf({ src, k: 3, task: TASK, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w') });
  assert.equal(r.selected, 'c1');
  assert.ok(r.candidates.every((c) => c.score.acceptOk === null));
});

test('suite: lệnh suite hỏng → ứng viên tụt hạng; không ai đạt chấp nhận → selected null, bestEffort có', async (t) => {
  const { d, src } = setup(t);
  const task = TASK + `\nFAKE@c3 write tests/suite.test.mjs ${J("import test from 'node:test';\ntest('vỡ', () => { throw new Error('x'); });\n")}\nFAKE@c3 commit vỡ`;
  const r = await bestOf({ src, k: 3, task, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w'), suite: ['node --test --test-reporter=tap tests/suite.test.mjs'] });
  const by = Object.fromEntries(r.candidates.map((c) => [c.id, c]));
  assert.equal(by.c3.score.suiteOk, false); assert.equal(by.c1.score.suiteOk, true);
  assert.notEqual(r.selected, 'c3');
  const r2 = await bestOf({ src, k: 2, task: TASK, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w2'),
    accept: ['node --test --test-reporter=tap _acc/add.test.mjs'], acceptFiles: [{ src: path.join(d, 'acc', 'add.test.mjs'), dest: '_acc/add.test.mjs' }],
    suite: [] });
  // k=2 → chỉ c1 (sai) và c2 (đúng)
  assert.equal(r2.selected, 'c2');
  const r3 = await bestOf({ src, k: 1, task: TASK, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w3'),
    accept: ['node --test --test-reporter=tap _acc/add.test.mjs'], acceptFiles: [{ src: path.join(d, 'acc', 'add.test.mjs'), dest: '_acc/add.test.mjs' }] });
  assert.equal(r3.selected, null); assert.equal(r3.bestEffort, 'c1'); assert.equal(r3.patch, null);
});

test('đa dạng bằng ĐỀ: tasks (mỗi ứng viên một đề) và diverse (lẻ không spec, chẵn có spec)', async (t) => {
  const { d, src } = setup(t);
  const r = await bestOf({ src, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w'),
    tasks: ['FAKE reply {"summary":"A"}', 'FAKE reply {"summary":"B"}', { finding: 'FAKE reply {"summary":"C"}' }] });
  assert.equal(r.k, 3);
  assert.deepEqual(r.candidates.map((c) => c.report?.summary), ['A', 'B', 'C']);
  assert.deepEqual(r.candidates.map((c) => c.variant), ['tasks[0]', 'tasks[1]', 'tasks[2]']);
  const r2 = await bestOf({ src, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w2'), diverse: true, finding: 'LỖI-Q\nFAKE reply {"summary":"x"}', spec: 'SPEC-Q' });
  assert.equal(r2.k, 2);
  assert.deepEqual(r2.candidates.map((c) => c.variant), ['nospec', 'spec']);
  const tf = (id) => fs.readFileSync(path.join(d, 'w2', `${id}.task.md`), 'utf8');
  assert.ok(tf('c1').includes('LỖI-Q') && !tf('c1').includes('SPEC-Q'));
  assert.ok(tf('c2').includes('LỖI-Q') && tf('c2').includes('SPEC-Q'));
  const r3 = await bestOf({ src, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w3'), task: TASK, k: 1 });
  assert.equal(r3.candidates[0].variant, 'same');
  await assert.rejects(bestOf({ src, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w4'), diverse: true, finding: 'x' }), /diverse/);
  await assert.rejects(bestOf({ src, dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w5'), tasks: [] }), /tasks/);
});

test('rankCandidates: không đổi gì xếp cuối; chấp nhận false sau; own+suite > suite > own > không; rồi ít dòng; rồi thứ tự', () => {
  const C = (id, acceptOk, suiteOk, ownOk, lines, files = ['a.js']) => ({ id, score: { acceptOk, suiteOk, ownOk, diff: { files, nonTestLines: lines } } });
  const r = rankCandidates([
    C('none', null, true, true, 0, []),
    C('accFail', false, true, true, 1),
    C('ownOnly', null, false, true, 2),
    C('suiteOnly', null, true, false, 50),
    C('both', null, true, true, 30),
    C('both2', null, true, true, 10),
    C('neither', null, false, false, 1),
    C('nullSuiteOwn', null, null, true, 40),
  ]).map((c) => c.id);
  assert.deepEqual(r, ['both2', 'both', 'nullSuiteOwn', 'suiteOnly', 'ownOnly', 'neither', 'accFail', 'none']);
});

test('fixTask: chứa nguyên văn finding, spec (nếu có), yêu cầu test hồi quy và JSON cuối', () => {
  const t = fixTask({ finding: 'LỖI-XYZ: cộng sai', spec: 'NGUYÊN-NHÂN: dấu trừ' });
  for (const s of ['LỖI-XYZ: cộng sai', 'NGUYÊN-NHÂN: dấu trừ', '"summary"', 'git commit']) assert.ok(t.includes(s), `thiếu ${s}`);
  assert.ok(/regression test|test hồi quy/i.test(t));
  assert.ok(!fixTask({ finding: 'A' }).includes('NGUYÊN-NHÂN'));
});

test('CLI: --finding + --accept + --accept-file src=dest (lặp được) → MỘT dòng JSON; mã 0 khi có ứng viên được chọn', async (t) => {
  const { d, src } = setup(t);
  fs.writeFileSync(path.join(d, 'finding.md'), TASK);   // finding chứa chỉ thị FAKE → fixTask chèn nguyên văn
  const cli = path.resolve('tools/ai/ds_bestof.mjs');
  const out = execFileSync(process.execPath, [cli, '--src', src, '--finding', path.join(d, 'finding.md'), '--k', '3', '--work-root', path.join(d, 'w'),
    '--accept', 'node --test --test-reporter=tap _acc/add.test.mjs', '--accept-file', `${path.join(d, 'acc', 'add.test.mjs')}=_acc/add.test.mjs`],
    { encoding: 'utf8', env: { ...process.env, DS_CC_SCRIPT: FAKE_DS_CC } });
  const lines = out.trim().split('\n');
  assert.equal(lines.length, 1);
  const j = JSON.parse(lines[0]);
  assert.equal(j.ok, true); assert.equal(j.selected, 'c3'); assert.deepEqual(j.ranking, ['c3', 'c2', 'c1']);
  assert.ok(fs.existsSync(j.out) && fs.existsSync(j.patch));
});

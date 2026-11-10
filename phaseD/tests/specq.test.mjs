import * as HPW from '../env.mjs';
// specq.test.mjs — kiểm bộ xếp hàng tự động trên bản nháp thật của G3 (05/11).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { parseDraft, order } from '../specq.mjs';
const DR = `${HPW.HPW_WORK}/phaseD/jobs/phaseE`;
const missingInputs=(...files)=>files.some(f=>!fs.existsSync(f))?'base/env: thiếu bản nháp/đề thật của specq trong HPW_PD':false;

test('parseDraft đọc phụ thuộc + kiểm WAIT_LOG/ARGS trên bản nháp thật G3a, G3g', {skip:missingInputs(`${DR}/G3a.job.draft`,`${DR}/G3g.job.draft`)}, () => {
  const a = parseDraft(fs.readFileSync(`${DR}/G3a.job.draft`, 'utf8'), 'G3a');
  assert.deepEqual(a.deps, ['G0b']);
  // bản nháp thật thay đổi theo lượt viết lại (06/11: G3g → ["G3f","G2"]) ⇒ kiểm hình dạng trên tệp thật, giá trị trên mẫu cố định
  const g = parseDraft(fs.readFileSync(`${DR}/G3g.job.draft`, 'utf8'), 'G3g');
  assert.ok(g.deps.length > 0 && g.deps.every((d) => /^[A-Za-z0-9]+$/.test(d)));
});
test('parseDraft đọc phụ thuộc trên mẫu cố định không cần bản nháp thật', () => {
  const fx = parseDraft("# DRAFT ONLY; do not enqueue here. Dependency proposal: XB8b1: [\"XB1\", \"E3b\"]\nWAIT_LOG='^DEPS_OK XB8b1 '\n", 'XB8b1');
  assert.deepEqual(fx.deps, ['XB1', 'E3b']);
});
test('parseDraft từ chối WAIT_LOG sai, thiếu phụ thuộc, ultra', () => {
  const t = "# DRAFT ONLY; x\nWAIT_LOG='^DEPS_OK Zz '\nARGS=(--tag G9z --task-file /nope --model gpt-6-astra --effort ultra)\n";
  const r = parseDraft(t, 'G9z');
  assert.ok(r.errs.some((e) => e.includes('Dependency')));
  assert.ok(r.errs.some((e) => e.includes('WAIT_LOG')));
  assert.ok(r.errs.some((e) => e.includes('ultra')));
  assert.ok(r.errs.some((e) => e.includes('--task-file')));
});
test('order: tầng phụ thuộc trước, việc mở khoá nhiều hơn chạy trước trong cùng tầng', () => {
  const deps = { G3a: ['G0b'], G3b: ['G3a'], G3c: ['G3a'], G3d: ['G3a'], G3e: ['G3a'], G3f: ['G3b', 'G3c'], G3g: ['G2', 'G3d', 'G3e', 'G3f'], G3h: ['G3d', 'G3e', 'G3f'] };
  const o = order(Object.keys(deps), deps);
  assert.equal(o[0], 'G3a');
  assert.ok(o.indexOf('G3b') < o.indexOf('G3f') && o.indexOf('G3f') < o.indexOf('G3g'));
  assert.ok(o.indexOf('G3b') < o.indexOf('G3d'));   // b mở f→g,h (3 việc) — d chỉ mở g,h (2)
});
test('parseDraft nhận việc HOST dạng hostq (chụp GPU), từ chối AFTER sai', {skip:missingInputs(`${HPW.HPW_PD}/jobs/SPEC_XB8.md`)}, () => {
  const ok = "# DRAFT ONLY; do not enqueue here. Dependency proposal: SPEC_XB8: [\"XB8b2\"]\nID=SPEC_XB8\nBASE=noibo\nTIMEOUT=90\nGPU=1\nMODEL='gpt-6.1-sol'\nCODEX=x20\nAFTER='^DEPS_OK SPEC_XB8 '\n";
  const r = parseDraft(ok, 'SPEC_XB8');   // dùng SPEC_XB8 vì phaseD/jobs/SPEC_XB8.md có thật
  assert.equal(r.host, true); assert.deepEqual(r.errs, []); assert.deepEqual(r.deps, ['XB8b2']);
  const bad = parseDraft(ok.replace("AFTER='^DEPS_OK SPEC_XB8 '", "AFTER=''"), 'SPEC_XB8');
  assert.ok(bad.errs.some((e) => e.includes('AFTER')));
});
test('parseDraft gộp ARGS nhiều dòng về một dòng (G15)', {skip:missingInputs(`${HPW.HPW_PD}/jobs/SPEC_XB8.md`)}, () => {
  const t = `# DRAFT ONLY; do not enqueue here. Dependency proposal: SPEC_XB8: []\nWAIT_LOG='^DEPS_OK SPEC_XB8 '\nARGS=(\n  --tag SPEC_XB8\n  # chú thích\n  --task-file ${HPW.HPW_WORK}/phaseD/jobs/SPEC_XB8.md\n  --model gpt-6.1-sol --effort max\n)\n`;
  const r = parseDraft(t, 'SPEC_XB8');
  assert.deepEqual(r.errs, []);
  assert.match(r.norm, /^ARGS=\(--tag SPEC_XB8 --task-file \S+ --model gpt-6\.1-sol --effort max\)$/m);
});
test('parseDraft nâng --memory lên sàn 6656m khi --assets lite + --deps (G15v rc=2; §8e #31 repo lớn thêm)', () => {
  for (const m of ['5g', '6g']) {
    const t = `# DRAFT ONLY; do not enqueue here. Dependency proposal: SPEC_XB8: []\nNEED_MB=5120\nWAIT_LOG='^DEPS_OK SPEC_XB8 '\nARGS=(--tag SPEC_XB8 --task-file ${HPW.HPW_WORK}/phaseD/jobs/SPEC_XB8.md --model gpt-6.1-sol --memory ${m} --assets lite --deps both)\n`;
    const r = parseDraft(t, 'SPEC_XB8');
    assert.match(r.norm, /--memory 6656m/); assert.match(r.norm, /^NEED_MB=6656$/m);
  }
  const big = parseDraft("# DRAFT ONLY; do not enqueue here. Dependency proposal: X: []\nNEED_MB=8192\nWAIT_LOG='^DEPS_OK X '\nARGS=(--tag X --task-file a.md --memory 8g --assets lite --deps both)\n", 'X');
  assert.match(big.norm, /--memory 8g/); assert.match(big.norm, /^NEED_MB=8192$/m);
});

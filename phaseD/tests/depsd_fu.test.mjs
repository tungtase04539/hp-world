// depsd_fu.test.mjs — cổng việc tiếp nối của depsd (05/11, bài học G0bF): chạy các hàm thật của depsd.mjs trên hàng/nhật ký giả.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

const SRC = fs.readFileSync(new URL('../depsd.mjs', import.meta.url), 'utf8');
const load = (pd) => {
  const head = SRC.slice(0, SRC.indexOf('for (;;)')).replace(/^import .*$/gm, '').replace(/const PD = [^,]+/, `const PD = ${JSON.stringify(pd)}`);
  return new Function('fs', 'execFileSync', 'HPW', `${head}\nreturn { fuTags, fuPending };`)(fs, () => { throw new Error('no git'); }, {HPW_PD:pd,HPW_REPO:'/unused'});
};
const mk = (files) => {
  const pd = fs.mkdtempSync(path.join(os.tmpdir(), 'depsd-'));
  for (const d of ['box/queue-vps', 'box/queue-vps2', 'box/queue2', 'box/queue', 'jobs/queue']) fs.mkdirSync(`${pd}/${d}`, { recursive: true });
  for (const f of files) fs.writeFileSync(`${pd}/${f}`, '');
  return pd;
};

test('FU job still running blocks the merged dependency', () => {
  const { fuPending } = load(mk(['box/queue-vps2/09-G0bFFU.sent']));
  assert.deepEqual(fuPending('G0bF', 'NOIBO_MERGED G0bF 81a06a9e 21:29\n'), ['G0bFFU']);
});
test('merged FU releases; nested FU of the FU blocks again', () => {
  const log = 'NOIBO_MERGED G0bF 1 x\nNOIBO_MERGED G0bFFU 2 x\n';
  assert.deepEqual(load(mk(['box/queue-vps2/09-G0bFFU.done'])).fuPending('G0bF', log), []);
  assert.deepEqual(load(mk(['box/queue-vps2/09-G0bFFU.done', 'box/queue-vps2/09-G0bFFUFU.running'])).fuPending('G0bF', log), ['G0bFFUFU']);
});
test('FU_NONBLOCKING from the review releases at once', () => {
  const { fuPending } = load(mk(['box/queue-vps2/09-E15FU.running']));
  assert.deepEqual(fuPending('E15', 'NOIBO_MERGED E15 1 x\nFU_NONBLOCKING E15FU chỉ dọn tài liệu 21:40\n'), []);
});
test('no FU, killed runs and other tags are ignored', () => {
  const { fuPending, fuTags } = load(mk(['box/queue-vps2/50-G2.killed-0511.done', 'box/queue-vps2/09-G20FU.job', 'jobs/queue/120-SPEC_G3.running']));
  assert.deepEqual(fuPending('G2', 'NOIBO_MERGED G2 1 x\n'), []);
  assert.deepEqual(fuTags('G2'), []);
});
test('FU of a fix round (XFFU) counts for the merged fix tag', () => {
  const { fuPending } = load(mk(['box/queue-vps/09-X0aFFU.moved-vps2']));
  assert.deepEqual(fuPending('X0aF', 'NOIBO_MERGED X0aF 1 x\n'), ['X0aFFU']);
});

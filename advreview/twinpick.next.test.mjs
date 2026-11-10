// twinpick.next.test.mjs — thử twinpick.next.mjs trên thư mục advreview + final_gate.log giả (không đụng thật). Chạy: node --test twinpick.next.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { paths, step, indexLog, lost, chainA, chainB, CAPS } from './twinpick.next.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const made = [];
test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
function mk(pairs, log = '') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'twinpick-')).replace(/\\/g, '/'); made.push(d);
  fs.mkdirSync(`${d}/adv/state`, { recursive: true });
  fs.writeFileSync(`${d}/adv/twins.json`, JSON.stringify(pairs));
  fs.writeFileSync(`${d}/log`, log);
  const p = paths(`${d}/adv`, `${d}/log`);
  return { p, add: (s) => fs.appendFileSync(p.L, s), st: (t) => { try { return fs.readFileSync(`${p.ST}/${t}.done`, 'utf8'); } catch { return null; } },
    setSt: (t, v, ext = 'done') => fs.writeFileSync(`${p.ST}/${t}.${ext}`, v), log: () => fs.readFileSync(p.L, 'utf8') };
}

test('A hỏng hộp (rc ≥ 2) rồi B xong ⇒ thả B (A-lost); A chạy lại sau đó ⇒ không thả', () => {
  const k = mk([['XB5b', 'XB5bB']], 'BOXQ_START 289-XB5b 10:00 (vps2)\nBOXQ_START 289b-XB5bB 10:01 (vps)\nBOXQ_DONE 289-XB5b rc=137  12:00 (vps2)\n');
  k.setSt('XB5bB', 'held');
  assert.deepEqual(step(k.p), [], 'B chưa xong hộp ⇒ chờ');
  assert.equal(k.st('XB5bB'), 'held');
  k.add('BOXQ_DONE 289b-XB5bB rc=0  13:00 (vps)\n');
  assert.deepEqual(step(k.p), ['TWIN_RELEASE XB5bB A-lost']);
  assert.equal(k.st('XB5bB'), null, 'held gỡ ⇒ advwatch soát B');
  assert.match(k.log(), /^TWIN_RELEASE XB5bB A-lost \d\d:\d\d \(twinpick\)$/m);
  assert.deepEqual(step(k.p), [], 'không lặp');
  // twinpick cũ: nhánh "B-first" không chạy vì A đã có DONE ⇒ B giữ mãi (tái hiện điều kiện)
  const ix = indexLog(k.log()); assert.equal(lost(ix, 'XB5b'), true);
  // A được chạy lại cùng tag sau khi hỏng ⇒ không mất
  const r = mk([['C', 'CB']], 'BOXQ_DONE 05-C rc=2  10:00 (vps2)\nBOXQ_START 05-C 10:30 (vps2)\nBOXQ_DONE 05b-CB rc=0  11:00 (vps)\n');
  r.setSt('CB', 'held');
  assert.deepEqual(step(r.p), [], 'A đang chạy lại, B xong sau DONE cũ của A ⇒ chưa thả (A đang có lượt mới)');
  assert.equal(r.st('CB'), 'held');
  // rc=1 không phải mất (advwatch vẫn soát) — chờ ADV_DONE
  const s = mk([['D', 'DB']], 'BOXQ_DONE 05-D rc=1  10:00 (vps2)\nBOXQ_DONE 05b-DB rc=0  11:00 (vps)\n');
  s.setSt('DB', 'held');
  assert.deepEqual(step(s.p), []);
  s.add('ADV_DONE D rc=0 cost=1 12:00 (auto)\n');
  assert.deepEqual(step(s.p), ['TWIN_RELEASE DB A-not-merged']);
});

test('cả hai hộp hỏng ⇒ một dòng TWIN_BOTH_LOST, B vẫn giữ; HOSTQ có STATUS: không tính là mất', () => {
  const k = mk([['E', 'EB']], 'BOXQ_DONE 07-E rc=2  10:00 (vps2)\nBOXQ_DONE 07b-EB rc=137  10:30 (vps)\n');
  k.setSt('EB', 'held');
  assert.equal(step(k.p).length, 1);
  assert.match(k.log(), /^TWIN_BOTH_LOST E EB — cả hai hộp rc ≥ 2 \(A rc=2, B rc=137\)/m);
  assert.deepEqual(step(k.p), []); assert.equal(k.st('EB'), 'held');
  const ix = indexLog('HOSTQ_DONE H rc=3  STATUS: NO-GO 10:00\nHOSTQ_DONE H2 rc=3  10:00\n');
  assert.equal(lost(ix, 'H'), false); assert.equal(lost(ix, 'H2'), true);
});

test('gộp theo chuỗi: vòng sửa của A gộp ⇒ giữ B và chuỗi B đã thấy; B gộp ⇒ giữ A + vòng sửa A; cả hai ⇒ TWIN_DOUBLE_MERGE', () => {
  assert.ok(chainA('XB5b1').test('XB5b1F') && chainA('XB5b1').test('XB5b1cF') && chainA('XB5b1').test('XB5b1'));
  assert.ok(!chainA('XB5b1').test('XB5b1B') && !chainA('XB5b1').test('XB5b1FU') && !chainA('XB5b1').test('XB5b1BF'));
  assert.ok(chainB('XB5b1B').test('XB5b1BF') && !chainB('XB5b1B').test('XB5b1F'));
  const k = mk([['XB5b1', 'XB5b1B']], 'BOXQ_DONE 280-XB5b1 rc=0  10:00 (vps2)\nADV_DONE XB5b1 rc=0 cost=1 11:00 (auto)\nQUEUED XB5b1F from XB5b1 (redo.mjs) 11:01\n'
    + 'BOXQ_DONE 280b-XB5b1B rc=0  11:30 (vps)\nBOXQ_START 09-XB5b1BF 12:00 (vps)\n');
  k.setSt('XB5b1B', 'held');
  assert.deepEqual(step(k.p), ['TWIN_RELEASE XB5b1B A-not-merged']);
  k.setSt('XB5b1B', '12:10 rc=0');   // B đã soát ⇒ mở vòng sửa XB5b1BF
  k.add('NOIBO_MERGED XB5b1F abc12345 13:00\n');
  const acts = step(k.p);
  assert.deepEqual(acts, ['TWIN_HOLD XB5b1BF twin-won-XB5b1F'], 'B đã soát (không giữ lại được), XB5b1BF đang chạy hộp ⇒ giữ trước');
  assert.equal(k.st('XB5b1BF'), 'held:twin-won-XB5b1F');
  // chiều ngược: chuỗi B gộp ⇒ giữ A và vòng sửa của A đã thấy
  const r = mk([['Q', 'QB']], 'QUEUED QF from Q (redo.mjs) 10:00\nBOXQ_START 09-QFF 10:05 (vps2)\nNOIBO_MERGED QBF 1234abcd 11:00\n');
  r.setSt('QF', '10:30 rc=0'); r.setSt('Q', 'x', 'running');
  assert.deepEqual(step(r.p).sort(), ['TWIN_HOLD QFF twin-won-QBF']);
  // cả hai chuỗi gộp ⇒ báo một lần
  r.add('NOIBO_MERGED QF 2234abcd 12:00\n');
  assert.equal(step(r.p).length, 1); assert.match(r.log(), /^TWIN_DOUBLE_MERGE QF QBF /m);
  assert.deepEqual(step(r.p), []);
});

test('luật cũ giữ nguyên: B xong trước ⇒ giữ A, thả B; B soát không gộp ⇒ thả A; A gộp ⇒ giữ B', () => {
  const k = mk([['F', 'FB']], 'BOXQ_DONE 09b-FB rc=0  10:00 (vps)\n');
  k.setSt('FB', 'held');
  assert.deepEqual(step(k.p), ['TWIN_HOLD F B-first', 'TWIN_RELEASE FB B-finished-first']);
  k.add('BOXQ_DONE 09-F rc=0  10:30 (vps2)\nADV_DONE FB rc=0 cost=1 11:00 (auto)\n');
  assert.deepEqual(step(k.p), ['TWIN_RELEASE F B-not-merged']);
  const g = mk([['G', 'GB']], 'NOIBO_MERGED G 1234abcd 10:00\n');
  assert.deepEqual(step(g.p), ['TWIN_HOLD GB twin-won-G']);
  // boxDone chặt: tag khác đuôi trùng không tính (09-XG rc=… không phải G)
  assert.equal(indexLog('BOXQ_DONE 09-XG rc=0  1\n').lastDone.has('G'), false);
});

test('nhịp sống + CLI --once', () => {
  const k = mk([['F', 'FB']]);
  step(k.p, { now: 1234 });
  assert.deepEqual(JSON.parse(fs.readFileSync(k.p.alive, 'utf8')).caps, CAPS);
  const d = path.dirname(k.p.D);
  const r = spawnSync(process.execPath, [`${HERE}/twinpick.next.mjs`, '--once'], { encoding: 'utf8', env: { ...process.env, TWINPICK_DIR: k.p.D, TWINPICK_LOG: `${d}/log` }, timeout: 60000 });
  assert.equal(r.status, 0, r.stderr); assert.deepEqual(JSON.parse(r.stdout), []);
  assert.ok(JSON.parse(fs.readFileSync(k.p.alive, 'utf8')).at > 1234);
  assert.equal(spawnSync(process.execPath, [`${HERE}/twinpick.next.mjs`, '--bogus'], { encoding: 'utf8', timeout: 60000 }).status, 2);
});

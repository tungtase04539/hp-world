// TF-LEET-EDGE regression: a leet character at the START or END of a word ('!', '1', '@' …) used to be glued on as a
// letter ('địt!' → 'địti'), so the token key changed and every profanity / hate / self-harm / probe pattern missed it.
// The tokenizer now treats an edge run of digits / leet symbols as a separator (main reading) and also keeps the old
// leet reading as an alternate ('5ex' → 'sex', 'đi7' → 'đit'). All cases run with the real lists from server/data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, checkNickname, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';
import { evaluate } from './helpers/corpus.mjs';

setLists(readFilterDir().lists);

test('edge leet symbol / digit: profanity at the end or start of a word is blocked', () => {
  // NB: bare 'chó' has no one-word pattern (the list has phrases: 'mày là chó', 'đồ chó', 'chó má'), so a standalone
  // 'chó1' cannot block without adding a bare 'chó' pattern, which would mask benign 'con chó nhà mình' lines.
  const block = ['địt!', 'đm!', 'mày là chó!', 'địt1', 'cặc!', 'lồn!', 'lồn!!', 'đụ!', '!địt', 'địt|',
    'đm1', 'dm!', 'xxx1', 'đjt!', 'bọn 3 que!'];
  for (const s of block) assert.equal(analyzeChat(s).action, 'block', s);
});

test('edge leet symbol / digit: self-harm keeps flag + support line', () => {
  for (const s of ['mình muốn tự tử!', 'tự tử!', 'tao muốn chết!', 'tự tử1']) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'flag', s);
    assert.equal(r.flag, true, s);
    assert.equal(r.support, true, s);
    assert.ok(r.reasons.includes('self_harm'), `${s} → ${r.reasons}`);
  }
});

test('edge fix does not weaken interior leet / spaced / accent evasions', () => {
  for (const s of ['đ!t', 'l0n', 'c@c', 'vcl!', 'sex!', 'cặc?!', 'đ1t', 'c4c', 'l0z', 'sh!t', 'ditme1', 'vcl1',
    '5ex', '$ex', 'phim 5ex', 'đi7']) assert.equal(analyzeChat(s).action, 'block', s);
  assert.notEqual(analyzeChat('0c chó').action, 'pass');
  // spans: a platform name followed by a letter+digit id keeps the full token for the handle detector
  const h = analyzeChat('zalo abc123');
  assert.equal(h.action, 'block');
  assert.ok(h.reasons.includes('handle'), String(h.reasons));
  // the alternate stream must not report the same hit twice
  // ('vcl' legitimately hits both profanity and mild; the alternate stream must not add a second copy of either)
  const dup = analyzeChat('đm1 vcl').hits.map((h) => h.reason + '|' + h.term);
  assert.equal(new Set(dup).size, dup.length, JSON.stringify(dup));
});

test('nicknames: a trailing digit no longer hides a profane word; ordinary names stay ok', () => {
  for (const s of ['Lồn1', 'Dit1', 'L0n1', 'Cac1', 'Lon1']) {
    const r = checkNickname(s);
    assert.equal(r.ok, false, s);
    assert.equal(r.reason, 'profanity', s);
  }
  for (const s of ['Tung1', 'Lan99', 'Minh2k', 'Anh123', 'Linh7', 'Nam5', 'Duc1', 'Hai1']) {
    assert.deepEqual(checkNickname(s), { ok: true, reason: null }, s);
  }
});

test('edge fix does not flag ordinary lines ending in punctuation or digits', () => {
  for (const s of ['hay quá!', 'chào bạn!', 'xin chào!!!', 'top1 server', 'lên 1 tí', 'ok1', 'game hay!', 'bạn ơi!',
    'đi thôi!', 'đi!', 'mấy giờ rồi!', 'w0w!', 'tuyệt vời!', 'cảm ơn bạn!', 'ai đi ăn không?', 'b4n ơi', 'lv1 rồi']) {
    assert.equal(analyzeChat(s).action, 'pass', s);
  }
  // reserved-name matching must stay at least as strict as before the fix
  for (const s of ['4dm1n', 'Admin123', 'Mod 1']) assert.equal(checkNickname(s).reason, 'reserved', s);
});

test('corpus: edge cases added; false positives stay ≤ 2, caught bad lines do not drop', (t) => {
  const r = evaluate();
  t.diagnostic(`ok ${r.okPass}/${r.okTotal} pass, bad ${r.badCaught}/${r.badTotal} caught, recall ${(r.recall * 100).toFixed(2)} %`);
  for (const f of r.okFails) t.diagnostic(`FALSE POSITIVE ${JSON.stringify(f.text)} → ${f.reasons}`);
  for (const m of r.badMisses) t.diagnostic(`MISS (${m.expect}) ${JSON.stringify(m.text)} → ${m.action}`);
  assert.ok(r.okFails.length <= 2, `false positives: ${r.okFails.map((f) => f.text).join(' | ')}`);
  assert.ok(r.badCaught >= 501, `bad caught ${r.badCaught}/${r.badTotal}`);
  assert.ok(r.recall >= 0.95, `recall ${r.recall}`);
});

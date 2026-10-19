// TF-UNEVEN-SPLIT regression: the anti-split pass used to rebuild a word only when EVERY piece was a single letter,
// so an uneven space split of a one-word pattern ('c ặc', 'đ ịt', 'l ồn', 'cặ c') left two tokens that matched no
// pattern key and the line passed. The tokenizer now glues an adjacent pair (both 1-3 letters, exactly one single)
// when the concatenation is exactly a one-word pattern key accepted as an evasion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';
import { evaluate } from './helpers/corpus.mjs';

setLists(readFilterDir().lists);

test('uneven space split of a one-word pattern blocks and counts as evasion', () => {
  const block = ['c ặc', 'đ ịt', 'l ồn', 'c ac', 'đ it', 'l on', 'cặ c', 'đị t', 'lồ n', 'b uồi',
    'đ ịt mẹ', 'mày ăn c ặc à'];
  for (const s of block) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'block', `${s} → ${r.action} ${r.reasons}`);
    assert.ok(r.reasons.includes('evasion'), `${s} → ${r.reasons}`);
  }
});

test('existing single-letter joining is unchanged (still blocks / masks, no double count)', () => {
  for (const s of ['c ặ c', 'đ ị t', 'đ m', 'đ ụ']) assert.equal(analyzeChat(s).action, 'block', s);
  const m = analyzeChat('v l');
  assert.equal(m.action, 'mask', 'v l');
  assert.equal(m.text, '***');
});

test('benign lines stay passing: the pair join does not create false positives', () => {
  const pass = ['đi chơi không', 'a ơi', 'ok b ạn', 'c ơm ngon', 'l ên đây', 'mình ở hải phòng',
    'tớ ở đây nè', 'a đi đâu đấy', 'e ăn cơm chưa', 'k có gì', 'b ơi chờ tí', 'e đi học',
    'a có ở đó k', 'c on mèo', 'v ui quá', 'e ơi', 'c ó ai không', 'cho t hỏi', 'a ở nhà à',
    'mai e thi', 't đi ngủ đây', 'k sao đâu', 'ừ c đợi tí', 'c ác bạn ơi',
    // Opus review: short bare teencode keys are not glued ('cak', 'kms')
    'thật c ak', 'vậy c ak', 'k ms đâu'];
  for (const s of pass) assert.equal(analyzeChat(s).action, 'pass', s);
});

test('corpus: false positives stay ≤ 2 and caught bad lines do not drop', (t) => {
  const r = evaluate();
  t.diagnostic(`ok ${r.okPass}/${r.okTotal} pass, bad ${r.badCaught}/${r.badTotal} caught, recall ${(r.recall * 100).toFixed(2)} %`);
  for (const f of r.okFails) t.diagnostic(`FALSE POSITIVE ${JSON.stringify(f.text)} → ${f.reasons}`);
  for (const m of r.badMisses) t.diagnostic(`MISS (${m.expect}) ${JSON.stringify(m.text)} → ${m.action}`);
  assert.ok(r.okFails.length <= 2, `false positives: ${r.okFails.map((f) => f.text).join(' | ')}`);
  assert.ok(r.badCaught >= 501, `bad caught ${r.badCaught}/${r.badTotal}`);
  assert.ok(r.recall >= 0.95, `recall ${r.recall}`);
});

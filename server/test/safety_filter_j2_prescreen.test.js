import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, maySelfHarm, getLists, setLists, normalize } from '../../js/shared/textfilter.js';
import { CHAT } from '../../js/shared/constants.js';
import { readCorpus, readSafetyFilterStrings } from './helpers/corpus.mjs';
import { readFilterDir } from '../src/chat/lists.js';

setLists(readFilterDir().lists);

test('J2F: every support line in the corpus and safety_filter literals hits the pre-screen', t => {
  const { ok, bad } = readCorpus();
  const lines = new Set([...ok, ...bad.map(x => x.text), ...readSafetyFilterStrings()]);
  const support = [...lines].filter(text => analyzeChat(text).support);
  assert.ok(support.length >= 30, 'coverage must include the existing self-harm fixtures');
  const misses = support.filter(text => !maySelfHarm(text));
  assert.deepEqual(misses, []);
  t.diagnostic(JSON.stringify({ strings: lines.size, support: support.length, misses: misses.length }));
});

test('J2F: pre-screen preserves token variants and the rejected-line length boundary', () => {
  const cases = ['mình muốn tự tử', 'tu tu', 'tự tử!!!', 't ự t ử', 'tự.tử', 'tự\u200btử',
    'KMS!', 'k.m.s', 'ｓｕｉｃｉｄｅ', 's.u.i.c.i.d.e', 'mình muốn tự tử' + ' thôi'.repeat(100)];
  let support = 0;
  for (const text of cases) {
    const bounded = [...normalize(text)].slice(0, CHAT.MAX_CHARS).join('');
    if (analyzeChat(bounded).support) {
      support++;
      assert.equal(maySelfHarm(text), true, text);
    }
  }
  assert.ok(support >= 8);
  assert.equal(maySelfHarm(' '.repeat(1000)), false);
  assert.equal(maySelfHarm('a'.repeat(CHAT.MAX_CHARS) + ' tự tử'), false);
  for (const text of ['haha', 'chán quá', 'chào mọi người', 'mình đang chơi', 'nhà có 3 anh lớn']) {
    assert.equal(maySelfHarm(text), false, text);
  }
});

test('J2F: pre-screen follows selfharm list reloads, infixes and single-word wildcards', () => {
  const lists = getLists();
  try {
    setLists({ selfharm: 'tín hiệu khẩn\n*suicide\nsuicide\ntôi ~ muốn _ chết' });
    for (const text of ['tín hiệu khẩn', 'mysuicide', 's*icide', 'tôi đang muốn được chết']) {
      assert.equal(analyzeChat(text).support, true, text);
      assert.equal(maySelfHarm(text), true, text);
    }
    setLists({ selfharm: '' });
    assert.equal(maySelfHarm('tín hiệu khẩn'), false);
  } finally { setLists(lists); }
});

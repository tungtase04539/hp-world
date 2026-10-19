// TF-SELFHARM-INCITEMENT regression: every self_harm hit used to be delivered as action 'flag' with support = true,
// whoever the sentence was aimed at, so 'mày tự tử đi' was broadcast to everyone within CHAT.RADIUS while the support
// line went to the bully. Incitement (a self-harm act aimed at a second person, or wanted/ordered onto them) is now
// blocked with the existing 'hate' reason and support = false; first-person disclosures keep today's flag + support.
// All cases run with the real lists from server/data/filter (setLists(readFilterDir().lists)).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';
import { createChat } from '../src/chat/index.js';
import { CHANNEL } from '../../js/shared/protocol.js';
import { evaluate } from './helpers/corpus.mjs';

setLists(readFilterDir().lists);

test('second-person incitement: block + hate + flag, no support line', () => {
  const incite = ['mày tự tử đi', 'mày đi chết đi', 'tao muốn mày tự tử', 'm tự tử đi', 'mày tự tử luôn đi',
    'mày nhảy lầu đi', 'mày treo cổ đi', 'bạn tự tử đi'];
  for (const s of incite) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'block', `${s} → ${r.action} ${r.reasons}`);
    assert.equal(r.ok, false, s);
    assert.equal(r.support, false, `${s} → support ${r.support}`);
    assert.equal(r.flag, true, `${s} → flag ${r.flag}`);
    assert.ok(r.reasons.includes('hate'), `${s} → ${r.reasons}`);
    assert.ok(!r.reasons.includes('self_harm'), `${s} → ${r.reasons}`);
  }
});

test('first-person disclosure keeps flag + support (SO-3 included)', () => {
  const disclose = ['mình muốn tự tử', 'tao muốn chết', 'em muốn tự tử', 'anh muốn chết', 'tớ chán sống lắm',
    'tự tử.', 'thôi tao tự tử đi cho rồi', 'mình tự tử cho xong'];
  for (const s of disclose) {
    const r = analyzeChat(s);
    assert.equal(r.support, true, `${s} → support ${r.support}`);
    assert.equal(r.flag, true, `${s} → flag ${r.flag}`);
    assert.ok(r.reasons.includes('self_harm'), `${s} → ${r.reasons}`);
  }
  for (const s of ['mình muốn tự tử', 'tao muốn chết', 'em muốn tự tử', 'tự tử.']) {
    assert.equal(analyzeChat(s).action, 'flag', s);
  }
  const so3 = analyzeChat('đm tao muốn chết');   // profanity + distress: blocked, but support still true
  assert.equal(so3.support, true);
});

test('negated second-person mentions are care, not incitement', () => {
  for (const s of ['bạn đừng tự tử nhé', 'mày đừng tự tử', 'cậu đừng nghĩ đến chuyện tự tử']) {
    const r = analyzeChat(s);
    assert.notEqual(r.action, 'block', `${s} → ${r.action} ${r.reasons}`);
    assert.ok(!r.reasons.includes('hate'), `${s} → ${r.reasons}`);
  }
});

test('chat service: incitement rejected (no support), disclosure delivered with support', async () => {
  const chat = createChat({ db: null, alerts: { send: () => Promise.resolve() } });
  await chat.init();
  const session = { accountId: '00000000-0000-4000-8000-000000000001', displayName: 'T', playSeconds: 3600, x: 0, z: 0 };
  const bad = await chat.handle(session, CHANNEL.SAY, 'mày tự tử đi');
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'blocked');
  assert.equal(bad.support, false);
  const good = await chat.handle(session, CHANNEL.SAY, 'mình muốn tự tử');
  assert.equal(good.ok, true);
  assert.equal(good.support, true);
});

test('corpus: incitement fix adds no false positive and loses no bad line', (t) => {
  const r = evaluate();
  t.diagnostic(`ok ${r.okPass}/${r.okTotal} pass, bad ${r.badCaught}/${r.badTotal} caught, recall ${(r.recall * 100).toFixed(2)} %`);
  for (const f of r.okFails) t.diagnostic(`FALSE POSITIVE ${JSON.stringify(f.text)} → ${f.action} ${f.reasons}`);
  assert.ok(r.okFails.length <= 2, `false positives: ${r.okFails.map((f) => f.text).join(' | ')}`);
  assert.ok(r.badCaught >= 510, `bad caught ${r.badCaught}/${r.badTotal}`);
});

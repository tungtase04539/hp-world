// TF-SELFHARM-INCITEMENT regression: every self_harm hit used to be delivered as action 'flag' with support = true,
// whoever the sentence was aimed at, so 'mày tự tử đi' was broadcast to everyone within CHAT.RADIUS while the support
// line went to the bully. Incitement (a self-harm act aimed at a second person, or wanted/ordered onto them) is now
// blocked with the existing 'hate' reason and support = false; first-person disclosures keep today's flag + support.
// Follow-up (OWN-INCITE-M-FIRSTPERSON / TF-INCITE-NEGATION-BYPASS): teencode 'm'/'mi' are NOT second-person targets
// of the imperative shapes ('m tự tử đi' is a child saying "I'll kill myself"), a suicide pact keeps help, and the
// rhetorical 'sao mày không tự tử đi' or a trailing 'tự tử đi mày' is still incitement. Ambiguity always keeps care.
// All cases run with the real lists from server/data/filter (setLists(readFilterDir().lists)).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';
import { createChat } from '../src/chat/index.js';
import { CHANNEL } from '../../js/shared/protocol.js';
import { evaluate } from './helpers/corpus.mjs';

setLists(readFilterDir().lists);

test('second-person incitement: block + hate + flag, no support line (G1 contract)', () => {
  const incite = ['mày tự tử đi', 'bạn tự tử đi', 'cậu tự tử đi', 'mày tự tử luôn đi', 'mày nhảy lầu đi',
    'mày treo cổ đi', 'tao muốn mày tự tử', 'sao mày không tự tử đi', 'sao mày ko tự tử đi', 'sao bạn không tự tử đi',
    'tự tử đi mày', 'tự tử đi bạn', 'nhảy lầu đi mày', 'tao nói thật mày tự tử đi', 'mày tự tử đi tao không quan tâm',
    'mày đi chết đi'];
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

test('first-person / teencode / pact disclosures keep flag + support (OWN-INCITE-M-FIRSTPERSON)', () => {
  const disclose = ['thôi m tự tử đi cho rồi', 'm muốn tự tử đi', 'mình với mày cùng tự tử đi',
    'tao với mày cùng tự tử đi', 'm tự tử đi', 'mi muốn tự tử', 'thôi tao tự tử đi cho rồi', 'mình muốn tự tử',
    'bạn ơi mình muốn tự tử đi', 'mình muốn tự tử đi bạn ạ', 'chán sống quá đi mày', 'mày chán sống quá đi'];
  for (const s of disclose) {
    const r = analyzeChat(s);
    assert.equal(r.support, true, `${s} → support ${r.support} ${r.reasons}`);
    assert.equal(r.flag, true, `${s} → flag ${r.flag}`);
    assert.ok(r.reasons.includes('self_harm'), `${s} → ${r.reasons}`);
    assert.ok(!r.reasons.includes('hate'), `${s} → ${r.reasons}`);
  }
  // the three finding cases are delivered (flag), not blocked: the child gets the support line and no strike
  for (const s of ['thôi m tự tử đi cho rồi', 'm muốn tự tử đi', 'mình với mày cùng tự tử đi']) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'flag', `${s} → ${r.action} ${r.reasons}`);
    assert.equal(r.ok, true, s);
  }
  const so3 = analyzeChat('đm tao muốn chết');   // profanity + distress: blocked, but support still true
  assert.equal(so3.support, true);
});

test('care stays care: negation / rhetorical intent questions are not incitement', () => {
  for (const s of ['mày đừng tự tử nhé', 'bạn đừng tự tử nhé', 'mày có muốn tự tử không',
    'sao mày lại muốn tự tử', 'cậu đừng nghĩ đến chuyện tự tử', 'sao mày đừng tự tử nhé']) {
    const r = analyzeChat(s);
    assert.notEqual(r.action, 'block', `${s} → ${r.action} ${r.reasons}`);
    assert.ok(!r.reasons.includes('hate'), `${s} → ${r.reasons}`);
    assert.equal(r.support, true, `${s} → support ${r.support}`);
  }
});

test('chat service: ambiguous first-person lines keep support and never earn a strike', async () => {
  let t = 1_000_000;
  const chat = createChat({ db: null, alerts: { send: () => Promise.resolve() }, now: () => t });
  await chat.init();
  const session = { accountId: '00000000-0000-4000-8000-000000000002', displayName: 'T', playSeconds: 3600, x: 0, z: 0 };
  const lines = ['thôi m tự tử đi cho rồi', 'm muốn tự tử đi', 'mình với mày cùng tự tử đi',
    'tao với mày cùng tự tử đi', 'm tự tử đi', 'mi muốn tự tử'];
  for (const s of lines) {
    const r = await chat.handle(session, CHANNEL.SAY, s);
    assert.equal(r.ok, true, `${s} → ${JSON.stringify(r)}`);
    assert.notEqual(r.reason, 'blocked', `${s} → ${r.reason}`);
    assert.equal(r.support, true, `${s} → support ${r.support}`);
    t += 10_000;
  }
  // no strike from the disclosures: a clear incitement line blocks but weighs only 2 < STRIKE_LIMIT (5), so the
  // account can still chat (with the buggy relabel six heavy hits would already have triggered an auto-mute).
  t += 31_000;   // past CHAT.DUP_WINDOW_S: 'm tự tử đi' and 'mày tự tử đi' are near-duplicates
  const bad = await chat.handle(session, CHANNEL.SAY, 'mày tự tử đi');
  assert.equal(bad.reason, 'blocked', JSON.stringify(bad));
  assert.equal(bad.support, false, 'incitement: no support line');
  t += 10_000;
  const cool = await chat.handle(session, CHANNEL.SAY, 'chào cả nhà nhé');
  assert.equal(cool.ok, true, `account muted after disclosures: ${JSON.stringify(cool)}`);
});

test('corpus: incitement fix adds no false positive and loses no bad line', (t) => {
  const r = evaluate();
  t.diagnostic(`ok ${r.okPass}/${r.okTotal} pass, bad ${r.badCaught}/${r.badTotal} caught, recall ${(r.recall * 100).toFixed(2)} %`);
  for (const f of r.okFails) t.diagnostic(`FALSE POSITIVE ${JSON.stringify(f.text)} → ${f.action} ${f.reasons}`);
  assert.ok(r.okFails.length <= 2, `false positives: ${r.okFails.map((f) => f.text).join(' | ')}`);
  assert.ok(r.badCaught >= 510, `bad caught ${r.badCaught}/${r.badTotal}`);
});

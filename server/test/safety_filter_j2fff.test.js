import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { analyzeChat, filterChat, setLists } from '../../js/shared/textfilter.js';
import { CHANNEL } from '../../js/shared/protocol.js';
import { readFilterDir } from '../src/chat/lists.js';
import { blockGroups, passGroups, toneVariants, mixedToneVariants } from './fixtures/j2fff_lines.mjs';

let reports = 0, strikes = 0;
globalThis[Symbol.for('j2fff.report')] = () => reports++;
globalThis[Symbol.for('j2fff.strike')] = () => strikes++;
const hook = registerHooks({ load(url, context, next) {
  const result = next(url, context);
  if (!url.endsWith('/server/src/chat/index.js')) return result;
  let source = String(result.source);
  for (const [needle, symbol] of [['function flagReport(session, line, f) {', 'j2fff.report'],
    ['function addStrike(acc, w, t) {', 'j2fff.strike']]) {
    assert.ok(source.includes(needle), 'instrument the real moderation entry point');
    source = source.replace(needle, `${needle} globalThis[Symbol.for('${symbol}')]();`);
  }
  return { ...result, source };
} });
const { createChat } = await import('../src/chat/index.js');
hook.deregister();
setLists(readFilterDir().lists);

async function verdict(text, blocked) {
  for (const filter of [analyzeChat, filterChat]) {
    const r = filter(text);
    assert.equal(r.action, blocked ? 'block' : 'pass', text + ': ' + JSON.stringify(r));
    assert.equal(r.ok, !blocked, text);
    assert.equal(r.reasons.includes('address'), blocked, text);
    assert.equal(r.reasons.includes('flag'), blocked, text);
    if (filter === analyzeChat) { assert.equal(r.flag, blocked, text); assert.equal(r.support, false, text); }
  }
  const before = { reports, strikes };
  const r = await createChat().handle({ accountId: 'j2fff-fixture', playSeconds: 3600 }, CHANNEL.SAY, text);
  assert.equal(r.ok, !blocked, text + ': ' + JSON.stringify(r));
  assert.equal(r.flagged, blocked, text);
  if (blocked) assert.equal(r.reason, 'blocked', text);
  assert.equal(reports - before.reports, Number(blocked), text + ': flagReport calls');
  assert.equal(strikes - before.strikes, Number(blocked), text + ': addStrike calls');
}

for (const [group, lines] of Object.entries(blockGroups)) for (const text of lines) {
  test(`J2FFF ${group} block+flag+one report+one strike: ${text}`, () => verdict(text, true));
}
for (const [group, lines] of Object.entries(passGroups)) for (const text of lines) {
  test(`J2FFF ${group} pass without report or strike: ${text}`, () => verdict(text, false));
}
test('J2FFF F1: all wrong/missing-tone title-street variants (exceeds reviewer 132 rows, threshold 104)', async t => {
  assert.ok(toneVariants.length >= 132);
  let caught = 0;
  for (const text of toneVariants) {
    await verdict(text, true);
    caught++;
  }
  t.diagnostic(`tone variants caught ${caught}/${toneVariants.length}; old base threshold 104`);
  assert.ok(caught >= 104);
});
test('J2FFF F1: every mixed original/tone-stripped/bare title-street variant', async t => {
  assert.ok(mixedToneVariants.length >= 123);
  for (const text of mixedToneVariants) await verdict(text, true);
  t.diagnostic(`mixed tone variants caught ${mixedToneVariants.length}/${mixedToneVariants.length}`);
});

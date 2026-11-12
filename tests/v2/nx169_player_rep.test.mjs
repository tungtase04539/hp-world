import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const moduleUrl = new URL('../../js/shared/v2/rep/player_rep.js', import.meta.url);
async function rules() {
  assert.ok(fs.existsSync(moduleUrl), 'NX169 missing player reputation ledger rules');
  return import(moduleUrl);
}

test('NX169 repDelta follows only valid non-negative integer lot reputation gains', async () => {
  const {repDelta} = await rules();
  for (const [before, after, expected] of [
    [{}, {reputation: 3}, 3],
    [{reputation: 4}, {reputation: 10}, 6],
    [{reputation: 4}, {reputation: 4}, 0],
    [{reputation: 10}, {reputation: 4}, 0],
    [null, null, 0],
    [{}, {}, 0],
    [{reputation: 0}, {reputation: Number.MAX_SAFE_INTEGER}, Number.MAX_SAFE_INTEGER],
  ]) {
    const snapshot = structuredClone([before, after]);
    assert.equal(repDelta(before, after), expected);
    assert.deepEqual([before, after], snapshot, 'rule is pure');
  }
  for (const invalid of [-1, 0.5, NaN, Infinity, -Infinity, '3', true, {}, [], Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(repDelta({reputation: 0}, {reputation: invalid}), 0);
    assert.equal(repDelta({reputation: invalid}, {reputation: 10}), 0);
  }
});

test('NX169 version, cited thresholds and proposal source mapping remain explicit', async () => {
  const {PLAYER_REP_VERSION, PLAYER_REP_RULES, REP_THRESHOLDS} = await rules();
  assert.equal(PLAYER_REP_VERSION, 'player-rep/1');
  assert.deepEqual(REP_THRESHOLDS, {ch6: 1000, cornerZone: 2000});
  const chapter = JSON.parse(fs.readFileSync(new URL('../../content/v2/story/ch6.json', import.meta.url), 'utf8'));
  const requirements = [];
  const walk = v => {
    if (!v || typeof v !== 'object') return;
    if (v.kind === 'reputation') requirements.push(v.min);
    for (const child of Object.values(v)) walk(child);
  };
  walk(chapter);
  assert.ok(requirements.includes(REP_THRESHOLDS.ch6));
  const source = fs.readFileSync(moduleUrl, 'utf8');
  assert.match(source, /content\/v2\/story\/ch6\.json/);
  assert.match(source, /GDD 2\.3/);
  assert.equal(PLAYER_REP_RULES.proposal, true);
  for (const key of ['counter', 'passive']) {
    assert.equal(PLAYER_REP_RULES[key].proposal, true);
    assert.match(PLAYER_REP_RULES[key].source, /shop_sim\.js/);
    assert.equal(PLAYER_REP_RULES[key].gain, 'repDelta(beforeLot, afterLot)');
  }
  assert.equal(PLAYER_REP_RULES.zoneAttribution.proposal, true);
  assert.equal(PLAYER_REP_RULES.zoneAttribution.default, 'verbatim');
  assert.ok(Object.isFrozen(PLAYER_REP_RULES));
  assert.ok(Object.isFrozen(PLAYER_REP_RULES.counter));
  assert.ok(Object.isFrozen(REP_THRESHOLDS));
});

test('NX169 every Provides source contract is present', () => {
  const root = new URL('../../', import.meta.url);
  for (const [file, pattern] of [
    ['js/shared/v2/rep/player_rep.js', /export const PLAYER_REP_VERSION\s*=\s*'player-rep\/1'/],
    ['js/shared/v2/rep/player_rep.js', /export const REP_THRESHOLDS/],
    ['js/shared/v2/rep/player_rep.js', /cornerZone\s*:\s*2000/],
    ['js/shared/v2/rep/player_rep.js', /ch6\s*:\s*1000/],
    ['js/shared/v2/rep/player_rep.js', /export function repDelta\(/],
    ['server/src/game/v2/player_rep.js', /export function createPlayerRep\(/],
    ['server/src/db/migrations/244_player_rep.sql', /CREATE TABLE v2_player_rep_ledger/],
    ['server/src/game/v2/features/player_rep.js', /export (async )?function register\(/],
    ['js/shared/v2/bus_events.js', /'v2\.rep\.changed'/],
  ]) {
    const url = new URL(file, root);
    assert.ok(fs.existsSync(url), 'NX169 missing ledger contract: ' + file);
    assert.match(fs.readFileSync(url, 'utf8'), pattern, file);
  }
});

test('NX169 v2.rep.changed has a wire encoder: account target, EVENT 81, zone number and total', async () => {
  const {toV2Push} = await import('../../js/shared/v2/push_wire.js');
  const {EVENT} = await import('../../js/shared/protocol.js');
  const push = toV2Push('v2.rep.changed', {accountId: 'account-a', zone: 'K3', total: 12});
  assert.equal(push.type, EVENT.V2_REP_CHANGED);
  assert.equal(push.type, 81);
  assert.deepEqual(push.target, {accountId: 'account-a'});
  assert.deepEqual(push.args, [3, 12]);
});

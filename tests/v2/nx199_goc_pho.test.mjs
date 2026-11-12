await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const rules = await import('../../js/shared/v2/goals.js');
const solo = await import('../../js/v2/solo/goals.js');
const {createSoloPlayerRep} = await import('../../js/v2/solo/player_rep.js');
const {createLocalSoloStore} = await import('../../js/v2/solo/store.js');
const {roadmapViewModel, mount} = await import('../../js/phone/rep.js');
const {withTestDOM} = await import('../../tools/qa/i1d_test_support.mjs');

const lotId = 'lot.k2.f01';
const facts = (overrides = {}) => ({
  homes: [{houseId: 'townhouse', hold: 'buy'}], homeZone: 'k2',
  lots: [{id: lotId, kind: 'front', hold: 'buy', zone: 'k2', level: 3}],
  playerRep: {schema: 'player-rep/1', total: 2000, zones: {k2: 2000}}, ...overrides,
});
const evaluate = input => {
  assert.equal(typeof rules.evaluateGocPho, 'function', 'missing goc_pho evaluator');
  return rules.evaluateGocPho(input);
};
const corner = result => {
  const row = result.goals.find(goal => goal.id === 'goc_pho');
  assert.ok(row, 'goc_pho must extend the existing goals array');
  return row;
};
const criterion = (result, id) => result.criteria.find(row => row.id === id);

test('NX199 Provides and shared threshold: goc_pho, blocked progress and existing schema', () => {
  assert.equal(rules.GOALS_VERSION, 'goals/1');
  assert.equal(rules.GOAL_GOC_PHO?.id, 'goc_pho');
  assert.equal(rules.GOAL_GOC_PHO?.title, 'title_goc_pho');
  const source = readFileSync(new URL('../../js/shared/v2/goals.js', import.meta.url), 'utf8');
  assert.match(source, /goc_pho/); assert.match(source, /home_zone_undefined/);
  assert.match(source, /import\s*\{[^}]*REP_THRESHOLDS[^}]*\}\s*from\s*['"].*rep\/player_rep\.js['"]/);
  assert.equal(criterion(evaluate(facts()), 'zoneRep').need, 2000);
});

test('NX199 pure: bought k2 front, level 3, zone rep 2000 and k2 townhouse meet all five criteria', () => {
  const input = facts(), before = structuredClone(input), result = evaluate(input);
  assert.equal(result.met, true); assert.equal(result.lotId, lotId);
  assert.deepEqual(result.criteria.map(row => row.id), ['townhouse', 'boughtFront', 'shopLevel', 'zoneRep', 'homeZone']);
  assert.equal(result.criteria.filter(row => row.met).length, 5);
  assert.deepEqual(input, before); assert.ok(Object.isFrozen(result.criteria));
});

const failures = [
  ['rented front', {lots: [{...facts().lots[0], hold: 'rent'}]}, 'boughtFront'],
  ['level 2', {lots: [{...facts().lots[0], level: 2}]}, 'shopLevel'],
  ['rep 1999', {playerRep: {schema: 'player-rep/1', total: 9999, zones: {k2: 1999, k3: 8000}}}, 'zoneRep'],
  ['home in k3', {homeZone: 'k3'}, 'homeZone'],
  ['rented townhouse', {homes: [{houseId: 'townhouse', hold: 'rent'}]}, 'townhouse'],
  ['apartment', {homes: [{houseId: 'apartment', hold: 'buy'}]}, 'townhouse'],
];
for (const [name, overrides, missing] of failures) test('NX199 pure rejects ' + name, () => {
  const result = evaluate(facts(overrides));
  assert.equal(result.met, false); assert.equal(criterion(result, missing).met, false);
});

test('NX199 pure: case normalization, verbatim ledger zones and G7 free ownership', () => {
  for (const hold of ['buy', 'legacy_free', 'free']) {
    assert.equal(evaluate(facts({homeZone: 'K2', homes: [{houseId: 'townhouse', hold}],
      playerRep: {schema: 'player-rep/1', total: 2000, zones: {K2: 2000}}})).met, true);
  }
  assert.equal(evaluate(facts({playerRep: {schema: 'player-rep/1', total: 2000, zones: {cho_sat: 2000}}})).met, false);
  assert.equal(evaluate(facts({lots: [{...facts().lots[0], level: 4}]})).met, true);
});

test('NX199 pure: candidates never combine level and reputation from different fronts; best is stable', () => {
  const a = {...facts().lots[0], level: 2}, b = {id: 'lot.k3.f01', kind: 'front', hold: 'buy', zone: 'k3', level: 3};
  const input = facts({lots: [a, b], playerRep: {schema: 'player-rep/1', total: 2000, zones: {k2: 2000}}});
  assert.equal(evaluate(input).met, false);
  assert.deepEqual(evaluate(input), evaluate({...input, lots: [b, a]}));
  const complete = facts({lots: [a, b], homeZone: 'k3', playerRep: {schema: 'player-rep/1', total: 4000, zones: {k2: 2000, k3: 2000}}});
  assert.equal(evaluate(complete).met, true); assert.equal(evaluate(complete).lotId, b.id);
  assert.equal(evaluate(facts({lots: [{...b, kind: 'stall'}]})).met, false);
});

test('NX199 pure: unresolved home zone and malformed facts fail closed', () => {
  const blocked = evaluate(facts({homeZone: null}));
  assert.equal(blocked.met, false);
  assert.deepEqual(criterion(blocked, 'homeZone'), {id: 'homeZone', have: 0, need: 1, met: false, blocked: 'home_zone_undefined'});
  for (const input of [null, [], {}, facts({homeZone: ''}), facts({homeZone: 'cho_sat'}),
    facts({lots: [{...facts().lots[0], level: '3'}]}),
    facts({playerRep: {schema: 'player-rep/1', total: 2000, zones: {k2: '2000'}}}),
    new Proxy({}, {get() {throw Error('hostile');}})]) {
    const result = evaluate(input); assert.equal(result.met, false); assert.equal(result.criteria.length, 5);
  }
});

function fixture({hold = 'buy', level = 3, rep = 2000, homeZone = 'k2', useDefault = false} = {}) {
  const memory = new Map(), storage = {getItem: key => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key)};
  const base = createLocalSoloStore({storage}); let grants = 0;
  const store = {...base, set(key, value) {if (key === 'v2.titles' && value.title_goc_pho) grants++; return base.set(key, value);}};
  store.set('v2home:solo:state', {homes: [{houseId: 'townhouse', hold: 'buy'}], active: 'townhouse'});
  store.set('shop4.state', {accounts: {solo: {shopLevel: level}}, lots: {[lotId]: {
    id: lotId, kind: 'front', holder: 'solo', hold, zone: 'k2', reputation: 99999,
  }}});
  createSoloPlayerRep({store}).record({receiptKey: 'fixture', lotId, zone: 'k2', delta: rep});
  const goals = solo.createSoloGoals({store, readFacts: () => ({}),
    ...(useDefault ? {} : {resolveHomeZone: () => homeZone})});
  return {store, goals, grants: () => grants};
}

test('NX199 solo: NX198 reader, durable once-only lazy grant, concurrent reads and no revocation', async () => {
  const f = fixture(), [a, b] = await Promise.all([f.goals.read(), f.goals.read()]);
  assert.equal(corner(a).met, true); assert.equal(corner(a).lotId, lotId); assert.deepEqual(a, b);
  assert.equal(a.goals[0].id, 'goal_nguoi_hai_phong');
  assert.deepEqual(a.titles, [{item_id: 'title_goc_pho', quantity: 1}]); assert.equal(f.grants(), 1);
  const state = f.store.get('shop4.state'); state.accounts.solo.shopLevel = 2; f.store.set('shop4.state', state);
  assert.equal(corner(f.goals.read()).met, false);
  assert.deepEqual(f.goals.read().titles, a.titles);
});

for (const [name, options] of [['rent', {hold: 'rent'}], ['level 2', {level: 2}], ['rep 1999', {rep: 1999}],
  ['k3 townhouse', {homeZone: 'k3'}], ['default resolver', {useDefault: true}]]) {
  test('NX199 solo: no title for ' + name, () => {
    const f = fixture(options), result = f.goals.read();
    assert.equal(corner(result).met, false); assert.deepEqual(result.titles, []); assert.equal(f.grants(), 0);
    if (options.useDefault) assert.equal(criterion(corner(result), 'homeZone').blocked, 'home_zone_undefined');
  });
}

test('NX199 solo: exported default resolver invents no placement and title writes roll back', () => {
  assert.equal(typeof solo.resolveTownhouseZone, 'function');
  assert.equal(solo.resolveTownhouseZone({homes: [{houseId: 'townhouse', zone: 'k2'}]}), null);
  const f = fixture();
  assert.throws(() => f.store.tx(() => {assert.equal(corner(f.goals.read()).met, true); throw Error('rollback');}), /rollback/);
  assert.deepEqual(f.store.get('v2.titles') ?? {}, {});
  assert.deepEqual(f.goals.read().titles, [{item_id: 'title_goc_pho', quantity: 1}]);
});

for (const lang of ['vi', 'en']) test('NX199 phone: per-criterion corner progress and blocked explanation ' + lang, () => withTestDOM(async ({host}) => {
  const data = fixture({useDefault: true}).goals.read(), model = roadmapViewModel(data, {lang});
  const goal = model.goals?.find(row => row.id === 'goc_pho'); assert.ok(goal);
  assert.equal(goal.criteria.length, 5); assert.match(goal.summary, /4\/5/);
  const blockedText = lang === 'vi' ? 'Chưa xác định khu của nhà phố' : 'The townhouse zone is not defined yet';
  assert.equal(criterion(goal, 'homeZone').progress, blockedText);
  const game = {net: {online: false}, goals: {read: () => data},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true})}};
  const stop = mount(host, {game, lang, solo: true});
  try {
    await stop.ready;
    const card = host.querySelector('.v2-rep-roadmap'); assert.ok(card.textContent.includes(blockedText));
    assert.match(card.textContent, /4\/5/); assert.equal(card.querySelectorAll('li[data-met]').length, 9);
    assert.equal(card.querySelector('svg text'), null);
  } finally {stop();}
}));

for (const lang of ['vi', 'en']) test('NX199FU phone: accessible reputation meter, shared check glyph and purchase hint ' + lang, () => withTestDOM(async ({host, doc}) => {
  const data = fixture({useDefault: true, rep: 1000}).goals.read(), before = structuredClone(data);
  const game = {net: {online: false}, goals: {read: () => data},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true})}};
  const stop = mount(host, {game, lang, solo: true});
  try {
    await stop.ready;
    assert.match(doc.querySelector('link[data-i1-phone]').href, /\/css\/v2\/i1_phone\.css$/);
    const card = host.querySelector('.v2-rep-roadmap'), rows = card.querySelectorAll('li[data-met]');
    assert.equal(rows.length, 9);
    for (const row of rows) {
      const check = row.querySelector('.v2-rep-check'); assert.ok(check, 'criterion has a themeable shared glyph');
      assert.equal(check.getAttribute('aria-hidden'), 'true');
      assert.match(check.querySelector('use').getAttribute('href'), /\/assets\/ui3\/icons\.svg#u3-check$/);
    }
    const meter = card.querySelector('progress.v2-rep-zone-progress'); assert.ok(meter);
    assert.equal(meter.getAttribute('value'), '1000'); assert.equal(meter.getAttribute('max'), '2000');
    assert.equal(meter.getAttribute('aria-label'), lang === 'vi' ? 'Danh tiếng trong khu' : 'Zone reputation');
    assert.match(meter.parentElement.textContent, /1000\/2000/);
    const hint = card.querySelector('.v2-rep-criterion-homeZone .v2-rep-hint'); assert.ok(hint);
    assert.equal(hint.textContent, lang === 'vi' ? 'Khu của nhà phố được chọn khi mua nhà phố.' : 'Choose the townhouse zone when buying it.');
    assert.equal(card.querySelectorAll('.v2-rep-hint').length, 1);
    assert.doesNotMatch(card.textContent, /\p{Extended_Pictographic}/u);
    assert.deepEqual(data, before, 'presentation never changes goal facts or grants a title');
  } finally {stop();}
}));

test('NX199FU phone: resolved townhouse zone keeps numeric progress without the purchase hint', () => withTestDOM(async ({host}) => {
  const data = fixture().goals.read();
  const game = {net: {online: false}, goals: {read: () => data},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true})}};
  const stop = mount(host, {game, solo: true});
  try {
    await stop.ready;
    const card = host.querySelector('.v2-rep-roadmap');
    assert.equal(card.querySelector('.v2-rep-hint'), null);
    const zone = card.querySelector('.v2-rep-criterion-homeZone'); assert.ok(zone);
    assert.equal(zone.dataset.met, 'true'); assert.match(zone.textContent, /1\/1/);
    assert.equal(card.querySelector('progress').getAttribute('value'), '2000');
    assert.equal(card.querySelector('progress').getAttribute('max'), '2000');
  } finally {stop();}
}));

await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const {mount, playerRepViewModel} = await import('../../js/phone/rep.js');
const {withTestDOM} = await import('../../tools/qa/i1d_test_support.mjs');
const places = JSON.parse(readFileSync(new URL('../../content/v2/places.json', import.meta.url), 'utf8'));
const data = {schema: 'player-rep/1', total: 1007, zones: {cho_sat: 399, k3: 601, unknown_zone: 7, k2: 0}};

function gameFor(calls) {
  return {net: {online: true, economyAccountId: () => 'nx200f'},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true, ports: {request: async ({method, path}) => {
      assert.equal(method, 'GET'); calls.push(path);
      if (path === '/v1/rep/player') return {ok: true, data};
      if (path === '/v1/goals') return {ok: true, data: {schema: 'goals/1', goals: [], titles: []}};
      if (path === '/v1/rep') return {ok: true, data: {jobs: []}};
      assert.match(path, /^\/v1\/rep\/board\?/);
      return {ok: true, data: {available: true, rows: []}};
    }}})}};
}

for (const lang of ['vi', 'en']) test(`NX200F panel: ${lang} content labels, labelled total and roadmap hierarchy preserve request order`, () => withTestDOM(async ({host}) => {
  const calls = [], input = {...places, zones: [...places.zones, {id: 'CHO_SAT', name: {vi: 'Chợ Sắt', en: 'Iron market'}}]};
  const before = structuredClone(input), stop = mount(host, {game: gameFor(calls), lang, tables: {places: input}});
  try {
    await stop.ready;
    const panel = host.querySelector('.v2-rep-player'); assert.ok(panel, 'personal reputation panel must exist');
    const rows = panel.querySelectorAll('li'); assert.equal(rows.length, 3);
    assert.equal(rows[0].textContent, places.special.find(row => row.id === 'cho_sat_hall').name[lang] + '399', 'show a content display name instead of a ledger zone id');
    assert.equal(rows[0].querySelector('span').textContent, places.special.find(row => row.id === 'cho_sat_hall').name[lang]);
    if (lang === 'en') assert.notEqual(rows[0].querySelector('span').textContent, input.zones.at(-1).name[lang], 'injected tables no longer change shipped labels');
    assert.equal(rows[0].querySelector('strong').textContent, '399');
    assert.equal(rows[1].querySelector('span').textContent, places.zones.find(row => row.id === 'K3').name[lang]);
    assert.equal(rows[1].querySelector('strong').textContent, '601');
    assert.equal(rows[2].querySelector('span').textContent, 'UNKNOWN_ZONE');
    assert.equal(rows[2].querySelector('strong').textContent, '7');
    assert.doesNotMatch(panel.textContent, /cho_sat|k3|k2|unknown_zone/);
    const total = panel.querySelector('.v2-rep-player-total'); assert.ok(total);
    assert.equal(total.querySelector('small').textContent, lang === 'vi' ? 'Tổng' : 'Total');
    assert.equal(total.querySelector('strong').textContent, '1007');
    const siblings = panel.parentNode.children, roadmap = host.querySelector('.v2-rep-roadmap');
    assert.equal(siblings.indexOf(panel), siblings.indexOf(roadmap) + 1);
    assert.equal(calls[0], '/v1/rep'); assert.match(calls[1], /^\/v1\/rep\/board\?/);
    assert.deepEqual(calls.slice(2), ['/v1/goals', '/v1/rep/player']);
    assert.deepEqual(input, before, 'label lookup must not mutate shared tables');
    assert.deepEqual(playerRepViewModel(data).zones, [
      {id: 'cho_sat', value: 399}, {id: 'k3', value: 601}, {id: 'unknown_zone', value: 7},
    ], 'display names belong to the panel; model keys remain verbatim');
  } finally {stop();}
}));

test('NX200F panel: default content supplies the Chợ Sắt special-place label', () => withTestDOM(async ({host}) => {
  const stop = mount(host, {game: gameFor([]), lang: 'vi'});
  try {
    await stop.ready;
    const panel = host.querySelector('.v2-rep-player'); assert.ok(panel, 'personal reputation panel must exist');
    const row = panel.querySelector('li');
    assert.equal(row.textContent, places.special.find(row => row.id === 'cho_sat_hall').name.vi + '399');
    assert.equal(row.querySelector('span').textContent, places.special.find(row => row.id === 'cho_sat_hall').name.vi);
    assert.doesNotMatch(row.textContent, /cho_sat/);
  } finally {stop();}
}));

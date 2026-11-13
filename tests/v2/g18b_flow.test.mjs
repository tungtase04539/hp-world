import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { firstHourStep, startFirstHour, createOriginClient } from '../../js/v2/origin.js';
const origins = ['sinh_vien', 'dan_chai', 'van_phong', 'tho_cang', 'bep_que', 'tai_xe'];
test('first-hour truth table: off, fresh, existing, chosen, conflict/404 and the one transient ch0 transition', () => {
  for (const online of [false, true]) for (const legacy of [false, true]) for (const returning of [false, true]) {
    for (const originState of [null, { origin: null }, { origin: 'tho_cang' }, { origin: 'tho_cang', justChosen: true }]) {
      assert.equal(firstHourStep({ v2: false, online, originState, legacy, returning }), 'none');
    }
    assert.equal(firstHourStep({ v2: true, online, legacy, returning, originState: { origin: null } }), 'picker');
    assert.equal(firstHourStep({ v2: true, online, legacy, returning, originState: { origin: 'tho_cang' } }), 'none');
    assert.equal(firstHourStep({ v2: true, online, legacy, returning, originState: { origin: null, pickerShown: true } }), 'none');
    assert.equal(firstHourStep({ v2: true, online, legacy, returning, originState: { origin: null, available: false } }), 'none');
    for (const origin of origins) assert.equal(firstHourStep({ v2: true, online, legacy, returning, originState: { origin, justChosen: true } }), !legacy && !returning ? 'ch0' : 'none');
  }
  assert.equal(firstHourStep({ v2: true, online: true, originState: null }), 'none');
  assert.equal(firstHourStep({ v2: true, originState: { origin: 'sinh_vien', justChosen: true }, onboarding: { finished: true } }), 'none');
});
test('first-hour controller opens exactly the chosen origin ch0, only after a fresh choice, and disposes once', async () => {
  for (const id of origins) for (const legacy of [false, true]) {
    let picker, removed = 0; const opened = [];
    const origin = { state: () => ({ origin: null, legacyAccount: legacy }) };
    const flow = await startFirstHour({ returning: legacy }, { v2: true, online: false, origin, showPicker: args => { picker = args; return () => removed++; }, openStory: (...args) => opened.push(args) });
    assert.equal(flow.step, 'picker'); assert.equal(picker.legacy, legacy); assert.deepEqual(opened, []);
    await picker.onChosen({ origin: id }); await picker.onChosen({ origin: id }); flow.destroy();
    assert.equal(removed, 1);
    assert.deepEqual(opened, legacy ? [] : [[`v2story.ch0_${id}.s01`, true]]);
  }
  assert.equal((await startFirstHour({}, { v2: false })).step, 'none');
  let choose, opened;
  const flow = await startFirstHour({}, { v2: true, origin: { state: () => ({ origin: null }) },
    showPicker: picker => { choose = picker.onChosen; }, openStory: id => { opened = id; } });
  await choose({ origin: 'tho_cang' }); flow.destroy();
  assert.equal(opened, 'v2story.ch0_tho_cang.s01');
});
test('online contract uses Bearer helper, exact choose body/fresh u16 reqId; 409 reloads stored choice; 404 logs once', async () => {
  const calls = [], logs = []; let id = 11, conflict = false, off = false;
  const stored = { origin: 'dan_chai', legacyAccount: true, mentor: 'n22_chu_loc', items: [], bonus: { groups: ['service'], remainingS: 36000, active: true } };
  const fakeFetch = async (url, init) => {
    calls.push({ url, init }); assert.equal(init.headers.authorization, 'Bearer fake-test-token');
    if (off) return { ok: false, status: 404, json: async () => { throw new Error('plain-text 404'); } };
    if (url.endsWith('/choose') && conflict) return { ok: false, status: 409, json: async () => ({ error: 'already_chosen' }) };
    return { ok: true, status: 200, json: async () => stored };
  };
  const api = createOriginClient({ fetch: fakeFetch, getAccess: async () => 'fake-test-token', reqId: () => id++, log: line => logs.push(line) });
  await api.refresh();
  assert.equal(calls[0].url, '/v1/origin'); assert.equal(calls[0].init.method, 'GET'); assert.equal(calls[0].init.body, undefined);
  await api.choose('tho_cang'); await api.choose('tai_xe');
  assert.deepEqual(calls.slice(1).map(call => JSON.parse(call.init.body)), [{ origin: 'tho_cang', reqId: 11 }, { origin: 'tai_xe', reqId: 12 }]);
  conflict = true;
  const result = await api.choose('sinh_vien'); assert.equal(result.conflict, true); assert.equal(result.data.origin, 'dan_chai');
  assert.equal(calls.at(-1).init.method, 'GET');
  off = true; await api.refresh(); await api.refresh();
  assert.equal(logs.length, 1); assert.equal(api.state().available, false);
  let shown = false;
  assert.equal((await startFirstHour({}, { v2: true, online: true, origin: api, showPicker: () => { shown = true; } })).step, 'none');
  assert.equal(shown, false);
});
test('legacy entry modules retain no static import of v2 modules or content, and flag fallback lives in one helper', async () => {
  for (const file of ['js/dot3q.js', 'js/quest3_solo.js', 'js/quest3_solo_tutorial.js']) {
    const source = fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
    for (const statement of source.matchAll(/^\s*import\s+(?!\()[^;]+;/gm)) assert.doesNotMatch(statement[0], /(?:\/v2\/(?!flag\.js)|content\/v2\/)/, file);
  }
  const source = fs.readFileSync(new URL('../../js/dot3q.js', import.meta.url), 'utf8');
  const body = source.match(/export function clientV2Enabled\(ctx\) \{([\s\S]*?)\n\}/)[1];
  const {v2Requested}=await import('../../js/v2/flag.js');
  const invoke = new Function('ctx', 'v2Requested', body);
  const decide = ctx => invoke(ctx, v2Requested);
  assert.equal(decide({ v2: { search: '?v2=0' } }), false);
  assert.equal(decide({ v2: { search: '?v2=1' } }), true);
  assert.equal(decide({ v2: { search: '?v2=0', buildFlag: true } }), true);
  assert.equal(decide({ v2: { getV2Enabled: () => false, search: '?v2=1' } }), false);
  assert.equal((source.match(/v2Requested\(ctx\.v2\?\.search/g) ?? []).length, 1);
  assert.match(source, /v2Enabled = clientV2Enabled\(ctx\)/);
});

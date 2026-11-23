import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { mechanicPlugin } from '../../js/shared/v2/jobs/service/mechanic.js';
import { createJobHost } from '../../js/shared/v2/jobs/host.js';
import { fromInterim } from '../../js/shared/v2/npc80/convert.js';
import { npcStateAt } from '../../js/shared/v2/npc_schedule.js';
import { streetEventsAt, streetScheduleForDay } from '../../js/shared/v2/world/street.js';
import { zoneOf } from '../../js/shared/v2/world/objects.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameTime, gameHourFloat } from '../../js/shared/v2/clock.js';

const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(fs.readFileSync(new URL(path, root), 'utf8'));
const sha = text => createHash('sha256').update(text).digest('hex');
const expectedRows = [
  { eventType: 'xe_chet_may', zone: 'K2', leadNpcId: 'npc.n18_chu_tam', action: 'repair_vehicle' },
  { eventType: 'xe_chet_may', zone: 'K5', leadNpcId: 'npc.n45_anh_dat', action: 'repair_vehicle' },
  { eventType: 'dem_nhac', zone: 'K1', leadNpcId: 'npc.n04_chi_mai', action: 'play_music' },
];
let api;
await test('NX147 contract: authored policy, schema and synchronous shared API must exist before import', async () => {
  for (const path of ['content/v2/street_help.json', 'content/v2/street_help.schema.json', 'js/shared/v2/world/street_help.js']) {
    assert.ok(fs.existsSync(new URL(path, root)), `NX147 contract missing: ${path}`);
  }
  api = await import('../../js/shared/v2/world/street_help.js');
  assert.equal(api.STREET_HELP_VERSION, 'street-help/1');
  for (const name of ['streetHelpLead', 'makeStreetHelpTask', 'scoreStreetHelp', 'streetHelpHash']) assert.equal(typeof api[name], 'function', name);
});

if (api) {
  const policy = read('content/v2/street_help.json');
  const tables = Object.fromEntries(['jobs', 'economy', 'ranks', 'events', 'world_v2', 'objects', 'transit_geo'].map(name => [name, read(`content/v2/${name}.json`)]));
  const index = read('content/v2/npc_index.json');
  const rows = expectedRows.map(row => index.rows.find(entry => entry.id === row.leadNpcId));
  const records = rows.map(row => fromInterim(read(row.interimFile), row));
  const anchors = read('content/v2/npc80/anchors.json'), paths = read('content/v2/npc80/paths.json');
  const data = { policy, tables, records, anchors, paths };
  const instant = (day, hour) => Math.ceil(V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24);
  const stateAt = (record, nowMs, raining) => npcStateAt(record, anchors, paths, { ...gameTime(nowMs), hourFloat: gameHourFloat(nowMs) }, { raining });
  const positionAt = (record, nowMs, raining) => { const { x, z } = stateAt(record, nowMs, raining); return { x, z }; };
  const recordFor = zone => records.find(record => record.zone === zone);
  function fixture(zone = 'K2', raining = false) {
    const day = zone === 'K2' ? 2 : 0, hour = zone === 'K2' ? 8 : 20;
    const nowMs = instant(day, hour) + 1000;
    const occurrence = streetEventsAt(tables, zone, nowMs).find(row => row.type === 'xe_chet_may');
    assert.ok(occurrence, 'fixture must be a real scheduled breakdown');
    return { occurrence, seed: 'nx147:training:7', nowMs, position: positionAt(recordFor(zone), nowMs, raining), raining, data };
  }
  // Build actual input actions from the plugin's cues, including paired torque.
  function goodLog(task, torqueError = 0) {
    const events = []; let previous = -1;
    for (const step of task.steps) {
      const cue = Math.max(step.scheduledMs, previous < 0 ? 0 : previous + task.retryDelayMs);
      const atMs = Math.max(step.targetAtMs, cue + task.validation.minReactionMs + 80);
      const payload = { stepId: step.id, partId: step.partId };
      events.push({ atMs, reactionMs: atMs - cue, kind: step.action === 'torque' ? 'press' : step.action, payload });
      previous = atMs;
      if (step.action === 'torque') {
        const releaseAt = atMs + (step.arcCenterDeg + torqueError - task.torque.startDeg) * task.torque.rotationMs / task.torque.rotationDeg;
        events.push({ atMs: releaseAt, reactionMs: releaseAt - cue, kind: 'release', payload });
        previous = releaseAt;
      }
    }
    return events;
  }
  function submission(start = fixture(), elapsedMs, events) {
    const made = api.makeStreetHelpTask(start);
    assert.equal(made.ok, true, JSON.stringify(made));
    events ??= goodLog(made.task);
    elapsedMs ??= Math.ceil(events.at(-1).atMs);
    const nowMs = start.nowMs + elapsedMs;
    return { task: made.task, events, elapsedMs, occurrence: start.occurrence, nowMs,
      position: positionAt(recordFor(start.occurrence.zone), nowMs, start.raining), raining: start.raining, data: start.data, leadNpcId: made.leadNpcId };
  }
  const refused = (result, code) => {
    assert.equal(result.ok, false, JSON.stringify(result));
    assert.deepEqual(Object.keys(result).sort(), ['code', 'ok']);
    assert.equal(typeof result.code, 'string');
    if (code) assert.equal(result.code, code);
  };
  function atScheduled(zone, predicate) {
    for (let day = 0; day < 100; day++) for (const occurrence of streetScheduleForDay(tables, zone, day)) {
      if (occurrence.type !== 'xe_chet_may') continue;
      for (let hour = occurrence.startHour + 0.05; hour < occurrence.endHour; hour += 0.1) {
        const nowMs = instant(day, hour), record = recordFor(zone), state = stateAt(record, nowMs, false);
        if (predicate({ occurrence, nowMs, state, record })) return { ...fixture(zone), occurrence, nowMs, position: { x: state.x, z: state.z } };
      }
    }
    assert.fail('no canonical scheduled fixture found');
  }

  test('NX147 policy: exact sorted rows, schema constraints, exhaustive pure lookup and canonical NPC joins', () => {
    assert.deepEqual(policy, { schema: 'street-help-policy/1', rows: expectedRows });
    const schema = read('content/v2/street_help.schema.json');
    assert.equal(schema.additionalProperties, false);
    assert.deepEqual(schema.required.slice().sort(), ['rows', 'schema']);
    assert.deepEqual(Object.keys(schema.properties).sort(), ['rows', 'schema']);
    assert.equal(schema.properties.schema.const, policy.schema);
    assert.equal(schema.properties.rows.minItems, 3);
    assert.equal(schema.properties.rows.maxItems, 3);
    assert.equal(schema.properties.rows.uniqueItems, true);
    assert.equal(schema.properties.rows.items, false);
    assert.deepEqual(schema.properties.rows.prefixItems.map(row => row.const), expectedRows);
    for (const type of [...tables.events.rows.map(row => row.id), 'unknown', '', null, undefined, {}, ['xe_chet_may']]) {
      for (const zone of ['K0', ...Array.from({ length: 8 }, (_, i) => `K${i + 1}`), 'K9', '', null, undefined, {}, ['K2']]) {
        assert.equal(api.streetHelpLead(type, zone), policy.rows.find(row => row.eventType === type && row.zone === zone)?.leadNpcId ?? null);
      }
    }
    for (const [i, row] of policy.rows.entries()) {
      assert.equal(rows[i].interimFile, `content/v2/npc/${row.leadNpcId.slice(4)}.json`);
      const canonicalHashes = ['d4d5913c691d6fcda0fc5175d694741eac3829de6b5c0c9e892cf8bf88895a8f', 'e7124204b12997ef45a4d0cf8ef04aa46d7c0139e1b4730ba9a33a8919427046', '4e9206442a355cf91c894670b4f4ca9c064a082674aaccecf7528d0ac1d4892c'];
      assert.equal(sha(fs.readFileSync(new URL(rows[i].interimFile, root))), canonicalHashes[i]);
      assert.equal(rows[i].id, row.leadNpcId);
      assert.equal(records[i].id, row.leadNpcId);
      assert.equal(records[i].zone, row.zone);
      assert.ok(!records[i].error);
      for (const [blockIndex, block] of records[i].schedule.entries()) {
        assert.equal(block.place.zone, row.zone);
        for (const weather of ['dry', 'wet']) {
          const point = anchors.points[anchors.npcs[row.leadNpcId].blocks[blockIndex][weather]];
          const route = paths.routes[paths.npcBlocks[row.leadNpcId][weather][blockIndex]];
          assert.equal(point.npcId, row.leadNpcId);
          assert.equal(point.zone, row.zone);
          assert.ok(route && route.points.length);
          assert.deepEqual(route.points.at(-1), [point.x, point.z]);
        }
      }
    }
  });

  for (const zone of ['K2', 'K5']) for (const raining of [false, true]) {
    test(`NX147 real scheduled mechanic proof: ${zone}, ${raining ? 'wet' : 'dry'}`, () => {
      const start = fixture(zone, raining), before = JSON.stringify(start);
      const sourcePosition = zone === 'K5' ? { x: 588.7255, z: 127.3203 } : raining ? { x: 11.9698, z: -780.8023 } : { x: 13.9562, z: -780.719 };
      assert.deepEqual(start.position, sourcePosition, 'actual scheduled position matches canonical-leads.json');
      const made = api.makeStreetHelpTask(start);
      assert.deepEqual(made, { ok: true, leadNpcId: expectedRows.find(row => row.zone === zone).leadNpcId,
        task: mechanicPlugin.makeTask(start.seed, 'hoc_viec', { role: 'tho_sua' }) });
      assert.equal(zoneOf(tables, start.position.x, start.position.z), zone);
      const finish = submission(start), detail = mechanicPlugin.score(finish.events, finish.task);
      assert.equal(detail.valid, true);
      assert.equal(detail.state.completed, true);
      assert.equal(createJobHost({ tables, plugins: [mechanicPlugin] }).evaluate({ jobId: 'sua_xe', ...finish, elapsedS: finish.elapsedMs / 1000 }).valid, true);
      assert.deepEqual(api.scoreStreetHelp(finish), { ok: true, leadNpcId: made.leadNpcId });
      assert.equal(JSON.stringify(start), before, 'shared functions do not mutate authority data');
      assert.equal(Object.isFrozen(start.data), false, 'borrowed authority data is not frozen');
      assert.equal(api.streetHelpHash(made.task), sha(canonical(made.task)));
    });
  }

  test('NX147 active identity uses exactly six fields and ignores display overlays', () => {
    const start = fixture(), overlay = { ...start.occurrence, variant: 'translated', copy: { lead: 'npc.unknown' }, durationGameHours: 999 };
    const worldCopy = read('content/v2/world_copy.json');
    const overlaid = { ...data, tables: { ...tables, events: { ...tables.events, variants: worldCopy.variants } } };
    assert.deepEqual(api.makeStreetHelpTask({ ...start, occurrence: overlay, data: overlaid }), api.makeStreetHelpTask(start));
    const finish = submission(start);
    assert.deepEqual(api.scoreStreetHelp({ ...finish, occurrence: overlay, data: overlaid }), api.scoreStreetHelp(finish));
    const alteredVariants = { ...overlaid, tables: { ...overlaid.tables, events: { ...overlaid.tables.events, variants: [{ lead: 'npc.unknown' }] } } };
    assert.equal(api.makeStreetHelpTask({ ...start, data: alteredVariants }).ok, true);
    for (const key of ['id', 'type', 'zone', 'gameDay', 'startHour', 'endHour']) {
      const occurrence = { ...start.occurrence, [key]: typeof start.occurrence[key] === 'number' ? start.occurrence[key] + 1 : 'unknown' };
      refused(api.makeStreetHelpTask({ ...start, occurrence }));
      refused(api.scoreStreetHelp({ ...finish, occurrence }));
    }
  });

  test('NX147 policy validation rejects malformed, duplicate, shifted and reward-bearing mappings in make and score', () => {
    const start = fixture(), finish = submission(start);
    const cycle = {}; cycle.self = cycle;
    const bad = [undefined, cycle, null, {}, [], { ...policy, schema: 'other' }, { ...policy, owner: 9 }, { ...policy, rows: [] },
      { ...policy, rows: policy.rows.slice().reverse() }, { ...policy, rows: [policy.rows[0], policy.rows[0]] }];
    for (const key of ['eventType', 'zone', 'leadNpcId', 'action']) {
      const copy = structuredClone(policy); delete copy.rows[0][key]; bad.push(copy);
      const changed = structuredClone(policy); changed.rows[0][key] = 'unknown'; bad.push(changed);
    }
    for (const field of ['money', 'xp', 'reputation', 'points', 'status', 'accountId']) {
      const changed = structuredClone(policy); changed.rows[0][field] = 9; bad.push(changed);
    }
    for (const value of bad) {
      const supplied = { ...data, policy: value };
      refused(api.makeStreetHelpTask({ ...start, data: supplied }), 'invalid_policy');
      refused(api.scoreStreetHelp({ ...finish, data: supplied }), 'invalid_policy');
    }
  });

  test('NX147 authority rejects unknown/mismatched lead, missing data, wrong zone and invalid time/weather', () => {
    const start = fixture(), finish = submission(start);
    for (const leadNpcId of ['npc.unknown', 'npc.n45_anh_dat', null, undefined]) refused(api.scoreStreetHelp({ ...finish, leadNpcId }));
    const other = fixture('K5');
    refused(api.makeStreetHelpTask({ ...start, position: other.position }));
    refused(api.scoreStreetHelp({ ...finish, position: other.position }));
    for (const nowMs of [NaN, Infinity, -1, 1.5, 8e15]) {
      refused(api.makeStreetHelpTask({ ...start, nowMs }));
      refused(api.scoreStreetHelp({ ...finish, nowMs }));
    }
    for (const raining of [null, 1, 'wet']) {
      refused(api.makeStreetHelpTask({ ...start, raining }));
      refused(api.scoreStreetHelp({ ...finish, raining }));
    }
    for (const type of [...tables.events.rows.filter(row => row.id !== 'xe_chet_may').map(row => row.id), 'unknown']) {
      const occurrence = { ...start.occurrence, type };
      refused(api.makeStreetHelpTask({ ...start, occurrence }), 'unsupported_event');
      refused(api.scoreStreetHelp({ ...finish, occurrence }), 'unsupported_event');
    }
    refused(api.makeStreetHelpTask({ ...start, occurrence: { ...start.occurrence, zone: 'K1' } }), 'unsupported_event');
    for (const position of [null, {}, { x: NaN, z: 0 }, { x: 1e8, z: 0 }]) {
      refused(api.makeStreetHelpTask({ ...start, position }));
      refused(api.scoreStreetHelp({ ...finish, position }));
    }
    for (const key of ['tables', 'records', 'anchors', 'paths']) {
      refused(api.makeStreetHelpTask({ ...start, data: { ...data, [key]: null } }));
      refused(api.scoreStreetHelp({ ...finish, data: { ...data, [key]: null } }));
    }
    for (const key of ['jobs', 'economy', 'ranks', 'events', 'world_v2', 'objects', 'transit_geo']) {
      refused(api.makeStreetHelpTask({ ...start, data: { ...data, tables: { ...tables, [key]: null } } }));
    }
    for (const replacement of [[], [records[1]], [records[0], records[0]], [{ ...records[0], zone: 'K5' }]]) {
      refused(api.makeStreetHelpTask({ ...start, data: { ...data, records: replacement } }));
    }
    for (const key of ['npcId', 'zone']) {
      const changed = structuredClone(anchors);
      changed.points['npc.n18_chu_tam.a0'][key] = 'unknown';
      refused(api.makeStreetHelpTask({ ...start, data: { ...data, anchors: changed } }));
      refused(api.scoreStreetHelp({ ...finish, data: { ...data, anchors: changed } }));
    }
    const changedPaths = structuredClone(paths);
    changedPaths.routes['npc.n18_chu_tam.a0>npc.n18_chu_tam.a0'].to = 'unknown';
    refused(api.makeStreetHelpTask({ ...start, data: { ...data, paths: changedPaths } }));
    refused(api.scoreStreetHelp({ ...finish, data: { ...data, paths: changedPaths } }));
  });

  test('NX147 NPC context uses actual wet schedules and inclusive 4m, with a 2s schedule grace', () => {
    const dry = fixture(), wet = fixture('K2', true);
    assert.notDeepEqual(dry.position, wet.position);
    assert.equal(stateAt(records[0], dry.nowMs, false).anchorId, 'npc.n18_chu_tam.a0');
    assert.equal(stateAt(records[0], wet.nowMs, true).anchorId, 'npc.n18_chu_tam.a0.rain');
    assert.equal(api.makeStreetHelpTask({ ...dry, position: { x: dry.position.x, z: dry.position.z + 4 } }).ok, true);
    refused(api.makeStreetHelpTask({ ...dry, position: { x: dry.position.x, z: dry.position.z + 4.001 } }));
    refused(api.makeStreetHelpTask({ ...wet, position: { x: dry.position.x + 4, z: dry.position.z } }));
    const sleeping = atScheduled('K5', ({ state }) => state.activity === 'sleep');
    refused(api.makeStreetHelpTask(sleeping), 'npc_asleep');
    const finish = submission();
    refused(api.scoreStreetHelp({ ...finish, occurrence: sleeping.occurrence, nowMs: sleeping.nowMs, position: sleeping.position, leadNpcId: records[1].id }), 'npc_asleep');
    // Find a real commute with enough motion in 2 seconds to exercise old position.
    const moving = atScheduled('K2', ({ state, nowMs }) => state.moving && Math.hypot(state.x - stateAt(records[0], nowMs - 2000, false).x, state.z - stateAt(records[0], nowMs - 2000, false).z) > 0.1);
    const old = positionAt(records[0], moving.nowMs - 2000, false), current = positionAt(records[0], moving.nowMs, false);
    const dx = old.x - current.x, dz = old.z - current.z, length = Math.hypot(dx, dz);
    const position = { x: old.x + dx / length * 3.99, z: old.z + dz / length * 3.99 };
    assert.ok(Math.hypot(position.x - current.x, position.z - current.z) > 4);
    assert.equal(api.makeStreetHelpTask({ ...moving, position }).ok, true);
    const late = moving.nowMs + 4000;
    refused(api.makeStreetHelpTask({ ...moving, nowMs: late, position }));
    // A sleep transition still permits the same existing two-second grace.
    let transition;
    for (let day = 0; day < 100 && !transition; day++) {
      const nowMs = instant(day, 7) + 1000;
      const occurrence = streetEventsAt(tables, 'K5', nowMs).find(row => row.type === 'xe_chet_may');
      if (occurrence) transition = { ...fixture('K5'), occurrence, nowMs, position: positionAt(records[1], nowMs - 2000, false) };
    }
    assert.ok(transition);
    assert.equal(stateAt(records[1], transition.nowMs, false).activity, 'sleep');
    assert.equal(api.makeStreetHelpTask(transition).ok, true);
    refused(api.makeStreetHelpTask({ ...transition, nowMs: transition.nowMs + 2000 }), 'npc_asleep');
  });

  test('NX147 occurrence expiry and remaining time derive from the current clock, including midnight', () => {
    const start = fixture(), made = api.makeStreetHelpTask(start), min = mechanicPlugin.minDurationS(made.task) * 1000;
    const end = instant(start.occurrence.gameDay, start.occurrence.endHour);
    refused(api.makeStreetHelpTask({ ...start, nowMs: end }));
    refused(api.scoreStreetHelp({ ...submission(start), nowMs: end }));
    // Event boundaries can fall between integer milliseconds. The last legal
    // integer start uses floor, while the first expired instant uses ceil.
    const lastStart = Math.floor(V2_CLOCK_EPOCH_MS + (2 * 24 + 10) * GAME_DAY_S * 1000 / 24 - min);
    assert.equal(api.makeStreetHelpTask({ ...start, nowMs: lastStart }).ok, true);
    refused(api.makeStreetHelpTask({ ...start, nowMs: lastStart + 1 }), 'insufficient_time');
    refused(api.makeStreetHelpTask({ ...start, nowMs: instant(2, 8) - 1 }));
    const midnight = atScheduled('K5', ({ occurrence, state }) => occurrence.endHour === 24 && state.talkable);
    const boundary = instant(midnight.occurrence.gameDay + 1, 0);
    assert.equal(api.makeStreetHelpTask({ ...midnight, nowMs: boundary - min }).ok, true);
    assert.equal(api.makeStreetHelpTask({ ...midnight, nowMs: boundary - min - 1 }).ok, true);
    refused(api.makeStreetHelpTask({ ...midnight, nowMs: boundary - min + 1 }), 'insufficient_time');
  });

  test('NX147 retained task identity cannot change rank, seed, limits, scoring rules or add summary fields', () => {
    const finish = submission();
    const altered = [mechanicPlugin.makeTask('other-seed', 'hoc_viec', { role: 'tho_sua' }), mechanicPlugin.makeTask(1, 'tho')];
    for (const key of ['rank', 'role', 'jobId', 'seed', 'durationMs', 'maxDurationMs', 'logLimits', 'validation', 'weights', 'steps', 'stimuli']) {
      const task = structuredClone(finish.task); task[key] = key === 'seed' ? 'tampered' : null; altered.push(task);
    }
    for (const field of ['money', 'quality', 'status', 'accountId']) altered.push({ ...finish.task, [field]: 9 });
    for (const task of altered) refused(api.scoreStreetHelp({ ...finish, task }));
    assert.notEqual(api.streetHelpHash(finish.task), api.streetHelpHash(altered[0]));
    const changedStart = fixture(); changedStart.seed = 'other-seed';
    assert.equal(api.scoreStreetHelp(submission(changedStart)).ok, true);
  });

  test('NX147 real scoring rejects incomplete, duplicate, reordered, forged and oversized logs', () => {
    const finish = submission();
    const mutations = [events => events.pop(), events => events.splice(2, 1), events => events.splice(1, 0, structuredClone(events[0])),
      events => events.reverse(), events => { [events[1], events[2]] = [events[2], events[1]]; },
      events => { events[0].reactionMs = 0; }, events => { events[0].reactionMs += 100; },
      events => { events[0].atMs = Infinity; }, events => { events[0].payload.partId = 'unknown'; },
      events => { events[0].payload.stepId = 'unknown'; }, events => { events[0].payload.holdMs = 999; },
      events => { events.find(event => event.kind === 'release').atMs = events.find(event => event.kind === 'press').atMs - 1; },
      events => { events[0].kind = 'repair_vehicle'; }, events => { events[0].payload.padding = 'x'.repeat(300); },
      events => { events.push(...Array.from({ length: finish.task.logLimits.maxEvents }, () => structuredClone(events[0]))); }];
    for (const field of ['money', 'xp', 'reputation', 'points', 'status', 'accountId', 'quality', 'completed']) {
      mutations.push(events => { events[0][field] = 9; });
      mutations.push(events => { events[0].payload[field] = 9; });
    }
    for (const mutate of mutations) { const events = structuredClone(finish.events); mutate(events); refused(api.scoreStreetHelp({ ...finish, events })); }
    const soft = submission(); soft.events = goodLog(soft.task, 25);
    assert.equal(mechanicPlugin.score(soft.events, soft.task).beats.find(beat => beat.id === 'torque').grade, 'miss');
    assert.equal(api.scoreStreetHelp(soft).ok, true, 'valid completed log has no invented quality threshold');
  });

  test('NX147 trusted elapsed bounds, future events and AFK remain enforced by the real host', () => {
    const finish = submission(), min = mechanicPlugin.minDurationS(finish.task) * 1000;
    assert.equal(finish.elapsedMs, min);
    assert.equal(api.scoreStreetHelp(finish).ok, true);
    for (const elapsedMs of [NaN, Infinity, -1, 0, min - 1, finish.task.maxDurationMs + 1]) refused(api.scoreStreetHelp({ ...finish, elapsedMs }));
    const atMax = submission(fixture(), finish.task.maxDurationMs);
    assert.equal(api.scoreStreetHelp(atMax).ok, true);
    const future = structuredClone(finish.events);
    future.at(-1).atMs += 1; future.at(-1).reactionMs += 1;
    assert.equal(mechanicPlugin.score(future, finish.task).valid, true);
    refused(api.scoreStreetHelp({ ...finish, events: future }));
    // Keep the task and events canonical; this trusted table fixture exercises host AFK.
    const afkData = { ...data, tables: { ...tables, economy: { ...tables.economy, afkMs: 1000 } } };
    refused(api.scoreStreetHelp({ ...finish, data: afkData }));
  });

  test('NX147 authority envelope has no reward/status/account or client summary channel', () => {
    const start = fixture(), finish = submission(start);
    for (const field of ['money', 'xp', 'reputation', 'points', 'status', 'accountId', 'completed', 'quality', 'summary', 'leadNpcId']) {
      refused(api.makeStreetHelpTask({ ...start, [field]: 9 }));
      if (field !== 'leadNpcId') refused(api.scoreStreetHelp({ ...finish, [field]: 9 }));
    }
    for (const input of [null, [], {}, undefined]) {
      refused(api.makeStreetHelpTask(input)); refused(api.scoreStreetHelp(input));
    }
    refused(api.makeStreetHelpTask({ ...start, data: { ...data, accountId: 'other' } }));
    assert.equal(api.makeStreetHelpTask({ ...start, seed: Infinity }).ok, false);
  });

  function canonical(value) {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  }
  test('NX147 synchronous canonical SHA-256: known vectors, UTF-8, block lengths and differential oracle', () => {
    assert.equal(api.streetHelpHash(null), '74234e98afe7498fb5daf1f36ac2d78acc339464f950703b8c019892f982b90b');
    assert.equal(api.streetHelpHash({}), '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a');
    const values = [null, true, false, 0, -0, 1e-15, 1e30, 'Hải Phòng', '\ud800', '𐐀', [], {}, { z: 1, a: { y: 2, b: 3 } }, [3, 2, 1]];
    for (let length = 0; length < 200; length++) values.push('a'.repeat(length));
    values.push('x'.repeat(1000000));
    let seed = 147;
    for (let i = 0; i < 100; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; values.push({ z: seed, a: [i, { v: seed / 2 ** 32, key: 'á' + i }] }); }
    for (const value of values) {
      const result = api.streetHelpHash(value);
      assert.match(result, /^[a-f0-9]{64}$/);
      assert.equal(result, sha(canonical(value)));
      assert.equal(typeof result, 'string');
    }
    assert.equal(api.streetHelpHash({ b: 2, a: 1 }), api.streetHelpHash({ a: 1, b: 2 }));
    assert.equal(api.streetHelpHash(JSON.parse('{"2":2,"10":10,"1":1}')), sha('{"1":1,"10":10,"2":2}'));
    assert.notEqual(api.streetHelpHash([1, 2]), api.streetHelpHash([2, 1]));
    assert.equal(api.streetHelpHash(Object.assign(Object.create(null), { a: 1 })), api.streetHelpHash({ a: 1 }));
  });

  test('NX147 canonical hashing rejects every non-JSON shape instead of silently projecting it', () => {
    const cycle = {}; cycle.self = cycle;
    const arrayCycle = []; arrayCycle.push(arrayCycle);
    const symbolKey = { a: 1, [Symbol('x')]: 2 };
    const accessor = Object.defineProperty({}, 'x', { enumerable: true, get() { throw Error('must not execute getter'); } });
    const extraArray = [1]; extraArray.x = 2;
    const hidden = Object.defineProperty({}, 'x', { value: 1 });
    for (const value of [undefined, NaN, Infinity, -Infinity, 1n, Symbol('x'), () => {}, new Date(0), new Map(), new Set(), new Uint8Array([1]),
      { x: undefined }, [undefined], new Array(2), cycle, arrayCycle, symbolKey, accessor, extraArray, hidden, { toJSON() { return {}; } }]) {
      assert.throws(() => api.streetHelpHash(value), TypeError);
    }
    const shared = { x: 1 };
    assert.equal(api.streetHelpHash([shared, shared]), sha('[{"x":1},{"x":1}]'));
  });

  test('NX147 task/proof hashes bind producer-owned identity and raw actions deterministically', () => {
    const start = fixture(), finish = submission(start);
    const proof = { helpId: 'help.nx147.1', accountId: 'account.nx147', occurrenceId: start.occurrence.id,
      leadNpcId: finish.leadNpcId, startedAt: start.nowMs, events: finish.events };
    const hash = api.streetHelpHash(proof);
    assert.equal(hash, sha(canonical(proof)));
    assert.equal(hash, api.streetHelpHash(structuredClone(proof)));
    for (const field of ['helpId', 'accountId', 'occurrenceId', 'leadNpcId', 'startedAt']) {
      assert.notEqual(hash, api.streetHelpHash({ ...proof, [field]: typeof proof[field] === 'number' ? proof[field] + 1 : proof[field] + '.changed' }));
    }
    const events = structuredClone(proof.events); events[0].reactionMs++;
    assert.notEqual(hash, api.streetHelpHash({ ...proof, events }));
    assert.notEqual(hash, api.streetHelpHash({ ...proof, events: proof.events.slice().reverse() }));
    const changedStart = { ...start, seed: 'nx147:changed-seed' }, changed = submission(changedStart);
    assert.notEqual(api.streetHelpHash(finish.task), api.streetHelpHash(changed.task));
    assert.notEqual(hash, api.streetHelpHash({ ...proof, events: changed.events }));
  });
}

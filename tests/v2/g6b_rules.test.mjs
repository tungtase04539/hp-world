await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const { loadTables, replayLog, seededRandom } = await import('./harness.mjs');
const { jobOfferable } = await import('../../js/shared/v2/jobs/rank.js');
const { definePlugin } = await import('../../js/shared/v2/jobs_api.js');
const { servicePlugins } = await import('../../js/shared/v2/jobs/service/index.js');
const { serviceRandom } = await import('../../js/shared/v2/jobs/service/common.js');
const p = await import('../../js/shared/v2/jobs/service/sea_fisher.js').catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === new URL('../../js/shared/v2/jobs/service/sea_fisher.js', import.meta.url).href) return {};
  throw error;
});
const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const sea = existsSync(new URL('content/v2/jobs_sea.json', root)) ? read('content/v2/jobs_sea.json') : null;
const tables = loadTables();
const ctx = { seaTable: sea, flags: { seaOpen: true }, gameHour: 10, weather: { state: 'clear', wind: .2 } };
const make = (seed = 's1', rank = 'tho', extra = {}) => p.seaFisherPlugin.makeTask(seed, rank, { ...ctx, ...extra });
const fixture = name => read(`tests/v2/fixtures/g6b/${name}.json`);
function perfectLog(task, offset = 0) {
  return task.rounds.flatMap(round => [
    { atMs: round.cast.targetAtMs, reactionMs: round.cast.targetAtMs - round.cast.scheduledMs, kind: 'cast', payload: { roundId: round.id, gear: round.gear } },
    ...round.hauls.map(beat => ({ atMs: beat.targetAtMs + offset, reactionMs: beat.targetAtMs + offset - beat.scheduledMs, kind: 'haul', payload: { roundId: round.id, beatId: beat.id, lane: beat.lane } })),
  ]).concat({ atMs: task.completion.targetAtMs, reactionMs: task.completion.targetAtMs - task.completion.scheduledMs, kind: 'complete', payload: {} });
}
const score = (task, events = perfectLog(task)) => p.seaFisherPlugin.score(events, task);

test('G6ba sea task is deterministic for a seed', () => {
  const a = p.seaFisherPlugin?.makeTask?.('s1', 'tho', ctx) ?? null;
  assert.deepEqual(p.seaFisherPlugin?.makeTask?.('s1', 'tho', ctx) ?? 0, a ?? 1, 'G6ba makeTask determinism');
  assert.equal(p.isSeaTask(a), true, a?.code);
  assert.equal(p.isSeaTask(JSON.parse(JSON.stringify(a))), true);
  assert.notDeepEqual(make('another-seed'), a);
  assert.equal(Object.isFrozen(a.rounds[0].hauls[0]), true);
});

test('G6ba uses the G0 plugin contract, respects seaGated and remains unregistered', () => {
  assert.equal(definePlugin(p.seaFisherPlugin).id, 'ngu_dan_bien');
  assert.equal(make().jobId, 'ngu_dan_bien');
  assert.equal(p.seaFisherPlugin.group, 'service');
  assert.deepEqual(p.seaFisherPlugin.roles, ['ngu_dan']);
  assert.deepEqual(p.seaFisherPlugin.groupRoles, []);
  for (const flags of [undefined, {}, { seaOpen: false }, { seaOpen: 1 }]) {
    assert.equal(jobOfferable(tables, { jobId: 'ngu_dan_bien', flags }), false);
    assert.equal(make('s1', 'tho', { flags }).code, 'sea_closed');
  }
  assert.equal(jobOfferable(tables, { jobId: 'ngu_dan_bien', flags: { seaOpen: true } }), true);
  assert.equal(servicePlugins.some(plugin => plugin.id === 'ngu_dan_bien'), false);
});

test('G6ba has exactly the six reserved sea icons and NFC paired species names', () => {
  const river = read('content/v2/fish_river.json');
  assert.equal(sea.version, 1); assert.equal(sea.owner, 'G6b');
  assert.ok(sea.schema && sea.rowOwners);
  for (const key of Object.keys(sea).filter(key => !['version', 'owner', 'schema', 'rowOwners'].includes(key))) {
    assert.ok(sea.schema[key], key);
    assert.equal(sea.schema[key] === 'array' ? Array.isArray(sea[key]) : typeof sea[key] === sea.schema[key], true, key);
  }
  assert.equal(sea.seaSpecies.length, 6);
  assert.equal(new Set(sea.seaSpecies.map(row => row.id)).size, 6);
  assert.deepEqual(sea.seaSpecies.map(row => row.icon).sort(), [...river.reservedSeaIcons].sort());
  assert.ok(sea.seaSpecies.filter(row => row.rare).length <= 2);
  for (const row of sea.seaSpecies) {
    assert.match(row.id, /^fish_[a-z][a-z0-9_]*$/);
    assert.equal(row.icon, row.id.replaceAll('_', '-'));
    assert.deepEqual(Object.keys(row.name).sort(), ['en', 'vi']);
    for (const name of Object.values(row.name)) { assert.ok(name.trim()); assert.equal(name.normalize('NFC'), name); }
    assert.equal(row.soId, null); assert.equal(row.price, null);
    assert.equal(row.water, 'sea'); assert.equal(row.catchRules.water, 'sea');
    assert.ok(row.areas.length && row.gear.length);
    assert.ok(row.weightRangeKg[0] > 0 && row.weightRangeKg[1] >= row.weightRangeKg[0]);
  }
});

test('G6ba copies the D9 area and gear dimensions and boat kinds only', () => {
  const visual = read('docs/v2/design/D9/data/g6b_visual.json'), boats = read('docs/v2/design/D9/data/boats.json');
  for (const id of ['nearshore', 'offshore']) {
    assert.deepEqual(sea.areas[id].distM, visual.areas[id].distM);
    assert.deepEqual(sea.areas[id].depthM, visual.areas[id].depthM);
  }
  assert.deepEqual(sea.gear.throw_net.openRadiusM, boats.gear.throw_net.openRadiusM);
  assert.equal(sea.gear.throw_net.sinkTimeS, 1.2);
  assert.deepEqual(sea.gear.gill_net.lengthM, [50, 200]);
  const expected = { hoc_viec: ['ds_boat_trawler_s'], tho: ['ds_boat_skiff'], tho_ca: ['ds_boat_skiff'], chu: ['ds_boat_trawler_s', 'ds_boat_trawler_s_passenger'] };
  for (const [rank, kinds] of Object.entries(expected)) {
    assert.deepEqual(sea.rankMap[rank].boatKinds, kinds);
    const task = make('boat', rank);
    assert.ok(kinds.includes(task.boat.kind), task.code);
    assert.equal(task.boat.access, { hoc_viec: 'npc_crew', tho: 'rented', tho_ca: 'rented', chu: 'owned' }[rank]);
    assert.equal(task.boat.nightNetKit, ['tho_ca', 'chu'].includes(rank));
  }
  assert.equal(make('boat', 'chu', { boatKind: 'ds_boat_trawler_s_passenger' }).boat.kind, 'ds_boat_trawler_s_passenger');
  assert.equal(make('boat', 'tho', { boatKind: 'ds_boat_trawler_s' }).code, 'invalid_boat');
});

test('G6ba weather closes offshore and never silently changes an explicit closed area', () => {
  for (const state of ['thunderstorm', 'cold']) {
    const weather = { state, wind: .8 };
    assert.equal(make(7, 'chu', { area: 'offshore', weather }).code, 'area_closed');
    for (let seed = 0; seed < 20; seed++) assert.equal(make(seed, 'chu', { weather }).area, 'nearshore');
    assert.equal(p.isSeaTask(make(7, 'chu', { area: 'nearshore', weather })), true);
  }
  assert.equal(make(1, 'tho', { area: 'offshore' }).code, 'area_locked');
  assert.equal(make(1, 'chu', { area: 'offshore' }).area, 'offshore');
  const closed = fixture('closed-area');
  assert.deepEqual(closed.events, []);
  assert.equal(make(closed.seed, closed.rank, closed.context).code, closed.expected.code);
  const forged = structuredClone(make(1, 'chu', { area: 'offshore' }));
  forged.offer.weather.state = 'cold';
  assert.equal(p.isSeaTask(forged), false);
  assert.equal(score(forged, []).valid, false);
  assert.equal(p.seaCatches(forged, { valid: true, quality: 1.25 }).ok, false);
});

test('G6ba night trips and gill nets start at tho_ca with half-open night hours', () => {
  for (const gameHour of [0, 5.999, 18, 23.999]) {
    for (const rank of ['hoc_viec', 'tho']) assert.equal(make(2, rank, { gameHour }).code, 'night_locked');
    for (const rank of ['tho_ca', 'chu']) {
      const task = make(2, rank, { gameHour });
      assert.equal(p.isSeaTask(task), true, task.code);
      assert.equal(task.offer.night, true);
      assert.ok(task.rounds.some(round => round.gear === 'gill_net'));
    }
  }
  for (const gameHour of [6, 17.999]) assert.equal(p.isSeaTask(make(2, 'tho', { gameHour })), true);
  const denied = fixture('night-net-by-tho');
  assert.deepEqual(denied.events, []);
  assert.equal(make(denied.seed, denied.rank, denied.context).code, denied.expected.code);
  assert.equal(make(2, 'tho', { gear: 'gill_net' }).code, 'gear_locked');
  assert.equal(make(2, 'tho_ca', { gear: 'gill_net', gameHour: 10 }).code, 'gear_closed');
});

test('G6ba committed perfect, late and missing-completion logs replay through the real scorer', () => {
  for (const name of ['perfect', 'late', 'missing-completion']) {
    const log = fixture(name), task = make(log.seed, log.rank, log.context), result = score(task, log.events);
    assert.equal(result.valid, log.expected.valid, JSON.stringify(result));
    assert.deepEqual(result.flags, log.expected.flags);
    assert.ok(result.quality >= log.expected.qualityMin && result.quality <= log.expected.qualityMax);
    assert.equal(result.beats.length, task.rounds.reduce((sum, round) => sum + round.hauls.length + 1, 0));
    assert.equal(result.state.completed, name !== 'missing-completion');
    const replay = replayLog(tables, p.seaFisherPlugin, task, log.events);
    assert.equal(replay.valid, result.valid, JSON.stringify(replay));
    assert.equal(replay.quality, result.quality);
  }
});

test('G6ba missing haul beats keep their weight and lower quality', () => {
  const task = make(), all = perfectLog(task);
  const events = all.filter(event => event.kind !== 'haul');
  const result = score(task, events);
  assert.equal(result.valid, true);
  assert.equal(result.beats.filter(beat => beat.grade === 'miss').length, 16);
  assert.ok(result.quality < score(task, all).quality);
  assert.equal(score(task, all.filter(event => event.kind !== 'cast')).valid, false);
});

test('G6ba rejects forged reactions, duplicate or reordered actions, payload claims and early completion', () => {
  const task = make(), events = perfectLog(task);
  const changes = [
    log => log[1].reactionMs += task.stimulusToleranceMs + 1,
    log => log[1].payload.quality = 1.25,
    log => log[1].atMs = log[0].atMs,
    log => log[1].payload.lane = 7,
    log => log[1].payload.beatId = 'unknown',
    log => log[0].payload.gear = 'fake',
    log => log[1].reactionMs = 0,
    log => log[1].atMs = Infinity,
    log => log.push({ ...log.at(-1), atMs: log.at(-1).atMs + 1 }),
    log => log.at(-1).atMs = task.minimumDurationMs - 1,
  ];
  for (const change of changes) { const log = structuredClone(events); change(log); assert.equal(score(task, log).valid, false); }
  const duplicate = structuredClone(events); duplicate[2].payload = { ...duplicate[1].payload };
  assert.equal(score(task, duplicate).valid, false);
});

test('G6ba talent t1 previews six cues, t2 widens windows exactly 1.25 and t3 shortens gear handling', () => {
  const base = make(), boosted = make('s1', 'tho', { talentNodes: ['river.t1', 'river.t2', 'river.t3'] });
  assert.equal(base.previewCount, 2); assert.equal(boosted.previewCount, 6);
  assert.equal(boosted.preview.length, 6);
  assert.equal(boosted.tolerances.haul.perfect.predicates[0].value, base.tolerances.haul.perfect.predicates[0].value * 1.25);
  assert.equal(boosted.tolerances.haul.good.predicates[0].value, base.tolerances.haul.good.predicates[0].value * 1.25);
  assert.equal(boosted.actionTimeMs, base.actionTimeMs * .8);
  assert.equal(boosted.minimumDurationMs, 240000);
  const t2 = make('s1', 'tho', { talentNodes: ['river.t2', 'river.t2'] });
  assert.deepEqual(t2.tolerances, boosted.tolerances);
  const unboosted = score(base, perfectLog(base, 175)), widened = score(t2, perfectLog(t2, 175));
  assert.ok(widened.quality > unboosted.quality);
  const irrelevant = make('s1', 'tho', { talentNodes: ['arts.t2'] });
  assert.deepEqual(irrelevant.tolerances, base.tolerances);
});

test('G6ba malformed contexts and modified stored schedules fail closed without throwing', () => {
  for (const extra of [{ weather: null }, { weather: { state: 'unknown', wind: 0 } }, { weather: { state: 'clear', wind: NaN } }, { gameHour: -1 }, { gameHour: 24 }, { gameHour: '10' }, { seaTable: null }, { talentNodes: ['not-a-node'] }, { role: 'captain' }, { area: 'swim' }, { gear: 'trawl' }]) {
    assert.equal(make('s1', 'tho', extra).ok, false);
  }
  for (const seed of ['', null, NaN, -1, 0x100000000]) assert.equal(make(seed).ok, false);
  assert.equal(make('s1', 'unknown').code, 'rank_locked');
  for (const change of [task => task.rounds[0].hauls[0].targetAtMs++, task => task.catchPool[0].weightRangeKg[0]++, task => task.offer.flags.seaOpen = false, task => task.durationMs = 1, task => task.previewCount++, task => task.boat.kind = 'fake', task => task.rounds.length++]) {
    const task = structuredClone(make()); change(task);
    assert.equal(p.isSeaTask(task), false); assert.equal(score(task, []).valid, false);
    assert.equal(p.seaFisherPlugin.minDurationS(task), 0);
  }
  for (const value of [null, {}, [], { version: 1 }]) assert.equal(p.isSeaTask(value), false);
});

test('G6ba catches are deterministic final records within area, gear and kilogram ranges', () => {
  const seen = new Set(); let count = 0, rareCount = 0;
  for (let seed = 0; seed < 200; seed++) for (const area of ['nearshore', 'offshore']) {
    const task = make(seed, 'chu', { area, gameHour: seed % 2 ? 23 : 10 }), result = score(task);
    const before = structuredClone(task), catches = p.seaCatches(task, result);
    assert.ok(Array.isArray(catches), JSON.stringify(catches));
    assert.deepEqual(catches, p.seaCatches(task, result));
    assert.deepEqual(task, before);
    assert.ok(Object.isFrozen(catches));
    assert.ok(catches.filter(row => row.rare).length <= sea.catchPolicy.maxRare);
    for (const [idx, caught] of catches.entries()) {
      const row = sea.seaSpecies.find(row => row.id === caught.speciesId), round = task.rounds[caught.roundIndex];
      seen.add(row.id); count++; rareCount += Number(row.rare);
      assert.equal(caught.idx, idx); assert.equal(caught.soId, null);
      assert.ok(row.areas.includes(area)); assert.ok(row.gear.includes(round.gear));
      assert.equal(caught.rare, row.rare);
      assert.ok(Number.isSafeInteger(caught.weightG));
      assert.ok(caught.weightG >= row.weightRangeKg[0] * 1000 && caught.weightG <= row.weightRangeKg[1] * 1000);
    }
  }
  assert.deepEqual([...seen].sort(), sea.seaSpecies.map(row => row.id).sort());
  assert.ok(rareCount / count <= sea.catchPolicy.rareShareMax, `${rareCount}/${count}`);
  const task = make(), result = score(task);
  assert.deepEqual(p.seaCatches(task, result, seededRandom(7)), p.seaCatches(task, result, seededRandom(7)));
  assert.deepEqual(p.seaCatches(task, result, serviceRandom(7)), p.seaCatches(task, result, serviceRandom(7)));
  for (const rng of [() => -1, () => 1, () => NaN, null]) assert.equal(p.seaCatches(task, result, rng).ok, false);
  for (const invalid of [{ ...result, valid: false }, { ...result, quality: 0 }, { ...result, flags: ['missing_completion'] }]) assert.deepEqual(p.seaCatches(task, invalid), []);
});

test('G6ba flag-off catalogues and map data retain the pinned base SHA256', () => {
  for (const [path, expected] of Object.entries(fixture('base_hashes'))) {
    assert.equal(createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex'), expected, path);
  }
  assert.deepEqual(read('content/v2/fish.json').seaRows, []);
});

test('G6ba timing boundaries are inclusive and t2 changes grades without changing the anti-bot policy', () => {
  for (const talentNodes of [[], ['river.t2']]) {
    const task = make('boundary', 'tho', { talentNodes });
    const limit = task.tolerances.haul.perfect.predicates[0].value;
    const perfect = score(task, perfectLog(task, limit));
    const good = score(task, perfectLog(task, limit + .01));
    assert.equal(perfect.valid, true); assert.equal(good.valid, true);
    assert.equal(perfect.beats.filter(beat => beat.grade === 'perfect').length, 20);
    assert.equal(good.beats.filter(beat => beat.grade === 'good').length, 16);
    assert.equal(task.validation.minReactionMs, tables.jobs.validation.minReactionMs);
  }
  const task = make(), early = perfectLog(task);
  early[1].atMs = task.rounds[0].hauls[0].scheduledMs + 119; early[1].reactionMs = 119;
  assert.deepEqual(score(task, early).flags, ['reaction']);
  const expired = perfectLog(task); expired[1].atMs += task.cueLeadMs + 1; expired[1].reactionMs += task.cueLeadMs + 1;
  assert.deepEqual(score(task, expired).flags, ['action_expired']);
});

test('G6ba catch count bands, squared gram sampling and the one-rare cap are explicit', () => {
  const task = make('weights', 'chu', { area: 'offshore', gear: 'hand_line' });
  for (const [offset, count] of [[0, 4], [200, 3], [400, 1]]) {
    const result = score(task, perfectLog(task, offset));
    assert.equal(result.valid, true);
    assert.equal(p.seaCatches(task, result).length, count);
  }
  const result = score(task);
  const samples = [.99, 0, .5], rng = () => samples.shift() ?? .99;
  const caught = p.seaCatches(task, result, rng)[0];
  assert.equal(caught.speciesId, 'fish_ca_vuoc');
  assert.equal(caught.weightG, 400 + (4000 - 400) * .5 ** 2);
  const forcedRare = p.seaCatches(task, result, () => 0);
  assert.equal(forcedRare.filter(row => row.rare).length, 1);
  assert.ok(forcedRare.slice(1).every(row => !row.rare));
  const forged = structuredClone(result); forged.beats[0].id = 'fake';
  assert.equal(p.seaCatches(task, forged).code, 'invalid_catch_result');
  const tiny = structuredClone(sea); tiny.seaSpecies[0].weightRangeKg = [.0001, .0002];
  assert.equal(make('tiny', 'tho', { seaTable: tiny }).code, 'invalid_sea_table');
});

test('G6ba shared rules have no I/O, renderer, clock, random globals or Vietnamese literals', () => {
  const source = readFileSync(new URL('js/shared/v2/jobs/service/sea_fisher.js', root), 'utf8');
  assert.doesNotMatch(source, /Math\.random|Date\.now|\bfetch\s*\(|\b(?:window|document)\b|node:|\b(?:fillText|strokeText|textContent)\b/);
  assert.doesNotMatch(source, /[\u0102-\u01b0\u1ea0-\u1ef9]/u);
  for (const match of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
    const path = new URL(match[1], new URL('js/shared/v2/jobs/service/sea_fisher.js', root));
    assert.ok(path.href.startsWith(new URL('js/shared/', root).href), match[1]);
    assert.ok(path.pathname.endsWith('.js'));
  }
});

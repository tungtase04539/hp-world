import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { brandHits, scanBrandText } from '../../tools/ci_brand_grep.mjs';
import { parseTolerance, verifyOutputs, assertRiverIcon } from '../../tools/v2/gen_g6_design.mjs';
import { SERVICE_DESIGN, RIVER_FISH, TOUR_ENTRIES } from '../../js/shared/v2/jobs/service/design.js';

const root = new URL('../../', import.meta.url);
const read = name => JSON.parse(fs.readFileSync(new URL(name, root), 'utf8'));
const source = { file: 'D5/data/minigames.json', pointer: '/jobs/0/beats/0/tol/perfect', sha256: 'a'.repeat(64) };
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const walk = (v, fn) => { fn(v); if (v && typeof v === 'object') Object.values(v).forEach(x => walk(x, fn)); };

test('G6a parses every authored symbolic/numeric tolerance, including comma decimals and ranges', () => {
  const cases = [
    'all brief rows + subject 30–60 % + horizon ±1,5°', 'subject + time rows',
    'entry tagged for this stop', 'same zone', 'all inside ring within 8 s',
    'right part first try', 'second try', 'arc centre ±5°', 'inside the arc',
    'price in the top 30 % of the band and mood ≥ Phân vân', 'deal made',
    '±2 %', '±5 %', '70–85 %', '55–95 %',
    '±120 ms → spread ≥ 0,9 round', '±250 ms', '±150 ms in sync', '±300 ms',
  ];
  for (const text of cases) {
    const parsed = parseTolerance(text, source);
    assert.equal(parsed.raw, text);
    assert.deepEqual(parsed.source, source);
    assert.ok(parsed.predicates.length);
    for (const pred of parsed.predicates) assert.deepEqual(pred.source, source);
    for (const operand of parsed.operands) {
      assert.ok(Number.isFinite(operand.value));
      assert.deepEqual(operand.source, source);
      assert.ok(operand.raw.length);
    }
  }
  const shot = parseTolerance(cases[0], source);
  assert.deepEqual(shot.operands.map(x => x.value), [.3, .6, 1.5]);
  assert.deepEqual(parseTolerance('±120 ms → spread ≥ 0,9 round', source).operands.map(x => x.value), [120, .9]);
  assert.equal(parseTolerance('right part first try', source).predicates[0].value, 1);
  for (const text of ['±banana ms', '±150 ms and 99 mystery', 'same zone 8', 'all brief rowz', '70–?? %', '±1,5,4°', '']) {
    assert.throws(() => parseTolerance(text, source), /D5\/data\/minigames.json#\/jobs\/0\/beats\/0\/tol\/perfect/);
  }
});

test('G6a check detects deleted and changed bytes and never writes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g6a-check-'));
  try {
    const outputs = new Map([['a.json', Buffer.from('{"v":1}\n')], ['sub/b.svg', Buffer.from('<svg/>\n')]]);
    verifyOutputs(outputs, { root: dir, check: false });
    const before = fs.statSync(path.join(dir, 'a.json')).mtimeMs;
    verifyOutputs(outputs, { root: dir, check: true });
    assert.equal(fs.statSync(path.join(dir, 'a.json')).mtimeMs, before);
    fs.writeFileSync(path.join(dir, 'a.json'), 'drift');
    assert.throws(() => verifyOutputs(outputs, { root: dir, check: true }), /drift.*a.json/);
    assert.equal(fs.readFileSync(path.join(dir, 'a.json'), 'utf8'), 'drift');
    fs.unlinkSync(path.join(dir, 'sub/b.svg'));
    assert.throws(() => verifyOutputs(outputs, { root: dir, check: true }), /missing.*sub\/b.svg/);
    assert.equal(fs.existsSync(path.join(dir, 'sub/b.svg')), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('G6a generated tables have complete G0 envelopes, six jobs, layouts and sourced tolerances', () => {
  const service = read('content/v2/jobs_service.json');
  const fish = read('content/v2/fish_river.json');
  for (const table of [service, fish]) {
    assert.equal(table.version, 1); assert.equal(table.owner, 'G6');
    assert.ok(Object.keys(table.rowOwners).length);
    for (const key of Object.keys(table).filter(k => !['version', 'owner', 'schema', 'rowOwners'].includes(k))) assert.ok(table.schema[key], key);
    for (const [key, type] of Object.entries(table.schema)) {
      assert.ok(Object.hasOwn(table, key));
      assert.ok(type === 'array' ? Array.isArray(table[key]) : typeof table[key] === type);
    }
  }
  assert.deepEqual(service.rows.map(r => r.id).sort(), ['ban_hang_cho', 'chup_anh', 'huong_dan', 'nghe_si', 'ngu_dan_song', 'sua_xe']);
  const jobs = read('content/v2/jobs.json').rows;
  for (const row of service.rows) {
    assert.ok(jobs.some(j => j.id === row.id));
    assert.ok(row.loop.length && row.gauges.length && row.beats.length);
    assert.ok(row.controls.touch.layout);
    if (row.id !== 'nghe_si') assert.ok(row.layout.sha256 && row.layout.source);
    else { assert.equal(row.provisional, true); assert.equal(row.rankCap, 'tho'); assert.equal(row.venueKind, 'none'); }
    for (const beat of row.beats) {
      assert.equal(beat.weight.status, 'proposal');
      for (const rule of Object.values(beat.tolerances || {})) {
        assert.ok(rule.raw && rule.source.pointer);
        assert.ok(rule.predicates.length);
        for (const x of [...rule.operands, ...rule.predicates]) assert.ok(x.source.pointer && /^[a-f0-9]{64}$/.test(x.source.sha256));
      }
    }
  }
  assert.deepEqual(Object.keys(service.groupTasks).sort(), ['night_net', 'stall_pair', 'tour_photo']);
  assert.equal(service.marketGoods.missingPrice, true);
  assert.equal(service.marketGoods.currency, null);
  assert.ok(service.marketGoods.normalizedBand.every(Number.isFinite));
  for (const p of Object.values(service.proposals)) assert.equal(p.status, 'proposal');
  assert.deepEqual(service.periodHours, { sang_som: [4, 7], sang: [7, 11], trua: [11, 14], chieu: [14, 18], toi: [18, 22] });
  assert.deepEqual(service.weatherMap.mua.states, ['drizzle', 'showers', 'thunderstorm']);
  assert.equal(service.weatherMap.gio.minWind, .6);
  assert.equal(service.props.wooden_river_boat.bowEye.owner, 'D7/G5f');
  assert.equal(service.props.camera_dslr_d4.injectable, true);
});

test('G6a exactly joins all river species, legacy read-only art and reserved sea glyphs', () => {
  const table = read('content/v2/fish_river.json');
  const original = read('content/v2/fish.json').rows;
  assert.deepEqual(table.rows.map(r => r.id), original.map(r => r.id));
  assert.equal(table.rows.filter(r => r.rare).length, 4);
  assert.deepEqual(table.rows.filter(r => r.rare).map(r => r.id), ['river_06', 'river_08', 'river_11', 'river_15']);
  assert.equal(table.reservedSeaIcons.length, 6);
  const so = read('content/v2/so/ca.json').entries;
  for (const row of table.rows) {
    const parent = original.find(r => r.id === row.id);
    const ca = so.find(e => row.soId === `so.ca.${e.id}`);
    assert.ok(ca); assert.equal(row.soId, parent.soId);
    assert.deepEqual(row.catchRules, { water: ca.water, bestPeriods: ca.bestPeriods, bestWeather: ca.bestWeather });
    assert.equal(table.reservedSeaIcons.includes(row.icon.id), false);
    assert.ok(table.riverIcons.includes(row.icon.id));
    assert.ok(row.weightG[0] > 0 && row.weightG[1] >= row.weightG[0]);
    if (!parent.legacy) assert.equal(row.price, null);
    else assert.equal(row.price, parent.price);
    assert.equal(sha(fs.readFileSync(new URL(row.art.path, root))), row.art.sha256);
  }
  assert.equal(table.rows.filter(r => r.icon.owner === 'G16a/D5-gap').length, 6);
  const copies = read('content/v2/jobs_service.json').assetCopies;
  assert.equal(copies.filter(a => a.output.endsWith('.png')).length, 12);
  assert.equal(copies.filter(a => a.output.endsWith('.svg')).length, 17);
  for (const item of copies) assert.equal(sha(fs.readFileSync(new URL(item.output, root))), item.sha256);
  assert.deepEqual(RIVER_FISH, table.rows);
});

test('G6a Sổ ids preserve existing namespace and exact place mapping, no guessed street aliases', () => {
  const service = read('content/v2/jobs_service.json');
  const index = read('content/v2/so_index.json').rows;
  for (const row of TOUR_ENTRIES) {
    assert.ok(index.some(x => x.id === row.id), row.id);
    assert.deepEqual(Object.keys(row).sort(), ['id', 'landmarkId', 'zone']);
  }
  assert.ok(TOUR_ENTRIES.some(r => r.id === 'so.stories.cc01' && r.landmarkId === null));
  assert.ok(service.tourStops.length >= 5);
  for (const stop of service.tourStops) {
    assert.ok(['K1', 'K2', 'K3'].includes(stop.zone));
    assert.ok(stop.landmarkId && stop.id.startsWith('so.cong_trinh.'));
    assert.ok(service.landmarks.some(l => l.id === stop.landmarkId && Number.isFinite(l.x) && Number.isFinite(l.z)));
  }
  assert.equal(service.tourStops.some(r => r.id === 'so.cong_trinh.ct17'), false);
  assert.equal(service.tourStops.some(r => r.id === 'so.cong_trinh.ct12'), false);
  walk(SERVICE_DESIGN, v => { if (v && typeof v === 'object') assert.ok(Object.isFrozen(v)); });
  walk(RIVER_FISH, v => { if (v && typeof v === 'object') assert.ok(Object.isFrozen(v)); });
  assert.ok(Object.keys(SERVICE_DESIGN.sources).length >= 20);
  const generated = fs.readFileSync(new URL('js/shared/v2/jobs/service/design.js', root), 'utf8');
  assert.ok(generated.startsWith('// SINH TỰ ĐỘNG bởi tools/v2/gen_g6_design.mjs — ĐỪNG SỬA TAY.\n'));
});

test('G6a actively rejects every reserved sea glyph, even when present in the D2 manifest', () => {
  const table = read('content/v2/fish_river.json');
  for (const icon of table.reservedSeaIcons) {
    assert.throws(() => assertRiverIcon({ id: 'river_05', icon, mappedIcon: icon, d2Ids: [icon], gapIds: [], reserved: table.reservedSeaIcons }), /Reserved sea icon forbidden/);
  }
  assert.throws(() => assertRiverIcon({ id: 'river_05', icon: 'unknown', mappedIcon: 'unknown', d2Ids: [], gapIds: [], reserved: table.reservedSeaIcons }), /Missing\/mismatched river icon/);
  assert.equal(assertRiverIcon({ id: 'river_05', icon: 'fish-ca-ro', mappedIcon: 'fish-ca-ro', d2Ids: ['fish-ca-ro'], gapIds: [], reserved: table.reservedSeaIcons }), true);
});

test('G6a consumer parameters/rank counts are parsed from D5, with operand provenance', () => {
  const table = read('content/v2/jobs_service.json');
  assert.equal(SERVICE_DESIGN.parameters.photoShots.maxShots, 5);
  assert.deepEqual(SERVICE_DESIGN.parameters.photoZoom, { minMm: 24, maxMm: 85 });
  assert.equal(SERVICE_DESIGN.parameters.torque.rotationMs, 1600);
  assert.equal(SERVICE_DESIGN.parameters.torque.arcWidthDeg, 30);
  assert.equal(SERVICE_DESIGN.parameters.ring.radiusM, 6);
  assert.equal(SERVICE_DESIGN.parameters.netSink.sinkMs, 3000);
  assert.equal(SERVICE_DESIGN.rows.find(r => r.id === 'huong_dan').rankContent.hoc_viec.stops, 3);
  assert.equal(SERVICE_DESIGN.rows.find(r => r.id === 'huong_dan').rankContent.tho.stops, 5);
  assert.deepEqual(SERVICE_DESIGN.rows.find(r => r.id === 'chup_anh').rankContent.tho.subjects, [2, 12]);
  for (const p of Object.values(table.parameters)) for (const o of p.operands) assert.ok(o.source.pointer && o.source.sha256 && Number.isFinite(o.value));
});

test('G6a serialized source material references pass the raw audit without changing their decoded IDs', () => {
  for (const file of ['content/v2/jobs_service.json', 'content/v2/fish_river.json']) {
    const raw = fs.readFileSync(new URL(file, root), 'utf8');
    assert.deepEqual(brandHits(raw), [], file);
    assert.doesNotMatch(raw, /"s\.\\u[0-9a-f]{4}/i, file);
  }
  const table = read('content/v2/jobs_service.json');
  assert.equal(table.props.fish_basket.colour, '#C9A86A');
  assert.equal(table.props.wooden_river_boat.parts.find(p => p[0] === 'canopy')[2], '#C9A86A');
  assert.ok(!fs.readFileSync(new URL('content/v2/jobs_service.json', root), 'utf8').includes('"s.bamboo"'));
});

test('RGCLEAN3b exact service projection changes only the approved ID, pair and two colors', () => {
  const base = 'c189e81ceb28a6e4f6498526b72524ed6d7530d2';
  const before = file => execFileSync('git', ['show', `${base}:${file}`], { cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 32 * 1024 * 1024 });
  const fish = read('content/v2/fish.json').rows;
  const hashes = Object.fromEntries(['fish.json', 'so/ca.json', 'so_index.json'].map(file =>
    ['repo:content/v2/' + file, sha(fs.readFileSync(new URL('content/v2/' + file, root)))]));
  function updateSources(projection) {
    for (const [file, hash] of Object.entries(hashes)) projection.sources[file].sha256 = hash;
    return projection;
  }
  const expected = updateSources(JSON.parse(before('content/v2/jobs_service.json')));
  const boat = expected.props.river_boat_ghe;
  assert.equal(boat.vi, 'Ghe câu nhỏ'); assert.equal(boat.en, 'Small fishing boat');
  assert.equal(boat.parts.find(p => p[0] === 'canopy')[2], 's.bamboo');
  assert.equal(expected.props.fish_basket.colour, 's.bamboo');
  expected.props = Object.fromEntries(Object.entries(expected.props).map(([id, prop]) => [id === 'river_boat_ghe' ? 'wooden_river_boat' : id, prop]));
  boat.vi = 'thuyền gỗ'; boat.en = 'wooden river boat'; boat.ref = 'port.wooden_river_boat';
  boat.parts.find(p => p[0] === 'canopy')[2] = '#C9A86A';
  expected.props.fish_basket.colour = '#C9A86A';
  for (const row of expected.rows) row.props = row.props.map(id => id === 'river_boat_ghe' ? 'wooden_river_boat' : id);
  assert.equal(fs.readFileSync(new URL('content/v2/jobs_service.json', root), 'utf8'), JSON.stringify(expected, null, 2) + '\n');
  const line = before('js/shared/v2/jobs/service/design.js').split('\n').find(s => s.startsWith('export const SERVICE_DESIGN = freezeData('));
  const runtime = updateSources(JSON.parse(line.slice('export const SERVICE_DESIGN = freezeData('.length, -2)));
  runtime.props = Object.fromEntries(Object.entries(runtime.props).map(([id, prop]) => [id === 'river_boat_ghe' ? 'wooden_river_boat' : id, prop]));
  runtime.props.wooden_river_boat.ref = 'port.wooden_river_boat';
  for (const row of runtime.rows) row.props = row.props.map(id => id === 'river_boat_ghe' ? 'wooden_river_boat' : id);
  assert.deepEqual(SERVICE_DESIGN, runtime);
  const river = updateSources(JSON.parse(before('content/v2/fish_river.json')));
  for (const row of river.rows) {
    row.scientificName = fish.find(slot => slot.id === row.id).scientificName;
    row.rulesSource.sha256 = hashes[row.rulesSource.file];
    row.identitySource.sha256 = hashes[row.identitySource.file];
  }
  assert.equal(fs.readFileSync(new URL('content/v2/fish_river.json', root), 'utf8'), JSON.stringify(river, null, 2) + '\n');
  assert.deepEqual(boat.source, JSON.parse(before('content/v2/jobs_service.json')).props.river_boat_ghe.source);
  assert.deepEqual(boat.boatSource, JSON.parse(before('content/v2/jobs_service.json')).props.river_boat_ghe.boatSource);
});

test('G6a D5 palette exemption covers only the exact quoted ID and keeps brand names blocked', () => {
  for (const text of ['{"colour":"s.bamboo"}', '["s.bamboo"]']) assert.deepEqual(brandHits(text), [], text);
  for (const text of ['bamboo', 's.bamboo', '"Bamboo Airways"', '"s.Bamboo"', '"s.bamboo Airways"', '"prefix s.bamboo"', '"s.bamboo.extra"', '"x.s.bamboo"', '"s.bamboo_suffix"']) {
    assert.ok(brandHits(text).length, text);
  }
  const mixed = '{"colour":"s.bamboo","sign":"Bamboo Airways"}';
  assert.ok(brandHits(mixed).length);
  assert.ok(brandHits(mixed).every(h => h.index > mixed.indexOf('"sign"')));
  for (const file of ['js/shared/v2/jobs/service/design.js', 'js/sign.js']) {
    const scan = scanBrandText(file, 'const palette = "s.bamboo";\nconst sign = "Bamboo Airways";');
    assert.deepEqual(scan.hits.map(h => h.line), [2], file);
    assert.ok(scan.hits[0].matches.some(token => /bamboo/i.test(token)), file);
  }
});

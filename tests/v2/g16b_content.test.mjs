import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { LANDMARKS } from '../../js/landmarks.js';
import { CHECKINS } from '../../js/shared/life2.js';
import { SO_PAGES } from '../../js/shared/v2/so.js';
import { brandHits } from '../../tools/ci_brand_grep.mjs';

const readBase = (name) => JSON.parse(readFileSync(new URL(`../../content/v2/${name}`, import.meta.url), 'utf8'));
const readAuthored = (name) => {
  const url = new URL(`../../content/v2/so16/${name}.json`, import.meta.url);
  assert.ok(existsSync(url), `missing authored G16b content: ${name}.json`);
  return JSON.parse(readFileSync(url, 'utf8'));
};
const buildings = readBase('so/cong_trinh.json').entries;
const kites = readBase('so/dieu.json').entries;
const baseRowIds = new Set(readBase('so_index.json').rows.map((row) => row.id));
const landmarksById = new Map(LANDMARKS.map((row) => [row.id, row]));
const checkinsById = new Map(CHECKINS.map((row) => [row.id, row]));
const buildingsById = new Map(buildings.map((row) => [row.id, row]));

// D6 sites.json and so_art.json, pinned here so this suite needs no attachment or G16a output.
const landmarkZones = {
  opera: 'K1', quanhoa: 'K1', lechan: 'K1', lake: 'K3', market: 'K3',
  cathedral: 'K2', postoffice: 'K2', museum: 'K2', station: 'K5', bridge: 'K2',
  binhbridge: 'K4', port: 'K6', doson: null, hondau: null, catba: null,
  thptnq: 'K1', thcsnq: 'K1', thcstp: 'K3', dennghe: 'K1', dinhhk: 'K7',
  chuahang: 'K7', dentamky: 'K3', nhnn: 'K2', ubnd: 'K2', rap78: 'K1',
  nhaken: 'K5', bvviettiep: 'K8',
};
const buildingSites = [
  ['opera', 'K1'], ['quanhoa', 'K1'], ['lechan_monument', 'K1'], ['dennghe', 'K1'],
  ['rap78', 'K1'], ['thptnq', 'K1'], ['opera_square', 'K1'], ['cathedral', 'K2'],
  ['museum', 'K2'], ['nhnn', 'K2'], ['postoffice', 'K2'], ['ubnd', 'K2'],
  ['bridge', 'K2'], ['postoffice_gate', 'K2'], ['market', 'K3'], ['lake_embankment', 'K3'],
  ['tambac_river', 'K3'], ['dentamky', 'K3'], ['thcstp', 'K3'], ['tambac_bridge', 'K3'],
  ['benbinh', 'K4'], ['binhbridge', 'K4'], ['benbinh_ferry', 'K4'], ['cam_river', 'K4'],
  ['station', 'K5'], ['lkt_row', 'K5'], ['nhaken', 'K5'], ['station_gate', 'K5'],
  ['port', 'K6'], ['port_quay', 'K6'], ['port_yard', 'K6'], ['port_gate', 'K6'],
  ['dinhhk', 'K7'], ['chuahang_hall', 'K7'], ['dinhhk_gate', 'K7'], ['chuahang', 'K7'],
  ['bvviettiep', 'K8'], ['bv_gate', 'K8'], ['nhathuong_row', 'K8'], ['bv_blocks', 'K8'],
];
const checkinSites = {
  opera: ['opera', 'K1'], phuong: ['opera_square', 'K1'], hvt: ['bridge', 'K2'],
  tam_bac_night: ['lake', 'K3'], river_port: ['port', 'K6'], lechan: ['lechan', 'K1'],
  market: ['market', 'K3'], postoffice: ['postoffice', 'K2'], museum: ['museum', 'K2'],
  binh_bridge: ['binhbridge', 'K4'],
};
const expectedKites = {
  // D2 icons.json names kite-canh-cop exactly this way; D5 adds no alternate name.
  canh_cop: ['Diều cánh cốp', 'Classic wing kite', 'kite-canh-cop'],
  buom: ['Diều bướm', 'Butterfly kite', 'kite-buom'],
  ca_chep: ['Diều cá chép', 'Carp kite', 'kite-ca-chep'],
  sao: ['Diều sáo', 'Flute kite', 'kite-sao'],
  con_cua: ['Diều con cua', 'Crab kite', 'kite-con-cua'],
  hai_au: ['Diều hải âu', 'Seagull kite', 'kite-hai-au'],
};
// Visible details from D2 glyphs; crab/seagull tails and colours come from D5.
const kiteDetails = {
  canh_cop: [/đuôi ngắn/u, /short.*tail/u],
  buom: [/cánh trên.*cánh dưới/u, /upper wings.*lower pair/u],
  ca_chep: [/mắt tròn.*đuôi chẻ/iu, /round eye.*forked tail/iu],
  sao: [/ống sáo.*ba lỗ/iu, /flute.*three.*holes/u],
  con_cua: [/hai dải đuôi đỏ/iu, /two red tails/iu],
  hai_au: [/đuôi.*xám.*trắng ngà/iu, /gray and ivory.*tail/iu],
};
const keysAre = (object, keys) => {
  assert.ok(object && typeof object === 'object' && !Array.isArray(object));
  assert.deepEqual(Object.keys(object).sort(), [...keys].sort());
};
const bilingual = (value) => {
  keysAre(value, ['vi', 'en']);
  for (const text of Object.values(value)) {
    assert.equal(typeof text, 'string');
    assert.ok(text.trim().length > 0);
    assert.equal(text, text.normalize('NFC'));
    assert.doesNotMatch(text, /\p{Extended_Pictographic}/u);
    assert.deepEqual(brandHits(text), []);
  }
};
const zoneFor = ({ kind, ref }) => {
  if (kind === 'landmark') {
    assert.ok(landmarksById.has(ref), `unknown landmark ${ref}`);
    assert.ok(Object.hasOwn(landmarkZones, ref), `unmapped landmark ${ref}`);
    assert.ok(landmarkZones[ref], `waiting landmark ${ref}`);
    return landmarkZones[ref];
  }
  if (kind === 'cong_trinh') {
    assert.ok(buildingsById.has(ref), `unknown building ${ref}`);
    assert.match(ref, /^ct(?:0[1-9]|[1-3][0-9]|40)$/);
    const site = buildingSites[Number(ref.slice(2)) - 1];
    assert.ok(site, `unmapped building ${ref}`);
    assert.equal(buildingsById.get(ref).zone, site[1], `base/D6 disagreement for ${ref}`);
    return site[1];
  }
  if (kind === 'checkin') {
    assert.ok(checkinsById.has(ref), `unknown check-in ${ref}`);
    assert.ok(Object.hasOwn(checkinSites, ref), `unmapped check-in ${ref}`);
    return checkinSites[ref][1];
  }
  assert.fail(`unknown subject kind ${kind}`);
};
const checkZone = (mission) => assert.equal(mission.zone, zoneFor(mission.subject), `wrong zone for ${mission.id}`);

test('G16b source maps cover the base landmarks, buildings and check-ins', () => {
  assert.deepEqual(Object.keys(landmarkZones).sort(), [...landmarksById.keys()].sort());
  assert.deepEqual(Object.keys(checkinSites).sort(), [...checkinsById.keys()].sort());
  assert.deepEqual(Object.entries(landmarkZones).filter(([, zone]) => zone === null).map(([id]) => id).sort(), ['catba', 'doson', 'hondau']);
  assert.equal(buildingSites.length, 40);
  assert.equal(buildings.length, 40);
  for (const building of buildings) assert.equal(zoneFor({ kind: 'cong_trinh', ref: building.id }), building.zone);
});

test('G16b mission schema, IDs, references and legacy aliases are exact', () => {
  const data = readAuthored('missions_src');
  keysAre(data, ['format', 'missions']);
  assert.equal(data.format, 'so16.missions/1');
  assert.ok(Array.isArray(data.missions));
  assert.equal(data.missions.length, 60);
  const ids = new Set();
  const legacy = [];
  const subjects = new Set();
  for (const mission of data.missions) {
    keysAre(mission, ['id', 'legacyVenue', 'subject', 'title', 'brief', 'size', 'level', 'hours', 'weather', 'zone']);
    keysAre(mission.subject, ['kind', 'ref']);
    assert.match(mission.id, /^so\.photos\.m_[a-z0-9]+(?:_[a-z0-9]+)*$/);
    assert.ok(!ids.has(mission.id), `duplicate ${mission.id}`);
    assert.ok(!baseRowIds.has(mission.id), `existing catalog ID ${mission.id}`);
    ids.add(mission.id);
    assert.ok(['small', 'medium', 'large'].includes(mission.size));
    assert.equal(typeof mission.level, 'boolean');
    assert.ok(['any', 'day', 'night', 'golden_am', 'golden_pm'].includes(mission.hours));
    assert.ok(['any', 'mua', 'kho'].includes(mission.weather));
    assert.match(mission.zone, /^K[1-8]$/);
    bilingual(mission.title);
    bilingual(mission.brief);
    checkZone(mission);
    subjects.add(`${mission.subject.kind}:${mission.subject.ref}`);
    if (mission.legacyVenue !== null) {
      assert.ok(checkinsById.has(mission.legacyVenue));
      assert.equal(mission.id, `so.photos.m_${mission.legacyVenue}`);
      assert.deepEqual(mission.subject, { kind: 'checkin', ref: mission.legacyVenue });
      legacy.push(mission.legacyVenue);
    }
  }
  assert.deepEqual(legacy.sort(), [...checkinsById.keys()].sort());
  assert.equal(data.missions.filter((mission) => mission.legacyVenue === null).length, 50);
  assert.ok(subjects.size >= 30, `too few distinct subjects: ${subjects.size}`);
  assert.equal(SO_PAGES.find((page) => page.id === 'photos').total, 60);
});

test('G16b rejects wrong-zone fixtures for every subject kind and waiting regions', () => {
  for (const subject of [
    { kind: 'landmark', ref: 'opera' }, { kind: 'cong_trinh', ref: 'ct21' },
    { kind: 'checkin', ref: 'river_port' },
  ]) {
    assert.throws(() => checkZone({ id: 'fixture', subject, zone: 'K8' }), /wrong zone/);
  }
  for (const ref of ['doson', 'hondau', 'catba']) {
    assert.throws(() => zoneFor({ kind: 'landmark', ref }), /waiting landmark/);
  }
  assert.throws(() => zoneFor({ kind: 'checkin', ref: 'not_a_checkin' }), /unknown check-in/);
});

test('G16b missions cover zones, time, weather, framing and level modes', () => {
  const { missions } = readAuthored('missions_src');
  for (let zone = 1; zone <= 8; zone += 1) {
    assert.ok(missions.filter((mission) => mission.zone === `K${zone}`).length >= 4, `K${zone}`);
  }
  assert.ok(missions.filter((mission) => mission.hours === 'night').length >= 6);
  assert.ok(missions.filter((mission) => mission.hours.startsWith('golden_')).length >= 4);
  assert.ok(missions.filter((mission) => mission.weather === 'mua').length >= 4);
  for (const size of ['small', 'medium', 'large']) assert.ok(missions.some((mission) => mission.size === size));
  for (const level of [true, false]) assert.ok(missions.some((mission) => mission.level === level));
});

test('G16b bilingual briefs disclose every declared scoring condition', () => {
  const { missions } = readAuthored('missions_src');
  const sizes = { small: '15-35%', medium: '30-60%', large: '55-90%' };
  const hours = {
    any: ['mọi giờ', 'any time'], day: ['ban ngày (06:00-18:00)', 'daytime (06:00-18:00)'],
    night: ['ban đêm (18:00-06:00)', 'night (18:00-06:00)'],
    golden_am: ['06:00-07:00', '06:00-07:00'], golden_pm: ['17:00-18:00', '17:00-18:00'],
  };
  const weather = { any: ['mọi thời tiết', 'any weather'], mua: ['trời mưa', 'rain'], kho: ['trời khô', 'dry weather'] };
  for (const mission of missions) {
    for (const [index, language] of ['vi', 'en'].entries()) {
      const brief = mission.brief[language];
      assert.ok([...brief].length <= 140, `${mission.id}: ${language} brief too long`);
      assert.ok(brief.includes(sizes[mission.size]), `${mission.id}: ${language} size`);
      assert.match(brief, language === 'vi' ? /(?:cao \d+-\d+% khung|\d+-\d+% chiều cao khung)/u : /\d+-\d+% (?:of )?frame height/u, `${mission.id}: ${language} frame height`);
      assert.match(brief, language === 'vi' ? /(?:thử|gợi ý) .+/iu : /try .+/iu, `${mission.id}: ${language} optional scene cue`);
      assert.ok(brief.includes(hours[mission.hours][index]), `${mission.id}: ${language} hours`);
      assert.ok(brief.includes(weather[mission.weather][index]), `${mission.id}: ${language} weather`);
      const level = mission.level
        ? ['cân ngang máy', 'keep the camera level'][index]
        : ['không cần cân ngang máy', 'leveling is optional'][index];
      assert.ok(brief.includes(level), `${mission.id}: ${language} level`);
    }
  }
});

test('G16b mission titles identify framing and previously vague subjects in both languages', () => {
  const { missions } = readAuthored('missions_src');
  const framing = {
    small: [/khung xa|từ xa|toàn cảnh/u, /distant|from afar|wide view/u],
    medium: [/khung vừa|trung cảnh/u, /medium|midrange/u],
    large: [/cận cảnh|khung gần/u, /close|tight view/u],
  };
  for (const mission of missions) {
    for (const [index, language] of ['vi', 'en'].entries()) {
      assert.match(mission.title[language], framing[mission.size][index], `${mission.id}: ${language} title framing`);
    }
  }
  for (const [id, subject] of Object.entries({
    rap_thang_tam: 'Rạp Tháng Tám', cang_rong: 'Cảng Hoàng Diệu', ga_khoanh_troi: 'Ga Hải Phòng',
    ben_do_goc_xa: 'Bến Bính', dinh_hang_kenh_xa: 'Đình Hàng Kênh',
  })) {
    const mission = missions.find((row) => row.id === `so.photos.m_${id}`);
    for (const language of ['vi', 'en']) assert.ok(mission.title[language].includes(subject), `${id}: ${language} title subject`);
  }
});

test('G16b hall and lake briefs explain a plausible viewpoint for the fixed frame bands', () => {
  const { missions } = readAuthored('missions_src');
  const hall = missions.find((row) => row.id === 'so.photos.m_chua_du_hang_mua');
  assert.deepEqual(hall.subject, { kind: 'cong_trinh', ref: 'ct34' });
  assert.equal(hall.size, 'small');
  assert.match(hall.brief.vi, /lùi ra sân.*chính điện Chùa Dư Hàng/u);
  assert.match(hall.brief.en, /back into the courtyard.*Chùa Dư Hàng main hall/u);
  const lake = missions.find((row) => row.id === 'so.photos.m_tam_bac_night');
  assert.deepEqual(lake.subject, { kind: 'checkin', ref: 'tam_bac_night' });
  assert.equal(lake.size, 'large');
  assert.equal(lake.level, true);
  assert.match(lake.brief.vi, /hồ Tam Bạc.*chếch từ bờ xuống nước/iu);
  assert.match(lake.brief.en, /Hồ Tam Bạc.*downward shore view/u);
});

test('G16b adds the six exact D2 kite identities without changing the base quota', () => {
  const data = readAuthored('kites_extra');
  keysAre(data, ['format', 'rows']);
  assert.equal(data.format, 'so16.kites/1');
  assert.equal(data.rows.length, 6);
  assert.deepEqual(data.rows.map((row) => row.id).sort(), Object.keys(expectedKites).map((id) => `so.dieu.dkx_${id}`).sort());
  for (const row of data.rows) {
    keysAre(row, ['id', 'title', 'body']);
    bilingual(row.title);
    bilingual(row.body);
    const identity = expectedKites[row.id.slice('so.dieu.dkx_'.length)];
    assert.ok(!baseRowIds.has(row.id), `existing catalog ID ${row.id}`);
    assert.equal(row.title.vi, identity[0]);
    assert.equal(row.title.en, identity[1]);
    assert.match(identity[2], /^kite-/);
    for (const [index, language] of ['vi', 'en'].entries()) {
      assert.match(row.body[language], kiteDetails[row.id.slice('so.dieu.dkx_'.length)][index], `${row.id}: ${language} visual detail`);
    }
  }
  const flute = data.rows.find((row) => row.id === 'so.dieu.dkx_sao');
  assert.match(flute.body.vi, /sáo/);
  assert.match(flute.body.en, /flute/);
  assert.equal(expectedKites.sao[2], 'kite-sao');
  assert.notEqual(expectedKites.sao[2], 'kite-sao-cang');
  assert.equal(kites.filter((row) => row.kind === 'model').length, 8);
  assert.equal(kites.filter((row) => row.kind === 'feat').length, 10);
  assert.deepEqual(kites.filter((row) => row.kind === 'model').map((row) => row.id).sort(), Array.from({ length: 8 }, (_, index) => `dk${String(index + 1).padStart(2, '0')}`));
  assert.deepEqual(kites.filter((row) => row.kind === 'feat').map((row) => row.id).sort(), Array.from({ length: 10 }, (_, index) => `dt${String(index + 1).padStart(2, '0')}`));
  assert.equal(SO_PAGES.find((page) => page.id === 'dieu').total, 18);
});

test('G16b titles supply exactly three bilingual place-milestone names and bodies', () => {
  const data = readAuthored('titles');
  keysAre(data, ['format', 'rows']);
  assert.equal(data.format, 'so16.titles/1');
  assert.equal(data.rows.length, 3);
  assert.deepEqual(data.rows.map((row) => row.id).sort(), ['so_landmarks_16', 'so_landmarks_24', 'so_landmarks_8']);
  for (const row of data.rows) {
    keysAre(row, ['id', 'title', 'body']);
    bilingual(row.title);
    bilingual(row.body);
  }
  assert.equal(new Set(data.rows.map((row) => row.title.vi)).size, 3);
  assert.equal(new Set(data.rows.map((row) => row.title.en)).size, 3);
});

test('G16b mission titles stay short enough for the three-column Sổ tile', () => {
  const { missions } = readAuthored('missions_src');
  const titles = new Set();
  for (const mission of missions) {
    for (const language of ['vi', 'en']) {
      assert.ok(mission.title[language].length <= 40, `${mission.id}: ${language} title ${mission.title[language].length} chars`);
    }
    assert.ok(!titles.has(mission.title.vi), `${mission.id}: duplicate title`);
    titles.add(mission.title.vi);
  }
});

await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { RIVER_FISH } = await import('../../js/shared/v2/jobs/service/design.js');
const { buildSoCatalog } = await import('../../js/shared/v2/so16/catalog.js');
const { confirmEntry, soProgress } = await import('../../js/shared/v2/so.js');
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const content = name => JSON.parse(read('../../content/v2/' + name + '.json'));
const dossier = read('../../docs/v2/G13_FISH_SOURCES.md');
const notebook = content('so/ca').entries;
const fish = content('fish').rows;
const river = content('fish_river').rows;
const soIndex = content('so_index');
const index = soIndex.rows.filter(row => row.page === 'ca');
const ids = Array.from({ length: 16 }, (_, i) => 'ca' + String(i + 1).padStart(2, '0'));

function tableCells(line) {
  return line.slice(1, -1).split('|').map(cell => cell.trim());
}

function unique(rows, key, what) {
  const map = new Map();
  for (const row of rows) {
    const id = key(row);
    assert.ok(!map.has(id), `duplicate ${what}: ${id}`);
    map.set(id, row);
  }
  return map;
}

function parse(markdown) {
  const lines = markdown.split('\n');
  const inventory = lines.filter(line => /^\| ca\d+ \|/.test(line)).map(tableCells);
  const sources = lines.filter(line => /^\| \[[A-Z0-9]+\] \|/.test(line)).map(tableCells);
  const urls = [...markdown.matchAll(/^\[([A-Z0-9]+)\]: (\S+)$/gm)].map(match => match.slice(1));
  const profiles = [];
  for (const section of markdown.split(/^##+ /m)) {
    const heading = /^(ca\d+) · (.+)/.exec(section);
    if (!heading) continue;
    const [, id, names] = heading;
    const fields = [...section.matchAll(/^- \*\*([^*]+)\*\* (.+)$/gm)].map(match => match.slice(1));
    profiles.push({ id, names, fields: unique(fields, field => field[0], id + ' field') });
  }
  return { inventory, sources, urls, profiles };
}

function checkSources(data) {
  const urls = unique(data.urls, row => row[0], 'URL');
  const sources = unique(data.sources, row => row[0].slice(1, -1), 'source');
  for (const [id, row] of sources) {
    assert.equal(row.length, 7, id + ' source columns');
    const [, type, edition, locator, effective, quote, hash] = row;
    assert.match(edition, /(?:19|20)\d{2}/, id + ' edition');
    assert.match(locator, /(?:tr\.|trang|mục|Điều|PL)\s*\S/i, id + ' locator');
    assert.match(effective, /(?:19|20)\d{2}/, id + ' date');
    assert.ok(type && quote.length >= 6, id + ' quote');
    assert.match(hash, /^`[a-f0-9]{64}`$/, id + ' SHA-256');
    assert.ok(urls.has(id), id + ' source URL');
    const url = new URL(urls.get(id)[1]);
    assert.match(url.protocol, /^https?:$/);
    if (['Sách Đỏ', 'Hồ sơ Sách Đỏ'].includes(type)) {
      assert.equal(url.hostname, 'vnredlist.vast.vn');
      assert.match(edition, /2024-1/);
      assert.match(locator, /trang web \d+/, id + ' digital page');
    }
    if (['Ưu tiên', 'Thủy sản', 'Kinh doanh', 'Ngoại lai'].includes(type)) {
      assert.match(url.hostname, /(^|\.)chinhphu\.vn$/);
      assert.match(locator, /PL [IV]+/);
    }
  }
  return sources;
}

const registers = {
  'Sách Đỏ': { N: 'Sách Đỏ', M: 'Sách Đỏ' },
  'Ưu tiên bảo vệ': { UT: 'Ưu tiên' },
  'Thủy sản': { TS: 'Thủy sản' },
  'Kinh doanh': { KD: 'Kinh doanh' },
  'Ngoại lai': { XL: 'Ngoại lai' },
};

function check(markdown) {
  const data = parse(markdown);
  const sources = checkSources(data);
  const inventory = unique(data.inventory, row => row[0], 'inventory ID');
  const profiles = unique(data.profiles, row => row.id, 'profile ID');
  for (const group of [inventory, profiles]) assert.deepEqual([...group.keys()], ids, 'ca01…ca16');
  assert.deepEqual(notebook.map(row => row.id), ids);
  const expectedSoIds = ids.map(id => 'so.ca.' + id);
  for (const rows of [fish, river, RIVER_FISH]) {
    assert.deepEqual(rows.map(row => row.soId), expectedSoIds);
    unique(rows, row => row.id, 'catch ID');
    unique(rows, row => row.scientificName, 'species');
  }
  for (const lang of ['vi', 'en']) unique(fish, row => row.name[lang], lang + ' common name');
  const progress = unique(index, row => row.id, 'catalog ID');
  assert.deepEqual([...progress.keys()].sort(), expectedSoIds);
  const iucnTaxa = new Set();
  for (const [i, entry] of notebook.entries()) {
    const { id } = entry;
    const slot = fish[i];
    const catchRow = river[i];
    const profile = profiles.get(id);
    const field = key => {
      assert.ok(profile.fields.has(key), `${id} missing ${key}`);
      return profile.fields.get(key)[1];
    };
    const cells = inventory.get(id);
    assert.equal(cells.length, 12, id + ' source line');
    assert.deepEqual(cells.slice(0, 10), [
      id, entry.name.vi, entry.name.en, entry.zone, entry.water, entry.legacy ?? '∅',
      slot.id, slot.soId, entry.rare ? 'có' : 'không', slot.scientificName,
    ], id + ' inventory mapping');
    assert.match(slot.scientificName, /^[A-Z][a-z]+ [a-z]+$/);
    assert.equal(catchRow.scientificName, slot.scientificName);
    const [, taxon, assessment] = cells[11].match(/\[IUCN\]\(https:\/\/www\.iucnredlist\.org\/species\/(\d+)\/(\d+)\) · \[[^\]]+\]\(https?:\/\/[^)]+\)/) || [];
    assert.ok(taxon && assessment, id + ' global and regional evidence');
    assert.ok(!iucnTaxa.has(taxon), id + ' duplicate IUCN taxon');
    iucnTaxa.add(taxon);
    assert.match(cells[10], /^(?:LC|NT|DD)$/, id + ' IUCN status');
    assert.equal(field('IUCN'), cells[10] + '. [Đánh giá toàn cầu](https://www.iucnredlist.org/species/' + taxon + '/' + assessment + ')');
    assert.equal(slot.slot, i + 1);
    assert.deepEqual(slot.name, entry.name);
    assert.deepEqual(entry.title, slot.name);
    assert.equal(slot.legacy, entry.legacy);
    assert.equal(slot.water, entry.water);
    assert.equal(slot.rare, entry.rare);
    assert.equal(catchRow.id, slot.id);
    assert.equal(catchRow.rare, entry.rare);
    assert.deepEqual(catchRow.catchRules, {
      water: entry.water, bestPeriods: entry.bestPeriods, bestWeather: entry.bestWeather,
    });
    assert.deepEqual(catchRow, RIVER_FISH[i], id + ' active catch table');
    const target = progress.get(slot.soId);
    assert.equal(target.interimId, id);
    assert.equal(target.interimFile, 'content/v2/so/ca.json');
    assert.deepEqual(target.title, slot.name);
    assert.equal(target.countsTowardProgress, true);
    assert.equal(target.unlockKind, 'fish');
    assert.equal(profile.names, entry.name.vi + ' / ' + entry.name.en);
    assert.equal(field('Mô tả VI'), entry.body.vi);
    assert.equal(field('Mô tả EN'), entry.body.en);
    assert.ok(field('Tên tra').startsWith(entry.name.vi + ', '), id + ' search names');
    assert.ok(field('Tên tra').includes(slot.scientificName), id + ' scientific name');
    assert.match(field('Định danh'), /^Đã xác minh\. /);
    assert.match(field('Định danh'), /\[CAS (\d+)\]\(https:\/\/researcharchive\.calacademy\.org\/[^)]+spid=\1\)/);
    for (const [key, citations] of Object.entries(registers)) {
      const finding = field(key);
      assert.match(finding, /^(Không thấy[. ]|Khớp một khả năng\.|Chỉ khớp tên gần\.)/u, id + ' ' + key);
      assert.doesNotMatch(finding, /\brare\b|hiếm trong (?:game|Sổ|trò chơi)|độ hiếm (?:game|trong game)/iu,
        id + ' game rarity in assessment');
      for (const [ref, type] of Object.entries(citations)) {
        assert.ok(finding.includes('[' + ref + ']') && sources.get(ref)?.[1] === type, id + ' source for ' + key);
      }
    }
    for (const [, value] of profile.fields.values()) {
      for (const [, ref] of value.matchAll(/\[([A-Z0-9]+)\]/g)) assert.ok(sources.has(ref), id + ' unknown ' + ref);
    }
    const decision = field('Câu bắt');
    assert.equal(decision, 'Đạt theo loài. Mục Sổ `' + slot.soId + '`.');
    for (const key of Object.keys(registers)) assert.ok(field(key).startsWith('Không thấy'), id + ' unresolved ' + key);
  }
  return { inventory, profiles };
}

test('all sixteen source records match the notebook, river catches and counted catalog, including both endpoints', () => {
  const { inventory } = check(dossier);
  assert.deepEqual(inventory.get('ca01').slice(5, 8), ['fish_ca_doi', 'fish_ca_doi', 'so.ca.ca01']);
  assert.deepEqual(inventory.get('ca16').slice(5, 8), ['∅', 'river_16', 'so.ca.ca16']);
});

function fishCatalog() {
  return buildSoCatalog({
    index: soIndex, rows16: content('so16/rows'), overlay: content('so16/overlay'),
    missions: content('so16/missions_src'), kites: content('so16/kites_extra'),
    art: { ...content('so16/art'), layout: content('so16/layout'), frames: content('so16/frames'), rewards: content('so16/rewards') },
  });
}

test('each river catch adds one distinct fish to the active G16 catalog', () => {
  const catalog = fishCatalog();
  let state = { entries: {} };
  for (const [i, { soId }] of RIVER_FISH.entries()) {
    const row = catalog.byId[soId];
    assert.deepEqual(row.contentRef, { file: 'content/v2/so/ca.json', entryId: ids[i] });
    assert.equal(row.progressKey, soId);
    state = confirmEntry(state, soId, { serverConfirmed: true, kind: 'catch', atMs: i });
    const { confirmed, total } = soProgress(state, catalog).pages.ca;
    assert.equal(confirmed, i + 1);
    assert.equal(total, 16);
    state = confirmEntry(state, soId, { serverConfirmed: true, kind: 'catch', atMs: i + 1 });
    assert.equal(soProgress(state, catalog).pages.ca.confirmed, confirmed, 'repeat catch ' + soId);
  }
});

test('the open journal shows the species name and description of every fish in either language', async t => {
  const { mountJournal } = await import('../../js/v2/so_view.js');
  const { createTestDocument } = await import('../../tools/qa/i1d_test_support.mjs');
  const document = createTestDocument(), previous = globalThis.document;
  globalThis.document = document;
  t.after(() => { globalThis.document = previous; });
  const catalog = fishCatalog(), host = document.createElement('main');
  document.body.append(host);
  const service = {
    enabled: true, status: 'ready', current: () => true, ready: Promise.resolve(), subscribe: () => () => {},
    content: { catalog, authored: row => notebook.find(entry => entry.id === row.interimId) },
    state: { entries: Object.fromEntries(fish.map(row => [row.soId, { state: 'confirmed' }])) },
  };
  for (const lang of ['vi', 'en']) for (const [i, row] of fish.entries()) {
    const close = mountJournal(host, { lang }, { page: 'ca', entryId: row.soId }, service);
    try {
      await new Promise(resolve => setImmediate(resolve));
      const sheet = host.querySelector('.so16-detail');
      assert.equal(sheet.querySelector('h3').textContent, row.name[lang]);
      assert.equal(sheet.querySelector('.so16-prose').textContent, notebook[i].body[lang]);
    } finally { close(); }
  }
});

test('losing an ID, duplicating an ID or joining a different catch fails the audit', () => {
  assert.throws(() => check(dossier.replace(/^\| ca16 \|.*\n/m, '')), /ca01…ca16/);
  assert.throws(() => check(dossier.replace('### ca16 ·', '### ca01 ·')), /duplicate profile ID: ca01/);
  assert.throws(() => check(dossier.replace('| river_16 | so.ca.ca16 |', '| river_15 | so.ca.ca16 |')), /ca16 inventory mapping/);
});

test('an official citation requires an edition, locator and the correct register for each fish', () => {
  const line = dossier.split('\n').find(row => row.startsWith('| [N] |'));
  for (const [column, error] of [[2, /N edition/], [3, /N locator/]]) {
    const cells = tableCells(line);
    cells[column] = '';
    assert.throws(() => check(dossier.replace(line, '| ' + cells.join(' | ') + ' |')), error);
  }
  assert.throws(() => check(dossier.replace('trang web 1–5 (60 hồ sơ)', 'mục cá (60 hồ sơ)')), /N digital page/);
  assert.throws(() => check(dossier.replace(' [N] [M]\n- **Ưu tiên', ' [UT]\n- **Ưu tiên')), /source for Sách Đỏ/);
});

test('a catch weight or a game rarity flag cannot supply the national assessment', () => {
  const stem = '- **Sách Đỏ** Không thấy.';
  assert.throws(() => check(dossier.replace(stem, '- **Sách Đỏ** rare=true.')), /ca01 Sách Đỏ/);
  assert.throws(() => check(dossier.replace(stem, stem + ' Vì rare=false.')), /game rarity in assessment/);
  assert.throws(() => check(dossier.replace('- **Định danh** Đã xác minh.', '- **Định danh** Cần định danh.')));
  assert.throws(() => check(dossier.replace('| LC | [IUCN]', '| VU | [IUCN]')), /ca01 IUCN status/);
});

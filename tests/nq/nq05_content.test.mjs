import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { scanContentPairs } from '../../tools/check_i18n_content.mjs';
import { brandHits } from '../../tools/ci_brand_grep.mjs';

const read = (path, fallback) => {
  const url = new URL('../../' + path, import.meta.url);
  return existsSync(url) ? JSON.parse(readFileSync(url, 'utf8')) : fallback;
};
const history = read('content/nq/history.json', { milestones: [] });
const plaques = read('content/nq/plaques.json', {});
const captions = read('content/nq/captions.json', {});
const fixture = read('tests/nq/nq05_source_shingles.json', { hashes: [], sources: [] });
const files = { 'content/nq/history.json': history, 'content/nq/plaques.json': plaques, 'content/nq/captions.json': captions };
const phases = ['gather', 'flag', 'speech', 'show', 'flowers', 'confetti'];
const ownerDay = '2026-11-12';
const figureNames = ['Văn Cao', 'Nguyễn Văn Linh', 'Hoàng Ngọc Phách'];
const dedication = {
  vi: 'Hơn một thế kỷ từ buổi khai giảng đầu tiên, mái trường này vẫn lặng lẽ tiễn từng lớp học trò bước vào đời. Xin gửi lời tri ân tới các thầy cô đã và đang đứng trên bục giảng, những người gieo chữ và gieo cả lòng tử tế. Mong mỗi người ghé thăm nơi đây tìm lại một góc ký ức của riêng mình. Kính chúc thầy cô và các thế hệ học sinh luôn mạnh khỏe, bình an.',
  en: 'More than a century after its first school day, this school still quietly sends each class of students out into the world. We offer our thanks to every teacher, past and present, who planted both knowledge and kindness. May everyone who visits find a corner of their own memories here. Wishing all teachers and every generation of students good health and peace.',
};
const normalizeWords = text => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
function shingles(text) {
  const words = normalizeWords(text), hashes = [];
  for (let i = 0; i + 9 <= words.length; i++) hashes.push(createHash('sha256').update(words.slice(i, i + 9).join(' ')).digest('hex').slice(0, 12));
  return hashes;
}
const copied = (text, hashes) => shingles(text).some(hash => hashes.has(hash));
function pairs(value, path = '') {
  if (!value || typeof value !== 'object') return [];
  const own = Object.hasOwn(value, 'vi') || Object.hasOwn(value, 'en') ? [{ path, value }] : [];
  return own.concat(Object.entries(value).flatMap(([key, child]) => pairs(child, path + '/' + key)));
}
const sentences = text => text.trim().split(/[.!?]+(?:\s+|$)/u).filter(Boolean);
const pair = (value, label) => {
  assert.deepEqual(Object.keys(value || {}).sort(), ['en', 'vi'], label);
  for (const language of ['vi', 'en']) assert.ok(typeof value[language] === 'string' && value[language].trim(), label + '/' + language);
};
function sources(value) {
  assert.ok(Array.isArray(value) && value.length >= 1, 'at least one source');
  for (const source of value) {
    assert.deepEqual(Object.keys(source).sort(), ['conf', 'domain', 'url']);
    const url = new URL(source.url);
    assert.equal(url.protocol, 'https:');
    assert.equal(source.domain, url.hostname.replace(/^www\./, ''));
    assert.ok(['H', 'M', 'L'].includes(source.conf));
  }
}
const find = (year, expression) => history.milestones.find(m => m.year === year && expression.test(m.text?.vi || ''));
function approvedItem(year, expression, ownerQ, conf = 'M') {
  const item = find(year, expression);
  assert.ok(item, `${year}: ${expression}`);
  assert.equal(item.conf, conf); assert.equal(item.approved, true);
  assert.equal(item.ownerOk, ownerDay); assert.equal(item.ownerQ, ownerQ);
  return item;
}

test('NQ05 history: at least 8 approved H milestones with an H source', () => {
  const n = history.milestones.filter(m => m.conf === 'H' && m.approved === true && m.sources?.some(s => s.conf === 'H')).length;
  assert.ok(n >= 8, `approved H milestones: ${n} < 8`);
});

test('NQ05 history: schema, stable ids, chronological years, own short sentences and approval evidence', () => {
  assert.equal(history.schema, 'nq.history/1');
  assert.ok(history.milestones.length >= 12 && history.milestones.length <= 16);
  const ids = new Set(); let previous = 1900;
  for (const m of history.milestones) {
    assert.match(m.id, /^m\d{4}_[a-z0-9_]+$/); assert.equal(Number(m.id.slice(1, 5)), m.year);
    assert.ok(!ids.has(m.id), m.id); ids.add(m.id);
    assert.ok(Number.isInteger(m.year) && m.year >= previous && m.year <= 2026, m.id); previous = m.year;
    if (m.yearEnd !== undefined) assert.ok(Number.isInteger(m.yearEnd) && m.yearEnd >= m.year && m.yearEnd <= 2026);
    pair(m.text, m.id); assert.ok([...m.text.vi].length <= 160, m.id);
    for (const language of ['vi', 'en']) assert.ok(sentences(m.text[language]).length >= 1 && sentences(m.text[language]).length <= 2, m.id);
    assert.ok(['H', 'M', 'L'].includes(m.conf)); assert.equal(typeof m.approved, 'boolean'); sources(m.sources);
    if (m.conf === 'H') { assert.equal(m.approved, true); assert.ok(m.sources.some(s => s.conf === 'H')); }
    else if (m.approved) { assert.equal(m.ownerOk, ownerDay); assert.match(m.ownerQ, /^5\.1[a-f]$/); }
    if ((m.year >= 2025 || /\b202[5-7]\b/.test(m.text.vi)) && /khối|xây|công trình/iu.test(m.text.vi)) {
      assert.match(m.text.vi, /dự kiến|kế hoạch|đề xuất|đang xây/iu, '2025–27 construction must retain its planning status');
      assert.match(m.text.en, /\bplanned|\bproposed|\bunder construction/i);
    }
  }
});

test('NQ05 history: eight required H facts, dates and narrowly approved Bonnal wording', () => {
  const required = [
    [1920, /15\/10\/1920/], [1945, /Cách mạng tháng Tám/], [1946, /Bình Chuẩn/], [1948, /Ngô Quyền/],
    [1972, /(?:mặt trận|lên đường|nhập ngũ)/], [2005, /15\/10\/2005.*85.*Độc lập.*hạng ba/iu],
    [2020, /19\/11\/2020.*100/], [2021, /phòng học danh nhân/iu],
  ];
  for (const [year, expression] of required) {
    const m = find(year, expression); assert.ok(m, `${year}: ${expression}`);
    assert.equal(m.conf, 'H'); assert.equal(m.approved, true); assert.ok(m.sources.some(s => s.conf === 'H'));
  }
  const opening = find(1920, /Bonnal/);
  assert.ok(opening?.text.vi.includes('một viên chức Pháp'));
  assert.equal(opening.ownerOk, ownerDay); assert.equal(opening.ownerQ, '5.1f');
  assert.doesNotMatch(opening.text.vi, /công sứ|toàn quyền|thống sứ/iu);
});

test('NQ05 history: owner-approved items 5.1a–e remain visible with their exact confidence', () => {
  approvedItem(1980, /Lao động.*hạng ba/iu, '5.1a');
  const second = approvedItem(1985, /Lao động.*hạng nhì/iu, '5.1a');
  assert.equal(second.yearEnd, 1990); assert.match(second.text.vi, /1985.*1990/);
  approvedItem(2000, /Lao động.*hạng nhất/iu, '5.1a');
  approvedItem(2005, /5\/2005.*chuẩn quốc gia/iu, '5.1b');
  approvedItem(2015, /Độc lập.*hạng nhì/iu, '5.1c');
  approvedItem(1979, /lẵng hoa.*Chủ tịch/iu, '5.1d');
  const cell = approvedItem(1929, /(?:chi bộ|chi đoàn).*thanh niên.*cộng sản/iu, '5.1e', 'L');
  assert.doesNotMatch(cell.text.vi, /đầu tiên|nhất/iu); assert.doesNotMatch(cell.text.en, /\bfirst\b/i);
});

test('NQ05 plaques: exactly three approved figure links and five keepsakes', () => {
  assert.equal(plaques.schema, 'nq.plaques/1');
  assert.deepEqual(plaques.figures?.map(f => f.name), figureNames);
  assert.equal(new Set(plaques.figures.map(f => f.id)).size, 3);
  for (const figure of plaques.figures) {
    assert.match(figure.id, /^[a-z][a-z0-9_]+$/); pair(figure.role, figure.id);
    assert.equal(sentences(figure.role.vi).length, 1); assert.equal(sentences(figure.role.en).length, 1);
    assert.match(figure.role.vi, /(?:học|dạy).*trường/iu);
    assert.equal(figure.conf, 'M'); assert.equal(figure.approved, true);
    assert.equal(figure.ownerOk, ownerDay); assert.equal(figure.ownerQ, '5.2'); sources(figure.sources);
  }
  assert.deepEqual(Object.keys(plaques.labels || {}).sort(), ['figuresTitle', 'pending', 'roomTitle', 'source', 'sourcesBoard'].sort());
  for (const [key, label] of Object.entries(plaques.labels)) pair(label, key);
  assert.deepEqual(plaques.labels.source, { vi: 'Nguồn: {domain}', en: 'Source: {domain}' });
  assert.deepEqual(plaques.cabinet?.map(k => k.id), ['drum', 'bell', 'mark_book', 'ink_pen', 'pith_helmet']);
  for (const keepsake of plaques.cabinet) { pair(keepsake.label, keepsake.id); pair(keepsake.note, keepsake.id); }
});

test('NQ05 dedication: exact owner-review text, four sentences and anonymous signature', () => {
  assert.equal(plaques.dedication?.status, 'owner_review');
  assert.deepEqual(plaques.dedication.text, dedication);
  for (const language of ['vi', 'en']) assert.equal(sentences(plaques.dedication.text[language]).length, 4);
  assert.deepEqual(plaques.dedication.signature, { vi: 'Một cựu học sinh trường Ngô Quyền', en: 'A former student of Ngô Quyền School' });
});

test('NQ05 captions: all six phases and complete short ceremony, guide, banner and prompts', () => {
  assert.equal(captions.schema, 'nq.captions/1');
  assert.deepEqual(Object.keys(captions.ceremony || {}), phases);
  const lines = (value, minimum, label) => { assert.ok(Array.isArray(value) && value.length >= minimum, label); for (const line of value) pair(line, label); };
  for (const phase of phases) lines(captions.ceremony[phase], phase === 'speech' ? 6 : 2, phase);
  assert.deepEqual(Object.keys(captions.mc || {}).sort(), ['between', 'intro', 'outro']);
  for (const [key, n] of [['intro', 3], ['between', 3], ['outro', 2]]) lines(captions.mc[key], n, key);
  lines(captions.guide, 6, 'guide'); lines(captions.banner, 2, 'banner');
  assert.deepEqual(Object.keys(captions.prompts || {}).sort(), ['board', 'flag', 'photo', 'stall', 'visit']);
  for (const [key, value] of Object.entries(captions.prompts)) pair(value, key);
  for (const { path, value } of pairs(captions)) assert.ok([...value.vi].length <= 140, path);
});

test('NQ05 copy: VI/EN audit, NFC, placeholder parity, brands, forbidden text and names', () => {
  const forbidden = /Quốc ca|hiệu ca|khẩu hiệu|Tiến quân ca|Résident|consul|logo/iu;
  const viSuperlative = /(?<!hạng )(?<![\p{L}\p{M}])nhất(?![\p{L}\p{M}])/iu;
  const enSuperlative = /\b(oldest|best|largest|biggest|greatest|first-ever)\b/i;
  const places = /Ngô Quyền|Bonnal|Bình Chuẩn|Hải Phòng|Việt Nam|Mê Linh|Nguyễn Đức Cảnh/gu;
  const honorific = /(?<![\p{L}\p{M}])(?:thầy|cô|bác|em|anh|chị)\s+([\p{L}\p{M}]+)/giu;
  const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const [file, value] of Object.entries(files)) {
    assert.deepEqual(scanContentPairs(value, { file }), [], file);
    assert.ok(pairs(value).length > 0, file);
    const textPairs = new Set();
    for (const { path, value: text } of pairs(value)) {
      pair(text, file + path); textPairs.add(path + '/vi'); textPairs.add(path + '/en');
      assert.deepEqual(placeholders(text.vi), placeholders(text.en), file + path);
      assert.doesNotMatch(text.vi, viSuperlative, file + path); assert.doesNotMatch(text.en, enSuperlative, file + path);
      for (const language of ['vi', 'en']) {
        const line = text[language], at = file + path + '/' + language;
        assert.equal(line, line.normalize('NFC'), at); assert.ok(line.isWellFormed(), at);
        assert.doesNotMatch(line, /\p{L}\?+\p{L}|\uFFFD/gu, at);
        assert.deepEqual(brandHits(line), [], at); assert.doesNotMatch(line, forbidden, at);
        for (const match of line.replace(places, 'place').matchAll(honorific)) assert.doesNotMatch(match[1], /^\p{Lu}/u, at);
      }
    }
    function strings(node, path = '') {
      if (typeof node === 'string') {
        assert.equal(node, node.normalize('NFC'), file + path);
        for (const name of figureNames) if (node.includes(name)) assert.ok(file === 'content/nq/plaques.json' && /^\/figures\/\d+\//.test(path), file + path);
        const metadata = /\/(?:schema|id|year|yearEnd|conf|url|domain|approved|ownerOk|ownerQ|status)$/.test(path);
        if (!metadata) assert.ok(textPairs.has(path) || (file === 'content/nq/plaques.json' && /^\/figures\/\d+\/name$/.test(path)), 'unpaired visible string: ' + file + path);
      } else if (node && typeof node === 'object') for (const [key, value] of Object.entries(node)) strings(value, path + '/' + key);
    }
    strings(value);
  }
});

test('NQ05 anti-copy: complete hash-only fixture with school source and no matching nine-word window', () => {
  assert.equal(fixture.schema, 'nq.shingles/1'); assert.equal(fixture.n, 9); assert.equal(fixture.hashHex, 12);
  assert.deepEqual(Object.keys(fixture).sort(), ['fetchedAt', 'hashHex', 'hashes', 'n', 'schema', 'sources']);
  assert.ok(Number.isFinite(Date.parse(fixture.fetchedAt)));
  assert.ok(fixture.sources.filter(s => s.ok).length >= 6);
  const school = fixture.sources.find(s => /vi\.wikipedia\.org\/wiki\/Tr/.test(s.url) && decodeURIComponent(s.url).includes('Ngô_Quyền'));
  assert.equal(school?.ok, true, 'Wikipedia school article fetched');
  let expectedWindows = 0;
  const sourceURLs = new Set();
  for (const source of fixture.sources) {
    assert.deepEqual(Object.keys(source).sort(), ['count', 'ok', 'status', 'url', 'words']);
    assert.equal(typeof source.ok, 'boolean'); assert.ok(Number.isInteger(source.status) && source.status >= 0 && source.status <= 599);
    assert.ok(Number.isInteger(source.words) && source.words >= 0); assert.equal(source.count, Math.max(0, source.words - 8));
    if (source.ok) { assert.ok(source.status >= 200 && source.status < 300); assert.ok(source.words >= 9); }
    else { assert.equal(source.words, 0); assert.equal(source.count, 0); }
    assert.ok(!sourceURLs.has(source.url), 'duplicate source URL'); sourceURLs.add(source.url);
    expectedWindows += source.count;
  }
  for (const record of [...history.milestones, ...(plaques.figures || [])]) for (const source of record.sources) assert.ok(sourceURLs.has(source.url), 'unfetched reference: ' + source.url);
  assert.ok(fixture.hashes.length > 0 && fixture.hashes.length <= expectedWindows);
  for (const hash of fixture.hashes) assert.match(hash, /^[a-f0-9]{12}$/);
  assert.deepEqual(fixture.hashes, [...new Set(fixture.hashes)].sort());
  const fixtureURL = new URL('./nq05_source_shingles.json', import.meta.url);
  assert.ok(readFileSync(fixtureURL).length <= 256 * 1024);
  const hashes = new Set(fixture.hashes);
  for (const [file, value] of Object.entries(files)) for (const { path, value: text } of pairs(value)) for (const language of ['vi', 'en']) {
    assert.equal(copied(text[language], hashes), false, 'nine-word overlap: ' + file + path + '/' + language);
  }
});

test('NQ05 anti-copy detector: nine shared words caught, eight not, accents and punctuation normalized', () => {
  const source = 'một hai ba bốn năm sáu bảy tám chín';
  const hashes = new Set(shingles(source));
  assert.equal(copied(source, hashes), true);
  assert.equal(copied('một hai ba bốn năm sáu bảy tám', hashes), false);
  assert.equal(copied('prefix MOT, hai ba bon nam sau bay tam chin suffix', hashes), true);
  assert.deepEqual(normalizeWords('ĐƯỜNG, trường!'), ['duong', 'truong']);
});

test('NQ05 shingle tool: import-safe normalization, HTML entities, all windows and Wikipedia REST routing', async () => {
  const tool = await import('../../tools/nq/nq05_shingles.mjs');
  const sample = 'Một HAI ba bốn năm sáu bảy tám chín mười';
  assert.equal(tool.N, 9); assert.equal(tool.HASH_HEX, 12);
  assert.deepEqual(tool.normalizeWords(sample), normalizeWords(sample));
  assert.deepEqual(tool.hashesForWords(tool.normalizeWords(sample)), shingles(sample));
  assert.equal(tool.hashesForWords(normalizeWords('một hai ba bốn năm sáu bảy tám')).length, 0);
  assert.deepEqual(tool.normalizeWords(tool.stripTags('<p>Tr&#432;&#7901;ng &agrave; &aacute; &acirc; &atilde; &#x0111;</p><script>hidden words</script><style>hidden styles</style><!--hidden-->')), ['truong', 'a', 'a', 'a', 'a', 'd']);
  const school = 'https://vi.wikipedia.org/wiki/Trường_Trung_học_phổ_thông_Ngô_Quyền,_Hải_Phòng';
  assert.equal(tool.fetchURL(school), 'https://vi.wikipedia.org/api/rest_v1/page/html/' + encodeURIComponent(decodeURIComponent(new URL(school).pathname.slice(6))));
  assert.equal(tool.fetchURL('https://haiphong.gov.vn/reference'), 'https://haiphong.gov.vn/reference');
  assert.throws(() => tool.fetchURL('http://example.org/reference'), /HTTPS/);
});

test('NQ05 sources: every milestone and figure source url is listed in SOURCES.md', () => {
  const doc = readFileSync(new URL('../../docs/nq/SOURCES.md', import.meta.url), 'utf8');
  const listedURLs = new Set([...doc.matchAll(/^\| [HM]\d+ \| ([^|]+) \|/gm)].map(match => match[1].trim()));
  const isListed = url => listedURLs.has(url) || listedURLs.has(decodeURI(url));
  for (const milestone of history.milestones) {
    assert.ok(milestone.sources?.some(source => isListed(source.url)), `${milestone.id}: needs at least one source listed in SOURCES.md`);
  }
  const urls = [...history.milestones, ...(plaques.figures || [])].flatMap(item => (item.sources || []).map(s => s.url));
  assert.ok(urls.length > 0);
  for (const url of urls) assert.ok(isListed(url), 'missing in SOURCES.md: ' + url);
});

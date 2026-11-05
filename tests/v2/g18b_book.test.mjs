import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bookModel, lockedSentence } from '../../js/v2/story_book.js';
import { loadV2Story } from '../../js/v2/story_content.js';
import { LEGACY_SIDE_ARC } from '../../js/shared/v2/story/side_arcs.js';
import { chapterGates } from '../../js/shared/v2/story/gates.js';

const read = path => JSON.parse(fs.readFileSync(new URL('../../' + path.replace(/^\.\//, ''), import.meta.url), 'utf8'));
const content = Object.fromEntries(['main', 'side', 'daily'].map(n => [n, read(`content/dot3q/${n}.json`)]));
const { chapters, sides, tables } = await loadV2Story({ content, fetchJson: async path => read(path) });
const catalog = ['main', 'side', 'daily'].flatMap(k => content[k].quests);
const unknown = { origin: 'tho_cang', chaptersDone: [], ranks: null, relLevels: null, qualityShifts: null, owns: null, reputation: null, shopLevel: null };
const gates = chapterGates(chapters, sides, unknown, tables);
const model = extra => bookModel({ catalog, chapters, sides, gates, origin: 'tho_cang', gameHour: 10, ...extra });

test('notebook has Chương, 40 Truyện phụ plus Linh arc, and Việc phố hôm nay; only the chosen ch0', () => {
  const book = model();
  assert.deepEqual(book.sections.map(s => s.title), ['Chương', 'Truyện phụ', 'Việc phố hôm nay']);
  assert.deepEqual(book.sections[0].items.map(c => c.id), ['ch0_tho_cang', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6']);
  assert.equal(book.sections[1].items.length, 41);
  assert.equal(book.sections[2].items.length, 60);
  assert.ok(book.sections[2].items.every(q => q.id.startsWith('v2vp.')));
  assert.equal(book.dailyLimit, 3);
  const en = model({ lang: 'en' }); assert.deepEqual(en.sections.map(s => s.title), ['Chapters', 'Side stories', 'Street work today']);
  assert.equal(en.sections[0].items[0].title, chapters.find(c => c.id === 'ch0_tho_cang').title.en);
});

test('Tuần đầu với Linh holds precisely the unchanged eighteen story.N.M ids, versions, states and claims', () => {
  const statuses = ['active', 'done', 'claimed'];
  const progress = LEGACY_SIDE_ARC.quests.map((id, i) => { const q = catalog.find(q => q.id === id); return { questId: id, version: q.version, status: statuses[i % 3], claimedAt: i % 3 === 2 ? 100 : null, cycle: 'once', choices: { definition: q } }; });
  const arc = model({ progress }).sections[1].items.find(row => row.id === 's_tuan_dau_linh');
  assert.equal(arc.title, 'Tuần đầu với Linh');
  assert.deepEqual(arc.quests.map(q => q.id), Array.from({ length: 6 }, (_, n) => [1, 2, 3].map(s => `story.${n + 1}.${s}`)).flat());
  arc.quests.forEach((item, i) => { assert.equal(item.status, progress[i].status); assert.equal(item.version, progress[i].version); assert.equal(item.progress.claimedAt, progress[i].claimedAt); assert.equal(item.definition, progress[i].choices.definition); });
});

test('locked chapters carry one sentence from every raw requirement, not just a colour', () => {
  const rows = model().sections[0].items;
  assert.equal(rows[0].state, 'available');
  const expected = {
    ch1: 'Cần hoàn thành chương 0.',
    ch2: 'Cần bậc Thợ ở một nghề.',
    ch3: 'Cần có 3 người ở mức Quen và hoàn thành 10 ca chất lượng từ 1,0.',
    ch5: 'Cần bậc Thợ cả ở một nghề và (có xe đẩy hoặc có sạp chợ).',
    ch6: 'Cần đạt 1.000 điểm danh tiếng và cửa hàng từ cấp 2.',
  };
  for (const row of rows.slice(1)) {
    assert.equal(row.state, 'locked'); assert.equal(row.label, 'Chưa mở');
    assert.equal(row.lockedSentence, lockedSentence(chapters.find(c => c.id === row.id).requires));
    if (expected[row.id]) assert.equal(row.lockedSentence, expected[row.id]);
    assert.equal((row.lockedSentence.match(/\.$/g) ?? []).length, 1);
  }
  const ch4 = rows.find(c => c.id === 'ch4');
  for (const word of ['Thợ cả', 'Thợ', 'Cảng', 'Ẩm thực', 'Vận tải', 'Dịch vụ']) assert.ok(ch4.lockedSentence.includes(word));
  assert.equal((ch4.lockedSentence.match(/ hoặc /g) ?? []).length, 6);
});

test('chapters reflect active/done progress and solo pure gates, even when a claimed definition is absent from online catalog', () => {
  const raw = chapters.find(c => c.id === 'ch0_tho_cang');
  const progress = raw.scenes.map((s, i) => { const q = catalog.find(q => q.id === `v2story.${s.id}`); return { questId: q.id, version: q.version, status: i === 0 ? 'active' : 'claimed', cycle: 'once', choices: { definition: q } }; });
  assert.equal(model({ progress }).sections[0].items[0].state, 'active');
  progress[0].status = 'claimed';
  const book = model({ progress, catalog: catalog.filter(q => !progress.some(p => p.questId === q.id)), gates: chapterGates(chapters, sides, { ...unknown, chaptersDone: ['ch0_tho_cang'] }, tables) });
  assert.equal(book.sections[0].items[0].state, 'done'); assert.equal(book.sections[0].items[1].state, 'available');
});

test('no section contains old daily talk quests; three active tasks have readable limits, explicit time and money formatting', () => {
  const daily = catalog.filter(q => q.id.startsWith('v2vp.'));
  const progress = daily.slice(0, 3).map(q => ({ questId: q.id, version: q.version, status: 'active', cycle: '2026-11-05', choices: { definition: q } }));
  const book = model({ progress });
  const ids = book.sections.flatMap(s => s.items.flatMap(i => i.quests ?? [i])).map(q => q.id);
  assert.equal(ids.some(id => id.startsWith('daily.')), false);
  assert.equal(book.activeDailyCount, 3); assert.equal(book.dailyLimitText, 'Tối đa 3 việc đang làm.');
  for (const q of book.sections[2].items) { assert.match(q.hoursLabel, /giờ phố/); assert.match(q.durationLabel, /phút thật/); }
  const legacy = structuredClone(catalog.find(q => q.id === 'story.1.1')); legacy.rewards.money = 128500;
  const arc = model({ catalog: [legacy] }).sections[1].items.find(i => i.id === 's_tuan_dau_linh');
  assert.equal(arc.quests[0].moneyLabel, '128.500 đ');
});

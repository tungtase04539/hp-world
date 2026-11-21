import { eligible, dialogueNodeAllowed } from '../shared/quest3.js';
import { story2Flags } from '../shared/story2.js';
import { createStoryPresence, storyTargets } from '../shared/story3.js';
import { questNpcPublicPoints } from '../quest_mapbridge.js';
import { LEGACY_SIDE_ARC } from '../shared/v2/story/side_arcs.js';
import { chapterQuestId, sideQuestId, GROUP_IDS } from '../shared/v2/story/ids.js';
import { vnDay } from '../shared/v2/clock.js';
import { resolveStoryNpcTarget } from '../shared/v2/story/npc_targets.js';
import { chapterDefinition, chapterStep, firstMeal, firstMealMenu, helperForOption, legacyReceiptStep, pendingChapterClaim, preferredHelper } from '../shared/v2/story/chapter_facts.js';
import { contentTable, contentText, setUiText, uiFormat, uiPlain } from '../shared/ui_text.js';
import actionCopy from '../../content/v2/story/unlock_copy.json' with { type: 'json' };
import regionRegistry from '../../content/v2/zones_ext.json' with { type: 'json' };
import npcIndex from '../../content/v2/npc_index.json' with { type: 'json' };
import recipes from '../../content/v2/recipes.json' with {type: 'json'};
import foodTable from '../../content/v2/foods.json' with { type: 'json' };

import ch0_sinh_vien from '../../content/v2/story/ch0_sinh_vien.json' with {type: 'json'};
import ch0_dan_chai from '../../content/v2/story/ch0_dan_chai.json' with {type: 'json'};
import ch0_van_phong from '../../content/v2/story/ch0_van_phong.json' with {type: 'json'};
import ch0_tho_cang from '../../content/v2/story/ch0_tho_cang.json' with {type: 'json'};
import ch0_bep_que from '../../content/v2/story/ch0_bep_que.json' with {type: 'json'};
import ch0_tai_xe from '../../content/v2/story/ch0_tai_xe.json' with {type: 'json'};
import ch1 from '../../content/v2/story/ch1.json' with {type: 'json'};
import ch2 from '../../content/v2/story/ch2.json' with {type: 'json'};
import ch3 from '../../content/v2/story/ch3.json' with {type: 'json'};
import ch4 from '../../content/v2/story/ch4.json' with {type: 'json'};
import ch5 from '../../content/v2/story/ch5.json' with {type: 'json'};
import ch6 from '../../content/v2/story/ch6.json' with {type: 'json'};
import placeTable from '../../content/v2/places.json' with {type: 'json'};

const unlockCopy = contentTable(actionCopy, 'content/v2/story/unlock_copy.json');
const actions = unlockCopy.actions;
const regions = contentTable(regionRegistry, 'content/v2/zones_ext.json');
const people = contentTable(npcIndex, 'content/v2/npc_index.json');
const breakfastMenu = firstMealMenu(recipes);
const foods = contentTable(foodTable, 'content/v2/foods.json');
const placeNames = contentTable(placeTable, 'content/v2/places.json');
const chapterSources = [
  contentTable(ch0_sinh_vien, 'content/v2/story/ch0_sinh_vien.json'),
  contentTable(ch0_dan_chai, 'content/v2/story/ch0_dan_chai.json'),
  contentTable(ch0_van_phong, 'content/v2/story/ch0_van_phong.json'),
  contentTable(ch0_tho_cang, 'content/v2/story/ch0_tho_cang.json'),
  contentTable(ch0_bep_que, 'content/v2/story/ch0_bep_que.json'),
  contentTable(ch0_tai_xe, 'content/v2/story/ch0_tai_xe.json'),
  contentTable(ch1, 'content/v2/story/ch1.json'),
  contentTable(ch2, 'content/v2/story/ch2.json'),
  contentTable(ch3, 'content/v2/story/ch3.json'),
  contentTable(ch4, 'content/v2/story/ch4.json'),
  contentTable(ch5, 'content/v2/story/ch5.json'),
  contentTable(ch6, 'content/v2/story/ch6.json'),
];
const chapterForScene = new Map(chapterSources.flatMap(c => c.scenes.map(s => [chapterQuestId(s.id), c])));
const sourceWords = new WeakMap();
function chapterWords(chapter) {
  if (sourceWords.has(chapter)) return sourceWords.get(chapter);
  const words = new Map(), locations = new Map(), ids = new Map();
  function index(node) {
    if (!node || typeof node !== 'object') return;
    if (node.vi && typeof node.vi === 'string') words.set(node.vi, node);
    if (typeof node.near === 'string') locations.set(node.near, node);
    if (typeof node.id === 'string') ids.set(node.id, node);
    Object.values(node).forEach(index);
  }
  index(unlockCopy.generated);
  index(chapter);
  for (const person of people.rows) words.set(person.name.vi, person.name);
  const result = {words, locations, ids};
  sourceWords.set(chapter, result);
  return result;
}
const contentLabel = (table, key, language) => el => setUiText(el, contentText(table, key, language));
const formattedLabel = (table, key, language, values) => el => setUiText(el, uiFormat(contentText(table, key, language), values));

// Pinned dialogue is identified by its authored words or stable content ID.
// Only rows registered at their JSON import supply text to the DOM.
function chapterLabel(chapter, record, key, language) {
  const value = record[key], {words, locations, ids} = chapterWords(chapter);
  const source = words.get(value?.vi);
  if (source && source.en === value.en) return contentLabel(source, language);
  if (key === 'text' && ['goto', 'consume', 'photo'].includes(record.kind)) {
    const near = locations.get(value?.vi?.split(': ').at(-1));
    if (near) return formattedLabel(unlockCopy.targets, record.kind, language, {name: contentText(near, 'near')});
  }
  const item = ids.get(record.id);
  if (item?.vi) return contentLabel(item, language);
  if (item?.text) return contentLabel(item, 'text', language);
  if (item?.title) return contentLabel(item, 'title', language);
  return contentLabel(unlockCopy.generated, 'continue', language);
}

const tr = (lang, vi, en) => lang === 'en' ? en : vi;
const text = (value, lang) => typeof value === 'string' ? value : value?.[lang] ?? value?.vi ?? '';
const money = value => new Intl.NumberFormat('vi-VN').format(value) + ' đ';
const rankWords = { hoc_viec: ['Học việc', 'Apprentice'], tho: ['Thợ', 'Worker'], tho_ca: ['Thợ cả', 'Senior worker'], chu: ['Chủ', 'Owner'] };
const groupWords = { port: ['Cảng', 'Port'], food: ['Ẩm thực', 'Food'], transport: ['Vận tải', 'Transport'], service: ['Dịch vụ', 'Service'] };
const relationWords = { la: ['Lạ', 'Stranger'], biet_mat: ['Biết mặt', 'Recognised'], quen: ['Quen', 'Acquainted'], than: ['Thân', 'Close'], tri_ky: ['Tri kỷ', 'Trusted'] };
const word = (map, key, lang) => map[key]?.[lang === 'en' ? 1 : 0] ?? '';
function requirementWords(req, lang) {
  const en = lang === 'en', join = en ? ' and ' : ' và ';
  switch (req.kind) {
    case 'chapter_done': return en ? `complete chapter ${req.id.replace(/^ch/, '')}` : `hoàn thành chương ${req.id.replace(/^ch/, '')}`;
    case 'rank': return (en ? `${word(rankWords, req.rank, lang)} rank ` : `bậc ${word(rankWords, req.rank, lang)} `) +
      (req.groups ? (en ? 'in each group ' : 'ở mỗi nhóm ') + req.groups.map(g => word(groupWords, GROUP_IDS[g] ?? g, lang)).join(join) : en ? 'in one job' : 'ở một nghề');
    case 'rel_count': return en ? `${req.count} people at ${word(relationWords, req.level, lang)} level` : `có ${req.count} người ở mức ${word(relationWords, req.level, lang)}`;
    case 'rel': return en ? `${word(relationWords, req.level, lang)} level with the story giver` : `đạt mức ${word(relationWords, req.level, lang)} với người giao truyện`;
    case 'quality_shifts': return en ? `${req.count} completed shifts with quality at least ${req.min.toFixed(1)}` : `hoàn thành ${req.count} ca chất lượng từ ${req.min.toFixed(1).replace('.', ',')}`;
    case 'owns': return (en ? 'have ' : 'có ') + ({ room: ['phòng trọ', 'a room'], cart: ['xe đẩy', 'a cart'], stall: ['sạp chợ', 'a market stall'], front: ['mặt tiền', 'a street front'], vehicle: ['xe', 'a vehicle'] }[req.what]?.[en ? 1 : 0] ?? tr(lang, 'chỗ làm ăn', 'a venue'));
    case 'reputation': return en ? `at least ${new Intl.NumberFormat('en-US').format(req.min)} reputation points` : `đạt ${new Intl.NumberFormat('vi-VN').format(req.min)} điểm danh tiếng`;
    case 'shop_level': return en ? `a shop at level ${req.min} or above` : `cửa hàng từ cấp ${req.min}`;
    case 'any': {
      const pairs = req.of.filter(child => child.kind === 'rank' && child.groups?.length === 2), rest = req.of.filter(child => !pairs.includes(child));
      const parts = pairs.length > 2 ? [...rest, { kind: 'rank_pairs', rank: pairs[0].rank }] : req.of;
      return parts.map(child => child.kind === 'rank_pairs' ? (en ? `${word(rankWords, child.rank, lang)} rank in any two groups` : `bậc ${word(rankWords, child.rank, lang)} ở hai nhóm nghề bất kỳ`) : requirementWords(child, lang)).join(en ? ' or ' : pairs.length > 2 ? ', hoặc ' : ' hoặc ');
    }
    default: return tr(lang, 'đáp ứng điều kiện của câu chuyện', 'meet the story requirements');
  }
}
export function lockedSentence(requires = [], lang = 'vi') {
  if (!requires.length) return '';
  return tr(lang, 'Cần ', 'Requires ') + requires.map(req => {
    const words = requirementWords(req, lang);
    return req.kind === 'any' && requires.length > 1 ? `(${words})` : words;
  }).join(tr(lang, ' và ', ' and ')) + '.';
}
const stateLabel = (state, lang) => ({ done: tr(lang, 'Đã xong', 'Complete'), claimed: tr(lang, 'Đã nhận', 'Claimed'), active: tr(lang, 'Đang làm', 'In progress'), available: tr(lang, 'Có thể bắt đầu', 'Available'), locked: tr(lang, 'Chưa mở', 'Locked') }[state] ?? tr(lang, 'Chưa mở', 'Locked'));
const hourLabel = range => range.map(n => String(n).padStart(2, '0') + ':00').join('–');

export function bookModel({ catalog = [], progress = [], chapters = [], sides = [], gates = {}, origin, lang = 'vi', gameHour, today } = {}) {
  const ps = (Array.isArray(progress) ? progress : Object.values(progress)).filter(p => !today || p.status === 'active' || p.status === 'done' || p.choices?.definition?.repeat?.mode !== 'daily' || p.cycle === today);
  const definitions = new Map(catalog.map(q => [q.id, q]));
  for (const p of ps) if (p.choices?.definition && !definitions.has(p.questId)) definitions.set(p.questId, p.choices.definition);
  const doneQuests = ps.filter(p => ['done', 'claimed'].includes(p.status) && !pendingChapterClaim(p)).map(p => p.questId);
  const eligibility = { age: 18, doneQuests, v2Origin: origin, v2Gates: gates, flags: story2Flags(ps) };
  const item = (id, source, gate = true, reason = '') => {
    const p = ps.filter(p => p.questId === id).at(-1), q = definitions.get(id);
    const status = pendingChapterClaim(p) ? 'active' : p?.status ?? (gate && q && eligible(q, eligibility, { gameHour }) ? 'available' : 'locked');
    const hours = q?.requires?.hourRange;
    return { id, version: p?.version ?? q?.version ?? null, title: text(q?.title ?? source?.title, lang), status,
      label: stateLabel(status, lang), locked: status === 'locked', lockedSentence: status === 'locked' ? reason || (hours ? tr(lang, 'Mở ', 'Open ') + hourLabel(hours) + tr(lang, ' giờ phố.', ' city time.') : tr(lang, 'Cần hoàn thành cảnh trước.', 'Complete the previous scene.')) : '',
      moneyLabel: q?.rewards?.money ? money(q.rewards.money) : '',
      durationLabel: q?.v2?.pay ? `${new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN').format(q.v2.pay.payMinutes)} ${tr(lang, 'phút thật', 'real minutes')}` : '',
      hoursLabel: hours ? tr(lang, 'Mở ', 'Open ') + hourLabel(hours) + tr(lang, ' giờ phố', ' city time') : '',
      definition: q ?? null, progress: p ?? null };
  };
  const group = (raw, ids, gate) => {
    const sentence = lockedSentence(raw.requires, lang), quests = ids.map((id, i) => item(id, raw.scenes?.[i], gate, !gate ? sentence : ''));
    const state = quests.length && quests.every(q => ['done', 'claimed'].includes(q.status)) ? 'done' : quests.some(q => ['active', 'done', 'claimed'].includes(q.status)) ? 'active' : gate ? 'available' : 'locked';
    return { id: raw.id, title: text(raw.title, lang), state, label: stateLabel(state, lang), lockedSentence: state === 'locked' ? sentence : '', quests };
  };
  const chapterRows = chapters.filter(c => c.origin ? c.origin === origin : c.chapter >= 1 && c.chapter <= 6).map(raw =>
    group(raw, raw.scenes.map(scene => chapterQuestId(scene.id)), Object.hasOwn(gates, raw.id) ? gates[raw.id] === true : raw.requires.length === 0));
  const sideRows = sides.map(raw => group(raw, raw.scenes.map(scene => sideQuestId(scene.id)), gates[raw.id] === true));
  sideRows.push(group({ ...LEGACY_SIDE_ARC, requires: [] }, LEGACY_SIDE_ARC.quests, true));
  const daily = [...definitions.values()].filter(q => q.kind === 'daily' && /^v2vp\./.test(q.id)).map(q => item(q.id, q));
  const activeDailyCount = ps.filter(p => p.status === 'active' && (p.choices?.definition?.kind === 'daily' || /^(v2vp|daily)\./.test(p.questId))).length;
  return { sections: [
    { id: 'chapters', title: tr(lang, 'Chương', 'Chapters'), items: chapterRows },
    { id: 'sides', title: tr(lang, 'Truyện phụ', 'Side stories'), items: sideRows },
    { id: 'daily', title: tr(lang, 'Việc phố hôm nay', 'Street work today'), items: daily },
  ], activeDailyCount, dailyLimit: 3, dailyLimitText: tr(lang, 'Tối đa 3 việc đang làm.', 'At most 3 active tasks.') };
}

/** Display copy only: chapter metadata never grants access, progress or rewards. */
export function chapterUnlockNotice(chapter, copy, places, lang = 'vi', chapterZones = []) {
  return {
    title: tr(lang, 'Chương này mở ra', 'This chapter opens up'),
    zones: chapter?.id === 'ch6' ? regions.zones.filter(row => Array.isArray(chapterZones) && chapterZones.includes(row.id))
      .map(row => ({id: row.id, label: uiPlain(contentText(row, 'name', lang))})) : (chapter?.unlocks?.zones ?? []).map(id => ({ id,
      label: text(places?.zones?.find(zone => zone.id === id)?.name, lang) || id,
      ...(copy?.zones?.[id]?.landmark ? { landmark: copy.zones[id].landmark } : {}) })),
    systems: (chapter?.unlocks?.systems ?? []).map(id => ({ id, label: text(copy?.systems?.[id], lang) || id })),
  };
}

const node = (tag, parent, value, cls) => { const el = document.createElement(tag); if (typeof value === 'function') value(el); else if (value != null) el.textContent = value; if (cls) el.className = cls; parent?.append(el); return el; };
const button = (parent, label, run) => { const el = node('button', parent, label, 'pc-btn'); el.type = 'button'; el.onclick = run; return el; };
function shell(host, id) {
  if (!document.getElementById('g18b-origin-style')) { const css = node('link'); css.id = 'g18b-origin-style'; css.rel = 'stylesheet'; css.href = new URL('../../css/v2/origin.css', import.meta.url).href; document.head.append(css); }
  const el = node('section', host, null, 'pc-kit pc-panel v2-story-book'); el.id = id; el.hidden = true; el.setAttribute('role', 'dialog');
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click', 'wheel']) el.addEventListener(type, e => e.stopPropagation());
  return el;
}
export function createStoryBook({ host, lang = 'vi', onClose = () => {}, onOpen }) {
  const el = shell(host, 'v2-story-book'); let input, language = lang;
  const close = () => { el.hidden = true; onClose(); };
  function render(data = input) {
    if (!data) return; input = data;
    const expanded = new Set([...el.querySelectorAll('details[open]')].map(d => d.dataset.group));
    el.replaceChildren();
    node('h2', el, tr(language, 'Sổ truyện', 'Story notebook')); button(el, tr(language, 'Đóng', 'Close'), close);
    const model = bookModel({ ...data, lang: language, today: data.today ?? vnDay(Date.now()) });
    const renderQuest = (parent, quest, daily = false, groupReason = '') => {
      const row = node('article', parent); row.dataset.questId = quest.id; row.dataset.status = quest.status;
      const chapter = chapterForScene.get(quest.id);
      const scene = chapter?.scenes.find(s => chapterQuestId(s.id) === quest.id);
      node('h4', row, scene ? contentLabel(scene, 'title', language) : quest.title);
      node('p', row, quest.label);
      for (const value of [quest.lockedSentence !== groupReason ? quest.lockedSentence : '', quest.moneyLabel, quest.durationLabel, quest.hoursLabel]) if (value) node('p', row, value);
      if (quest.definition && !quest.locked) {
        const open = button(row, tr(language, 'Mở cảnh', 'Open scene'), () => onOpen(quest.id));
        if (daily && quest.status === 'available' && model.activeDailyCount >= model.dailyLimit) {
          open.disabled = true; node('p', row, tr(language, 'Hoàn tất một việc đang làm để nhận việc mới.', 'Finish an active task before taking another.'));
        }
      }
    };
    for (const section of model.sections) {
      const part = node('section', el); part.dataset.section = section.id; node('h3', part, section.title);
      if (section.id === 'daily') { node('p', part, `${model.activeDailyCount} / ${model.dailyLimit} · ${model.dailyLimitText}`); section.items.forEach(q => renderQuest(part, q, true)); }
      else for (const item of section.items) {
        const details = node('details', part); details.dataset.group = item.id; details.open = expanded.has(item.id);
        const chapter = section.id === 'chapters' && chapterSources.find(c => c.id === item.id);
        const summary = node('summary', details);
        node('span', summary, chapter ? contentLabel(chapter, 'title', language) : item.title);
        node('span', summary, ' · ' + item.label);
        if (item.lockedSentence) node('span', summary, item.lockedSentence, 'v2-story-lock');
        item.quests.forEach(q => renderQuest(details, q, false, item.lockedSentence));
      }
    }
  }
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  return { render, show() { el.hidden = false; el.querySelector('button')?.focus(); }, hide() { el.hidden = true; }, setLanguage(value) { language = value; render(); }, destroy() { el.remove(); }, get element() { return el; } };
}

/** A thin view over the SAME quest3 actions. The legacy story UI's eligibility
 * selector and kind filter do not understand v2; definitions/versions/rewards
 * are never rewritten to work around that filter. Unknown world points close. */
export function createV2StoryView({ ctx, host, solo, qnet, catalog, progress, origin, receive, refresh, lang }) {
  const el = shell(host, 'v2-story-scene'); let selected, busy = null, message = '', controls = [];
  let disposed = false, generation = 0;
  const landmarks = Object.fromEntries(ctx.signs.map(s => [s.lm.id, s.lm]));
  const noticedChapters = new Set(); let unlockNotice, unlockContent, offPhone;
  const canPresent = scene => !disposed && !el.hidden && scene === generation;
  const invalidatePresentation = () => { generation++; offPhone?.(); offPhone = null; busy = null; message = ''; unlockNotice = null; controls = []; };
  const authorityZones = () => qnet ? qnet.state?.()?.v2ChapterZones : origin()?.chapterZones?.();
  async function noticeChapter(q, scene, zones = authorityZones()) {
    if (!canPresent(scene)) return;
    const chapter = ctx.v2StoryData?.chapters?.find(row => row.scenes.some(scene => chapterQuestId(scene.id) === q.id));
    if (!chapter || noticedChapters.has(chapter.id)) return;
    const statuses = new Map(progress().map(p => [p.questId, p.status]));
    const released = chapter.id === 'ch6' && Array.isArray(zones) && zones.length > 0;
    if (!canPresent(scene) || !released && !chapter.scenes.every(scene => ['done', 'claimed'].includes(statuses.get(chapterQuestId(scene.id))))) return;
    noticedChapters.add(chapter.id);
    // Optional display assets cannot turn a successful claim into a failure.
    // Cache data for the live view; only this selection may present its notice.
    const read = async path => {
      if (disposed) return {};
      try {
        const response = await fetch(new URL(path, import.meta.url), { signal: AbortSignal.timeout(5000) });
        if (disposed || !response.ok) return {};
        const data = await response.json();
        if (disposed) return {};
        return data;
      } catch { return {}; }
    };
    const [rawCopy, rawPlaces] = await (unlockContent ??= Promise.all([
      read('../../content/v2/story/unlock_copy.json'), read('../../content/v2/places.json'),
    ]));
    if (!canPresent(scene)) return;
    unlockNotice = { chapter, copy: rawCopy, places: rawPlaces, zones, fresh: true };
  }
  const npcs = ctx.quest3Content.npcs?.npcs ?? [], points = questNpcPublicPoints(npcs, landmarks);
  const canonical = target => typeof target?.npcId === 'string' && target.npcId.startsWith('npc.');
  let frame, availability;
  const readSnapshot = () => { try { return ctx.npc80?.snapshot?.() ?? null; } catch { return null; } };
  // The owner starts/replaces/disposes NPC80 independently of this view. Read
  // the current service once per operation, sharing it with nested presence/UI.
  const withSnapshot = (run, snapshot) => {
    if (disposed) return;
    if (frame) return run();
    frame = { snapshot: snapshot === undefined ? readSnapshot() : snapshot };
    try { return run(); } finally { frame = null; }
  };
  const position = target => canonical(target) ? resolveStoryNpcTarget(target, { snapshot: frame?.snapshot ?? null })
    : target?.npcId ? points[target.npcId] : landmarks[target?.landmarkId];
  const point = target => { const p = position(target); return canonical(target) && !p?.talkable ? null : p; };
  const presence = createStoryPresence({ resolveTarget: point });
  const npcOpen = id => {
    if (canonical({ npcId: id })) return !!point({ npcId: id });
    const row = npcs.find(n => n.id === id), hour = ctx.dayNight.hours;
    return !!row && (row.hourRanges ?? [row.hours]).filter(Boolean).some(([a, b]) => a < b ? hour >= a && hour < b : hour >= a || hour < b);
  };
  const state = () => progress().filter(p => p.questId === selected && (p.status === 'active' || p.status === 'done' || p.choices?.definition?.repeat?.mode !== 'daily' || p.cycle === vnDay(Date.now()))).at(-1);
  const definition = () => chapterDefinition(state()?.choices?.definition ?? catalog().find(q => q.id === selected));
  const context = () => ({ gameHour: Math.floor(ctx.dayNight.hours), position: ctx.pState.pos, presence, resolveTarget: position, npcOpen, dialogues: ctx.quest3Content.dialogues?.dialogues ?? [] });
  const close = () => { if (disposed || el.hidden) return; hide(); refresh(); };
  const gated = (label, kind, q, target, optionId, dwell = false) => {
    const scene = generation;
    const control = button(el, label, () => { if (canPresent(scene) && !control.disabled) return act(kind, q, optionId, scene); });
    controls.push({ control, target, dwell, schedule: ['start', 'choice', 'talk'].includes(kind) }); return control;
  };
  async function act(kind, q, optionId, scene) {
    if (!canPresent(scene) || busy) return;
    const snapshot = readSnapshot(), operation = {}; busy = operation; message = ''; withSnapshot(tick, snapshot);
    try {
      let zones;
      if (qnet) {
        if (kind === 'hire' || kind === 'meal') {
          const request = kind === 'hire' ? {path: '/v1/origin/helper', body: {optionId}}
            : {path: '/v1/origin/meal', body: {questId: q.id, foodId: optionId}};
          const result = await ctx.i1Client?.ports?.request({method: 'POST', ...request});
          if (disposed) return;
          if (!result?.ok) throw new Error(result?.error ?? 'quest_unavailable');
        }
        const result = await withSnapshot(() => ['hire', 'meal', 'refresh'].includes(kind) ? qnet.sync()
          : qnet.intent({ kind, targetId: q.id, ...(optionId ? { optionId } : {}) }), snapshot);
        if (disposed) return;
        if (!result?.ok) throw new Error('quest_unavailable');
        zones = result.data?.v2ChapterZones;
        const content = await withSnapshot(() => qnet.catalog(), snapshot);
        if (disposed) return;
        // A live view can reconcile an acknowledged action even while hidden
        // or on another scene. Presentation still belongs to its generation.
        withSnapshot(() => receive({ ...result.data, ...(content?.ok ? { catalog: content.data.quests } : {}) }), snapshot);
      } else {
        withSnapshot(() => {
          const c = context();
          if (kind === 'start' && (!presence.verify(c.position, q.giver) || q.giver?.npcId && !npcOpen(q.giver.npcId))) throw new Error('location_or_schedule');
          const result = kind === 'hire' ? origin()?.hireHelper(optionId) : kind === 'meal' ? origin()?.eatMeal(q.id, optionId, c) : kind === 'refresh' ? {ok: true}
            : kind === 'start' ? solo.startQuest(q, c) : kind === 'claim' ? solo.claimQuest(q) : solo.performStory(q, { kind, optionId }, c);
          if (!result?.ok) throw new Error(result?.code ?? result?.reason ?? 'quest_unavailable');
          if (disposed) return;
          const service = origin();
          if (!disposed) service?.advanceFacts([q]);
        }, snapshot);
      }
      if (kind === 'claim' && canPresent(scene)) {
        await noticeChapter(q, scene, zones);
        if (!canPresent(scene)) return;
      }
    } catch (error) {
      if (canPresent(scene)) message = kind === 'hire' && ['helper_unavailable', 'helper_not_tri_ky', 'helper_limit'].includes(error.message)
        ? contentLabel(actions, error.message, lang())
        : tr(lang(), 'Chưa thể tiếp tục bước này. Kiểm tra chỗ hẹn và điều kiện trong sổ nhé.', 'This step is not ready. Check its meeting point and notebook requirements.');
    }
    finally {
      if (!disposed) withSnapshot(() => {
        if (busy === operation) { busy = null; if (canPresent(scene)) render(); }
        // Refresh shared notebook/progress consumers while live, even if this
        // action's scene is gone. It cannot clear another operation's busy state.
        if (!disposed) refresh();
      }, snapshot);
    }
  }
  function render() {
    if (disposed || el.hidden || !selected) return;
    return withSnapshot(renderFrame);
  }
  function chapterActions(q, p, step, language, scene) {
    if (!chapterStep(q, step.id)) return false;
    const label = key => contentLabel(actions, key, language);
    const phone = (key, app) => button(el, label(key), async () => {
      if (!canPresent(scene)) return;
      const {openPhone, onPhone} = await import('../phone/registry.js');
      if (!canPresent(scene)) return;
      offPhone?.();
      offPhone = onPhone('close', () => {
        offPhone?.(); offPhone = null;
        if (canPresent(scene)) void act('refresh', q, undefined, scene);
      });
      openPhone(app);
    });
    if (step.kind === 'v2_bus') node('p', el, label('landmarks'));
    else if (firstMeal(q, step)) {
      for (const {foodId, price} of breakfastMenu) {
        const food = foods.rows.find(row => row.id === foodId);
        const amount = Intl.NumberFormat(language === 'en' ? 'en-US' : 'vi-VN').format(price);
        gated(formattedLabel(actions, 'meal', language, {name: contentText(food, 'name', language), price: amount}), 'meal', q, step.target, foodId);
      }
    } else if (step.fact.what === 'rented_room') phone('room', 'house');
    else if (step.fact.what === 'shop_helper') {
      node('p', el, label('helper'));
      phone('shop', 'shop4');
      for (const id of Object.keys(q.v2.effects)) {
        const candidate = helperForOption(q, id);
        const person = people.rows.find(row => row.id === candidate);
        if (!person) continue;
        const name = contentText(person, 'name', language);
        if (candidate === preferredHelper(q, p)) node('p', el, formattedLabel(actions, 'preferred', language, {name}));
        button(el, formattedLabel(actions, 'invite', language, {name}), () => act('hire', q, id, scene));
      }
    } else {
      const shift = step.fact.chapterShift;
      const facts = qnet ? qnet.state?.()?.v2Facts : origin()?.facts?.();
      if (shift === 'owned_vehicle' && facts?.owns?.vehicle !== true) phone('fleet', 'fleet');
      else phone(shift, 'jobs4');
    }
    button(el, label('refresh'), () => act('refresh', q, undefined, scene));
    return true;
  }
  function meetingLine(target, language, mentor = false) {
    if (!target || point(target)) return;
    if (canonical(target)) {
      const p = position(target);
      node('p', el, p?.activity === 'sleep'
        ? tr(language, 'Người hẹn đang ngủ. Hãy quay lại khi họ thức nhé.', 'Your contact is asleep. Come back when they are awake.')
        : frame.snapshot?.status === 'loading'
          ? tr(language, 'Đang tải thông tin chỗ hẹn. Hãy chờ một chút nhé.', 'Loading meeting information. Please wait a moment.')
          : tr(language, 'Chưa có thông tin chỗ hẹn. Hãy thử lại sau nhé.', 'Meeting information is unavailable. Please try again shortly.'));
    } else node('p', el, mentor
      ? tr(language, 'Chỗ hẹn với người dẫn chưa mở trong bản hiện tại.', 'The mentor meeting point is not available in this build.')
      : tr(language, 'Chỗ hẹn này chưa mở trong bản hiện tại.', 'This meeting point is not available in this build.'));
  }
  function renderFrame() {
    const scene = generation;
    const q = definition(), p = state(), language = lang(), chapter = chapterForScene.get(q?.id);
    const localized = (record, key) => chapter ? chapterLabel(chapter, record, key, language) : text(record[key], language);
    controls = []; el.replaceChildren(); el.dataset.questId = selected;
    button(el, tr(language, 'Đóng', 'Close'), () => { if (canPresent(scene)) close(); });
    if (!q) { node('p', el, tr(language, 'Cảnh này chưa có trong danh sách hiện tại.', 'This scene is not in the current catalog.')); return; }
    node('h2', el, localized(q, 'title')); el.dataset.status = pendingChapterClaim(p) ? 'active' : p?.status ?? 'available';
    node('p', el, stateLabel(el.dataset.status, language));
    if (!p) {
      const dialogue = context().dialogues.find(d => d.id === q.steps[0].dialogueId), preview = dialogue?.nodes.find(n => n.id !== dialogue.entry && !n.when);
      if (preview) node('p', el, localized(preview, 'text'));
      const gate = solo ? eligible(q, { age: 18, doneQuests: progress().filter(p => ['done', 'claimed'].includes(p.status) && !pendingChapterClaim(p)).map(p => p.questId), ...origin().v2State() }, { gameHour: Math.floor(ctx.dayNight.hours), utcMs: Date.now() }) : true;
      const start = gated(tr(language, 'Bắt đầu cảnh', 'Start scene'), 'start', q, q.giver);
      if (!gate) { start.dataset.locked = 'true'; node('p', el, tr(language, 'Cần mở điều kiện của cảnh trong sổ.', 'Unlock the scene requirements in the notebook.')); }
      if (q.giver.npcId) meetingLine(q.giver, language, true);
    } else if (pendingChapterClaim(p)) {
      chapterActions(q, p, legacyReceiptStep(p) ?? q.steps.at(-1), language, scene);
    } else if (p.status === 'done' || p.status === 'claimed') {
      if (p.status === 'done') button(el, tr(language, 'Hoàn tất cảnh', 'Complete scene'), () => act('claim', q, undefined, scene));
      const final = ctx.v2StoryData?.chapters?.find(c => c.id === 'ch6')?.scenes.at(-1);
      if (!unlockNotice && p.status === 'claimed' && final && q.id === chapterQuestId(final.id)) {
        const zones = authorityZones();
        for (const region of regions.zones.filter(r => Array.isArray(zones) && zones.includes(r.id))) {
          const line = node('p', el, formattedLabel(actions, 'releasedRegion', language, {name: contentText(region, 'name', language)}));
          line.dataset.zoneId = region.id;
        }
      }
      const next = catalog().find(candidate => candidate.requires?.questDone === q.id);
      if (next) button(el, tr(language, 'Cảnh tiếp theo', 'Next scene'), () => { if (canPresent(scene)) select(next.id); });
    } else {
      const step = q.steps.find(s => s.id === p.stepId), dialogue = p.choices?.dialogue, d = p.choices?.dialogueDefinition;
      el.dataset.stepId = p.stepId;
      if (dialogue?.stepId === step?.id && dialogue.nodeId && d) {
        const n = d.nodes.find(n => n.id === dialogue.nodeId);
        if (n && (!solo || dialogueNodeAllowed(n, origin().v2State(), { gameHour: Math.floor(ctx.dayNight.hours) }))) {
          if (n.speakerName) node('h3', el, localized(n, 'speakerName')); node('p', el, localized(n, 'text'));
          for (const option of n.options ?? []) gated(localized(option, 'text'), 'choice', q, dialogue.target, option.id);
          meetingLine(dialogue.target, language);
        }
      } else if (step) {
        node('p', el, localized(step, 'text'));
        for (const branch of step.anyOf ?? [step]) {
          if (['talk', 'choice', 'goto', 'wait', 'collect', 'deliver'].includes(branch.kind)) {
            const option = branch === step ? undefined : `branch.${branch.id}`;
            const target = branch.target ?? (['talk', 'choice', 'wait'].includes(branch.kind) ? q.giver : undefined);
            gated(localized(branch, 'text'), branch.kind, q, target, option, ['goto', 'wait', 'collect', 'deliver'].includes(branch.kind));
            meetingLine(target, language);
          } else if (!chapterActions(q, p, branch, language, scene)) node('p', el, tr(language, 'Hoàn thành bước này trong phố. Sổ cập nhật khi có xác nhận.', 'Complete this step in the city. The notebook updates after confirmation.'));
        }
      }
    }
    if (unlockNotice) {
      const shownNotice = unlockNotice, currentNotice = () => canPresent(scene) && unlockNotice === shownNotice;
      const { chapter, copy, places, zones } = unlockNotice;
      const notice = chapterUnlockNotice(chapter, copy, places, language, chapter.id === 'ch6' && qnet?.state ? authorityZones() : zones);
      const card = node('section', el, null, 'pc-card'); card.dataset.chapterUnlock = chapter.id;
      card.setAttribute('role', 'region'); card.setAttribute('aria-label', notice.title);
      node('h3', card, notice.title);
      const list = node('ul', card, null, 'pc-list');
      for (const zone of notice.zones) {
        const row = node('li', list, null, 'v2-unlock-row'); row.dataset.zoneId = zone.id;
        const place = (chapter.id === 'ch6' ? regions : placeNames).zones.find(item => item.id === zone.id);
        const fallback = chapterSources.find(c => c.id === chapter.id)?.unlocks.zones;
        const index = fallback?.indexOf(zone.id) ?? -1;
        const display = chapter.id === 'ch6' || places.zones?.some(z => z.id === zone.id);
        node('span', row, display && place ? contentLabel(place, 'name', language) : index >= 0 ? contentLabel(fallback, [index]) : '');
        const landmark = landmarks[zone.landmark];
        if (landmark && Number.isFinite(landmark.x) && Number.isFinite(landmark.z)) {
          button(row, tr(language, 'Chỉ đường', 'Directions'), async () => {
            if (!currentNotice()) return;
            try {
              const { setDestination } = await import('../map2/index.js');
              if (!currentNotice()) return;
              setDestination({ x: landmark.x, z: landmark.z, label: text(landmark.name, language), id: landmark.id, kind: 'landmark' });
            } catch { /* An unavailable map is optional presentation only. */ }
          });
        }
      }
      for (const system of notice.systems) {
        const ids = chapterSources.find(c => c.id === chapter.id)?.unlocks.systems;
        const index = ids?.indexOf(system.id) ?? -1;
        const label = copy.systems?.[system.id] && unlockCopy.systems[system.id] ? contentLabel(unlockCopy.systems, [system.id], language)
          : index >= 0 ? contentLabel(ids, [index]) : '';
        const row = node('li', list, label, 'pc-muted');
        row.dataset.systemId = system.id;
      }
      const dismiss = button(card, tr(language, 'Ẩn thông báo', 'Dismiss'), () => { if (currentNotice()) { unlockNotice = null; render(); } });
      if (unlockNotice.fresh) { unlockNotice.fresh = false; card.scrollIntoView?.({ block: 'nearest' }); if (currentNotice()) dismiss.focus(); }
    }
    if (message) node('p', el, message).setAttribute('role', 'status');
    availability = availabilityKey();
    updateControls(q);
  }
  function availabilityKey() {
    const targets = [...new Set(controls.filter(({ target }) => canonical(target)).map(({ target }) => target.npcId))];
    return JSON.stringify([frame.snapshot?.status ?? 'unavailable', ...targets.map(id => {
      const p = position({ npcId: id }); return [id, !!p, p?.talkable === true];
    })]);
  }
  function updateControls(q) {
    presence.sample(ctx.pState.pos, storyTargets([q]));
    for (const { control, target, dwell, schedule } of controls) control.disabled = !!busy || control.dataset.locked === 'true' || !presence.verify(ctx.pState.pos, target, dwell) || schedule && !!target?.npcId && !npcOpen(target.npcId);
  }
  function tick() {
    if (disposed || el.hidden) return;
    return withSnapshot(() => {
      const q = definition(); if (!q) return;
      if (availability !== availabilityKey()) renderFrame();
      else updateControls(q);
    });
  }
  function select(id) {
    if (disposed) return;
    invalidatePresentation(); const scene = generation;
    selected = id; el.hidden = false; presence.reset(); render(); return scene;
  }
  function hide() {
    if (disposed || el.hidden) return;
    invalidatePresentation(); el.hidden = true; presence.reset();
  }
  function destroy() {
    if (disposed) return;
    // Terminal before touching DOM/presence: retained entry points and pending
    // work cannot revive this view or use services now owned by a fresh view.
    disposed = true; invalidatePresentation(); el.hidden = true; el.remove(); presence.reset();
  }
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  return { show(id) { if (disposed) return; const scene = select(id); if (canPresent(scene)) el.querySelector('button')?.focus(); }, render, tick, hide, destroy, get element() { return el; } };
}

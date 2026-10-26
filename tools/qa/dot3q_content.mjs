// Đợt 3 D3-2: lint nội dung trước khi chuyển trạng thái hoặc commit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateQuest, PASSPORT_IDS, NPC_IDS, JOB_IDS } from '../../js/shared/quest3.js';
import { TUTORIAL_IDS } from '../../js/shared/quest3_catalog.js';
import { brandWatchHit } from '../../js/brands.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = path.join(root, 'content/dot3q');
const errors = [];
const fail = (where, reason) => errors.push(`${where}: ${reason}`);
const read = (name) => {
  try { return JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8')); }
  catch (e) { fail(name, `không đọc được JSON: ${e.message}`); return {}; }
};
const files = Object.fromEntries(['tutorial', 'main', 'side', 'daily', 'weekly', 'jobs', 'season', 'collections', 'dialogues', 'npcs', 'passport', 'balance'].map(n => [n, read(n)]));
const localized = (x, where) => {
  if (!x || typeof x.vi !== 'string' || !x.vi.trim() || typeof x.en !== 'string' || !x.en.trim()) fail(where, 'thiếu VI/EN');
  else for (const [lang, value] of Object.entries(x)) {
    if (value.length > 280) fail(where, `${lang} quá 280 ký tự`);
    // Dấu tiếng Việt bị thay bằng "?" khi tác tử ghi tệp qua bảng mã ANSI (gặp 24/10: "Khoan ?i ??, ch?u").
    if (/\p{L}\?\p{L}|\?\?|(?:^|\s)\?\p{L}/u.test(value.replace(/\?\?(?=["”’']?(?:\s|$))/g,'?'))) fail(where, `${lang} mất dấu (ký tự bị thay bằng "?")`);
    const hit = brandWatchHit(value);
    if (hit) fail(where, `${lang} chứa thương hiệu ${hit}`);
    if (/\b(?:phone number|home address|school address|social media|real money|gambling)\b/i.test(value) || /(?:số điện thoại|địa chỉ nhà|địa chỉ trường|mạng xã hội|cờ bạc)/i.test(value)) fail(where, `${lang} chứa chủ đề riêng tư/nhạy cảm`);
  }
};
const passport = files.passport.landmarkIds;
if (!Array.isArray(passport) || passport.length !== 14 || new Set(passport).size !== 14 || passport.some((x, i) => x !== PASSPORT_IDS[i])) fail('passport', '14 ID phải khớp thứ tự catalog');
// LANDMARKS là module Three.js nên lint đọc các ID khai báo mà không khởi tạo đồ hoạ.
const lmSource = fs.readFileSync(path.join(root, 'js/landmarks.js'), 'utf8');
const landmarkIds = new Set([...lmSource.matchAll(/\bid:\s*'([a-z0-9_]+)'/g)].map(m => m[1]));
for (const id of PASSPORT_IDS) if (!landmarkIds.has(id)) fail('passport', `${id} không có trong LANDMARKS`);

const npcRows = files.npcs.npcs ?? [];
if (!Array.isArray(npcRows) || npcRows.length !== NPC_IDS.length || new Set(npcRows.map(n => n.id)).size !== NPC_IDS.length) fail('npcs', 'thiếu hoặc trùng NPC catalog');
for (const n of npcRows) {
  if (!NPC_IDS.includes(n.id)) fail(`npc ${n.id}`, 'ID lạ');
  localized(n.name, `npc ${n.id}.name`);
  if (!landmarkIds.has(n.landmarkId)) fail(`npc ${n.id}`, 'địa danh lạ');
  if (!Array.isArray(n.hours) || n.hours.length !== 2 || n.hours.some((h,i) => !Number.isInteger(h) || h < 0 || h > (i ? 24 : 23)) || n.hours[0] >= n.hours[1]) fail(`npc ${n.id}`, 'lịch giờ game sai');
  if (n.hourRanges !== undefined) {
    if (!Array.isArray(n.hourRanges) || !n.hourRanges.length || n.hourRanges.some((r, i) => !Array.isArray(r) || r.length !== 2 || r.some((h,j) => !Number.isInteger(h) || h < 0 || h > (j?24:23)) || r[0] >= r[1] || (i && r[0] < (n.hourRanges[i - 1]?.[1] ?? 24))) || JSON.stringify(n.hourRanges[0]) !== JSON.stringify(n.hours)) fail(`npc ${n.id}`, 'ca giờ game sai hoặc không khớp hours');
  }
  if (n.id === 'loc_ho' && JSON.stringify(n.hourRanges) !== '[[6,12],[16,21]]') fail(`npc ${n.id}`, 'phải có ca 06–12 và 16–21');
  if (!(n.hours?.[0] === 0 && n.hours?.[1] === 24) && !n.afterHours?.serviceId) fail(`npc ${n.id}`, 'thiếu bảng/người thay trực ngoài giờ');
  if (n.landmarkId === 'doson' && n.requires !== 'QUEST3_DOSON_READY') fail(`npc ${n.id}`, 'phải khóa khi Đồ Sơn chưa mở');
}
const refs = { npcIds: NPC_IDS, landmarkIds: [...landmarkIds], itemIds: [] };
const all = [];
for (const name of ['main', 'side', 'daily', 'weekly', 'jobs', 'season', 'collections']) {
  const qs = files[name]?.quests;
  if (!Array.isArray(qs)) { fail(name, 'thiếu quests[]'); continue; }
  for (const q of qs) {
    all.push(q);
    const v = validateQuest(q, refs);
    if (!v.ok) fail(`${name}/${q.id ?? '?'}`, `schema: ${v.errors.join(', ')}`);
    for (const step of q.steps ?? []) {
      localized(step.text, `${q.id}/${step.id}`);
      if (step.hint) localized(step.hint, `${q.id}/${step.id}.hint`);
      for (const b of step.anyOf ?? []) localized(b.text, `${q.id}/${step.id}/${b.id}`);
      if (step.target?.landmarkId && !PASSPORT_IDS.includes(step.target.landmarkId) && q.status !== 'draft') fail(`${q.id}/${step.id}`, 'đích ngoài vùng hộ chiếu đã duyệt');
    }
    if (q.status === 'live' && (q.facts ?? []).some(f => f.label === 'CAN_KIEM_CHUNG')) fail(q.id, 'dữ kiện chưa kiểm chứng không được live');
    if (q.rewards?.money > 1500000) fail(q.id, 'thưởng vượt trần');
  }
}
if (new Set(all.map(q => q.id)).size !== all.length) fail('quests', 'ID nhiệm vụ trùng');
if (files.main.quests?.filter(q => q.status === 'live' && q.version >= 30 && /^story\.[1-6]\.[1-3]$/.test(q.id)).length !== 18) fail('main', 'cần đủ sáu chương S30 với mốc cuối .3');
if (files.side.quests?.filter(q => q.status === 'reviewed').length < 6) fail('side', 'cần 6 truyện phụ reviewed');
if (files.daily.quests?.length < 12) fail('daily', 'cần ít nhất 12 mẫu');
if (files.weekly.quests?.length < 4) fail('weekly', 'cần ít nhất 4 mẫu');
for (const q of files.daily.quests ?? []) {
  if (q.repeat?.mode !== 'daily') fail(q.id, 'không lặp theo ngày');
  if (!(q.steps ?? []).some(s => s.anyOf?.length >= 2 && new Set(s.anyOf.map(b => b.kind)).size >= 2)) fail(q.id, 'cần hai cách đạt bằng sự kiện khác nhau');
}
for (const id of JOB_IDS) for (const level of [1, 5, 10]) if (!all.some(q => q.id === `job.${id}.l${level}`)) fail('jobs', `thiếu ${id} cấp ${level}`);
for (const [id, flag] of [['xeom', 'QUEST3_XE2_BIKE_SEAT_READY'], ['taxi', 'QUEST3_XE2_CAR_SEAT_READY'], ['fisher', 'QUEST3_DOSON_READY']]) {
  for (const q of files.jobs.quests ?? []) if (q.id.startsWith(`job.${id}.`) && !JSON.stringify(q.requires).includes(flag)) fail(q.id, `thiếu cổng ${flag}`);
}
const tutorial = files.tutorial.steps ?? [];
if (tutorial.length !== 14 || tutorial.some((s, i) => s.id !== TUTORIAL_IDS[i] || s.skippable !== true)) fail('tutorial', 'T0–T13 phải đủ và bỏ qua được');
for (const s of tutorial) {
  localized(s.text, `tutorial/${s.id}`); localized(s.hint, `tutorial/${s.id}.hint`);
  if (!Array.isArray(s.signals) || !s.signals.length || s.signals.some(x => typeof x !== 'string' || !/^[a-z0-9_]+$/.test(x)) || !Number.isInteger(s.durationMinutes) || s.durationMinutes < 1 || s.durationMinutes > 3) fail(`tutorial/${s.id}`, 'thiếu tín hiệu xác nhận hoặc thời lượng');
}
if (!files.tutorial.rules || files.tutorial.rules.skippedDeliveryPaysWage !== false || files.tutorial.rules.skipAllGrantsStarterOnce !== true || files.tutorial.rules.socialNpcFallback !== 'yen_tra') fail('tutorial', 'luật bỏ qua/lương/đường solo sai');

const dialogueIds = new Set();
for (const d of files.dialogues.dialogues ?? []) {
  if (dialogueIds.has(d.id)) fail(d.id, 'ID hội thoại trùng');
  dialogueIds.add(d.id);
  const nodes = new Map((d.nodes ?? []).map(n => [n.id, n]));
  if (!nodes.has(d.entry) || nodes.size !== d.nodes?.length) fail(d.id, 'entry thiếu hoặc node trùng');
  const visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) { fail(d.id, 'đồ thị hội thoại có vòng'); return; }
    if (visited.has(id)) return;
    const n = nodes.get(id);
    if (!n) { fail(d.id, `node ${id} không tồn tại`); return; }
    visiting.add(id); visited.add(id);
    if (!NPC_IDS.includes(n.speakerId)) fail(`${d.id}/${id}`, 'speakerId lạ');
    localized(n.text, `${d.id}/${id}`);
    if (!Array.isArray(n.options) || n.options.length > 4) fail(`${d.id}/${id}`, 'quá 4 lựa chọn hoặc thiếu options');
    for (const o of n.options ?? []) {
      localized(o.text, `${d.id}/${id}/${o.id}`);
      if (o.effect && !['advanceStep', 'setLocalFlag', 'openCodex'].includes(o.effect.type)) fail(`${d.id}/${id}`, 'effect có thể cấp thưởng');
      if (o.next) visit(o.next);
    }
    visiting.delete(id);
  }
  visit(d.entry);
  if (visited.size !== nodes.size) fail(d.id, 'node không tới được');
  for (const f of d.facts ?? []) if (!['THAT', 'HU_CAU', 'CAN_KIEM_CHUNG'].includes(f.label) || (f.label === 'THAT' && !f.source) || (f.label === 'CAN_KIEM_CHUNG' && all.some(q => q.dialogueId === d.id && q.status === 'live'))) fail(d.id, 'nhãn dữ kiện thiếu nguồn/chưa đủ để live');
}
for (const q of all) if (q.dialogueId && !dialogueIds.has(q.dialogueId)) fail(q.id, 'dialogueId không tồn tại');
const b = files.balance;
if (!Number.isInteger(b.version) || b.version < 1 || b.startMoney !== 150000 || b.starterWage < 30000 || b.ticketPrice !== 0) fail('balance', 'tiền đầu/lương nhập môn/vé không khớp spec');
for (const id of JOB_IDS) if (![1, 5, 10].every(level => Number.isInteger(b.salaries?.[id]?.[level]) && b.salaries[id][level] >= 30000 && b.salaries[id][level] <= 64000)) fail('balance', `lương ${id} sai`);

if (errors.length) { for (const e of errors) console.error(`D3-2 ${e}`); process.exitCode = 1; }
else console.log(`D3-2 OK: ${all.length} nhiệm vụ, ${tutorial.length} bước, ${dialogueIds.size} hội thoại, ${npcRows.length} NPC, ${passport.length} dấu`);

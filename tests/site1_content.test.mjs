// SITE1 (21/11/2026): dữ liệu cẩm nang, nhật ký, tải về — đúng dạng, đủ hai ngôn ngữ, không chữ cấm,
// thẻ sự kiện trường tự ẩn sau 30/11 23:59 giờ Việt Nam.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as guide from '../js/site/guide_data.js';
import * as devlog from '../js/site/devlog_data.js';
import * as install from '../js/site/install_data.js';

// Gom mọi chuỗi trong cấu trúc dữ liệu; cặp [vi, en] → phân loại theo vị trí.
function pairs(value, out = []) {
  if (Array.isArray(value) && value.length === 2 && value.every(v => typeof v === 'string')) out.push(value);
  else if (Array.isArray(value)) value.forEach(v => pairs(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(v => pairs(v, out));
  return out;
}
const strings = value => typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
const JOB_CODE = /WAVE|LOWEND|NQV\d|NQ[A-Z]{2,}\d|GFX-?[A-Z]?\d|HOTFIX|CIFIX|REL[A-Z0-9]|ENTRY\d|SITE\d|ZALO\d|PUBFIX|GPUHELP/;
const AI_TOOL = /\b(GPT|ChatGPT|Claude|DeepSeek|Codex|Meshy|Suno|OpenAI|Anthropic)\b/i;
const DATA = { guide, devlog, install };

for (const [name, data] of Object.entries(DATA)) test('SITE1 ' + name + ' text: no forbidden words, both languages present', () => {
  const all = strings(data);
  assert.ok(all.length > 20);
  for (const s of all) {
    assert.doesNotMatch(s, /iPhone|iPad/, s);
    assert.doesNotMatch(s, JOB_CODE, s);
    assert.doesNotMatch(s, AI_TOOL, s);
  }
  for (const s of all.filter(s => !/^[\w-]+\.webp$/.test(s))) assert.doesNotMatch(s, /\bgame\b/i, s); // image file names aside; stricter than the rule: no "game" in either language
  for (const [vi, en] of pairs(data)) assert.ok(vi.trim() && en.trim(), 'empty translation: ' + vi);
});

test('SITE1 browser and OS names appear only on the install guide', () => {
  for (const s of strings({ guide, devlog }).filter(s => !/^https?:/.test(s))) assert.doesNotMatch(s, /\b(Safari|Chrome|Edge|Firefox|Android)\b/, s);
  assert.ok(strings(install).some(s => /Safari/.test(s)) && strings(install).some(s => /Chrome/.test(s)));
});

test('SITE1 guide: 3 start steps, required topics with steps and tips, unique anchors', () => {
  assert.equal(guide.START.length, 3);
  const ids = guide.TOPICS.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['bat-dau', 'dieu-khien', 'dien-thoai', 'ban-do', 'kiem-tien', 'vi-cua-hang', 'nha-quan', 'thong-tha', 'ban-be', 'dia-danh', 'su-kien', 'an-toan']) assert.ok(ids.includes(id), id);
  for (const topic of guide.TOPICS) {
    assert.match(topic.id, /^[a-z0-9-]+$/);
    assert.ok(topic.tip, topic.id + ' has a tip');
    assert.ok((topic.steps?.length || 0) + (topic.list?.length || 0) >= 3, topic.id);
    if (topic.steps) for (const [vi] of topic.steps) assert.ok(vi.length < 260, 'short steps: ' + vi);
  }
  assert.equal(guide.TROUBLE.filter(t => t.gpu === 'black').length, 1);
  assert.equal(guide.TROUBLE.filter(t => t.gpu === 'slow').length, 1);
  const trouble = guide.TROUBLE.map(t => t.q[0]).join(' | ');
  for (const word of ['Máy yếu', 'Màn hình đen', 'Tải lâu', 'đăng nhập', 'Mất nhân vật', 'chưa đủ tuổi']) assert.ok(trouble.includes(word), word);
  assert.ok(guide.FAQ.length >= 5);
});

test('SITE1 guide describes only live features (v2, weather, trade and jobs are not promised as live)', () => {
  const vi = [...pairs({ ...guide, FAQ: [] }).map(p => p[0]), ...guide.FAQ.map(([v]) => v.join(' '))].join('\n');
  assert.doesNotMatch(vi, /bản (công khai|solo) (hiện )?(là|chơi) (một mình|solo)/i);
  assert.doesNotMatch(vi, /mưa|bão|sương mù/i, 'weather is off');
  assert.match(vi, /luôn quang đãng/);
  assert.match(vi, /trao đổi đồ[^?]*\?[^\n]*Chưa/);
  const jobs = guide.TOPICS.find(t => t.id === 'kiem-tien');
  assert.equal(jobs.badge, 'soon');
  assert.match(jobs.steps.at(-1)[0], /đang được hoàn thiện/);
  assert.match(vi, /16 tuổi/);
  assert.match(vi, /chưa có mã khôi phục/);
});

test('SITE1 school event card hides after 30/11 23:59 Vietnam time', () => {
  assert.equal(guide.SCHOOL_EVENT_END_MS, Date.parse('2026-11-30T17:00:00Z'));
  assert.equal(guide.eventVisible(Date.parse('2026-11-21T09:00:00+07:00')), true);
  assert.equal(guide.eventVisible(Date.parse('2026-11-30T23:59:59+07:00')), true);
  assert.equal(guide.eventVisible(Date.parse('2026-12-01T00:00:00+07:00')), false);
  assert.equal(guide.eventVisible(Date.parse('2027-01-01T00:00:00+07:00')), false);
  assert.equal(guide.eventVisible(NaN), false);
  assert.ok(guide.TOPICS.find(t => t.id === 'su-kien').event);
  const src = fs.readFileSync(new URL('../js/guide.js', import.meta.url), 'utf8');
  assert.match(src, /if\(item\.event&&!eventVisible\(clock\)\)continue;/);
});

test('SITE1 public pages add no new authentication phrase (owner-approved list unchanged)', () => {
  for (const f of ['js/site/guide_data.js', 'js/site/devlog_data.js', 'js/site/install_data.js', 'js/guide.js', 'js/site/ideas_page.js']) {
    assert.doesNotMatch(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /google/i, f);
  }
  const manifest = JSON.parse(fs.readFileSync(new URL('../tools/pages_manifest.json', import.meta.url), 'utf8'));
  assert.ok(!manifest.authenticationAllowed.some(e => e.path.startsWith('js/site/')));
});

test('SITE1 devlog: 8–12 short teaser entries, newest first, 28/10–21/11, valid groups and tags', () => {
  const { ENTRIES, GROUPS, TAGS, WEEK } = devlog;
  assert.ok(ENTRIES.length >= 8 && ENTRIES.length <= 12, String(ENTRIES.length));
  const dates = ENTRIES.map(e => e.date);
  assert.deepEqual([...dates].sort().reverse(), dates, 'newest first');
  assert.equal(new Set(dates).size, dates.length, 'same-day fixes are collapsed into one entry');
  assert.equal(dates.at(-1), '2026-10-28'); assert.ok(dates[0] >= '2026-11-21', dates[0]); // 22/11: mục mới tự thêm sau mỗi bản vá
  for (const e of ENTRIES) {
    assert.match(e.date, /^2026-1[01]-\d\d$/);
    assert.ok(e.items.length >= 2 && e.items.length <= 5, e.date);
    for (const [group, [vi, en]] of e.items) {
      assert.ok(GROUPS[group], group);
      assert.ok(vi.length <= 150, 'one line: ' + vi);
      assert.doesNotMatch(vi + en, /\d+\s*(MB|GB|KB|ms|fps|%|giây|s\b)/i, 'no technical numbers: ' + vi);
    }
    assert.ok(e.tags.length >= 1); for (const tag of e.tags) assert.ok(TAGS[tag], tag);
  }
  for (const key of ['done', 'doing', 'next']) assert.ok(WEEK[key].length >= 1, key);
  assert.doesNotMatch(strings(WEEK).join(' '), /\d{1,2}\/\d{1,2}|tháng \d|tuần sau|ngày mai/i, 'no promised dates');
  const milestones = ENTRIES.map(e => e.date + ' ' + e.title[0] + ' ' + e.items.map(i => i[1][0]).join(' ')).join('\n');
  for (const re of [/2026-11-18 Phát hành 2/, /2026-11-20 [^\n]*Ngô Quyền/, /2026-11-21 [^\n]*máy yếu/, /2026-11-21 [^\n]*Đăng nhập/, /2026-11-21 [^\n]*nhóm/]) assert.match(milestones, re);
});

test('SITE1 install guide: three platforms, detection, FAQ topics and manifest facts', () => {
  const { PLATFORMS, GUIDES, FAQ, detectPlatform } = install;
  assert.deepEqual(PLATFORMS, ['ios', 'android', 'pc']);
  for (const p of PLATFORMS) assert.ok(GUIDES[p].length >= 3, p);
  const ios = strings(GUIDES.ios).join(' '), android = strings(GUIDES.android).join(' '), pc = strings(GUIDES.pc).join(' ');
  assert.match(ios, /Safari/); assert.match(ios, /Chia sẻ/); assert.match(ios, /Thêm vào MH chính/); assert.match(ios, /Thêm”/);
  assert.match(strings(GUIDES.iosNotes).join(' '), /iOS cũ/); assert.match(strings(GUIDES.iosNotes).join(' '), /Máy tính bảng iOS/);
  assert.match(android, /⋮/); assert.match(android, /Cài đặt ứng dụng/); assert.match(android, /Thêm vào màn hình chính/); assert.match(android, /PHONE_BROWSER|Samsung/);
  assert.match(android, /tự hiện/);
  assert.match(pc, /thanh địa chỉ/); assert.match(pc, /Edge/);
  const faq = FAQ.map(([vi]) => vi.join(' ')).join(' ');
  for (const word of ['Không thấy', 'cập nhật', 'Gỡ', 'bộ nhớ']) assert.ok(faq.includes(word), word);
  const pwa = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  assert.equal(pwa.display, 'standalone'); assert.equal(pwa.short_name, 'Phố Cảng'); assert.equal(pwa.start_url, './');
  assert.match(ios, /“Phố Cảng”/);
  const ua = { ios: 'Mozilla/5.0 (' + 'i' + 'Phone; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    tablet: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
    android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
    pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36' };
  assert.equal(detectPlatform({ userAgent: ua.ios, maxTouchPoints: 5 }), 'ios');
  assert.equal(detectPlatform({ userAgent: ua.tablet, maxTouchPoints: 5 }), 'ios');
  assert.equal(detectPlatform({ userAgent: ua.tablet, maxTouchPoints: 0 }), 'pc');
  assert.equal(detectPlatform({ userAgent: ua.android, maxTouchPoints: 5 }), 'android');
  assert.equal(detectPlatform({ userAgent: ua.pc, maxTouchPoints: 0 }), 'pc');
});

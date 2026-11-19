// LEGAL1 (19/11/2026): the online Terms and Privacy pages are final text. No draft marker may reach a
// player, both languages carry the same sections, the numbers quoted are the numbers in the code, and
// the text survives the release build (comment stripping, minifier, provenance guard).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { COPY } from '../js/demo_content_online.js';
import { SOLO_COPY } from '../js/solo_content.js';
import { compileRules, checkContent, releaseText } from '../tools/build_pages.mjs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const PAGES = ['terms.html', 'privacy.html', 'download.html'];
// Words that only an unfinished page would show. "draft" is checked as a whole word in both languages.
const DRAFT = /bản nháp|\bnháp\b|\bdraft\b|chủ dự án|project owner|\bthe owner\b|hỏi luật sư|legal advice|phải bổ sung|must be supplied|chưa cấu hình|not been configured|pha kinh tế|economy phase/iu;
const strings = value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];

test('online copy and the three page shells show no draft or owner-to-do marker', () => {
  for (const language of ['vi', 'en']) {
    assert.equal('draft' in COPY[language], false, `${language}: the draft key is gone`);
    for (const text of strings(COPY[language])) assert.doesNotMatch(text, DRAFT);
  }
  for (const file of PAGES) {
    const html = read(file);
    assert.doesNotMatch(html.replace(/<[^>]+>/g, ' '), DRAFT, file);
    assert.match(html, /<noscript>[^<]*JavaScript[^<]*<\/noscript>/, file);
  }
  const demo = read('js/demo.js');
  assert.doesNotMatch(demo, /!PUBLIC_SOLO\) el\('p', c\.draft/);
  assert.match(demo, /if \(!PUBLIC_SOLO\) el\('p', c\.updated, root\)/);
  assert.match(demo, /el\('p', PUBLIC_SOLO \? c\.draft : c\.updated, d\)/);
});

test('both pages state the last-updated date in each language', () => {
  // PLAYDATA1 20/11/2026: both pages changed (play-data recording on by default for new accounts), so the date moved.
  assert.equal(COPY.vi.updated, 'Cập nhật lần cuối: 20/11/2026');
  assert.equal(COPY.en.updated, 'Last updated: 20 November 2026');
  for (const file of ['terms.html', 'privacy.html']) {
    assert.match(read(file), /Cập nhật lần cuối: 20\/11\/2026 · Last updated: 20 November 2026/, file);
  }
});

test('Vietnamese and English have the same keys, the same sections and no empty text', () => {
  assert.deepEqual(Object.keys(COPY.vi), Object.keys(COPY.en));
  for (const [key, value] of Object.entries(COPY.vi)) assert.equal(typeof value, typeof COPY.en[key], key);
  for (const [kind, count] of [['terms', 12], ['privacy', 13]]) {
    const vi = COPY.vi[kind + 'Sections'], en = COPY.en[kind + 'Sections'];
    assert.equal(vi.length, count, kind); assert.equal(en.length, count, kind);
    vi.forEach((section, index) => {
      const twin = en[index];
      assert.match(section.h, new RegExp(`^${index + 1}\\. \\S`), `${kind} vi heading ${index + 1}`);
      assert.match(twin.h, new RegExp(`^${index + 1}\\. \\S`), `${kind} en heading ${index + 1}`);
      assert.ok(section.p.length >= 1); assert.equal(section.p.length, twin.p.length, `${kind} section ${index + 1}: paragraph count`);
    });
    for (const language of ['vi', 'en']) {
      const list = COPY[language][kind + 'Sections'];
      // The flat list (consent dialog, older callers) is exactly headings + paragraphs, in order.
      assert.deepEqual(COPY[language][kind + 'Body'], list.flatMap(section => [section.h, ...section.p]));
    }
  }
  for (const language of ['vi', 'en']) for (const text of strings(COPY[language])) assert.ok(text.trim().length > 0);
  assert.equal(COPY.vi.aboutBody.length, COPY.en.aboutBody.length);
});

test('owner decisions of 19/11 are what the pages say', () => {
  const vi = COPY.vi.termsBody.join(' '), en = COPY.en.termsBody.join(' ');
  const all = ['vi', 'en'].flatMap(language => strings(COPY[language])).join(' ');
  // 2. No daily lock; a health reminder after 3 hours.
  assert.match(vi, /không khoá giờ chơi theo ngày/); assert.match(vi, /nhắc bạn nghỉ sau mỗi 3 giờ chơi/);
  assert.match(en, /no daily play-time lock/); assert.match(en, /after every 3 hours of play/);
  assert.doesNotMatch(all, /60 phút|60 minutes|60-minute/);
  // 3. Campus names are moderated after the fact.
  assert.match(vi, /Tên không phải chờ duyệt trước khi hiện/); assert.match(en, /not held for review before they appear/);
  assert.match(vi, /từ chối tự động/); assert.match(en, /refused automatically/);
  const pending = JSON.parse(read('content/nq/roles.json')).picker.pending;
  assert.doesNotMatch(pending.vi, /chờ duyệt/); assert.doesNotMatch(pending.en, /review/i);
  // 4. Voice is not recorded by the server; the one player-initiated clip is disclosed.
  assert.match(COPY.vi.privacyBody.join(' '), /Máy chủ game chỉ chuyển tín hiệu kết nối và không ghi âm/);
  assert.match(COPY.en.privacyBody.join(' '), /does not record audio/);
  assert.match(COPY.vi.privacyBody.join(' '), /Báo cáo mic/); assert.match(COPY.en.privacyBody.join(' '), /Report voice/);
  // Operator identity: a contact address and no invented company details.
  for (const language of ['vi', 'en']) for (const kind of ['terms', 'privacy']) assert.match(COPY[language][kind + 'Body'].join(' '), /hotro@phocang\.app/);
  assert.doesNotMatch(all, /mã số thuế|tax code|giấy phép số|licen[cs]e no|công ty|\bLtd\b|\bJSC\b/iu);
});

test('every period quoted in the Privacy page is the period in the code', () => {
  const source = {
    chat: read('server/src/chat/index.js'), playtime: read('server/src/game/playtime.js'), feedback: read('server/src/api/demo_feedback.js'),
    boot: read('server/src/api/telemetry.js'), config: read('server/src/config.js'), nqId: read('server/src/api/nq_id.js'),
    party: read('server/src/api/platform_party_chat.js'), purge: read('server/src/admin/purge.js'), voice: read('server/src/game/voice.js'),
    constants: read('js/shared/constants.js'), feedbackUi: read('js/demo_feedback.js'),
  };
  for (const [text, pattern] of [
    [source.chat, /RESOLVED_CONTEXT_DAYS: 30,/], [source.chat, /CONTEXT_MAX_DAYS: 90,/], [source.chat, /DISMISSED_KEEP_DAYS: 90,/],
    [source.chat, /ACTIONED_KEEP_DAYS: 365,/], [source.chat, /OPEN_KEEP_DAYS: 365,/], [source.chat, /!config\?\.demoReportOnly && !line\.home/],
    [source.config, /demoReportOnly: true,/], [source.playtime, /const KEEP_DAYS = 30;/], [source.feedback, /export const RETENTION_DAYS = 30;/],
    [source.feedback, /demo_voice_evidence WHERE at < now\(\)-interval '30 days'/], [source.boot, /RETENTION_DAYS: 180,/],
    [source.config, /'ANTICHEAT_RAW_DAYS', 30,/], [source.config, /'ANTICHEAT_SCORE_DAYS', 180,/], [source.config, /'ANTICHEAT_SAMPLE_MS', 2000,/],
    [source.config, /'TOMBSTONE_PURGE_DAYS', 30,/], [source.nqId, /RETAIN_MS=30\*60000/], [source.party, /interval '14 days'/],
    [source.voice, /lastSanctionMs > Date\.now\(\) - 7 \* 86400000/], [source.constants, /CONTEXT_LINES: 20,/], [source.feedbackUi, /vị trí nhân vật mỗi 15 giây/], [source.feedbackUi, /if\(sample>=15\)/],
  ]) assert.match(text, pattern);
  const vi = COPY.vi.privacySections, en = COPY.en.privacySections;
  const section = (list, number) => list[number - 1].p.join(' ');
  for (const [number, viPattern, enPattern] of [
    [6, /Thời gian chơi theo ngày: 30 ngày/, /Daily play time: 30 days/],
    [6, /Tin nhắn nhóm chơi chung: 14 ngày/, /Party messages: 14 days/],
    [6, /đã xử lý bị xoá sau 30 ngày, và mọi bản chép bị xoá muộn nhất sau 90 ngày/, /removed after 30 days, and every context copy within 90 days/],
    [6, /người báo cáo bị xoá sau 30 ngày/, /IP address is removed after 30 days/],
    [6, /bỏ qua bị xoá sau 90 ngày/, /Dismissed reports are deleted after 90 days/],
    [6, /tối đa 365 ngày/, /within 365 days/],
    [6, /bằng chứng mic kèm báo cáo: 30 ngày/, /voice evidence attached to a report: 30 days/],
    [6, /Số liệu khởi động gộp: 180 ngày/, /startup metrics: 180 days/],
    [6, /dữ liệu thô 30 ngày, điểm nghi ngờ 180 ngày/, /raw data 30 days, suspicion scores 180 days/],
    [6, /giữ thêm 30 ngày/, /a further 30 days/],
    [2, /khoảng mỗi 2 giây/, /about every 2 seconds/], [2, /khoảng 20 dòng/, /about 20 lines/], [2, /mỗi 15 giây/, /every 15 seconds/],
    [2, /sau mỗi 3 giờ chơi/, /after every 3 hours of play/],
    [3, /lưu 14 ngày/, /kept for 14 days/], [3, /khoảng 30 phút sau khi bạn rời game/, /about 30 minutes after you leave the game/],
    [4, /trong 7 ngày gần nhất/, /in the last 7 days/], [4, /giữ 30 ngày/, /kept for 30 days/],
  ]) { assert.match(section(vi, number), viPattern); assert.match(section(en, number), enPattern); }
  // The static summary in privacy.html repeats the same periods, once per language.
  const html = read('privacy.html');
  assert.equal((html.match(/<details lang="(?:vi|en)" open>/g) || []).length, 2);
  for (const pattern of [/Tin nhắn nhóm chơi chung: 14 ngày/, /Party messages: 14 days/, /Thời gian chơi theo ngày: 30 ngày/, /Daily play time: 30 days/,
    /dữ liệu thô 30 ngày, điểm nghi ngờ 180 ngày/, /raw data 30 days, suspicion scores 180 days/, /Reporter IP address: 30 days/, /365 days at most/]) assert.match(html, pattern);
});

test('device storage keys named in the Privacy page exist in the client', () => {
  const sources = ['js/net/session.js', 'js/net/net.js', 'js/net/supabase.js', 'js/demo.js', 'js/reloadloop.js', 'js/entry_v2.js', 'js/nq/contract.js', 'sw.js'].map(read).join('\n');
  const everything = fs.readdirSync(new URL('../js/', import.meta.url)).filter(name => name.endsWith('.js')).map(name => read('js/' + name)).join('\n') + sources;
  for (const language of ['vi', 'en']) {
    const text = COPY[language].privacySections[6].p.join(' ');
    const keys = text.match(/\b(?:hp3d|hp|phocang)\.[A-Za-z0-9.]+[A-Za-z0-9]|hpworld-heavy-v\d+/g) || [];
    assert.ok(keys.length >= 18, `${language}: ${keys.length} keys listed`);
    for (const key of keys) assert.ok(everything.includes(`'${key}'`), `${language}: ${key} is not a key in the client source`);
  }
});

test('release build keeps the pages: guards pass and the packed module still parses and carries the same text', async () => {
  const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
  for (const file of ['js/demo_content_online.js', 'js/demo.js', ...PAGES]) {
    const source = read(file), packed = releaseText(file, source);
    assert.deepEqual(checkContent(file, packed.check, rules, source).errors, [], file);
    assert.doesNotMatch(packed.out, /LEGAL1|Bản nháp|bilingual draft/, file);
  }
  const packed = releaseText('js/demo_content_online.js', read('js/demo_content_online.js')).out;
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: packed, stdio: ['pipe', 'pipe', 'pipe'] });
  // Same data after packing: the one relative re-export is dropped so the module can load from a data URL.
  const standalone = packed.replace(/export\s*\{\s*POLICY_VERSION\s*\}\s*from\s*["']\.\/shared\/policy\.js["'];?/, '');
  assert.notEqual(standalone, packed);
  const module = await import('data:text/javascript;base64,' + Buffer.from(standalone, 'utf8').toString('base64'));
  assert.deepEqual(module.COPY, COPY);
});

test('solo copy keeps its own notice and plain paragraph lists', () => {
  for (const language of ['vi', 'en']) {
    assert.equal(typeof SOLO_COPY[language].draft, 'string');
    assert.equal('termsSections' in SOLO_COPY[language], false);
    assert.ok(Array.isArray(SOLO_COPY[language].privacyBody));
  }
  const demo = read('js/demo.js');
  assert.match(demo, /if \(!list\) \{ paragraphs\(c\[kind \+ 'Body'\], parent\); return; \}/);
  assert.match(demo, /if \(PUBLIC_SOLO\) paragraphs\(c\.privacyBody, root\)/);
});

// The page as a player sees it: tests/fixtures/legal1_render.mjs runs renderDemoPage against a DOM stand-in.
function rendered(kind, language, online) {
  const script = fileURLToPath(new URL('./fixtures/legal1_render.mjs', import.meta.url));
  const out = execFileSync(process.execPath, [script, kind, language, ...(online ? ['online'] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  return JSON.parse(out);
}

test('rendered online pages: date line, headed sections, contact link, retention summary in the page language, no draft', () => {
  for (const language of ['vi', 'en']) for (const kind of ['terms', 'privacy']) {
    const page = rendered(kind, language, true), text = page.nodes.map(n => n.text).join('\n');
    assert.doesNotMatch(text, DRAFT, `${kind}/${language}`);
    assert.equal(page.nodes.find(n => n.className === 'demo-updated').text, COPY[language].updated);
    assert.deepEqual(page.nodes.filter(n => n.tag === 'h2').map(n => n.text), COPY[language][kind + 'Sections'].map(s => s.h));
    assert.deepEqual(page.nodes.filter(n => n.tag === 'p').map(n => n.text).slice(2), COPY[language][kind + 'Sections'].flatMap(s => s.p));
    assert.ok(page.nodes.some(n => n.tag === 'a' && n.href === 'mailto:hotro@phocang.app'));
    const summary = page.nodes.filter(n => n.tag === 'details');
    assert.deepEqual(summary.map(n => n.lang), kind === 'privacy' ? [language] : []);
  }
  const download = rendered('download', 'vi', true).nodes.map(n => n.text).join('\n');
  assert.doesNotMatch(download, DRAFT); assert.ok(download.includes(COPY.vi.installBody));
});

test('rendered solo pages are unchanged: plain paragraphs, no date line, no retention summary', () => {
  for (const language of ['vi', 'en']) {
    const page = rendered('privacy', language, false);
    assert.equal(page.nodes.some(n => n.tag === 'h2' || n.className === 'demo-updated' || n.tag === 'details'), false);
    assert.deepEqual(page.nodes.filter(n => n.tag === 'p').map(n => n.text).slice(1), SOLO_COPY[language].privacyBody);
  }
});

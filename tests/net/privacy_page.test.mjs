// Current demo privacy: bounded evidence, private audience, age/local storage,
// account erasure and deliberate navigation. Browser QA also checks solo/online selection.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../privacy.html', import.meta.url), 'utf8');
const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
// PRE-C2C replaces the obsolete numbered policy with current demo retention.
const section = () => text;

test('chat stays in RAM; report context has 30/90 day bounds', () => {
  const s3 = section(3);
  assert.match(s3, /Chat thường.*chỉ giữ tạm trong RAM/);
  assert.match(s3, /Ngữ cảnh báo cáo đã xử lý: 30 ngày/);
  assert.match(s3, /tối đa 90 ngày/);
});

test('private evidence preserves audience and omits street location; reporter IP expires', () => {
  const s2 = section(2);
  assert.match(s2, /vị trí trong game/);
  assert.match(s2, /IP người báo cáo: 30 ngày/);
  assert.match(s2, /trong phạm vi người được đọc/);
  assert.match(s2, /tin riêng và chat nhà không kèm vị trí phố/);
});

test('report metadata expires in 365 days; dismissed reports 90 days; IP 30 days', () => {
  const s4 = section(4);
  assert.match(s4, /IP người báo cáo: 30 ngày/);
  assert.match(s4, /Báo cáo bỏ qua: 90 ngày/);
  assert.match(s4, /siêu dữ liệu báo cáo đã xử lý hoặc còn mở: tối đa 365 ngày/);
});

test('age stores a band, not birth year; solo discloses local age and progress keys', async () => {
  const s6 = section(6);
  assert.match(s6, /nhóm tuổi/);
  assert.match(s6, /lưu nhóm tuổi thay vì năm sinh/);
  const { SOLO_COPY } = await import('../../js/solo_content.js');
  for (const lang of ['vi', 'en']) {
    const copy = SOLO_COPY[lang].privacyBody.join(' ');
    for (const key of ['phocang.age16', 'hp3d.navIntent', 'hp3d.home.solo.v1', 'hp3d.quan.solo.v1', 'hp3d.interior.solo.v1']) assert.ok(copy.includes(key), key);
    assert.match(copy, lang === 'vi' ? /Năm sinh không được lưu/ : /birth year is not stored/);
  }
});

test('erasure covers account and Supabase identity; switching play data off deletes recorded sessions; retention online only', async () => {
  const s8 = section(8);
  assert.match(s8, /giữ tới khi xử lý xoá tài khoản/);
  assert.match(s8, /Yêu cầu xoá bao gồm danh tính Supabase/);
  // PLAYDATA1 20/11/2026: no separate consent any more; switching play-data recording off is what deletes the sessions.
  assert.match(s8, /Tắt ghi dữ liệu chơi sẽ xoá các phiên đã ghi/);
  assert.doesNotMatch(text, /đồng ý riêng|separately consented|phiên chi tiết|detailed sessions/);
  const demo = fs.readFileSync(new URL('../../js/demo.js', import.meta.url), 'utf8');
  assert.match(demo, /!PUBLIC_SOLO && retention && kind === 'privacy'/);
  const { COPY } = await import('../../js/demo_content_online.js');
  assert.match(COPY.vi.privacyBody.join(' '), /tài khoản bị cấm/);
  assert.doesNotMatch(s8, /không còn tên bạn\)/, 'câu cũ chỉ nói "không còn tên" (dòng chat cũng đã bị xoá)');
});

test('không email / điện thoại / mailto; link "Về trang chơi" ghi hp3d.navIntent (bootguard không đếm là tải lại)', () => {
  assert.doesNotMatch(html, /mailto:|@[a-z0-9-]+\.[a-z]{2,}|\[liên hệ\]/i);
  assert.doesNotMatch(text, /\b0\d{9}\b/);
  const demo = fs.readFileSync(new URL('../../js/demo.js', import.meta.url), 'utf8');
  assert.match(demo, /sessionStorage\.setItem\('hp3d\.navIntent'/);
  assert.match(demo, /mailto:hotro@phocang\.app/);
});

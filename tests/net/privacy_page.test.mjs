// Đợt 0 vòng sửa 1 — privacy.html phải nói ĐÚNG những gì máy chủ/client làm (các phát hiện về trang chính sách):
// dòng bị chặn có địa chỉ/số điện thoại vẫn nằm trong nhật ký 14 ngày + báo cáo ≤ 90 ngày; nhật ký chat có vị trí nhân vật;
// IP người báo cáo xoá sau 30 ngày; báo cáo chưa xử lý xoá sau 365 ngày; báo cáo tự động của bộ lọc; dữ liệu lưu trên máy
// (tài khoản + nhóm tuổi, dấu "Dưới 12" 24 giờ, dấu hết giờ, dấu đã xin xoá); sau khi xoá: dòng chat trong báo cáo thành
// "người chơi đã xoá"; tài khoản bị cấm chưa gửi được yêu cầu; link "Về trang chơi" ghi mốc điều hướng có chủ ý.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../privacy.html', import.meta.url), 'utf8');
const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const section = (n) => {
  const i = html.indexOf(`<h2>${n}.`);
  const j = html.indexOf('<h2>', i + 4);
  assert.ok(i >= 0, `mục ${n}`);
  return html.slice(i, j < 0 ? undefined : j).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
};

test('§3: không còn hứa tuyệt đối "không lưu địa chỉ nhà" — nói rõ dòng bị chặn giữ 14 ngày / tối đa 90 ngày', () => {
  const s3 = section(3);
  assert.match(s3, /gõ số điện thoại, địa chỉ nhà/);
  assert.match(s3, /14 ngày/);
  assert.match(s3, /tối đa 90 ngày/);
});

test('§2: nhật ký chat có vị trí nhân vật; IP người báo cáo xoá sau 30 ngày; có báo cáo tự động của bộ lọc', () => {
  const s2 = section(2);
  assert.match(s2, /vị trí của nhân vật/);
  assert.match(s2, /bị xoá sau 30 ngày/);
  assert.match(s2, /Báo cáo tự động của bộ lọc/);
});

test('§4: bảng thời hạn có IP người báo cáo (30 ngày) và báo cáo chưa xử lý (365 ngày)', () => {
  const s4 = section(4);
  assert.match(s4, /Địa chỉ IP của người báo cáo xoá sau 30 ngày/);
  assert.match(s4, /Báo cáo chưa được xử lý \(biệt danh, lý do\) xoá sau 365 ngày/);
});

test('§6: liệt kê dữ liệu trên máy — tài khoản + nhóm tuổi, dấu "Dưới 12", dấu hết giờ, dấu đã xin xoá', () => {
  const s6 = section(6);
  assert.match(s6, /nhóm tuổi/);
  assert.match(s6, /Dưới 12 tuổi/);
  assert.match(s6, /hết giờ chơi hôm nay/);
  assert.match(s6, /đã gửi yêu cầu xoá tài khoản/);
});

test('§8: dòng chat trong báo cáo thành "người chơi đã xoá", báo cáo bộ lọc bị xoá, tài khoản bị cấm, báo khi ngoại tuyến', () => {
  const s8 = section(8);
  assert.match(s8, /người chơi đã xoá/);
  assert.match(s8, /báo cáo tự động của bộ lọc/);
  assert.match(s8, /đang bị cấm chơi hiện chưa gửi được yêu cầu xoá/);
  assert.match(s8, /lần mở trò chơi sau trên máy đã gửi yêu cầu/);
  assert.doesNotMatch(s8, /không còn tên bạn\)/, 'câu cũ chỉ nói "không còn tên" (dòng chat cũng đã bị xoá)');
});

test('không email / điện thoại / mailto; link "Về trang chơi" ghi hp3d.navIntent (bootguard không đếm là tải lại)', () => {
  assert.doesNotMatch(html, /mailto:|@[a-z0-9-]+\.[a-z]{2,}|\[liên hệ\]/i);
  assert.doesNotMatch(text, /\b0\d{9}\b/);
  const demo = fs.readFileSync(new URL('../../js/demo.js', import.meta.url), 'utf8');
  assert.match(demo, /sessionStorage\.setItem\('hp3d\.navIntent'/);
  assert.match(demo, /mailto:hotro@phocang\.app/);
});

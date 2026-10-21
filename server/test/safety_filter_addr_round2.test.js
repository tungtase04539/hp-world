// Vòng sửa 2 của Đợt 0 — hồi quy cho bộ dò địa chỉ (js/shared/textfilter.js, addressHit / householdAfter):
//   "Address filter blocks harmless everyday sentences ('nhà 2 vợ chồng', 'nhà 2 phòng ngủ')" — vòng 1 thêm phủ quyết
//   từ hộ gia đình sau số nhà, nhưng phủ quyết theo MỘT từ viết thường nên che mất tên phố bắt đầu bằng từ đó
//   ("ở 15 hàng kênh" lọt, trước vòng 1 vẫn bị chặn). Nay một từ chỉ tự phủ quyết khi ở dạng có dấu không phố nào bắt
//   đầu ("vợ", "phòng", "lầu"); các từ còn lại cần từ thứ hai cũng là từ hộ gia đình / mô tả ("vo chong", "hàng xóm").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';

setLists(readFilterDir().lists);

function address(s) {
  const r = analyzeChat(s);
  assert.equal(r.action, 'block', `${JSON.stringify(s)} → ${r.action} ${r.reasons.join(',')}`);
  assert.ok(r.reasons.includes('address'), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
}
function passes(s) {
  const r = analyzeChat(s);
  assert.equal(r.action, 'pass', `${JSON.stringify(s)} → ${r.action} ${r.reasons.join(',')}`);
}

test('lower-case street names that begin with a household word are still addresses', () => {
  for (const s of ['ở 15 hàng kênh', 'o 15 hang kenh', 'nhà mình ở 15 hàng kênh nhé', 'ở 15 võ nguyên giáp',
    'o 15 vo nguyen giap', 'ở 15 mê linh', 'nhà 20 tam bạc', 'ở 15 Hàng Kênh', 'nhà 12 lạch tray']) address(s);
});

test('a capitalised title + name after the house number is an address ("Ông Ích Khiêm", "Bà Triệu")', () => {
  for (const s of ['nhà 45 Ông Ích Khiêm', 'ở 15 Bà Triệu', 'nhà mình ở 8 Bà Triệu']) address(s);
});

test('household / room counts after "nhà" stay ordinary chat, with or without diacritics', () => {
  for (const s of ['nhà 2 vợ chồng', 'nhà 2 phòng ngủ', 'nhà 3 lầu đẹp', 'nhà 2 vợ chồng son', 'nha 2 vo chong',
    'nha 2 phong ngu', 'nha 3 lau dep', 'nhà 2 gian nhỏ', 'nhà 2 hàng xóm', 'nhà 3 anh em', 'nhà 4 ông bà cháu',
    'nhà 2 con trai', 'nhà 2 căn liền', 'ở nhà 2 mẹ con', 'nhà 3 chị em gái', 'hẻm ba con mèo', 'nhà 5 tầng cao quá',
    'nhà mình có 2 con mèo', 'nhà 2 Anh Em', 'ở 3 Ông Bà']) passes(s);
});

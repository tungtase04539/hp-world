// tests/net/age_change_ui.test.mjs — Đợt 0 fix C-8: nút "Đổi nhóm tuổi" ở chân bảng 👥 Người chơi quanh đây.
//   node --test --test-concurrency=1 tests/net/age_change_ui.test.mjs
// Trước khi sửa: không có đường nào để HẠ nhóm tuổi trong game (trẻ lỡ bấm "Từ 18 tuổi trở lên" phải chịu).
// Sau khi sửa: #ppAge hiện khi tài khoản đã khai nhóm lớn hơn 'u12'; bấm → đóng bảng rồi gọi onChangeAge (net.js mở
// hộp #mpAge chỉ với các nhóm NHỎ HƠN — bộ lọc thuần lowerAgeBands đã test ở quickpanel.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDocument } from './dom_stub.mjs';
import { t, tf, setLang } from '../../js/i18n.js';
import { createChat, lowerAgeBands } from '../../js/ui/chat.js';

globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };

function build(band) {
  globalThis.document = makeDocument();
  let opened = 0;
  const ui = { registerModal() { }, isAnyModalOpen() { return false; } };
  const chat = createChat({
    ui, t, tf, releaseKeys() { }, isTouch: () => false,
    onSend() { return true; }, onReport() { }, onBlock() { return true; }, nameOf: () => '',
    listPlayers: () => [], onDeleteRequest() { },
    onChangeAge: () => { opened++; },
    ageBandOf: () => band,
  });
  return { chat, opened: () => opened, doc: globalThis.document };
}

test('C-8: #ppAge hiện với nhóm 12-13 trở lên, chữ "Đổi nhóm tuổi", bấm → đóng bảng + gọi onChangeAge', () => {
  const { chat, opened, doc } = build('18+');
  chat.showPlayers();
  const btn = doc.getElementById('ppAge');
  assert.ok(btn, 'phải có nút #ppAge trong bảng 👥');
  assert.equal(btn.classList.contains('hidden'), false, 'nhóm 18+ phải thấy nút đổi nhóm');
  assert.equal(btn.textContent, t('ageChangeBtn'));
  btn.click();
  assert.equal(opened(), 1, 'bấm nút phải gọi onChangeAge');
  assert.equal(chat.playersOpen, false, 'phải đóng bảng 👥 trước khi mở hộp');
});

test('C-8: nhóm u12 / chưa khai (null) / không rõ → ẩn nút (không còn nhóm nào nhỏ hơn để chọn)', () => {
  for (const band of ['u12', null, undefined, 'bogus']) {
    const { chat, doc } = build(band);
    chat.showPlayers();
    assert.equal(doc.getElementById('ppAge').classList.contains('hidden'), true, `nhóm ${band} phải ẩn nút`);
    chat.hidePlayers();
  }
});

test('C-8: lowerAgeBands chỉ trả các nhóm NHỎ HƠN, đúng thứ tự nhỏ → lớn, gồm cả u12', () => {
  assert.deepEqual(lowerAgeBands('18+'), ['u12', '12-13', '14-15', '16-17']);
  assert.deepEqual(lowerAgeBands('16-17'), ['u12', '12-13', '14-15']);
  assert.deepEqual(lowerAgeBands('14-15'), ['u12', '12-13']);
  assert.deepEqual(lowerAgeBands('12-13'), ['u12']);
  for (const bad of ['u12', null, undefined, '', '18', 18, {}, []]) assert.deepEqual(lowerAgeBands(bad), [], `không có lựa chọn cho ${String(bad)}`);
});

test('C-8: khoá i18n mới có đủ bản vi (có dấu) và en', () => {
  assert.equal(t('ageChangeBtn'), 'Đổi nhóm tuổi');
  assert.equal(t('ageChangeTitle'), 'Đổi nhóm tuổi');
  assert.equal(t('ageChangeNote'), 'Bạn chỉ có thể chọn nhóm tuổi nhỏ hơn nhóm hiện tại. Muốn đổi lên nhóm lớn hơn thì không tự đổi được trong trò chơi.');
  assert.equal(t('ageChanged'), 'Đã đổi nhóm tuổi.');
  assert.match(t('ageChangeNote'), /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i);
  setLang('en');
  assert.equal(t('ageChangeBtn'), 'Change age group');
  assert.equal(t('ageChangeTitle'), 'Change age group');
  assert.match(t('ageChangeNote'), /younger than your current one/);
  assert.equal(t('ageChanged'), 'Age group changed.');
  setLang('vi');
});

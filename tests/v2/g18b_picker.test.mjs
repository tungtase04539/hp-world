import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pickerModel, pickerLayout, confirmNeeded } from '../../js/phone/origin.js';
const read = path => JSON.parse(fs.readFileSync(new URL('../../content/v2/' + path + '.json', import.meta.url), 'utf8'));
const tables = { origins: read('origin/origins'), economy: read('economy'), jobs: read('jobs') };
// Binding D1 §11.2 copy, independent of production's display constants.
const expected = [
  ['sinh_vien', 'Sinh viên', 'Năm cuối, máy ảnh cũ và cả thành phố để khám phá.', 'Minh', 'Nhà hát – Quán hoa', 'Hướng dẫn viên / chụp ảnh', 'Máy ảnh cũ', 'Khoa, Anh Phúc, Bác Trực', 'nhóm nghề Dịch vụ'],
  ['dan_chai', 'Dân chài', 'Lớn lên bên sông Tam Bạc, quen nước quen gió.', 'Chú Lộc', 'Tam Bạc – Chợ Sắt', 'Ngư dân sông', 'Cần câu tre + 10 mồi', 'Cô Hoà, Bác Hải, Bảo', 'nhóm nghề Dịch vụ'],
  ['van_phong', 'Dân văn phòng', 'Bỏ bàn giấy, muốn tự làm một thứ của riêng mình.', 'Chị Hồng', 'Phố cổ Hoàng Văn Thụ', 'Bán hàng chợ / cà phê', 'Xe đạp', 'Anh Quang, Bà Quỳnh, Chị Lan', 'nhóm Dịch vụ và Ẩm thực'],
  ['tho_cang', 'Thợ cảng', 'Đôi tay quen hàng nặng, tai quen còi tàu.', 'Chú Thắng', 'Cảng Hoàng Diệu', 'Bốc xếp', 'Găng tay + mũ bảo hộ', 'Anh Mạnh, Chị Duyên, Bác Bảy', 'nhóm nghề Cảng'],
  ['bep_que', 'Người bếp quê', 'Mang theo con dao bếp và công thức của mẹ.', 'Cô Nụ', 'Nhà hát – Quán hoa', 'Phụ bếp / bánh đa cua', 'Bộ dao bếp', 'Cô Ba, Chị Nga, Cô Kim', 'nhóm nghề Ẩm thực'],
  ['tai_xe', 'Tài xế', 'Thuộc đường hơn thuộc tên phố.', 'Chú Lâm', 'Ga – Lương Khánh Thiện', 'Xe ôm / giao hàng', '3 ngày thuê xe máy miễn phí', 'Chị Bình, Anh Hiền, Anh Đạt', 'nhóm nghề Vận tải'],
];
test('six cards use economy order and the exact Vietnamese D1 hooks, names, rows and bonuses', () => {
  const model = pickerModel(tables);
  assert.equal(model.title, 'Bạn đến Hải Phòng thế nào?');
  assert.equal(model.sub, 'Chọn một xuất thân. Mọi nghề vẫn mở cho mọi người, tiền khởi đầu như nhau: 150.000 đ.');
  assert.equal(model.role, 'radiogroup');
  assert.deepEqual(model.cards.map(c => c.id), tables.economy.origins.map(o => o.id));
  expected.forEach(([id, name, hook, ...rows], i) => {
    const card = model.cards[i], group = rows.pop();
    assert.deepEqual([card.id, card.name, card.hook], [id, name, hook]);
    assert.equal(card.role, 'radio');
    assert.deepEqual(card.rows.map(r => r.label), ['Người dẫn', 'Bắt đầu ở', 'Nghề gợi ý', 'Đồ mang theo', 'Đã quen', 'Ưu đãi']);
    assert.deepEqual(card.rows.map(r => r.value), [...rows, `+10 % kinh nghiệm ${group} trong 10 giờ chơi đầu`]);
    assert.equal(card.confirm, `Bắt đầu với ${name}`);
  });
});
test('existing players get exact title, preservation copy and one-time confirmation; new players confirm directly', () => {
  const model = pickerModel({ ...tables, legacy: true });
  assert.equal(model.title, 'Bạn ở phố từ trước — kể lại chuyện của mình nhé');
  assert.equal(model.sub, 'Chọn một xuất thân. Mọi nghề vẫn mở cho mọi người, tiền khởi đầu như nhau: 150.000 đ. Không mất gì đã có.');
  assert.equal(model.confirmNeeded, true);
  for (const card of model.cards) assert.deepEqual(card.confirmation, { title: `Chọn ${card.name}? Chỉ chọn một lần.`, accept: 'Chọn', review: 'Xem lại' });
  assert.equal(confirmNeeded(false), false); assert.equal(confirmNeeded(true), true);
  assert.equal(pickerModel(tables).confirmNeeded, false);
});
test('English hooks/place copy comes from origins; all rows remain readable without a DOM', () => {
  const model = pickerModel({ ...tables, lang: 'en' });
  for (const card of model.cards) {
    const raw = tables.origins.rows.find(row => row.id === card.id);
    assert.equal(card.hook, raw.hook.en); assert.equal(card.rows[1].value, raw.startPlace.en);
    assert.ok(card.rows.every(row => row.label && row.value));
  }
});
test('PC dialog, portrait carousel and landscape grid use the D1 breakpoints', () => {
  assert.equal(pickerLayout({ width: 1280, height: 800 }), 'dialog');
  assert.equal(pickerLayout({ width: 920, height: 640 }), 'dialog');
  assert.equal(pickerLayout({ width: 390, height: 844 }), 'carousel');
  assert.equal(pickerLayout({ width: 844, height: 390 }), 'grid');
});

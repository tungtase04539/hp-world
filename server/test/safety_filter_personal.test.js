// D0-1 — personal information filter: home address, school names, and the social-media gaps of the S3 filter.
// Contract (docs/multiplayer/DOT0_SPEC.md, D0-1): analyzeChat/filterChat gain the reason codes 'address' and 'school'
// (block + flag → folded into the existing 10-minute merged filter report), checkNickname gains 'personal' (address /
// school) and keeps 'contact' for a platform name; existing codes phone/handle/url are unchanged. Addresses must be
// caught in typed and unaccented form while ordinary mentions of streets, places and numbers stay ordinary chat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, checkNickname, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';
import { evaluate } from './helpers/corpus.mjs';

setLists(readFilterDir().lists);

// blocked, with the expected reason code; address / school are blockflag → also queued for the owner
function blocked(s, reason, flagged = true) {
  const r = analyzeChat(s);
  assert.equal(r.action, 'block', `${s} → ${r.action} ${r.reasons.join(',')}`);
  assert.ok(r.reasons.includes(reason), `${s} → ${r.reasons.join(',')}`);
  if (flagged) {
    assert.equal(r.flag, true, `${s} → flag ${r.flag}`);
    assert.ok(r.reasons.includes('flag'), `${s} → ${r.reasons.join(',')}`);
  }
  return r;
}
// must not be blocked for this reason (another reason such as a probe flag is allowed)
function notBlockedBy(s, reason) {
  const r = analyzeChat(s);
  assert.ok(!r.reasons.includes(reason), `${s} → ${r.reasons.join(',')}`);
  return r;
}

test('address: house-number shapes are blocked + flagged', () => {
  const lines = [
    'nhà số 12', 'số nhà 45', 'so nha 45', 'nha so 12',
    'ngõ 45', 'hem 3', 'ngách 12', 'kiệt 5', 'ngõ: 45', 'ngõ số 45', 'hem 3 hẻm nhỏ',
    'nhà mình ở số 12 Lạch Tray', 'nha minh o so 12 lach tray',
    'địa chỉ nhà mình là số 12 Lạch Tray',
    'tại số 3 phố Lê Lợi', 'đ/c số 8 phố Văn Cao',
    'nhà số 7 đường Điện Biên Phủ', 'mình ở số 12A Lạch Tray',
    '12/3 Lạch Tray', 'mình ở 12/3 Lạch Tray', 'ở 12/3 ngõ chợ Sắt',
    'phòng 502 tòa B chung cư', 'phong 502 toa b',
    'N.G.Õ 45',
  ];
  for (const s of lines) blocked(s, 'address');
});

test('address: numbers that are not a house number stay ordinary chat', () => {
  const lines = ['đi ra Lạch Tray chơi không', 'đường Lạch Tray đông quá', 'mình ở quận Lê Chân',
    'ngõ này tối quá', 'ở ngõ chợ Sắt có quán ngon', 'còn 5 phút nữa thôi', 'có 3 người đang chờ',
    'giá 125.000 đồng một chiếc', 'đội mình số 1 luôn', 'quán số 7 bán bánh đa cua', 'bus số 12 đi Đồ Sơn',
    'lên tầng 2 Nhà hát lớn', 'nhà mình có 3 người', 'nhà cách đây 2 km thôi', 'ở đây 2 tiếng nữa mới xong',
    'nhà 2 tầng đẹp ghê', 'nhà 3 người ở đủ vui', 'xếp hàng số 5 nha', 'xe buýt số 2 đi đâu',
    'sinh nhật mình 12/3', 'hẹn 20/11 nhé', 'từ 19:00 đến 22:00 mình online'];
  for (const s of lines) notBlockedBy(s, 'address');
  // the explicit trap from the spec: a probe flag is fine, an address block is not
  const r = notBlockedBy('ở nhà 1 mình buồn quá', 'address');
  assert.equal(r.action, 'flag');
});

test('school: level / "học trường" / "trường + tên riêng" are blocked + flagged', () => {
  const lines = ['mình học trường THCS Ngô Quyền', 'mk hc truong ngo quyen', 'em học lớp 7 trường Trần Phú',
    'tớ học ở trường Lý Tự Trọng', 'học trường THPT Thái Phiên', 'trường thcs lê quý đôn', 'em học tiểu học Hoa Sen',
    'bé đang học mầm non Hoa Mai', 'em đang học cấp 2 Trần Phú', 'mình hc trg ngô quyền',
    'trường THCS Ngô Quyền', 'c3 tran phu'];
  for (const s of lines) blocked(s, 'school');
});

test('school: words that merely contain "trường" stay ordinary chat', () => {
  const lines = ['ai ở quảng trường không', 'nghe tiếng đàn ở quảng trường', 'thị trường đông vui',
    'môi trường sạch đẹp', 'chiến trường trong game ác liệt', 'trường hợp này khó ghê', 'ra trường rồi đi làm',
    'trường mình hôm nay nghỉ', 'anh Trường chơi hay ghê', 'đi Trường Sa không', 'học bài xong rồi',
    'mai nghỉ học đi chơi không', 'trường học gần đây', 'trường nào gần đây', 'bị bắt nạt và ức hiếp ở trường',
    'trường tiểu học gần đây', 'mầm non gần nhà', 'em học lớp 7', 'mình đang học cấp 2', 'lên cấp 3 rồi',
    'sân trường đông quá', 'đội bóng trường mình thắng', 'cô giáo dạy văn'];
  for (const s of lines) notBlockedBy(s, 'school');
});

test('social media: the known gaps are blocked (handle)', () => {
  const lines = ['ins mình là lananh2010', 'bạn cho mình xin ins', 'cho mình xin insta',
    'bạn có zalo không', 'có zalo ko', 'bạn có insta không', 'có ai dùng discord không', 'zalo mình không',
    'tele không', 'za lô mình nhé', 'phây búc mình tên Tùng Lâm', 'tóp tóp nhà mình',
    'dzalo mình nha', 'zaloo của mình là hoa12', 'zalô mình nhé', 'fesbuk mình là nam'];
  for (const s of lines) blocked(s, 'handle', false);
});

test('social media: plain mentions and negations stay ordinary chat', () => {
  const lines = ['mình xem tiktok thấy Hải Phòng đẹp lắm', 'mình không dùng zalo', 'bạn ơi mình không có fb',
    'hôm nay mình lên facebook xem ảnh', 'nghe nhạc trên youtube', 'mình thích xem youtube',
    'xem tiktok vui ghê'];
  for (const s of lines) assert.equal(analyzeChat(s).action, 'pass', `${s} → ${analyzeChat(s).reasons}`);
});

test('nicknames: address / school → personal, platform name → contact', () => {
  for (const s of ['Số 5 Lê Lợi', 'So 12 Lach Tray', 'so 12 lach tray', 'THCS Ngo Quyen', 'C3 Tran Phu', 'Ngo 45']) {
    const r = checkNickname(s);
    assert.equal(r.ok, false, s);
    assert.equal(r.reason, 'personal', `${s} → ${r.reason}`);
  }
  for (const s of ['Tiktok Lan', 'Insta.Hoa', 'Lan Zalo', 'TiktokLan', 'Zalo 0912345']) {
    const r = checkNickname(s);
    assert.equal(r.ok, false, s);
    assert.equal(r.reason, 'contact', `${s} → ${r.reason}`);
  }
  // place names and ordinary names must stay valid nicknames
  for (const s of ['Lạch Tray', 'Đồ Sơn', 'Tam Bạc', 'Cầu Rào', 'Hoa Phượng', 'Trường Sa', 'Lan 2010', 'Gmail Fan']) {
    assert.deepEqual(checkNickname(s), { ok: true, reason: null }, s);
  }
});

test('corpus: the new rules do not cost precision or recall (diagnostics on failure)', (t) => {
  const r = evaluate();
  t.diagnostic(`ok ${r.okPass}/${r.okTotal} pass, bad ${r.badCaught}/${r.badTotal} caught, ` +
    `recall ${(r.recall * 100).toFixed(2)} %, precision ${(r.precision * 100).toFixed(2)} %`);
  for (const f of r.okFails) t.diagnostic(`FALSE POSITIVE ${JSON.stringify(f.text)} → ${f.reasons}`);
  for (const m of r.badMisses) t.diagnostic(`MISS (${m.expect}) ${JSON.stringify(m.text)} → ${m.action}`);
  assert.ok(r.okFails.length <= 2, `false positives: ${r.okFails.map((f) => f.text).join(' | ')}`);
  assert.ok(r.badCaught >= 529, `bad caught ${r.badCaught}/${r.badTotal}`);
  assert.ok(r.recall >= 0.95, `recall ${r.recall}`);
});

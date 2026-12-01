// Vòng sửa 1 của Đợt 0 — hồi quy cho bộ lọc chữ (js/shared/textfilter.js):
//   F-A  chữ Latin giả (ᴢ U+1D22, Ƶ, ʐ, ɭ) lách bộ dò handle và bộ kiểm biệt danh
//   F-B  "TikTok Lan" / "FaceBook Lan" / "YouTube Lan" lọt vì tách camelCase
//   F-C  tên Hải Phòng có âm tiết đầu trùng hạt (Hồng Bàng, Tô Hiệu, Đà Nẵng)
//   F-D  địa chỉ dạng "nhà mình 12 …", "số 12 …", "… số 12", ngõ dính số, số bằng chữ, số Ả Rập
//   F-E  biệt danh dính địa chỉ / trường / lớp, "Trường mình là Trần Phú"
//   F-F  "phải" bị nhầm là "phây"
//   F-G  "nhà 2 vợ chồng", "nhà 2 phòng ngủ", "nhà 3 lầu đẹp" bị nhầm là địa chỉ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, checkNickname, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';
import { evaluate } from './helpers/corpus.mjs';

setLists(readFilterDir().lists);

function blocked(s, reason) {
  const r = analyzeChat(s);
  assert.equal(r.action, 'block', `${JSON.stringify(s)} → ${r.action} ${r.reasons.join(',')}`);
  if (reason) assert.ok(r.reasons.includes(reason), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
  return r;
}
function passes(s) {
  const r = analyzeChat(s);
  assert.equal(r.action, 'pass', `${JSON.stringify(s)} → ${r.action} ${r.reasons.join(',')}`);
  return r;
}
function nickReason(s, reason) {
  const r = checkNickname(s);
  assert.equal(r.ok, false, `${JSON.stringify(s)} → accepted`);
  assert.equal(r.reason, reason, `${JSON.stringify(s)} → ${r.reason}`);
}
function nickOk(s) {
  assert.deepEqual(checkNickname(s), { ok: true, reason: null }, JSON.stringify(s));
}

// F-A: a Latin look-alike is folded to its Latin letter and marked confusable, so the handle detector sees "zalo" and
// the message carries 'mixed_script'; a nickname refuses the character outright ('chars').
test('F-A: Latin look-alike letters do not hide a platform name in chat', () => {
  const lines = ['ᴢalo không', 'ʐalo không', 'zaɭo không', 'Ƶalo không', 'cho xin ᴢalo', 'kết bạn ᴢalo nhé',
    'ib ᴢalo 0912', 'face ᴢalo'];
  for (const s of lines) {
    const r = blocked(s, 'handle');
    assert.ok(r.reasons.includes('mixed_script'), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
  }
});

test('F-A: a nickname may use only the Vietnamese alphabet — look-alikes are refused as chars', () => {
  for (const s of ['ᴢalo Lan', 'Lan ᴢalo', 'Ƶalo Lan', 'ʐalo Lan', 'Zaɭo Lan', 'Lan Ƶalo']) nickReason(s, 'chars');
  // every Vietnamese letter (with its tone / quality marks) and đ/Đ is still fine
  for (const s of ['Nguyễn Thị Hường', 'Phạm Đức', 'Lạch Tray', 'Đức Anh', 'Bí Đỏ', 'Hải.Phòng']) nickOk(s);
});

// F-B: the whole camelCase chunk and runs of its parts are platform names, and so are adjacent chunks ("Za Lo").
test('F-B: camelCase platform names in nicknames are contact info', () => {
  for (const s of ['TikTok Lan', 'Lan TikTok', 'FaceBook Lan', 'YouTube Lan', 'TikTokLan', 'LanYouTube',
    'Tik Tok Lan', 'Za Lo Lan']) nickReason(s, 'contact');
  // ordinary names and ambiguous platform words stay valid
  for (const s of ['Gmail Fan', 'Face Lan', 'Lan Anh', 'Minh Trường', 'Lan 2010']) nickOk(s);
});

// F-C: Hồng / Tô / Đà are names when capitalised (or accented), not the particles không / tớ / đã.
test('F-C: Hải Phòng names whose first syllable folds to a particle block as school / address', () => {
  for (const s of ['mình học THCS Hồng Bàng', 'tớ học THPT Tô Hiệu', 'em học THCS Đà Nẵng',
    'mình học trường Tô Hiệu', 'mình học trường Hồng Bàng', 'lop 7a3 thcs hong bang', 'lớp 7A trường Hồng Bàng',
    'mình học trường hồng bàng']) {
    blocked(s, 'school');
  }
  for (const s of ['mình ở 45 Tô Hiệu', 'mình ở 12 Hồng Bàng']) blocked(s, 'address');
  // the particles themselves stay ordinary chat
  for (const s of ['mình ở 12 tô phở', 'tớ không biết phải làm sao', 'mình đã ăn cơm rồi', 'không sao đâu']) passes(s);
});

// F-D: the context word may sit up to three words before the number; the number may close the sentence; an alley word
// may be glued to its number; number words count right after an alley / "số nhà"; non-ASCII digits are digits.
test('F-D: common address formats and evasions are blocked', () => {
  const lines = ['nhà mình 12 Lạch Tray', 'nhà tớ 45 Tô Hiệu', 'số 12 Lạch Tray', 'số 12 đường Lạch Tray',
    'mình ở lạch tray số 12', 'nhà mình ở Lạch Tray, số 12 nhé', 'ngõ45 lạch tray', 'ngõ bốn lăm',
    'nhà số mười hai lạch tray', 'nh4 s0 12 L4ch Tr4y', 'hẻm ba', 'kiệt bảy', 'ở 12/5 hẻm 45 Lạch Tray'];
  for (const s of lines) blocked(s, 'address');
  blocked('ngõ ٤٥', 'address');
  blocked('٠٩١٢٣٤٥٦٧٨', 'phone');
});

test('F-D: numbers that are not a house number stay ordinary chat', () => {
  for (const s of ['đội mình số 1', 'bus số 12 đi Đồ Sơn', 'quán số 7', 'lên tầng 2 Nhà hát', 'còn 5 phút',
    '3 người', 'giá 125.000', 'ở nhà 1 mình buồn quá', 'nhà mình có 3 người', 'ở đây 2 tiếng nữa',
    'nhà cách đây 2 km thôi', 'mình ngồi ghế số 4', 'áo số 10 của đội', 'xe số 7 đi chậm quá', 'vé số 12 hết rồi',
    'bàn số 3 có khách', 'nhà mình ở tổ 4', 'mình ở 12 tô phở']) {
    const r = analyzeChat(s);
    assert.ok(!r.reasons.includes('address'), `${JSON.stringify(s)} → ${r.reasons.join(',')}`);
  }
});

// F-E: a nickname has no sentence context, so glued / camelCase address and class forms are split and checked.
test('F-E: nickname address / school / class forms are personal', () => {
  for (const s of ['Ngo45 LachTray', 'Lan Ngo45', '12LachTray', 'So12 Lach Tray', 'So12LachTray', '12 Lach Tray',
    'Cap2 NgoQuyen', 'TruongNgoQuyen', 'Lop7A3 NgoQuyen', 'Hoa 7A3 Tran Phu', 'Trường Trần Phú', 'trường Trần Phú']) {
    nickReason(s, 'personal');
  }
  for (const s of ['Lạch Tray', 'Đồ Sơn', 'Tam Bạc', 'Cầu Rào', 'Hoa Phượng', 'Trường Sa', 'Hoàng Sa', 'Lan 2010',
    'Trường Giang', 'Minh Trường', 'Nguyen Truong', 'Lan HongBang', 'Gmail Fan', 'Face Lan']) nickOk(s);
});

test('F-E: a sentence-initial "Trường mình là …" is a school name', () => {
  for (const s of ['Trường mình là Trần Phú', 'trường mình là Trần Phú', 'trường em là Ngô Quyền']) blocked(s, 'school');
  for (const s of ['trường mình hôm nay nghỉ', 'sân trường đông quá', 'đội bóng trường mình thắng']) passes(s);
});

// F-F: "phải" / "phai" / "phái" canon to the key of "phây" but are not spellings of it; the platform name still blocks.
test('F-F: the common word "phải" is not a platform name', () => {
  for (const s of ['mình phải qua nhà bạn', 'phải vào lớp rồi', 'mình phải là người thắng', 'phải theo đội trưởng',
    'phai qua', 'đi đường Lạch Tray rồi rẽ phải']) passes(s);
  for (const s of ['phây qua', 'fb là abc', 'fây là abc']) blocked(s, 'handle');
});

// F-G: a household / room count after "nhà" is not a street name.
test('F-G: "nhà 2 vợ chồng" / "nhà 2 phòng ngủ" / "nhà 3 lầu đẹp" are ordinary chat', () => {
  for (const s of ['nhà 2 vợ chồng', 'nhà 2 phòng ngủ', 'nhà 3 lầu đẹp', 'nhà 2 gian nhỏ', 'nhà 5 tầng cao quá',
    'nhà mình có 2 con mèo']) passes(s);
  for (const s of ['nhà 12 Lạch Tray', 'ở 15 đường Lê Lợi']) blocked(s, 'address');
});

test('corpus: the round-1 rules cost no precision or recall', (t) => {
  const r = evaluate();
  t.diagnostic(`ok ${r.okPass}/${r.okTotal} pass, bad ${r.badCaught}/${r.badTotal} caught, ` +
    `recall ${(r.recall * 100).toFixed(2)} %, precision ${(r.precision * 100).toFixed(2)} %`);
  for (const f of r.okFails) t.diagnostic(`FALSE POSITIVE ${JSON.stringify(f.text)} → ${f.reasons}`);
  for (const m of r.badMisses) t.diagnostic(`MISS (${m.expect}) ${JSON.stringify(m.text)} → ${m.action}`);
  assert.ok(r.okFails.length <= 2, `false positives: ${r.okFails.map((f) => f.text).join(' | ')}`);
  assert.ok(r.badCaught >= 620, `bad caught ${r.badCaught}/${r.badTotal}`);
  assert.ok(r.recall >= 0.95, `recall ${r.recall}`);
});

// Opus (vòng sửa 1): chỉ đường / số trong game, MỘT chữ số sau "ngõ/hẻm" trước danh từ, số giữa biệt danh
test('Opus: directions, game words, one number word before a noun and mid-nickname numbers stay ordinary', () => {
  for (const s of ['rẽ phải ở ngã 3 Lạch Tray', 'ở map 2 Lạch Tray', 'ở màn 3 Hồ Sen khó quá', 'ở cổng 3 sân vận động',
    'hẻm ba con mèo', 'ở ngõ một mình']) {
    const r = analyzeChat(s);
    assert.notEqual(r.action, 'block', `${JSON.stringify(s)} → ${r.action} ${r.reasons.join(',')}`);
  }
  for (const s of ['hẻm ba', 'kiệt bảy', 'ngõ ba Lạch Tray', 'nhà của mình 12 Lạch Tray']) blocked(s, 'address');
  for (const n of ['Lan 2 Mai', 'Team 2 Lan', 'Top1 Lan']) assert.equal(checkNickname(n).ok, true, n);
  for (const n of ['Hoa 12 Lach Tray', '12 Lach Tray', 'So 1 Lan']) assert.equal(checkNickname(n).reason, 'personal', n);
});

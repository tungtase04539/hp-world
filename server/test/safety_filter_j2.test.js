import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, filterChat, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';
import { registerHooks } from 'node:module';
import { CHANNEL } from '../../js/shared/protocol.js';

// Observe the real private moderation entry point, including calls whose DB write later fails.
let flagReports = 0;
const counter = Symbol.for('j2f.address.flagReport');
globalThis[counter] = () => flagReports++;
const hook = registerHooks({ load(url, context, next) {
  const result = next(url, context);
  if (!url.endsWith('/server/src/chat/index.js')) return result;
  const source = String(result.source);
  const needle = 'function flagReport(session, line, f) {';
  assert.ok(source.includes(needle));
  return { ...result, source: source.replace(needle, `${needle} globalThis[Symbol.for('j2f.address.flagReport')]();`) };
} });
const { createChat } = await import('../src/chat/index.js');
hook.deregister();

setLists(readFilterDir().lists);

for (const text of ['nhà tớ ở 7 anh dũng', 'ở 15 chu văn an nhé', 'ở 7 anh dũng', 'o 12 ba trieu', 'ở 45 ông ích khiêm',
  // J2F review: a pair veto's first syllable alone is still a name ("anh Thu", "anh Cảnh", "anh Phú", "anh Linh").
  'nhà 9 anh bình', 'o 7 anh dung', 'ở 12 anh linh', 'ở 8 anh thu', 'ở 3 anh cảnh', 'ở 6 anh phú', 'o 45 ong ich khiem nhe']) {
  test(`J2: lowercase address is blocked: ${text}`, () => {
    for (const filter of [filterChat, analyzeChat]) {
      const result = filter(text);
      assert.equal(result.action, 'block');
      assert.ok(result.reasons.includes('address'));
      assert.ok(result.reasons.includes('flag'));
    }
  });
}

export const reviewerFamilyLines = [
  'nhà có 3 anh lớn', 'ở đây có 3 anh lớn', 'ở 2 anh lớn', 'nhà 2 anh họ',
  'ở 2 bác cháu', 'nhà 2 bác cháu', 'ở 2 cô chú', 'nhà 2 anh sinh đôi',
  'ở 3 cô bé', 'ở 2 bà già', 'ở 3 anh hùng xạ điêu', 'ở 5 anh quản lý',
  'tại 3 anh thợ sửa xe', 'ở 2 cô giáo dạy văn', 'nhà 3 ông thợ mộc',
  'tại 4 anh chàng kia', 'nhà 9 anh bình thường mà', 'ở đây 3 anh lớn đang chơi',
];

export const extraFamilyLines = [
  'nhà có 2 anh họ đang ăn cơm', 'ở đây 3 cô cháu ngồi chơi', 'tại 2 bác cháu cùng chờ xe',
  'nhà 4 cô chú đang nấu ăn', 'ở đây có 2 anh sinh đôi', 'tại 3 anh thợ mộc',
  'nhà có 2 cô giáo nghỉ trưa', 'ở đây 4 anh quản lý đang họp', 'nhà 3 anh chàng vui tính',
  'tại 2 bà già đang kể chuyện', 'ở 4 cô bé chơi nhảy dây', 'nhà có 2 anh lớn trông em',
  'ở đây 2 ông cháu cùng đọc sách', 'nhà có 3 bà cháu đang ăn', 'tại 2 anh em đang đợi',
  'nhà có 2 chị em chơi cờ', 'ở đây 3 chú cháu đang câu cá', 'tại 2 cô bác đang nghỉ',
  'nhà có 3 anh trẻ làm vườn', 'ở đây 2 cô hiền hay giúp đỡ', 'tại 4 anh tốt bụng',
  'nhà có 2 ông nghèo', 'ở đây 3 bà giàu kinh nghiệm', 'tại 2 anh khéo tay',
  'nhà có 3 cô xinh mặc áo xanh', 'ở đây 2 anh công nhân', 'tại 3 bác sĩ đang trực',
  'nhà có 2 anh kỹ sư', 'ở đây 4 cô y tá', 'tại 2 anh tài xế',
  'nhà có 3 anh đầu bếp', 'ở đây 2 anh bảo vệ', 'tại 4 anh lao động',
  'nhà có 2 anh bình thường vẫn vui', 'ở đây 3 anh chiến sĩ', 'tại 2 cô hàng xóm',
];

// J2F host review (31/10): fresh ordinary lines that the delivered J2F veto still blocked + flagged.
export const hostReviewFamilyLines = [
  'ở 2 anh bộ đội', 'nhà 3 anh lính', 'nhà có 2 bác nông dân', 'ở 3 bà cụ', 'ở 2 anh lái xe',
  'nhà mình có 2 bác ruột', 'ở 2 anh rể', 'nhà 2 anh xe ôm', 'nhà 2 bác gái', 'o 2 anh lai xe',
  'nhà 3 cô nhân viên', 'nhà 2 cô thu ngân', 'ở 3 anh thanh niên', 'tại 2 bác xe ôm', 'nha 3 co nhan vien',
  'nhà 2 anh phụ hồ', 'ở 2 anh cảnh sát', 'tại 2 cô hướng dẫn viên', 'ở 2 anh trông xe', 'tại 2 anh kỹ thuật viên',
  'nha 2 anh bo doi', 'ở 2 anh lính cứu hỏa', 'nhà 2 cô lái đò', 'ở 3 chú lái tàu', 'ở 3 anh lái máy xúc',
];

for (const [group, lines] of [['review', reviewerFamilyLines], ['extra', extraFamilyLines], ['host-review', hostReviewFamilyLines]]) {
  for (const text of lines) test(`J2F F1 ${group}: family/count chat has no moderation flag: ${text}`, async () => {
    const chat = createChat();
    const before = flagReports;
    const result = await chat.handle({ accountId: 'family-fixture', playSeconds: 3600 }, CHANNEL.SAY, text);
    assert.equal(flagReports, before, 'ordinary family chat must never call flagReport');
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.flagged, false);
    assert.equal(filterChat(text).action, 'pass');
    const analysis = analyzeChat(text);
    assert.equal(analysis.action, 'pass');
    assert.equal(analysis.flag, false);
  });
}

for (const text of ['nhà 2 hàng xóm', 'ở ngõ một mình', 'hẻm ba con mèo']) {
  test(`J2: everyday quantity stays ordinary chat: ${text}`, () => {
    assert.equal(filterChat(text).action, 'pass');
    assert.equal(analyzeChat(text).action, 'pass');
  });
}

test('J2: title-shaped street words use context and retain household/particle vetoes', () => {
  for (const text of ['tớ ở 7 Anh Dũng', 'o 7 anh dung', 'o 15 chu van an nhe', 'nhà 9 anh bình']) {
    assert.ok(analyzeChat(text).reasons.includes('address'), text);
  }
  for (const text of ['nhà 3 anh em', 'nhà 2 con mèo', 'ở 7 anh đang chờ', 'ở 15 chú đang chờ', 'anh dũng đang chơi']) {
    assert.equal(analyzeChat(text).action, 'pass', text);
  }
});

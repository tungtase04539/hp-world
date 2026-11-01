import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, filterChat, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';
import { registerHooks } from 'node:module';
import { CHANNEL } from '../../js/shared/protocol.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ADDRESS_STREET_NAMES } from '../../js/shared/address_street_names.js';
import { collectStreetNames, generatedSource, checkGeneratedSource, OUTPUT_FILE, streetKey, streetSpellings } from '../../tools/gen_filter_streets.mjs';

// Observe the real private moderation entry point, including calls whose DB write later fails.
let flagReports = 0;
let strikes = 0;
const counter = Symbol.for('j2f.address.flagReport');
globalThis[counter] = () => flagReports++;
globalThis[Symbol.for('j2ff.address.addStrike')] = () => strikes++;
const hook = registerHooks({ load(url, context, next) {
  const result = next(url, context);
  if (!url.endsWith('/server/src/chat/index.js')) return result;
  const source = String(result.source);
  const needle = 'function flagReport(session, line, f) {';
  const strikeNeedle = 'function addStrike(acc, w, t) {';
  assert.ok(source.includes(needle));
  assert.ok(source.includes(strikeNeedle));
  return { ...result, source: source.replace(needle, `${needle} globalThis[Symbol.for('j2f.address.flagReport')]();`)
    .replace(strikeNeedle, `${strikeNeedle} globalThis[Symbol.for('j2ff.address.addStrike')]();`) };
} });
const { createChat } = await import('../src/chat/index.js');
hook.deregister();

setLists(readFilterDir().lists);

export const realAddressLines = ['nhà tớ ở 7 anh dũng', 'ở 15 chu văn an nhé', 'ở 15 chu văn an',
  'ở 7 anh dũng', 'o 12 ba trieu', 'ở 45 ông ích khiêm', 'số 3 lê lợi', 'o 7 anh dung', 'o 45 ong ich khiem nhe'];
for (const text of realAddressLines) {
  test(`J2FF: confirmed lowercase address is blocked and flagged: ${text}`, async () => {
    for (const filter of [filterChat, analyzeChat]) {
      const result = filter(text);
      assert.equal(result.action, 'block');
      assert.ok(result.reasons.includes('address'));
      assert.ok(result.reasons.includes('flag'));
    }
    const before = flagReports, beforeStrikes = strikes;
    const result = await createChat().handle({ accountId: 'address-fixture', playSeconds: 3600 }, CHANNEL.SAY, text);
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'blocked');
    assert.equal(result.flagged, true);
    assert.equal(flagReports, before + 1, 'real address must call flagReport');
    assert.equal(strikes, beforeStrikes + 1, 'real address still follows the existing moderation policy');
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

export const remainingFalsePositiveLines = [
  'ở 3 cô ca sĩ', 'tại 2 ông lão đánh cá', 'nhà có 3 anh cả', 'nhà 2 cô cậu',
  'nhà 2 bà giúp việc', 'ở 3 bác cựu chiến binh', 'tại 2 anh vận động viên', 'ở 2 cô diễn viên',
];

// Fresh occupations, relationships, descriptions and actions: no open-ended veto list can enumerate these.
export const freshOrdinaryLines = [
  'ở 3 cô biên tập viên', 'tại 2 anh phiên dịch', 'nhà có 3 bác đầu bạc', 'nhà 2 bà bán rau',
  'ở 4 ông nuôi ong', 'tại 3 cô thêu áo', 'nhà có 2 anh sửa đồng hồ', 'nhà 3 chị may vá',
  'ở 2 chú đưa thư', 'tại 4 bác thợ rèn', 'nhà có 3 cô làm bánh', 'nhà 2 ông giữ vườn',
  'ở 3 anh nghiên cứu sinh', 'tại 2 chị học nghề', 'nhà có 4 cô dọn phòng', 'nhà 3 bà trồng hoa',
  'ở 2 bác bán sách', 'tại 3 anh cứu hộ', 'nhà có 2 cô chăm em', 'nhà 4 ông chơi cờ',
  'ở 3 anh đi biển', 'tại 2 chị làm gốm', 'nhà có 3 bác sửa quạt', 'nhà 2 bà khâu áo',
  'ở 2 cô múa rối', 'tại 4 anh chơi đàn', 'nhà có 3 chú đóng thuyền', 'nhà 2 bác nuôi cá',
  'ở 3 cô học hát', 'tại 2 ông trồng cây', 'nhà có 2 anh tập võ', 'nhà 3 chị vẽ tranh',
  'ở 2 cô em út', 'tại 3 anh sinh viên', 'nhà có 4 bác nghỉ hưu', 'nhà 2 bà cao tuổi',
  'ở 3 anh giao hàng', 'tại 2 cô phục vụ', 'nhà có 2 ông làm mộc', 'nhà 3 bác trông trẻ',
  'ở 4 cô tóc ngắn', 'tại 2 anh tóc xoăn', 'nhà có 3 chú đội mũ', 'nhà 2 bà đeo kính',
  'ở 2 anh mặc áo đỏ', 'tại 3 cô đang đọc sách', 'nhà có 2 ông thích câu cá', 'nhà 3 bác làm vườn',
  'ở 2 cô cắt tóc', 'tại 3 anh học việc', 'o 3 co ca si', 'nha co 3 anh ca',
  'nha 2 co cau', 'o 2 co dien vien', 'tai 2 ong lao danh ca', 'o 3 bac cuu chien binh',
];

// Owner decision (b) supersedes the old arbitrary-title + given-name heuristic.
// None of these full names has a street source in either committed input; do not invent streets to keep a veto test green.
export const unlistedTitleNames = ['nhà 9 anh bình', 'ở 12 anh linh', 'ở 8 anh thu', 'ở 3 anh cảnh', 'ở 6 anh phú'];

for (const [group, lines] of [['review', reviewerFamilyLines], ['extra', extraFamilyLines],
  ['host-review', hostReviewFamilyLines], ['J2FF remaining', remainingFalsePositiveLines],
  ['J2FF fresh', freshOrdinaryLines], ['J2FF unlisted', unlistedTitleNames]]) {
  for (const text of lines) test(`J2F F1 ${group}: family/count chat has no moderation flag: ${text}`, async () => {
    const chat = createChat();
    const before = flagReports;
    const beforeStrikes = strikes;
    const result = await chat.handle({ accountId: 'family-fixture', playSeconds: 3600 }, CHANNEL.SAY, text);
    assert.equal(flagReports, before, 'ordinary family chat must never call flagReport');
    assert.equal(strikes, beforeStrikes, 'ordinary family chat must never add a strike');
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

test('J2FF: title-shaped street words require context and confirmed names', () => {
  for (const text of ['tớ ở 7 Anh Dũng', 'o 7 anh dung', 'o 15 chu van an nhe', 'nhà 9 chu mạnh trinh']) {
    assert.ok(analyzeChat(text).reasons.includes('address'), text);
  }
  for (const text of ['nhà 3 anh em', 'nhà 2 con mèo', 'ở 7 anh đang chờ', 'ở 15 chú đang chờ', 'anh dũng đang chơi']) {
    assert.equal(analyzeChat(text).action, 'pass', text);
  }
});

test('J2FF: generated lexicon covers every committed HP road name and the authored national supplement', () => {
  const { hpNames, nationalNames } = collectStreetNames();
  assert.ok(hpNames.length >= 202);
  assert.ok(nationalNames.length >= 300 && nationalNames.length <= 600);
  assert.equal(fs.readFileSync(OUTPUT_FILE, 'utf8').replace(/\r\n/g, '\n'), generatedSource(), 'run node tools/gen_filter_streets.mjs');
  const names = new Map(ADDRESS_STREET_NAMES);
  for (const name of [...hpNames, ...nationalNames]) for (const spelling of streetSpellings(name)) {
    assert.ok(names.get(streetKey(spelling))?.includes(spelling), name);
  }
  for (const name of ['anh bình', 'anh linh', 'anh thu', 'anh cảnh', 'anh phú']) {
    assert.equal(names.has(streetKey(name)), false, 'no invented street: ' + name);
  }
  assert.ok(freshOrdinaryLines.length >= 50);
  assert.equal(new Set(freshOrdinaryLines).size, freshOrdinaryLines.length);
});

test('J2FFF F4: lexicon check accepts a CRLF checkout and still rejects stale content', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'j2fff-crlf-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'address_street_names.js');
  const source = generatedSource();
  fs.writeFileSync(file, source.replace(/\n/g, '\r\n'));
  assert.equal(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), source);
  assert.equal(checkGeneratedSource(file), true, 'the same check used by --check');
  fs.appendFileSync(file, '// stale\r\n');
  assert.equal(checkGeneratedSource(file), false);
  assert.equal(checkGeneratedSource(path.join(dir, 'missing.js')), false);
});

test('J2FF: all dictionary names starting like a title match complete tokens, with and without accents', () => {
  let count = 0;
  for (const [key, spellings] of ADDRESS_STREET_NAMES) {
    if (!/^(anh|chi|chu|co|bac|ong|ba) /.test(key)) continue;
    for (const spelling of new Set([key, ...spellings])) {
      const text = 'ở 17 ' + spelling + ' nhé';
      const result = analyzeChat(text);
      assert.equal(result.action, 'block', text);
      assert.equal(result.flag, true, text);
      assert.ok(result.reasons.includes('address'), text);
    }
    count++;
  }
  assert.ok(count >= 15, 'exercise both HP and national title names');
});

test('J2FF: whole names, context, spelling and existing capitalised-name evidence', () => {
  for (const text of ['o 12 ba trjeu', 'o 45 ong jch khjem nhe', 'nh4 7 4nh dung',
    'o 12 b4 trj3u', 'ở 12 cô bắc', 'o 12 co bac', 'ở 4 chi lăng', 'ở 5 bắc sơn',
    'ở 3 ba\u200b triệ\u200bu', 'ở 5 ông ích khiêm'.normalize('NFD'),
    'nhà 45 Ông Ích Khiêm', 'ở 7 Anh Dũng', 'ở 9 Anh Bình']) {
    const result = analyzeChat(text);
    assert.ok(result.reasons.includes('address'), text);
    assert.equal(result.flag, true, text);
  }
  for (const text of ['ở 2 cô bác đang nghỉ', 'ở 2 bác sơn tường', 'ở 3 chú văn nghệ',
    'ở 4 chị lang thang', 'ở 7 anh dungxyz', 'ở 15 chu văn', 'ở 45 ông ích',
    'ở 12 bà triệuabc', 'ở 12 bà', 'anh dũng đang chơi', 'chu văn an', 'cô bắc',
    'đội 7 anh dũng', 'ở đội 7 anh dũng', 'quán số 12 bà triệu']) {
    const result = analyzeChat(text);
    assert.equal(result.action, 'pass', text);
    assert.equal(result.flag, false, text);
  }
});

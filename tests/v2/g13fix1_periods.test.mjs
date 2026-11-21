import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';

const dir = new URL('../../content/v2/npc/', import.meta.url);
const readNpc = file => JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
const profiles = readdirSync(dir).filter(f => /^n\d{2}_.+\.json$/.test(f)).sort().map(file => {
  const profile = readNpc(file);
  assert.equal(file, profile.id + '.json');
  return profile;
});
const ctxFields = readNpc('_schema.json').$defs.ctx.properties;
const gdd = gunzipSync(readFileSync(new URL('../fixtures/nx20/g5a/GDD.md.gz', import.meta.url))).toString('utf8');
const table = gdd.split('### 9.5 ')[1].split('\nTên tám khu')[0];
const roster = new Map();
for (const line of table.split('\n').filter(line => /^\| \d+ \|/.test(line))) {
  const [, number, name, , , hours] = line.split('|').map(cell => cell.trim());
  const vi = name.split(' (')[0];
  const slug = vi.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll(' ', '_');
  roster.set('n' + number.padStart(2, '0') + '_' + slug, { vi, hours });
}

// G13a2 dòng 424–427 cho phép ba lịch linh hoạt. Đây là ca cá nhân trong hồ sơ đã duyệt.
const individualShifts = { n46_chi_hue: '08–16', n52_bac_bay: '06–14', n54_chi_trang: '06–14' };
const homeGreetings = new Map([
  ['n30_thu', 'd03'], ['n34_tien', 'd03'], ['n38_ngoc', 'd03'], ['n47_kien', 'd03'],
  ['n48_co_oanh', 'd03'], ['n60_sang', 'd03'], ['n68_hung', 'd01'], ['n69_ba_sen', 'd03'],
  ['n70_cu_thinh', 'd03'], ['n75_co_dao', 'd03'],
]);
const periods = [
  ['sang_som', 4, 7], ['sang', 7, 11], ['trua', 11, 14],
  ['chieu', 14, 18], ['toi', 18, 22], ['dem', 22, 4],
];
const day = Array.from({ length: 24 }, (_, hour) => hour);
const inside = (hour, from, to) => from < to ? from <= hour && hour < to : from <= hour || hour < to;
const periodAt = hour => periods.find(([, from, to]) => inside(hour, from, to))[0];

function scheduledDay(profile) {
  const { id, hours, schedule } = profile;
  assert.equal(hours, roster.get(id).hours, `${id} giờ công bố khác GDD §9.5`);
  const shift = individualShifts[id] ?? hours;
  const ranges = shift.split(', ').map(range => range.split('–').map(Number));
  const blocks = day.map(hour => {
    const matches = schedule.filter(b => b.from <= hour && hour < b.to);
    assert.equal(matches.length, 1, `${id} cần đúng một hoạt động lúc ${hour}h`);
    return matches[0];
  });
  const expected = day.filter(hour => ranges.some(([from, to]) => inside(hour, from, to)));
  const actual = day.filter(hour => blocks[hour].activity === 'work');
  assert.deepEqual(actual, expected, `${id} giờ work khác ca ${shift}`);
  return blocks;
}

// G13a2 cho phép ctx.after là ID nghề tạm hoặc nhóm nghề.
const afterJobs = new Set([
  'cang', 'boc_xep', 'lai_cau', 'hoa_tieu', 'tho_han',
  'am_thuc', 'phu_bep', 'banh_da_cua', 'nem_cua_be', 'banh_mi_que', 'tra_da', 'ca_phe',
  'van_tai', 'xe_om', 'giao_hang', 'taxi', 'xe_tai_cang',
  'dich_vu', 'chup_anh', 'huong_dan_vien', 'sua_xe', 'ban_hang_cho', 'ngu_dan_song', 'nghe_si',
]);

function checkDailyContext({ id, ctx }) {
  assert.ok(ctxFields.kind.enum.includes(ctx.kind) && !['rel', 'gift'].includes(ctx.kind), `${id} ctx.kind`);
  for (const [key, value] of Object.entries(ctx)) {
    const valid = key === 'after' ? afterJobs.has(value) : ctxFields[key]?.enum?.includes(value);
    assert.ok(valid, `${id} ctx.${key} không hợp lệ: ${value}`);
  }
  const required = { weather: 'weather', event: 'event', after_job: 'after' }[ctx.kind];
  if (required) assert.ok(ctx[required], `${id} thiếu ctx.${required}`);
}

function checkPeriods(data) {
  const shortIds = [];
  for (const profile of data) {
    const { id } = profile;
    const blocks = scheduledDay(profile);
    const workHours = day.filter(hour => blocks[hour].activity === 'work');
    const shiftPeriods = new Set(workHours.map(periodAt));
    const spokenAtWork = new Set();
    const spokenAtHome = new Map();
    for (const line of profile.lines) {
      const { ctx } = line;
      assert.ok(ctx && typeof ctx === 'object', `${line.id} thiếu ctx`);
      if (!Object.hasOwn(ctx, 'period')) continue;
      checkDailyContext(line);
      if (ctx.place === 'home') {
        const atHome = day.some(hour => periodAt(hour) === ctx.period && blocks[hour].place.kind === 'home'
          && !['work', 'sleep', 'commute'].includes(blocks[hour].activity));
        if (atHome) spokenAtHome.set(line.id, ctx.period);
      } else if (workHours.some(hour => periodAt(hour) === ctx.period
        && (ctx.place !== 'street' || blocks[hour].place.kind === 'street'))) {
        spokenAtWork.add(ctx.period);
      }
    }
    const missing = [...shiftPeriods].filter(period => !spokenAtWork.has(period)).join(', ');
    const coverage = `${id} có ${spokenAtWork.size} buổi thoại trong ca, thiếu ${missing}`;
    if (homeGreetings.has(id)) {
      assert.equal(shiftPeriods.size, 2, `${id} ca phải giao đúng hai buổi`);
      assert.equal(spokenAtWork.size, 2, coverage);
      const homeId = id + '.' + homeGreetings.get(id);
      assert.equal(profile.lines.find(line => line.id === homeId)?.ctx.place, 'home', `${homeId} cần ctx.place=home`);
      assert.ok(spokenAtHome.has(homeId), `${homeId} thiếu giờ thức ở nhà trong buổi đã gắn`);
      assert.ok(!shiftPeriods.has(spokenAtHome.get(homeId)), `${homeId} buổi ở nhà trùng buổi làm`);
    } else {
      assert.ok(spokenAtWork.size >= 3, coverage);
    }
    if (spokenAtWork.size === 2) shortIds.push(id);
  }
  assert.deepEqual(shortIds.sort(), [...homeGreetings.keys()].sort(), 'tập ID có hai buổi trong ca');
}

const withUncle = new Set(['n22_chu_loc', 'n27_chu_dung', 'n36_chu_phong', 'n39_chu_tho']);
function checkNames(data) {
  for (const { id, name } of data) {
    const { vi } = roster.get(id);
    const given = vi.replace(/^(Anh|Bà|Bác|Chị|Chú|Cô|Cụ|Dì|Ông) /u, '');
    const en = withUncle.has(id) ? 'Uncle ' + given : given;
    assert.equal(name.vi, vi, `${id} name.vi phải là ${vi}`);
    assert.equal(name.en, en, `${id} name.en phải là ${en}`);
  }
}

const viMark = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/giu;
function letterCounts(text) {
  return { letters: (text.match(/\p{L}/gu) ?? []).length, marked: (text.match(viMark) ?? []).length };
}

function checkSubtitles(data) {
  for (const p of data) {
    for (const line of [...p.lines, ...Object.values(p.relLines).flat(), ...Object.values(p.giftLines).flat()]) {
      const en = line.en.normalize('NFC').trim();
      assert.notEqual(en, line.vi.normalize('NFC').trim(), `${line.id} phụ đề EN trùng VI`);
      const { letters, marked } = letterCounts(en);
      assert.ok(letters >= 2, `${line.id} phụ đề EN thiếu chữ`);
      assert.ok(marked * 100 <= letters * 15, `${line.id} phụ đề EN vượt 15% chữ có dấu Việt`);
    }
  }
}

test('đủ 80 ID GDD, 70 hồ sơ có ít nhất ba buổi trong ca, đúng mười hồ sơ có hai buổi và câu ở nhà', () => {
  assert.equal(roster.size, 80);
  assert.deepEqual(profiles.map(p => p.id), [...roster.keys()]);
  assert.equal(homeGreetings.size, 10);
  checkPeriods(profiles);
});

test('sáu biên [mở, đóng), kể cả 00h, ca đêm của Tiến và hai ca của Cụ Thịnh', () => {
  assert.deepEqual(day.map(periodAt), [
    'dem', 'dem', 'dem', 'dem', 'sang_som', 'sang_som', 'sang_som', 'sang', 'sang', 'sang', 'sang',
    'trua', 'trua', 'trua', 'chieu', 'chieu', 'chieu', 'chieu', 'toi', 'toi', 'toi', 'toi', 'dem', 'dem',
  ]);
  for (const [id, hours] of [
    ['n34_tien', [0, 1, 2, 3, 18, 19, 20, 21, 22, 23]],
    ['n70_cu_thinh', [5, 6, 16, 17]],
  ]) {
    const blocks = scheduledDay(profiles.find(p => p.id === id));
    assert.deepEqual(day.filter(hour => blocks[hour].activity === 'work'), hours, id);
  }
});

test('tên VI/EN của 80 NPC và 13 tên riêng ở dòng 167 báo cáo G13a2', () => {
  checkNames(profiles);
  const reported = {
    n21_chi_yen: 'Yến', n24_co_ngan: 'Ngân', n25_bao: 'Bảo', n26_di_hanh: 'Hạnh',
    n29_ong_mui: 'Mùi', n31_bac_hai: 'Hải', n32_anh_cuong: 'Cường', n33_co_hoa: 'Hoà',
    n34_tien: 'Tiến', n35_ba_lieu: 'Liễu', n37_ong_khai: 'Khải', n38_ngoc: 'Ngọc', n40_ba_nam: 'Năm',
  };
  for (const [id, expected] of Object.entries(reported)) {
    const { en } = profiles.find(p => p.id === id).name;
    assert.equal(en, expected, id);
    const { letters, marked } = letterCounts(en);
    assert.ok(marked * 100 > letters * 15, id);
  }
});

test('phụ đề EN của thoại ngày, quan hệ và quà khác VI, tối đa 15% chữ có dấu Việt', () => {
  checkSubtitles(profiles);
});

// Mỗi phép thử chạy cùng hàm kiểm trên một bản sao độc lập của cả 80 hồ sơ.
function mutated(id, edit) {
  const copy = structuredClone(profiles);
  edit(copy.find(p => p.id === id));
  return copy;
}

function rejected(t, run, reason) {
  assert.throws(run, error => {
    assert.equal(error.code, 'ERR_ASSERTION');
    assert.equal(error.message.split('\n')[0], reason);
    t.diagnostic(reason);
    return true;
  });
}

test('ba tag qua cổng cũ khi hồ sơ thứ 11 dời câu trưa sang buổi chiều ở nhà', t => {
  const copy = mutated('n41_co_man', p => {
    Object.assign(p.lines.find(l => l.id === 'n41_co_man.d03').ctx, { period: 'chieu', place: 'home' });
  });
  // Phép đếm của content_npc.test.mjs, dòng 159.
  for (const p of copy) assert.ok(new Set(p.lines.map(l => l.ctx.period).filter(Boolean)).size >= 3, p.id);
  t.diagnostic('Cổng cũ đạt 80/80, n41_co_man có sang_som, sang, chieu.');
  rejected(t, () => checkPeriods(copy), 'n41_co_man có 2 buổi thoại trong ca, thiếu trua');
});

test('câu ở nhà của Cụ Thịnh không bù cho buổi làm chiều bị bỏ', t => {
  const copy = mutated('n70_cu_thinh', p => { p.lines.find(l => l.id.endsWith('.d02')).ctx.place = 'home'; });
  rejected(t, () => checkPeriods(copy), 'n70_cu_thinh có 1 buổi thoại trong ca, thiếu chieu');
});

test('đóng ca sớm một giờ vẫn đủ hai buổi nhưng lệch giờ GDD', t => {
  const copy = mutated('n70_cu_thinh', p => {
    p.schedule.find(b => b.to === 7).to = 6;
    p.schedule.find(b => b.from === 7).from = 6;
  });
  rejected(t, () => checkPeriods(copy), 'n70_cu_thinh giờ work khác ca 05–07, 16–18');
  copy.find(p => p.id === 'n70_cu_thinh').hours = '05–06, 16–18';
  rejected(t, () => checkPeriods(copy), 'n70_cu_thinh giờ công bố khác GDD §9.5');
});

test('câu ở nhà phải có giờ thức tại nhà và thuộc buổi thứ ba', t => {
  for (const [id, period, reason] of [
    ['n34_tien', 'toi', 'thiếu giờ thức ở nhà trong buổi đã gắn'], // 18–22 đang làm
    ['n47_kien', 'dem', 'thiếu giờ thức ở nhà trong buổi đã gắn'], // 22–23 đi đường, sau đó ngủ
    ['n30_thu', 'toi', 'buổi ở nhà trùng buổi làm'], // làm đến 20, rồi về nhà
  ]) {
    const copy = mutated(id, p => { p.lines.find(l => l.id.endsWith('.d03')).ctx.period = period; });
    rejected(t, () => checkPeriods(copy), `${id}.d03 ${reason}`);
  }
});

test('địa điểm và các điều kiện khác của câu theo buổi phải hợp lệ', t => {
  const copy = mutated('n55_anh_vinh', p => { p.lines.find(l => l.id.endsWith('.d03')).ctx.place = 'street'; });
  rejected(t, () => checkPeriods(copy), 'n55_anh_vinh có 2 buổi thoại trong ca, thiếu chieu');
  const weather = mutated('n41_co_man', p => { p.lines.find(l => l.id.endsWith('.d03')).ctx.weather = 'snow'; });
  rejected(t, () => checkPeriods(weather), 'n41_co_man.d03 ctx.weather không hợp lệ: snow');
});

test('làm việc trên phố hoặc tại nhà vẫn có ca riêng', t => {
  const copy = structuredClone(profiles);
  for (const [id, place] of [['n01_linh', 'street'], ['n79_ong_bon', 'work']]) {
    for (const { ctx } of copy.find(p => p.id === id).lines.filter(l => l.ctx.period)) ctx.place = place;
  }
  checkPeriods(copy);
  for (const { ctx } of copy.find(p => p.id === 'n79_ong_bon').lines.filter(l => l.ctx.period === 'chieu')) {
    ctx.place = 'home';
  }
  rejected(t, () => checkPeriods(copy), 'n79_ong_bon có 2 buổi thoại trong ca, thiếu chieu');
});

test('xóa dấu tên hiển thị hoặc chép VI vào phụ đề EN đều bị nhận diện theo trường', t => {
  const copy = mutated('n21_chi_yen', p => { p.name.en = 'Yen'; });
  rejected(t, () => checkNames(copy), 'n21_chi_yen name.en phải là Yến');
  const same = mutated('n21_chi_yen', p => { p.lines[0].en = p.lines[0].vi; });
  rejected(t, () => checkSubtitles(same), 'n21_chi_yen.d01 phụ đề EN trùng VI');
  const accented = mutated('n21_chi_yen', p => { p.lines[0].en = 'Chào Yến'; });
  rejected(t, () => checkSubtitles(accented), 'n21_chi_yen.d01 phụ đề EN vượt 15% chữ có dấu Việt');
});

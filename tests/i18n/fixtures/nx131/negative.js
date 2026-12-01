const lang = 'vi';
const tr = (vi, en) => lang === 'en' ? en : vi;
const title = '\u004d\u01b0a r\u00e0o';
const nfd = 'Mu\u031ba ra\u0300o';
const codepoint = 'M\u{01b0}a r\u{00e0}o';
const hex = '\x4dưa rào';
const continuation = 'Mưa \
rào';
const multiline = `Mưa
rào`;
const template = `Mưa ${tr('x') + 'gió mùa'} rào`;
const array = ['Mưa rào'];
const conditional = enabled ? 'Mưa rào' : 'Mưa nhỏ';
tr('Thiếu bản Anh');
tr('Nhãn rỗng', '  ');
tr('Chào {name} {name}', 'Hello {name}');
tr(`Chào ${first}`, `Hello ${second}`);
const missing = { vi: 'Thiếu tiếng Anh' };
const blank = { vi: 'Bản Anh rỗng', en: '' };
const slots = { vi: 'Chào {name} {name}', en: 'Hello {name}' };
function nested(tr) { return tr('Bị che khuất', 'Shadowed'); }
function local() {
  const tr = (vi, en) => vi;
  return tr('Giả dịch', 'Fake translation');
}
function t(key) { return key; }
t('settingsTitle');
const translator = (vi, en) => vi;
translator('Tên giả', 'Fake name');
const extendedPlace = 'Hải Phòng đang mưa';
const unrelated = '東京';
const commentsAndRegex = /Mưa rào|tr\('x'\)/u;
if (ready) /'Mưa rào'/.test(text);
// const hidden = 'Mưa rào'; tr('x');

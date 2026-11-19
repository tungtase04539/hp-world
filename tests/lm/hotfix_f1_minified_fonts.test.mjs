// HOTFIX-F1 (19/11): bản phát hành nén css/ui3/fonts.css (url() không nháy, khai báo cuối không có ';').
// Bộ nạp font của cổng THCS Ngô Quyền (js/lm/thcsnq_materials.js) và của Việt Tiệp (js/lm/viettiep.js)
// chỉ đọc được CSS gốc ⇒ TypeError ở top-level await ⇒ game dừng ở 68 % "Chưa tải được phố" (NQVERIFY3 B1).
// Test này chạy bộ nạp trên ĐÚNG đầu ra của bộ nén phát hành, và trên CSS hỏng (phải vẫn nạp được mô-đun).
await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {fileURLToPath} = await import('node:url');
const {createRequire} = await import('node:module');
const {buildSync} = createRequire(new URL('../../tools/qa/package.json', import.meta.url))('esbuild');
const {releaseText} = await import('../../tools/build_pages.mjs');

const root = fileURLToPath(new URL('../../', import.meta.url));
const fontURL = new URL('../../css/ui3/fonts.css', import.meta.url);
const source = fs.readFileSync(fontURL, 'utf8');
const packed = releaseText('css/ui3/fonts.css', source).out;

async function load(file, css) {
  const built = buildSync({entryPoints: [file], absWorkingDir: root, bundle: true, write: false,
    format: 'esm', logLevel: 'silent', define: {'import.meta.url': JSON.stringify(new URL('../../' + file, import.meta.url).href)}});
  const saved = [[globalThis, 'FontFace'], [globalThis, 'fetch'], [document, 'fonts']]
    .map(([object, key]) => [object, key, Object.getOwnPropertyDescriptor(object, key)]);
  const added = [], warned = [], warn = console.warn;
  try {
    console.warn = (...args) => warned.push(args);
    globalThis.FontFace = class {
      constructor(family, src, descriptors) { Object.assign(this, {family, source: src, descriptors}); }
      async load() { return this; }
    };
    document.fonts = {add: face => added.push(face)};
    globalThis.fetch = async () => ({ok: true, text: async () => css});
    // Mỗi lượt một URL data khác nhau để mô-đun được đánh giá lại.
    const module = await import('data:text/javascript;base64,' +
      Buffer.from(built.outputFiles[0].text + `\n// ${file} ${css.length} ${added.length}${Math.round(performance.now() * 1000)}`).toString('base64'));
    return {module, added, warned};
  } finally {
    console.warn = warn;
    for (const [object, key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(object, key, descriptor);
      else delete object[key];
    }
  }
}

test('HOTFIX-F1 bộ nén phát hành thật sự bỏ nháy url() và dấu chấm phẩy cuối (tiền đề của lỗi)', () => {
  assert.match(packed, /src:url\([^'")]+\)/, 'url() không nháy');
  assert.doesNotMatch(packed, /unicode-range:[^;}]+;\}/, 'khai báo cuối không có dấu chấm phẩy');
  assert.match(source, /src:\s*url\("/, 'CSS gốc có nháy');
});

function check(added) {
  assert.equal(added.length, 3);
  assert.equal(new Set(added.map(face => face.source)).size, 3);
  for (const face of added) {
    assert.equal(face.family, 'Be Vietnam Pro');
    assert.equal(face.descriptors.weight, '700');
    assert.match(face.source, /^url\("[^"]+be-vietnam-pro-[a-z-]+-700-normal\.woff2\?v=2"\)$/);
    assert.match(face.descriptors.unicodeRange, /^U\+[0-9A-F]/);
    assert.doesNotMatch(face.descriptors.unicodeRange, /[;}\s]$/);
  }
}

for (const [label, css] of [['CSS gốc', source], ['CSS đã nén của bản phát hành', packed]]) {
  test('HOTFIX-F1 js/lm/thcsnq_materials.js nạp đủ 3 tập con font 700 từ ' + label, {timeout: 20000}, async () => {
    const {module, added, warned} = await load('js/lm/thcsnq_materials.js', css);
    assert.equal(typeof module.schoolMaterials, 'function');
    assert.equal(warned.length, 0, 'không rơi vào đường dự phòng');
    check(added);
  });
  // js/lm/viettiep.js kéo theo three ⇒ không bundle; chạy nguyên thân hàm prepareSignFont của nó.
  test('HOTFIX-F1 js/lm/viettiep.js nạp đủ 3 tập con font 700 từ ' + label, {timeout: 20000}, async () => {
    const text = fs.readFileSync(new URL('../../js/lm/viettiep.js', import.meta.url), 'utf8');
    const body = /async function prepareSignFont\(\) \{\n([\s\S]*?)\n\}\n/.exec(text)[1];
    const added = [];
    class FontFace { constructor(family, src, descriptors) { Object.assign(this, {family, source: src, descriptors}); } async load() { return this; } }
    const run = new Function('FontFace', 'fetch', 'globalThis', 'META',
      'return (async () => {' + body.replaceAll('import.meta.url', 'META') + '})()');
    await run(FontFace, async () => ({ok: true, text: async () => css}), {document: {fonts: {add: face => added.push(face)}}},
      new URL('../../js/lm/viettiep.js', import.meta.url).href);
    check(added);
    assert.match(text, /\nawait prepareSignFont\(\)\.catch\(/, 'font lỗi không chặn nạp mô-đun');
  });
}

test('HOTFIX-F1 font hỏng không được chặn tải phố: mô-đun cổng THCS vẫn nạp xong và ghi cảnh báo', {timeout: 20000}, async () => {
  const {module, added, warned} = await load('js/lm/thcsnq_materials.js', '@font-face{font-family:"Khac";src:url(x.woff2)}');
  assert.equal(typeof module.schoolMaterials, 'function');
  assert.equal(added.length, 0);
  assert.equal(warned.length, 1);
});

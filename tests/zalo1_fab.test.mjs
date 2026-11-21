// ZALO1 (21/11, chủ dự án): link nhóm Zalo ở chân trang + nút nổi góc dưới bên phải, chỉ trang ngoài (ẩn cùng #welcome khi vào phố).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const URL_ZALO = 'https://zalo.me/g/nr7g3gvgb2w59fsbzvia';
test('brand_config có link nhóm Zalo https', () => { assert.match(read('js/brand_config.js'), new RegExp("zalo: '" + URL_ZALO.replace(/[./]/g, '\$&') + "'")); });
test('trang chủ: nút nổi nằm TRONG #welcome (ẩn khi vào phố), chân trang vẫn có ô zalo', () => {
  const h = read('index.html'), main = h.slice(h.indexOf('<main id="welcome"'), h.indexOf('</main>'));
  assert.match(main, /class="zalo-fab[^"]*" data-community="zalo"/);
  assert.match(main, /<footer class="brand-footer"[\s\S]*data-community="zalo"/);
});
test('brand.js gán link cho MỌI phần tử data-community, nhãn vi/en', () => {
  const s = read('js/brand.js');
  assert.match(s, /querySelectorAll\(`\[data-community="\$\{key\}"\]`\)/);
  assert.match(s, /community:'Nhóm Zalo'/); assert.match(s, /community:'Zalo group'/);
});
test('cẩm nang có nút nổi mở tab mới an toàn', () => {
  assert.match(read('cam-nang/index.html'), new RegExp('class="zalo-fab" href="' + URL_ZALO.replace(/[./]/g, '\$&') + '" target="_blank" rel="noopener noreferrer"'));
});
test('css: cố định góc dưới bên phải, chừa vùng an toàn', () => {
  for (const f of ['css/brand.css', 'css/guide.css']) { const c = read(f); assert.match(c, /\.zalo-fab\{position:fixed;right:max\(16px,env\(safe-area-inset-right\)\);bottom:max\(16px,env\(safe-area-inset-bottom\)\)/); }
});

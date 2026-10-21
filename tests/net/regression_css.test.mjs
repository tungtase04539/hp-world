// tests/net/regression_css.test.mjs — Đợt 0 fix C-4, C-5, C-7, C-10: kiểm tra THẲNG css/style.css + index.html.
//   node --test --test-concurrency=1 tests/net/regression_css.test.mjs
// C-4: 👥/💬 trong #chatForm chỉ cao 23 px khi chế độ PRESET ẩn #chatInput → phải có min-height/min-width 44 px.
// C-5: bảng câu mở làm #chatBox cao ~590 px đè #questPanel trên máy tính → ẩn #questPanel ở MỌI khổ màn hình.
// C-7/C-10: #privacyLink ở màn tiêu đề chỉ cao 16 px và thiếu target/rel; hộp khai tuổi thiếu liên kết chính sách.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../css/style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

test('C-4: mọi nút trong #chatForm giữ vùng chạm ≥ 44 × 44 px dù ô nhập bị ẩn (PRESET)', () => {
  const m = /#chatForm\s*>\s*button\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, 'thiếu luật #chatForm > button');
  assert.match(m[1], /min-height:\s*44px/, 'thiếu min-height: 44px');
  assert.match(m[1], /min-width:\s*44px/, 'thiếu min-width: 44px');
});

test('C-5: #questPanel bị ẩn khi #chatBox mở VÀ bảng câu đang hiện — không chỉ trong media query điện thoại', () => {
  const re = /body:has\(#chatBox\.open #chatPhrases:not\(\.hidden\)\)\s*#questPanel\s*\{([^}]*)\}/;
  const m = re.exec(css);
  assert.ok(m, 'thiếu luật ẩn #questPanel khi bảng câu mở');
  assert.match(m[1], /visibility:\s*hidden/, 'phải visibility: hidden (giữ chỗ, không nhảy bố cục)');
  // Luật phải nằm NGOÀI mọi @media: kiểm tra nó xuất hiện trước khối @media cuối cùng bằng cách đếm ngoặc.
  const at = css.indexOf(m[0]);
  let depth = 0;
  for (let i = 0; i < at; i++) { if (css[i] === '{') depth++; else if (css[i] === '}') depth--; }
  assert.equal(depth, 0, 'luật C-5 phải ở cấp cao nhất (mọi khổ màn hình), không nằm trong @media');
});

test('C-7: #privacyLink ở màn tiêu đề cao ≥ 44 px (C-10: trước chỉ 16 px)', () => {
  const m = /#privacyLink\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, 'thiếu luật #privacyLink trong css/style.css');
  assert.match(m[1], /min-height:\s*44px/, 'vùng chạm phải ≥ 44 px');
  assert.match(m[1], /display:\s*inline-block/, 'min-height không có tác dụng trên inline');
});

test('C-7: liên kết Chính sách dữ liệu trong hộp khai tuổi cao ≥ 44 px', () => {
  const m = /\.mpAgePrivacy\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, 'thiếu luật .mpAgePrivacy');
  assert.match(m[1], /min-height:\s*44px/);
});

test('C-7: #privacyLink trong index.html mở tab mới an toàn (target=_blank + rel=noopener)', () => {
  const tag = /<a\s+id="privacyLink"[^>]*>/.exec(html);
  assert.ok(tag, 'không thấy #privacyLink trong index.html');
  assert.match(tag[0], /target="_blank"/);
  assert.match(tag[0], /rel="noopener"/);
});

test('C-8: nút "Đổi nhóm tuổi" trong bảng 👥 cao ≥ 44 px', () => {
  const m = /#playersPanel \.ppAge\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, 'thiếu luật #playersPanel .ppAge');
  assert.match(m[1], /min-height:\s*44px/);
});

test('Opus: màn tiêu đề cuộn được và tràn thì bắt đầu từ trên (1280×720 không đẩy link chính sách ra ngoài màn hình)', () => {
  const m = /#titleScreen\s*\{\s*overflow-y:\s*auto;\s*align-items:\s*safe center;\s*\}/.exec(css);
  assert.ok(m, 'thiếu #titleScreen { overflow-y: auto; align-items: safe center; }');
});

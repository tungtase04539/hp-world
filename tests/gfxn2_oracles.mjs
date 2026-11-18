import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// GFX-N2 (18/11/2026, chủ dự án duyệt "sửa nhanh đồ hoạ"): js/world.js chỉ vẽ lại texture nền lát quảng
// trường Nhà hát lớn (phiến 52,5 cm thay lưới 4,2 m), đổi tỷ lệ/pha UV và bỏ emissive của hai vật liệu
// opera_plaza_*. KHÔNG đổi hình học, cao độ, tên mesh/vật liệu, số nhóm, polygonOffset, bóng hay va chạm,
// nên các bằng chứng đo hình học đã chụp trước đó (OPSQ ground capture, sân đá cầu) vẫn đúng.
// Hoàn nguyên ĐÚNG ba hunk đã duyệt trước khi băm; mọi byte khác của world.js vẫn tới pin cũ không đổi.
// Mỗi hunk phải xuất hiện đúng một lần — sửa tiếp vùng này là đỏ và cần bằng chứng mới.
const hunks = JSON.parse(readFileSync(new URL('./fixtures/gfxn2/world_hunks.json', import.meta.url), 'utf8'));

export function beforeGfxN2World(source) {
  assert.equal(hunks.length, 3, 'three reviewed GFX-N2 paving hunks');
  for (const { added, prior } of hunks) {
    assert.equal(source.split(added).length, 2, 'one reviewed GFX-N2 paving hunk');
    source = source.replace(added, () => prior);
  }
  return source;
}

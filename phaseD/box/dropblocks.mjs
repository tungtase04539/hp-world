// dropblocks.mjs — chép một lượt hộp sang thư mục mới và BỎ các khối diff có đường dẫn khớp regex (chỉ xoá khối, không thêm gì — bản vá relay
// là dữ liệu chưa tin). Dùng khi box_codex từ chối cả bản vá vì vài tệp mà máy chủ sẽ tự thêm bằng commit riêng từ nguồn đã kiểm
// (§8e #33 OPS1F .gitattributes, #40 X0eF giấy phép/mã nhúng trùng blob node_modules). In danh sách khối đã bỏ + blob id "sau" của từng khối.
//   node dropblocks.mjs <runDir gốc> <runDir mới> '<regex đường dẫn>' ['<regex giữ lại>']
import fs from 'node:fs'; import path from 'node:path';
const [src, dst, dropRe, keepRe] = process.argv.slice(2);
if (!src || !dst || !dropRe || fs.existsSync(dst)) { console.error('cần <src> <dst mới chưa tồn tại> <regex bỏ> [regex giữ]'); process.exit(2); }
const drop = new RegExp(dropRe), keep = keepRe ? new RegExp(keepRe) : null;
fs.cpSync(src, dst, { recursive: true, dereference: false });
const p = path.join(dst, 'out', 'result.patch'), text = fs.readFileSync(p, 'latin1');
const parts = text.split(/(?=^diff --git )/m), out = [], dropped = [];
for (const b of parts) {
  const m = b.match(/^diff --git a\/(\S+) b\/(\S+)/);
  if (m && drop.test(m[2]) && !(keep && keep.test(m[2]))) { dropped.push(`${m[2]} ${(b.match(/^index [0-9a-f]+\.\.([0-9a-f]+)/m) || [])[1] || '?'}`); continue; }
  out.push(b);
}
fs.writeFileSync(p, out.join(''), 'latin1');
console.log(`khối: ${parts.length} → ${out.length}; đã bỏ ${dropped.length}:\n  ${dropped.join('\n  ')}`);

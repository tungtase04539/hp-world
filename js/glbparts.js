// js/glbparts.js — GLB QUÁ KHỔ CHIA PHẦN cho Cloudflare (giới hạn 25 MiB/tệp của Workers static assets / Pages).
// Bản gốc OVERSIZE (js/assets.js) KHÔNG nén lại một byte nào (quy tắc chủ dự án: chất lượng tối đa): tools/build_pages.mjs
// cắt đúng chuỗi byte của blob thành `<đường dẫn>.part0`, `.part1`, … (mỗi phần GLB_PART_BYTES, phần cuối là phần còn lại);
// trình duyệt tải part0, đọc tổng độ dài trong header GLB (byte 8–11, little-endian), tải các phần còn lại SONG SONG rồi nối.
// Không phụ thuộc gì (chạy cả trong trình duyệt lẫn node test). build_pages ĐỌC hằng số dưới đây từ CHÍNH commit đang dựng
// (tools/asset_urls.mjs parseGlbPartBytes) → client và bản dựng không bao giờ lệch nhau. Đổi giá trị: giữ dạng `a * b * c`.
// Đổi giá trị KHÔNG cần đổi ASSETS_SHA hay CACHE của sw.js: glbPartURL ghi cỡ phần vào URL (`&p=<byte>`) → URL mới, cache HTTP
// (immutable 1 năm) và SW (cache-first) không bao giờ trả part0 cỡ cũ cho bản client mới (test tests/pages/glb_parts ghim luật này).
export const GLB_PART_BYTES = 24 * 1024 * 1024;

const GLB_MAGIC = 0x46546c67;   // 'glTF' little-endian

// 'assets/x.glb?v=abc' → 'assets/x.glb.part2?v=abc&p=25165824'. Khoá cache của MỘT phần = nội dung blob (ASSETS_SHA, giữ nguyên
// truy vấn ?v=) × cách cắt (cỡ phần p): cùng SHA mà đổi GLB_PART_BYTES thì part0 cũ trong cache (cùng đường dẫn tệp) KHÔNG được
// dùng lại. Cloudflare / http.server tra tệp theo đường dẫn, bỏ qua truy vấn → tệp trên đĩa vẫn là x.glb.part<i>.
export function glbPartURL(url, i, part = GLB_PART_BYTES) {
  const q = url.indexOf('?');
  const path = (q < 0 ? url : url.slice(0, q)) + '.part' + i;
  return path + (q < 0 ? '?' : url.slice(q) + '&') + 'p=' + part;
}

// Lỗi VĨNH VIỄN (dữ liệu sai: magic, header, cỡ phần, số phần) — tải lại cùng URL không thể khác ⇒ js/assets.js bỏ cuộc ngay
// (state 'failed'), không thử lại. Lỗi mạng / HTTP 404 thì không đánh dấu (thử lại có giới hạn ở assets.js).
function bad(msg) {
  const e = new Error(msg);
  e.permanent = true;
  return e;
}

// Độ dài phần thứ i của một tệp `total` byte cắt theo `part`.
export function glbPartSize(total, part, i) {
  return Math.max(0, Math.min(part, total - i * part));
}
export function glbPartCount(total, part) {
  return Math.max(1, Math.ceil(total / part));
}

// Tổng độ dài GLB ghi trong header (12 byte đầu: magic, version, length). Không phải GLB → ném lỗi.
export function glbHeaderLength(buf) {
  if (!buf || buf.byteLength < 12) throw bad('GLB part0 quá ngắn');
  const v = new DataView(buf, 0, 12);
  if (v.getUint32(0, true) !== GLB_MAGIC) throw bad('GLB part0 thiếu magic glTF');
  const len = v.getUint32(8, true);
  if (len < 12) throw bad('GLB header length ' + len + ' sai');
  return len;
}

// Nối các phần (ArrayBuffer, đúng thứ tự) thành một ArrayBuffer; kiểm từng phần đúng cỡ và tổng = header.
export function joinGlbParts(parts, part = GLB_PART_BYTES) {
  const total = glbHeaderLength(parts[0]);
  const n = glbPartCount(total, part);
  if (parts.length !== n) throw bad('GLB chia phần: có ' + parts.length + ' phần, header cần ' + n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const want = glbPartSize(total, part, i);
    if (parts[i].byteLength !== want) throw bad('GLB phần ' + i + ': ' + parts[i].byteLength + ' byte, cần ' + want);
    sum += want;
  }
  if (sum !== total) throw bad('GLB chia phần: tổng ' + sum + ' ≠ header ' + total);
  if (n === 1) return parts[0];
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(new Uint8Array(p), off); off += p.byteLength; }
  return out.buffer;
}

// Tải một GLB chia phần qua fetchFn(url) → Promise<ArrayBuffer> (đường tải bình thường: Worker, log, lỗi HTTP → reject).
// Lỗi bất kỳ → reject như một lần tải hỏng; dữ liệu sai (cỡ/magic) mang err.permanent → assets.js không thử lại.
export async function fetchGlbParts(url, fetchFn, part = GLB_PART_BYTES) {
  const p0 = await fetchFn(glbPartURL(url, 0, part));
  const n = glbPartCount(glbHeaderLength(p0), part);
  const rest = await Promise.all(Array.from({ length: n - 1 }, (_, k) => fetchFn(glbPartURL(url, k + 1, part))));
  return joinGlbParts([p0, ...rest], part);
}

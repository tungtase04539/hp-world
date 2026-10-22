// js/glbparts.js — GLB QUÁ KHỔ CHIA PHẦN cho Cloudflare (giới hạn 25 MiB/tệp của Workers static assets / Pages).
// Bản gốc OVERSIZE (js/assets.js) KHÔNG nén lại một byte nào (quy tắc chủ dự án: chất lượng tối đa): tools/build_pages.mjs
// cắt đúng chuỗi byte của blob thành `<đường dẫn>.part0`, `.part1`, … (mỗi phần GLB_PART_BYTES, phần cuối là phần còn lại);
// trình duyệt tải part0, đọc tổng độ dài trong header GLB (byte 8–11, little-endian), tải các phần còn lại SONG SONG rồi nối.
// Không phụ thuộc gì (chạy cả trong trình duyệt lẫn node test). build_pages ĐỌC hằng số dưới đây từ CHÍNH commit đang dựng
// (tools/asset_urls.mjs parseGlbPartBytes) → client và bản dựng không bao giờ lệch nhau. Đổi giá trị: giữ dạng `a * b * c`.
export const GLB_PART_BYTES = 24 * 1024 * 1024;

const GLB_MAGIC = 0x46546c67;   // 'glTF' little-endian

// 'assets/x.glb?v=abc' → 'assets/x.glb.part2?v=abc' (truy vấn giữ nguyên — khoá cache theo ASSETS_SHA vẫn áp cho từng phần)
export function glbPartURL(url, i) {
  const q = url.indexOf('?');
  return q < 0 ? url + '.part' + i : url.slice(0, q) + '.part' + i + url.slice(q);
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
  if (!buf || buf.byteLength < 12) throw new Error('GLB part0 quá ngắn');
  const v = new DataView(buf, 0, 12);
  if (v.getUint32(0, true) !== GLB_MAGIC) throw new Error('GLB part0 thiếu magic glTF');
  const len = v.getUint32(8, true);
  if (len < 12) throw new Error('GLB header length ' + len + ' sai');
  return len;
}

// Nối các phần (ArrayBuffer, đúng thứ tự) thành một ArrayBuffer; kiểm từng phần đúng cỡ và tổng = header.
export function joinGlbParts(parts, part = GLB_PART_BYTES) {
  const total = glbHeaderLength(parts[0]);
  const n = glbPartCount(total, part);
  if (parts.length !== n) throw new Error('GLB chia phần: có ' + parts.length + ' phần, header cần ' + n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const want = glbPartSize(total, part, i);
    if (parts[i].byteLength !== want) throw new Error('GLB phần ' + i + ': ' + parts[i].byteLength + ' byte, cần ' + want);
    sum += want;
  }
  if (sum !== total) throw new Error('GLB chia phần: tổng ' + sum + ' ≠ header ' + total);
  if (n === 1) return parts[0];
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(new Uint8Array(p), off); off += p.byteLength; }
  return out.buffer;
}

// Tải một GLB chia phần qua fetchFn(url) → Promise<ArrayBuffer> (đường tải bình thường: Worker, log, lỗi HTTP → reject).
// Lỗi bất kỳ (404, cỡ sai, magic sai) → reject như một lần tải hỏng (onFail / thử lại bản gốc vẫn chạy như cũ).
export async function fetchGlbParts(url, fetchFn, part = GLB_PART_BYTES) {
  const p0 = await fetchFn(glbPartURL(url, 0));
  const n = glbPartCount(glbHeaderLength(p0), part);
  const rest = await Promise.all(Array.from({ length: n - 1 }, (_, k) => fetchFn(glbPartURL(url, k + 1))));
  return joinGlbParts([p0, ...rest], part);
}

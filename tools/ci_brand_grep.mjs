// Kiểm mọi nguồn runtime, kể cả comment/tên nhóm. Không thay thế bộ lọc chat/biển hiệu.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BRAND_MAP, BRAND_WATCH } from '../js/brands.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const extra = JSON.parse(fs.readFileSync(new URL('./data/brand_denylist_extra.json', import.meta.url), 'utf8'));
const baseline = JSON.parse(fs.readFileSync(new URL('./data/brand_grep_baseline.json', import.meta.url), 'utf8'));
// Tên loại do chính runtime sinh ra luôn hợp lệ (kể cả từ món ăn trùng một nhánh regex).
const generics = new Set(BRAND_MAP.map(([, replacement]) => replacement.trim().toUpperCase()).filter(Boolean));
const word = /[\p{L}\p{M}\p{N}]/u;
// Kiểm ranh giới tại chỉ số match, kể cả ký tự ngoài BMP. Tránh nhân hàng trăm
// lookbehind Unicode lên dòng dữ liệu mã hóa dài hàng MB; '_' vẫn là dấu tách.
const before = (text, i) => [...text.slice(Math.max(0, i - 2), i)].at(-1) || '';
const after = (text, i) => i < text.length ? String.fromCodePoint(text.codePointAt(i)) : '';
const atBoundary = (text, i) => word.test(before(text, i)) !== word.test(after(text, i));
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tokens = names => new RegExp(names.map(escape).join('|'), 'gidu');
export const brandPatterns = [
  ...BRAND_MAP.map(([re]) => {
    // Bộ lọc biển ăn phần đuôi để thay toàn biển; grep chỉ báo phần tên khớp.
    let boundaryId = 0;
    const source = re.source.replace(/\.\*$/, '').replace(/\\S\*$/, '').replace(/\\b/g, () => `(?<a5boundary${boundaryId++}>)`);
    return new RegExp(source, 'gidu');
  }),
  tokens(BRAND_WATCH), ...(extra.names.length ? [tokens(extra.names)] : []),
];
export function brandHits(text) {
  text = String(text).normalize('NFC').replaceAll('_', ' ');
  const hits = new Map();
  for (const re of brandPatterns) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      if (!m[0].trim() || generics.has(m[0].trim().toUpperCase())) continue;
      const boundaries = Object.entries(m.indices.groups || {}).filter(([k, v]) => k.startsWith('a5boundary') && v).map(([, v]) => v[0]);
      if (boundaries.some(i => !atBoundary(text, i))) continue;
      // Các pattern không có \b (watch, tên Việt, alias) cũng phải là nguyên từ.
      if (word.test(after(text, m.index)) && word.test(before(text, m.index))) continue;
      const end = m.index + m[0].length;
      if (word.test(before(text, end)) && word.test(after(text, end))) continue;
      hits.set(`${m.index}:${m[0]}`, { index: m.index, text: m[0] });
    }
  }
  return [...hits.values()].sort((a, b) => a.index - b.index);
}
export function scanBrands(scanRoot = root) {
  // Baseline chỉ được giữ duy nhất safety-net A6. Muốn mở rộng phải đổi tool, không lén thêm JSON.
  if (baseline.version !== 1 || baseline.hits.length > 1 || baseline.hits.some(b => b.file !== 'js/world.js' || b.reason !== 'chờ A6' ||
    createHash('sha256').update(b.text).digest('hex') !== 'b98bb1cdc0a9a86249d59c98d871a96f74c749802130796ba0af5105221da678')) {
    throw new Error('Baseline chỉ được thu nhỏ; chỉ dòng safety-net A6 được chấp nhận');
  }
  const hits = [], waiting = [], seen = new Set();
  const dir = path.join(scanRoot, 'js');
  for (const file of fs.readdirSync(dir, { recursive: true }).filter(f => f.endsWith('.js')).sort()) {
    const rel = 'js/' + file.split(path.sep).join('/');
    if (rel === 'js/brands.js' || rel === 'js/shopsigns.js') continue;
    const lines = fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/);
    lines.forEach((text, i) => {
      const words = brandHits(text); if (!words.length) return;
      const hit = { file: rel, line: i + 1, text, matches: [...new Set(words.map(w => w.text.trim()))] };
      const exempt = baseline.hits.find(b => b.file === rel && b.text === text && !seen.has(b));
      if (exempt) { seen.add(exempt); waiting.push(hit); } else hits.push(hit);
    });
  }
  return { hits, waiting, stale: baseline.hits.filter(b => !seen.has(b)), sources: { map: BRAND_MAP.length, watch: BRAND_WATCH.length, extra: extra.names.length } };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const at = process.argv.indexOf('--root');
  const result = scanBrands(at < 0 ? root : path.resolve(process.argv[at + 1]));
  if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
  else {
    for (const h of result.waiting) console.log(`${h.file}:${h.line}: chờ A6 (baseline nguyên văn)`);
    for (const h of result.hits) console.error(`${h.file}:${h.line}: ${h.matches.join(' | ')}`);
    for (const b of result.stale) console.error(`${b.file}: baseline không còn khớp; hãy xoá mục đã xử lý`);
    console.log(`brand-grep: ${result.hits.length} dòng còn tên, ${result.waiting.length} chờ A6; ${result.sources.map} regex + ${result.sources.watch} watch + ${result.sources.extra} extra`);
  }
  process.exitCode = result.hits.length || result.stale.length ? 1 : 0;
}

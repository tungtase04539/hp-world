// tools/promo/server.mjs — máy chủ tĩnh 127.0.0.1 cho quay trailer (PROMO1): phục vụ MỘT thư mục bản dựng (dist do
// `node tools/deploy_pages.mjs --dry-run --out <thư mục>` tạo, hoặc cây nguồn) + đường riêng /__promo/<tệp> trỏ vào
// tools/promo (camera.mjs, runtime.mjs) — nhờ vậy công cụ chạy được trên bản dist mà KHÔNG phải chép gì vào bản phát hành.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROMO_FILES = Object.freeze(['camera.mjs', 'runtime.mjs', 'school/opening.mjs']);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.webm': 'video/webm', '.mp4': 'video/mp4',
};
export const mimeOf = (file) => MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';

// Đường URL → tệp tuyệt đối trong root, hoặc null (thoát khỏi root, ký tự lạ, thư mục ẩn).
export function resolveRequest(root, promoDir, urlPath) {
  let p;
  try { p = decodeURIComponent(String(urlPath).split('?')[0].split('#')[0]); } catch (e) { return null; }
  if (p.includes('\0') || p.includes('\\')) return null;
  if (p.startsWith('/__promo/')) {
    const name = p.slice('/__promo/'.length);
    return PROMO_FILES.includes(name) ? path.join(promoDir, name) : null;
  }
  if (p.endsWith('/')) p += 'index.html';
  const parts = p.split('/').filter(Boolean);
  if (parts.some((s) => s === '..' || s === '.' || s.startsWith('.git'))) return null;
  const abs = path.resolve(root, ...parts), rootAbs = path.resolve(root);
  return abs === rootAbs || abs.startsWith(rootAbs + path.sep) ? abs : null;
}

// build 'dist' nếu có version.json ở gốc (tools/build_pages.mjs sinh), ngược lại 'source'.
export function detectBuild(root) {
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error(`${root}: không có index.html — không phải bản dựng game`);
  let sha = null, kind = 'source';
  try { const v = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')); if (v && v.sha) { sha = String(v.sha); kind = 'dist'; } } catch (e) { /* cây nguồn */ }
  return { kind, sha, root: path.resolve(root) };
}

export function startStaticServer({ root, promoDir = HERE, port = 0, host = '127.0.0.1' }) {
  const stats = { requests: 0, notFound: [] };
  const server = http.createServer((req, res) => {
    stats.requests++;
    const file = req.method === 'GET' || req.method === 'HEAD' ? resolveRequest(root, promoDir, req.url) : null;
    const miss = () => {
      if (stats.notFound.length < 200) stats.notFound.push(String(req.url).slice(0, 200));
      res.writeHead(req.method !== 'GET' && req.method !== 'HEAD' ? 405 : 404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('not found');
    };
    if (!file) { miss(); return; }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { miss(); return; }
      const head = { 'Content-Type': mimeOf(file), 'Content-Length': st.size, 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff' };
      res.writeHead(200, head);
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const p = server.address().port;
      resolve({ port: p, origin: `http://${host}:${p}`, stats, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }) });
    });
  });
}

// tools/qa/nq/nqqa2_static.mjs — máy chủ tĩnh cho QA cục bộ: phục vụ worktree; tệp assets/ + assets_lite/ thiếu trên đĩa
// thì đọc thẳng từ git ở ASSETS_SHA đang ghim (không giải nén ra đĩa). node tools/qa/nq/nqqa2_static.mjs [cổng=8878]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const PORT = +(process.argv[2] || 8878);
const SHA = /ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync(path.join(ROOT, 'js/assets.js'), 'utf8'))[1];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream' };
const cache = new Map(); let bytes = 0;
const fromGit = (rel) => new Promise((res) => {
  if (cache.has(rel)) return res(cache.get(rel));
  execFile('git', ['cat-file', 'blob', `${SHA}:${rel}`], { cwd: ROOT, encoding: 'buffer', maxBuffer: 256 << 20 }, (err, out) => {
    const v = err ? null : out;
    if (v && bytes < (700 << 20)) { cache.set(rel, v); bytes += v.length; } else if (!v) cache.set(rel, null);
    res(v);
  });
});
http.createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(ROOT, rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    let body = null;
    if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file);
    else if (/^assets(_lite)?\//.test(rel)) body = await fromGit(rel);
    if (!body) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': type, 'content-length': body.length, 'cache-control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) { res.writeHead(500); res.end(String(e)); }
}).listen(PORT, '127.0.0.1', () => console.log(`static ${ROOT} + git ${SHA.slice(0, 8)} on :${PORT}`));

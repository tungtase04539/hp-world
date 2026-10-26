import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
http.createServer((req, res) => {
  let file;
  try { file = path.resolve('/site', '.' + decodeURIComponent(new URL(req.url, 'http://local').pathname)); } catch { res.writeHead(400).end(); return; }
  if (file !== '/site' && !file.startsWith('/site/')) { res.writeHead(403).end(); return; }
  if (file === '/site' || file.endsWith('/')) file = path.join(file, 'index.html');
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}).listen(8080, '0.0.0.0');

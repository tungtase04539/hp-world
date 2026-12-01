// Bounded loopback source server; no fetching, asset installation or deployment.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const port = Number(process.argv[2] || 8177), out = process.env.NX18_EVIDENCE;
if (!out) throw Error('NX18_EVIDENCE is required');
const log = fs.createWriteStream(path.join(out, 'static-server-requests.jsonl'), { flags: 'a' });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'), relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  if (relative.split('/').some(p => p.startsWith('.')) || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(403).end(); return; }
  const file = path.resolve(root, '.' + relative);
  try {
    const real = await fs.promises.realpath(file);
    if (!real.startsWith(root) || !(await fs.promises.stat(real)).isFile()) throw Error('outside source tree');
    res.writeHead(200, { 'Content-Type': mime[path.extname(real)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(real).on('error', () => res.destroy()).pipe(res);
  } catch { log.write(JSON.stringify({ path: url.pathname, status: 404 }) + '\n'); res.writeHead(404).end(); }
});
const stop = () => server.close(() => { log.end(); process.exit(0); });
process.once('SIGTERM', stop); process.once('SIGINT', stop); setTimeout(stop, 960000);
server.listen(port, '127.0.0.1', () => {
  fs.writeFileSync(path.join(out, 'static-server.pid'), String(process.pid) + '\n'); console.log(`NX18 static source server 127.0.0.1:${port}`);
});

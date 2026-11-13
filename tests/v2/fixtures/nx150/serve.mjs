// Bounded loopback-only static server. No downloads or external asset fallback.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const sourceRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const root = process.env.NX150_STATIC_ROOT ? path.resolve(process.env.NX150_STATIC_ROOT) + path.sep : sourceRoot, port = Number(process.env.NX150_PORT || 0);
if (![sourceRoot, '/Users/macstudio/hp-world-work/jobs-out/NYEd/pinned-checkout/'].includes(root)) throw Error('unapproved static root');
const out = process.env.NX150_EVIDENCE;
if (!out) throw Error('NX150_EVIDENCE required');
const log = fs.createWriteStream(path.join(out, 'static-server.jsonl'), { flags: 'a' });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url, 'http://127.0.0.1'); const pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    if (!['GET', 'HEAD'].includes(req.method) || pathname.split('/').some(part => part.startsWith('.'))) throw Error('forbidden');
    const file = await fs.promises.realpath(path.resolve(root, '.' + pathname));
    if (!file.startsWith(root) || !(await fs.promises.stat(file)).isFile()) throw Error('outside source tree');
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch { log.write(JSON.stringify({ path: url?.pathname, status: 404 }) + '\n'); res.writeHead(404).end(); }
});
let stopped = false;
function stop() { if (stopped) return; stopped = true; clearTimeout(timer); server.closeAllConnections(); server.close(() => log.end(() => process.exit(0))); }
const timer = setTimeout(stop, 960000); process.once('SIGTERM', stop); process.once('SIGINT', stop);
server.listen(port, '127.0.0.1', () => {
  const actual = server.address().port;
  fs.writeFileSync(path.join(out, 'static-server.port'), actual + '\n');
  console.log(`NX150 static server 127.0.0.1:${actual}`);
});

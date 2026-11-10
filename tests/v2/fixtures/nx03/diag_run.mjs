// Run only after the private render probe closes. Serves exactly the requested
// checkout; ignored lite assets can be read from the supplied asset source.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), arg = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const root = path.resolve(arg('--root', process.cwd())), out = path.resolve(arg('--out', '/work/evidence/nx03/diag-candidate'));
const assetRoot = path.resolve(arg('--asset-root', '/work/repo'));
fs.mkdirSync(out, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.ico': 'image/x-icon' };
const missing = [];
const server = http.createServer((req, res) => {
  let rel; try { rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400).end(); return; }
  let file = path.resolve(root, '.' + rel);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  if (!fs.existsSync(file) && /^\/assets(?:_lite)?\//.test(rel)) file = path.resolve(assetRoot, '.' + rel);
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { missing.push(rel); res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(8177, '127.0.0.1', resolve); });
const log = fs.createWriteStream(path.join(out, 'diag.log'));
const env = { ...process.env, CHROME_PATH: '/usr/bin/chromium', PW_PATH: '/usr/local/lib/node_modules/playwright-core/index.mjs', NX03_DIAG_OUT: out,
  NODE_OPTIONS: '--max-old-space-size=1536 --import=' + fileURLToPath(new URL('./diag_register.mjs', import.meta.url)) };
const command = ['timeout', '600s', 'node', 'tools/diag.mjs', '--software', '--quality', 'lite'];
fs.writeFileSync(path.join(out, 'command.json'), JSON.stringify({ root, command, launchShim: env.NODE_OPTIONS, assetRoot, startedAt: new Date().toISOString() }, null, 2));
const child = spawn(command[0], command.slice(1), { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.pipe(log); child.stderr.pipe(log);
const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', (code, signal) => resolve(code ?? signal)); });
await new Promise(resolve => log.end(resolve));
fs.writeFileSync(path.join(out, 'exit.json'), JSON.stringify({ code, finishedAt: new Date().toISOString(), missing }, null, 2));
server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
const text = fs.readFileSync(path.join(out, 'diag.log'), 'utf8'), marker = 'VẤN ĐỀ:\n';
const problems = text.includes(marker) ? text.slice(text.indexOf(marker) + marker.length).trim().split('\n') : [];
fs.writeFileSync(path.join(out, 'problems.json'), JSON.stringify(problems, null, 2));
console.log(JSON.stringify({ code, problems, out }));
process.exitCode = code === 0 ? 0 : 1;

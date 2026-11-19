// FLOWER1 — chụp bản thiết kế: máy chủ tĩnh tạm + Chrome headless --disable-gpu (chỉ canvas 2D), trang tự gửi JPG về.
// Dùng: node tools/qa/gpulock.mjs run -- node tools/nq/flower1/capture.mjs <thư mục ra> "mode=sheet&save=thiet_ke.jpg" ["mode=3d&save=bo_hoa_3d.jpg" ...]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), [outDir, ...jobs] = process.argv.slice(2);
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8'};
let resolveSaved; const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname.startsWith('/save/')) {
    const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
      const file = path.join(outDir, path.basename(url.pathname)); fs.writeFileSync(file, Buffer.concat(chunks));
      res.end('ok'); if (!file.endsWith('.json')) resolveSaved?.(file);
    }); return;
  }
  const file = path.join(root, decodeURIComponent(url.pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end(); return; }
  res.setHeader('content-type', types[path.extname(file)] ?? 'application/octet-stream'); res.end(fs.readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
fs.mkdirSync(outDir, {recursive: true});
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
for (const job of jobs) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'flower1-'));
  let timer; const saved = new Promise((resolve, reject) => { resolveSaved = resolve; timer = setTimeout(() => reject(new Error('timeout ' + job)), 90000); });
  // "viewer:<query>" mở trang WebGL (SwiftShader = CPU, không đụng driver GPU); còn lại là trang canvas 2D.
  const webgl = job.startsWith('viewer:'), query = webgl ? job.slice(7) : job;
  const child = spawn(chrome, ['--headless=new', ...(webgl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-gpu']),
    '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profile, '--window-size=1200,800',
    `http://127.0.0.1:${server.address().port}/tools/nq/flower1/${webgl ? 'viewer' : 'sheet'}.html?${query}`], {stdio: 'ignore'});
  try { const file = await saved; console.log('saved', file, fs.statSync(file).size); }
  catch (error) { console.log(String(error)); process.exitCode = 1; }
  clearTimeout(timer); child.kill(); await new Promise(r => setTimeout(r, 700));
  try { fs.rmSync(profile, {recursive: true, force: true}); } catch { /* Chrome may still hold the profile briefly */ }
}
server.close();

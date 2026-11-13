import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acquireGpu } from '../gpulock.mjs';
import { PW_URL } from '../pw.mjs';
import { decodePng } from '../gfx/png.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };

export async function shoot(argv) {
  const args = new Map();
  for (let i = 0; i < argv.length; i += 2) {
    if (!['--tier', '--out'].includes(argv[i]) || !argv[i + 1] || args.has(argv[i])) throw TypeError('nq20_shot_args');
    args.set(argv[i], argv[i + 1]);
  }
  const tier = Number(args.get('--tier'));
  if (![1, 3].includes(tier) || !args.has('--out')) throw TypeError('nq20_shot_args');
  const out = path.resolve(args.get('--out')); await fs.mkdir(out, { recursive: true });
  const release = await acquireGpu('NQ20 wall');
  const errors = [], requests = new Set();
  let browser, server, result = { ready: false, tier }, png;
  try {
    server = http.createServer((req, res) => {
      const pending = (async () => {
        try {
          const name = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
          if (name === '/favicon.ico') { res.writeHead(204); res.end(); return; }
          const file = path.resolve(ROOT, '.' + name);
          if (!file.startsWith(ROOT + path.sep) || name.split('/').some(part => part.startsWith('.'))) { res.writeHead(403); res.end(); return; }
          const data = await fs.readFile(file); res.setHeader('Content-Type', MIME[path.extname(file)] ?? 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store'); res.end(data);
        } catch (error) { errors.push('http: ' + error.message); res.writeHead(404); res.end(); }
      })();
      requests.add(pending); pending.finally(() => requests.delete(pending));
    });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const { chromium } = await import(PW_URL);
    const executablePath = process.env.CHROME_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : null);
    if (!executablePath) throw Error('nq20_CHROME_PATH_required');
    const chromeArgs = ['--enable-gpu', '--ignore-gpu-blocklist'];
    if (process.platform === 'darwin') chromeArgs.unshift('--use-angle=metal');
    browser = await chromium.launch({ executablePath, headless: true, timeout: 60000, args: chromeArgs });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); }); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/nq/nq20_wall_view.html?tier=${tier}`, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForFunction(() => window.__nq20?.ready || window.__nq20?.error, null, { timeout: 60000 });
    result = await page.evaluate(() => window.__nq20);
    result.host = { platform: process.platform, executablePath, chromeArgs };
    png = await page.screenshot({ path: path.join(out, `tier${tier}.png`), type: 'png' });
    if (result.rect) {
      const image = decodePng(png), rect = result.rect; let sum = 0, squared = 0, n = 0;
      for (let y = rect.y; y < rect.y + rect.height; y++) for (let x = rect.x; x < rect.x + rect.width; x++) {
        const p = 4 * (y * image.width + x), luma = .299 * image.data[p] + .587 * image.data[p + 1] + .114 * image.data[p + 2]; sum += luma; squared += luma * luma; n++;
      }
      result.lumaStddev = Math.sqrt(Math.max(0, squared / n - (sum / n) ** 2));
      const crop = { x: Math.floor(rect.x + rect.width * .033), y: Math.floor(rect.y + rect.height * .155), width: Math.floor(rect.width * .22), height: Math.floor(rect.height * .36) };
      const data = await page.evaluate(async ({ encoded, crop }) => {
        const image = new Image(); image.src = 'data:image/png;base64,' + encoded; await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = crop.width * 2; canvas.height = crop.height * 2;
        const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png').split(',')[1];
      }, { encoded: png.toString('base64'), crop });
      await fs.writeFile(path.join(out, `tier${tier}-mark-2x.png`), Buffer.from(data, 'base64')); result.crop = { ...crop, scale: 2 };
    }
    await page.waitForLoadState('networkidle');
  } catch (error) { errors.push(error.message); }
  finally {
    try { await browser?.close(); } catch (error) { errors.push('close: ' + error.message); }
    await Promise.allSettled([...requests]);
    if (server) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
    release();
  }
  result.errors = errors;
  const appleGpu = /Apple/i.test(result.gpu ?? ''), anyGpu = process.env.NQ20_ANY_GPU === '1';
  result.gpuPolicy = anyGpu ? 'any' : 'Apple';
  result.warnings = !appleGpu && anyGpu ? ['NQ20_ANY_GPU=1: non-Apple GPU: ' + (result.gpu || 'unknown')] : [];
  result.ok = result.ready === true && result.fontOk === true && (appleGpu || anyGpu) && result.calls <= 2 && result.tris <= 200 && result.lumaStddev > 8 && errors.length === 0;
  await fs.writeFile(path.join(out, `tier${tier}.json`), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
  if (!result.ok) throw Error('nq20_shot_failed');
  return result;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) shoot(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });

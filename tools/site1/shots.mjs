#!/usr/bin/env node
// SITE1: chụp ảnh kiểm 5 trang ngoài từ thư mục dist của bản dựng thử (không bấm Vào phố, không WebGL).
//   node tools/site1/shots.mjs <dist> <thư mục ảnh>
// Máy chủ tĩnh tí hon + Chrome (--disable-gpu). Mạng ngoài bị chặn; /v1/auth/supabase/options và /rest/v1/idea_box được giả lập.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';

const [dist = 'C:/Users/Admin/hp-world-work/jobs-out/SITE1/dist', outDir = 'C:/Users/Admin/hp-world-work/jobs-out/SITE1/shots'] = process.argv.slice(2);
const require = createRequire(process.env.HPW_QA_DEPS || 'C:/Users/Admin/hp-world-work/testdeps/qa/package.json');
const { chromium } = require('playwright-core');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.avif': 'image/avif', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(dist, p);
  if (!file.startsWith(path.resolve(dist)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: CHROME, args: ['--disable-gpu', '--no-first-run'] });
const report = { base, pages: [], errors: [] };
const VIEWS = { pc: { width: 1366, height: 768 }, phone: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' } };
const IOS_UA = 'Mozilla/5.0 (' + 'i' + 'Phone; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

async function open(view, url, { ua, mockIdeas = true } = {}) {
  const { width, height, ...rest } = VIEWS[view];
  const context = await browser.newContext({ viewport: { width, height }, ...rest, ...(ua ? { userAgent: ua } : {}), serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e?.message || e)));
  const posts = [];
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(base)) return route.continue();
    if (mockIdeas && u.includes('/v1/auth/supabase/options')) return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ enabled: true, url: 'https://mockproject.supabase.co', anonKey: 'mock-anon-key-0123456789abcdef', siteKey: 'x' }) });
    if (mockIdeas && u.includes('/rest/v1/idea_box')) {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } });
      posts.push({ url: u, headers: route.request().headers(), body: route.request().postData() });
      return route.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' }, body: '' });
    }
    return route.abort();
  });
  await page.goto(base + url, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  return { page, context, errors, posts };
}
async function shot(view, url, name, opts = {}, act) {
  const s = await open(view, url, opts);
  let extra = {};
  if (act) extra = (await act(s.page, s)) || {};
  await s.page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); }); // vị trí thanh trên dính khi chụp cả trang
  await s.page.waitForTimeout(250);
  const file = path.join(outDir, `${name}_${view}.png`);
  await s.page.screenshot({ path: file, fullPage: true });
  const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  report.pages.push({ name, view, url, file, errors: s.errors, overflowX: overflow, ...extra });
  if (s.errors.length) report.errors.push(...s.errors.map(e => `${name}_${view}: ${e}`));
  if (overflow > 1) report.errors.push(`${name}_${view}: horizontal overflow ${overflow}px`);
  await s.context.close();
}

for (const view of ['pc', 'phone']) {
  await shot(view, '', 'home', {}, async page => ({ navLinks: await page.$$eval('#brandNavLinks a', a => a.map(x => x.getAttribute('href'))) }));
  if (view === 'phone') await shot(view, '', 'home_menu', {}, async page => { await page.click('#brandMenu'); return { menuOpen: await page.$eval('#brandNavLinks', n => n.classList.contains('is-open')) }; });
  await shot(view, 'cam-nang/', 'cam-nang', {}, async page => ({ cards: await page.$$eval('#sections > section', s => s.map(x => x.id)), event: !!(await page.$('#su-kien')) }));
  await shot(view, 'nhat-ky/', 'nhat-ky', {}, async page => ({ entries: await page.$$eval('#timeline > li', l => l.length) }));
  await shot(view, 'download.html', 'download', view === 'phone' ? { ua: IOS_UA } : {}, async page => ({ selected: await page.$eval('[role=tab][aria-selected=true]', t => t.id) }));
  await shot(view, 'gop-y/', 'gop-y', {}, null);
  await shot(view, 'gop-y/', 'gop-y_success', {}, async (page, s) => {
    await page.click('label[for="cat-graphics"]');
    await page.fill('#ideaBody', 'Thêm đèn lồng đỏ quanh hồ Tam Bạc vào buổi tối cho phố thêm ấm.');
    await page.fill('#ideaNick', 'Thử nghiệm');
    await page.click('.idea-form button[type=submit]');
    await page.waitForSelector('.idea-status.ok', { timeout: 8000 });
    return { posts: s.posts.map(p => ({ url: p.url, prefer: p.headers.prefer, apikey: !!p.headers.apikey, body: JSON.parse(p.body) })) };
  });
}
// Lỗi: máy chủ góp ý không phản hồi (không giả lập) ⇒ trạng thái lỗi + nhóm cộng đồng.
await shot('phone', 'gop-y/', 'gop-y_error', { mockIdeas: false }, async page => {
  await page.fill('#ideaBody', 'Ý tưởng thử khi không có mạng tới máy chủ góp ý.');
  await page.click('.idea-form button[type=submit]');
  await page.waitForSelector('.idea-status.error', { timeout: 8000 });
  return { errorText: await page.$eval('.idea-status.error', n => n.textContent) };
});
await shot('pc', 'cam-nang/?nq2011date=2026-12-01', 'cam-nang_after_event', {}, async page => ({ event: !!(await page.$('#su-kien')) }));
await shot('pc', 'cam-nang/?lang=en', 'cam-nang_en', {}, async page => ({ title: await page.title() }));
await shot('phone', 'download.html?lang=en', 'download_android_en', {}, async page => ({ selected: await page.$eval('[role=tab][aria-selected=true]', t => t.id) }));

await browser.close(); server.close();
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ shots: report.pages.length, errors: report.errors }, null, 1));
for (const p of report.pages) console.log(p.name, p.view, JSON.stringify(Object.fromEntries(Object.entries(p).filter(([k]) => !['name', 'view', 'url', 'file', 'errors', 'overflowX'].includes(k)))));
process.exitCode = report.errors.length ? 1 : 0;

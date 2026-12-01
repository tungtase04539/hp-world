// Rasterize HTML labels once, so Vietnamese photo signatures never use SVG text
// or CanvasRenderingContext2D.fillText. Original project copy + self-hosted fonts.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { PW_URL } from './qa/pw.mjs';
const sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = Number(process.env.UI3_PHOTO_LABEL_PORT || 15190);
const root = fileURLToPath(new URL('../', import.meta.url));
const collection = JSON.parse(fs.readFileSync(path.join(root, 'content/dot3q/collections.json'), 'utf8'));
const labels = [{ id: 'signature', vi: 'Phố Cảng', en: 'Phố Cảng' }, { id: 'd4_title_lamplighter', vi: 'Người giữ đèn', en: 'Lamp keeper' }, ...Array.from({ length: 30 }, (_, i) => {
  const quest = collection.quests.find(q => q.id === `achievement.d4.${i + 1}`);
  if (!quest?.title?.vi || !quest?.title?.en) throw Error('Missing photo title ' + (i + 1));
  return { id: `d4_title_${i + 1}`, ...quest.title };
})];
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const mime = { '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/labels') {
    const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'vi', theme = url.searchParams.get('theme') === 'night' ? 'night' : 'day';
    const html = `<html data-theme="${theme}"><head><meta charset="utf-8"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/tokens.css"><style>html,body{margin:0;background:transparent}div{box-sizing:border-box;width:1024px;height:48px;font:600 32px/48px var(--font-ui);color:var(--ink);white-space:nowrap}</style></head><body>${labels.map(l=>`<div>${escape(l[lang])}</div>`).join('')}</body></html>`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html); return;
  }
  const file = path.resolve(root, '.' + url.pathname);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try { const bytes=fs.readFileSync(file);res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' }).end(bytes); } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
// Static typography only; disable GPU, no WebGL context or hardware GPU access.
const { chromium } = await import(PW_URL);
let browser;
try {
  browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1024, height: labels.length * 48 }, deviceScaleFactor: 1 });
  const outputs = [];
  for (const theme of ['day','night']) for (const lang of ['vi','en']) {
    await page.goto(`http://127.0.0.1:${port}/labels?theme=${theme}&lang=${lang}`);
    await page.evaluate(async () => { await document.fonts.load('600 32px "Be Vietnam Pro"', document.body.textContent); await document.fonts.ready; });
    const png = await page.screenshot({ omitBackground: true });
    const file = `assets/ui3/photo-labels-${theme}-${lang}.webp`, bytes = await sharp(png).webp({ lossless: true }).toBuffer();
    fs.writeFileSync(path.join(root, file), bytes); outputs.push({ file, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length });
  }
  const manifest = { source: 'Original Phố Cảng copy rendered as HTML; Be Vietnam Pro OFL self-hosted. No AI or external artwork.', width: 1024, rowHeight: 48, rows: labels.map(l=>l.id), inputs: ['content/dot3q/collections.json','css/ui3/tokens.css','css/ui3/fonts.css'].map(file=>({file,normalization:'LF',sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n')).digest('hex')})), outputs };
  fs.writeFileSync(path.join(root,'assets/ui3/photo-labels.json'), JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify(outputs));
} finally { await browser?.close(); await new Promise(resolve=>server.close(resolve)); }

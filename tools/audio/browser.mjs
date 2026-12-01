import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function audioBrowser(root = fileURLToPath(new URL('../../', import.meta.url))) {
  root = path.resolve(root);
  const server = http.createServer((req,res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/__audio_qa__') { res.setHeader('Content-Type','text/html'); res.end('<!doctype html><title>A7 audio QA</title>'); return; }
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    try {
      const stat = fs.statSync(file);
      res.writeHead(200, { 'Content-Type': /\.(m?js)$/.test(file) ? 'text/javascript' : 'application/octet-stream', 'Content-Length':stat.size });
      fs.createReadStream(file).pipe(res);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const { chromium } = await import(pathToFileURL(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs'));
  let browser;
  try {
    browser = await chromium.launch({ executablePath:process.env.CHROME_PATH || '/usr/bin/chromium', args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
    const context = await browser.newContext({ serviceWorkers:'block', viewport:{width:640,height:360} });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/__audio_qa__`);
    return { page, browser, close:async()=>{await browser.close();await new Promise(r=>server.close(r));} };
  } catch (e) { await browser?.close(); server.close(); throw e; }
}

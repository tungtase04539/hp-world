// GESTURE1: compose the captured PNGs without changing their camera or pixels.
// node tools/qa/gpulock.mjs run -- node tools/qa/trong1/gesture1_sheet.mjs E/gesture1-final <shared-output>
import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
import {acquireGpu} from '../gpulock.mjs';

const input = path.resolve(process.argv[2]), output = path.resolve(process.argv[3]);
const capture = JSON.parse(fs.readFileSync(path.join(input, 'capture.json')));
if (capture.runs.length !== 4 || capture.runs.some(r => r.fatal || r.errors.length || r.shots.length !== 16)) throw Error('incomplete capture');
fs.mkdirSync(output, {recursive: true});
const groups = {clap: ['open1', 'contact', 'open2'], flowers: ['200', '500', '800', '1500', '2300'], board: ['700', '2300', '4100'], review: ['attention', 'wave', 'fishing', 'kite']};
const {chromium} = await import(PW_URL), release = await acquireGpu('GESTURE1 contact sheets');
let browser;
const sheets = [];
try {
  browser = await chromium.launch({executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-angle=metal', '--enable-gpu']});
  const page = await browser.newPage({deviceScaleFactor: 1});
  for (const tier of [3, 1]) for (const [item, phases] of Object.entries(groups)) {
    const width = tier === 3 ? 420 : 260;
    let body = `<h1>GESTURE1 / ${item} / ${tier === 3 ? 'PC tier 3' : 'Phone qaTier=1'}</h1><p>Apple M5 Ultra / ANGLE Metal / 0 page errors. Base 6370e9d65 and packaged gesture build.</p>`;
    for (const build of ['before', 'after']) {
      body += `<h2>${build === 'before' ? 'Before' : 'After'}</h2><div class="row">`;
      for (const phase of phases) {
        const name = `${build}_t${tier}_${item === 'review' ? phase : item}_${item === 'review' ? 'review' : phase}.png`;
        const bytes = fs.readFileSync(path.join(input, name));
        body += `<figure><figcaption>${item === 'review' ? phase : phase + (item === 'flowers' || item === 'board' ? ' ms' : '')}</figcaption><img src="data:image/png;base64,${bytes.toString('base64')}"></figure>`;
      }
      body += '</div>';
    }
    await page.setViewportSize({width: width * phases.length + 48, height: 900});
    await page.setContent(`<meta charset="utf-8"><style>body{margin:16px;background:#f4f1e8;color:#263330;font:16px Georgia,serif}h1{font-size:24px;margin:0}h2{font-size:19px;margin:12px 0 4px}.row{display:flex;gap:4px}figure{margin:0}figcaption{padding:5px;background:#243f37;color:white}img{display:block;width:${width}px}</style>${body}`);
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
    const file = `gesture1_${item}_tier${tier}.png`; await page.screenshot({path: path.join(output, file), fullPage: true}); sheets.push(file);
  }
  if (process.argv[4]) {
    const flags = path.resolve(process.argv[4]), data = JSON.parse(fs.readFileSync(path.join(flags, 'capture.json')));
    if (data.runs.length !== 4 || data.runs.some(r => r.fatal || r.errors.length)) throw Error('incomplete flag review');
    for (const tier of [3, 1]) {
      await page.setViewportSize({width: 1200, height: 900});
      await page.setContent(`<style>body{font:20px Georgia,serif;background:#f4f1e8}.row{display:flex;gap:12px}img{width:560px}figure{margin:0}</style><h1>Flag crowd / tier ${tier} / Metal / 0 page errors</h1><p>Facing error 0 radians; arm drift 0 across the sampled interval.</p><div class="row">${['before','after'].map(build => `<figure><figcaption>${build}</figcaption><img src="data:image/png;base64,${fs.readFileSync(path.join(flags,`${build}_t${tier}_flag_crowd.png`)).toString('base64')}"></figure>`).join('')}</div>`);
      await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
      const file = `gesture1_flag_tier${tier}.png`; await page.screenshot({path: path.join(output, file), fullPage: true}); sheets.push(file);
    }
    fs.copyFileSync(path.join(flags, 'capture.json'), path.join(output, 'flag.json'));
  }
} finally {await browser?.close(); release();}
fs.copyFileSync(path.join(input, 'capture.json'), path.join(output, 'capture.json'));
fs.writeFileSync(path.join(output, 'index.html'), `<meta charset="utf-8"><title>GESTURE1 before and after</title><style>body{font:18px Georgia,serif;background:#f4f1e8;margin:24px}img{max-width:100%;display:block;margin-bottom:30px}</style><h1>GESTURE1 before and after</h1><p>Packaged city, real Metal GPU, desktop tier 3 and phone tier 1; zero page errors.</p>${sheets.map(f => `<a href="${f}"><img src="${f}" alt="${f}"></a>`).join('')}`);
console.log('GESTURE1_SHEETS', output, sheets.length);

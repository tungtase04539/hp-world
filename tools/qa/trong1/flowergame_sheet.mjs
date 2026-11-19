// FLOWERGAME: crop the original GPU frames identically and place before/after side by side.
// node tools/qa/gpulock.mjs run -- node tools/qa/trong1/flowergame_sheet.mjs <capture-dir>
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PW_URL} from '../pw.mjs';
import {acquireGpu} from '../gpulock.mjs';

const out = path.resolve(process.argv[2] ?? '/Users/macstudio/hp-world-work/jobs-out/FLOWER_SHARED');
const capture = JSON.parse(fs.readFileSync(path.join(out, 'flowergame-capture.json'), 'utf8'));
assert.equal(capture.runs.length, 24);
const cancelFile = path.join(out, 'flowergame-cancel.json');
if (fs.existsSync(cancelFile)) {
  const cancelled = JSON.parse(fs.readFileSync(cancelFile, 'utf8')); assert.equal(cancelled.runs.length, 4);
  capture.runs.push(...cancelled.runs);
}
assert.ok(capture.runs.every(r => r.ok && !r.pageErrors.length && r.frames.length === 24 && r.frameClock === 'Date/performance/rAF: 60 Hz'));
const {chromium} = await import(PW_URL), release = await acquireGpu('FLOWERGAME comparison sheets');
const sheets = [], errors = []; let browser;
try {
  browser = await chromium.launch({executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-angle=metal', '--enable-gpu']});
  const page = await browser.newPage({viewport: {width: 1200, height: 900}, deviceScaleFactor: 1});
  page.on('pageerror', e => errors.push(e.message));
  for (const after of capture.runs.filter(r => r.build === 'after')) {
    const id = after.prefix.slice(6), before = capture.runs.find(r => r.prefix === 'before_' + id); assert.ok(before);
    const rows = [];
    for (const run of [before, after]) {
      const data = run.frames.map(frame => ({time: frame.time, src: 'data:image/png;base64,' + fs.readFileSync(path.join(out, frame.name)).toString('base64')}));
      const encoded = await page.evaluate(async ({data, label}) => {
        const decoded = await Promise.all(data.map(row => new Promise(resolve => {const image = new Image(); image.onload = () => resolve({...row, image}); image.src = row.src;})));
        const result = [];
        for (const [start, end] of [[0, 15], [15, 24]]) {
          const images = decoded.slice(start, end), width = 360, height = 270, caption = 24;
          const canvas = document.createElement('canvas'); canvas.width = width * 5; canvas.height = 40 + (height + caption) * Math.ceil(images.length / 5);
          const ctx = canvas.getContext('2d'); ctx.fillStyle = '#f4f1e8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#203831'; ctx.font = '22px Georgia'; ctx.fillText(label, 12, 28);
          images.forEach(({image, time}, i) => {
            const x = i % 5 * width, y = 40 + Math.floor(i / 5) * (height + caption);
            // Fixed fractions preserve the same body/hand crop for both builds.
            const sw = Math.min(image.width, image.height * .65 * width / height), sh = sw * height / width;
            const sx = Math.max(0, Math.min(image.width - sw, image.width * .59 - sw / 2));
            const sy = image.height * (image.width < 600 ? .60 : .5) - sh / 2;
            ctx.drawImage(image, sx, sy, sw, sh, x, y + caption, width, height);
            ctx.font = '18px Georgia'; ctx.fillStyle = '#203831'; ctx.fillText(time.toFixed(2) + ' s', x + 8, y + 19);
          });
          result.push(canvas.toDataURL('image/png').split(',')[1]);
        }
        return result;
      }, {data, label: `${run.build} / ${id} / ${run.version.sha.slice(0, 9)} / Metal / page errors: 0`});
      const names = ['release', 'rest'].map((phase, i) => {
        const name = `${run.prefix}_${phase}_crops.png`; fs.writeFileSync(path.join(out, name), Buffer.from(encoded[i], 'base64')); return name;
      });
      rows.push({build: run.build, names, originals: [run.strip, run.restStrip]});
    }
    sheets.push({id, rows});
  }
  assert.deepEqual(errors, []);
} finally {await browser?.close(); release();}
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>FLOWERGAME before / after</title>
<style>body{margin:24px;font:18px Georgia,serif;background:#f4f1e8;color:#203831}article{margin-bottom:40px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}img{width:100%;display:block}h1,h2{font-weight:normal}a{color:inherit}@media(max-width:800px){.pair{grid-template-columns:1fr}}</style>
<h1>FLOWERGAME: flower release before / after</h1><p>Packaged game, real gift button, Apple Metal. Full male/female school and casual outfits; phone tier 1 male/female school outfits. Two teachers per case. All ${capture.runs.length} runs: zero page errors.</p>
<p>Each release strip has 15 crops at 0.70-1.40 seconds (every three 60 Hz frames). The supplementary strip shows the settled hands at 1.50 seconds, bow, original late release and return to idle through 2.70 seconds. Cancellation strips use real Escape at 0.35 seconds, with frames from 0.25 seconds and rest at 1.05 seconds. Cropping is identical between builds and preserves aspect ratio; original PNG frames and raw states are retained.</p>
${sheets.map(({id, rows}) => `<article><h2>${id}</h2>${[0, 1].map(i => `<div class="pair">${rows.map(row => `<div><a href="${row.names[i]}"><img src="${row.names[i]}" alt="${row.build} ${id}"></a><a href="${row.originals[i]}">${row.build}: uncropped ${i ? 'rest / bow' : 'release'} strip</a></div>`).join('')}</div>`).join('')}</article>`).join('')}`);
console.log('FLOWERGAME_SHEETS', JSON.stringify({pairs: sheets.length, pageErrors: errors.length, out}));

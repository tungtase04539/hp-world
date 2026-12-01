// GPU-less title contrast/layout fixture. No world boot, quality spoof, or GPU timing.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const MIN_CONTRAST = 4.5;

export function rgba(value) {
  if (value === 'transparent') return [0, 0, 0, 0];
  if (/^#[\da-f]{6}$/i.test(value)) return [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)).concat(1);
  const match = /^rgba?\(([^)]+)\)$/.exec(value);
  if (!match) throw new Error(`Unsupported computed colour: ${value}`);
  const parts = match[1].split(/[,\s/]+/).filter(Boolean);
  const channels = parts.map((v, i) => v.endsWith('%') ? parseFloat(v) * (i === 3 ? 0.01 : 2.55) : Number(v));
  if (channels.length === 3) channels.push(1);
  if (channels.length !== 4 || channels.some((v, i) => !Number.isFinite(v) || v < 0 || v > (i === 3 ? 1 : 255))) throw new Error(`Invalid colour: ${value}`);
  return channels;
}

export function over(foreground, background) {
  const a = foreground[3] + background[3] * (1 - foreground[3]);
  return [0, 1, 2].map(i => a ? (foreground[i] * foreground[3] + background[i] * background[3] * (1 - foreground[3])) / a : 0).concat(a);
}

export function contrastRatio(a, b) {
  const luminance = rgb => rgb.slice(0, 3).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Inner → outer, stopping at the first opaque painted ancestor. Never assume body
// is the surface, or silently accept gradients/group opacity we cannot measure.
export function compositeSurface(chain) {
  const anchor = chain.findIndex(layer => rgba(layer.backgroundColor)[3] === 1);
  if (anchor < 0) throw new Error('No opaque surface anchor');
  const layers = chain.slice(0, anchor + 1);
  if (chain.some(layer => Number(layer.opacity) !== 1)) throw new Error('Unsupported group opacity');
  if (chain.some(layer => layer.filter !== 'none' || layer.mixBlendMode !== 'normal') || layers.some(layer => layer.backgroundImage !== 'none' || layer.backdropFilter !== 'none')) throw new Error('Unsupported surface paint');
  return { anchor: layers.at(-1).selector, rgba: layers.toReversed().reduce((bg, layer) => over(rgba(layer.backgroundColor), bg), [0, 0, 0, 0]) };
}

export function assessWarning(measurement) {
  const failures = [], contrasts = [];
  let surface = null;
  try {
    surface = compositeSurface(measurement.chain);
    for (const run of measurement.runs) {
      const foreground = over(rgba(run.color), surface.rgba);
      const ratio = contrastRatio(foreground, surface.rgba);
      contrasts.push({ text: run.text, color: run.color, foreground, ratio });
      if (ratio < MIN_CONTRAST) failures.push(`contrast ${ratio} < ${MIN_CONTRAST}`);
      if (run.fontSize !== '13px') failures.push(`unexpected font size ${run.fontSize}`);
      if (run.visibility === 'hidden' || run.display === 'none' || (run.opacity !== undefined && Number(run.opacity) !== 1) || (run.rects && !run.rects.some(r => r.width > 0 && r.height > 0))) failures.push('warning fragment is not visible');
    }
  } catch (error) { failures.push(error.message); }
  if (!measurement.runs.length || !measurement.visible) failures.push('warning text is not visible');
  if (measurement.clipped) failures.push('warning or text is clipped');
  if (measurement.horizontalOverflow) failures.push('horizontal overflow');
  if (measurement.occluded) failures.push('warning text is covered');
  return { pass: failures.length === 0, failures: [...new Set(failures)], surface, contrasts, minContrast: contrasts.length ? Math.min(...contrasts.map(run => run.ratio)) : null };
}

// Runs in Chromium; retain each text fragment (including bold text), all rects,
// and the full alpha chain even when an opaque card shields the layers below it.
export function measureWarning() {
  const el = document.querySelector('.gpu-warn');
  if (!el) throw new Error('Missing software-renderer warning');
  const rect = node => node.getBoundingClientRect().toJSON();
  const style = node => {
    const s = getComputedStyle(node);
    return Object.fromEntries(['color', 'backgroundColor', 'backgroundImage', 'borderColor', 'opacity', 'filter', 'backdropFilter', 'mixBlendMode', 'fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'display', 'visibility', 'overflowX', 'overflowY'].map(k => [k, s[k]]));
  };
  const nodes = [];
  for (let node = el; node; node = node.parentElement) nodes.push(node);
  const chain = nodes.map(node => ({ selector: node.id ? `#${node.id}` : `${node.tagName.toLowerCase()}${[...node.classList].map(c => `.${c}`).join('')}`, ...style(node), rect: rect(node), clientWidth: node.clientWidth, scrollWidth: node.scrollWidth }));
  const runs = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent.trim()) continue;
    const range = document.createRange(); range.selectNodeContents(node);
    runs.push({ text: node.textContent, ...style(node.parentElement), rects: [...range.getClientRects()].map(r => r.toJSON()) });
  }
  const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const outside = (r, bound, x = true, y = true) => (x && (r.left < bound.left - 0.5 || r.right > bound.right + 0.5)) || (y && (r.top < bound.top - 0.5 || r.bottom > bound.bottom + 0.5));
  const textRects = runs.flatMap(run => run.rects), bounds = rect(el);
  const clipping = nodes.slice(1).map(node => {
    const s = getComputedStyle(node), r = node.getBoundingClientRect();
    return { selector: node.id || node.tagName, x: s.overflowX !== 'visible', y: s.overflowY !== 'visible', bounds: { left: r.left + node.clientLeft, top: r.top + node.clientTop, right: r.left + node.clientLeft + node.clientWidth, bottom: r.top + node.clientTop + node.clientHeight } };
  });
  return {
    text: el.textContent, html: el.innerHTML, role: el.getAttribute('role'), rect: bounds, chain, runs, clipping,
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    lineCount: new Set(textRects.map(r => Math.round(r.top))).size,
    visible: bounds.width > 0 && bounds.height > 0 && textRects.length > 0 && chain.every(s => s.display !== 'none' && s.visibility === 'visible' && Number(s.opacity) > 0),
    clipped: [bounds, ...textRects].some(r => outside(r, viewport)) || textRects.some(r => outside(r, bounds)) || clipping.some(c => textRects.some(r => outside(r, c.bounds, c.x, c.y))),
    horizontalOverflow: chain.some(layer => layer.scrollWidth > layer.clientWidth + 1),
    occluded: textRects.some(r => !el.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2))),
  };
}

function fixtureSources(root) {
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  const index = read('index.html'), main = read('js/main.js'), boot = read('js/boot.js');
  const warning = main.match(/if \(gpuEl && SOFTWARE_GL\) \{[\s\S]*?\n  \}/)?.[0];
  const strings = read('js/brand.js').match(/export const strings\s*=\s*(\{[\s\S]*?\n\});/)?.[1];
  const readyClip = boot.match(/Object\.assign\(txt\.style, (\{position:'absolute'[^\n]+\})\);/)?.[1];
  const readyLabel = boot.match(/btn\.textContent = (PUBLIC_SOLO \? tx\([^\n]+);/)?.[1];
  if (!warning || !strings || !readyClip || !readyLabel) throw new Error('Title fixture source contract changed; update the probe');
  // Preserve the entire document/ancestor markup, import map, theme/art scripts,
  // and original stylesheet order. Only world/landing entry modules are omitted.
  const html = index.replace(/<script\b[^>]*type="module"[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(/ data-game-css disabled/g, ' data-game-css').replace('id="welcome"', 'id="welcome" hidden')
    .replace('class="u3-out" inert', 'class="u3-out"').replace('</body>', '<script type="module" src="/_qaf1_boot.mjs"></script></body>');
  const script = `
import * as device from '/js/device.js';
import * as i18n from '/js/i18n.js';
import * as ui from '/js/ui.js';
import { initAppearance } from '/js/ui/appearance.js';
import { releaseKeys, showTouchUI } from '/js/input.js';
import { applyHUDLayout } from '/js/ui/hud-layout.js';
import { PUBLIC_SOLO } from '/js/solo.js';
const strings = ${strings};
const { t, tx } = i18n;
document.body.classList.add('brand-loading');
applyHUDLayout(); if (device.HAS_TOUCH) showTouchUI();
initAppearance({ ui, releaseKeys });
const insert = new Function('gpuEl', 'SOFTWARE_GL', 't', ${JSON.stringify(warning)});
insert(document.getElementById('gpuName'), false, t);
const absentWithoutSoftware = !document.querySelector('.gpu-warn');
insert(null, true, t);
const absentWithoutGpuNode = !document.querySelector('.gpu-warn');
insert(document.getElementById('gpuName'), device.SOFTWARE_GL, t);
// Ready geometry only; the full world is deliberately not booted by this fixture.
document.querySelector('[data-out-copy="loadingTitle"]').dataset.outCopy = 'readyTitle';
document.querySelector('[data-out-copy="loadingHello"]').dataset.outCopy = 'readyHello';
document.getElementById('bootPercent').textContent = '100%';
document.getElementById('bootBar').classList.add('ready');
document.getElementById('bootFill').style.width = '100%';
Object.assign(document.getElementById('bootTxt').style, ${readyClip});
const btn = document.getElementById('startBtn'); btn.classList.remove('loading'); btn.removeAttribute('aria-disabled'); btn.removeAttribute('data-out-copy');
window.qaf1 = { device: { tier: device.TIER, gpu: device.GPU_NAME, software: device.SOFTWARE_GL, touch: device.HAS_TOUCH }, absentWithoutSoftware, absentWithoutGpuNode,
  setLanguage(lang) {
    i18n.setLang(lang);
    for (const el of document.querySelectorAll('[data-out-copy]')) if (strings[lang][el.dataset.outCopy]) el.textContent = strings[lang][el.dataset.outCopy];
    btn.textContent = ${readyLabel};
    return document.querySelector('.gpu-warn').innerHTML === t('gpuSoftWarn');
  }
};
window.qaf1.setLanguage('vi');
`;
  const stylesheets = [...index.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)].map(m => m[1]);
  const sources = [...new Set(['index.html', 'js/main.js', 'js/boot.js', 'js/brand.js', 'js/i18n.js', 'js/device.js', 'js/ui/appearance.js', 'js/ui3/theme.js', ...stylesheets])];
  return { html, script, stylesheets, hashes: Object.fromEntries(sources.map(name => [name, createHash('sha256').update(fs.readFileSync(path.join(root, name))).digest('hex')])) };
}

export async function runProbe({ root, out }) {
  root = path.resolve(root); out = path.resolve(out); fs.mkdirSync(out, { recursive: true });
  const fixture = fixtureSources(root);
  fs.writeFileSync(path.join(out, 'fixture.html'), fixture.html);
  fs.writeFileSync(path.join(out, 'fixture-boot.mjs'), fixture.script);
  const summary = { mode: 'real title DOM/CSS fixture with production warning insertion, translations and appearance UI; ready geometry, no world boot', seed: 314159, sources: fixture.hashes, cases: [], quality: [], pass: false, note: 'SwiftShader functional evidence only; no performance claim.' };
  const save = () => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon' };
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    res.setHeader('Cache-Control', 'no-store');
    if (pathname === '/_qaf1_title.html') { res.setHeader('Content-Type', mime['.html']); res.end(fixture.html); return; }
    if (pathname === '/_qaf1_boot.mjs') { res.setHeader('Content-Type', mime['.mjs']); res.end(fixture.script); return; }
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    try { res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); res.end(fs.readFileSync(file)); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  let browser;
  save();
  try {
    const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', timeout: 30000,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking'] });
    summary.chromium = browser.version();
    for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) for (const lang of ['vi', 'en']) for (const theme of ['day', 'night']) {
      const name = `${viewport.width}-${lang}-${theme}`;
      const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: viewport.width === 390, isMobile: viewport.width === 390, serviceWorkers: 'block' });
      try {
        await context.addInitScript(theme => {
          localStorage.setItem('hp3d.ui3.theme', theme);
          let seed = 314159;
          Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
        }, theme);
        const page = await context.newPage(), errors = [];
        page.setDefaultTimeout(20000);
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('requestfailed', r => errors.push(`${r.url()} ${r.failure()?.errorText}`));
        page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
        const url = `http://127.0.0.1:${server.address().port}/_qaf1_title.html?quality=lite&qa=1&aq=0&timefreeze=1&time=${theme === 'day' ? 10 : 21}&weather=clear`;
        await page.goto(url, { waitUntil: 'load', timeout: 30000 });
        await page.waitForFunction(() => !!window.qaf1);
        const behavior = await page.evaluate(async ({ lang, theme }) => {
          const q = window.qaf1, copyUnchanged = q.setLanguage(lang);
          window.hp3dTheme.setGameClock(theme === 'day' ? 10 : 21, q.device.tier);
          await document.fonts.ready;
          await Promise.all([...document.querySelectorAll('#titleScreen img')].map(img => img.decode()));
          return { ...q.device, copyUnchanged, absentWithoutSoftware: q.absentWithoutSoftware, absentWithoutGpuNode: q.absentWithoutGpuNode,
            warningCount: document.querySelectorAll('.gpu-warn').length, beforeStart: document.querySelector('.gpu-warn').nextElementSibling.id === 'startBtn',
            dismissButtons: document.querySelectorAll('.gpu-warn button').length, role: document.querySelector('.gpu-warn').getAttribute('role'), theme: document.documentElement.dataset.theme,
            stylesheets: [...document.querySelectorAll('link[rel="stylesheet"]')].map(el => ({ href: el.getAttribute('href'), loaded: !el.disabled && !!el.sheet })) };
        }, { lang, theme });
        const measurement = await page.evaluate(measureWarning), assessment = assessWarning(measurement);
        await page.keyboard.press('Escape');
        behavior.persistsAfterEscape = await page.locator('.gpu-warn').isVisible();
        behavior.hiddenWithTitle = await page.evaluate(() => { const title = document.getElementById('titleScreen'); title.classList.add('hidden'); const hidden = document.querySelector('.gpu-warn').getBoundingClientRect().width === 0; title.classList.remove('hidden'); return hidden; });
        // Auto, including dusk, has only two effective palettes. Measure the same
        // DOM again so data-theme-phase or mode overrides cannot evade coverage.
        const automatic = [];
        for (const hour of [10, 18.25, 21]) {
          await page.evaluate(hour => { window.hp3dTheme.setMode('auto'); window.hp3dTheme.setGameClock(hour, window.qaf1.device.tier); }, hour);
          const measured = await page.evaluate(measureWarning);
          automatic.push({ hour, theme: await page.evaluate(() => document.documentElement.dataset.theme), measurement: measured, assessment: assessWarning(measured) });
        }
        await page.evaluate(theme => window.hp3dTheme.setMode(theme), theme);
        await page.screenshot({ path: path.join(out, `${name}.png`), animations: 'disabled', timeout: 20000 });
        const stylesOK = behavior.stylesheets.length === fixture.stylesheets.length && behavior.stylesheets.every((s, i) => s.loaded && s.href === fixture.stylesheets[i]);
        const behaviorOK = behavior.software && behavior.tier === 1 && behavior.touch === (viewport.width === 390) && behavior.copyUnchanged && behavior.absentWithoutSoftware && behavior.absentWithoutGpuNode && behavior.warningCount === 1 && behavior.beforeStart && behavior.dismissButtons === 0 && behavior.role === 'alert' && behavior.theme === theme && behavior.persistsAfterEscape && behavior.hiddenWithTitle && stylesOK;
        if (!behaviorOK) assessment.failures.push('warning behavior or stylesheet contract failed');
        const row = { name, url, screenshot: `${name}.png`, behavior, errors, measurement, assessment, automatic,
          pass: assessment.pass && automatic.every(a => a.assessment.pass && a.theme === (a.hour === 10 ? 'day' : 'night')) && behaviorOK && errors.length === 0 };
        summary.cases.push(row); save();
        console.log(`${row.pass ? 'PASS' : 'FAIL'} ${name} ${assessment.minContrast}:1 ${assessment.failures.join('; ')}${behaviorOK ? '' : ' behavior/style failure'}${errors.length ? ' browser errors' : ''}`);
        if (lang === 'vi' && theme === 'day') {
          await page.goto(url.replace('quality=lite', 'quality=auto'), { waitUntil: 'load', timeout: 30000 });
          await page.waitForFunction(() => !!window.qaf1);
          summary.quality.push({ width: viewport.width, ...await page.evaluate(() => window.qaf1.device) }); save();
        }
      } finally { await context.close(); }
    }
    summary.wrapping = summary.cases.filter(c => c.measurement.viewport.width === 390).map(phone => ({ name: phone.name,
      phoneLines: phone.measurement.lineCount, desktopLines: summary.cases.find(c => c.name === phone.name.replace('390-', '1280-')).measurement.lineCount }));
    summary.pass = summary.cases.length === 8 && summary.cases.every(c => c.pass) && summary.quality.length === 2 && summary.quality.every(q => q.software && q.tier === 0) && summary.wrapping.every(w => w.phoneLines > w.desktopLines);
  } catch (error) { summary.fatal = error.stack; }
  finally { save(); await browser?.close(); await new Promise(resolve => server.close(resolve)); }
  return summary;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), value = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
  try {
    const result = await runProbe({ root: value('--root', '.'), out: value('--out', '/work/evidence/qaf1/browser') });
    console.log(JSON.stringify({ pass: result.pass, cases: result.cases.length, fatal: result.fatal || null }));
    process.exitCode = result.pass ? 0 : 1;
  } catch (error) { console.error(error); process.exitCode = 1; }
}

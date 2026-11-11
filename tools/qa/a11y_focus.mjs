// NX134: read-only keyboard/name audit. Importing this module starts no work.
import http from 'node:http';
import fs from 'node:fs';
import { mkdir, writeFile, stat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const MAX_RUN_MS = 29 * 60 * 1000;
const PHOTO_ROOT = '.u3-photo4:not([hidden])';
const PHOTO_CLOSE = '.u3-photo4:not([hidden]) [data-coach="photo.back"]';
const widgetRoles = ['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'textbox', 'searchbox',
  'combobox', 'listbox', 'option', 'slider', 'spinbutton', 'menuitem', 'menuitemcheckbox',
  'menuitemradio', 'treeitem', 'gridcell', 'scrollbar'];
const candidateSelector = 'button,input:not([type=hidden]),select,textarea,a[href],area[href],summary,[contenteditable=true],[tabindex],' +
  widgetRoles.map(r => `[role="${r}"]`).join(',');
const focusProperties = ['outlineStyle', 'outlineWidth', 'outlineColor', 'outlineOffset', 'boxShadow',
  'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'borderTopWidth',
  'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'backgroundColor', 'backgroundImage', 'color'];
const shortError = e => String(e?.message || e).replace(/https?:\/\/[^\s)]+/g, value => {
  try { const u = new URL(value); return u.origin + u.pathname; } catch { return '[url]'; }
}).slice(0, 1200);
const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 16);
const quoteArg = value => "'" + String(value).replaceAll("'", "'\\''") + "'";

function bounded(promise, ms, label) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error(`${label} exceeded ${ms}ms`)), ms);
  })]).finally(() => clearTimeout(timer));
}

function loopbackURL(value) {
  const url = new URL(value);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password || url.hash)
    throw Error('Expected an http://127.0.0.1 loopback URL without credentials or fragment');
  return url;
}

/** Resolve installed modules before importing launch.mjs, whose defaults bind at import. */
export async function resolveBrowserEnvironment() {
  let pwPath, source;
  if (process.env.PW_PATH) { pwPath = process.env.PW_PATH; source = 'PW_PATH'; }
  else {
    try { pwPath = require.resolve('playwright-core'); source = 'require.resolve(playwright-core)'; }
    catch { throw Error('missing playwright-core (set PW_PATH to an installed module)'); }
  }
  let pwFile;
  try {
    pwFile = pwPath.startsWith('file:') ? fileURLToPath(pwPath) : path.resolve(pwPath);
    if (!(await stat(pwFile)).isFile()) throw Error('not a module file');
  } catch { throw Error('missing playwright-core module at PW_PATH'); }
  process.env.PW_PATH = pathToFileURL(pwFile).href;
  let chromium;
  try { ({ chromium } = await bounded(import(process.env.PW_PATH), 15000, 'playwright-core import')); }
  catch (e) { throw Error(`missing/unloadable playwright-core: ${shortError(e)}`); }
  if (!chromium?.launch) throw Error('playwright-core does not export chromium');
  const candidates = [
    ['CHROME_PATH', process.env.CHROME_PATH], ['chromium.executablePath()', chromium.executablePath()],
    ['system Chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
  ];
  let chromePath, chromeSource;
  const resolution = [];
  for (const [kind, file] of candidates) {
    const exists = Boolean(file) && fs.existsSync(file) && fs.statSync(file).isFile();
    resolution.push({ source: kind, path: file || null, exists });
    if (!chromePath && exists) { chromePath = file; chromeSource = kind; }
  }
  if (!chromePath) throw Error('missing Chromium/Chrome binary (CHROME_PATH, chromium.executablePath(), system Chrome)');
  process.env.CHROME_PATH = chromePath;
  // This import is safe only after PW_PATH has been resolved and set above.
  const { PW_URL } = await import('./pw.mjs');
  let exported;
  try { exported = PW_URL.startsWith('file:') ? fileURLToPath(PW_URL) : path.resolve(PW_URL); }
  catch { throw Error('PW_URL is not a local module'); }
  if (!fs.existsSync(exported) || !fs.statSync(exported).isFile() || path.resolve(exported) !== path.resolve(pwFile))
    throw Error('PW_URL does not point to the resolved installed playwright-core module');
  return { chromium, chromePath, evidence: { platform: process.platform, arch: process.arch,
    playwright: { source, module: pwFile, PW_URL }, chromePath, chromeSource, resolution, software: true,
    claim: 'CPU functional accessibility evidence; no GPU or performance claim' } };
}

/** Own an exclusive listener; never probe/reuse a pre-existing server. */
export async function startOwnedServer({ port = 0, host = '127.0.0.1', lifetimeMs = MAX_RUN_MS } = {}) {
  if (host !== '127.0.0.1') throw Error('Server must bind exclusively to 127.0.0.1 loopback');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Invalid loopback port');
  const root = await realpath(REPO);
  const sockets = new Set(), requests = [];
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon',
    '.avif': 'image/avif', '.jpeg': 'image/jpeg', '.webmanifest': 'application/manifest+json',
    '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream',
    '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
  const server = http.createServer(async (req, res) => {
    let name;
    const send = (code, text) => {
      if (code >= 400) requests.push({ path: name || '[invalid]', status: code });
      res.writeHead(code, { 'content-type': 'text/plain', 'cache-control': 'no-store' }); res.end(text);
    };
    try {
      if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'Read-only server');
      if (!req.url.startsWith('/') || req.url.startsWith('//') || !/^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host || ''))
        return send(403, 'Loopback only');
      name = decodeURIComponent(req.url.split('?')[0]);
      const parts = name.split('/');
      if (/[\\\0]/.test(name) || parts.some(p => p === '..' || p.startsWith('.')) ||
          parts.some(p => /^(?:credentials?|secrets?)(?:\.[\w-]+)?$|^(?:tokens?(?:\.(?:json|txt|env|pem))?|session\.env|id_rsa|id_ed25519)$/i.test(p)))
        return send(403, 'Forbidden path');
      const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
      if (!file.startsWith(root + path.sep)) return send(403, 'Forbidden path');
      const resolved = await realpath(file);
      if (!resolved.startsWith(root + path.sep)) return send(403, 'Forbidden symlink');
      if (!(await stat(resolved)).isFile()) return send(404, 'Not a file');
      const ext = path.extname(resolved).toLowerCase();
      if (!mime[ext]) return send(403, 'File type is not served');
      res.writeHead(200, { 'content-type': mime[ext], 'cache-control': 'no-store',
        'cross-origin-resource-policy': 'same-origin', 'x-content-type-options': 'nosniff' });
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(resolved);
      stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy()); stream.pipe(res);
    } catch (e) {
      const code = e.code === 'ENOENT' ? 404 : 500;
      if (!res.headersSent) send(code, code === 404 ? 'Missing local file' : 'Static server failure');
      else res.destroy();
    }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000; server.timeout = 15000; server.keepAliveTimeout = 1000;
  server.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
  await bounded(new Promise((resolve, reject) => {
    server.once('error', reject); server.listen({ host, port, exclusive: true }, resolve);
  }), 5000, 'server listen');
  let closed = false;
  const close = async () => {
    if (closed) return; closed = true; clearTimeout(expiry);
    for (const socket of sockets) socket.destroy();
    await bounded(new Promise(resolve => server.close(resolve)), 5000, 'server close');
  };
  const expiry = setTimeout(() => { close().catch(() => {}); }, Math.min(lifetimeMs, MAX_RUN_MS));
  expiry.unref();
  const actualPort = server.address().port;
  return { port: actualPort, origin: `http://127.0.0.1:${actualPort}`, close, requests };
}

// Runs in the supplied page. Selectors are stable DOM paths, never generated attributes.
function domInventory({ root, candidateSelector }) {
  const nativeModal = [...document.querySelectorAll('dialog:modal')].at(-1);
  const selector = el => {
    if (!el || el.nodeType !== 1) return '[none]';
    if (el.id && document.querySelectorAll('#' + CSS.escape(el.id)).length === 1) return '#' + CSS.escape(el.id);
    const parts = [];
    while (el && el !== document.documentElement) {
      if (el.id) { parts.unshift('#' + CSS.escape(el.id)); break; }
      const siblings = [...(el.parentElement?.children || [])].filter(n => n.tagName === el.tagName);
      parts.unshift(el.tagName.toLowerCase() + (siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(el) + 1})` : ''));
      el = el.parentElement;
    }
    return parts.join(' > ') || 'html';
  };
  const visible = el => {
    if (!el?.isConnected || !el.getClientRects().length || el.matches(':disabled') ||
        el.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"]')) return false;
    if (nativeModal && !nativeModal.contains(el)) return false; // implicit native modal inertness
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || s.contentVisibility === 'hidden') return false;
      // Custom native checks/radios can be transparent while their label is
      // painted and keyboard-operable. Keep their real AX names and proxy.
      if (Number(s.opacity) === 0 && (n !== el || !el.matches('input[type=checkbox],input[type=radio]'))) return false;
      if (n.tagName === 'DETAILS' && !n.open && n !== el && !n.querySelector(':scope > summary')?.contains(el)) return false;
    }
    return true;
  };
  const container = document.querySelector(root);
  if (!container) throw Error('Audit root missing: ' + root);
  const elements = [...container.querySelectorAll(candidateSelector)].filter(visible);
  const tabStop = el => {
    if (el.tabIndex < 0) return false;
    if (el.matches('input[type=radio]') && el.name) {
      const group = elements.filter(n => n.matches('input[type=radio]') && n.name === el.name && n.form === el.form);
      return el === (group.find(n => n.checked) || group[0]);
    }
    return true;
  };
  return { active: selector(document.activeElement), controls: elements.map(el => ({ selector: selector(el), tag: el.tagName.toLowerCase(),
      domRole: el.getAttribute('role'), tabIndex: el.tabIndex, type: el.getAttribute('type'),
      tabStop: tabStop(el), nativeRadioGroup: el.matches('input[type=radio]') ? el.name || null : null,
      nameAttributes: { labelledby: el.getAttribute('aria-labelledby'), label: el.getAttribute('aria-label'),
        alt: el.getAttribute('alt'), labels: [...(el.labels || [])].map(n => n.textContent.trim()) } })) };
}

function activeSelector() {
  let el = document.activeElement;
  if (!el) return '[none]';
  if (el.id && document.querySelectorAll('#' + CSS.escape(el.id)).length === 1) return '#' + CSS.escape(el.id);
  const parts = [];
  while (el && el !== document.documentElement) {
    if (el.id) { parts.unshift('#' + CSS.escape(el.id)); break; }
    const siblings = [...(el.parentElement?.children || [])].filter(n => n.tagName === el.tagName);
    parts.unshift(el.tagName.toLowerCase() + (siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(el) + 1})` : ''));
    el = el.parentElement;
  }
  return parts.join(' > ') || 'html';
}

function focusGeometry({ selector, properties, proxySelectors = [] }) {
  const el = document.querySelector(selector);
  if (!el?.isConnected || !el.getClientRects().length) return { measurable: false, reason: 'detached or hidden' };
  const rect = el.getBoundingClientRect();
  const painted = Number(getComputedStyle(el).opacity) > 0;
  let proxy = null, ancestor = el.parentElement;
  for (let depth = 0; ancestor && depth < 3; depth++, ancestor = ancestor.parentElement) {
    const r = ancestor.getBoundingClientRect();
    if (r.width > Math.max(rect.width * 4, 500) || r.height > Math.max(rect.height * 4, 180) || ancestor.matches('main,body,html,nav')) break;
    if (proxySelectors.some(rule => { try {
      if (rule.control && !el.matches(rule.control)) return false;
      return ancestor.matches(rule.selector) || Boolean(ancestor.querySelector(rule.selector));
    } catch { return false; } })) { proxy = ancestor; break; }
  }
  const visual = !painted && proxy ? proxy : el;
  const visualRect = visual.getBoundingClientRect();
  const points = [[.5,.5], [.2,.2], [.8,.2], [.2,.8], [.8,.8]];
  const visible = points.some(([x,y]) => {
    const px = visualRect.left + visualRect.width * x, py = visualRect.top + visualRect.height * y;
    if (px < 0 || py < 0 || px >= innerWidth || py >= innerHeight) return false;
    return visual.contains(document.elementFromPoint(px, py));
  });
  if (!visible || rect.width < 1 || rect.height < 1) {
    const hit = document.elementFromPoint(Math.max(0, Math.min(innerWidth-1, rect.left+rect.width/2)),
      Math.max(0, Math.min(innerHeight-1, rect.top+rect.height/2)));
    return { measurable: false, reason: 'offscreen, clipped or blocked',
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      blocker: hit ? { tag: hit.tagName, id: hit.id, class: typeof hit.className === 'string' ? hit.className : '' } : null };
  }
  const style = node => Object.fromEntries(properties.map(p => [p, getComputedStyle(node)[p]]));
  const r = proxy?.getBoundingClientRect() || rect;
  const x = Math.max(0, Math.min(r.left, rect.left) - 6), y = Math.max(0, Math.min(r.top, rect.top) - 6);
  const right = Math.min(innerWidth, Math.max(r.right, rect.right) + 6), bottom = Math.min(innerHeight, Math.max(r.bottom, rect.bottom) + 6);
  return { measurable: true, focused: document.activeElement === el, painted, style: style(el),
    proxyStyle: proxy ? style(proxy) : null, proxy: Boolean(proxy),
    clip: { x, y, width: right - x, height: bottom - y } };
}

// Decode Chromium's non-interlaced RGB/RGBA PNGs without optional native dependencies.
function pngPixels(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47) throw Error('Not a PNG');
  let width, height, channels, depth, interlace;
  const chunks = [];
  for (let at = 8; at < buffer.length;) {
    const length = buffer.readUInt32BE(at), type = buffer.toString('ascii', at + 4, at + 8);
    const data = buffer.subarray(at + 8, at + 8 + length); at += length + 12;
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8];
      channels = data[9] === 6 ? 4 : data[9] === 2 ? 3 : 0; interlace = data[12];
    }
    if (type === 'IDAT') chunks.push(data);
    if (type === 'IEND') break;
  }
  if (depth !== 8 || !channels || interlace !== 0 || width * height > 4000000) throw Error('Unsupported screenshot PNG');
  const raw = inflateSync(Buffer.concat(chunks), { maxOutputLength: 20000000 });
  const stride = width * channels, pixels = Buffer.alloc(height * stride);
  const paeth = (a,b,c) => { const p = a+b-c, x = Math.abs(p-a), y = Math.abs(p-b), z = Math.abs(p-c); return x <= y && x <= z ? a : y <= z ? b : c; };
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    if (filter > 4) throw Error('Unsupported PNG filter');
    for (let x = 0; x < stride; x++) {
      const at = y * stride + x, left = x >= channels ? pixels[at-channels] : 0;
      const up = y ? pixels[at-stride] : 0, corner = y && x >= channels ? pixels[at-stride-channels] : 0;
      const predict = [0, left, up, Math.floor((left+up)/2), paeth(left,up,corner)][filter];
      pixels[at] = (raw[y * (stride+1) + x + 1] + predict) & 255;
    }
  }
  return { width, height, channels, pixels };
}

function pixelDifference(a, b) {
  const x = pngPixels(a), y = pngPixels(b);
  if (x.width !== y.width || x.height !== y.height || x.channels !== y.channels) throw Error('Focus clip dimensions changed');
  let changedPixels = 0;
  for (let i = 0; i < x.pixels.length; i += x.channels) {
    if (x.pixels.subarray(i, i+x.channels).some((v,c) => v !== y.pixels[i+c])) changedPixels++;
  }
  return { changedPixels, totalPixels: x.width * x.height, width: x.width, height: x.height };
}

/** Scan the supplied live page, using CDP names and real keyboard events. */
export async function auditPhoneFocus(page, options = {}) {
  const context = { app: options.app || 'fixture', route: options.route || options.app || 'fixture',
    tab: options.tab ?? null, state: options.state || 'initial', lang: options.lang || 'en' };
  const result = { version: 1, ...context, status: 'COMPLETE', findings: [], coverage: [], controls: [], focus: [], traces: [], counts: {} };
  const focusSelection = options.focusSelectors ? new Set(options.focusSelectors) : null;
  result.focusScope = focusSelection ? { mode: 'targeted-replay', selectors: [...focusSelection] } : { mode: 'all-controls' };
  const root = options.root || '#phone', maxSteps = Math.min(options.maxSteps || 800, 2000);
  const deadline = Date.now() + Math.min(options.timeoutMs || 120000, 180000);
  let cdp, proxySelectors = [];
  const remaining = () => { const n = deadline - Date.now(); if (n <= 0) throw Error('State audit deadline exceeded'); return Math.min(n, 8000); };
  const call = (p, label) => bounded(p, remaining(), label);
  const evaluate = (fn, arg) => call(page.evaluate(fn, arg), 'page evaluation');
  const send = (method, args) => call(cdp.send(method, args), method);
  const unresolved = (code, message, selector = null) => {
    result.coverage.push({ ...context, status: 'unresolved', code, selector, message }); result.status = 'PARTIAL';
  };
  const addFinding = (type, control, evidence) => {
    const key = JSON.stringify([context.app, context.route, context.tab, context.state, context.lang, control.selector, type]);
    const id = `${type}-${hash(key)}`;
    if (result.findings.some(f => f.id === id)) return;
    result.findings.push({ id, ...context, type, selector: control.selector, role: control.role || control.domRole || control.tag,
      axName: control.axName ?? '', backendDOMNodeId: control.backendDOMNodeId || null,
      keys: result.traces.map(t => t.key), evidence });
  };
  const press = async (key, phase) => {
    const before = await evaluate(activeSelector);
    await call(page.keyboard.press(key), `key ${key}`);
    const after = await evaluate(activeSelector);
    result.traces.push({ index: result.traces.length, phase, key, before, after }); return after;
  };
  const measured = new Set();
  const measure = async control => {
    if (focusSelection && !focusSelection.has(control.selector)) return;
    if (measured.has(control.selector)) return; measured.add(control.selector);
    try {
      await call(page.locator(control.selector).scrollIntoViewIfNeeded({ timeout: 4000 }), 'focus scroll');
      let focused = await evaluate(focusGeometry, { selector: control.selector, properties: focusProperties, proxySelectors });
      if (!focused.measurable || !focused.focused) throw Error(focused.reason ? JSON.stringify(focused) : 'keyboard focus changed before measurement');
      await evaluate(selector => document.querySelector(selector)?.blur(), control.selector);
      const blurred = await evaluate(focusGeometry, { selector: control.selector, properties: focusProperties, proxySelectors });
      if (!blurred.measurable) throw Error(blurred.reason);
      const styleChanges = (a,b) => Object.keys(a || {}).filter(k => {
        if (a[k] === b?.[k]) return false;
        // An offset/color change on a non-painted outline is not visible focus.
        if (k.startsWith('outline') && ['none','hidden'].includes(a.outlineStyle) && ['none','hidden'].includes(b?.outlineStyle)) return false;
        if (k.startsWith('border') && k.endsWith('Color')) {
          const width = k.replace('Color','Width');
          if (parseFloat(a[width]) === 0 && parseFloat(b?.[width]) === 0) return false;
        }
        return true;
      }).map(property => ({ property, blurred: a[property], focused: b?.[property] }));
      // Determine whether pixels will be necessary before returning by keyboard.
      const changes = [...(blurred.painted || focused.painted ? styleChanges(blurred.style, focused.style) : []),
        ...styleChanges(blurred.proxyStyle, focused.proxyStyle).map(c => ({ ...c, proxy: true }))];
      let before, noise;
      const screenshot = async () => {
        const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true,
          captureBeyondViewport: false, clip: { ...blurred.clip, scale: 1 } });
        return Buffer.from(data, 'base64');
      };
      if (!changes.length) {
        before = await screenshot();
        // Adjacent-frame baselines distinguish an indicator from a moving
        // canvas/background. CDP captures only this measured clip.
        await call(page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve()))), 'baseline frame');
        noise = await screenshot();
      }
      let at = await press('Shift+Tab', 'focus-check');
      if (at !== control.selector) at = await press('Tab', 'focus-check');
      if (at !== control.selector) {
        // Roving tabs and modal boundary handlers can choose a different next
        // control after blur. Try both real keyboard directions before calling
        // the focused screenshot unmeasurable; never seed it with .focus().
        for (const key of ['Shift+Tab','Tab']) {
          const seen = new Set();
          for (let i = 0; i < Math.min(80, result.controls.length + 4); i++) {
            at = await press(key, 'focus-check');
            if (at === control.selector || seen.has(at)) break;
            seen.add(at);
          }
          if (at === control.selector) break;
        }
      }
      if (at !== control.selector) throw Error('Could not return to control using keyboard');
      focused = await evaluate(focusGeometry, { selector: control.selector, properties: focusProperties, proxySelectors });
      if (!focused.measurable || !focused.focused) throw Error(focused.reason || 'keyboard focus lost');
      const delta = [...(blurred.painted || focused.painted ? styleChanges(blurred.style, focused.style) : []),
        ...styleChanges(blurred.proxyStyle, focused.proxyStyle).map(c => ({ ...c, proxy: true }))];
      if (delta.length) {
        result.focus.push({ selector: control.selector, method: 'style', visible: true, changes: delta, proxy: focused.proxy }); return;
      }
      if (!before) throw Error('Style changed during keyboard measurement; no stable pixel baseline');
      const after = await screenshot();
      const baseline = pixelDifference(before, noise), difference = pixelDifference(before, after);
      const evidence = { selector: control.selector, method: 'pixels', visible: difference.changedPixels > 0,
        proxy: focused.proxy, ...difference, baselineChangedPixels: baseline.changedPixels, clip: blurred.clip,
        capture: 'CDP Page.captureScreenshot; adjacent-frame blurred baseline' };
      if (baseline.changedPixels) { evidence.visible = null; evidence.status = 'unresolved'; }
      if (options.screenshotsDir) {
        await mkdir(options.screenshotsDir, { recursive: true });
        const stem = hash(JSON.stringify([context, control.selector]));
        evidence.screenshots = { blurred: `${stem}-blurred.png`, focused: `${stem}-focused.png` };
        await writeFile(path.join(options.screenshotsDir, evidence.screenshots.blurred), before);
        await writeFile(path.join(options.screenshotsDir, evidence.screenshots.focused), after);
      }
      result.focus.push(evidence);
      if (baseline.changedPixels) { unresolved('focus-unmeasurable', 'Pixel baseline was moving', control.selector); return; }
      if (!evidence.visible) addFinding('invisible-focus', control, evidence);
    } catch (error) { unresolved('focus-unmeasurable', shortError(error), control.selector); }
  };
  try {
    loopbackURL(page.url());
    page.setDefaultTimeout(5000); page.setDefaultNavigationTimeout(15000);
    proxySelectors = await evaluate(() => {
      const selectors = new Map(), seen = new Set(); let count = 0;
      const rules = source => {
        if (!source || seen.has(source)) return; seen.add(source);
        for (const rule of source) {
          if (++count > 20000) throw Error('Focus proxy CSS rule bound exceeded');
          const selectorText = rule.selectorText;
          for (const selector of selectorText?.split(',') || []) if (selector.includes(':focus-within') ||
              /:has\([^)]*:focus/.test(selector) || /:focus(?:-visible)?[^,{]*[+~]/.test(selector)) {
            // Strip focus state and pseudo-elements so the same real ancestor
            // supplies the clip in both the blurred and focused snapshots.
            const normal = selector.replace(/:focus(?:-visible|-within)?/g, '')
              .replace(/::[\w-]+(?:\([^)]*\))?/g, '').replace(/:has\(\s*\)/g, ':has(*)');
            const control = /:focus(?:-visible)?[^,{]*[+~]/.test(selector) ? selector.slice(0,selector.indexOf(':focus')).trim() : null;
            selectors.set(normal+'|'+control, { selector: normal, control });
          }
          if (rule.cssRules) rules(rule.cssRules);
          if (rule.styleSheet) { try { rules(rule.styleSheet.cssRules); } catch { /* unavailable imported CSS */ } }
        }
      };
      for (const sheet of document.styleSheets) { try { rules(sheet.cssRules); } catch (error) {
        if (error.name !== 'SecurityError') throw error;
      } }
      return [...selectors.values()];
    });
    cdp = await call(page.context().newCDPSession(page), 'CDP session');
    await send('Accessibility.enable');
    const [{ nodes }, documentNode, dom] = await Promise.all([
      send('Accessibility.getFullAXTree'), send('DOM.getDocument', { depth: 0 }),
      evaluate(domInventory, { root, candidateSelector }),
    ]);
    const ax = new Map(nodes.filter(n => !n.ignored && n.backendDOMNodeId).map(n => [n.backendDOMNodeId, n]));
    for (let offset = 0; offset < dom.controls.length; offset += 24) {
      const matches = await Promise.all(dom.controls.slice(offset, offset+24).map(async control => {
        const { nodeId } = await send('DOM.querySelector', { nodeId: documentNode.root.nodeId, selector: control.selector });
        if (!nodeId) return { control, missing: 'control-detached' };
        const { node } = await send('DOM.describeNode', { nodeId });
        return { control, backend: node.backendNodeId, accessible: ax.get(node.backendNodeId) };
      }));
      for (const { control, backend, accessible, missing } of matches) {
        if (missing) { unresolved(missing, 'Control disappeared before AX matching', control.selector); continue; }
        if (!accessible) { unresolved('ax-node-missing', 'Enabled visible control has no unignored AX node', control.selector); continue; }
        control.backendDOMNodeId = backend; control.axName = accessible.name?.value || '';
        control.role = accessible.role?.value || control.domRole || control.tag;
        result.controls.push(control);
        if (!control.axName.trim()) addFinding('unnamed-control', control, { source: 'Accessibility.getFullAXTree',
          backendDOMNodeId: backend, nameAttributes: control.nameAttributes });
      }
    }
    const bySelector = new Map(result.controls.map(c => [c.selector, c]));
    const visited = new Set();
    const walk = async key => {
      const sequence = [], first = new Map();
      for (let i = 0; i < maxSteps; i++) {
        const current = await evaluate(activeSelector);
        if (bySelector.has(current)) { visited.add(current); await measure(bySelector.get(current)); }
        if (first.has(current)) return { cycle: sequence.slice(first.get(current)), sequence, bounded: false };
        first.set(current, sequence.length); sequence.push(current);
        await press(key, key === 'Tab' ? 'forward' : 'reverse');
      }
      unresolved('tab-limit', `No keyboard cycle within ${maxSteps} ${key} steps`);
      return { cycle: [], sequence, bounded: true };
    };
    const forward = await walk('Tab'), reverse = await walk('Shift+Tab');
    result.keyboard = { forward, reverse };
    const expected = result.controls.filter(c => c.tabStop).map(c => c.selector);
    for (const control of result.controls.filter(c => c.nativeRadioGroup && !c.tabStop))
      result.coverage.push({ ...context, selector: control.selector, status: 'explained', code: 'native-radio-peer',
        message: 'Named enabled native radio peer; Tab enters the checked group member, alternatives use arrow keys' });
    const cycles = [forward.cycle, reverse.cycle].filter(cycle => cycle.length && cycle.some(s => bySelector.has(s)));
    let trapped = false;
    const cycle = cycles.find(c => expected.some(s => !c.includes(s)));
    if (cycle) {
      const excluded = expected.filter(s => !cycle.includes(s));
      const proveRelease = async at => {
        const rootVisible = await evaluate(root => {
          const el = document.querySelector(root); return Boolean(el && !el.hidden && el.getClientRects().length && !el.closest('[hidden],[inert]'));
        }, root);
        if (!rootVisible || excluded.includes(at)) return true;
        // A handler that merely blurs into body has not proved an exit. Check
        // that ordinary Tab/Shift+Tab can actually reach an excluded control.
        for (const key of ['Tab','Shift+Tab']) {
          const seen = new Set();
          for (let i = 0; i < Math.min(maxSteps, expected.length + cycle.length + 6); i++) {
            at = await press(key, 'release-probe');
            if (excluded.includes(at)) return true;
            if (seen.has(at)) break; seen.add(at);
          }
        }
        return false;
      };
      const afterEscape = await press('Escape', 'release');
      const escape = { after: afterEscape, released: !cycle.includes(afterEscape) && await proveRelease(afterEscape) };
      const close = [];
      let released = escape.released;
      if (!released) {
        const closers = cycle.filter(s => {
          const c = bySelector.get(s);
          return c && (/^(?:close(?: (?:panel|dialog|window|modal|board|camera))?|back|cancel|put phone away|lùi|cất điện thoại|thoát máy ảnh|đóng(?: (?:bảng|hộp thoại|bàn cờ))?|quay lại)$/iu.test(c.axName.trim()) ||
            (options.closeSelectors || []).includes(s));
        });
        for (const selector of closers) {
          let at = await evaluate(activeSelector);
          for (let i = 0; at !== selector && i <= cycle.length * 2; i++) at = await press('Tab', 'release');
          if (at !== selector) continue;
          at = await press('Enter', 'release');
          const didRelease = !cycle.includes(at) && await proveRelease(at); close.push({ selector, after: at, released: didRelease });
          if (didRelease) { released = true; break; }
        }
      }
      if (!released) {
        trapped = true;
        const control = bySelector.get(cycle.find(s => bySelector.has(s)));
        addFinding('focus-trap', control, { cycle, excluded, escape, close,
          forward: forward.sequence, reverse: reverse.sequence });
      }
      result.release = { escape, close, released };
    }
    for (const selector of expected.filter(s => !visited.has(s))) {
      if (trapped) result.coverage.push({ ...context, selector, status: 'explained', code: 'blocked-by-trap',
        message: 'Enabled control excluded by the proven keyboard trap' });
      else unresolved('keyboard-unvisited', 'Enabled tab stop was not reached in either direction', selector);
    }
    result.coverage.push({ ...context, status: 'scanned', code: 'state-scanned', selector: root,
      message: `${result.controls.length} controls; ${visited.size} keyboard-reached; ${result.focus.length} focus measurements` });
  } catch (error) { unresolved('scanner-failure', shortError(error)); }
  finally { if (cdp) await bounded(cdp.detach(), 2000, 'CDP detach').catch(() => {}); }
  for (const finding of result.findings) finding.keys = result.traces.map(t => t.key);
  result.findings.sort((a,b) => a.type.localeCompare(b.type) || a.selector.localeCompare(b.selector));
  result.counts = { controls: result.controls.length, findings: result.findings.length,
    unresolved: result.coverage.filter(c => c.status === 'unresolved').length,
    keyEvents: result.traces.length, focusMeasurements: result.focus.length };
  return result;
}

async function denyRemote(page, evidence, origin) {
  await page.context().route('**/*', async route => {
    const raw = route.request().url();
    if (/^(data:|blob:|about:)/.test(raw)) return route.continue();
    let url;
    try { url = new URL(raw); } catch { return route.abort(); }
    if (url.origin === origin) return route.continue();
    const entry = { origin: url.origin, path: url.pathname, reason: 'local solo audit; public services are blocked' };
    if (!evidence.some(e => e.origin === entry.origin && e.path === entry.path)) evidence.push(entry);
    await route.abort();
  });
}

async function keyboardTo(page, selector, traces, { max = 800, key = 'Tab', phase = 'navigation' } = {}) {
  const seen = new Map(), deadline = Date.now() + 30000;
  for (let i = 0; i < max; i++) {
    if (await bounded(page.locator(selector).evaluateAll(els => els.some(el => el === document.activeElement)), 6000, 'keyboard target')) return;
    const before = await bounded(page.evaluate(activeSelector), 6000, 'active control');
    // After a focused startup node is removed, Chromium can visit body once at
    // the old sequential anchor and once at the document boundary. Allow that
    // transition before declaring a repeated Tab cycle.
    if ((seen.get(before) || 0) >= (before === 'body' ? 3 : 2) || Date.now() > deadline) break;
    seen.set(before, (seen.get(before) || 0) + 1);
    await bounded(page.keyboard.press(key), 6000, 'navigation key');
    const after = await bounded(page.evaluate(activeSelector), 6000, 'active control');
    traces.push({ phase, key, before, after });
    if (i > 3 && traces.slice(-3).every(t => t.after === before)) break;
  }
  throw Error(`Keyboard could not reach ${selector} with ${key}`);
}

export async function closeByKeyboard(page, result, context, method = 'Escape', options = {}) {
  const root = options.root || '#phone', closeSelector = options.closeSelector || '#phoneClose';
  const trace = [...(options.priorTrace || [])];
  const isOpen = () => options.presence ? page.locator(root).count().then(n => n > 0) : page.locator(root).isVisible();
  const wasOpen = await isOpen();
  if (!wasOpen && !trace.length) {
    result.restoration.push({ ...context, method, root, executed: false, status: 'not-open', traces: [] }); return;
  }
  for (let i = 0; method === 'Escape' && i < 8 && await isOpen(); i++) {
    const before = await page.evaluate(activeSelector); await page.keyboard.press('Escape');
    trace.push({ key: 'Escape', before, after: await page.evaluate(activeSelector) });
  }
  if (await isOpen() && await page.locator(root).isVisible()) {
    await keyboardTo(page, closeSelector, trace, { max: 800, phase: 'close' });
    await page.keyboard.press('Enter'); trace.push({ key: 'Enter', after: await page.evaluate(activeSelector) });
  }
  const hidden = !await isOpen();
  const focused = await page.evaluate(activeSelector);
  result.restoration.push({ ...context, method, root, executed: true, hidden, expected: '#phoneLauncher', focused, traces: trace });
  if (!hidden) result.coverage.push({ ...context, status: 'unresolved', code: 'phone-close-failed', message: 'Escape/Close did not close the phone' });
  else if (focused !== '#phoneLauncher') {
    const type = 'focus-restore', id = `${type}-${hash(JSON.stringify([context, '#phoneLauncher']))}`;
    let axName = '', backendDOMNodeId = null, cdp;
    try {
      cdp = await bounded(page.context().newCDPSession(page), 5000, 'restoration AX session');
      const { root } = await bounded(cdp.send('DOM.getDocument', { depth: 0 }), 5000, 'restoration DOM');
      const { nodeId } = await bounded(cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#phoneLauncher' }), 5000, 'launcher node');
      const { node } = await bounded(cdp.send('DOM.describeNode', { nodeId }), 5000, 'launcher backend node');
      backendDOMNodeId = node.backendNodeId;
      const { nodes } = await bounded(cdp.send('Accessibility.getFullAXTree'), 5000, 'restoration AX tree');
      axName = nodes.find(n => !n.ignored && n.backendDOMNodeId === backendDOMNodeId)?.name?.value || '';
    } catch (error) { result.coverage.push({ ...context, status: 'unresolved', code: 'restore-ax-failure', message: shortError(error) }); }
    finally { await bounded(cdp?.detach() || Promise.resolve(), 2000, 'restoration AX detach').catch(() => {}); }
    const evidence = { method, expected: '#phoneLauncher', actual: focused, hidden, traces: trace };
    const existing = result.findings.find(f => f.id === id);
    if (existing) { existing.evidence.checks.push(evidence); existing.keys.push(...trace.map(t => t.key)); existing.checker.reproduced = true; }
    else result.findings.push({ id, ...context, type, selector: '#phoneLauncher', role: 'button', axName, backendDOMNodeId,
      keys: trace.map(t => t.key), evidence: { checks: [evidence] },
      checker: { executed: true, exitCode: 1, result: 'FAIL (launcher focus restoration)', evidence } });
  }
}

async function inventory(page) {
  return bounded(page.evaluate(async () => {
    // The bare URL is deliberate: exactly the same module instance used by main.js.
    const registry = await import('/js/phone/registry.js');
    const { PHONE_APPS, PHONE_GROUPS } = await import('/js/phone/routes.js');
    const { V2_APPS } = await import('/js/phone/v2_apps.js');
    const data = apps => apps.map(({ id, title, solo, unified }) => ({ id, title, solo: solo === true, unified: unified === true }));
    return { visible: data(registry.visiblePhoneApps()), online: data(registry.visiblePhoneApps(false)),
      PHONE_APPS, PHONE_GROUPS, V2_APPS,
      solo: document.querySelector('#phoneNetwork')?.textContent, module: '/js/phone/registry.js' };
  }), 15000, 'same-instance phone inventory');
}

function reconcileInventory(inv) {
  const rows = [], visible = new Set(inv.visible.map(a => a.id)), online = new Set(inv.online.map(a => a.id));
  const all = new Map([...inv.PHONE_APPS.map(a => [a.id, { ...a, source: 'PHONE_APPS' }]),
    ...inv.V2_APPS.map(a => [a.id, { ...a, source: 'V2_APPS' }]),
    ...inv.visible.filter(a => !inv.PHONE_APPS.some(b => a.id === b.id) && !inv.V2_APPS.some(b => a.id === b.id)).map(a => [a.id, { ...a, source: 'registry' }])]);
  for (const [id, app] of all) {
    if (visible.has(id)) rows.push({ app: id, source: app.source, status: 'visible', reason: 'same-instance visiblePhoneApps()' });
    else if (online.has(id) || app.soloOk === false) rows.push({ app: id, source: app.source, status: 'hidden-solo',
      reason: 'Production registry/soloOk excludes this entry in local solo', followUp: 'Audit the real online app in a later authorized online lane' });
    else rows.push({ app: id, source: app.source, status: 'unresolved', reason: 'Declaration absent from both solo and online registry' });
  }
  for (const [app, tabs] of Object.entries(inv.PHONE_GROUPS)) for (const [controller, tab,,, soloAllowed] of tabs) {
    rows.push({ app, tab, controller, source: 'PHONE_GROUPS', status: soloAllowed === false ? 'hidden-solo' : 'required-tab',
      reason: soloAllowed === false ? 'PHONE_GROUPS explicitly online-only' : 'Reconcile with actual rendered app-owned or compatibility tabs',
      ...(soloAllowed === false ? { followUp: 'Audit with a real online session in a later package' } : {}) });
  }
  return rows;
}

async function mountSettled(page) {
  await bounded(page.waitForFunction(photoRoot => {
    if (document.querySelector(photoRoot)?.querySelector('button')) return true;
    const host = document.querySelector('#phoneScreen');
    if (!host || host.hidden) return true;
    const text = host.textContent.trim();
    return Boolean(host.querySelector('[data-error]')) || text.length > 0 && !/^(Sắp mở|Coming soon)(?:\s|$)/i.test(text) &&
      !host.querySelector('[aria-busy="true"],.i1-phone-pending,[data-component="SkeletonRows"]');
  }, PHOTO_ROOT, { timeout: 12000 }), 14000, 'app mount settled');
  const errors = await page.locator('#phoneScreen [data-error]').evaluateAll(elements => elements.map(e => e.dataset.error));
  if (errors.length) throw Error('Production app mount error: ' + errors.join(', '));
  const cameraError = await page.locator('#phoneScreen [role=status]').allTextContents();
  if (cameraError.some(text => /Camera unavailable|Chưa mở được máy ảnh/i.test(text))) throw Error('Production camera mount error');
  await stableSurface(page);
}

async function stableSurface(page) {
  await bounded(page.evaluate(() => new Promise(resolve => {
    const surface = document.querySelector('.u3-photo4:not([hidden])') ||
      document.querySelector('#phoneScreen:not([hidden])') || document.querySelector('#phoneHome');
    if (!surface) return resolve();
    let quiet, limit;
    const done = () => { observer.disconnect(); clearTimeout(quiet); clearTimeout(limit); resolve(); };
    const observer = new MutationObserver(() => { clearTimeout(quiet); quiet = setTimeout(done, 300); });
    observer.observe(surface, { childList: true, subtree: true, attributes: true, characterData: true });
    quiet = setTimeout(done, 300); limit = setTimeout(done, 3000);
  })), 5000, 'phone DOM settle');
}

async function prepareLocalSolo(page, result, out) {
  result.setup = { actions: [], traces: [] };
  // A fresh local v2 session presents its real origin picker after world start.
  // Finish local onboarding through its ordinary controls before auditing Phone.
  const picker = page.locator('.v2-origin[data-layout]');
  const appeared = await picker.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false);
  if (appeared) {
    const selected = await picker.locator('[role=radio][aria-checked=true]').getAttribute('data-origin');
    await keyboardTo(page, '.v2-origin [data-origin-focus="start"]', result.setup.traces, { max: 100 });
    await page.keyboard.press('Enter'); result.setup.traces.push({ phase: 'local-setup', key: 'Enter', action: 'start selected origin' });
    const confirmation = page.locator('.v2-origin [data-origin-focus="accept"]');
    if (await confirmation.isVisible()) {
      await keyboardTo(page, '.v2-origin [data-origin-focus="accept"]', result.setup.traces, { max: 30 });
      await page.keyboard.press('Enter'); result.setup.traces.push({ phase: 'local-setup', key: 'Enter', action: 'confirm selected origin' });
    }
    await picker.waitFor({ state: 'hidden', timeout: 20000 });
    result.setup.actions.push({ action: 'selected initial local origin', selected, authority: 'production local solo; fresh browser context' });
    // Choosing the origin opens its chapter introduction. Use its Close button
    // so an unhandled Escape cannot open the separate city menu underneath.
    const scene = page.locator('#v2-story-scene');
    await scene.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
    for (const selector of ['#v2-story-scene', '#story3-panel', '#v2-story-book']) {
      const story = page.locator(selector);
      if (!await story.isVisible()) continue;
      await keyboardTo(page, selector + ' > button:first-of-type', result.setup.traces, { max: 100 });
      await page.keyboard.press('Enter');
      result.setup.traces.push({ phase: 'local-setup', key: 'Enter', action: 'Close initial chapter introduction', selector });
      await story.waitFor({ state: 'hidden', timeout: 5000 });
    }
  } else result.setup.actions.push({ action: 'initial origin picker not present within 15s' });
  const later = page.locator('[data-coach="resident.later"]');
  if (await later.isVisible()) {
    await keyboardTo(page, '[data-coach="resident.later"]', result.setup.traces, { max: 500 });
    await page.keyboard.press('Enter'); result.setup.traces.push({ phase: 'local-setup', key: 'Enter', action: 'tutorial Later' });
    result.setup.actions.push({ action: 'paused optional tutorial with its Later button' });
  }
  // No external modal may silently steal the keyboard from the phone sweep.
  const overlays = await page.locator('dialog[open],[role=dialog],#story3-panel').evaluateAll(elements =>
    elements.filter(e => e.id !== 'phone' && e.getClientRects().length && !e.closest('[hidden]')).map(e => ({
      id: e.id, role: e.getAttribute('role'), name: e.getAttribute('aria-label'), class: e.className,
    })));
  if (overlays.length) throw Error('Undismissed startup modal: ' + JSON.stringify(overlays));
  await page.screenshot({ path: path.join(out, 'preflight.png'), timeout: 8000 });
  await writeFile(path.join(out, 'preflight.json'), JSON.stringify({ ...result.preflight, setup: result.setup }, null, 2) + '\n');
}

async function openAppKeyboard(page, app, traces) {
  // A launcher may hand off to a real modal (Camera). Close that surface through
  // its own keyboard control before starting the next app; never hide its DOM.
  if (await page.locator(PHOTO_ROOT).count()) {
    // Photo can have a declared-open owner even if another owner hid its CSS.
    // Release every such owner using its actual Escape listener first.
    for (let i = 0; i < 8 && await page.locator(PHOTO_ROOT).count(); i++) {
      const before = await page.evaluate(activeSelector); await page.keyboard.press('Escape');
      traces.push({ phase: 'recover-camera', key: 'Escape', before, after: await page.evaluate(activeSelector) });
    }
    if (await page.locator(PHOTO_ROOT).count()) throw Error('Camera owner did not release after bounded Escape recovery');
  }
  if (await page.locator('#phone').isVisible()) {
    await keyboardTo(page, '#phoneClose', traces, { phase: 'normalize-launch' });
    await page.keyboard.press('Enter'); traces.push({ phase: 'normalize-launch', key: 'Enter', after: await page.evaluate(activeSelector) });
  }
  await keyboardTo(page, '#phoneLauncher', traces, { max: 1000, phase: 'launcher' });
  // P always enters Home; app launch is a real Tab/Enter sequence.
  await page.keyboard.press('p'); traces.push({ key: 'P', phase: 'open-home', after: await page.evaluate(activeSelector) });
  await page.locator('#phone:not([hidden])').waitFor({ timeout: 5000 });
  if (app === 'phone-home') { await stableSurface(page); return '#phone'; }
  const selector = `[data-app="${app}"]`;
  const available = await page.locator('#phone').locator(selector).count();
  if (!available) {
    // System entries may use data-focus instead of data-app.
    const system = `#phone [data-focus$="-${app}"]`;
    await keyboardTo(page, system, traces, { max: 1000 });
  } else await keyboardTo(page, `#phone ${selector}`, traces, { max: 1000 });
  const before = await page.evaluate(activeSelector); await page.keyboard.press('Enter');
  traces.push({ key: 'Enter', phase: 'open-app', before, after: await page.evaluate(activeSelector) });
  await mountSettled(page);
  if (app === 'photo' && await page.locator(PHOTO_ROOT).isVisible()) return PHOTO_ROOT;
  if (!await page.locator('#phone').isVisible()) throw Error('App closed Phone without a recognized live surface: ' + app);
  return '#phone';
}

async function renderedTabs(page) {
  return page.locator('#phone [role=tab]').evaluateAll(elements => elements.filter(el =>
    el.getClientRects().length && !el.disabled && !el.closest('[hidden],[inert],[aria-hidden=true]')).map((el, index) => {
    const selector = node => {
      const parts = [];
      while (node && node.id !== 'phone') {
        if (node.id) { parts.unshift('#' + CSS.escape(node.id)); return parts.join(' > '); }
        const siblings = [...node.parentElement.children].filter(n => n.tagName === node.tagName);
        parts.unshift(node.tagName.toLowerCase() + (siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(node)+1})` : ''));
        node = node.parentElement;
      }
      return '#phone > ' + parts.join(' > ');
    };
    return { index, id: el.id || null, selector: selector(el), text: el.textContent.trim(),
      selected: el.getAttribute('aria-selected') === 'true', parent: el.parentElement.id || el.parentElement.className };
  }));
}

async function selectTabKeyboard(page, tab, traces) {
  let tabs = await renderedTabs(page);
  const selector = tab.selector;
  if (!tabs.some(t => t.index === tab.index && t.text === tab.text)) throw Error('Tab inventory changed before navigation');
  const target = page.locator(selector);
  // Roving tabs may have tabindex=-1. Enter the tablist at its current tab, then use arrows.
  if (await target.count() !== 1) throw Error('Tab name does not identify a unique control');
  const activeTab = tabs.find(t => t.parent === tab.parent && t.selected) || tabs.find(t => t.parent === tab.parent);
  const activeTabSelector = activeTab.selector;
  await keyboardTo(page, activeTabSelector, traces, { max: 1000 });
  for (let i = 0; i < tabs.length + 1; i++) {
    if (await target.getAttribute('aria-selected') === 'true' && !await target.evaluate(el => el === document.activeElement))
      await keyboardTo(page, selector, traces, { max: 100 });
    if (await target.evaluate(el => el === document.activeElement)) {
      await page.keyboard.press('Enter'); traces.push({ key: 'Enter', phase: 'select-tab', tab: tab.text });
      await mountSettled(page); return;
    }
    await page.keyboard.press('ArrowRight'); traces.push({ key: 'ArrowRight', phase: 'select-tab', tab: tab.text });
  }
  // Some app-owned tablists keep every tab in the Tab order rather than roving.
  if (await target.getAttribute('tabindex') !== '-1') { await keyboardTo(page, selector, traces); await page.keyboard.press('Enter'); await mountSettled(page); return; }
  throw Error(`Keyboard could not select tab ${tab.text}`);
}

async function sweepPhone(page, result, out, filters = {}) {
  const stopped = () => { if (filters.signal?.aborted) throw Error('Phone sweep interrupted'); };
  stopped();
  result.inventory = await inventory(page);
  result.inventoryRows = reconcileInventory(result.inventory);
  for (const row of result.inventoryRows.filter(r => r.status === 'unresolved'))
    result.coverage.push({ ...row, code: 'inventory-omission', message: row.reason });
  result.navigation = []; result.restoration = []; result.checks = [];
  await keyboardTo(page, '#phoneLauncher', result.navigation, { max: 1000 });
  const apps = ['phone-home', ...result.inventory.visible.map(a => a.id)];
  if (filters.app && !apps.includes(filters.app)) throw Error('Requested reproducer app is not visible in local solo: ' + filters.app);
  for (const lang of filters.lang ? [filters.lang] : ['vi', 'en']) {
    stopped();
    await bounded(page.evaluate(async lang => { const i18n = await import('/js/i18n.js'); i18n.setLang(lang); }, lang), 12000, 'language change');
    for (const app of filters.app ? [filters.app] : apps) {
      stopped();
      console.log(`NX134_OPEN app=${app} lang=${lang}`);
      const context = { app, route: app, tab: null, state: 'initial', lang };
      const mountErrors = [];
      const onError = error => mountErrors.push(shortError(error)); page.on('pageerror', onError);
      try {
        let surface = await openAppKeyboard(page, app, result.navigation);
        let tabs = app === 'phone-home' || surface !== '#phone' ? [] : await renderedTabs(page);
        // App modules may remember a tab from the previous language. Establish
        // the same first-tab initial state in full sweeps and fresh reproducers.
        if (tabs.length) {
          await selectTabKeyboard(page, tabs[0], result.navigation);
          tabs = await renderedTabs(page);
        }
        result.tabInventory ||= []; result.tabInventory.push({ app, lang, tabs });
        // Each actual UI state is audited once. The selected first tab already
        // represents the app's initial view; do not duplicate it as "initial".
        const plans = tabs.length ? tabs.map(tab => ({ tab, state: `tab-${tab.index}` })) : [{ tab: null, state: 'initial' }];
        if (app === 'quests') {
          const tourTab = tabs.find(tab => tab.id === 'u3-quest-tab-tour');
          if (tourTab) plans.push({ tab: tourTab, state: 'group-resident', disclosure: '#phone details.u3-quest-guide > summary' });
          else result.coverage.push({ ...context, status: 'unresolved', code: 'resident-group-unavailable', message: 'No City tour tab for PHONE_GROUPS resident alias' });
        }
        for (const plan of plans.filter(p => !filters.state || p.state === filters.state)) {
          stopped();
          if (plan.tab) {
            surface = await openAppKeyboard(page, app, result.navigation);
            await selectTabKeyboard(page, plan.tab, result.navigation);
          } else if (!await page.locator(surface).isVisible()) surface = await openAppKeyboard(page, app, result.navigation);
          if (plan.disclosure) {
            await keyboardTo(page, plan.disclosure, result.navigation);
            if (!await page.locator(plan.disclosure).evaluate(el => el.parentElement.open)) {
              await page.keyboard.press('Enter'); result.navigation.push({ phase: 'group-resident', key: 'Enter', selector: plan.disclosure });
            }
            await stableSurface(page);
          }
          const stateContext = { ...context, tab: plan.tab?.text ?? null, state: plan.state };
          const state = await auditPhoneFocus(page, { ...stateContext, root: surface,
            screenshotsDir: path.join(out, 'screenshots'), closeSelectors: ['#phoneClose', '#phoneBack'] });
          result.states.push(state); result.findings.push(...state.findings); result.coverage.push(...state.coverage);
          stopped();
          console.log(`NX134_STATE app=${app} lang=${lang} state=${plan.state} controls=${state.counts.controls} findings=${state.findings.length} unresolved=${state.counts.unresolved}`);
          await writeFile(path.join(out, 'progress.json'), JSON.stringify(result, null, 2) + '\n');
          const closeOptions = { root: surface, closeSelector: surface === PHOTO_ROOT ? PHOTO_CLOSE : '#phoneClose',
            presence: surface === PHOTO_ROOT,
            priorTrace: state.traces.filter(t => t.phase === 'release' || t.phase === 'release-probe') };
          await closeByKeyboard(page, result, stateContext, 'Escape', closeOptions);
          // Exercise the explicit Close control as well as Escape. Reopening
          // also supplies an independent browser replay for every real finding.
          surface = await openAppKeyboard(page, app, result.navigation);
          if (plan.tab) await selectTabKeyboard(page, plan.tab, result.navigation);
          else if (tabs.length) await selectTabKeyboard(page, tabs[0], result.navigation);
          if (plan.disclosure) {
            await keyboardTo(page, plan.disclosure, result.navigation);
            if (!await page.locator(plan.disclosure).evaluate(el => el.parentElement.open)) await page.keyboard.press('Enter');
            await stableSurface(page);
          }
          if (state.findings.length) {
            const replay = await auditPhoneFocus(page, { ...stateContext, root: surface,
              focusSelectors: state.findings.filter(f => f.type === 'invisible-focus').map(f => f.selector),
              screenshotsDir: path.join(out, 'replay-screenshots'), closeSelectors: ['#phoneClose','#phoneBack'] });
            for (const finding of state.findings) {
              const observed = replay.findings.find(f => f.id === finding.id);
              const check = { id: finding.id, ...stateContext, executed: true, reproduced: Boolean(observed),
                expected: 'no accessibility finding for this control/state', actual: observed?.type || 'not reproduced',
                exitCode: observed ? 1 : 2, result: observed ? 'FAIL (defect independently reproduced)' : 'UNRESOLVED',
                keys: replay.traces, evidence: observed?.evidence || null };
              finding.checker = check; result.checks.push(check);
              if (!observed) result.coverage.push({ ...stateContext, selector: finding.selector, status: 'unresolved',
                code: 'finding-not-reproduced', message: finding.id });
            }
            // A release probe may have changed the surface. Reopen through the
            // launcher so the separate Close assertion really executes Close.
            surface = await openAppKeyboard(page, app, result.navigation);
            if (plan.tab) await selectTabKeyboard(page, plan.tab, result.navigation);
            if (plan.disclosure) {
              await keyboardTo(page, plan.disclosure, result.navigation);
              if (!await page.locator(plan.disclosure).evaluate(el => el.parentElement.open)) await page.keyboard.press('Enter');
            }
          }
          await closeByKeyboard(page, result, stateContext, 'Close', { root: surface,
            closeSelector: surface === PHOTO_ROOT ? PHOTO_CLOSE : '#phoneClose', presence: surface === PHOTO_ROOT });
          await writeFile(path.join(out, 'progress.json'), JSON.stringify(result, null, 2) + '\n');
        }
        if (filters.state && !plans.some(p => p.state === filters.state))
          result.coverage.push({ ...context, status: 'unresolved', code: 'requested-state-missing', message: filters.state });
        for (const message of mountErrors) result.coverage.push({ ...context, status: 'unresolved', code: 'mount-error', message });
      } catch (error) {
        stopped();
        result.coverage.push({ ...context, status: 'unresolved', code: 'app-sweep-failure', message: shortError(error) });
        await closeByKeyboard(page, result, context).catch(e => result.coverage.push({ ...context,
          status: 'unresolved', code: 'recovery-failure', message: shortError(e) }));
        if (await page.locator(PHOTO_ROOT).count()) await closeByKeyboard(page, result, context, 'Escape', {
          root: PHOTO_ROOT, closeSelector: PHOTO_CLOSE, presence: true,
        }).catch(e => result.coverage.push({ ...context, status: 'unresolved', code: 'camera-recovery-failure', message: shortError(e) }));
      } finally { page.off('pageerror', onError); }
      // Preserve progress if a later app/browser fails.
      await writeFile(path.join(out, 'progress.json'), JSON.stringify(result, null, 2) + '\n');
    }
  }
  // Unified apps own their tabs. Record the concrete tab set rather than asserting legacy labels.
  for (const row of result.inventoryRows.filter(r => r.status === 'required-tab')) {
    const entries = result.tabInventory.filter(t => t.app === row.app);
    if (!entries.length && !filters.app) {
      result.coverage.push({ ...row, status: 'unresolved', code: 'group-tabs-missing', message: 'No app/tab scan for declared phone group' });
    } else {
      row.rendered = entries;
      const unified = result.inventory.visible.find(a => a.id === row.app)?.unified;
      if (unified) {
        row.status = 'app-owned-tabs';
        row.reason = 'Production unified:true controller replaces compatibility tabs; all rendered tabs scanned';
        if (row.app === 'quests' && row.tab === 'resident') {
          row.state = 'group-resident'; row.reason = 'Production quests.js maps resident to the guide disclosure inside City tour; opened with keyboard';
        }
      }
    }
  }
}

function finalizeFindings(result, out, mode, requestedCheck) {
  result.findings = [...new Map(result.findings.map(f => [f.id, f])).values()].sort((a,b) => a.id.localeCompare(b.id));
  for (const finding of result.findings) {
    const args = mode === 'live' ? `--url ${quoteArg(result.url)} --app ${quoteArg(finding.app)} --lang ${finding.lang} --state ${finding.state}` : `--fixture ${quoteArg(result.url)}`;
    finding.reproducer = `timeout 1800s node tools/qa/a11y_focus.mjs ${args} --check ${finding.id} --out ${quoteArg(path.join(out,'repro',finding.id))}`;
    if (!finding.checker && mode === 'live') {
      finding.checker = { executed: false, exitCode: 2, result: 'UNRESOLVED (independent replay did not complete)' };
      result.coverage.push({ app: finding.app, state: finding.state, lang: finding.lang, status: 'unresolved',
        code: 'finding-check-incomplete', message: finding.id });
    } else finding.checker ||= { executed: true, expected: 'no accessibility finding for this control/state',
      actual: finding.type, exitCode: 1, result: 'FAIL (defect detected)', evidence: finding.evidence };
  }
  if (requestedCheck) {
    const finding = result.findings.find(f => f.id === requestedCheck);
    if (!finding) result.coverage.push({ status: 'unresolved', code: 'strict-reproducer-missing',
      message: 'Requested finding was not reproduced: ' + requestedCheck });
    result.checker = { id: requestedCheck, reproduced: Boolean(finding), exitCode: finding ? 1 : 2 };
  }
  if (result.coverage.some(c => c.status === 'unresolved') || result.mode === 'fallback-dom') result.status = 'PARTIAL';
  result.exitCode = result.status === 'PARTIAL' ? 2 : result.findings.length ? 1 : 0;
}

function readableReport(result) {
  const lines = ['# NX134 phone keyboard and accessible-name audit', '',
    `Status: ${result.status}; checker exit: ${result.exitCode}; mode: ${result.mode}.`,
    '', 'CPU functional accessibility audit. No GPU/performance claim.', '',
    `Findings: ${result.findings.length}. Unresolved coverage: ${result.coverage.filter(c => c.status === 'unresolved').length}.`, '',
    '## Findings', '', '| ID | App / language / state / tab | Type | Control | AX name |', '|---|---|---|---|---|'];
  for (const f of result.findings) lines.push(`| ${f.id} | ${f.app} / ${f.lang} / ${f.state} / ${f.tab || '—'} | ${f.type} | \`${f.selector}\` | ${String(f.axName).replaceAll('|','/')} |`);
  for (const f of result.findings) lines.push('', `### ${f.id}`, '', `Reproduce: \`${f.reproducer || result.command}\``, '',
    'Strict checker: ' + JSON.stringify({ executed: f.checker?.executed, reproduced: f.checker?.reproduced,
      exitCode: f.checker?.exitCode, result: f.checker?.result }), '',
    `Key trace: ${f.keys?.length || 0} events; full trace and independent replay are in audit.json.`, '',
    'Evidence:', '```json', JSON.stringify(f.evidence, null, 2), '```');
  lines.push('', '## Coverage', '', '| App | Language | State | Status | Code | Detail |', '|---|---|---|---|---|---|');
  for (const c of result.coverage) lines.push(`| ${c.app || 'harness'} | ${c.lang || '—'} | ${c.state || c.tab || '—'} | ${c.status} | ${c.code} | ${String(c.message || c.reason || '').replaceAll('|','/').replaceAll('\n',' ')} |`);
  if (result.inventoryRows) {
    lines.push('', '## Inventory reconciliation', '', '| App | Tab | Source | Status | Reason / follow-up |', '|---|---|---|---|---|');
    for (const r of result.inventoryRows) lines.push(`| ${r.app} | ${r.tab || '—'} | ${r.source} | ${r.status} | ${r.reason}; ${r.followUp || ''} |`);
  }
  lines.push('', 'Detailed controls, CDP backend node IDs, key traces, focus evidence and restoration checks are in audit.json.', '');
  return lines.join('\n');
}

async function runCLI(argv) {
  let server, environment, game, browser, out, mode, inputURL, requestedCheck;
  const deadline = Date.now() + MAX_RUN_MS, abort = new AbortController();
  const owned = new Set(), remote = [];
  const result = { version: 1, mode: 'unknown', status: 'PARTIAL', findings: [], coverage: [], states: [],
    source: 'NX134', command: `timeout 1800s node tools/qa/a11y_focus.mjs ${argv.map(quoteArg).join(' ')}` };
  let timedOut = false, interrupted = null;
  const cleanup = async () => {
    const browsers = [...owned];
    const closed = await Promise.allSettled(browsers.map(br => bounded(br.close(), 8000, 'browser close')));
    closed.forEach((entry, i) => {
      if (entry.status === 'fulfilled') owned.delete(browsers[i]);
      else result.coverage.push({ status: 'unresolved', code: 'browser-cleanup-failure', message: shortError(entry.reason) });
    });
    if (server) await server.close().catch(error => result.coverage.push({ status: 'unresolved',
      code: 'server-cleanup-failure', message: shortError(error) }));
  };
  const signal = sig => { interrupted = sig; abort.abort(); cleanup().catch(() => {}); };
  const sigint = () => signal('SIGINT'), sigterm = () => signal('SIGTERM');
  process.once('SIGINT', sigint); process.once('SIGTERM', sigterm);
  const watchdog = setTimeout(() => { timedOut = true; abort.abort(); cleanup().catch(() => {}); }, MAX_RUN_MS);
  try {
    const options = {};
    for (let i = 0; i < argv.length; i++) {
      const key = argv[i];
      if (!['--url', '--fixture', '--out', '--app', '--lang', '--state', '--check'].includes(key) || !argv[i+1] || argv[i+1].startsWith('--'))
        throw Error('Usage: --url <loopback-url> | --fixture <loopback-url>, --out <dir> [--app <id> --lang vi|en --state <state> --check <finding-id>]');
      if (options[key] !== undefined) throw Error('Duplicate argument: ' + key);
      options[key] = argv[++i];
    }
    if (Boolean(options['--url']) === Boolean(options['--fixture'])) throw Error('Choose exactly one of --url and --fixture');
    if (!options['--out']) throw Error('Missing --out');
    if (options['--lang'] && !['vi','en'].includes(options['--lang'])) throw Error('--lang must be vi or en');
    requestedCheck = options['--check'];
    out = path.resolve(options['--out']); await mkdir(out, { recursive: true });
    result.sourceSha = execFileSync('git', ['rev-parse','HEAD'], { cwd: REPO, encoding: 'utf8', timeout: 5000 }).trim();
    result.scannerSha256 = createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex');
    inputURL = loopbackURL(options['--url'] || options['--fixture']);
    mode = options['--fixture'] ? 'fixture' : 'live'; result.mode = mode;
    result.scope = options['--app'] || options['--lang'] || options['--state'] ? 'targeted-reproducer' : 'complete-sweep';
    environment = await resolveBrowserEnvironment(); result.environment = environment.evidence;
    await writeFile(path.join(out, 'environment.json'), JSON.stringify(result.environment, null, 2) + '\n');
    server = await startOwnedServer({ port: Number(inputURL.port || 80) });
    inputURL.port = String(server.port); result.url = inputURL.href;
    if (interrupted || timedOut) throw Error(interrupted || 'overall audit deadline exceeded');
    if (mode === 'fixture') {
      browser = await environment.chromium.launch({ executablePath: environment.chromePath, headless: true,
        timeout: 20000, args: ['--disable-gpu'] }); owned.add(browser);
      const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
      await denyRemote(page, remote, server.origin);
      const response = await page.goto(inputURL.href, { timeout: 15000, waitUntil: 'load' });
      if (!response?.ok()) throw Error(`Fixture navigation failed: HTTP ${response?.status()}`);
      const scan = await auditPhoneFocus(page, { root: '#fixture', app: 'fixture', route: inputURL.pathname,
        state: 'initial', lang: 'en', screenshotsDir: path.join(out, 'screenshots'), maxSteps: 100, timeoutMs: 45000 });
      result.states.push(scan); result.findings.push(...scan.findings); result.coverage.push(...scan.coverage);
    } else {
      if (inputURL.pathname !== '/index.html' || inputURL.search) throw Error('Live URL must be /index.html without query; solo/lite parameters are owned by the harness');
      // Capture even a browser that openGame fails to return, so failed boots cannot leak it.
      const original = environment.chromium.launch;
      let abortLaunch = false;
      environment.chromium.launch = async function(options) {
        const br = await original.call(this, { ...options, timeout: 30000 }); owned.add(br);
        if (abortLaunch) { await br.close(); throw Error('Launch deadline already expired'); }
        return br;
      };
      let page;
      try {
        const { openGame } = await import('./launch.mjs');
        const preflightDeadline = Date.now() + 600000;
        game = await bounded(openGame({ software: true, quality: 'lite', port: server.port,
          extra: '&solo=1&v2=1&lang=vi&time=10&timefreeze=1', seed: 134, blockServiceWorkers: true,
          beforeNavigate: pg => denyRemote(pg, remote, server.origin) }), 600000, 'ten-minute real solo launch and WebGL preflight');
        page = game.pg;
        result.preflight = await bounded(page.evaluate(() => {
          const hp = window.__hp, gl = hp?.renderer?.getContext?.();
          const styles = ['css/ui3/tokens.css','css/ui3/components.css','css/ui3/fonts.css','css/phone.css'].map(suffix => {
            const link = [...document.querySelectorAll('link[rel=stylesheet]')].find(el => el.href.endsWith('/'+suffix));
            return { path: suffix, loaded: Boolean(link?.sheet), enabled: link?.disabled === false,
              rules: link?.sheet?.cssRules?.length || 0 };
          });
          return { hpReady: Boolean(hp?.teleport), phoneReady: Boolean(document.getElementById('phoneLauncher')),
            webgl: Boolean(gl && !gl.isContextLost()), version: gl?.getParameter(gl.VERSION), renderer: hp?.gpu,
            tier: hp?.tier, styles, solo: hp?.net === null, startHidden: !document.getElementById('startBtn') ||
              document.getElementById('titleScreen')?.hidden || getComputedStyle(document.getElementById('titleScreen')).display === 'none' };
        }), Math.min(10000, Math.max(1, preflightDeadline - Date.now())), 'WebGL preflight');
        result.bootErrors = game.errors;
        if (!game.hpReadyMs || !result.preflight.webgl || !result.preflight.phoneReady || !result.preflight.solo ||
            result.preflight.styles.some(s => !s.loaded || !s.enabled || !s.rules))
          throw Error('Real local solo shell/WebGL preflight failed: ' + JSON.stringify(result.preflight));
      } catch (error) {
        abortLaunch = true;
        if (interrupted || timedOut) throw Error(interrupted || 'overall audit deadline exceeded');
        result.coverage.push({ status: 'unresolved', code: 'real-shell-boot-failed', message: shortError(error) });
        await Promise.allSettled([...owned].map(br => bounded(br.close(), 8000, 'failed browser close'))); owned.clear();
        result.mode = 'fallback-dom';
        browser = await original.call(environment.chromium, { executablePath: environment.chromePath, headless: true,
          timeout: 20000, args: ['--disable-gpu'] }); owned.add(browser);
        page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
        await denyRemote(page, remote, server.origin);
        await page.goto(`${server.origin}/tests/a11y/fixtures/nx134/solo-host.html`, { timeout: 15000 });
        await page.waitForFunction(() => window.__nx134Ready || window.__nx134MountErrors?.length, null, { timeout: 20000 });
        const errors = await page.evaluate(() => window.__nx134MountErrors || []);
        for (const message of errors) result.coverage.push({ status: 'unresolved', code: 'fallback-mount-error', message });
        if (!await page.evaluate(() => window.__nx134Ready)) throw Error('DOM-only production phone mount failed');
      } finally { environment.chromium.launch = original; }
      if (result.mode === 'live') await bounded(prepareLocalSolo(page, result, out), 90000, 'local solo keyboard setup');
      await bounded(sweepPhone(page, result, out, { app: options['--app'], lang: options['--lang'],
        state: options['--state'], signal: abort.signal }), Math.max(1, deadline-Date.now()), 'overall phone sweep');
    }
    result.blockedRemoteRequests = remote;
    result.serverFailures = server.requests;
    if (interrupted || timedOut) throw Error(interrupted || 'overall audit deadline exceeded');
    result.status = result.coverage.some(c => c.status === 'unresolved') || result.mode === 'fallback-dom' ? 'PARTIAL' : 'COMPLETE';
  } catch (error) {
    abort.abort();
    result.status = 'PARTIAL'; result.exitCode = 2;
    result.coverage.push({ status: 'unresolved', code: 'harness-failure', message: shortError(error) });
  } finally {
    clearTimeout(watchdog); await cleanup(); process.off('SIGINT', sigint); process.off('SIGTERM', sigterm);
    result.blockedRemoteRequests = remote; result.serverFailures = server?.requests || [];
    if (out) finalizeFindings(result, out, mode, requestedCheck);
    if (out) {
      await writeFile(path.join(out, 'audit.json'), JSON.stringify(result, null, 2) + '\n');
      await writeFile(path.join(out, 'audit.md'), readableReport(result));
    }
  }
  console.log(`NX134 status=${result.status} mode=${result.mode} findings=${result.findings.length} coverage=${result.coverage.filter(c => c.status === 'unresolved').length} exit=${result.exitCode}`);
  return result.exitCode;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = await runCLI(process.argv.slice(2));
}

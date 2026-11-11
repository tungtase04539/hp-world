#!/usr/bin/env node
// Gate B GLSL validity on ANGLE/SwiftShader. This is not a GPU/performance test.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const PROFILES = ['T3', 'T2', 'T2M', 'T1'];
const SCENES = Array.from({ length: 8 }, (_, i) => `C${i + 1}`);
const TIER = { T3: 3, T2: 2, T2M: 1, T1: 1 };
const sha256 = value => createHash('sha256').update(value).digest('hex');
const list = value => Array.isArray(value) ? value : String(value).split(',').filter(Boolean);

/** Accept full console messages or individual lines; keep each diagnostic block intact. */
export function shaderErrorsFromLog(lines) {
  if (!Array.isArray(lines)) return [];
  const text = lines.map(line => typeof line === 'string' ? line : line?.text ?? '').join('\n');
  const result = [];
  let block = [], header = false;
  const isLink = s => /(?:getProgramInfoLog|Program Info Log|LINK_STATUS|link(?:ing)?\s+(?:error|fail)|failed to link)/i.test(s);
  function flush() {
    if (!block.length) return;
    const message = block.join('\n').trim();
    const compile = /(?:ERROR:\s*\d+:\d+:|no matching overloaded function|cannot convert[^\n]*component vector)/i.test(message);
    const link = isLink(message) && /(?:fail|error|mismatch|incompatible|not compiled|LINK_STATUS\s*(?:[:=]\s*)?false)/i.test(message);
    const validate = /VALIDATE_STATUS\s*(?:[:=]\s*)?false/i.test(message);
    if (compile || link || validate || header) {
      const kind = compile ? 'compile' : link ? 'link' : validate ? 'validate' : 'compile';
      const stage = /\bFRAGMENT\b|fragment shader/i.test(message) ? 'fragment'
        : /\bVERTEX\b|vertex shader/i.test(message) ? 'vertex' : kind === 'compile' ? 'unknown' : 'program';
      result.push({ kind, stage, message,
        materialType: message.match(/Material Type:[ \t]*([^\n]+)/)?.[1]?.trim() || null,
        programName: message.match(/(?:Material Name|Program Name):[ \t]*([^\n]*)/)?.[1]?.trim() || null });
    }
    block = []; header = false;
  }
  for (const line of text.replaceAll('\r\n', '\n').split('\n')) {
    if (/(?:THREE\.)?WebGLProgram:\s*Shader Error/.test(line)) { flush(); header = true; block.push(line); }
    else if (/^\s*(?:getProgramInfoLog\b|LINK_STATUS\b)/i.test(line)) { flush(); block.push(line); }
    else if (/^\s*(?:\[(?:hp|gfx)|THREE\.(?!WebGLProgram)|Failed to load resource)/.test(line)) flush();
    else if (block.length) block.push(line);
    else if (/ERROR:\s*\d+:\d+:|VALIDATE_STATUS\s*(?:[:=]\s*)?false|^\s*(?:VERTEX|FRAGMENT)\s*$/i.test(line) ||
      isLink(line) && /fail|mismatch|incompatible/i.test(line)) block.push(line);
  }
  flush(); return result;
}

function expectedRows({ profiles = PROFILES, scenes = SCENES, cameras = ['walk'] } = {}) {
  return profiles.flatMap(profile => [
    { profile, scene: 'boot', condition: null, camera: null },
    { profile, scene: 'drive', condition: null, camera: null },
    ...scenes.flatMap(scene => ['main', 'variant'].flatMap(condition =>
      [...new Set([...cameras, ...(['C4', 'C8'].includes(scene) ? ['high'] : [])])]
        .map(camera => ({ profile, scene, condition, camera })))),
  ]);
}
const key = row => JSON.stringify([row?.profile, row?.scene, row?.condition ?? null, row?.camera ?? null]);

/** Defaults to the complete acceptance matrix. Subsets require an explicit manifest. */
export function scanVerdict(rows, manifest = {}) {
  if (!Array.isArray(rows)) return 'FAIL';
  const required = expectedRows(manifest), missing = new Set(required.map(key));
  if (!required.length || rows.length !== required.length) return 'FAIL';
  for (const row of rows) {
    if (!row || !missing.delete(key(row)) || row.compiled !== true ||
      !Number.isInteger(row.programs) || row.programs <= 0 || row.aborted || row.redProof || row.runtimeError ||
      !Array.isArray(row.errors) || row.errors.length || row.runnableFalse !== 0 ||
      !Array.isArray(row.pageErrors) || row.pageErrors.length ||
      row.programDetails?.some(p => p.runnable === false || p.linked === false)) return 'FAIL';
  }
  return missing.size ? 'FAIL' : 'PASS';
}

// Runs before application code. Retain verbatim console text and actual GLSL even
// after Three deletes its shader handles. Source-set hashing below follows
// xb10_programs.programSourcesInit / xb10_probe.parityProgramSources, without exclusions.
function browserInit({ seed, nativeRaster }) {
  let state = seed >>> 0;
  Math.random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  try { localStorage.setItem('hp3d.coach.enabled', 'false'); } catch {}
  const audit = window.__gbfxb = { logs: [], failures: [], linked: new WeakMap(),
    raster: { mode: nativeRaster ? 'native' : 'one-primitive', calls: 0, reducedCalls: 0 } };
  // Same QA frame gate as xb4h_check: manual renders must not also schedule
  // an extra game render between each of the three inspected frames.
  const raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window), pending = new Map();
  let serial = 0, paused = false;
  window.requestAnimationFrame = fn => {
    const id = ++serial, item = { fn, native: null }; pending.set(id, item);
    if (!paused) item.native = raf(t => { if (!paused) { pending.delete(id); fn(t); } });
    return id;
  };
  window.cancelAnimationFrame = id => { const item = pending.get(id); if (item?.native) caf(item.native); pending.delete(id); };
  audit.frames = {
    pause() { paused = true; for (const item of pending.values()) if (item.native) caf(item.native); },
    resume() {
      if (!paused) return; paused = false;
      for (const [id, item] of pending) item.native = raf(t => { if (!paused) { pending.delete(id); item.fn(t); } });
    },
  };
  for (const level of ['error', 'warn']) {
    const original = console[level];
    console[level] = function(...args) {
      audit.logs.push({ level, text: args.map(value => {
        if (typeof value === 'string') return value;
        try { return JSON.stringify(value); } catch { return String(value); }
      }).join(' ') });
      return original.apply(this, args);
    };
  }
  const shaders = new WeakMap();
  for (const ctor of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!ctor) continue;
    const p = ctor.prototype, source = p.shaderSource, compile = p.compileShader, link = p.linkProgram, validate = p.validateProgram;
    p.shaderSource = function(shader, text) { shaders.set(shader, String(text)); return source.call(this, shader, text); };
    p.compileShader = function(shader) {
      const value = compile.call(this, shader);
      if (!this.isContextLost() && !this.getShaderParameter(shader, this.COMPILE_STATUS)) {
        const stage = this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER ? 'vertex' : 'fragment';
        audit.failures.push({ kind: 'compile', stage, message: this.getShaderInfoLog(shader) || 'COMPILE_STATUS false',
          materialType: null, programName: null, sources: { [stage]: [shaders.get(shader) ?? this.getShaderSource(shader)] } });
      }
      return value;
    };
    p.linkProgram = function(program) {
      const value = link.call(this, program), sources = { vertex: [], fragment: [] };
      for (const shader of this.getAttachedShaders(program) || []) {
        const stage = this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER ? 'vertex' : 'fragment';
        sources[stage].push(shaders.get(shader) ?? this.getShaderSource(shader));
      }
      audit.linked.set(program, sources);
      if (!this.isContextLost() && !this.getProgramParameter(program, this.LINK_STATUS)) {
        audit.failures.push({ kind: 'link', stage: 'program', message: this.getProgramInfoLog(program) || 'LINK_STATUS false',
          materialType: null, programName: null, sources });
      }
      return value;
    };
    p.validateProgram = function(program) {
      const value = validate.call(this, program);
      if (!this.isContextLost() && !this.getProgramParameter(program, this.VALIDATE_STATUS)) {
        audit.failures.push({ kind: 'validate', stage: 'program', message: this.getProgramInfoLog(program) || 'VALIDATE_STATUS false',
          materialType: null, programName: null, sources: audit.linked.get(program) });
      }
      return value;
    };
    if (!nativeRaster) {
      // Exercise every real render pass and program with one primitive/instance
      // per draw. GLSL compilation/linking, attributes, uniforms and material
      // selection are unchanged; this scan does not validate rendered images.
      for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const draw = p[name]; if (!draw) continue;
        p[name] = function(...args) {
          const countAt = name.startsWith('drawArrays') ? 2 : 1;
          const maximum = args[0] === this.POINTS ? 1 : args[0] === this.LINES || args[0] === this.LINE_STRIP || args[0] === this.LINE_LOOP ? 2 : 3;
          const originalCount = args[countAt]; args[countAt] = Math.min(originalCount, maximum);
          if (name.endsWith('Instanced')) args[name === 'drawArraysInstanced' ? 3 : 4] = Math.min(args[name === 'drawArraysInstanced' ? 3 : 4], 1);
          audit.raster.calls++; if (originalCount > args[countAt]) audit.raster.reducedCalls++;
          return draw.apply(this, args);
        };
      }
    }
  }
}

async function startServer(tree) {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
    '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
    '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
  const assetFallback = new Set(), notFound = new Set();
  const server = http.createServer((req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html'; }
    catch { res.writeHead(400).end(); return; }
    if (rel.includes('\0') || rel.includes('\\') || rel.split('/').includes('..')) { res.writeHead(403).end(); return; }
    let file = path.resolve(tree, rel), stat;
    if (!file.startsWith(tree + path.sep)) { res.writeHead(403).end(); return; }
    // --assets lite boxes retain geometry/profile overrides, and serve lite twins
    // for missing full URLs, exactly as golden.mjs does. Record every fallback.
    if (!fs.existsSync(file) && rel.startsWith('assets/')) {
      const lite = path.join(tree, 'assets_lite', rel.slice(7));
      if (fs.existsSync(lite)) { file = lite; assetFallback.add(rel); }
    }
    try { stat = fs.statSync(file); if (!stat.isFile() || !fs.realpathSync(file).startsWith(tree + path.sep)) throw Error('outside'); }
    catch { notFound.add(rel); res.writeHead(404, { 'Content-Type': 'text/plain' }).end('404'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { port: server.address().port, assetFallback, notFound,
    close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }) };
}

async function enterSolo(page, checkpoint) {
  checkpoint('wait-start-ready');
  let polling = false;
  const progress = setInterval(() => {
    if (polling) return;
    polling = true;
    void page.evaluate(() => {
      const h = window.__hp, kits = h?.gfx?.kits;
      return { hp: !!h, startClass: document.getElementById('startBtn')?.className, timing: h?.timing,
        programs: h?.renderer?.info?.programs?.length, kits: kits ? { ready: kits.ready, warmStep: kits.warmStep,
          queue: kits.queue, cells: kits.cells, error: kits.error, warmErrors: kits.warmErrors } : null };
    }).then(state => checkpoint('boot-progress', state)).catch(() => {}).finally(() => { polling = false; });
  }, 15000);
  try {
    await page.waitForFunction(() => window.__hp?.teleport && !document.getElementById('startBtn')?.classList.contains('loading'), null, { timeout: 900000, polling: 1000 });
  } finally { clearInterval(progress); }
  checkpoint('start-ready');
  await page.evaluate(() => {
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const b = document.getElementById('mpSolo');
    if (b && !b.disabled && !b.classList.contains('hidden') && getComputedStyle(b).display !== 'none') b.click();
    else document.getElementById('startBtn')?.click();
  });
  await page.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 600000, polling: 1000 });
  checkpoint('started');
  await page.evaluate(async () => {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    (await import('/js/ui3/activity-overlay.js')).closeActivity();
    (await import('/js/phone/registry.js')).closePhone();
    (await import('/js/ui.js')).closeDialogue();
    document.querySelector('[data-coach="resident.later"]')?.click();
    __hp.pinQuality(true);
    const rt = __hp.post?.scenePass?.sceneRT;
    if (rt?.samples) { rt.samples = 0; rt.dispose(); }
    __hp.renderer.debug.checkShaderErrors = true;
  });
}

async function installSoftwareRaster(page) {
  await page.waitForFunction(() => !!window.__hp?.renderer, null, { timeout: 900000, polling: 1000 });
  return page.evaluate(() => {
    const h = __hp, edge = 512, changes = [], layout = h.gfx?.shadow?.info?.().layout;
    // Texture dimensions are uniforms, not GLSL defines. Retain every cascade,
    // sampler, tap, caster and profile; reduce only software raster storage.
    for (const row of [...(layout?.live || []), layout?.far].filter(Boolean)) {
      changes.push({ kind: 'cascade', from: row.mapSize, to: Math.min(edge, row.mapSize) });
      row.mapSize = Math.min(edge, row.mapSize);
    }
    const cap = target => {
      if (!target || target.height <= edge) return;
      const width = Math.round(target.width * edge / target.height);
      changes.push({ kind: 'target', name: target.texture.name, from: [target.width, target.height], to: [width, edge] });
      target.setSize(width, edge);
    };
    h.scene.traverse(object => {
      if (!object.isLight || !object.shadow) return;
      const shadow = object.shadow;
      changes.push({ kind: 'light', name: object.name, from: shadow.mapSize.toArray(), to: [Math.min(edge, shadow.mapSize.x), Math.min(edge, shadow.mapSize.y)] });
      shadow.mapSize.set(Math.min(edge, shadow.mapSize.x), Math.min(edge, shadow.mapSize.y));
      cap(shadow.map);
    });
    const setTarget = h.renderer.setRenderTarget;
    h.renderer.setRenderTarget = function(target, ...args) {
      if (/^gfx4b\.(?:static|dynamic)\b/.test(target?.texture?.name || '')) cap(target);
      return setTarget.call(this, target, ...args);
    };
    window.__gbfxb.rasterOverrides = changes;
    return changes;
  });
}

async function compileAndRead(page) {
  return page.evaluate(async () => {
    const h = __hp, renderer = h.renderer, camera = h._aerialCam || h.camera, gl = renderer.getContext();
    if (gl.isContextLost()) throw Error('WebGL context lost');
    window.__gbfxb.frames.pause();
    try {
    h.world.updateDynMatrices();
    const previous = renderer.getRenderTarget();
    try {
      // Compile the sceneRT variant too, then run the actual composer path.
      renderer.setRenderTarget(h.post?.scenePass?.sceneRT || previous);
      renderer.compile(h.scene, camera);
    } finally { renderer.setRenderTarget(previous); }
    for (let i = 0; i < 3; i++) {
      h.world.updateDynMatrices();
      if (h.post?.composer) { h.post.scenePass.camera = camera; h.post.composer.render(0); }
      else renderer.render(h.scene, camera);
    }
    const digest = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(v => v.toString(16).padStart(2, '0')).join('');
    const programs = [];
    for (const p of renderer.info.programs || []) {
      // Trigger Three's first-use diagnostics even for off-frustum materials.
      p.getUniforms();
      const sources = window.__gbfxb.linked.get(p.program);
      if (!sources?.vertex?.length || !sources?.fragment?.length) throw Error('Actual linked GLSL unavailable: ' + p.name);
      const source = { vertex: sources.vertex.slice().sort(), fragment: sources.fragment.slice().sort() };
      const linked = gl.getProgramParameter(p.program, gl.LINK_STATUS);
      programs.push({ id: p.id, name: p.name, materialType: p.type, cacheKeySha256: await digest(p.cacheKey),
        sourceSha256: await digest(JSON.stringify(source)), runnable: p.diagnostics?.runnable ?? null, linked,
        diagnostics: p.diagnostics ? { runnable: p.diagnostics.runnable, programLog: p.diagnostics.programLog,
          vertexLog: p.diagnostics.vertexShader?.log, fragmentLog: p.diagnostics.fragmentShader?.log } : null,
        ...(!linked || p.diagnostics?.runnable === false ? { sources: source } : {}) });
    }
    return { compiled: true, programs, renderPath: h.post?.composer ? 'composer' : 'renderer', renderFrames: 3,
      tier: h.tier, gpu: h.gpu, actualProfile: h.gfx?.profile?.id ?? h.gfx?.profile ?? null,
      gfx2Names: [...(h.gfx?.flags?.set || [])], glVersion: gl.getParameter(gl.VERSION),
      shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
      rasterOverrides: window.__gbfxb.rasterOverrides, rasterAudit: { ...window.__gbfxb.raster },
      checkShaderErrors: renderer.debug.checkShaderErrors, contextLost: gl.isContextLost() };
    } finally { window.__gbfxb.frames.resume(); }
  });
}

function parseArgs(argv) {
  const options = { tree: '.', profiles: PROFILES, flags: 'gfx2=1', scenes: SCENES, cameras: ['walk'], out: null,
    redProof: false, nativeRaster: false, settleMs: 5000, rowsPerContext: 8 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--red-proof') { options.redProof = true; continue; }
    if (k === '--native-raster') { options.nativeRaster = true; continue; }
    if (k === '--settle-ms') { options.settleMs = Number(argv[++i]); continue; }
    if (k === '--rows-per-context') { options.rowsPerContext = Number(argv[++i]); continue; }
    if (!['--tree', '--profiles', '--flags', '--scenes', '--cameras', '--out'].includes(k) || !argv[i + 1] || argv[i + 1].startsWith('--')) throw Error('Unknown/missing option ' + k);
    options[k.slice(2)] = argv[++i];
  }
  for (const [name, allowed] of [['profiles', PROFILES], ['scenes', SCENES], ['cameras', ['walk', 'bike', 'high']]]) {
    options[name] = list(options[name]);
    if (!options[name].length || new Set(options[name]).size !== options[name].length || options[name].some(v => !allowed.includes(v))) throw Error('Invalid --' + name);
  }
  if (!['gfx2=0', 'gfx2=1'].includes(options.flags)) throw Error('--flags must be gfx2=0 or gfx2=1');
  if (!Number.isInteger(options.settleMs) || options.settleMs < 1 || options.settleMs > 60000) throw Error('--settle-ms must be 1..60000');
  if (!Number.isInteger(options.rowsPerContext) || options.rowsPerContext < 1 || options.rowsPerContext > 22) throw Error('--rows-per-context must be 1..22');
  if (!options.out) throw Error('--out is required');
  options.tree = fs.realpathSync(path.resolve(options.tree)); options.out = path.resolve(options.out);
  if (fs.existsSync(path.join(options.out, 'summary.json'))) throw Error('Output already contains a scan; use a new --out');
  return options;
}

export async function runScan(options) {
  const { tree, out } = options;
  fs.mkdirSync(out, { recursive: true });
  const golden = JSON.parse(fs.readFileSync(path.join(tree, 'tools/qa/gfx/golden_scenes.json'), 'utf8'));
  const manifest = { profiles: options.profiles, scenes: options.scenes, cameras: options.cameras };
  const pins = Object.fromEntries(['js/gfx/veg/leaf_light.js', 'js/gfx/street/materials.js', 'js/gfx/golden_hook.js', 'js/gfx/flags.js',
    'lib/three.module.js', 'tools/qa/gfx/golden_scenes.json'].map(f => [f, sha256(fs.readFileSync(path.join(tree, f)))]));
  const summary = { schema: 'hp-gbfxb-shader-scan/1', verdict: 'FAIL', startedAt: new Date().toISOString(),
    head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: tree, encoding: 'utf8' }).trim(),
    toolSha256: sha256(fs.readFileSync(new URL(import.meta.url))), pins, manifest, flags: options.flags, redProof: options.redProof,
    settleTimeoutMs: options.settleMs,
    rowsPerContext: options.rowsPerContext,
    requiredRows: expectedRows(manifest), rows: [], errors: [], sessions: [], browserProcesses: 0, closed: false,
    softwareOverrides: { viewport: { width: 320, height: 180 }, dpr: 1, msaa: 0, seed: 314159, gcBetweenRows: true,
      shadowEdge: options.nativeRaster ? null : 512, drawPrimitives: options.nativeRaster ? null : 1,
      drawInstances: options.nativeRaster ? null : 1 }, hardwareProof: false };
  const failingSources = new Map();
  const save = () => {
    const finished = summary.closed && summary.sessions.every(s => s.closed && !s.pageErrors.length);
    summary.verdict = finished && !summary.fatal && !summary.errors.length && scanVerdict(summary.rows, manifest) === 'PASS' ? 'PASS' : 'FAIL';
    summary.fullGateVerdict = finished && !summary.fatal && !summary.errors.length ? scanVerdict(summary.rows) : 'FAIL';
    fs.writeFileSync(path.join(out, 'rows.json'), JSON.stringify(summary.rows, null, 2) + '\n');
    fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
    if (failingSources.size) fs.writeFileSync(path.join(out, 'failing-glsl.json.gz'), gzipSync(JSON.stringify([...failingSources.values()])));
  };
  const retainSource = sources => {
    if (!sources) return null;
    const hash = sha256(JSON.stringify(sources)); failingSources.set(hash, { sha256: hash, ...sources }); return hash;
  };
  let browser, server;
  const stop = signal => { summary.fatal = signal; save(); void browser?.close(); };
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
  save();
  try {
    const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
    server = await startServer(tree);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', headless: true, timeout: 180000,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--disable-background-networking', '--disable-component-update', '--disable-sync', '--mute-audio',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
    summary.browserProcesses = 1; summary.chromium = browser.version(); save();
    for (const profile of options.profiles) {
      const profileRows = expectedRows({ ...manifest, profiles: [profile] });
      for (let offset = 0; offset < profileRows.length; offset += options.rowsPerContext) {
      const batch = offset / options.rowsPerContext, batchRows = profileRows.slice(offset, offset + options.rowsPerContext);
      const session = { profile, batch, requiredRows: batchRows, logs: [], pageErrors: [], httpErrors: [], requestFailures: [], overrides: [], closed: false };
      summary.sessions.push(session);
      const checkpoint = (phase, state = null) => {
        session.phase = phase; session.progress = state;
        fs.appendFileSync(path.join(out, profile + '-progress.jsonl'), JSON.stringify({ at: new Date().toISOString(), batch, phase, state }) + '\n');
        save(); console.log(profile + ' ' + phase + (state ? ' ' + JSON.stringify(state) : ''));
      };
      const context = await browser.newContext({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
      let page, cdp, crashed = false, logCursor = 0, pageCursor = 0, glCursor = 0;
      const ingest = async row => {
        const audit = await page.evaluate(() => ({ logs: window.__gbfxb.logs, failures: window.__gbfxb.failures }));
        session.initLogs = audit.logs;
        row.logRange = [row.logRange?.[0] ?? logCursor, session.logs.length];
        const added = shaderErrorsFromLog(session.logs.slice(logCursor));
        logCursor = session.logs.length;
        row.pageErrors.push(...session.pageErrors.slice(pageCursor)); pageCursor = session.pageErrors.length;
        for (const failure of audit.failures.slice(glCursor)) {
          const { sources, ...error } = failure;
          added.push({ ...error, sourceSha256: retainSource(sources), channel: 'webgl-status' });
        }
        glCursor = audit.failures.length;
        row.errors.push(...added);
        for (const error of added) summary.errors.push({ profile, scene: row.scene, condition: row.condition, camera: row.camera, ...error });
      };
      const measure = async (required, action) => {
        const row = { ...required, contextBatch: batch, redProof: options.redProof, flags: options.flags, compiled: false, programs: null,
          errors: [], pageErrors: [], runnableFalse: null, aborted: false, startedAt: new Date().toISOString() };
        summary.rows.push(row); save();
        try {
          checkpoint([row.scene, row.condition, row.camera].filter(Boolean).join('/'));
          Object.assign(row, await action());
          checkpoint('compile/' + [row.scene, row.condition, row.camera].filter(Boolean).join('/'));
          const { programs, ...details } = await compileAndRead(page);
          for (const p of programs) if (p.sources) { p.failingSourceSha256 = retainSource(p.sources); delete p.sources; }
          Object.assign(row, details, { programs: programs.length, programDetails: programs,
            programSourceSet: [...new Set(programs.map(p => p.sourceSha256))].sort(), runnableFalse: programs.filter(p => p.runnable === false).length });
          if (row.contextLost || !row.checkShaderErrors || row.tier !== TIER[profile] ||
            options.flags === 'gfx2=1' && (row.actualProfile !== profile || row.gfx2Names.length !== 14) ||
            options.flags === 'gfx2=0' && row.gfx2Names.length) throw Error('Context/debug/profile/flags mismatch');
        } catch (error) { row.runtimeError = String(error.stack || error); row.aborted = true; }
        try { await ingest(row); } catch (error) { row.runtimeError = String(error.stack || error); row.aborted = true; }
        if (!row.aborted) {
          // Reclaim unreachable loader/scene scratch, while keeping every live
          // Three program and material. No quality, GLSL or scene flag changes.
          try { await cdp.send('HeapProfiler.collectGarbage'); row.garbageCollected = true; }
          catch (error) { row.runtimeError = String(error.stack || error); row.aborted = true; }
        }
        row.endedAt = new Date().toISOString(); save();
        console.log(JSON.stringify({ profile, scene: row.scene, condition: row.condition, camera: row.camera,
          compiled: row.compiled, programs: row.programs, errors: row.errors.length, runnableFalse: row.runnableFalse,
          settled: row.settle?.settled ?? null, aborted: row.aborted }));
        if (row.aborted && (row.scene === 'boot' || crashed || summary.fatal)) throw Error(row.runtimeError);
      };
      try {
        await context.addInitScript(browserInit, { seed: 314159, nativeRaster: options.nativeRaster });
        page = await context.newPage(); page.setDefaultTimeout(180000);
        cdp = await context.newCDPSession(page);
        page.on('crash', () => {
          crashed = true; session.crashed = true; session.error = 'Chromium page crashed'; save();
          // Reject an in-flight evaluate/settle promptly after renderer OOM.
          void context.close().catch(() => {});
        });
        page.on('console', message => {
          if (!['warning', 'error'].includes(message.type())) return;
          const entry = { batch, level: message.type(), text: message.text() }; session.logs.push(entry);
          fs.appendFileSync(path.join(out, profile + '-console.jsonl'), JSON.stringify(entry) + '\n');
        });
        page.on('pageerror', error => {
          const text = String(error.stack || error); session.pageErrors.push(text);
          fs.appendFileSync(path.join(out, profile + '-pageerrors.jsonl'), JSON.stringify(text) + '\n');
        });
        page.on('response', response => { if (response.status() >= 400) session.httpErrors.push({ path: new URL(response.url()).pathname, status: response.status() }); });
        page.on('requestfailed', request => session.requestFailures.push({ path: new URL(request.url()).pathname, error: request.failure()?.errorText }));
        if (options.redProof) for (const file of ['js/gfx/veg/leaf_light.js', 'js/gfx/street/materials.js']) {
          const source = fs.readFileSync(path.join(tree, file), 'utf8');
          const anchor = file.includes('leaf_light') ? 'directionalLightShadows[0].shadowIntensity, ' : 'vColor.rgb';
          const count = source.split(anchor).length - 1;
          if (count !== (file.includes('leaf_light') ? 1 : 2)) throw Error('Red proof anchor count: ' + file);
          const body = source.replaceAll(anchor, file.includes('leaf_light') ? '' : 'vColor');
          const override = { file, sourceSha256: sha256(source), servedSha256: sha256(body), replacements: count, requests: 0 };
          session.overrides.push(override);
          await page.route(new RegExp('/' + file.replaceAll('.', '\\.') + '(?:\\?.*)?$'), async route => {
            override.requests++; await route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body });
          });
        }
        const params = new URLSearchParams({ qa: '1', server: 'off', aq: '0', qaTier: String(TIER[profile]), qaProfile: profile,
          time: '17:20', timefreeze: '1', weather: 'clear', cityx: '1', assetsrc: 'local', gfx2: options.flags.slice(5) });
        session.url = `http://127.0.0.1:${server.port}/index.html?${params}`; save();
        console.log('Boot ' + profile + ' ' + options.flags + (options.redProof ? ' RED PROOF' : ''));
        const boot = async () => {
          checkpoint('navigate');
          await page.goto(session.url, { waitUntil: 'domcontentloaded', timeout: 300000 });
          checkpoint('wait-renderer');
          if (!options.nativeRaster) session.rasterOverrides = await installSoftwareRaster(page);
          await enterSolo(page, checkpoint);
          await page.evaluate(async data => { (await import('/js/gfx/golden_hook.js')).install(__hp).load(data); }, golden);
          const settle = await page.evaluate(timeoutMs => __hp.golden.settle({ timeoutMs, minFrames: 6, stableFrames: 3, pause: false }), options.settleMs);
          return { settle };
        };
        if (batchRows.some(row => row.scene === 'boot')) await measure(profileRows[0], boot);
        else { checkpoint('context-reboot'); session.reboot = await boot(); save(); }
        if (batchRows.some(row => row.scene === 'drive')) await measure({ profile, scene: 'drive', condition: null, camera: null }, async () => {
          await page.evaluate(() => {
            __hp.aerialOff(); const v = __hp.vehicles.find(v => v.land); if (!v) throw Error('No land vehicle for drive');
            __hp.teleport(v.pos.x, v.pos.z, 0, .25, 12); __hp.mount(v);
            if (!__hp.pState.mounted) throw Error('Drive mount rejected');
            window.__gbfxbDriveFrames = 0; window.__gbfxbDriveOff = __hp.hooks.on('rendered', () => window.__gbfxbDriveFrames++);
          });
          const start = Date.now(), samples = [];
          try {
            await page.keyboard.down('ArrowUp');
            while (Date.now() - start < 20000 || !samples.at(-1)?.frames && Date.now() - start < 180000) {
              const remaining = 20000 - (Date.now() - start);
              await page.waitForTimeout(remaining > 0 ? Math.min(1000, remaining) : 1000);
              samples.push(await page.evaluate(() => ({ at: performance.now(), position: __hp.pState.pos.toArray(), mounted: !!__hp.pState.mounted, frames: window.__gbfxbDriveFrames })));
            }
          } finally { await page.keyboard.up('ArrowUp'); await page.evaluate(() => window.__gbfxbDriveOff?.()); }
          const drive = { requestedMs: 20000, elapsedMs: Date.now() - start, frames: samples.at(-1)?.frames ?? 0, samples };
          if (!drive.frames) return { drive, aborted: true, runtimeError: 'Drive did not render within 180000ms' };
          await page.evaluate(() => { __hp.dismount?.(); });
          return { drive };
        });
        for (const required of batchRows.filter(r => !['boot', 'drive'].includes(r.scene))) {
          await measure(required, async () => {
            const applied = await page.evaluate(async ({ scene, condition, camera }) => __hp.golden.apply(scene, condition, camera), required);
            const settle = await page.evaluate(timeoutMs => __hp.golden.settle({ timeoutMs, minFrames: 6, stableFrames: 3 }), options.settleMs);
            return { applied, settle };
          });
        }
        if (options.redProof && session.overrides.some(o => !o.requests)) throw Error('Red proof response route unused');
        // Flush logs that arrived during the final snapshot, before closing this context.
        const last = summary.rows.filter(r => r.profile === profile && r.contextBatch === batch).at(-1);
        await ingest(last);
      } catch (error) {
        session.error = String(error.stack || error); summary.fatal = session.error;
        if (!summary.rows.some(r => r.profile === profile && r.contextBatch === batch)) {
          summary.rows.push({ ...batchRows[0], contextBatch: batch, redProof: options.redProof, flags: options.flags,
            compiled: false, programs: null, errors: [], pageErrors: [], runnableFalse: null, aborted: true,
            runtimeError: session.error });
        }
      }
      finally {
        try { await context.close(); } catch (error) { session.cleanupError = String(error); }
        session.closed = !session.cleanupError;
        const last = summary.rows.filter(r => r.profile === profile && r.contextBatch === batch).at(-1);
        if (last) {
          const added = shaderErrorsFromLog(session.logs.slice(logCursor)); last.errors.push(...added);
          for (const error of added) summary.errors.push({ profile, scene: last.scene, condition: last.condition, camera: last.camera, ...error });
          last.pageErrors.push(...session.pageErrors.slice(pageCursor));
          if (last.logRange) last.logRange[1] = session.logs.length;
        }
        save();
        if (session.cleanupError) throw Error(session.cleanupError);
      }
      }
    }
  } catch (error) { summary.fatal = String(error.stack || error); }
  finally {
    if (browser) await browser.close();
    if (server) { summary.server = { assetFallback: [...server.assetFallback], notFound: [...server.notFound] }; await server.close(); }
    summary.closed = true; summary.endedAt = new Date().toISOString(); save();
    process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop);
  }
  return summary;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  runScan(parseArgs(process.argv.slice(2))).then(summary => {
    console.log(JSON.stringify({ verdict: summary.verdict, fullGateVerdict: summary.fullGateVerdict, rows: summary.rows.length,
      errors: summary.errors.length, fatal: summary.fatal ?? null, closed: summary.closed }));
    if (summary.verdict !== 'PASS') process.exitCode = 1;
  }).catch(error => { console.error(error.stack || error); process.exitCode = 1; });
}

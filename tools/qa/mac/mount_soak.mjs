#!/usr/bin/env node
// NX220: import-safe analysis and a local, software-rendered mount/leave probe.
import {fileURLToPath, pathToFileURL} from 'node:url';

export const SOAK_SCHEMA = 'mount-soak/1';
export const METRICS = Object.freeze(['geometries', 'textures', 'programs', 'heapBytes', 'sceneNodes', 'windowListeners', 'documentListeners']);
const FLOORS = Object.freeze({geometries: 1, textures: 1, programs: 1, heapBytes: 262144, sceneNodes: .25, windowListeners: .25, documentListeners: .25});
const IDS = ['control', 'chess', 'xiangqi', 'fishing', 'kite', 'port', 'service'];
const HOST_LABEL = 'SwiftShader on Apple M5 host, not iPhone';
const QUERY = '?qa=1&gfx2=core&qaTier=1&qaProfile=T1&quality=lite&v2=1&server=off&time=10:00&timefreeze=1&weather=clear';
const median = values => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
function checkWarmup(warmup) {
  if (!Number.isSafeInteger(warmup) || warmup < 0) throw new RangeError('warmup must be a nonnegative integer');
}
function points(series, key, warmup) {
  checkWarmup(warmup);
  return Array.from(Array.isArray(series) ? series : [], (r, i) => ({
    cycle: r?.cycle ?? i + 1, value: r?.[key], valid: r?.valid !== false && r?.mounted !== false,
  })).filter(r => r.valid && Number.isFinite(r.cycle) && Number.isFinite(r.value) && r.value >= 0).slice(warmup);
}
/** Three times the median absolute deviation of CONTROL first differences.
 * Warm-up is discarded before differencing; no boundary delta is included.
 */
export function madBand(series, key, {warmup = 3} = {}) {
  const rows = points(series, key, warmup);
  if (rows.length < 2) return null;
  const differences = rows.slice(1).map((r, i) => r.value - rows[i].value), center = median(differences);
  return 3 * median(differences.map(d => Math.abs(d - center)));
}
/** Ordinary least squares in units per actual cycle index, including gaps. */
export function slopePerCycle(series, key, {warmup = 3} = {}) {
  const rows = points(series, key, warmup);
  if (rows.length < 2) return null;
  const meanX = rows.reduce((s, r) => s + r.cycle, 0) / rows.length;
  const meanY = rows.reduce((s, r) => s + r.value, 0) / rows.length;
  let xx = 0, xy = 0;
  for (const r of rows) { const dx = r.cycle - meanX; xx += dx * dx; xy += dx * (r.value - meanY); }
  return xx ? xy / xx : null;
}
function validSeries(series) {
  let previous = -Infinity;
  return Array.from(Array.isArray(series) ? series : [], (r, i) => {
    const cycle = r?.cycle ?? i + 1;
    const valid = !!r && r.valid !== false && r.mounted !== false && Number.isFinite(cycle) && cycle > previous &&
      METRICS.every(key => Number.isFinite(r[key]) && r[key] >= 0);
    if (valid) previous = cycle;
    return {...r, cycle, valid};
  });
}
/** LEAK is a finding, not a failed measurement. Raw attempts stay in the DTO. */
export function analyzeMountSoak({control, activities = [], warmup = 3} = {}) {
  checkWarmup(warmup);
  const controlInput = Array.isArray(control) ? {id: 'control', series: control} : {...control, id: 'control'};
  const c = validSeries(controlInput.series), minimum = warmup + 8;
  const insufficient = (n, label) => `${label} requires at least ${minimum} valid cycles (warmup ${warmup} + 8), got ${n}`;
  const cValid = c.filter(r => r.valid).length;
  const controlReason = controlInput.reason || (cValid < minimum ? insufficient(cValid, 'control') : null);
  const bands = Object.fromEntries(METRICS.map(key => [key, controlReason ? null : madBand(c, key, {warmup})]));
  const analyze = (input, isControl = false) => {
    const raw = Array.isArray(input.series) ? input.series : [], rows = validSeries(raw);
    const count = rows.filter(r => r.valid).length;
    const reason = input.reason || (count < minimum ? insufficient(count, input.id) : controlReason);
    const metrics = Object.fromEntries(METRICS.map(key => {
      const slope = slopePerCycle(rows, key, {warmup}), band = bands[key], floor = FLOORS[key];
      const verdict = reason || slope === null || band === null ? 'UNMEASURED' : slope > band && slope > floor ? 'LEAK' : 'NO_LEAK';
      return [key, {verdict, slope, band, floor, reason: reason || null,
        series: rows.map(r => ({cycle: r.cycle, value: Number.isFinite(r[key]) ? r[key] : null, valid: r.valid}))}];
    }));
    const verdict = Object.values(metrics).some(m => m.verdict === 'UNMEASURED') ? 'UNMEASURED' :
      Object.values(metrics).some(m => m.verdict === 'LEAK') ? 'LEAK' : 'NO_LEAK';
    return {...input, id: isControl ? 'control' : input.id, series: raw, validCycles: count, verdict, reason: reason || null, metrics};
  };
  const rows = Array.isArray(activities) ? activities : Object.entries(activities).map(([id, value]) => Array.isArray(value) ? {id, series: value} : {id, ...value});
  return {schema: SOAK_SCHEMA, rules: {warmup, minimumValidCycles: minimum, floors: {...FLOORS},
    slope: 'OLS over post-warm-up cycle index', band: '3 * median(abs(d - median(d))); d = post-warm-up control first differences',
    leak: 'slope > control band AND slope > floor; strict inequalities', units: 'counts/cycle; heapBytes is bytes/cycle'},
  control: analyze(controlInput, true), activities: rows.map(r => analyze(r))};
}

async function main(argv) {
  const {default: fs} = await import('node:fs');
  const {default: path} = await import('node:path');
  const {default: os} = await import('node:os');
  const {default: http} = await import('node:http');
  const {spawn, spawnSync} = await import('node:child_process');
  const {pipeline} = await import('node:stream/promises');
  const {createHash} = await import('node:crypto');
  if (argv.length === 1 && argv[0] === '--help') {
    console.log('node tools/qa/mac/mount_soak.mjs --out <dir> [--cycles 20] [--only control,chess,xiangqi,fishing,kite,port,service]');
    return;
  }
  const options = {cycles: 20};
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i];
    if (!['--out', '--cycles', '--only'].includes(name) || !argv[i + 1] || argv[i + 1].startsWith('--')) throw Error(`Invalid argument: ${name}`);
    options[name.slice(2)] = argv[++i];
  }
  if (!options.out) throw Error('--out is required');
  options.cycles = Number(options.cycles);
  if (!Number.isSafeInteger(options.cycles) || options.cycles < 1 || options.cycles > 100) throw Error('--cycles must be an integer from 1 to 100');
  const selected = options.only ? options.only.split(',') : IDS;
  if (selected.some(id => !IDS.includes(id))) throw Error('--only contains an unknown activity');
  // A subset still needs its control; always preserve the contract's order.
  const selectedIds = IDS.filter(id => id === 'control' || selected.includes(id));
  const root = fileURLToPath(new URL('../../../', import.meta.url)), out = path.resolve(options.out);
  fs.mkdirSync(out, {recursive: true});
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const controller = new AbortController(), end = Date.now() + 5900000;
  const check = () => { controller.signal.throwIfAborted(); if (Date.now() >= end) throw Error('Soak exceeded its 5900s budget'); };
  const bounded = async (promise, ms, label) => {
    // The work argument can already be a rejected async operation when an
    // interrupt arrived. Observe it even if check() rejects this wrapper.
    promise = Promise.resolve(promise); promise.catch(() => {});
    check(); let timer, abort;
    try { return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error(`${label}: deadline ${ms}ms`)), Math.min(ms, end - Date.now()));
      abort = () => reject(controller.signal.reason); controller.signal.addEventListener('abort', abort, {once: true});
    })]); } finally { clearTimeout(timer); controller.signal.removeEventListener('abort', abort); }
  };
  const git = (args, optional = false) => {
    check(); const r = spawnSync('git', args, {cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 8 * 1024 * 1024});
    if (!optional && (r.error || r.status !== 0)) throw Error(`git ${args[0]}: ${r.error?.message || r.stderr}`);
    return r;
  };
  const write = (name, value) => fs.writeFileSync(path.join(out, name), JSON.stringify(value, null, 2) + '\n');
  const event = (kind, detail) => {
    const row = {at: new Date().toISOString(), kind, ...detail};
    fs.appendFileSync(path.join(out, 'events.jsonl'), JSON.stringify(row) + '\n');
    if (['phase', 'cycle', 'error', 'verdict'].includes(kind)) console.log(JSON.stringify(row));
  };
  const sourceSha = git(['rev-parse', 'HEAD']).stdout.trim();
  const {V2_CLOCK_EPOCH_MS, GAME_DAY_S} = await import('../../../js/shared/v2/clock.js');
  const report = {schema: SOAK_SCHEMA, hostLabel: HOST_LABEL, sourceSha,
    toolSha256: createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'),
    startedAt: new Date().toISOString(), phase: 'preflight', measured: false,
    host: {platform: os.platform(), arch: os.arch(), release: os.release(), cpu: os.cpus()[0]?.model, memoryBytes: os.totalmem()},
    cycles: options.cycles, selectedIds, viewport: {width: 960, height: 540}, query: QUERY,
    restrictions: {headless: true, softwareRenderer: true, gpuLease: false, phoneMeasurement: false, network: 'loopback only', productWrites: false, raf: 'native, unpaused'},
    seed: {key: 'hp3d.life2.solo.v1', items: {life2_rod: 1, life2_bait: 200, life2_kite_phuong: 1},
      clock: {epochMs: V2_CLOCK_EPOCH_MS, dayMs: GAME_DAY_S * 1000, hour: 10}},
    pageErrors: [], consoleErrors: [], failedRequests: [], blockedRequests: [], httpErrors: [], storeResets: [], findings: [], diagnostics: [], rows: []};
  let browser, context, server, page, cdp, current = 'boot', heartbeat;
  const stop = () => controller.abort(Error('Interrupted'));
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
  const phase = value => {report.phase = value; event('phase', {phase: value}); write('progress.json', report);};
  const within = (base, target) => {const relative = path.relative(base, target); return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));};
  async function assetCache() {
    const source = fs.readFileSync(path.join(root, 'js/assets.js'), 'utf8');
    const pins = [...source.matchAll(/^export const ASSETS_SHA\s*=\s*['"]([a-f0-9]{40})['"]/gm)].map(m => m[1]);
    if (pins.length !== 1) throw Error('Expected exactly one ASSETS_SHA');
    const pin = pins[0], commit = git(['rev-parse', '--verify', `${pin}^{commit}`]);
    const refs = ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage'].map(ref => ({ref, exit: git(['merge-base', '--is-ancestor', pin, ref], true).status}));
    if (commit.stdout.trim() !== pin || !refs.some(r => r.exit === 0)) throw Error('ASSET_PROVENANCE: pinned commit not in a local asset-storage ref; no fetch');
    const cacheRoot = path.join(process.env.HPW_WORK || path.resolve(root, '../../..'), 'macq/asset-cache');
    const cache = path.join(cacheRoot, pin), lock = `${cache}.publish.lock`, deadline = Date.now() + 900000;
    const complete = () => {try {return fs.readFileSync(path.join(cache, '.complete'), 'utf8').trim() === pin && ['assets', 'assets_lite'].every(p => fs.statSync(path.join(cache, p)).isDirectory());} catch {return false;}};
    fs.mkdirSync(cacheRoot, {recursive: true}); let publishing = false, temp;
    try {
      while (!complete()) {
        check(); if (Date.now() >= deadline) throw Error('Asset publication exceeded 900s');
        try {fs.mkdirSync(lock); publishing = true; break;} catch (e) {if (e.code !== 'EEXIST') throw e; await pause(250);}
      }
      if (publishing && !complete()) {
        if (fs.existsSync(cache)) throw Error('Existing asset cache incomplete; refusing replacement');
        temp = fs.mkdtempSync(path.join(cacheRoot, `.${pin}-${process.pid}-`));
        const archive = spawn('git', ['archive', pin, 'assets/', 'assets_lite/'], {cwd: root, stdio: ['ignore', 'pipe', 'pipe']});
        const extract = spawn('tar', ['-x', '-f', '-', '-C', temp], {stdio: ['pipe', 'ignore', 'pipe']});
        const children = [archive, extract]; let diagnostic = '';
        for (const child of children) child.stderr.on('data', b => {diagnostic = (diagnostic + b.toString()).slice(-4000);});
        const exits = children.map(child => new Promise((resolve, reject) => {child.once('error', reject); child.once('close', code => code === 0 ? resolve() : reject(Error(`Asset stream exit ${code}: ${diagnostic}`)));}));
        const kill = signal => {for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill(signal);};
        try {await bounded(Promise.all([pipeline(archive.stdout, extract.stdin), ...exits]), deadline - Date.now(), 'Asset stream');}
        finally {kill('SIGTERM'); const timer = setTimeout(() => kill('SIGKILL'), 3000); try {await Promise.allSettled(exits);} finally {clearTimeout(timer);}}
        check(); if (!['assets', 'assets_lite'].every(p => fs.statSync(path.join(temp, p)).isDirectory())) throw Error('Both asset trees required');
        fs.writeFileSync(path.join(temp, '.complete'), pin + '\n'); fs.renameSync(temp, cache); temp = null;
      }
    } finally {if (temp) fs.rmSync(temp, {recursive: true, force: true}); if (publishing) fs.rmdirSync(lock);}
    report.assets = {pin, cache, refs, complete: complete(), method: 'local git archive; atomic per-pin publication; no fetch', servedFrom: {source: 0, cache: 0}};
    return cache;
  }
  function serve(cache) {
    const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
      '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.png': 'image/png', '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.avif': 'image/avif', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg',
      '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain'};
    return http.createServer(async (req, res) => {
      let urlPath = '/', status = 500;
      res.setHeader('Cache-Control', 'no-store');
      res.once('finish', () => {if (res.statusCode >= 400) report.httpErrors.push({phase: current, path: urlPath, status: res.statusCode});});
      try {
        urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        if (!urlPath.startsWith('/') || /[\\\0]/.test(urlPath) || urlPath.split('/').some(p => p === '..' || p.startsWith('.'))) {status = 403; throw Error('invalid path');}
        if (!['GET', 'HEAD'].includes(req.method)) {status = 405; throw Error('method');}
        const relative = urlPath === '/' ? 'index.html' : urlPath.slice(1);
        let file;
        for (const base of [root, ...(/^(assets|assets_lite)\//.test(relative) ? [cache] : [])]) {
          const candidate = path.resolve(base, relative);
          if (!within(base, candidate)) {status = 403; throw Error('containment');}
          try {
            const real = await fs.promises.realpath(candidate);
            if (!within(await fs.promises.realpath(base), real)) {status = 403; throw Error('symlink containment');}
            if ((await fs.promises.stat(real)).isFile()) {file = real; report.assets.servedFrom[base === root ? 'source' : 'cache']++; break;}
          } catch (e) {if (!['ENOENT', 'ENOTDIR'].includes(e.code)) throw e;}
        }
        if (!file) {status = 404; throw Error('missing');}
        res.writeHead(200, {'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Content-Length': (await fs.promises.stat(file)).size});
        if (req.method === 'HEAD') res.end(); else await pipeline(fs.createReadStream(file), res);
      } catch {if (!res.headersSent) res.writeHead(status).end(); else res.destroy();}
    });
  }
  const scripts = new Map();
  const waitState = async (label, fn, arg, options) => {
    try {return await page.waitForFunction(fn, arg, {polling: 100, ...options});}
    catch (error) {throw Error(`${label}: ${error.message}`, {cause: error});}
  };
  function locationOf(scriptId, line, url = '') {
    const script = scripts.get(String(scriptId)), source = url || script?.url || '';
    let file = source;
    try {const u = new URL(source); if (u.origin === report.origin) file = u.pathname.slice(1);} catch {}
    return {scriptId: String(scriptId ?? ''), url: source, file: file || '(anonymous)', line: Number(line ?? 0) + 1};
  }
  async function listeners(target, identities = false) {
    const objects = new Set();
    try {
      const evaluated = await cdp.send('Runtime.evaluate', {expression: target, objectGroup: 'nx220-listeners'});
      if (!evaluated.result?.objectId) throw Error(`No CDP object for ${target}`);
      objects.add(evaluated.result.objectId);
      const {listeners: list} = await cdp.send('DOMDebugger.getEventListeners', {objectId: evaluated.result.objectId, depth: 0, pierce: false});
      const rows = [];
      for (const l of list) {
        for (const obj of [l.handler, l.originalHandler]) if (obj?.objectId) objects.add(obj.objectId);
        let identity = null;
        if (identities && l.handler?.objectId) {
          const result = await cdp.send('Runtime.callFunctionOn', {objectId: l.handler.objectId, returnByValue: true,
            functionDeclaration: 'function(){const q=window.__mountSoak;let id=q.listenerIds.get(this);if(!id){id=++q.listenerSerial;q.listenerIds.set(this,id);}return id;}'});
          identity = result.result?.value;
        }
        rows.push({target, type: l.type, capture: l.useCapture, passive: l.passive, once: l.once, identity,
          ...locationOf(l.scriptId, l.lineNumber), column: l.columnNumber + 1});
      }
      return rows;
    } finally {
      for (const objectId of objects) await cdp.send('Runtime.releaseObject', {objectId}).catch(() => {});
      await cdp.send('Runtime.releaseObjectGroup', {objectGroup: 'nx220-listeners'});
    }
  }
  async function sceneInventory() {
    return page.evaluate(() => {
      const rows = [];
      __hp.scene.traverse(o => {const ancestors = []; for (let p = o.parent; p && ancestors.length < 6; p = p.parent) ancestors.push(p.name || p.type);
        rows.push({uuid: o.uuid, type: o.type, name: o.name, ancestors});});
      return rows;
    });
  }
  async function measure(cycle, mount) {
    await pause(1500); check();
    await bounded(cdp.send('HeapProfiler.collectGarbage'), 45000, 'First GC');
    await bounded(cdp.send('HeapProfiler.collectGarbage'), 45000, 'Second GC');
    const counters = await page.evaluate(() => {
      let sceneNodes = 0; __hp.scene.traverse(() => sceneNodes++);
      return {geometries: __hp.renderer.info.memory.geometries, textures: __hp.renderer.info.memory.textures,
        programs: __hp.renderer.info.programs.length, sceneNodes, position: {x: __hp.player.group.position.x, z: __hp.player.group.position.z}};
    });
    const heap = await cdp.send('Runtime.getHeapUsage');
    const win = await listeners('window'), doc = await listeners('document');
    const row = {cycle, at: new Date().toISOString(), hostLabel: HOST_LABEL, ...counters, heapBytes: heap.usedSize,
      windowListeners: win.length, documentListeners: doc.length, mounted: true, mount, valid: true};
    if (!METRICS.every(key => Number.isFinite(row[key]) && row[key] >= 0)) throw Error('Incomplete measurement');
    return row;
  }
  async function returnToAnchor() {
    await page.evaluate(() => {const q = __mountSoak; __hp.teleport(q.anchor.x, q.anchor.z, 0, .3, 14);});
  }
  async function mountAndLeave(id, cycle) {
    check(); let proof;
    if (id === 'control') {
      proof = await page.evaluate(() => {
        const q = __mountSoak, g = q.game;
        if (__hp.board3d.state().state !== 'idle' || __hp.kite?.active() || document.querySelector('#hobbyHud')) throw Error('Activity active during control');
        __hp.teleport(q.controlSpot.x, q.controlSpot.z);
        return {kind: 'teleport-control', activity: false, destination: {...q.controlSpot}, online: !!g.net?.online};
      });
      await pause(500);
      await returnToAnchor();
      proof.returned = true;
    } else if (id === 'chess' || id === 'xiangqi') {
      await page.evaluate(async id => {await __hp.board3d.sit(__mountSoak.table.id, {game: id});}, id);
      await page.waitForFunction(id => {const s = __hp.board3d.state(); return s.game === id && ['choosing', 'playing', 'animating'].includes(s.phase);}, id, {timeout: 90000});
      if (await page.evaluate(() => __hp.board3d.state().phase === 'choosing')) {
        const join = page.locator('[data-coach="life.chess.join"]'); await join.focus(); await join.press('Enter');
      }
      const live = await page.waitForFunction(id => {
        const s = __hp.board3d.state();
        return s.game === id && ['playing', 'animating'].includes(s.phase) && s.snapshot?.pieces?.length > 0 ?
          {kind: 'board3d', game: s.game, phase: s.phase, state: s.state, tableId: s.tableId, pieces: s.snapshot.pieces.length} : null;
      }, id, {timeout: 90000});
      try {proof = await live.jsonValue();} finally {await live.dispose();}
      await pause(700);
      await page.evaluate(() => __hp.board3d.stand());
      await page.waitForFunction(() => __hp.board3d.state().state === 'idle', null, {timeout: 30000});
      await returnToAnchor();
    } else if (id === 'fishing') {
      await page.evaluate(() => {const q = __mountSoak, s = q.fish; q.promptKind = null; __hp.teleport(s.x, s.z, s.yaw);});
      await waitState('fishing prompt', () => __mountSoak.promptKind === 'life2-fish', null, {timeout: 90000});
      await page.keyboard.press('KeyE');
      await waitState('fishing ready', () => document.querySelector('#hobbyHud[data-hobby="fish"]')?.dataset.phase === 'ready', null, {timeout: 90000});
      await page.evaluate(() => {
        const q = __mountSoak, hud = document.querySelector('#hobbyHud[data-hobby="fish"]');
        q.castProof = null; q.castObserver?.disconnect();
        const baitBefore = q.game.life2.count('life2_bait'), phases = [hud.dataset.phase];
        // Preserve real HUD transitions even when floating and expired are
        // written in one slow frame. MutationRecord.oldValue retains the
        // intermediate phase; no session state or animation is changed.
        q.castObserver = new MutationObserver(records => {
          const changes = records.filter(r => r.attributeName === 'data-phase');
          for (let i = 0; i < changes.length; i++) phases.push(changes[i + 1]?.oldValue ?? hud.dataset.phase);
          const phase = phases.find(p => ['floating', 'nibble', 'bite', 'hooked', 'reeling'].includes(p));
          const baitRemaining = q.game.life2.count('life2_bait');
          if (!q.castProof && phase && baitRemaining < baitBefore && document.body.classList.contains('hobby-active'))
            q.castProof = {kind: 'fish-session', active: true, phase, phaseAtRead: hud.dataset.phase, phaseTransitions: [...phases],
              phaseEvidence: 'observed HUD data-phase transitions', castAccepted: true, spotId: q.fish.id, baitBefore, baitRemaining};
        });
        q.castObserver.observe(hud, {attributes: true, attributeOldValue: true, attributeFilter: ['data-phase']});
      });
      try {
        await page.keyboard.press('Space');
        const cast = await waitState('fishing cast', () => __mountSoak.castProof, null, {timeout: 90000});
        try {proof = await cast.jsonValue();} finally {await cast.dispose();}
      } finally {await page.evaluate(() => {__mountSoak.castObserver?.disconnect(); __mountSoak.castObserver = null;}).catch(() => {});}
      if (!proof.active) throw Error('Fishing session never became active');
      await page.keyboard.press('Escape');
      await waitState('fishing leave', () => !document.querySelector('#hobbyHud'), null, {timeout: 90000});
      await returnToAnchor();
    } else if (id === 'kite') {
      await page.evaluate(() => {const s = __mountSoak.kiteSpot; __hp.teleport(s.x, s.z);});
      await waitState('kite cooldown/return', () => !__hp.kite || __hp.kite.canLaunch(), null, {timeout: 90000});
      const entry = await page.evaluate(async () => {
        const q = __mountSoak;
        const first = !__hp.kite;
        const started = first ? await q.game.kite.open({spotId: q.kiteSpot.id, kiteId: 'life2_kite_phuong'}) : await __hp.kite.start(q.kiteSpot, 'life2_kite_phuong');
        // start/open resolves after session.start. Read active in that same
        // microtask, before a later frame can end the short launch naturally.
        return {method: first ? 'game.kite.open' : '__hp.kite.start (same provider world)', started,
          active: !!__hp.kite?.active(), mode: __hp.kite?.session.state.mode, spotId: q.kiteSpot.id, sameProviderWorld: q.game.kite.active()};
      });
      if (!entry.started) throw Error('Kite launch refused');
      proof = {kind: 'kite-session', ...entry};
      if (!proof.active || !proof.sameProviderWorld) throw Error('Kite start did not expose the installed active session');
      await pause(500);
      await page.evaluate(() => __hp.kite.endFlight('qa'));
      await waitState('kite leave', () => !__hp.kite.active(), null, {timeout: 90000});
      // The native relocation guard clears returning/restoring after the
      // ordinary anchor teleport. Waiting before teleport needlessly requires
      // a whole second of clamped simulation time on the software renderer.
      await returnToAnchor();
      await waitState('kite relocation cleanup', () => !__hp.kite.session.returning() && !__hp.kite.group.parent, null, {timeout: 90000});
      proof.returnClearedBy = 'native anchor relocation guard';
    } else {
      proof = await page.evaluate(async ({id, cycle}) => {
        const jobs = __mountSoak.game.jobs4;
        const ids = id === 'port' ? ['boc_xep', 'lai_cau', 'hoa_tieu', 'tho_han'] : ['huong_dan', 'sua_xe', 'ban_hang_cho', 'nghe_si', 'ngu_dan_song', 'ngu_dan_bien'];
        const resets = [];
        // Accepted solo tasks survive UI disposal, including a transition from
        // the port row to the first service cycle in this same browser.
        const isRepeat = () => cycle > 1 || (jobs.store.get('v2.jobs4.account.solo')?.tasks?.length ?? 0) > 0;
        const reset = reason => {const key = 'v2.jobs4.account.solo', before = jobs.store.get(key); jobs.store.set(key, {tasks: [], xp: before?.xp ?? {}, serial: before?.serial ?? 0});
          resets.push({key, reason, cycle, group: id, tasksBefore: before?.tasks?.length ?? 0, preservedXp: true});};
        for (let attempt = 0; attempt < 2; attempt++) {
          const offers = (await jobs.transport.offers()).jobs;
          const offer = ids.map(jobId => offers.find(o => o.jobId === jobId && o.available)).find(Boolean);
          if (!offer) {if (!attempt && isRepeat()) {reset('repeat offer unavailable'); continue;} throw Error(`No available ${id} offer: ${JSON.stringify(offers.filter(o => ids.includes(o.jobId)).map(o => ({id:o.jobId,reason:o.reason})))}`);}
          const root = document.createElement('section'); root.dataset.nx220 = id; document.body.append(root); let run;
          try {
            run = jobs.runner(offer.jobId); await run.start(offer, {root});
            const snapshot = run.snapshot();
            if (!snapshot.taskId || snapshot.startedAt === null || !root.childElementCount) throw Error('Job did not mount a task and UI');
            __mountSoak.job = {run, root};
            const {gameTime} = await import('/js/shared/v2/clock.js');
            return {kind: 'job-runner', group: id, jobId: offer.jobId, taskId: snapshot.taskId, startedAt: snapshot.startedAt, uiChildren: root.childElementCount,
              gameTime: gameTime(Date.now()), resets};
          } catch (error) {
            run?.dispose(); root.remove();
            if (!attempt && isRepeat() && /eligible|accepted|busy|active|limit|available/i.test(error.message)) {reset(`repeat accept refused: ${error.message}`); continue;}
            throw error;
          }
        }
        throw Error('Job repeat mount exhausted');
      }, {id, cycle});
      report.storeResets.push(...proof.resets.map(r => ({...r, diagnostic: cycle > options.cycles})));
      await pause(700);
      await page.evaluate(() => {const q = __mountSoak; q.job.run.dispose(); q.job.root.remove(); q.job = null;});
      await returnToAnchor();
    }
    proof.left = true;
    return proof;
  }
  async function recover() {
    if (!page || page.isClosed()) return;
    await bounded(page.evaluate(() => {__hp?.board3d?.stand(); __hp?.kite?.endFlight('teleport'); const q = window.__mountSoak; q?.castObserver?.disconnect(); q?.job?.run.dispose(); q?.job?.root.remove(); if (q) {q.job = null; q.castObserver = null;}}), 15000, 'Recovery').catch(() => {});
    await bounded(page.keyboard.press('Escape'), 5000, 'Recovery Escape').catch(() => {});
    await bounded(returnToAnchor(), 15000, 'Recovery anchor').catch(() => {});
  }
  const listenerKey = r => JSON.stringify([r.target, r.type, r.capture, r.scriptId, r.line, r.column, r.identity]);
  function summarizeScene(before, after) {
    const old = new Set(before.map(o => o.uuid)), groups = new Map();
    for (const o of after.filter(o => !old.has(o.uuid))) {
      const key = JSON.stringify([o.type, o.name, o.ancestors]), row = groups.get(key) || {...o, uuids: [], count: 0};
      delete row.uuid; row.count++; row.uuids.push(o.uuid); groups.set(key, row);
    }
    return [...groups.values()].sort((a, b) => b.count - a.count);
  }
  function topAllocations(profile) {
    const rows = [];
    function visit(node) {
      const f = node.callFrame;
      if (node.selfSize > 0) rows.push({...locationOf(f.scriptId, f.lineNumber, f.url), functionName: f.functionName || '(anonymous)', bytes: node.selfSize, nodeId: node.id});
      for (const child of node.children || []) visit(child);
    }
    visit(profile.head); return rows.sort((a, b) => b.bytes - a.bytes).slice(0, 30);
  }
  async function diagnose(row) {
    check();
    current = `${row.id}:diagnostic`; phase(current);
    const diagnostic = {id: row.id, metrics: METRICS.filter(key => row.metrics[key].verdict === 'LEAK'), cycles: [], errors: []};
    report.diagnostics.push(diagnostic);
    for (let i = 1; i <= 3; i++) {
      let sampling = false;
      try {
        const beforeScene = await sceneInventory(), beforeListeners = [...await listeners('window', true), ...await listeners('document', true)];
        await cdp.send('HeapProfiler.startSampling', {samplingInterval: 32768}); sampling = true;
        const proof = await bounded(mountAndLeave(row.id, options.cycles + i), 240000, 'Diagnostic mount/leave');
        const sample = await measure(options.cycles + i, proof);
        const {profile} = await cdp.send('HeapProfiler.stopSampling'); sampling = false;
        write(`diagnostic-${row.id}-${i}-heap.json`, profile);
        const afterScene = await sceneInventory(), afterListeners = [...await listeners('window', true), ...await listeners('document', true)];
        const old = new Set(beforeListeners.map(listenerKey));
        const added = afterListeners.filter(l => !old.has(listenerKey(l)));
        const cycle = {cycle: i, sample, allocations: topAllocations(profile), sceneObjects: summarizeScene(beforeScene, afterScene), newListeners: added};
        diagnostic.cycles.push(cycle); write(`diagnostic-${row.id}-${i}.json`, cycle);
      } catch (error) {diagnostic.errors.push({cycle: i, message: error.message}); await recover();}
      finally {if (sampling) await cdp.send('HeapProfiler.stopSampling').catch(() => {});}
    }
    // Frame locations are suspects, not ownership proofs. Allocation sampling
    // is retained-allocation evidence; the scene/listener diffs are independent.
    for (const metric of diagnostic.metrics) {
      const byLocation = new Map();
      const add = (source, evidence, weight) => {
        const key = `${source.file}:${source.line}`, item = byLocation.get(key) || {activity: row.id, metric, slope: row.metrics[metric].slope,
          band: row.metrics[metric].band, floor: row.metrics[metric].floor, file: source.file, line: source.line, score: 0, evidence: []};
        item.score += weight; item.evidence.push(evidence); byLocation.set(key, item);
      };
      for (const cycle of diagnostic.cycles) {
        for (const l of cycle.newListeners) if ((metric === 'windowListeners' && l.target === 'window') || (metric === 'documentListeners' && l.target === 'document'))
          add(l, {kind: 'new listener after leave', cycle: cycle.cycle, type: l.type, scriptId: l.scriptId, column: l.column, identity: l.identity}, 100);
        for (const a of cycle.allocations.filter(a => /^(js|lib|packages)\//.test(a.file)).slice(0, 12))
          add(a, {kind: 'sampled retained allocation; attribution candidate', cycle: cycle.cycle, bytes: a.bytes, functionName: a.functionName,
            sceneObjects: ['sceneNodes', 'geometries', 'textures'].includes(metric) ? cycle.sceneObjects.slice(0, 8) : undefined}, a.bytes / 32768);
      }
      const ranked = [...byLocation.values()].sort((a, b) => b.score - a.score).slice(0, 10);
      report.findings.push({activity: row.id, metric, slope: row.metrics[metric].slope, band: row.metrics[metric].band, floor: row.metrics[metric].floor,
        interpretation: 'Trend finding; suspects require owner investigation, not a causal attribution', suspects: ranked,
        diagnosticCycles: diagnostic.cycles.length, diagnosticErrors: diagnostic.errors});
    }
  }
  function analysis() {
    const control = report.rows.find(r => r.id === 'control') || {id: 'control', series: [], reason: 'Control did not run'};
    const result = analyzeMountSoak({control, activities: report.rows.filter(r => r.id !== 'control')});
    report.rules = result.rules; report.control = result.control; report.activities = result.activities;
    return [report.control, ...report.activities];
  }
  try {
    if (process.platform !== 'darwin' || process.arch !== 'arm64') throw Error('Requires native arm64 macOS');
    if (!process.env.CHROME_PATH) throw Error('CHROME_PATH is required');
    phase('asset cache'); const cache = await assetCache();
    server = serve(cache); server.requestTimeout = 15000; server.headersTimeout = 10000; server.timeout = 30000;
    await bounded(new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);}), 10000, 'Static server');
    report.origin = `http://127.0.0.1:${server.address().port}`;
    const {PW_URL} = await import('../pw.mjs'), {chromium} = await import(PW_URL);
    phase('launch');
    const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking',
      '--disable-component-update', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-features=Translate,MediaRouter,OptimizationHints',
      '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
    report.chromeArgs = args;
    browser = await bounded(chromium.launch({executablePath: process.env.CHROME_PATH, headless: true, timeout: 120000, args}), 125000, 'Chrome launch');
    report.chromeVersion = browser.version();
    context = await browser.newContext({viewport: report.viewport, deviceScaleFactor: 1, serviceWorkers: 'block'});
    await context.route('**/*', route => {
      const url = route.request().url();
      if (/^(data|blob):/.test(url) || new URL(url).origin === report.origin) return route.continue();
      report.blockedRequests.push({phase: current, url}); return route.abort('blockedbyclient');
    });
    if (context.routeWebSocket) await context.routeWebSocket('**/*', route => {
      const url = new URL(route.url());
      if (['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) route.connectToServer();
      else {report.blockedRequests.push({phase: current, url: route.url(), kind: 'websocket'}); route.close();}
    });
    await context.addInitScript(seed => {
      // The world query freezes its rendered clock, not V2's UTC clock.
      // Anchor the ephemeral QA browser at working hours without stopping or
      // advancing native timers, performance.now(), rAF, casts or cooldowns.
      const nativeNow = Date.now.bind(Date), initial = nativeNow(), {epochMs, dayMs, hour} = seed.clock;
      const phase = ((initial - epochMs) % dayMs + dayMs) % dayMs;
      const seeded = Math.ceil(initial - phase + dayMs * hour / 24), offsetMs = seeded - initial;
      Date.now = () => nativeNow() + offsetMs;
      window.__mountSoakClock = {mode: 'constant UTC offset; native elapsed time, timers and rAF', targetHour: hour,
        nativeNowAtInit: initial, seededNowAtInit: seeded, offsetMs};
      localStorage.setItem(seed.key, JSON.stringify({coins: 40000, items: seed.items, stamps: [], daily: {day: '', earned: 0}}));
    }, report.seed);
    page = await context.newPage(); page.setDefaultTimeout(90000);
    page.on('pageerror', e => {report.pageErrors.push({phase: current, message: e.message, stack: e.stack}); event('error', {type: 'pageerror', phase: current, message: e.message});});
    page.on('console', m => {if (m.type() === 'error') report.consoleErrors.push({phase: current, message: m.text().slice(0, 2000)});});
    page.on('requestfailed', r => {if (!/ERR_ABORTED/.test(r.failure()?.errorText || '')) report.failedRequests.push({phase: current, path: new URL(r.url()).pathname, error: r.failure()?.errorText});});
    cdp = await context.newCDPSession(page);
    cdp.on('Debugger.scriptParsed', data => scripts.set(data.scriptId, {url: data.url, startLine: data.startLine}));
    await cdp.send('Debugger.enable'); await cdp.send('HeapProfiler.enable');
    phase('boot');
    await page.goto(report.origin + '/index.html' + QUERY, {waitUntil: 'domcontentloaded', timeout: 300000});
    await page.waitForFunction(() => !!window.__hp?.teleport, null, {timeout: 600000, polling: 1000});
    await page.waitForFunction(() => !document.getElementById('startBtn')?.classList.contains('loading'), null, {timeout: 600000, polling: 1000});
    phase('enter solo');
    await page.evaluate(() => {
      document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
      const solo = document.getElementById('mpSolo');
      (solo && !solo.disabled && getComputedStyle(solo).display !== 'none' ? solo : document.getElementById('startBtn'))?.click();
    });
    await page.waitForFunction(() => !document.getElementById('titleScreen') || document.getElementById('titleScreen').classList.contains('hidden'), null, {timeout: 180000, polling: 1000});
    Object.assign(report, await page.evaluate(() => ({tier: __hp.tier, gpu: __hp.gpu, effectiveProfile: __hp.bootProfile, clockSeed: __mountSoakClock})));
    if (!/swiftshader/i.test(report.gpu)) throw Error(`Renderer must be SwiftShader: ${report.gpu}`);
    await page.evaluate(() => {__hp.pinQuality(); for (const id of ['titleScreen', 'hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls', 'gpuWarn']) {const e = document.getElementById(id); if (e) e.style.display = 'none';}});
    phase('capture game');
    await bounded(page.evaluate(async () => {
      const {on} = await import('/js/gamehooks.js');
      const game = await new Promise(resolve => {const off = on('frame', (_dt, _time, game) => {off(); resolve(game);});});
      window.__mountSoak = {game, listenerIds: new WeakMap(), listenerSerial: 0, job: null};
      const q = window.__mountSoak; q.promptKind = null;
      q.offPrompt = on('prompt', act => {q.promptKind = act?.kind ?? null;});
      await game.v2.whenV2Ready(game);
    }), 180000, 'Game and v2 ready');
    // Complete onboarding through its controls so it cannot consume E/Space.
    if (await page.locator('.v2-origin-layer .v2-origin').count()) {
      const start = page.locator('.v2-origin-footer > button'); await start.focus(); await start.press('Enter');
      await page.waitForFunction(() => !document.querySelector('.v2-origin-layer'), null, {timeout: 90000});
      const story = page.locator('#v2-story-scene'); await story.waitFor({state: 'visible', timeout: 90000});
      const close = story.getByRole('button', {name: /^(Đóng|Close)$/}); await close.focus(); await close.press('Enter');
      await story.waitFor({state: 'hidden', timeout: 90000});
      report.onboarding = 'existing origin Start and story Close activated with keyboard';
    }
    await bounded(page.evaluate(async () => {await __hp.world.lmProc?.done;}), 300000, 'Landmark readiness');
    await page.waitForFunction(() => !!__hp.board3d && !!__mountSoak.game.kite && !!__mountSoak.game.life2, null, {timeout: 120000});
    report.locations = await page.evaluate(async () => {
      const {FISHING_SPOTS} = await import('/js/shared/fish_spots.js'), {KITE_SPOTS} = await import('/js/shared/kite_spots.js');
      const q = __mountSoak; q.table = __hp.board3d.tables().find(t => t.id === 'chess-lake') || __hp.board3d.tables()[0];
      q.fish = FISHING_SPOTS.find(s => s.zone === 'core'); q.kiteSpot = KITE_SPOTS.find(s => s.id === 'square' && s.zone === 'core') || KITE_SPOTS.find(s => s.zone === 'core');
      if (!q.table || !q.fish || !q.kiteSpot) throw Error('Required activity location missing');
      q.anchor = {x: q.table.x + 12, z: q.table.z + 12}; q.controlSpot = {x: q.table.x, z: q.table.z + 2};
      return {table: {id: q.table.id, x: q.table.x, z: q.table.z}, fish: {id: q.fish.id, x: q.fish.x, z: q.fish.z}, kite: {id: q.kiteSpot.id, x: q.kiteSpot.x, z: q.kiteSpot.z}, anchor: q.anchor, controlSpot: q.controlSpot};
    });
    await returnToAnchor(); await pause(5000);
    heartbeat = setInterval(() => write('progress.json', report), 15000);
    for (const id of selectedIds) {
      check();
      current = id; phase(id);
      const row = {id, hostLabel: HOST_LABEL, series: [], reason: null}; report.rows.push(row);
      for (let cycle = 1; cycle <= options.cycles; cycle++) {
        try {
          const proof = await bounded(mountAndLeave(id, cycle), 240000, `${id} cycle ${cycle} mount/leave`);
          const sample = await bounded(measure(cycle, proof), 120000, `${id} sample ${cycle}`);
          row.series.push(sample); event('cycle', {id, cycle, valid: true, mount: proof, metrics: Object.fromEntries(METRICS.map(k => [k, sample[k]]))});
        } catch (error) {
          row.series.push({cycle, at: new Date().toISOString(), hostLabel: HOST_LABEL, valid: false, mounted: false, reason: error.message, errorStack: error.stack});
          row.reason = `${id} could not mount or measure cycle ${cycle}: ${error.message}`;
          event('error', {id, cycle, message: row.reason});
          if (controller.signal.aborted) throw error;
          await recover(); break;
        }
        write(`${id}-series.json`, row);
      }
      write(`${id}-series.json`, row); write('progress.json', report);
    }
    for (const row of analysis()) {
      event('verdict', {id: row.id, verdict: row.verdict, reason: row.reason});
      if (row.verdict === 'LEAK') await diagnose(row);
    }
    report.measured = analysis().every(r => r.verdict !== 'UNMEASURED');
    if (report.pageErrors.length) report.error = `${report.pageErrors.length} unexpected page errors`;
    phase('complete');
  } catch (error) {
    report.error = error.stack || error.message; event('error', {phase: current, message: error.message});
    for (const id of selectedIds) if (!report.rows.some(r => r.id === id)) report.rows.push({id, hostLabel: HOST_LABEL, series: [], reason: `Runner aborted before ${id}: ${error.message}`});
    analysis(); report.phase = 'aborted';
  } finally {
    clearInterval(heartbeat);
    if (browser) await Promise.race([browser.close(), pause(10000)]).catch(error => {report.closeError = error.message;});
    if (server) {server.closeAllConnections(); await new Promise(resolve => server.close(resolve));}
    process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop);
    report.finishedAt = new Date().toISOString();
    report.scripts = Object.fromEntries(scripts);
    analysis(); write('mount_soak_mac.json', report); write('progress.json', report);
  }
  // Leaks deliberately leave the process successful. Missing measurements,
  // page errors, or missing diagnostics leave explicit incomplete evidence.
  if (!report.measured || report.error || report.diagnostics.some(d => d.cycles.length !== 3 || d.errors.length)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {console.error(error.stack || error.message); process.exitCode = 1;});
}

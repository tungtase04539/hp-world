// J3: fresh-browser, interleaved stall attribution. Runtime changes are response
// instrumentation only; the served source files and production defaults stay intact.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { once } from 'node:events';
import { createGzip, createGunzip, gzipSync, gunzipSync } from 'node:zlib';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openGame, args } from './launch.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const sha = value => createHash('sha256').update(value).digest('hex');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const cpu = () => os.cpus().reduce((a, c) => ({ idle: a.idle + c.times.idle,
  total: a.total + Object.values(c.times).reduce((x, y) => x + y, 0) }), { idle: 0, total: 0 });
export const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
export function signTest(deltas) {
  const nonzero = deltas.filter(x => x !== 0), n = nonzero.length, wins = nonzero.filter(x => x < 0).length;
  let combinations = 1, tail = 0;
  for (let k = 0; k <= n; k++) { if (k >= wins) tail += combinations; combinations *= (n - k) / (k + 1); }
  return { n, wins, ties: deltas.length - n, pDecreaseOneSided: tail / 2 ** n };
}
export function summarize(frames) {
  // The first completion has no preceding completion inside its scenario. Its
  // measured CPU duration is a conservative interval; never drop its upload or
  // compile stall merely because it is the first frame after mounting a bike.
  const v = frames.map(f => f.dt === null ? { ...f, dt: f.cpu } : f).filter(f => Number.isFinite(f.dt));
  const sorted = v.map(f => f.dt).sort((a, b) => a - b);
  const elapsedMs = sorted.reduce((a, b) => a + b, 0), q = f => sorted[Math.min(sorted.length - 1, Math.floor(f * sorted.length))] ?? null;
  return { frames: v.length, elapsedMs, fps: 1000 * v.length / elapsedMs, p95: q(.95), p99: q(.99),
    stalls33: sorted.filter(x => x > 33).length, stalls50: sorted.filter(x => x > 50).length,
    stalls33PerMinute: sorted.filter(x => x > 33).length * 60000 / elapsedMs,
    stalls50PerMinute: sorted.filter(x => x > 50).length * 60000 / elapsedMs,
    max: sorted.at(-1), callsMedian: median(v.map(f => f.calls)), renderP95: [...v.map(f => f.renderMs)].sort((a, b) => a - b)[Math.floor(v.length * .95)] };
}

export function idleBursts(frames) {
  const slow = frames.filter(f => f.scenario === 'idle' && f.start - frames[0].start > 15000 && f.renderMs > 15);
  const bursts = slow.filter((f, i) => !i || f.start - slow[i - 1].start > 200);
  return { rule: 'idle after 15s, render CPU >15ms; new burst after >200ms gap', frames: slow.length, bursts: bursts.length,
    medianBurstIntervalMs: median(bursts.slice(1).map((f, i) => f.start - bursts[i].start)), medianRenderMs: median(slow.map(f => f.renderMs)) };
}

function instrumentMain(source) {
  source = source.replace(/\r\n/g, '\n');
  function replace(needle, value) {
    if (source.split(needle).length !== 2) throw Error('J3 instrumentation no longer matches: ' + needle.slice(0, 90));
    source = source.replace(needle, value);
  }
  replace('  pumpAssetUploads(started ? 0 : 32);', '  window.__j3.begin(ts, started);\n  pumpAssetUploads(started ? 0 : 32);');
  replace("  gamehooks.emit('rendered');", "  gamehooks.emit('rendered');\n  window.__j3.end();");
  const phases = [
    ['uploads', 'pumpAssetUploads(started ? 0 : 32);'],
    ['farHide', 'world.updateFarHide(cullX, cullZ);'],
    ['instanceCull', 'updateInstanceCull(cullX, cullZ);'],
    ['instanceScan', 'autoRegisterInstances(scene);'],
    ['assets', 'updateAssets(dt, pState.pos);'],
    ['minimap', 'drawMinimap(pState.pos.x, pState.pos.z, pState.mounted ? pState.mounted.heading : pState.yaw, net ? net.markers() : undefined);'],
    ['hud', 'ui.setClock(dayNight.clockString);'],
    ['net', 'if (net) net.frame(dt, camera.position);'],
    ['daynight', 'const sky = dayNight.update(sceneDt, pState.pos, camera);'],
    ['traffic', 'const tStat = traffic.update(sceneDt, time, pState.pos, trafficView.position, trafficView);'],
    ['frameHooks', "gamehooks.emit('frame', dt, time, gameCtx);"],
    ['horizon', 'horizonCity.update(rcam, dayNight.night, dt);'],
    ['matrices', 'world.updateDynMatrices();'],
    ['render', 'if (composer) { scenePass.camera = rcam; composer.render(); }\n  else renderer.render(scene, rcam);'],
  ];
  for (const [name, statement] of phases) {
    const skip = ['farHide', 'instanceCull', 'instanceScan', 'minimap', 'hud', 'net'].includes(name);
    replace(statement, `window.__j3.phaseStart('${name}'); ${skip ? "if (!window.__j3.off('timers')) { " : ''}${statement}${skip ? ' }' : ''} window.__j3.phaseEnd('${name}');`);
  }
  replace('if (clockUITimer > 0.5)', "if (clockUITimer > 0.5 && !window.__j3.off('timers'))");
  replace('if (minimapTimer > 0.1)', "if (minimapTimer > 0.1 && !window.__j3.off('timers'))");
  return source;
}

function instrumentThree(source) {
  const draw = 'const program = setProgram( camera, scene, geometry, material, object );';
  const uniforms = 'const p_uniforms = program.getUniforms(),';
  for (const needle of [draw, uniforms]) if (source.split(needle).length !== 2) throw Error('Three r160 shader probe mismatch');
  // Only defer the draw while KHR reports an incomplete program. Keep compilation,
  // textures, buffers, shader variants and subsequent successful draws unchanged.
  const compile = 'material.onBeforeCompile( parameters, _this );';
  if (source.split(compile).length !== 2) throw Error('Three r160 compile observer mismatch');
  return source.replace(compile, compile + '\n\t\t\t\tglobalThis.__j3?.compiled(material, object, programCacheKey);')
    .replace(draw, draw + '\n\t\t\tif (program === null) return;')
    .replace(uniforms, "if (globalThis.__j3?.off('shaders') && !program.isReady()) { const s = globalThis.__j3; s.suppressed.shaderDraw = (s.suppressed.shaderDraw || 0) + 1; return null; }\n\t\t\t" + uniforms);
}

// Runs before any game scripts. No GL getParameter/readPixels/query is added by
// this observer. Sparse slow-call spans are correlated with the browser trace.
function browserProbe({ variant, deepGl }) {
  const texture = new Set(['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'generateMipmap']);
  const buffer = new Set(['bufferData', 'bufferSubData']);
  const programs = new Set(['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getProgramInfoLog', 'getShaderInfoLog']);
  const sync = new Set(['readPixels', 'getBufferSubData', 'getQueryParameter', 'clientWaitSync', 'waitSync', 'finish', 'flush', 'getError', 'getParameter', 'checkFramebufferStatus']);
  const uniform = new Set(['uniform1f', 'uniform1fv', 'uniform2f', 'uniform2fv', 'uniform3f', 'uniform3fv', 'uniform4f', 'uniform4fv',
    'uniform1i', 'uniform1iv', 'uniform2iv', 'uniform3iv', 'uniform4iv', 'uniformMatrix2fv', 'uniformMatrix3fv', 'uniformMatrix4fv']);
  const draws = new Set(['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']);
  const s = window.__j3 = { variant, active: false, scenario: null, frames: [], longTasks: [], slow: [], heap: [], compiles: [],
    current: null, last: null, phases: {}, api: {}, suppressed: {}, calls: 0, triangles: 0, renderMs: 0, startHeapAt: 0,
    off(name) { return this.active && this.variant === name; },
    compiled(material, object, key) {
      if (!this.active) return;
      const ancestry = []; for (let o = object; o && ancestry.length < 6; o = o.parent) ancestry.push(o.name || o.type);
      this.compiles.push({ at: performance.now(), frame: this.frames.length, material: material.name || material.type, ancestry, key });
    },
    span(name, start, end) {
      if (end - start < 2 || !this.active) return;
      this.slow.push({ name, start, duration: end - start, frame: this.frames.length,
        ...(end - start >= 10 && !['render', 'uploads', 'matrices'].includes(name) ? { stack: new Error().stack } : {}) });
      performance.measure('j3:' + name, { start, end });
      performance.clearMeasures('j3:' + name);
    },
    phaseStart(name) { if (this.active) this.phases[name] = performance.now(); },
    phaseEnd(name) { if (this.active) { const now = performance.now(), start = this.phases[name]; this.current.phase[name] = now - start; this.span(name, start, now); } },
    begin(raf, started) {
      if (!this.active || !started) return;
      const start = performance.now();
      this.current = { i: this.frames.length, scenario: this.scenario, start, raf, phase: {} };
      this.calls = 0; this.triangles = 0; this.renderMs = 0;
    },
    end() {
      if (!this.active || !this.current) return;
      const end = performance.now(), h = window.__hp, f = this.current;
      Object.assign(f, { end, dt: this.last === null ? null : end - this.last, cpu: end - f.start,
        calls: this.calls, triangles: this.triangles, renderMs: this.renderMs,
        programs: h.renderer.info.programs.length, textures: h.renderer.info.memory.textures,
        geometries: h.renderer.info.memory.geometries, api: this.api, suppressed: this.suppressed,
        x: h.pState.pos.x, z: h.pState.pos.z, speed: h.pState.mounted?.vel || 0 });
      this.frames.push(f); this.last = end; this.current = null; this.api = {}; this.suppressed = {};
      performance.measure('j3:frame:' + f.i, { start: f.start, end });
      performance.clearMeasures('j3:frame:' + f.i);
      if (end - this.startHeapAt > 1000) { this.startHeapAt = end; this.heap.push({ at: end, used: performance.memory?.usedJSHeapSize, total: performance.memory?.totalJSHeapSize }); }
    },
  };
  new PerformanceObserver(list => { if (s.active) for (const e of list.getEntries()) s.longTasks.push({ start: e.startTime, duration: e.duration, name: e.name }); }).observe({ type: 'longtask', buffered: false });
  for (const proto of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype].filter(Boolean)) {
    for (const name of new Set([...texture, ...buffer, ...programs, ...sync, ...(deepGl ? [...uniform, ...draws] : [])])) {
      const original = proto[name]; if (typeof original !== 'function') continue;
      Object.defineProperty(proto, name, { configurable: true, writable: true, value: function (...a) {
        if (!s.active) return original.apply(this, a);
        if (s.off('textures') && texture.has(name) || s.off('buffers') && name === 'bufferSubData' || s.off('uniforms') && uniform.has(name)) {
          s.suppressed[name] = (s.suppressed[name] || 0) + 1; return;
        }
        if (s.off('buffers') && name === 'bufferData' && ArrayBuffer.isView(a[1])) {
          const data = a[1], elementBytes = data.BYTES_PER_ELEMENT || 1;
          const bytes = a[4] ? a[4] * elementBytes : data.byteLength - (a[3] || 0) * elementBytes;
          s.suppressed.bufferDataPayload = (s.suppressed.bufferDataPayload || 0) + 1;
          return original.call(this, a[0], bytes, a[2]);
        }
        const start = performance.now();
        try { return original.apply(this, a); }
        finally {
          const end = performance.now(), v = s.api[name] ||= { n: 0, ms: 0, bytes: 0 };
          v.n++; v.ms += end - start;
          if (buffer.has(name)) v.bytes += a.find(x => ArrayBuffer.isView(x))?.byteLength || 0;
          s.span(name, start, end);
        }
      } });
    }
  }
  const nativeInterval = window.setInterval;
  window.setInterval = function (fn, delay, ...a) {
    if (typeof fn !== 'function' || delay < 400 || delay > 1100) return nativeInterval(fn, delay, ...a);
    return nativeInterval(function (...values) { if (s.off('timers')) { s.suppressed.interval = (s.suppressed.interval || 0) + 1; return; } return fn.apply(this, values); }, delay, ...a);
  };
}

async function startTrace(cdp) {
  await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', streamFormat: 'json',
    traceConfig: { recordMode: 'recordUntilFull', traceBufferSizeInKb: 524288,
      includedCategories: ['disabled-by-default-gpu.service', 'gpu', 'v8.gc', 'devtools.timeline', 'blink.user_timing', 'disabled-by-default-devtools.timeline.frame'] } });
}
async function finishTrace(cdp, file) {
  const complete = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.end');
  const result = await complete, zip = createGzip({ level: 1 }), dest = fs.createWriteStream(file);
  zip.pipe(dest); const finished = once(dest, 'finish');
  try {
    for (;;) { const part = await cdp.send('IO.read', { handle: result.stream, size: 1024 * 1024 });
      const bytes = Buffer.from(part.data, part.base64Encoded ? 'base64' : 'utf8');
      if (!zip.write(bytes)) await once(zip, 'drain');
      if (part.eof) break;
    }
    zip.end(); await finished;
  } finally { await cdp.send('IO.close', { handle: result.stream }); }
  return { file: path.basename(file), dataLoss: !!result.dataLossOccurred, bytes: fs.statSync(file).size };
}

const legs = [
  // Follow the map road centre, with an offset inside the right carriageway.
  // The old v2 offset was outside the asphalt and repeatedly hit the kerb.
  { name: 'Quang Trung', start: [-240, 120.8], end: [-1000, 273.5] },
  { name: 'Dien Bien Phu', start: [80, -456.6], end: [620, -448.5] },
];
async function routeLeg(g, leg, seconds) {
  const h = Math.atan2(leg.end[0] - leg.start[0], leg.end[1] - leg.start[1]);
  await g.pg.evaluate(({ leg, h }) => {
    const hp = __hp, s = __j3; s.active = false;
    hp.teleport(...leg.start, h + Math.PI, .18, 8);
    const v = hp.vehicles.find(v => v.type === 'motorbike');
    if (!v) throw Error('No motorbike');
    v.pos.set(leg.start[0], hp.gh(...leg.start), leg.start[1]); v.mesh.position.copy(v.pos); v.heading = h; v.vel = 0; hp.mount(v);
    s.last = null; s.scenario = 'route'; s.active = true;
  }, { leg, h });
  await g.pg.keyboard.down('w');
  const start = Date.now(), samples = []; let held = null;
  try {
    while (Date.now() - start < seconds * 1000) {
      const v = await g.pg.evaluate(() => ({ x: __hp.pState.pos.x, z: __hp.pState.pos.z, heading: __hp.vehicle()?.heading, speed: __hp.vehicle()?.vel }));
      samples.push({ ms: Date.now() - start, ...v });
      const dx = leg.end[0] - leg.start[0], dz = leg.end[1] - leg.start[1], len = Math.hypot(dx, dz);
      const progress = ((v.x - leg.start[0]) * dx + (v.z - leg.start[1]) * dz) / len;
      const target = [leg.start[0] + dx / len * (progress + 20), leg.start[1] + dz / len * (progress + 20)];
      const desired = Math.atan2(target[0] - v.x, target[1] - v.z), error = Math.atan2(Math.sin(desired - v.heading), Math.cos(desired - v.heading));
      const key = Math.abs(error) < .025 ? null : error > 0 ? 'a' : 'd';
      if (key !== held) { if (held) await g.pg.keyboard.up(held); if (key) await g.pg.keyboard.down(key); held = key; }
      await sleep(200);
    }
  } finally { await g.pg.keyboard.up('w'); if (held) await g.pg.keyboard.up(held); }
  return { ...leg, samples, movingFraction: samples.filter(x => Math.abs(x.speed) > 1).length / samples.length };
}

async function run(item, cfg) {
  const file = path.join(cfg.out, item.id + '.json');
  if (fs.existsSync(file)) {
    const existing = JSON.parse(fs.readFileSync(file));
    if (existing.done) {
      if (cfg.resume) return;
      throw Error('Completed run exists; use --resume or a new --out: ' + file);
    }
    // Preserve interrupted attempts before retrying. Completed pair members are
    // never overwritten; repeat a split pair in a separate output directory.
    const suffix = '.attempt-' + new Date().toISOString().replace(/[:.]/g, '-');
    if (existing.trace?.file && fs.existsSync(path.join(cfg.out, existing.trace.file))) {
      const oldTrace = path.join(cfg.out, existing.trace.file), name = item.id + suffix + '.trace.json.gz';
      fs.renameSync(oldTrace, path.join(cfg.out, name)); existing.trace.file = name;
    }
    fs.writeFileSync(path.join(cfg.out, item.id + suffix + '.json'), JSON.stringify(existing));
  }
  const row = { ...item, startedAt: new Date().toISOString(), sourceHash: cfg.sourceHash, probeHash: cfg.probeHash,
    revision: cfg.revision, seconds: cfg.seconds, routeVersion: 3, deepGl: cfg.deepGl, traceEnabled: cfg.trace && item.variant !== 'traceoff',
    method: 'Centre idle, then two real-key motorbike legs inside the mapped carriageway; explicit initial pose/mount at each road. Traffic on, visible HUD, clear noon, fixed seed, fresh browser. No quiet-host gate.' };
  const save = () => fs.writeFileSync(file, JSON.stringify(row) + '\n'); save();
  console.log('START', item.id);
  process.env.HPW_GPU = item.adapter;
  let g, ownedBrowser, cdp, traceRunning = false, profileRunning = false, sampler;
  const c0 = cpu(), wall = Date.now();
  try {
    g = await openGame({ port: cfg.port, quality: 'auto', seed: 314159, blockServiceWorkers: true, captureNetwork: true,
      extra: `&qaTier=${item.tier}&weather=clear&time=12&timefreeze=1&server=`,
      chromeArgs: item.variant === 'gc' ? ['--js-flags=--max-old-space-size=8192 --max-semi-space-size=128'] : [],
      beforeNavigate: async pg => {
        ownedBrowser = pg.context().browser();
        await pg.addInitScript(browserProbe, { variant: item.variant, deepGl: cfg.deepGl });
        await pg.route('**/js/main.js', async route => { const response = await route.fetch(), original = await response.text(), body = instrumentMain(original);
          row.instrumentedMainHash = sha(body); await route.fulfill({ response, body }); });
        await pg.route('**/lib/three.module.js', async route => { const response = await route.fetch(), body = instrumentThree(await response.text());
          row.instrumentedThreeHash = sha(body); await route.fulfill({ response, body }); });
      } });
    if (!g.hpReadyMs) throw Error('Game failed to boot');
    row.hp = { tier: g.tier, gpu: g.gpu }; row.chrome = g.br.version(); row.boot = { hpReadyMs: g.hpReadyMs, startReadyMs: g.startReadyMs };
    if (g.tier !== item.tier || !new RegExp(item.adapter === 'dgpu' ? 'NVIDIA|RTX' : 'AMD|Radeon').test(g.gpu)) throw Error('Wrong physical adapter or TIER');
    save(); console.log('BOOT', item.id, JSON.stringify(row.hp));
    await g.pg.evaluate(() => {
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
      document.querySelector('[data-coach="resident.later"]')?.click();
      const h = __hp, s = __j3, original = h.renderer.render;
      h.renderer.render = function (...a) {
        const t = performance.now(), result = original.apply(this, a);
        if (s.active) { s.calls += h.renderer.info.render.calls; s.triangles += h.renderer.info.render.triangles; s.renderMs += performance.now() - t; }
        if (s.off('flush')) h.renderer.getContext().flush();
        return result;
      };
      s.spawn = h.pState.pos.toArray(); s.traffic = h.traffic.stats();
      s.parallelCompile = !!h.renderer.extensions.get('KHR_parallel_shader_compile');
    });
    cdp = await g.ctx.newCDPSession(g.pg);
    if (item.variant === 'gc') await cdp.send('HeapProfiler.collectGarbage');
    if (cfg.profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start'); profileRunning = true; }
    if (row.traceEnabled) { await startTrace(cdp); traceRunning = true; }
    row.hostCpu = []; let lastCpu = cpu();
    sampler = setInterval(() => { const now = cpu(); row.hostCpu.push(100 * (1 - (now.idle - lastCpu.idle) / (now.total - lastCpu.total))); lastCpu = now; }, 1000);
    await g.pg.evaluate(() => { __j3.scenario = 'idle'; __j3.last = null; __j3.active = true; });
    await sleep(cfg.seconds * 1000);
    row.legs = [];
    for (const leg of legs) row.legs.push(await routeLeg(g, leg, cfg.seconds / 2));
    const raw = await g.pg.evaluate(() => { const s = __j3; s.active = false; return { timeOrigin: performance.timeOrigin, frames: s.frames, longTasks: s.longTasks, slow: s.slow, heap: s.heap, spawn: s.spawn, traffic: s.traffic, compiles: s.compiles, parallelCompile: s.parallelCompile,
      finish: { tier: __hp.tier, gpu: __hp.gpu, position: __hp.pState.pos.toArray(), programs: __hp.renderer.info.programs.length, textures: __hp.renderer.info.memory.textures } }; });
    Object.assign(row, raw); clearInterval(sampler); sampler = null;
    save(); console.log('SAMPLED', item.id, row.frames.length, 'frames');
    if (profileRunning) { const { profile } = await cdp.send('Profiler.stop'); profileRunning = false;
      row.profile = item.id + '.cpuprofile.json.gz'; fs.writeFileSync(path.join(cfg.out, row.profile), gzipSync(JSON.stringify(profile))); }
    if (traceRunning) { row.trace = await finishTrace(cdp, path.join(cfg.out, item.id + '.trace.json.gz')); traceRunning = false; }
    row.uaMemory = await g.pg.evaluate(async () => {
      if (typeof performance.measureUserAgentSpecificMemory !== 'function') return { unavailable: 'API not exposed (plain HTTP is not cross-origin isolated)', heapFallback: performance.memory?.usedJSHeapSize };
      try { return await performance.measureUserAgentSpecificMemory(); } catch (e) { return { unavailable: e.name + ': ' + e.message }; }
    });
    row.scenarios = Object.fromEntries(['idle', 'route'].map(name => [name, summarize(row.frames.filter(f => f.scenario === name))]));
    const measured = row.frames.map(f => f.dt === null ? { ...f, dt: f.cpu, firstFrameCpuBound: true } : f);
    row.worst = measured.sort((a, b) => b.dt - a.dt).slice(0, 10);
    row.steadyWorst = measured.filter(f => f.start - row.frames[0].start > 15000).slice(0, 10);
    row.errors = g.errors; row.failedResponses = g.failedResponses;
    row.networkFailures = g.networkFailures.map(x => ({ path: new URL(x.url).pathname, error: x.error }));
    row.done = true;
    console.log('DONE', item.id, JSON.stringify({ hp: row.hp, scenarios: row.scenarios, moving: row.legs.map(x => x.movingFraction), errors: row.errors.length }));
  } catch (e) { row.failure = e.stack; console.error('FAILED', item.id, e.message); }
  finally {
    if (sampler) clearInterval(sampler);
    if (profileRunning) try { await cdp.send('Profiler.stop'); } catch {}
    if (traceRunning) try { row.trace = await finishTrace(cdp, path.join(cfg.out, item.id + '.trace.json.gz')); } catch (e) { row.traceFailure = e.message; }
    if (g) { row.errors = g.errors; row.failedResponses ||= g.failedResponses;
      row.networkFailures ||= g.networkFailures.map(x => ({ path: new URL(x.url).pathname, error: x.error }));
      await g.close(); }
    else if (ownedBrowser) await ownedBrowser.close();
    const c1 = cpu(); row.hostCpuWholeRun = 100 * (1 - (c1.idle - c0.idle) / (c1.total - c0.total)); row.wallMs = Date.now() - wall; save();
  }
  return row;
}

export async function extractTrace(row, dir) {
  if (!row.trace) return null;
  // Chrome emits one trace event per line. Full traces exceed V8's maximum string
  // length, so parse the gzip incrementally and retain only useful timing spans.
  const input = fs.createReadStream(path.join(dir, row.trace.file)).pipe(createGunzip());
  const lines = createInterface({ input, crlfDelay: Infinity }), metadata = [], markers = [], complete = [], traceStats = {};
  let count = 0;
  for await (const line of lines) {
    const text = line.trim(); if (!text.startsWith('{') || !text.includes('"ph":')) continue;
    const eventText = text.replace(/\],"metadata":\s*$/, '').replace(/,$/, '');
    const e = JSON.parse(eventText); count++;
    if (e.ph === 'M') metadata.push(e);
    if (/^j3:frame:\d+$/.test(e.name)) markers.push(e);
    if (e.ph !== 'X' || !(e.dur > 0)) continue;
    if (e.dur >= 200 || /GC|Scavenge|MarkCompact/.test(e.name)) complete.push({ name: e.name, cat: e.cat, pid: e.pid, tid: e.tid, ts: e.ts, dur: e.dur,
      ...(e.tdur !== undefined ? { tdur: e.tdur } : {}), ...(e.args?.data?.functionName ? { functionName: e.args.data.functionName } : {}) });
    if (/WaitFor|GetProgramiv|ReadPixels|ClientWait|CheckFramebuffer|GLES2Implementation::|MinorGC|MajorGC|V8.GC_SCAVENGER$|V8.GC_MARK_COMPACTOR$/.test(e.name)) {
      const v = traceStats[e.name] ||= { count: 0, totalMs: 0, maxMs: 0, over10ms: 0 };
      v.count++; v.totalMs += e.dur / 1000; v.maxMs = Math.max(v.maxMs, e.dur / 1000); if (e.dur > 10000) v.over10ms++;
    }
  }
  const anchor = markers.find(e => e.name === 'j3:frame:0');
  if (!anchor) return { error: 'No frame clock anchor', events: count };
  const offset = anchor.ts / 1000 - row.frames[0].start;
  const measured = row.frames.map(f => f.dt === null ? { ...f, dt: f.cpu, firstFrameCpuBound: true } : f).sort((a, b) => b.dt - a.dt);
  const worst = measured.slice(0, 10), steady = measured.filter(f => f.start - row.frames[0].start > 15000).slice(0, 10);
  const periodic = measured.filter(f => f.scenario === 'idle' && f.start - row.frames[0].start > 15000 && !f.api.getProgramInfoLog)
    .sort((a, b) => b.renderMs - a.renderMs).slice(0, 10);
  const windows = [...new Map([...worst, ...steady, ...periodic].map(f => [f.i, f])).values()].map(f => {
    const start = (f.end - f.dt + offset) * 1000, end = (f.end + offset) * 1000;
    const overlap = complete.filter(e => e.ts < end && e.ts + e.dur > start);
    return { frame: f.i, scenario: f.scenario, dt: f.dt, cpu: f.cpu, calls: f.calls, renderMs: f.renderMs,
      api: f.api, phase: f.phase, startUs: start, endUs: end,
      events: overlap.sort((a, b) => b.dur - a.dur).slice(0, 100).map(e => ({ name: e.name, cat: e.cat, pid: e.pid, tid: e.tid, startUs: e.ts, durationMs: e.dur / 1000,
        ...(e.tdur !== undefined ? { threadCpuMs: e.tdur / 1000 } : {}), ...(e.functionName ? { functionName: e.functionName } : {}) })) };
  });
  const gc = complete.filter(e => /GC|Scavenge|MarkCompact/.test(e.name) && e.ts >= (row.frames[0].start + offset) * 1000);
  const main = complete.filter(e => e.pid === anchor.pid && e.tid === anchor.tid);
  const periodicFrames = row.frames.filter(f => f.scenario === 'idle' && f.start - row.frames[0].start > 15000 && f.renderMs > 15);
  const periodicEvidence = periodicFrames.map(f => {
    const start = (f.start + offset) * 1000, end = (f.end + offset) * 1000;
    const overlap = main.filter(e => e.ts < end && e.ts + e.dur > start);
    const animate = overlap.filter(e => e.functionName === 'animate').sort((a, b) => Math.abs(a.ts - start) - Math.abs(b.ts - start))[0];
    const clipped = e => Math.max(0, Math.min(end, e.ts + e.dur) - Math.max(start, e.ts)) / 1000;
    const duration = pattern => overlap.filter(e => pattern.test(e.name)).reduce((n, e) => n + clipped(e), 0);
    // Include incremental GC while counting nested V8 spans only once.
    const gcSpans = overlap.filter(e => /GC|Scavenge|MarkCompact/.test(e.name)).sort((a, b) => a.ts - b.ts);
    let gcUnionUs = 0, gcEnd = start;
    for (const e of gcSpans) { const from = Math.max(start, e.ts, gcEnd), to = Math.min(end, e.ts + e.dur);
      if (to > from) gcUnionUs += to - from; gcEnd = Math.max(gcEnd, to); }
    return { frame: f.i, at: f.start, dt: f.dt, cpu: f.cpu, renderMs: f.renderMs, calls: f.calls,
      animateWallMs: animate?.dur / 1000, animateThreadCpuMs: animate?.tdur / 1000,
      gcMs: gcUnionUs / 1000, gcEvents: gcSpans.map(e => ({ name: e.name, clippedMs: clipped(e) })),
      waitMs: duration(/^CommandBufferProxyImpl::WaitFor(GetOffset|Token)$/),
      shaderMs: f.api.getProgramInfoLog?.ms || 0, bufferMs: (f.api.bufferData?.ms || 0) + (f.api.bufferSubData?.ms || 0),
      textureMs: Object.entries(f.api).filter(([k]) => /tex.*Image|generateMipmap/i.test(k)).reduce((n, [, v]) => n + v.ms, 0),
      slowApi: Object.entries(f.api).filter(([, v]) => v.ms > 2), phase: f.phase };
  });
  const frameIds = new Set(markers.map(e => Number(e.name.slice('j3:frame:'.length))));
  return { extractionVersion: 2, events: count, offsetMs: offset, metadata, windows, traceStats, frameMarkers: markers.length,
    firstFrame: markers[0]?.name, lastFrame: markers.at(-1)?.name,
    coverage: { rawFrames: row.frames.length, tracedFrames: frameIds.size, missingFrames: row.frames.filter(f => !frameIds.has(f.i)).length,
      worstCovered: worst.every(f => frameIds.has(f.i)), traceDataLoss: row.trace.dataLoss },
    renderer: { pid: anchor.pid, tid: anchor.tid }, periodicEvidence,
    periodic: { ...idleBursts(row.frames), medianGcMs: median(periodicEvidence.map(f => f.gcMs)),
      medianWaitMs: median(periodicEvidence.map(f => f.waitMs)),
      medianAnimateWallMs: median(periodicEvidence.map(f => f.animateWallMs).filter(Number.isFinite)),
      medianAnimateThreadCpuMs: median(periodicEvidence.map(f => f.animateThreadCpuMs).filter(Number.isFinite)) },
    gc: { count: gc.length, maxMs: Math.max(0, ...gc.map(e => e.dur / 1000)), names: [...new Set(gc.map(e => e.name))] } };
}

export function summarizeProfile(row, trace, profile) {
  if (!Number.isFinite(trace.offsetMs)) throw Error('CPU profile requires a trace frame-clock anchor');
  if (profile.samples.length !== profile.timeDeltas.length) throw Error('CPU profile sample/delta mismatch');
  const nodes = new Map(profile.nodes.map(n => [n.id, n.callFrame]));
  let timeUs = profile.startTime;
  const samples = profile.samples.map((id, i) => ({ id, atUs: timeUs += profile.timeDeltas[i] }));
  const frames = row.frames.filter(f => f.scenario === 'idle' && f.start - row.frames[0].start > 15000 && !f.api.getProgramInfoLog);
  const buckets = { slow: [], other: [] }, hits = { slow: new Map(), other: new Map() };
  let cursor = 0;
  for (const f of frames) {
    const startUs = (f.start + trace.offsetMs) * 1000, endUs = (f.end + trace.offsetMs) * 1000;
    while (cursor < samples.length && samples[cursor].atUs < startUs) cursor++;
    const bucket = f.renderMs > 15 ? 'slow' : 'other';
    let count = 0, previousUs = startUs, maxGapUs = 0;
    while (cursor < samples.length && samples[cursor].atUs < endUs) {
      const s = samples[cursor++], call = nodes.get(s.id);
      if (!call) throw Error('Unknown CPU profile node: ' + s.id);
      const key = JSON.stringify([call.functionName, call.url, call.lineNumber, call.columnNumber]);
      hits[bucket].set(key, (hits[bucket].get(key) || 0) + 1);
      maxGapUs = Math.max(maxGapUs, s.atUs - previousUs); previousUs = s.atUs; count++;
    }
    maxGapUs = Math.max(maxGapUs, endUs - previousUs);
    buckets[bucket].push({ frame: f.i, renderMs: f.renderMs, cpuMs: f.cpu, calls: f.calls,
      samples: count, maxSampleGapMs: maxGapUs / 1000, api: f.api });
  }
  const groups = Object.fromEntries(Object.entries(buckets).map(([key, frames]) => {
    const count = frames.reduce((n, f) => n + f.samples, 0), api = {};
    for (const f of frames) for (const [name, value] of Object.entries(f.api)) {
      const entry = api[name] ||= { calls: 0, wallMs: 0 }; entry.calls += value.n; entry.wallMs += value.ms;
    }
    return [key, { frames: frames.length, samples: count, framesWithoutSamples: frames.filter(f => !f.samples).length,
      medianRenderMs: median(frames.map(f => f.renderMs)), medianCpuMs: median(frames.map(f => f.cpuMs)),
      medianCalls: median(frames.map(f => f.calls)), medianMaxSampleGapMs: median(frames.map(f => f.maxSampleGapMs)),
      topSelf: [...hits[key]].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([identity, n]) => {
        const [name, url, line, column] = JSON.parse(identity);
        return { name, url, line: line + 1, column: column + 1, samples: n, share: count ? n / count : null };
      }), api, frameEvidence: frames.map(({ api, ...f }) => f) }];
  }));
  if (frames.length && !Object.values(groups).some(g => g.samples)) throw Error('CPU profile does not overlap trace-clock frames');
  return { hp: row.hp, profile: row.profile, trace: row.trace.file, offsetMs: trace.offsetMs,
    rule: 'Idle after 15s; exclude getProgramInfoLog frames; slow means render >15ms. Samples use the CDP trace clock.',
    caveat: 'Self-sample counts are descriptive, not CPU execution times. Sampling and deep GL instrumentation add overhead; this is not an A/B performance result. Sample gaps do not identify scheduler waits.',
    profileStartUs: profile.startTime, profileEndUs: profile.endTime, groups };
}

function report(root, verdictFile) {
  const records = [], incomplete = [];
  function visit(dir) { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && !['pinned-assets', 'node_modules'].includes(entry.name)) visit(file);
    else if (entry.isFile() && /\.json$/.test(entry.name) && !/trace-excerpts/.test(entry.name)) {
      try { const r = JSON.parse(fs.readFileSync(file)); if (r.id && r.done && r.frames) {
        r.scenarios = Object.fromEntries(['idle', 'route'].map(name => [name, summarize(r.frames.filter(f => f.scenario === name))]));
        records.push({ ...r, file, dir, artifact: path.relative(root, file).replaceAll('\\', '/'), orphan: dir.includes('interrupted-pair') });
      } else if (r.id && !r.done && r.startedAt) incomplete.push({ ...r, artifact: path.relative(root, file).replaceAll('\\', '/') }); } catch {}
    }
  } }
  visit(root);
  const valid = records.filter(r => r.seconds === 60), f = x => Number.isFinite(x) ? x.toFixed(2) : '-';
  const lines = ['# J3 intermittent stall diagnosis', '',
    'Generated by `node tools/qa/j3_stall_probe.mjs --report --out ' + root.replaceAll('\\', '/') + (verdictFile ? ' --verdict-file ' + verdictFile.replaceAll('\\', '/') : '') + '`. Every table cell is computed from saved per-frame JSON or CDP trace excerpts.', '',
    '## Method', '',
    'Fresh system Chrome through openGame/gpulock; real ANGLE D3D11 adapter, 1280x720 viewport, traffic on, visible HUD, seeded randomness, clear noon. Each full run measures 60 seconds idle at the default centre spawn, then 30 seconds on Quang Trung and 30 seconds on Dien Bien Phu. Each road has a labelled initial bike/pose fixture; movement afterwards uses real W/A/D keys. No quiet-host gate or CPU/FPS exclusions. Completed game render intervals are measured after the game frame cap; render calls sum all passes. AutoQuality is pinned in every run (webdriver also disables it); server= selects solo, so multiplayer net activity is not exercised.', '',
    'Local asset files are hard links: available GLBs from the main checkout, missing files from exact pinned Git blobs extracted to the results directory. No symlinks/junctions, no asset commits. Service workers are blocked. The UserAgentSpecificMemory API is unavailable without cross-origin isolation; raw results record this and the per-second performance.memory fallback. Long tasks and selected WebGL API costs are captured. Full traces are gzip files outside Git; each trace uses gpu.service, gpu, v8.gc and devtools.timeline plus frame clock markers.', '',
    'Instrumentation rewrites main.js/Three HTTP responses only and checks unique source anchors. A and B use identical JS observers. Textures suppress pixel upload/mipmap calls (visuals intentionally invalid); buffers suppress bufferSubData updates and bufferData payloads (dynamic visuals freeze); shaders defer draws whose real program reports KHR compilation incomplete; GC enlarges V8 young/old heaps and collects before sampling (does not guarantee zero GC); timers suppress the named culling/HUD/minimap/network blocks and 400-1100 ms intervals; flush explicitly submits commands after each render pass (does not remove GPU work or all waits). Traceoff retains JS observers but disables CDP tracing. Deep GL adds uniform/draw timing only in labelled diagnostic runs. These are diagnostic interventions, not production fixes. Suppressed-call counters are retained in raw frames. A failed manipulation cannot rule out its suspect.', '',
    '## GPU and TIER matrix', '',
    '| Run | Started UTC | __hp.gpu | __hp.tier | Scenario | >33 ms/min | >50 ms/min | p95 ms | p99 ms | FPS | Page/console errors |',
    '|---|---|---|---:|---|---:|---:|---:|---:|---:|---:|'];
  const matrix = new Map();
  for (const r of valid.filter(x => x.group === 'matrix').sort((a, b) => (a.routeVersion || 1) - (b.routeVersion || 1) || a.startedAt.localeCompare(b.startedAt)))
    matrix.set(r.adapter + '/' + r.hp.tier, r);
  for (const r of [...matrix.values()].sort((a, b) => a.adapter.localeCompare(b.adapter) || a.hp.tier - b.hp.tier)) for (const [scenario, s] of Object.entries(r.scenarios))
    lines.push(`| ${r.artifact} | ${r.startedAt} | ${r.hp.gpu} | ${r.hp.tier} | ${scenario} | ${f(s.stalls33PerMinute)} | ${f(s.stalls50PerMinute)} | ${f(s.p95)} | ${f(s.p99)} | ${f(s.fps)} | ${r.errors.length} |`);
  lines.push('', 'Matrix selection is the latest completed full run at the highest recorded route version for each GPU/TIER; it does not exclude slow runs or errors. Initial setup attempts and interrupted pair members are retained in the raw table. Route v2 repeatedly hit the kerb: use its idle results, and treat its route results as mostly stationary, not sustained driving. The first frame of each scenario/road has no preceding completion inside the window: aggregates use its CPU duration instead of dropping its compile/upload stall. Buffer B replaces new bufferData payloads with an equal-sized empty allocation, so allocation costs remain.', '',
    '## Raw full-run results', '', '| Artifact / run | GPU / tier | Scenario | >33 | >50 | Seconds | p95 | p99 | FPS | HTTP status failures | Failed requests |', '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const r of valid) for (const [scenario, s] of Object.entries(r.scenarios)) lines.push(`| ${r.artifact} | ${r.hp.gpu} / ${r.hp.tier} | ${scenario} | ${s.stalls33} | ${s.stalls50} | ${f(s.elapsedMs / 1000)} | ${f(s.p95)} | ${f(s.p99)} | ${f(s.fps)} | ${r.failedResponses.length} | ${r.networkFailures?.length ?? '-'} |`);
  const groups = new Map();
  for (const r of valid.filter(x => x.pair && !x.orphan)) { const key = [r.group, r.adapter, r.tier, r.probeHash, r.dir].join('/'); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r); }
  const paired = [];
  lines.push('', '## Paired results', '', 'Order is AB, BA, AB, BA, AB. Sign test is exact, one-sided for fewer stalls in B; ties are discarded. The independent replicate is the fresh-browser pair, not a frame. Medians are paired per-run counts; raw duration-normalized rates are in the matrix. No significance claim follows from a non-significant result.', '',
    '| Toggle / GPU / tier | Scenario | Pairs | Median A >33 | Median B >33 | Median delta >33 | Sign p >33 | Median A >50 | Median B >50 | Median delta >50 | Sign p >50 | Median FPS delta % |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const [key, runs] of groups) for (const scenario of ['idle', 'route']) {
    const pairs = [...new Set(runs.map(r => r.pair))].map(p => ({ a: runs.find(r => r.pair === p && r.variant === 'base'), b: runs.find(r => r.pair === p && r.variant !== 'base') })).filter(p => p.a && p.b);
    if (!pairs.length) continue;
    const as = pairs.map(p => p.a.scenarios[scenario]), bs = pairs.map(p => p.b.scenarios[scenario]);
    const d33 = as.map((a, i) => bs[i].stalls33 - a.stalls33), d50 = as.map((a, i) => bs[i].stalls50 - a.stalls50);
    const row = { key, scenario, pairs: pairs.map((p, i) => ({ a: p.a.artifact, b: p.b.artifact, hpA: p.a.hp, hpB: p.b.hp,
      a33: as[i].stalls33, b33: bs[i].stalls33, a50: as[i].stalls50, b50: bs[i].stalls50, aFps: as[i].fps, bFps: bs[i].fps,
      first: p.a.startedAt < p.b.startedAt ? 'A' : 'B', hoursBetween: Math.abs(Date.parse(p.a.startedAt) - Date.parse(p.b.startedAt)) / 3600000 })), medianA33: median(as.map(x => x.stalls33)), medianB33: median(bs.map(x => x.stalls33)), delta33: median(d33), sign33: signTest(d33),
      medianA50: median(as.map(x => x.stalls50)), medianB50: median(bs.map(x => x.stalls50)), delta50: median(d50), sign50: signTest(d50), fpsPercent: median(as.map((a, i) => 100 * (bs[i].fps / a.fps - 1))) };
    paired.push(row); lines.push(`| ${key.split('/').slice(0, 3).join(' / ')} | ${scenario} | ${pairs.length} | ${f(row.medianA33)} | ${f(row.medianB33)} | ${f(row.delta33)} | ${row.sign33.pDecreaseOneSided.toFixed(5)} | ${f(row.medianA50)} | ${f(row.medianB50)} | ${f(row.delta50)} | ${row.sign50.pDecreaseOneSided.toFixed(5)} | ${f(row.fpsPercent)} |`);
  }
  lines.push('', '## Paired periodic bursts', '', '| Toggle / GPU / tier | Pairs | Median A bursts | Median B bursts | Median B-A | Sign p |', '|---|---:|---:|---:|---:|---:|');
  for (const [key, runs] of groups) {
    const pairs = [...new Set(runs.map(r => r.pair))].map(p => [runs.find(r => r.pair === p && r.variant === 'base'), runs.find(r => r.pair === p && r.variant !== 'base')]).filter(p => p.every(Boolean));
    if (!pairs.length) continue;
    const a = pairs.map(p => idleBursts(p[0].frames).bursts), b = pairs.map(p => idleBursts(p[1].frames).bursts), d = a.map((n, i) => b[i] - n);
    lines.push(`| ${key.split('/').slice(0, 3).join(' / ')} | ${pairs.length} | ${f(median(a))} | ${f(median(b))} | ${f(median(d))} | ${signTest(d).pDecreaseOneSided.toFixed(5)} |`);
  }
  lines.push('', '## API and trace manipulation', '',
    'GL milliseconds are JS wall time (including scheduling), not GPU execution time. GC trace counts below use MinorGC/MajorGC once each; nested V8 events are not added again. The shader gate can still wait during first-use introspection after KHR completion.', '',
    '| Artifact | compileShader / linkProgram calls | Program-info-log ms | Texture API ms | Buffer API ms | readPixels / query / clientWait calls | Minor / major GC | Worst frames covered |',
    '|---|---:|---:|---:|---:|---:|---|---|');
  for (const r of valid) {
    const api = {}; for (const frame of r.frames) for (const [k, v] of Object.entries(frame.api)) { const n = api[k] ||= { n: 0, ms: 0 }; n.n += v.n; n.ms += v.ms; }
    const sum = pattern => Object.entries(api).filter(([k]) => pattern.test(k)).reduce((n, [, v]) => n + v.ms, 0);
    const file = path.join(r.dir, r.id + '.trace-excerpts.json'), tr = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;
    const g = tr?.traceStats;
    lines.push(`| ${r.artifact} | ${api.compileShader?.n || 0} / ${api.linkProgram?.n || 0} | ${f(api.getProgramInfoLog?.ms || 0)} | ${f(sum(/tex.*Image|generateMipmap/i))} | ${f(sum(/^buffer/))} | ${api.readPixels?.n || 0} / ${api.getQueryParameter?.n || 0} / ${api.clientWaitSync?.n || 0} | ${g?.MinorGC?.count ?? '-'} / ${g?.MajorGC?.count ?? '-'} | ${tr?.coverage?.worstCovered ?? '-'} |`);
  }
  lines.push('', '## Trace excerpts', '', 'Full worst-frame windows, thread metadata, event durations and trace coverage are in each `.trace-excerpts.json` next to the raw trace.', '', '| Run | Frame / scenario | dt ms | Render ms | Calls | GPU wait/event | Event ms |', '|---|---|---:|---:|---:|---|---:|');
  for (const r of valid.filter(x => x.group === 'matrix' || x.pair === 1)) {
    const file = path.join(r.dir, r.id + '.trace-excerpts.json'); if (!fs.existsSync(file)) continue;
    const trace = JSON.parse(fs.readFileSync(file));
    for (const w of (trace.windows || []).slice(0, 3)) {
      const e = w.events.find(e => /WaitFor|GetProgramiv|ReadPixels|ClientWait|MajorGC|MinorGC/.test(e.name));
      lines.push(`| ${r.artifact} | ${w.frame} / ${w.scenario} | ${f(w.dt)} | ${f(w.renderMs)} | ${w.calls} | ${e?.name || 'See full trace window'} | ${f(e?.durationMs)} |`);
    }
  }
  lines.push('', '## Manipulation and integrity checks', '', '| Run | Suppressed operations | Route moving fractions | Errors | Trace bytes / loss |', '|---|---|---|---:|---|');
  for (const r of valid) {
    const counts = {}; for (const frame of r.frames) for (const [k, n] of Object.entries(frame.suppressed)) counts[k] = (counts[k] || 0) + n;
    lines.push(`| ${r.artifact} | ${JSON.stringify(counts)} | v${r.routeVersion || 1}: ${r.legs.map(x => f(x.movingFraction)).join(', ')} | ${r.errors.length} | ${r.trace?.bytes ?? '-'} / ${r.trace?.dataLoss ?? '-'} |`);
  }
  lines.push('', '## Incomplete attempts', '', '| Artifact | Started UTC | Failure | Errors |', '|---|---|---|---:|');
  for (const r of incomplete) lines.push(`| ${r.artifact} | ${r.startedAt} | ${(r.failure || 'Interrupted before a complete sample').split('\n')[0]} | ${r.errors?.length ?? '-'} |`);
  lines.push('', '## Periodic idle frames', '',
    'Threshold: idle after 15 seconds, render CPU >15 ms. Adjacent frames within 200 ms form one burst. GC and wait times are clipped to the game CPU span on the renderer main thread; missing trace events cannot exclude uninstrumented driver waits.', '',
    '| Artifact | Frames | Bursts | Median interval ms | Median render ms | Median main-thread GC ms | Median traced wait ms |',
    '|---|---:|---:|---:|---:|---:|---:|');
  for (const r of valid) {
    const file = path.join(r.dir, r.id + '.trace-excerpts.json');
    const p = fs.existsSync(file) ? { ...idleBursts(r.frames), ...JSON.parse(fs.readFileSync(file)).periodic } : idleBursts(r.frames);
    lines.push(`| ${r.artifact} | ${p.frames} | ${p.bursts} | ${f(p.medianBurstIntervalMs)} | ${f(p.medianRenderMs)} | ${f(p.medianGcMs)} | ${f(p.medianWaitMs)} |`);
  }
  lines.push('', '## Verdict and checks', '');
  let verdict = { text: 'Diagnosis is still in progress. No production fix is committed. Do not treat early/short smoke runs as acceptance or a failed toggle as a ruled-out cause.', status: 'NO-GO: diagnosis incomplete' };
  if (verdictFile) verdict = JSON.parse(fs.readFileSync(verdictFile));
  lines.push(verdict.text, '', `Full runs: ${valid.length}; diagnostic/smoke runs retained separately: ${records.length - valid.length}.`, '', 'STATUS: ' + verdict.status, '');
  fs.writeFileSync(path.join(root, 'J3_REPORT.md'), lines.join('\n'));
  fs.writeFileSync(path.join(root, 'paired-summary.json'), JSON.stringify(paired, null, 2));
  console.log('REPORT', path.join(root, 'J3_REPORT.md'), valid.length, 'full runs');
}

async function main() {
  const A = args(), out = path.resolve(A.get('out', 'C:/Users/Admin/hp-world-work/jobs-out/J3/runs'));
  if (A.has('help')) {
    console.log('J3: --mode matrix|pairs --gpus igpu,dgpu --tiers 1,2,3 --port 18020 --out DIR');
    console.log('Pairs: --toggles textures,shaders,buffers,gc,timers,flush,traceoff --pairs 5 --skip-matrix');
    console.log('Diagnostics: --seconds 60 --profile --deep-gl --no-trace; --resume skips complete runs.');
    console.log('Offline: --extract [--resume] --out DIR; --profile-summary --out DIR; --report --out ROOT [--verdict-file JSON]');
    console.log('Raw JSON, probe snapshots and gzip traces belong outside Git. Every browser uses openGame/gpulock.');
    return;
  }
  fs.mkdirSync(out, { recursive: true });
  if (A.has('report')) { report(out, A.get('verdict-file')); return; }
  if (A.has('profile-summary')) {
    for (const file of fs.readdirSync(out).filter(x => x.endsWith('.json'))) {
      const row = JSON.parse(fs.readFileSync(path.join(out, file))); if (!row.done || !row.profile) continue;
      const trace = JSON.parse(fs.readFileSync(path.join(out, row.id + '.trace-excerpts.json')));
      const profile = JSON.parse(gunzipSync(fs.readFileSync(path.join(out, row.profile))));
      fs.writeFileSync(path.join(out, row.id + '.profile-summary.json'), JSON.stringify(summarizeProfile(row, trace, profile), null, 2));
      console.log('PROFILE', row.id);
    }
    return;
  }
  if (A.has('extract')) {
    for (const file of fs.readdirSync(out).filter(x => x.endsWith('.json') && !x.endsWith('.trace-excerpts.json'))) {
      const row = JSON.parse(fs.readFileSync(path.join(out, file))); if (!row.done || !row.trace) continue;
      const dest = path.join(out, row.id + '.trace-excerpts.json');
      if (A.has('resume') && fs.existsSync(dest) && JSON.parse(fs.readFileSync(dest)).extractionVersion === 2) continue;
      fs.writeFileSync(dest, JSON.stringify(await extractTrace(row, out), null, 2)); console.log('EXTRACTED', row.id);
    }
    return;
  }
  const cfg = { out, port: +A.get('port', '18020'), seconds: +A.get('seconds', '60'), trace: !A.has('no-trace'), profile: A.has('profile'), resume: A.has('resume'), deepGl: A.has('deep-gl'),
    sourceHash: sha(['js/main.js', 'js/assets.js', 'js/device.js'].map(x => fs.readFileSync(path.join(ROOT, x))).join('\n')),
    probeHash: sha(fs.readFileSync(fileURLToPath(import.meta.url))), revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim() };
  fs.copyFileSync(fileURLToPath(import.meta.url), path.join(out, 'probe-' + cfg.probeHash + '.mjs'));
  if (cfg.port < 18020 || cfg.port > 18039) throw Error('J3 ports must be 18020..18039');
  const tiers = A.get('tiers', '1,2,3').split(',').map(Number), adapters = A.get('gpus', 'igpu,dgpu').split(','), plan = [];
  const variants = A.get('toggles', 'textures,shaders,buffers,gc,timers,flush').split(',');
  if (variants.includes('uniforms') && !cfg.deepGl) throw Error('uniforms requires --deep-gl in both A and B');
  if (A.get('mode', 'matrix') === 'pairs' && !A.has('skip-matrix')) {
    for (const adapter of adapters) for (const tier of [1, 2, 3]) plan.push({ id: `matrix-${adapter}-t${tier}`, adapter, tier, variant: 'base', group: 'matrix' });
  }
  for (const adapter of adapters) for (const tier of tiers) {
    if (A.get('mode', 'matrix') === 'matrix') plan.push({ id: `${cfg.profile ? 'profile' : 'matrix'}-${adapter}-t${tier}`, adapter, tier, variant: 'base', group: cfg.profile ? 'profile' : 'matrix' });
    else for (const toggle of variants) for (let pair = 0; pair < +A.get('pairs', '5'); pair++) {
      for (const variant of pair % 2 ? [toggle, 'base'] : ['base', toggle]) plan.push({ id: `${toggle}-${adapter}-t${tier}-p${pair + 1}-${variant}`, adapter, tier, pair: pair + 1, variant, group: toggle });
    }
  }
  for (const item of plan) { const row = await run(item, cfg); if (row && !row.done) { process.exitCode = 1; break; } }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

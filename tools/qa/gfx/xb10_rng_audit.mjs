#!/usr/bin/env node
// Diagnostic only: the unchanged XB10 parity helpers own clocks, poses and pixels.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {virtualClockInit, startServer, makePlan, parseArgs} from './golden.mjs';
import {loadScenes} from './golden_lib.mjs';
import {enterSolo} from './perf_gate_lib.mjs';
import {programSourcesInit} from './xb10_programs.mjs';
import {parityClockInit, patchCellAtlasSource, standardView, parityProgramSources,
  installParityDrawAuditInPage, parityBoundsOverlap, auditParityDrawsInPage} from './xb10_probe.mjs';
import {canvasScreenshot} from './clip.mjs';
import {decodePng, comparePng} from './png.mjs';
import {sha256} from './xb10_perf_golden.mjs';

// ordinals are 1-based; each ordinal contributes four little-endian bytes to FNV-1a.
export function rngRecorderInit() {
  const seededRandom = Math.random, NativeDate = Date;
  const random = {}, dates = {}, views = [];
  let ordinal = 0, dateOrdinal = 0;
  function callsite() {
    const frames = String(new Error().stack).split('\n').slice(1);
    for (const frame of frames) {
      if (/\b(callsite|recordCall|randomRecorded|dateRecorded)\b/.test(frame)) continue;
      const match = frame.match(/(https?:\/\/[^\s)]+):(\d+):(\d+)/);
      if (match) return new URL(match[1]).pathname.replace(/^\//, '') + ':' + match[2] + ':' + match[3];
    }
    return 'unknown';
  }
  function recordCall(table, n) {
    const key = callsite();
    const row = table[key] ||= {count: 0, firstOrdinal: n, ordinalHash: 2166136261, ordinals: []};
    row.count++; row.ordinals.push(n);
    for (let shift = 0; shift < 32; shift += 8) row.ordinalHash = Math.imul(row.ordinalHash ^ (n >>> shift & 255), 16777619) >>> 0;
  }
  Math.random = function randomRecorded() { recordCall(random, ++ordinal); return seededRandom(); };
  globalThis.Date = new Proxy(NativeDate, {
    construct: function dateRecorded(target, args, newTarget) {
      if (!args.length) recordCall(dates, ++dateOrdinal);
      return Reflect.construct(target, args, newTarget);
    },
  });
  globalThis.__xb10RngAudit = {
    mark(id) { views.push({id, startOrdinal: ordinal, startDateOrdinal: dateOrdinal}); },
    snapshot() { return {ordinal, dateOrdinal, random, dates, views}; },
  };
}

// Pure comparison: no tolerances, callsite filtering or re-baselining.
export function compareRngTraces(a, b) {
  const divergent = [];
  for (const kind of ['random', 'dates']) {
    const A = a[kind] || {}, B = b[kind] || {};
    for (const key of [...new Set([...Object.keys(A), ...Object.keys(B)])].sort()) {
      const x = A[key], y = B[key];
      if (x?.count === y?.count && x?.firstOrdinal === y?.firstOrdinal && x?.ordinalHash === y?.ordinalHash &&
          JSON.stringify(x?.ordinals) === JSON.stringify(y?.ordinals)) continue;
      const ax = x?.ordinals || [], by = y?.ordinals || [];
      let firstDiffOrdinal = null;
      for (let i = 0; i < Math.max(ax.length, by.length); i++) {
        if (ax[i] !== by[i]) { firstDiffOrdinal = Math.min(ax[i] ?? Infinity, by[i] ?? Infinity); break; }
      }
      if (firstDiffOrdinal === null) firstDiffOrdinal = Math.min(x?.firstOrdinal ?? Infinity, y?.firstOrdinal ?? Infinity);
      divergent.push({key: kind === 'dates' ? 'DATE ' + key : key, countA: x?.count || 0,
        countB: y?.count || 0, firstDiffOrdinal: Number.isFinite(firstDiffOrdinal) ? firstDiffOrdinal : null});
    }
  }
  const av = new Map((a.views || []).map(v => [v.id, v])), bv = new Map((b.views || []).map(v => [v.id, v]));
  const viewsDiff = [];
  for (const id of new Set([...av.keys(), ...bv.keys()])) {
    const x = av.get(id), y = bv.get(id);
    const fields = ['startOrdinal', 'startDateOrdinal', 'rgbaSha256', 'glslSha256', 'render', 'settled'];
    const changed = fields.filter(k => JSON.stringify(x?.[k]) !== JSON.stringify(y?.[k]));
    if (!x || !y || changed.length) viewsDiff.push({id, changed, a: x ?? null, b: y ?? null});
  }
  return {divergent, viewsDiff};
}

export async function runRngAudit({profiles = 'T1,T3', boots = 2, out, views = 'std'} = {}) {
  profiles = Array.isArray(profiles) ? profiles : profiles.split(','); boots = Number(boots);
  if (!out || !Number.isInteger(boots) || boots < 2 || !['std', 'C4night'].includes(views) ||
      !profiles.length || new Set(profiles).size !== profiles.length || profiles.some(p => !['T1', 'T3'].includes(p))) throw Error('Invalid audit options');
  const root = process.cwd(); out = path.resolve(out); fs.mkdirSync(out, {recursive: true});
  const result = {schema: 'hp-xb10-rng-audit/1', startedAt: new Date().toISOString(), root,
    profiles, boots, views, seed: 314159, sourceHashes: Object.fromEntries(['js/world.js', 'js/audio.js', 'js/main.js', 'js/warmup.js',
      'tools/qa/gfx/xb10_rng_audit.mjs', 'tools/qa/gfx/xb10_probe.mjs', 'tools/qa/gfx/golden.mjs', 'tools/qa/gfx/xb10_programs.mjs']
      .map(file => [file, sha256(fs.readFileSync(path.join(root, file)))])), browserProcesses: 0, sessions: [], comparisons: [], fatal: null};
  const save = () => {
    fs.writeFileSync(path.join(out, 'audit.json'), JSON.stringify(result, null, 2) + '\n');
    const quote = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
    const rows = [['profile', 'a', 'b', 'key', 'countA', 'countB', 'firstDiffOrdinal']];
    for (const c of result.comparisons) for (const d of c.divergent) rows.push([c.profile, c.a, c.b, d.key, d.countA, d.countB, d.firstDiffOrdinal]);
    fs.writeFileSync(path.join(out, 'divergent.csv'), rows.map(r => r.map(quote).join(',')).join('\n') + '\n');
  };
  const traces = new Map(); let server, browser;
  save();
  try {
    server = await startServer(root, 0, {env: 'box'}); const port = server.server.address().port;
    const {chromium} = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser = await chromium.launch({executablePath: '/usr/bin/chromium', headless: true, timeout: 180000,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--disable-background-networking', '--disable-component-update', '--disable-sync', '--mute-audio',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']});
    result.browserProcesses = 1; result.chromium = browser.version(); save();
    const json = await loadScenes(path.join(root, 'tools/qa/gfx/golden_scenes.json'));
    const plan = makePlan(json, {...parseArgs(['--tree', root, '--render', 'pc', '--label', 'before', '--flags', 'gfx2=0', '--plan']), port});
    const std = JSON.parse(fs.readFileSync(new URL('../views_std.json', import.meta.url)));
    for (const profile of profiles) for (let boot = 1; boot <= boots; boot++) {
      const id = `${profile}-boot${boot}`, dir = path.join(out, id); fs.mkdirSync(dir, {recursive: true});
      const session = {id, profile, boot, errors: [], consoleErrors: [], httpErrors: [], requestFailures: [], views: [], closed: false};
      result.sessions.push(session); save(); console.log('Boot ' + id);
      const context = await browser.newContext({viewport: views === 'std' ? {width: 320, height: 180} : {width: 384, height: 216}, deviceScaleFactor: 1, serviceWorkers: 'block'});
      try {
        await context.addInitScript(parityClockInit, {seed: 314159, virtualSource: virtualClockInit.toString()});
        await context.addInitScript(rngRecorderInit);
        await context.addInitScript(programSourcesInit);
        const page = await context.newPage(); page.setDefaultTimeout(180000);
        const source = fs.readFileSync(path.join(root, 'js/cellsink.js'), 'utf8'), body = patchCellAtlasSource(source, 314159);
        session.cellAtlasInjection = {sourceSha256: sha256(source), injectedSha256: sha256(body), requests: 0};
        await page.route(/\/js\/cellsink\.js(?:\?.*)?$/, async route => {session.cellAtlasInjection.requests++; await route.fulfill({status: 200, contentType: 'text/javascript; charset=utf-8', body});});
        page.on('pageerror', e => {session.errors.push(e.message); save();});
        page.on('console', m => {if (m.type() === 'error' && session.consoleErrors.length < 200) session.consoleErrors.push(m.text().slice(0, 500));});
        page.on('response', r => {if (r.status() >= 400) session.httpErrors.push({path: new URL(r.url()).pathname, status: r.status()});});
        page.on('requestfailed', r => session.requestFailures.push({path: new URL(r.url()).pathname, error: r.failure()?.errorText}));
        const params = new URLSearchParams({qa: '1', server: 'off', aq: '0', qaTier: profile === 'T1' ? '1' : '3', qaProfile: profile,
          time: '17:20', timefreeze: '1', weather: 'clear', cityx: '1', assetsrc: 'local', gfx2: '0'});
        session.url = `http://127.0.0.1:${port}/index.html?${params}`; save();
        await page.goto(session.url, {waitUntil: 'domcontentloaded', timeout: 300000}); await enterSolo(page);
        if (!await page.evaluate(() => !!globalThis.__xb10RngAudit?.snapshot()?.ordinal)) throw Error('Seeded RNG recorder inactive');
        if (!session.cellAtlasInjection.requests) throw Error('Parity cellsink route unused');
        await page.evaluate(async () => {
          for (const d of document.querySelectorAll('dialog[open]')) d.close();
          (await import('/js/ui3/activity-overlay.js')).closeActivity(); (await import('/js/phone/registry.js')).closePhone();
          (await import('/js/ui.js')).closeDialogue(); document.querySelector('[data-coach="resident.later"]')?.click();
          for (const id of ['hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls', 'gpuWarn', 'minimap', 'demoToolbar']) {
            const el = document.getElementById(id); if (el) el.style.display = 'none';
          }
          const rt = __hp.post?.scenePass?.sceneRT; if (rt?.samples) {rt.samples = 0; rt.dispose();}
          window.__xb10StandardLens = {fov: __hp.camera.fov, near: __hp.camera.near, far: __hp.camera.far}; __hp.pinQuality(true);
        });
        await page.addStyleTag({content: 'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important} #minimap{display:none!important}'});
        Object.assign(session, await page.evaluate(async profile => {const h = __hp, {resolveProfile} = await import('/js/gfx/bench.js');
          return {tier: h.tier, gpu: h.gpu, ...resolveProfile(h, profile), parityWarmup: h.parityWarmup ?? null};}, profile));
        await page.evaluate(installParityDrawAuditInPage, {overlapSource: parityBoundsOverlap.toString(),
          bbox: views === 'C4night' ? {x: 91, y: 107, width: 1, height: 1} : {x: 287, y: 79, width: 33, height: 37}});
        await page.evaluate(async data => {await import('/js/gfx/golden_hook.js'); __hp.golden.load(data); __goldenClock.beginShot(60000);
          await __hp.golden.apply('C1', 'main', 'walk'); return __hp.golden.settle();}, plan.data);
        const selected = views === 'std' ? std : [{id: 'C4_night'}];
        for (const [index, view] of selected.entries()) {
          await page.evaluate(id => __xb10RngAudit.mark(id), view.id);
          let settle;
          if (views === 'std') settle = await standardView(page, view, index, {parity: true});
          else settle = await page.evaluate(async data => {
            for (const s of data.scenes) s.conditions = {night: {hour: '19:30', weather: 'clear', date: '2026-10-04'}};
            __hp.golden.load(data); __goldenClock.beginShot(95000); __goldenClock.hold();
            __xb10DrawAudit.enabled = true;
            const before = __hp.scene.onAfterRender; let sceneRender, serial = 0;
            __hp.scene.onAfterRender = function(...a) {before?.apply(this, a); sceneRender = {...__hp.renderer.info.render}; delete sceneRender.frame; serial++;};
            const renderedStep = async () => {const previous = serial; let steps = 0;
              do {await __goldenClock.step(1 / 30); steps++;} while (serial === previous && steps < 12);
              if (serial === previous) throw Error('No rendered C4 world frame');
            };
            await __hp.golden.apply('C4', 'night', 'walk'); __goldenClock.hold(); __hp.golden.pause(true);
            let previous = '', stable = 0; const samples = [], began = __goldenClock.wallNow();
            while (stable < 6 && __goldenClock.wallNow() - began < 240000) {
              await __goldenClock.step(1 / 30); const q = __hp.golden.state().queues, info = __hp.renderer.info;
              const sample = {...sceneRender, geometries: info.memory.geometries, textures: info.memory.textures, queues: q};
              const signature = JSON.stringify(sample), clear = !q.landmarks && !q.assets && !q.shopSigns && !q.horizon;
              stable = clear ? (signature === previous ? stable + 1 : 1) : 0; previous = signature; samples.push(sample);
            }
            let drawStable = 0; previous = ''; const counts = [];
            for (let i = 0; i < 30 && drawStable < 6; i++) {
              await renderedStep(); const current = JSON.stringify({calls: sceneRender.calls, triangles: sceneRender.triangles});
              drawStable = current === previous ? drawStable + 1 : 1; previous = current;
            }
            for (let i = 0; i < 8; i++) {await renderedStep(); counts.push({calls: sceneRender.calls, triangles: sceneRender.triangles});}
            __goldenClock.hold(); return {settled: stable >= 6 && drawStable >= 6, samples, counts};
          }, structuredClone(json));
          const programs = await parityProgramSources(page), sourceSet = programs.programs.map(p => p.sha256);
          const png = await canvasScreenshot(page, path.join(dir, view.id + '.png')), decoded = decodePng(png);
          const render = await page.evaluate(() => ({calls: __hp.renderer.info.render.calls, triangles: __hp.renderer.info.render.triangles}));
          const row = {id: view.id, rgbaSha256: sha256(decoded.data), glslSha256: sha256(JSON.stringify(sourceSet)), sourceSet,
            render, settled: settle.settled, settle}; session.views.push(row);
          await page.evaluate(row => Object.assign(__xb10RngAudit.snapshot().views.at(-1), row),
            {id: row.id, rgbaSha256: row.rgbaSha256, glslSha256: row.glslSha256, render, settled: row.settled});
          if (views === 'C4night') fs.writeFileSync(path.join(dir, 'draws.json.gz'), gzipSync(JSON.stringify(await page.evaluate(auditParityDrawsInPage))));
          // Save a complete trace at every view, so interruption retains the observed prefix.
          const trace = await page.evaluate(() => __xb10RngAudit.snapshot()); traces.set(id, trace);
          fs.writeFileSync(path.join(dir, 'trace.json.gz'), gzipSync(JSON.stringify(trace)));
          console.log(JSON.stringify({audit: id, view: view.id, ordinal: trace.ordinal, render, settled: row.settled, rgba: row.rgbaSha256})); save();
        }
      } finally {await context.close(); session.closed = true; save();}
      // Retain completed pairs even if a later boot reaches its external deadline.
      for (let a = 1; a < boot; a++) {
        const A = `${profile}-boot${a}`, B = id;
        const comparison = {profile, a: A, b: B, ...compareRngTraces(traces.get(A), traces.get(B)), pixels: []};
        for (const view of result.sessions.find(s => s.id === A).views) comparison.pixels.push({id: view.id,
          ...comparePng(path.join(out, A, view.id + '.png'), path.join(out, B, view.id + '.png'))});
        result.comparisons.push(comparison); save();
      }
    }
  } catch (error) {result.fatal = String(error.stack || error);}
  finally {
    if (browser) await browser.close(); if (server) {result.assetFallback = server.assetFallback; result.notFound = server.notFound; await server.close();}
    result.finishedAt = new Date().toISOString(); result.closed = true;
    result.pass = !result.fatal && result.sessions.length === profiles.length * boots && result.sessions.every(s => s.closed && !s.errors.length && s.views.length === (views === 'std' ? 24 : 1) && s.views.every(v => v.settled));
    save();
  }
  return result;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const options = {}; const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const key = args[i].replace(/^--/, '');
    if (!['profiles', 'boots', 'out', 'views'].includes(key) || !args[i + 1] || args[i + 1].startsWith('--')) throw Error('Unknown/missing option ' + args[i]);
    options[key] = args[++i];
  }
  const result = await runRngAudit(options); console.log(JSON.stringify({pass: result.pass, fatal: result.fatal, comparisons: result.comparisons.length}));
  if (!result.pass) process.exitCode = 1;
}

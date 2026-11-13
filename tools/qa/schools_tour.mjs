#!/usr/bin/env node
/** Deterministic school tour and native, leased-GPU acceptance probes. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {SCHOOLS, SCHOOL_ANCHORS} from '../../js/schools/data.js';

const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const round = v => Math.round(v * 1e6) / 1e6 || 0;
function polygonArea(school) {
  if (school.synth === 2) return 0;
  const p = school.poly || [];
  let twice = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    twice += p[i] * p[j + 1] - p[j] * p[i + 1];
  }
  return Math.abs(twice) / 2;
}
function roadPoint(gate, road = []) {
  let best, bestDistance = Infinity;
  for (let i = 1; i < road.length; i++) {
    const [ax, az] = road[i - 1], [bx, bz] = road[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((gate.x - ax) * dx + (gate.z - az) * dz) / (dx * dx + dz * dz || 1)));
    const point = {x: ax + t * dx, z: az + t * dz}, d = distance(point, gate);
    if (d < bestDistance) {best = point; bestDistance = d;}
  }
  return best;
}
function stopFor(id, lv, school, gate = school.gate) {
  const target = {x: round(gate.x), z: round(gate.z)}, point = roadPoint(target, school.road);
  let dx = point ? point.x - target.x : 0, dz = point ? point.z - target.z : 0;
  const length = Math.hypot(dx, dz);
  if (length > 1e-6) {dx /= length; dz /= length;}
  else {dx = Math.sin(school.gate.th || 0); dz = Math.cos(school.gate.th || 0);}
  const camera = metres => {
    const x = round(target.x + dx * metres), z = round(target.z + dz * metres);
    return {x, z, yaw: round(Math.atan2(target.x - x, target.z - z)), pitch: 0, height: 1.6};
  };
  return {id, lv, schoolId: school.id, gate: target, near: camera(18), far: camera(80)};
}

export function tourStops(schools, anchors) {
  const core = schools.filter(s => s.zone === 'core' && Math.hypot(s.gate.x, s.gate.z) <= 1500)
    .slice().sort((a, b) => order(a.id, b.id));
  const levels = [...new Set(core.map(s => s.lv))].sort(order);
  const stops = levels.map(lv => {
    const school = core.filter(s => s.lv === lv).sort((a, b) => polygonArea(b) - polygonArea(a) || order(a.id, b.id))[0];
    return stopFor(lv, lv, school);
  });
  // A maximum fixed-radius cover has a centre at an input point or at an
  // intersection of two radius-150 circles. Include both intersections, then
  // choose the closest-to-origin maximum for a stable, in-bounds tour pose.
  const centres = core.map(s => ({x: s.gate.x, z: s.gate.z}));
  for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) {
    const a = core[i].gate, b = core[j].gate, d = distance(a, b);
    if (d <= 1e-8 || d > 300) continue;
    const mid = {x: (a.x + b.x) / 2, z: (a.z + b.z) / 2}, h = Math.sqrt(Math.max(0, 150 ** 2 - d ** 2 / 4));
    for (const sign of [-1, 1]) centres.push({x: mid.x - sign * (b.z - a.z) / d * h, z: mid.z + sign * (b.x - a.x) / d * h});
  }
  const ranked = centres.filter(p => Math.hypot(p.x, p.z) <= 1500).map(gate => ({gate,
    count: core.filter(s => distance(s.gate, gate) <= 150 + 1e-6).length})).sort((a, b) =>
    b.count - a.count || Math.hypot(a.gate.x, a.gate.z) - Math.hypot(b.gate.x, b.gate.z) || a.gate.x - b.gate.x || a.gate.z - b.gate.z);
  if (ranked[0]?.count >= 2) {
    const gate = ranked[0].gate;
    const school = core.slice().sort((a, b) => distance(a.gate, gate) - distance(b.gate, gate) || order(a.id, b.id))[0];
    stops.push(stopFor('cluster', 'cluster', school, gate));
  }
  const anchor = anchors.find(a => a.id === 'thcsnq');
  if (anchor) stops.push(stopFor('thcsnq', 'anchor', anchor));
  return stops;
}

export function viewsFor(stops) {
  const chosen = ['cluster', 'thpt', 'voc', ...stops.map(s => s.id)];
  const unique = [...new Set(chosen)].map(id => stops.find(s => s.id === id)).filter(Boolean).slice(0, 3);
  return unique.map(stop => ({id: 'sc_' + stop.id, kind: 'golden', camera: {...stop.near}, conditions: {hour: 10}}));
}

function json(file, value) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}
function safeError(value, root, out) {
  return String(value).replaceAll(root, '<checkout>').replaceAll(out, '<output>')
    .replace(/https?:\/\/[^\s)"']+/g, text => {try {return new URL(text).pathname;} catch {return '<url>';}})
    .replace(/(^|[\s("'=])(?:\/[\w./~:@%+ -]+|[a-z]:[\\/][^\n"')]+)/gi, '$1<path>');
}
async function setPose(page, camera, hour) {
  await page.evaluate(async ({camera: c, hour}) => {
    const h = globalThis.__hp, {groundHeight} = await import('/js/terrain.js');
    h.setTime(hour / 24); h.weather?.force('clear', true); h.camOcclusion(false); h.aerialOff();
    h.traffic?.setEnabled?.(false); h.teleport(c.x, c.z, c.yaw, c.pitch, .1); h.player.group.visible = false;
    globalThis.__sc08Camera?.();
    globalThis.__sc08Camera = h.hooks.on('camera', () => {
      const y = groundHeight(c.x, c.z) + c.height;
      h.camera.position.set(c.x, y, c.z);
      h.camera.lookAt(c.x + Math.sin(c.yaw), y - Math.tan(c.pitch), c.z + Math.cos(c.yaw));
    });
  }, {camera, hour});
  await page.waitForTimeout(2500);
}
async function sceneFacts(page) {
  return page.evaluate(async () => {
    const h = globalThis.__hp, T = await import('/lib/three.module.js');
    h.scene.updateMatrixWorld(true); h.camera.updateMatrixWorld(true);
    const frustum = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(h.camera.projectionMatrix, h.camera.matrixWorldInverse));
    let visibleSchoolObjects = 0, decorInstances = 0;
    const decorNames = ['lmp_school_decor_banner', 'lmp_school_decor_bunting'];
    h.scene.traverseVisible(object => {
      if (!object.isMesh || !/^lmp_school_/.test(object.name) || object.material?.visible === false) return;
      if (object.isInstancedMesh && !object.count) return;
      let visible = false;
      if (object.isInstancedMesh) {
        object.geometry.computeBoundingBox();
        for (let i = 0; i < object.count; i++) {
          const matrix = new T.Matrix4(); object.getMatrixAt(i, matrix); matrix.premultiply(object.matrixWorld);
          const box = object.geometry.boundingBox.clone().applyMatrix4(matrix);
          if (frustum.intersectsBox(box)) {visible = true; if (decorNames.includes(object.name)) decorInstances++;}
        }
      } else visible = frustum.intersectsObject(object);
      if (visible) visibleSchoolObjects++;
    });
    const faces = [...document.fonts].filter(face => /Be Vietnam Pro/i.test(face.family)).map(face =>
      ({family: face.family, status: face.status, unicodeRange: face.unicodeRange, weight: face.weight}));
    const covers = range => {
      const intervals = range.split(',').map(part => {
        const m = /^U\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i.exec(part.trim());
        return m ? [parseInt(m[1].replace(/\?/g, '0'), 16), parseInt(m[2] || m[1].replace(/\?/g, 'f'), 16)] : [0, -1];
      }).sort((a, b) => a[0] - b[0]);
      let next = 0x1ea0;
      for (const [a, b] of intervals) {if (a > next) break; if (b >= next) next = b + 1;}
      return next > 0x1ef9;
    };
    return {tier: h.tier, gpu: h.gpu, visibleSchoolObjects, decorInstances, fonts: faces,
      vietnameseFontLoaded: faces.some(f => f.status === 'loaded' && covers(f.unicodeRange)),
      stats: h.world.schools?.stats() ?? null, debug: h.world.schools?.debug() ?? null,
      contextLosses: globalThis.__sc08ContextLosses || 0};
  });
}
async function shots(g, out, tier, decor, report, save) {
  fs.mkdirSync(out, {recursive: true});
  await g.cleanUI();
  await g.pg.evaluate(() => document.fonts.ready);
  for (const stop of tourStops(SCHOOLS, SCHOOL_ANCHORS)) for (const kind of decor === 'on' ? ['near', 'far'] : ['near'])
    for (const hour of decor === 'on' ? [10, 21] : [10]) {
      await setPose(g.pg, stop[kind], hour);
      const facts = await sceneFacts(g.pg), file = `${stop.id}_${kind}_${hour}.png`;
      const buffer = await g.pg.screenshot({path: path.join(out, file), timeout: 30000});
      const luma = await g.pg.evaluate(async base64 => {
        const image = new Image(); image.src = 'data:image/png;base64,' + base64; await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
        const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0); const {data} = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let sum = 0, squares = 0;
        for (let i = 0; i < data.length; i += 4) {const y = .2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]; sum += y; squares += y * y;}
        const n = data.length / 4; return Math.sqrt(Math.max(0, squares / n - (sum / n) ** 2));
      }, buffer.toString('base64'));
      const exempt = stop.id === 'thcsnq' && decor === 'off';
      const errors = g.errors.map(e => safeError(e, report.root, out));
      const checks = {luma: luma >= 4, visible: exempt || facts.visibleSchoolObjects > 0,
        decor: decor === 'on' ? facts.decorInstances > 0 : facts.decorInstances === 0,
        console: errors.length === 0, tier: facts.tier === tier, font: facts.vietnameseFontLoaded, context: facts.contextLosses === 0};
      report.shots.push({file, stop: stop.id, kind, hour, ...facts, lumaStddev: luma, errors, checks, pass: Object.values(checks).every(Boolean)});
      save();
      console.log(`SHOT ${file} ${Object.values(checks).every(Boolean) ? 'PASS' : 'FAIL'}`);
    }
  const escape = s => s.replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><meta charset="utf-8"><title>School tour</title><style>body{background:#222;color:#eee;font:16px sans-serif}main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}img{width:100%}figure{margin:0}</style><main>' +
    report.shots.map(s => `<figure><a href="${escape(s.file)}"><img src="${escape(s.file)}"></a><figcaption>${escape(s.file)}: ${s.pass ? 'PASS' : 'FAIL'}; luma ${s.lumaStddev.toFixed(2)}</figcaption></figure>`).join('') + '</main>');
  report.pass = report.shots.length > 0 && report.shots.every(s => s.pass);
}
async function soak(g, flag, report, save) {
  const gates = SCHOOLS.filter(s => s.zone === 'core').slice().sort((a, b) => Math.hypot(a.gate.x, a.gate.z) - Math.hypot(b.gate.x, b.gate.z) || order(a.id, b.id)).slice(0, 10);
  const start = await g.pg.evaluate(() => ({x: __hp.pState.pos.x, z: __hp.pState.pos.z}));
  const memory = async () => g.pg.evaluate(() => ({...__hp.renderer.info.memory, tier: __hp.tier, gpu: __hp.gpu,
    stats: __hp.world.schools?.stats() ?? null, debug: __hp.world.schools?.debug() ?? null,
    position: {x: __hp.pState.pos.x, z: __hp.pState.pos.z}, contextLosses: globalThis.__sc08ContextLosses || 0}));
  await g.pg.waitForTimeout(20000); report.start = await memory(); save();
  for (const school of gates) {
    await g.pg.evaluate(gate => __hp.teleport(gate.x, gate.z, 0, .02, .1), school.gate);
    await g.pg.waitForTimeout(6000);
    report.stops.push({id: school.id, ...await memory()}); save();
  }
  await g.pg.evaluate(start => __hp.teleport(start.x, start.z, 0, .02, .1), start);
  await g.pg.waitForTimeout(10000); report.end = await memory();
  report.delta = {textures: report.end.textures - report.start.textures, geometries: report.end.geometries - report.start.geometries};
  report.pass = [report.start, ...report.stops, report.end].every(s => s.contextLosses === 0 && (flag === 'off' ||
    (s.stats && s.stats.resident <= 8 && s.stats.texMiB <= 12 && s.debug?.signSlots <= 8)));
}
async function budget(g, tier, flag, report) {
  const stop = tourStops(SCHOOLS, SCHOOL_ANCHORS).find(s => s.id === 'cluster');
  if (!stop) throw new Error('No cluster view');
  await setPose(g.pg, stop.near, 10);
  const result = await g.pg.evaluate(async tier => {
    const h = __hp, {tagRoots} = await import('/js/gfx/subsys.js'), {evaluate} = await import('/js/gfx/budget.js');
    const {resolveProfile} = await import('/js/gfx/bench.js');
    const resolved = resolveProfile(h, tier === 1 ? 'T2M' : null);
    tagRoots(h.scene, h); h.gfx.stats.start(); h.gfx.stats.split(true); h.renderer.shadowMap.needsUpdate = true;
    try {
      const sample = await new Promise((resolve, reject) => {
        let frames = 0;
        const timeout = setTimeout(() => {off(); reject(new Error('Subsystem sample timeout'));}, 60000);
        const off = h.hooks.on('rendered', () => {
          const s = h.gfx.stats.sample();
          if (++frames >= 60 && s?.subsystems) {off(); clearTimeout(timeout); resolve(s);}
        });
      });
      return {tier: h.tier, gpu: h.gpu, sample, resolved, evaluation: evaluate(resolved.profile, sample)};
    } finally {h.gfx.stats.split(false);}
  }, tier);
  Object.assign(report, result);
  report.landmarks = result.evaluation.shares.filter(r => r.group === 'landmarks' && ['callsTotal', 'trisTotal'].includes(r.key));
  report.pass = report.landmarks.length === 2 && report.landmarks.every(r => r.ok === true);
  report.flag = flag;
}

async function main(argv) {
  const get = (key, fallback) => {const i = argv.indexOf('--' + key); return i < 0 ? fallback : argv[i + 1];};
  if (argv.includes('--write-views')) {
    const file = new URL('./schools_views.json', import.meta.url);
    json(fileURLToPath(file), viewsFor(tourStops(SCHOOLS, SCHOOL_ANCHORS)));
    console.log('WROTE tools/qa/schools_views.json'); return;
  }
  const modes = ['shots', 'soak', 'budget'].filter(k => argv.includes('--' + k));
  const tier = Number(get('tier', '3')), decor = get('decor', 'on'), flag = get('flag', 'on'), output = get('out');
  if (modes.length !== 1 || ![0, 1, 2, 3].includes(tier) || !['on', 'off'].includes(decor) || !['on', 'off'].includes(flag) || !output)
    throw new Error('Use --write-views or --shots|--soak|--budget --tier N --decor on|off --flag on|off --out PATH');
  const mode = modes[0], root = fileURLToPath(new URL('../../', import.meta.url)), out = path.resolve(output);
  const resultFile = mode === 'shots' ? path.join(out, 'result.json') : out;
  const report = {schema: 'schools.qa/1', mode, requestedTier: tier, flag: mode === 'shots' ? 'on' : flag, decor,
    started: new Date().toISOString(), shots: [], stops: [], pass: false, root};
  const save = () => {const {root: ignored, ...publicReport} = report; json(resultFile, publicReport);};
  const {staticServer, enterSolo, validRow} = await import('./gfx/perf_gate_lib.mjs');
  const {openGame} = await import('./launch.mjs');
  let server, game;
  try {
    save(); server = await staticServer(root);
    game = await openGame({port: server.port, quality: null, start: false, pin: true, seed: 314159, blockServiceWorkers: true,
      extra: `&qaTier=${tier}${report.flag === 'on' ? '&schools2011=1' : ''}&time=10:00&timefreeze=1&weather=clear&traffic=off&aq=0${tier === 1 ? '&qaProfile=T2M' : ''}&nq2011date=${decor === 'on' ? '2026-11-20T09:00' : '2026-11-25T09:00'}`,
      beforeNavigate: async page => {await page.addInitScript(() => {
        globalThis.__sc08ContextLosses = 0;
        document.addEventListener('webglcontextlost', () => globalThis.__sc08ContextLosses++, true);
      });}});
    report.tier = game.tier; report.gpu = game.gpu;
    if (!game.hpReadyMs) throw new Error('Game QA handle unavailable');
    if (!validRow(game.gpu || '') || !game.gpu) {report.status = 'UNMEASURED'; throw new Error('Hardware renderer unavailable');}
    if (game.tier !== tier) throw new Error('Requested tier does not match runtime');
    await enterSolo(game.pg);
    if (report.flag === 'on') await game.pg.waitForFunction(() => __hp.world.schools?.stats().built > 0, null, {timeout: 60000});
    if (mode === 'shots') await shots(game, out, tier, decor, report, save);
    else if (mode === 'soak') await soak(game, flag, report, save);
    else await budget(game, tier, flag, report);
  } catch (error) {
    const message = String(error?.message || error);
    if (/gpu.*lock.*timeout|gpulock.*timeout/i.test(message)) report.status = 'UNMEASURED';
    report.fatal = safeError(message, root, out); report.pass = false;
  }
  finally {
    if (game) {
      report.errors = game.errors.map(e => safeError(e, root, out));
      report.failedResponses = game.failedResponses;
      try {await game.close();} catch (error) {report.cleanupError = safeError(error.message, root, out); report.pass = false;}
    }
    if (server) await server.close();
    report.finished = new Date().toISOString();
    if (report.errors?.length || report.cleanupError) report.pass = false;
    report.status ||= report.pass ? 'PASS' : 'FAIL'; save();
  }
  console.log(`SCHOOLS_QA mode=${mode} tier=${tier} status=${report.status}`);
  if (!report.pass) process.exitCode = 1;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(() => {console.error('SCHOOLS_QA CLI failed'); process.exitCode = 1;});
}

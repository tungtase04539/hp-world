#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { patchCellAtlasSource, parityClockInit, standardView, settleParityInPage, paritySettleStep } from "./xb10_probe.mjs";
import { virtualClockInit } from "./golden.mjs";
import { d13Views } from "./perf_gate_lib.mjs";
import { gzipSync } from "node:zlib";
import { kitCost } from "../../gfx/kit_cost.mjs";
import { rgbLab, deltaE2000 } from "./x0d_compare.mjs";
import { budgetFor, SHARES } from "../../../js/gfx/budget.js";
const toolRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const args = process.argv.slice(2), arg = (k, d) => {
  const i = args.indexOf("--" + k);
  return i < 0 ? d : args[i + 1];
}, has = (k) => args.includes("--" + k);
const root = path.resolve(arg("root", toolRoot)), tier = Number(arg("tier", "1")), extra = arg("extra", ""), viewSet = arg("views", "std"), out = path.
resolve(arg("out", "/work/evidence/xb2c/probe.json")), shots = arg("shots", null);
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
let views = viewSet === "std" ? read("tools/qa/views_std.json") : viewSet === "d13" ? d13Views(read("tools/qa/views_std.json")) : viewSet ===
"golden" ? read("tools/qa/gfx/golden_scenes.json").scenes.map((s) => ({ id: "golden_" + s.id, golden: s })) : JSON.parse(fs.readFileSync(viewSet)).
views ?? JSON.parse(fs.readFileSync(viewSet));
const report = { schema: "hp-xb2c-probe/1", root, tier, extra, startedAt: (/* @__PURE__ */ new Date()).toISOString(), phase: "boot", views: [],
errors: [], consoleErrors: [], warnings: [], kitLog: [], failedRequests: [], missing: [], assetFallbacks: [], notes: ["SwiftShader counts an\
d same-rasterizer identity only. No hardware timing or colour claim. Runtime clock instrumentation uses golden nativeNow for idle/tick CPU s\
amples; rendering remains on the virtual clock."] };
fs.mkdirSync(path.dirname(out), { recursive: true });
if (shots) fs.mkdirSync(shots, { recursive: true });
const start = Date.now(), save = () => {
  report.wallS = (Date.now() - start) / 1e3;
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
}, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
report.sourceHashes = Object.fromEntries([
  'js/citygen.js', 'js/world.js', 'js/main.js', 'js/gfx/kits/runtime.js',
  'js/gfx/kits/cache.js', 'js/gfx/kits/worker.js', 'js/gfx/kits/render_consts.js'
].map(file => [file, fs.existsSync(path.join(root, file)) ?
  createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex') : null]));
let browser, server;
const mime = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".glb": "model/gltf-b\
inary", ".wasm": "application/wasm", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".css": "tex\
t/css", ".woff2": "font/woff2", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".bin": "application/octet-stream", ".ktx2": "image/ktx2" };
function recordFreeze(scene, world) {
  const hash = (a) => {
    let h = 2166136261;
    const bytes = ArrayBuffer.isView(a) ? new Uint8Array(a.buffer, a.byteOffset, a.byteLength) : new TextEncoder().encode(JSON.stringify(a));
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  };
  const rows = [];
  function visit(o) {
    if (o.userData?.dyn || /^(npc4_|traffic_)/.test(o.name || "")) return;
    const g = o.geometry, materials = (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean);
    rows.push({ name: o.name, type: o.type, materials: materials.map((m) => [m.type, m.name]), matrix: o.matrixWorld?.toArray(), attributes: g ?
    Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, [a.itemSize, a.normalized, a.array?.length, hash(a.array || [])]])) :
    null, index: g?.index ? hash(g.index.array) : null });
    for (const child of o.children || []) visit(child);
  }
  visit(scene);
  rows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  globalThis.__xb2cFreeze = { hash: hash(rows), objects: rows.length, rows };
  const D = world.rbData, G = world.rbGrid;
  if (D) {
    const data = {};
    for (const [key, v] of Object.entries(D)) if (ArrayBuffer.isView(v)) data[key] = hash(v);
    const samples = [];
    for (let i = 0; i < 1e4; i++) {
      const x = -1600 + i % 100 * 32, z = -1600 + Math.floor(i / 100) * 32, p = { x, z };
      const at = G?.at(x, z);
      world.fabric?.collide(p, 0.45);
      samples.push([at, p.x, p.z]);
    }
    globalThis.__xb2cRB = { data, grid: hash(G?.bb || []), samples: hash(samples), frontEdges: hash(world.fabric?.frontEdges || []) };
  }
}
// These helpers operate on the actual uploaded geometry and original materials.
function kitMask(filter = null) {
  const h = __hp, r = h.renderer, T = h.THREE;
  const width = r.domElement.width, height = r.domElement.height;
  const target = new T.WebGLRenderTarget(width, height);
  target.texture.colorSpace = h.post?.scenePass?.sceneRT?.texture.colorSpace || T.LinearSRGBColorSpace;
  const oldTarget = r.getRenderTarget(), background = h.scene.background;
  const clear = r.getClearColor(new T.Color()), alpha = r.getClearAlpha(), saved = [];
  const auto = r.shadowMap.autoUpdate, update = r.shadowMap.needsUpdate;
  const oldFade = filter ? filter.bytes.slice() : null;
  if (filter) {
    filter.bytes.fill(255); filter.bytes[filter.index + 1] = oldFade[filter.index + 1];
    filter.texture.addUpdateRange(0, filter.bytes.length); filter.texture.needsUpdate = true;
  }
  h.scene.traverse(o => {
    if ((o.isMesh || o.isSprite || o.isLine || o.isPoints) && o.userData?.kitLod === undefined) {
      saved.push([o, o.visible]); o.visible = false;
    }
  });
  try {
    h.scene.background = null; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    r.setRenderTarget(target); r.setClearColor(0, 0); r.clear();
    r.render(h.scene, h._aerialCam || h.camera);
    const rgba = new Uint8Array(width * height * 4);
    r.readRenderTargetPixels(target, 0, 0, width, height, rgba);
    let pixels = 0;
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) pixels++;
    return { width, height, pixels, percent: 100 * pixels / (width * height), rgba: Array.from(rgba) };
  } finally {
    if (filter) {
      filter.bytes.set(oldFade); filter.texture.addUpdateRange(0, filter.bytes.length); filter.texture.needsUpdate = true;
    }
    for (const [o, visible] of saved) o.visible = visible;
    h.scene.background = background; r.setClearColor(clear, alpha); r.setRenderTarget(oldTarget);
    r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = update; target.dispose();
  }
}
async function signOffsets() {
  const { xb2cInspect } = await import('/js/gfx/kits/runtime.js'), s = xb2cInspect(), h = __hp;
  if (!s) return { blocker: 'kits session unavailable' };
  const atlas = h.world.shopSignAtlas, anchors = h.world.signAnchor?.at || [];
  if (!atlas) return { blocker: 'shop sign atlas unavailable' };
  const rows = [], unmatched = [], resident = new Map();
  for (let cell = 0; cell < atlas.mesh.count; cell++) {
    const index = atlas.lru.owner[cell];
    if (index >= 0) resident.set(index, cell);
  }
  for (const [index, sign] of atlas.signs.entries()) {
    const anchor = anchors[sign.id], e = anchor && s.records.get(anchor[5]);
    if (!e) { unmatched.push({ sign: sign.id, building: anchor?.[5], reason: 'not selected by kit hook' }); continue; }
    const params = e.params || s.variant.variantOf(s.variants[e.rec.kit], e.rec.variantSeed, e.rec.k, e.rec.ctx);
    const lay = e.lay || s.grammar.layout(e.rec, s.raw[e.rec.kit], params);
    const slots = s.shop.shopfrontSlots(e.rec, lay);
    if (!slots.length) { unmatched.push({ sign: sign.id, building: e.index, reason: 'kit has no shopfront slot' }); continue; }
    const placement = s.signPlacements?.get(index), cell = resident.get(index);
    if (cell === undefined || !s.runnable.has(e.index) || s.fallback.has(e.index)) {
      unmatched.push({ sign: sign.id, building: e.index, reason: cell === undefined ? 'not resident in atlas' : 'legacy fallback' });
      continue;
    }
    // Read the actual atlas instance translation, never the intended alignment.
    const matrix = atlas.mesh.instanceMatrix.array, x = matrix[cell * 16 + 12], z = matrix[cell * 16 + 14];
    const distances = slots.map(slot => {
      const dx = x - slot.frame.origin[0], dz = z - slot.frame.origin[2];
      return { slot: slot.index, offset: dx * slot.frame.out[0] + dz * slot.frame.out[2],
        along: dx * slot.frame.u[0] + dz * slot.frame.u[2] };
    }).sort((a, b) => Math.abs(a.along) - Math.abs(b.along));
    const primaryOffset = distances[0].offset;
    let match = distances[0];
    if (placement) {
      const a = e.rec.footprint[placement.edge];
      match = { ...match, edge: placement.edge,
        offset: (x - a[0]) * placement.out[0] + (z - a[1]) * placement.out[1] };
    }
    rows.push({ sign: sign.id, building: e.index, id: e.rec.id, anchor: [x, sign.y, z],
      cell, primaryOffset, aligned: !!placement, ...match });
  }
  return { measured: rows.length, rows, over015m: rows.filter(r => Math.abs(r.offset) > .15), unmatched };
}

async function nightBays() {
  const { xb2cInspect } = await import('/js/gfx/kits/runtime.js');
  const { NIGHT_RULES, nightProbability, nightSample, nightBrightness } = await import('/js/gfx/kits/night.js');
  const s = xb2cInspect(), h = __hp;
  if (!s) return { blocker: 'OFF reference; no kit bay geometry' };
  const T = h.THREE, c = h._aerialCam || h.camera;
  const frustum = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  const bays = new Map(), hour = h.dayNight.hours;
  for (const cell of s.loaded.values()) {
    if (cell.lod !== 0) continue;
    for (const entry of cell.packet.entries) {
      const e = s.records.get(entry.index), chunk = entry.emit;
      if (!chunk || !e?.initial || e.level >= 1) continue;
      for (let v = 0; v < chunk.positions.length / 3; v++) {
        const rules = NIGHT_RULES[chunk.kitNight[v * 4]];
        if (rules?.family !== 'D3-K' || chunk.kitWinFB[v * 2] !== 0) continue;
        const bay = chunk.kitWinFB[v * 2 + 1], key = entry.index + ':' + bay;
        const point = new T.Vector3(...chunk.positions.subarray(v * 3, v * 3 + 3));
        if (!frustum.containsPoint(point)) continue;
        const glow = chunk.kitGlow.subarray(v * 4, v * 4 + 4);
        if (glow[0] > 2.5) continue;
        let probability = nightProbability(hour, rules) * chunk.kitNight[v * 4 + 1];
        if (glow[0] > 1.5) probability = glow[2];
        const random = nightSample(chunk.kitWin[v], 0, bay, hour);
        const lit = nightBrightness(hour) > 0 && glow[1] > 0 && random.draw < probability;
        const row = bays.get(key) || { building: entry.index, bay, plugin: rules.plugin, lit: false, interiorLit: false };
        row.lit ||= lit;
        row.interiorLit ||= lit && glow[3] < 1.5;
        bays.set(key, row);
      }
    }
  }
  const rows = [...bays.values()], lit = rows.filter(r => r.lit).length;
  return { hour, bays: rows.length, lit, percent: rows.length ? 100 * lit / rows.length : null, rows,
    method: 'Uploaded LOD0 ground-bay shader attributes inside the camera frustum; no occlusion claim.' };
}

try {
  server = http.createServer((req, res) => {
    let rel;
    try {
      rel = decodeURIComponent(new URL(req.url, "http://local").pathname).replace(/^\/+/, "") || "index.html";
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (rel.split("/").includes("..") || rel.includes("\0")) {
      res.writeHead(403).end();
      return;
    }
    let file = path.join(root, rel);
    if (!fs.existsSync(file) && /^assets(_lite)?\//.test(rel)) file = path.join(toolRoot, rel);
    if (!fs.existsSync(file) && rel.startsWith("assets/")) {
      const lite = path.join(toolRoot, "assets_lite", rel.slice(7));
      if (fs.existsSync(lite)) {
        file = lite;
        if (!report.assetFallbacks.includes(rel)) report.assetFallbacks.push(rel);
      }
    }
    try {
      const st = fs.statSync(file);
      if (!st.isFile()) throw Error();
      res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream", "Content-Length": st.size, "Cache-Control": "\
no-store" });
      fs.createReadStream(file).pipe(res);
    } catch {
      if (!report.missing.includes(rel)) report.missing.push(rel);
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(Number(arg("port", "0")), "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import(process.env.PW_PATH || "/usr/local/lib/node_modules/playwright-core/index.mjs");
  const launchOptions = { executablePath: process.env.CHROME_PATH || "/usr/bin/chromium", headless: true, timeout: 18e4, args: ["-\
-no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-background-networking", "--dis\
able-component-update", "--no-first-run", "--disable-sync", "--disable-features=Translate,MediaRouter,OptimizationHints", "--mute-audio", "-\
-disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"] };
  const viewport = { width: Number(arg('w', '640')), height: Number(arg('h', '360')) };
  const contextOptions = { viewport, deviceScaleFactor: 1, serviceWorkers: 'block' };
  report.viewport = viewport;
  let context;
  if (arg('user-data-dir', null)) {
    context = await chromium.launchPersistentContext(path.resolve(arg('user-data-dir')), { ...launchOptions, ...contextOptions });
    browser = context.browser() ?? { version: () => 'Chromium persistent context', close: () => context.close() };
  } else {
    browser = await chromium.launch(launchOptions);
    context = await browser.newContext(contextOptions);
  }
  report.chromium = browser.version();
  if (has('max-attribs')) await context.addInitScript(({ limit }) => {
    const P = WebGL2RenderingContext.prototype;
    const parameter = P.getParameter, status = P.getProgramParameter, link = P.linkProgram;
    const failures = new WeakMap(), rows = [];
    globalThis.__xb2cffGL = { limit, rows, failures: [] };
    P.getParameter = function(name) {
      return name === this.MAX_VERTEX_ATTRIBS ? limit : parameter.call(this, name);
    };
    P.linkProgram = function(program) {
      link.call(this, program);
      const linked = status.call(this, program, this.LINK_STATUS);
      let locations = 0;
      const attributes = [];
      if (linked) for (let i = 0; i < status.call(this, program, this.ACTIVE_ATTRIBUTES); i++) {
        const a = this.getActiveAttrib(program, i);
        const columns = a.type === this.FLOAT_MAT4 ? 4 : a.type === this.FLOAT_MAT3 ? 3 : a.type === this.FLOAT_MAT2 ? 2 : 1;
        locations += columns * a.size;
        attributes.push({ name: a.name, type: a.type, size: a.size, columns });
      }
      const row = { linked, locations, attributes, overBudget: locations > limit };
      rows.push(row);
      if (!linked || row.overBudget) {
        failures.set(program, true);
        globalThis.__xb2cffGL.failures.push({ ...row, log: this.getProgramInfoLog(program) });
      }
    };
    P.getProgramParameter = function(program, name) {
      const value = status.call(this, program, name);
      if (name === this.LINK_STATUS && (value === false || failures.has(program))) return false;
      return value;
    };
  }, { limit: Number(arg('max-attribs', '16')) });
  if (has('gl-errors')) await context.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype;
    const originalError = P.getError;
    globalThis.__xb2cffDrawErrors = [];
    for (const name of ['texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap',
      'drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) {
      const original = P[name];
      P[name] = function(...args) {
        const result = original.apply(this, args), error = originalError.call(this);
        if (error && globalThis.__xb2cffDrawErrors.length < 30) {
          const source = args.at(-1), program = this.getParameter(this.CURRENT_PROGRAM);
          const shaders = program ? this.getAttachedShaders(program) : [];
          globalThis.__xb2cffDrawErrors.push({ name, error, phase: document.readyState,
            source: source && typeof source === 'object' ? {
              type: source.constructor?.name, width: source.width, height: source.height,
              length: source.length, byteLength: source.byteLength
            } : source,
            shader: shaders.map(s => this.getShaderSource(s).slice(0, 240)),
            stack: new Error().stack.split('\n').slice(1, 8) });
        }
        return result;
      };
    }
  });
  if (has('identity')) await context.addInitScript(parityClockInit, { seed: 314159, virtualSource: virtualClockInit.toString() });
  else await context.addInitScript(virtualClockInit, { seed: 314159 });
  if (has('coverage') || has('swap')) await context.addInitScript('globalThis.__xb2cKitMask = ' + kitMask.toString());
  await context.addInitScript(recordFreeze.toString().replace(/^function recordFreeze/, "globalThis.__xb2cRecordFreeze = function"));
  if (has("idb-fail")) await context.addInitScript(() => {
    indexedDB.open = () => {
      throw Error("XB2c private mode probe");
    };
  });
  await context.route("**/*", async (route) => {
    const u = route.request().url();
    if (!u.startsWith(origin) && !/^(data|blob):/.test(u)) return route.abort();
    if (has('identity') && new URL(u).pathname === '/js/cellsink.js') {
      const source = fs.readFileSync(path.join(root, 'js/cellsink.js'), 'utf8');
      const body = patchCellAtlasSource(source, 314159);
      report.identityInjection = { path: 'js/cellsink.js', sourceSha: createHash('sha256').update(source).digest('hex'),
        injectedSha: createHash('sha256').update(body).digest('hex') };
      return route.fulfill({ status: 200, contentType: 'text/javascript', body });
    }
    if (new URL(u).pathname === "/js/gfx/kits/runtime.js") {
      const source = fs.readFileSync(path.join(root, "js/gfx/kits/runtime.js"), "utf8").replace("const clock=()=>performance.now();", "const\
 clock=()=>globalThis.__goldenClock?.nativeNow?.()??performance.now();");
      const inspect = `
        export function xb2cInspect() {
          if (!session?.qa) return null;
          return session;
        }
      `;
      return route.fulfill({ status: 200, contentType: "text/javascript", body: source + inspect });
    }
    if (has('drive') && new URL(u).pathname === '/js/main.js') {
      const source = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
      const bridge = `
        globalThis.__xb2cMountMoto = () => {
          const v = spawnVehicle('motorbike', pState.pos.x, pState.pos.z, pState.yaw);
          if (v) mount(v); return !!v;
        };
      `;
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: source + bridge });
    }
    if (new URL(u).pathname === "/js/world.js") {
      let source = fs.readFileSync(path.join(root, "js/world.js"), "utf8");
      const anchor = "    world.refreshDynRoots();", at = source.lastIndexOf(anchor);
      source = source.slice(0, at) + source.slice(at).replace(anchor, anchor + "\n    globalThis.__xb2cRecordFreeze?.(scene,world);");
      return route.fulfill({ status: 200, contentType: "text/javascript", body: source });
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('crash', () => {
    report.pageCrash = { phase: report.phase, wallS: (Date.now() - start) / 1000 };
    save();
    // A crashed renderer cannot complete an outstanding evaluate or clock step.
    context.close().catch(() => {});
  });
  page.setDefaultTimeout(18e4);
  page.on("pageerror", (e) => {
    report.errors.push(e.message);
    save();
  });
  page.on("console", (m) => {
    if (/gfx\/kits/.test(m.text())) report.kitLog.push({ type: m.type(), text: m.text().slice(0, 1e3) });
    if (m.type() === "error") report.consoleErrors.push(m.text().slice(0, 1e3));
    if (m.type() === "warning" && report.warnings.length < 100) report.warnings.push(m.text().slice(0, 700));
  });
  page.on("requestfailed", (r) => {
    if (!/ERR_ABORTED/.test(r.failure()?.errorText || "")) report.failedRequests.push({ path: new URL(r.url()).pathname, error: r.failure()?.
    errorText });
  });
  const qs = new URLSearchParams("quality=lite&qa=1&perfstatic=1&timefreeze=1&time=13:12&weather=clear&traffic=off&aq=0&labels=0&seed=314159");
  qs.set("qaTier", String(tier));
  for (const [k, v] of new URLSearchParams(extra.replace(/^[?&]/, ""))) qs.set(k, v);
  report.url = `${origin}/index.html?${qs}`;
  save();
  await page.goto(report.url, { waitUntil: "domcontentloaded", timeout: 3e5 });
  await page.waitForFunction(() => !!window.__hp?.teleport || !!document.getElementById("bootLoopDialog")?.open, null, { timeout: 9e5, polling: 1e3 });
  if (!await page.evaluate(() => !!window.__hp?.teleport)) throw Error(await page.evaluate(() => document.getElementById("bootLoopDialog")?.
  textContent || "boot failed"));
  report.bootMs = Date.now() - start;
  save();
  await page.evaluate(() => {
    const rt = __hp.post?.scenePass?.sceneRT;
    if (rt?.samples) {
      rt.samples = 0;
      rt.dispose();
    }
  });
  if (has("boot-view")) await page.evaluate(() => __hp.teleport(0, 30, 0, .02, .1));
  await page.waitForFunction(() => !document.getElementById("startBtn")?.classList.contains("loading"), null, { timeout: 9e5, polling: 1e3 });
  report.startSnapshot = await page.evaluate(async () => {
    const { on } = await import("/js/gamehooks.js");
    let stop = on("rendered", () => {
      if (!document.getElementById('titleScreen')?.classList.contains('hidden')) return;
      globalThis.__xb2cFirstFrame = { kits: __hp.gfx?.kits ?? null, calls: __hp.renderer.info.render.calls, triangles: __hp.renderer.info.render.
      triangles };
      stop();
      if (globalThis.__xb2cKitMask) {
        const mask = __xb2cKitMask();
        globalThis.__xb2cFirstMask = mask;
        globalThis.__xb2cFirstFrame.maskPixels = mask.pixels;
        globalThis.__xb2cFirstFrame.maskPercent = mask.percent;
      }
    });
    return { warm: __hp.gfx?.warmup?.snapshot(), kits: __hp.gfx?.kits ?? null,
      position: __hp.pState.pos.toArray() };
  });
  await page.evaluate(() => {
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const b = document.getElementById("mpSolo");
    (b && !b.disabled && !b.classList.contains("hidden") && getComputedStyle(b).display !== "none" ? b : document.getElementById("startBtn"))?.
    click();
  });
  await page.waitForFunction(() => document.getElementById("titleScreen")?.classList.contains("hidden"), null, { timeout: 3e5, polling: 1e3 });
  report.firstFrame = await page.evaluate(() => globalThis.__xb2cFirstFrame ?? null);
  if (has('coverage')) {
    const mask = await page.evaluate(() => globalThis.__xb2cFirstMask ?? null);
    if (mask) fs.writeFileSync(out + '.first-mask.json.gz', gzipSync(JSON.stringify(mask)));
  }
  report.phase = "ready";
  save();
  await page.evaluate(async () => {
    __goldenClock.hold();
    await __hp.world.lmProc?.done;
    const { install } = await import("/js/gfx/golden_hook.js");
    install(__hp);
    const json = await fetch("/tools/qa/gfx/golden_scenes.json").then((r) => r.json());
    __hp.golden.load(json);
    globalThis.__xb10StandardLens = { fov: __hp.camera.fov, near: __hp.camera.near, far: __hp.camera.far };
    __hp.pinQuality(true);
    __hp.camOcclusion(false);
    for (const id of ["titleScreen", "hud", "dialogue", "prompt", "toast", "banner", "touchControls", "gpuWarn", "minimap"]) {
      const e = document.getElementById(id);
      if (e) e.style.display = "none";
    }
  });
  await page.addStyleTag({ content: "body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important}" });
  if (has('stable-scene')) {
    await page.evaluate(() => {
      const scene = __hp.scene, after = scene.onAfterRender;
      scene.onAfterRender = function(...args) {
        after?.apply(this, args);
        globalThis.__xb2cSceneInfo = { ...__hp.renderer.info.render };
      };
    });
    report.identitySceneStability = { stableFrames: 20, timeoutMs: 240000,
      counter: 'World scene onAfterRender, before composer post passes' };
  }
  if (Number(arg("settle-kits-ms", "0")) > 0) {
    const began = Date.now(), limit = Number(arg("settle-kits-ms", "0"));
    await page.waitForFunction(() => __hp.gfx?.kits?.ready || __hp.gfx?.kits?.error, null, { timeout: limit, polling: 1e3 }).catch(() => {
    });
    report.kitSettle = { wallMs: Date.now() - began, state: await page.evaluate(() => __hp.gfx?.kits ?? null) };
  }
  Object.assign(report, await page.evaluate(() => ({ profile: __hp.gfx?.profile, tier: __hp.tier, gpu: __hp.gpu, freeze: __xb2cFreeze ? { hash: __xb2cFreeze.
  hash, objects: __xb2cFreeze.objects } : null, rb: __xb2cRB ?? null })));
  report.fabricShader = await page.evaluate(async () => {
    const { fabricMaterial } = await import("/js/citygen.js");
    return fabricMaterial().onBeforeCompile.toString();
  });
  report.fabricShaderHookSha = createHash("sha256").update(report.fabricShader).digest("hex");
  delete report.fabricShader;
  report.fabricShaders = await page.evaluate(async () => {
    const { fabricMaterial } = await import("/js/citygen.js"), r = __hp.renderer, p = r.properties.get(fabricMaterial());
    return [...p.programs?.values() ?? []].map((program) => r.getContext().getShaderSource(program.fragmentShader));
  });
  report.fabricShaderSha = createHash("sha256").update(JSON.stringify(report.fabricShaders)).digest("hex");
  report.fabricShaderCount = report.fabricShaders.length;
  delete report.fabricShaders;
  async function place(v, index) {
    if (has('identity') && !v.golden) return standardView(page, v, index, { parity: true });
    if (has('identity') && v.golden) {
      const settleSource = has('stable-scene') ? settleParityInPage.toString().replace(
        'const a=h.world.shopSignAtlas,info=h.renderer.info;',
        'const a=h.world.shopSignAtlas,info={...h.renderer.info,render:globalThis.__xb2cSceneInfo??h.renderer.info.render};'
      ).replace(
        'h.golden.settle({minFrames:stableFrames,stableFrames,timeoutMs,pause:false})',
        'h.golden.settle({minFrames:6,stableFrames:3,timeoutMs,pause:false})'
      ) : settleParityInPage.toString();
      return page.evaluate(async ({ v, index, settleSource, stepSource, stableFrames }) => {
        __goldenClock.beginShot(60000 + index * 10000);
        const json = await fetch('/tools/qa/gfx/golden_scenes.json').then(r=>r.json());
        __hp.golden.load(json);
        await __hp.golden.apply(v.golden.id, v.condition ?? 'main', v.camera ?? 'walk');
        const { fabricAtlasInfo } = await import('/js/citygen.js');
        return (0, eval)('(' + settleSource + ')')({ stepSource, fabricAtlasInfo, stableFrames,
          timeoutMs: stableFrames === 20 ? 240000 : 90000 });
      }, { v, index, settleSource, stepSource: paritySettleStep.toString(), stableFrames: has('stable-scene') ? 20 : 8 });
    }
    await page.evaluate(async ({ v: v2, index: index2 }) => {
      const h = __hp;
      __goldenClock.beginShot(6e4 + index2 * 1e4);
      if (v2.golden) {
        await h.golden.apply(v2.golden.id, v2.condition ?? 'main', v2.camera ?? 'walk');
      } else {
        h.aerialOff();
        h.teleport(v2.X ?? v2.x, v2.Z ?? v2.z, v2.kind === "pano" ? -v2.h * Math.PI / 180 : v2.yaw ?? 0, v2.pitch ?? 0.02, v2.dist ?? 0.1);
        // Fixed camera prevents interpolation history from changing the comparison.
        h._aerialCam = h.camera.clone();
        h._aerialCam.updateMatrixWorld(true);
        h.setTime(v2.time ?? 0.55);
        h.weather.force("clear", true);
        h.world.trees.setDate(10, 4);
        h.golden.dynamicsVisible(false);
      }
      h.player.group.visible = false;
    }, { v, index });
    await page.evaluate(async () => {
      __goldenClock.hold();
      for (let i = 0; i < 6; i++) await __goldenClock.step(1 / 30);
      __goldenClock.hold();
      __hp.golden.dynamicsVisible(false);
      __hp.player.group.visible = false;
    });
    await page.evaluate(async () => {
      const h = __hp, a = h.world.shopSignAtlas;
      const assets = await import('/js/assets.js');
      // Finish asynchronous atlas installs while holding the camera and visual time.
      const began = __goldenClock.wallNow();
      while (__goldenClock.wallNow() - began < 15000) {
        assets.updateAssets(1 / 30, h.pState.pos);
        assets.pumpAssetUploads(8);
        a?.update(h.renderer, h._aerialCam || h.camera);
        if (!assets.assetsBusy() && !a?.stats.pending && !(a?.stats.required > a?.stats.resident)) break;
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      // Quantize the sign fade and all visual uniforms to the same instant.
      __goldenClock.advance(1);
      h.golden.dynamicsVisible(false);
      h.renderer.shadowMap.needsUpdate = true;
      await __goldenClock.step(0);
    });
  }
  if (has('coverage')) {
    const steady = await page.evaluate(() => __xb2cKitMask());
    report.firstFrameCoverage = { firstPixels: report.firstFrame?.maskPixels ?? null, steadyPixels: steady.pixels,
      ratio: steady.pixels ? report.firstFrame?.maskPixels / steady.pixels : null };
    fs.writeFileSync(out + '.steady-mask.json.gz', gzipSync(JSON.stringify(steady)));
  }
  for (const [index, v] of views.entries()) {
    report.phase = "view " + v.id;
    save();
    const settling = await place(v, index);
    const row = await page.evaluate(async () => {
      const h = __hp, r = h.renderer, c = h._aerialCam || h.camera, { beginSplit } = await import("/js/gfx/subsys.js");
      const split = beginSplit(h.scene, r), auto = r.info.autoReset, oldTarget = r.getRenderTarget(), kitCounts = { callsMain: 0, callsShadow: 0,
      trisMain: 0, trisShadow: 0 }, restores = [];
      h.scene.traverse((o) => {
        if (!o.isMesh || o.userData?.kitLod === void 0) return;
        for (const [beforeKey, afterKey, shadow] of [["onBeforeRender", "onAfterRender", false], ["onBeforeShadow", "onAfterShadow", true]]) {
          const before = o[beforeKey], after = o[afterKey];
          let c2, t;
          o[beforeKey] = function(...a) {
            before?.apply(this, a);
            c2 = r.info.render.calls;
            t = r.info.render.triangles;
          };
          o[afterKey] = function(...a) {
            kitCounts[shadow ? "callsShadow" : "callsMain"] += Math.max(0, r.info.render.calls - c2);
            kitCounts[shadow ? "trisShadow" : "trisMain"] += Math.max(0, r.info.render.triangles - t);
            after?.apply(this, a);
          };
          restores.push(() => {
            o[beforeKey] = before;
            o[afterKey] = after;
          });
        }
      });
      r.info.autoReset = false;
      r.info.reset();
      r.shadowMap.needsUpdate = true;
      try {
        r.setRenderTarget(h.post?.scenePass?.sceneRT ?? null);
        r.render(h.scene, c);
        const full = { ...r.info.render }, subsystems = split.finish(), drawBatches = [];
        // Independent kitCost input from the resident geometry and actual visibility.
        h.scene.traverse(o => {
          if (!o.isMesh || o.userData?.kitLod === undefined) return;
          for (let p = o; p; p = p.parent) if (!p.visible) return;
          const sphereOf = sphere => ({ centre: sphere.center.toArray(), radius: sphere.radius });
          let sphere = o.boundingSphere ?? o.geometry.boundingSphere;
          if (!sphere) { o.geometry.computeBoundingSphere(); sphere = o.geometry.boundingSphere; }
          const instances = [];
          if (o.isBatchedMesh) {
            for (const instance of o._instanceInfo) {
              if (!instance.active || !instance.visible) continue;
              const info = o._geometryInfo[instance.geometryIndex];
              if (!info?.active) continue;
              const bound = new h.THREE.Sphere();
              o.getBoundingSphereAt(instance.geometryIndex, bound);
              instances.push({ sphere: sphereOf(bound), tris: info.count / 3 });
            }
          } else instances.push({ sphere: sphereOf(sphere), tris: o.geometry.index.count / 3 });
          drawBatches.push({ sphere: sphereOf(sphere), instances, bytes: 0,
            perObject: !!o.perObjectFrustumCulled,
            drawPerInstance: !!o.isBatchedMesh && !h.renderer.extensions.has('WEBGL_multi_draw') });
        });
        return { calls: full.calls, triangles: full.triangles, subsystems, kitCounts, drawBatches, legacyBuildings: Object.fromEntries(Object.keys(kitCounts).
        map((k) => [k, Math.max(0, subsystems.buildings[k] - kitCounts[k])])), kits: h.gfx?.kits ?? null, profile: h.gfx?.profile, programs: r.
        info.programs?.length, camera: { position: c.position.toArray(), quaternion: c.quaternion.toArray(), fov: c.fov, aspect: c.aspect, near: c.
        near, far: c.far }, pointLights: (() => {
          let n = 0;
          h.scene.traverse((o) => {
            if (o.isPointLight) n++;
          });
          return n;
        })(), world: { fabric: h.world.fabric?.stats }, memory: h.gfx?.stats?.bytes?.() ?? null };
      } finally {
        for (const restore of restores.reverse()) restore();
        split.finish();
        r.info.autoReset = auto;
        r.setRenderTarget(oldTarget);
      }
    });
    row.id = v.id;
    row.newProgramsAfterStart = await page.evaluate(s => __hp.gfx?.warmup?.since(s) ?? null, report.startSnapshot.warm);
    if (has('night') && v.golden?.id === 'C2' && v.condition === 'variant') row.night = await page.evaluate(nightBays);
    if (has('coverage')) {
      const { rgba, ...mask } = await page.evaluate(() => __xb2cKitMask());
      row.mask = mask;
      fs.writeFileSync(out + '.' + v.id + '.mask.json.gz', gzipSync(JSON.stringify({ ...mask, rgba })));
    }
    if (settling) row.settling = settling;
    if (row.profile?.id && row.drawBatches.length) {
      const predicted = await kitCost({ profile: row.profile.id,
        views: [{ id: v.id, ...row.camera }], drawBatches: row.drawBatches });
      row.kitCost = predicted.views[0];
      row.kitCostEqual = row.kitCost.callsMain === row.kitCounts.callsMain && row.kitCost.trisMain === row.kitCounts.trisMain;
    }
    delete row.drawBatches;
    const profile = row.profile?.id;
    if (profile) {
      const b = budgetFor(profile), share = SHARES[profile];
      row.kitLimits = { calls: b.callsTotal * (share?.callsTotal.kits ?? 1), triangles: b.trisTotal * (share?.trisTotal.kits ?? 1), gate: !!share };
      row.kitUse = { calls: (row.kitCounts.callsMain + row.kitCounts.callsShadow) / row.kitLimits.calls, triangles: (row.kitCounts.trisMain +
      row.kitCounts.trisShadow) / row.kitLimits.triangles };
    }
    if (shots) {
      const f = path.join(shots, v.id + ".png");
      await page.screenshot({ path: f, timeout: 3e5 });
      row.png = f;
      row.pngSha = createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    }
    report.views.push(row);
    save();
  }
  if (has('drive')) {
    report.drive = [];
    for (const [sceneId, mode] of [['C2', 'walk'], ['C5', 'motorbike'], ['C8', 'aerial']]) {
      report.phase = 'drive ' + sceneId + ' ' + mode; save();
      const golden = read('tools/qa/gfx/golden_scenes.json').scenes.find(s => s.id === sceneId);
      const camera = mode === 'aerial' ? 'high' : mode === 'motorbike' ? 'bike' : 'walk';
      await place({ id: sceneId, golden, camera }, views.length);
      await page.evaluate(mode => {
        const h = __hp;
        if (mode !== 'aerial') h.aerialOff();
        if (mode === 'motorbike' && !globalThis.__xb2cMountMoto?.()) throw Error('motorbike spawn failed');
        h.golden.pause(false); __goldenClock.begin(__goldenClock.state().ms, Infinity);
      }, mode);
      const began = Date.now(), samples = [];
      const beginState = await page.evaluate(() => ({ pos: __hp.pState.pos.toArray(), ms: __goldenClock.state().ms }));
      if (mode !== 'aerial') await page.keyboard.down('w');
      try {
        while (Date.now() - began < 60000) {
          const row = await page.evaluate(({ mode, seconds }) => {
            const h = __hp;
            if (mode === 'aerial') {
              const c = h._aerialCam;
              // Continuous aerial travel, no teleport or instant camera replacement.
              const delta = Math.min(2, seconds - (globalThis.__xb2cAirAt ?? seconds));
              c.position.x += delta * 12; c.updateMatrixWorld(true);
              globalThis.__xb2cAirAt = seconds;
              h.world.updateFarHide(c.position.x, c.position.z);
            }
            return { pos: h.pState.pos.toArray(), camera: (h._aerialCam || h.camera).position.toArray(),
              ms: __goldenClock.state().ms, kits: h.gfx?.kits, mounted: h.pState.mounted?.type ?? null };
          }, { mode, seconds: (Date.now() - began) / 1000 });
          samples.push({ wallS: (Date.now() - began) / 1000, ...row });
          await sleep(1000);
        }
      } finally {
        if (mode !== 'aerial') await page.keyboard.up('w');
        await page.evaluate(() => __goldenClock.hold());
      }
      const last = samples.at(-1), coord = mode === 'aerial' ? 'camera' : 'pos';
      let distance = 0;
      for (let i = 1; i < samples.length; i++) distance += Math.hypot(...samples[i][coord].map((v,k)=>v-samples[i-1][coord][k]));
      report.drive.push({ sceneId, mode, wallS: (Date.now() - began) / 1000,
        simulationS: (last.ms - beginState.ms) / 1000, distanceM: distance, samples,
        programs: await page.evaluate(s => __hp.gfx.warmup.since(s), report.startSnapshot.warm) });
      save();
    }
  }
  if (has('swap')) {
    report.phase = 'swap'; save();
    const raw = await page.evaluate(async () => {
      const { xb2cInspect, kitsTick } = await import('/js/gfx/kits/runtime.js'), s = xb2cInspect();
      if (!s) return { blocker: 'kits unavailable' };
      const e = [...s.records.values()].find(e => e.available.has(0) && e.available.has(1) && e.level <= 1);
      if (!e) return { blocker: 'no resident LOD0/LOD1 pair', cells: __hp.gfx.kits.cells };
      const r0 = s.radius[0], frames = [];
      __goldenClock.hold();
      // Same camera for both endpoint colours; only the actual streaming centre crosses the radius.
      __hp.golden.aim({ eye: [e.rec.cx + 25, 8, e.rec.cz + 25], target: [e.rec.cx, 6, e.rec.cz], fov: 55 });
      let now = __goldenClock.state().ms;
      kitsTick(e.rec.cx + r0 * .8, e.rec.cz, now);
      for (let i = 0; i < 12; i++) { now += 50; kitsTick(e.rec.cx + r0 * .8, e.rec.cz, now); }
      const filter = { index: e.index, bytes: s.fadeBytes, texture: s.fade };
      const initial = __xb2cKitMask(filter);
      const before = e.level;
      const start = __goldenClock.nativeNow();
      kitsTick(e.rec.cx + r0 * .8, e.rec.cz, start);
      for (let frame = 0; frame <= 12; frame++) {
        const tickAt = __goldenClock.nativeNow();
        kitsTick(e.rec.cx + r0 * 1.1 + 1, e.rec.cz, tickAt);
        const mask = __xb2cKitMask(filter);
        frames.push({ frame, timelineMs: tickAt - start, wallMs: __goldenClock.nativeNow() - start,
          level: e.level, fadeByte: s.fadeBytes[e.index + 1], ...mask });
        if (e.level >= 1 || tickAt - start > 10000) break;
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      return { index: e.index, initial, before, frames };
    });
    fs.writeFileSync(out + '.swap.json.gz', gzipSync(JSON.stringify(raw)));
    if (raw.blocker) report.swap = raw;
    else {
      const last = raw.frames.at(-1), initial = raw.initial, steady = Math.max(initial.pixels, last.pixels);
      let sum = 0, count = 0;
      for (let i = 0; i < initial.rgba.length; i += 4) if (initial.rgba[i+3] && last.rgba[i+3]) {
        sum += deltaE2000(rgbLab(...initial.rgba.slice(i,i+3)), rgbLab(...last.rgba.slice(i,i+3))); count++;
      }
      report.swap = { index: raw.index, before: raw.before,
        frames: raw.frames.map(({ rgba, ...frame }) => frame),
        monotonic: raw.frames.every((f,i,a) => !i || f.level >= a[i-1].level),
        minMaskRatio: Math.min(...raw.frames.map(f => f.pixels / steady)),
        endpointMeanDE2000: count ? sum / count : null, comparedPixels: count,
        completionMs: raw.frames.find(f => f.level >= 1)?.timelineMs ?? null,
        maxFrameMs: Math.max(...raw.frames.map((f,i,a) => f.wallMs - (i ? a[i-1].wallMs : 0))),
        timing: 'Native clock into real kitsTick; one actual single-building raster per sample. Initial LOD0 is primed before timing.' };
      report.swap.within500msPlusFrame = report.swap.completionMs !== null &&
        report.swap.completionMs <= 500 + report.swap.maxFrameMs;
    }
    save();
  }
  report.programsAfterStart = await page.evaluate((s) => __hp.gfx?.warmup?.since(s) ?? null, report.startSnapshot.warm);
  save();
  report.programOwners = await page.evaluate(programs => {
    const keys = new Set((programs || []).map(p=>p.cacheKey)), owners = [];
    __hp.scene.traverse(o => {
      for (const material of [o.material, o.customDepthMaterial].flat().filter(Boolean)) {
        const p = __hp.renderer.properties.get(material).programs;
        for (const program of p?.values() || []) if (keys.has(program.cacheKey)) owners.push({
          object: o.name, material: material.name, type: material.type,
          kit: o.userData?.kitLod ?? null, map: !!material.map, roughnessMap: !!material.roughnessMap,
          metalnessMap: !!material.metalnessMap, skinned: !!o.isSkinnedMesh });
      }
    });
    return owners;
  }, report.programsAfterStart);
  save();
  if (has("context-loss")) {
    report.phase = 'context-loss'; save();
    report.context = await page.evaluate(async () => {
      const gl = __hp.renderer.getContext(), ext = gl.getExtension("WEBGL_lose_context");
      if (!ext) return { available: false };
      ext.loseContext();
      await new Promise((r) => setTimeout(r, 300));
      ext.restoreContext();
      await new Promise((r) => setTimeout(r, 300));
      const rendered = await Promise.race([
        __goldenClock.step(0).then(() => true),
        new Promise(resolve => setTimeout(() => resolve(false), 15000))
      ]);
      const ms = __hp.gfx?.kits?.contextRestoredMs;
      return { available: true, rendered, state: __hp.gfx?.kits,
        within2s: rendered && Number.isFinite(ms) && ms <= 2000 };
    });
    save();
  }
  report.programsAfterStart ??= await page.evaluate((s) => __hp.gfx?.warmup?.since(s) ?? null, report.startSnapshot.warm);
  report.finalKits = await page.evaluate(() => __hp.gfx?.kits ?? null);
  report.observedGates = {
    startReady: report.startSnapshot.kits?.ready === true && !report.startSnapshot.kits?.error,
    newPrograms: report.programsAfterStart?.length ?? null,
    sliceWithin8ms: report.finalKits ? report.finalKits.sliceMsP95 <= 8 : null,
    kitCostMainMatches: report.views.filter(v => v.kitCost).every(v => v.kitCostEqual),
    costMeasuredViews: report.views.filter(v => v.kitCost).length,
    withinShares: report.views.filter(v => v.kitUse).every(v => v.kitUse.calls <= 1 && v.kitUse.triangles <= 1),
    limit: 'Resident sets may be incomplete. These observations do not certify coverage, total shadow equality or hardware timing.'
  };
  if (has('sign-offsets')) {
    const measured = await page.evaluate(signOffsets);
    fs.writeFileSync(out + '.sign-offsets.json.gz', gzipSync(JSON.stringify(measured)));
    report.signOffsets = { measured: measured.measured, over015m: measured.over015m?.length, unmatched: measured.unmatched?.length };
  }
  report.webgl = await page.evaluate(() => globalThis.__xb2cffGL ?? null);
  if (has('gl-errors')) report.drawErrors = await page.evaluate(() => globalThis.__xb2cffDrawErrors ?? []);
  report.pass = report.errors.length === 0 && !report.consoleErrors.some(e => /Shader Error/.test(e)) &&
    !(report.webgl?.failures.length > 0);
  if (!report.pass) process.exitCode = 1;
  report.passScope = 'Page errors, shader errors and WebGL link/attribute failures; acceptance requires the separate measured gates.';
  report.phase = "done";
  save();
} catch (error) {
  report.fatal = String(error.stack || error);
  report.pass = false;
  save();
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {
  });
  if (server) {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
  save();
}

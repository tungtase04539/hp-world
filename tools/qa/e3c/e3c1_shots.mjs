import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { instrument } from "./e3c1_instrument.mjs";
const run = promisify(execFile), A = process.argv.slice(2), arg = (k, d) => A.includes("--" + k) ? A[A.indexOf("--" + k) + 1] : d;
const root = path.resolve(fileURLToPath(new URL("../../..", import.meta.url))), session = path.resolve(arg("session", "/work/evidence/e3c1/session.json"));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const json = (f, o) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(o, null, 2));
};
const sha = (s) => createHash("sha256").update(s).digest("hex");
if (!A.includes("--serve")) {
  const action = ["capture-base", "capture-final", "close"].find((k) => A.includes("--" + k));
  if (!action) throw Error("Use --serve, --capture-base, --capture-final or --close");
  const deadline = Date.now() + (action === "capture-base" ? 1190 : action === "capture-final" ? 2390 : 55) * 1e3;
  while (!fs.existsSync(session)) {
    if (Date.now() > deadline) throw Error("session startup timeout");
    await pause(300);
  }
  const S2 = JSON.parse(fs.readFileSync(session));
  if (action === "close" && S2.closed) {
    console.log(JSON.stringify({ ok: true, closed: true, alreadyClosed: true }));
    process.exit(0);
  }
  if (!S2.control || S2.closed) throw Error("session unavailable");
  if (action === "capture-base" && S2.baseComplete || action === "capture-final" && S2.finalComplete) {
    console.log(JSON.stringify({ ok: true, phase: action.slice(8), resumedCompleted: true }));
    process.exit(0);
  }
  const pending = fs.readdirSync(S2.control).filter((n) => n.endsWith(".request.json")).map((n) => JSON.parse(fs.readFileSync(path.join(S2.control, n)))).find((r2) => r2.action === action && !fs.existsSync(path.join(S2.control, r2.id + ".response.json")));
  const id = pending?.id ?? Date.now() + "-" + process.pid, file = path.join(S2.control, id + ".request.json"), response = path.join(S2.control, id + ".response.json");
  if (!pending) json(file, { id, action });
  while (!fs.existsSync(response)) {
    const now = JSON.parse(fs.readFileSync(session));
    if (now.error) throw Error(now.error);
    if (Date.now() > deadline) throw Error("control timeout " + action);
    await pause(500);
  }
  const r = JSON.parse(fs.readFileSync(response));
  console.log(JSON.stringify(r));
  process.exit(r.ok ? 0 : 1);
}
const out = path.resolve(arg("out", "/work/evidence/e3c1/visual")), base = path.resolve(arg("base", "/work/base-ro")), final = path.resolve(arg("final", root));
fs.mkdirSync(out, { recursive: true });
const control = path.join(out, "control");
fs.mkdirSync(control, { recursive: true });
const S = { version: "E3c1/1", pid: process.pid, started: (/* @__PURE__ */ new Date()).toISOString(), base, final, out, control, cdp: "http://127.0.0.1:18279", chromium: null, phase: "starting", closed: false, requests: [], overlays: [], sources: {}, assetFallbacks: {}, note: "SwiftShader functional/geometry counters only; no FPS or GPU certification." };
const save = () => json(session, S), servers = [];
let browser, context, page, busy = false, closing = false;
const finish = async () => {
  if (closing) return;
  closing = true;
  clearInterval(poller);
  clearTimeout(watchdog);
  await Promise.race([browser?.close(), pause(15e3)]);
  for (const server of servers) server.closeAllConnections?.();
  await Promise.all(servers.map((server) => new Promise((r) => server.close(r))));
  S.closed = true;
  S.phase = "closed";
  save();
};
let poller, watchdog = setTimeout(() => {
  S.error = "session deadline";
  save();
  finish().then(() => process.exit(3));
}, 95e5);
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(sig, () => {
  S.error = sig;
  save();
  finish().then(() => process.exit(3));
});
for(const event of ['uncaughtException','unhandledRejection'])process.once(event,error=>{S.error=String(error?.stack||error);save();finish().finally(()=>process.exit(1));});
const mime = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".glb": "model/gltf-binary", ".woff2": "font/woff2", ".wasm": "application/wasm", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".webp": "image/webp", ".jpg": "image/jpeg" };
let variant = "normal";
async function serve(tree, label) {
  const server = http.createServer(async (req, res) => {
    try {
      if (!["GET", "HEAD"].includes(req.method)) {
        res.writeHead(405).end();
        return;
      }
      const rel = decodeURIComponent(new URL(req.url, "http://localhost").pathname).replace(/^\/+/, ""), f = path.resolve(tree, rel || "index.html");
      if (!f.startsWith(tree + path.sep) || rel.includes("\0")) {
        res.writeHead(403).end();
        return;
      }
      let file = rel.startsWith("tools/qa/e3c/e3c1_") ? path.join(root, rel) : f;
      if (/^assets\/.*\.glb$/i.test(rel)) {
        const lite = path.join(tree, "assets_lite", rel.slice(7));
        if (fs.existsSync(lite)) {
          file = lite;
          const list = S.assetFallbacks[label] ||= [];
          if (!list.includes(rel)) list.push(rel);
        }
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404).end();
        return;
      }
      let buffer = fs.readFileSync(file);
      if (["js/citygen.js", "js/cellsink.js", "js/world.js", "js/device.js", "js/main.js"].includes(rel)) {
        const original = buffer.toString(), r = instrument(rel, original, variant);
        buffer = Buffer.from(r.source);
        S.sources[label + ":" + rel] = sha(original);
        const key = label + ":" + variant + ":" + rel;
        if (!S.overlays.some((o) => o.key === key)) {
          S.overlays.push({ key, originalSha256: sha(original), servedSha256: sha(buffer), edits: r.edits });
          json(path.join(out, "overlays", key.replaceAll(":", "-").replaceAll("/", "_") + ".json"), S.overlays.at(-1));
          save();
        }
      }
      res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream", "Content-Length": buffer.length, "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" });
      res.end(req.method === "HEAD" ? void 0 : buffer);
    } catch (e) {
      S.serverError = e.stack;
      save();
      res.writeHead(500).end(String(e));
    }
  });
  await new Promise((r, j) => {
    server.once("error", j);
    server.listen(0, "127.0.0.1", r);
  });
  servers.push(server);
  return "http://127.0.0.1:" + server.address().port;
}
const panopose = (x, z, heading, d = 25, pitch = 0.02) => {
  const yaw = -heading * Math.PI / 180;
  return [x - Math.sin(yaw) * Math.cos(pitch) * d, z - Math.cos(yaw) * Math.cos(pitch) * d, yaw, pitch, d];
};
const poses = { hospital: [-950, 470, -Math.PI / 2, 0.18, 140], pano025h090: panopose(-1007.4, 367.3, 90), pano025h135: panopose(-1007.4, 367.3, 135), gate: [577, -461, 0, 0.03, 16] };
async function diag(tree, label, record) {
  const dir = path.join(out, "diag");
  fs.mkdirSync(dir, { recursive: true });
  const adapter = `import{chromium}from ${JSON.stringify(pathToFileURL(process.env.PW_PATH || "/usr/local/lib/node_modules/playwright-core/index.mjs").href)};export function args(argv=process.argv.slice(2)){return {get:(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1]},has:k=>argv.includes('--'+k)}};export async function openGame(){const browser=await chromium.connectOverCDP(${JSON.stringify(S.cdp)});const pg=browser.contexts()[0].pages()[0];const facts=await pg.evaluate(()=>({...window.__e3times,tier:window.__hp.tier,gpu:window.__hp.gpu,errors:window.__e3errors}));return {...facts,pg,close:async()=>{}}}`;
  const loader = path.join(dir, label + "-loader.mjs"), preload = path.join(dir, label + "-register.mjs");
  fs.writeFileSync(loader, `export async function resolve(spec,ctx,next){const r=await next(spec,ctx);return r.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify("data:text/javascript;base64," + Buffer.from(adapter).toString("base64"))},shortCircuit:true}:r}`);
  fs.writeFileSync(preload, `import{register}from'node:module';register(${JSON.stringify(pathToFileURL(loader).href)},import.meta.url);`);
  const args = ["--import", preload, "tools/diag.mjs", "--software", "--quality", "lite", "--settle", "0"];
  let output = "", code = 0;
  try {
    const r = await run(process.execPath, args, { cwd: tree, timeout: 12e4, maxBuffer: 2e6 });
    output = r.stdout + r.stderr;
  } catch (e) {
    code = Number.isInteger(e.code) ? e.code : 1;
    output = (e.stdout || "") + (e.stderr || "") + String(e.signal || "");
  }
  fs.writeFileSync(path.join(dir, label + ".log"), output + "\nexit=" + code + "\n");
  const problems = output.split("V\u1EA4N \u0110\u1EC0:\n")[1]?.trim().split("\n").filter(Boolean) || [];
  const info = { cwd: tree, command: [process.execPath, ...args], timeoutMs: 12e4, exit: code, completed: output.includes("Ph\u01B0\u01A1ng ti\u1EC7n:") && /tier \d+ \|/.test(output), problems };
  json(path.join(dir, label + ".json"), info);
  record.diag = info;
}
async function load(origin, tier, flag, label, mode = "normal") {
  if (context) await context.close();
  variant = mode;
  context = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  await context.addInitScript(() => {
    let state = 314159;
    Math.random = () => {
      state = Math.imul(1664525, state) + 1013904223 >>> 0;
      return state / 4294967296;
    };
    const Native = Date, fixed = Date.UTC(2026, 5, 15, 5);
    class FixedDate extends Native {
      constructor(...args) {
        super(...args.length ? args : [fixed]);
      }
      static now() {
        return fixed;
      }
    }
    globalThis.Date = FixedDate;
    window.__e3errors = [];
  });
  await context.route("**/*", (r) => r.request().url().startsWith(origin + "/") || /^(data:|blob:)/.test(r.request().url()) ? r.continue() : r.abort());
  page = await context.newPage();
  const record = { label, tier, flag, mode, url: null, errors: [], consoleErrors: [], requests: [], shots: [], started: (/* @__PURE__ */ new Date()).toISOString() };
  page.on("pageerror", (e) => {
    record.errors.push(e.message);
    page.evaluate((m) => window.__e3errors.push(m), e.message).catch(() => {
    });
  });
  page.on("console", (m) => {
    if (m.type() === "error") record.consoleErrors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(origin)) record.requests.push([new URL(r.url()).pathname, r.status()]);
  });
  page.on("requestfailed", (r) => {
    const why = r.failure()?.errorText;
    if (!/ERR_ABORTED/.test(why || "") && r.url().startsWith(origin)) record.requests.push([new URL(r.url()).pathname, why]);
  });
  const qs = new URLSearchParams({ qa: "1", qaTier: String(tier), qaProfile: "T" + tier, quality: "lite", aq: "0", labels: "0", time: "12", timefreeze: "1", weather: "clear", perfstatic: "1", assetsrc: "pages" });
  if (flag) qs.set("gfx2", flag);
  record.url = origin + "/index.html?" + qs;
  const t0 = Date.now();
  await page.goto(record.url, { waitUntil: "domcontentloaded", timeout: 18e4 });
  await page.waitForFunction(() => window.__hp?.teleport, null, { timeout: 48e4 });
  record.hpReadyMs = Date.now() - t0;
  await page.waitForFunction(() => !document.getElementById("startBtn")?.classList.contains("loading"), null, { timeout: 48e4 });
  await page.evaluate(() => {
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const ok = (el) => el && !el.disabled && !el.classList.contains("hidden") && getComputedStyle(el).display !== "none";
    for (const id of ["mpSolo", "startBtn"]) {
      const el = document.getElementById(id);
      if (ok(el)) {
        el.click();
        break;
      }
    }
  });
  await page.waitForFunction(() => document.getElementById("titleScreen")?.classList.contains("hidden"), null, { timeout: 24e4 });
  record.startReadyMs = Date.now() - t0;
  record.actual = await page.evaluate((times) => {
    window.__e3times = times;
    const h = window.__hp;
    h.pinQuality(true);
    h.camOcclusion(false);
    h.weather.force("clear", true);
    for (const id of ["hud", "dialogue", "prompt", "toast", "banner", "touchControls", "gpuWarn", "titleScreen", "phoneRotate"]) document.getElementById(id)?.style.setProperty("display", "none");
    return { tier: h.tier, gpu: h.gpu, profile: h.gfx?.profile || { id: "T" + h.tier, source: "legacy-tier (gfx2 absent)" }, perfStatic: h.perfStatic };
  }, { hpReadyMs: record.hpReadyMs, startReadyMs: record.startReadyMs });
  if (record.actual.tier !== tier || record.actual.profile.id !== "T" + tier) throw Error("ACTUAL tier/profile mismatch " + JSON.stringify(record.actual));
  return record;
}
async function snap(record, spot, hour, dir, take = true) {
  await page.evaluate(({ pose, hour: hour2 }) => {
    const h = window.__hp;
    h.setTime(hour2 / 24);
    h.weather.force("clear", true);
    h.teleport(...pose);
    h.dayNight.update(0, h.pState.pos, h.camera);
  }, { pose: poses[spot], hour });
  await page.waitForFunction(() => window.__e3c1.pipeline.length >= 2, null, { timeout: 18e4 });
  await page.evaluate(() => {
    window.__e3c1.pipeline = [];
  });
  await page.waitForFunction(() => window.__e3c1.pipeline.length >= 3, null, { timeout: 18e4 });
  const file = spot + "-" + hour + ".png";
  if (take) await page.screenshot({ path: path.join(dir, file), timeout: 3e5 });
  const facts = await page.evaluate(() => {
    const h = window.__hp;
    return { camera: h.camera.matrixWorld.toArray(), projection: h.camera.projectionMatrix.toArray(), position: h.camera.position.toArray(), weather: h.weather.current, rendered: h.weather.rendered ?? null, hour: h.dayNight.hours, programs: h.renderer.info.programs.map((p) => ({ name: p.name, usedTimes: p.usedTimes, diagnostics: p.diagnostics ? { runnable: p.diagnostics.runnable, programLog: p.diagnostics.programLog, vertexShader: p.diagnostics.vertexShader?.log, fragmentShader: p.diagnostics.fragmentShader?.log } : null })), counters: window.__e3c1.pipeline.slice(-3), hospitals: window.__e3c1.report().hospitals };
  });
  record.shots.push({ spot, hour, file: take ? file : null, pose: poses[spot], ...facts });
  json(path.join(dir, "record.json"), record);
}
async function capture(label, origin, tree) {
  const phaseDir = path.join(out, label);
  fs.mkdirSync(phaseDir, { recursive: true });
  const matrix = [{ tier: 1, flag: "" }, { tier: 3, flag: "" }, { tier: 0, flag: "" }, { tier: 1, flag: "street,veg" }, { tier: 3, flag: "street,veg" }];
  const results = [];
  for (const { tier, flag } of matrix) {
    S.phase = label + "-t" + tier + "-" + (flag || "off");
    save();
    const dir = path.join(phaseDir, "t" + tier + "-" + (flag ? "street-veg" : "off"));
    fs.mkdirSync(dir, { recursive: true });
    const record = await load(origin, tier, flag, label);
    results.push(record);
    json(path.join(dir, "record.json"), record);
    const data = await page.evaluate(() => window.__e3c1.report());
    json(path.join(dir, "runtime.json"), data);
    for (const key of ["rows", "rowBytes"]) {
      const value = await page.evaluate((k) => window.__e3c1[k], key);
      fs.writeFileSync(path.join(dir, key + ".json.gz"), gzipSync(JSON.stringify(value)));
    }
    if (label === "base" && tier === 1 && !flag) {
      json(path.join(out, "decision.json"), data.decision);
      if (data.decision.chosen === "STOP" || data.decision.preVerdict !== data.decision.registeredVerdict) throw Error("Stale-cell decision STOP");
      const crossings = data.strips.filter((s) => s.intersections?.length).sort((a, b) => b.extent[1] - b.extent[0] - (a.extent[1] - a.extent[0])).slice(0, 3);
      crossings.forEach((s, i) => {
        poses["crossing" + (i + 1)] = [s.position[0], s.position[2], s.rot, 0.18, 22];
      });
      json(path.join(out, "poses.json"), poses);
    }
    if (label === "final" && fs.existsSync(path.join(out, "poses.json"))) Object.assign(poses, JSON.parse(fs.readFileSync(path.join(out, "poses.json"))));
    if (tier === 1 && !flag) await diag(tree, label, record);
    await snap(record, "hospital", 12, dir, true);
    if (tier === 1 && !flag) for (const spot of Object.keys(poses).filter((k) => k !== "hospital")) await snap(record, spot, 12, dir, true);
    await snap(record, "hospital", 21, dir, tier !== 0);
    record.finished = (/* @__PURE__ */ new Date()).toISOString();
    record.assetFetch = await page.evaluate(() => window.__hp.assetFetchLog?.());
    json(path.join(dir, "record.json"), record);
    console.log(S.phase, "done");
    json(path.join(phaseDir, "index.json"), results.map((r) => ({ tier: r.tier, flag: r.flag, errors: r.errors, consoleErrors: r.consoleErrors, requests: r.requests })));
  }
  if (label === "final") {
    const dir = path.join(phaseDir, "lookoff-t1");
    fs.mkdirSync(dir, { recursive: true });
    const record = await load(origin, 1, "", "final", "lookoff");
    const data = await page.evaluate(() => window.__e3c1.report());
    json(path.join(dir, "runtime.json"), data);
    for (const key of ["rows", "rowBytes"]) {
      const value = await page.evaluate((k) => window.__e3c1[k], key);
      fs.writeFileSync(path.join(dir, key + ".json.gz"), gzipSync(JSON.stringify(value)));
    }
    await snap(record, "hospital", 12, dir, true);
    record.finished = (/* @__PURE__ */ new Date()).toISOString();
    json(path.join(dir, "record.json"), record);
  }
  if (context) {
    await context.close();
    context = null;
  }
  S.phase = label + "-complete";
  S[label + "Complete"] = true;
  save();
  json(path.join(phaseDir, "complete.json"), { ok: true, finished: (/* @__PURE__ */ new Date()).toISOString() });
  return { ok: true, phase: label, out: phaseDir };
}
try {
  const origins = { base: await serve(base, "base"), final: await serve(final, "final") };
  S.origins = origins;
  const { chromium } = await import(process.env.PW_PATH || "/usr/local/lib/node_modules/playwright-core/index.mjs");
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/chromium", headless: true, chromiumSandbox: false, timeout: 18e4, args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--remote-debugging-port=18279", "--disable-background-networking", "--disable-component-update", "--no-first-run", "--disable-sync", "--disable-features=Translate,MediaRouter,OptimizationHints", "--mute-audio", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"] });
  S.chromium = browser.version();
  S.phase = "ready";
  save();
  poller = setInterval(async () => {
    if (busy || closing) return;
    const names = fs.readdirSync(control).filter((n) => n.endsWith(".request.json")).sort();
    for (const name of names) {
      const file = path.join(control, name);
      if (fs.statSync(file).size > 16384) throw Error("Control file too large");
      const req = JSON.parse(fs.readFileSync(file));
      if (!/^\d+-\d+$/.test(req.id) || !["capture-base", "capture-final", "close"].includes(req.action)) throw Error("Invalid control request");
      const response = path.join(control, req.id + ".response.json");
      if (fs.existsSync(response)) continue;
      busy = true;
      try {
        let result;
        if (req.action === "close") {
          await finish();
          result = { ok: true, closed: true };
        } else if (req.action === "capture-final" && !S.baseComplete) throw Error("Baseline not complete");
        else result = await capture(req.action.slice(8), origins[req.action.slice(8)], req.action === "capture-base" ? base : final);
        json(response, result);
      } catch (e) {
        S.error = e.stack;
        save();
        json(response, { ok: false, error: e.stack });
        await finish();
        process.exitCode = 1;
      } finally {
        busy = false;
      }
      break;
    }
  }, 300);
} catch (e) {
  S.error = e.stack;
  save();
  await finish();
  process.exitCode = 1;
}

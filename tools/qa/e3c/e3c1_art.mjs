import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { instrument } from "./e3c1_instrument.mjs";
import { litWindows } from "./e3c1_math.mjs";
const A = process.argv.slice(2), arg = (k, d) => A.includes("--" + k) ? A[A.indexOf("--" + k) + 1] : d, phase = arg("phase", "base"), session = JSON.parse(fs.readFileSync(arg("session", "/work/evidence/e3c1/session.json"))), root = path.resolve(fileURLToPath(new URL("../../..", import.meta.url))), tree = session[phase], origin = session.origins[phase], out = path.join(session.out, "art-" + phase);
fs.mkdirSync(out, { recursive: true });
const { chromium } = await import(process.env.PW_PATH || "/usr/local/lib/node_modules/playwright-core/index.mjs"), browser = await chromium.connectOverCDP(session.cdp);
if (browser.contexts().some((c) => c.pages().some((p) => !["about:blank", ""].includes(p.url())))) throw Error("Main capture must be idle before art");
let context;
const records = [];
const save = () => fs.writeFileSync(path.join(out, "art.json"), JSON.stringify({ phase, records }, null, 2));
const watchdog = setTimeout(() => {
  context?.close().finally(() => process.exit(3));
}, 11e5);
try {
  for (const tier of [1, 3]) {
    context = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, serviceWorkers: "block" });
    await context.addInitScript(() => {
      let seed = 314159;
      Math.random = () => {
        seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
        return seed / 4294967296;
      };
      const Native = Date, now = Date.UTC(2026, 5, 15, 5);
      globalThis.Date = class extends Native {
        constructor(...args) {
          super(...args.length ? args : [now]);
        }
        static now() {
          return now;
        }
      };
    });
    await context.route("**/js/citygen.js", (route) => {
      const r = instrument("js/citygen.js", fs.readFileSync(path.join(tree, "js/citygen.js"), "utf8"), "normal");
      return route.fulfill({ contentType: "text/javascript", body: r.source });
    });
    await context.route("**/*", (route) => route.request().url().startsWith(origin + "/") || /^(blob:|data:)/.test(route.request().url()) ? route.fallback() : route.abort());
    const page = await context.newPage(), record = { tier, errors: [], consoleErrors: [], shots: [] };
    records.push(record);
    page.on("pageerror", (e) => record.errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") record.consoleErrors.push(m.text());
    });
    save();
    await page.goto(origin + `/index.html?qa=1&qaTier=${tier}&qaProfile=T${tier}&quality=lite&aq=0&labels=0&time=12&timefreeze=1&weather=clear&perfstatic=1&assetsrc=pages`, { waitUntil: "domcontentloaded", timeout: 18e4 });
    await page.waitForFunction(() => window.__hp?.teleport, null, { timeout: 48e4 });
    await page.waitForFunction(() => !document.getElementById("startBtn")?.classList.contains("loading"), null, { timeout: 48e4 });
    await page.evaluate(() => {
      document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
      const b = document.getElementById("mpSolo");
      b?.click();
    });
    await page.waitForFunction(() => document.getElementById("titleScreen")?.classList.contains("hidden"), null, { timeout: 18e4 });
    record.actual = await page.evaluate(() => {
      const h = window.__hp;
      h.pinQuality(true);
      h.camOcclusion(false);
      h._aerialCam = h.camera;
      h.weather.force("clear", true);
      const style = document.createElement("style");
      style.textContent = "body>*:not(#scene){display:none!important}";
      document.head.appendChild(style);
      return { tier: h.tier, gpu: h.gpu, profile: h.gfx?.profile ?? { id: "T" + h.tier, source: "legacy-tier" } };
    });
    const proof = await page.evaluate(async () => {
      await Promise.all(window.__e3c1.shaPending);
      return window.__e3c1.report();
    });
    fs.writeFileSync(path.join(out, `t${tier}-runtime.json.gz`), gzipSync(JSON.stringify(proof)));
    const counts = litWindows(proof.surfaces.map((s) => ({ edge: s.way + ":" + s.vertices[0].join(","), seed8: s.seed8, floors: s.floors, bays: s.bays })));
    record.windowCounts = counts;
    save();
    const pano = (x, z, h, d = 25) => {
      const yaw = -h * Math.PI / 180, p = 0.02;
      return [x - Math.sin(yaw) * Math.cos(p) * d, z - Math.cos(yaw) * Math.cos(p) * d, yaw, p, d];
    };
    const capturePoses = [{ spot: "hospital", hour: 12, pose: [-950, 470, -Math.PI / 2, 0.18, 140] }, { spot: "hospital", hour: 21, pose: [-950, 470, -Math.PI / 2, 0.18, 140] }, ...tier === 1 ? [{ spot: "pano025h090", hour: 12, pose: pano(-1007.4, 367.3, 90) }, { spot: "pano025h135", hour: 12, pose: pano(-1007.4, 367.3, 135) }, { spot: "gate", hour: 12, pose: [577, -461, 0, 0.03, 16] }] : []];
    for (const { hour, pose, spot } of capturePoses) {
      await page.evaluate(({ hour: hour2, pose: pose2 }) => {
        const h = window.__hp;
        h.setTime(hour2 / 24);
        h.weather.force("clear", true);
        h.teleport(...pose2);
        h.dayNight.update(0, h.pState.pos, h.camera);
        h.camera.updateMatrixWorld(true);
        window.__e3c1.pipeline = [];
      }, { hour, pose });
      await page.waitForFunction(() => window.__e3c1.pipeline.length >= 6, null, { timeout: 24e4 });
      const file = `t${tier}-${spot}-${hour}.png`;
      await page.screenshot({ path: path.join(out, file), timeout: 12e4 });
      record.shots.push({ spot, hour, pose, file, ...await page.evaluate(() => {
        const h = window.__hp;
        return { camera: h.camera.matrixWorld.toArray(), projection: h.camera.projectionMatrix.toArray(), weather: h.weather.current, rendered: h.weather.rendered, counters: window.__e3c1.pipeline.slice(-3) };
      }) });
      save();
    }
    for (const way of ["1019670903", "1019670905"]) {
      const pin = proof.hospitals.find((p) => p.way === way);
      if (pin.dead) continue;
      await page.evaluate((pin2) => {
        const h = window.__hp;
        h.setTime(0.5);
        h.weather.force("clear", true);
        h.teleport(pin2.centroid[0], pin2.centroid[1], Math.PI / 2, 0.1, 95);
        h.dayNight.update(0, h.pState.pos, h.camera);
        h.camera.updateMatrixWorld(true);
        window.__e3c1.pipeline = [];
      }, pin);
      await page.waitForFunction(() => window.__e3c1.pipeline.length >= 5, null, { timeout: 24e4 });
      const file = `t${tier}-${way}-noon.png`;
      await page.screenshot({ path: path.join(out, file), timeout: 12e4 });
      const masks = await page.evaluate(({ way: way2 }) => {
        const h = window.__hp, T = h.THREE, r = h.renderer, scene = h.scene, camera = h.camera, w = r.domElement.width, ht = r.domElement.height, rt = new T.WebGLRenderTarget(w, ht), black = new T.MeshBasicMaterial({ color: 0, side: T.DoubleSide, fog: false }), overlay = new T.Scene(), materials = [], geos = [];
        const old = { target: r.getRenderTarget(), override: scene.overrideMaterial, clear: r.autoClear, color: r.getClearColor(new T.Color()).clone(), alpha: r.getClearAlpha(), shadow: r.shadowMap.autoUpdate };
        const surfaces = window.__e3c1.surfaces.filter((s) => s.way === way2), add = (s, lo, hi, color) => {
          const low = s.uv[0][1], top = s.uv[2][1];
          lo = Math.max(lo, low);
          hi = Math.min(hi, top);
          if (hi <= lo) return;
          const a = s.vertices[0], b = s.vertices[1], base = a[1] - low, g = new T.BufferGeometry();
          g.setAttribute("position", new T.Float32BufferAttribute([a[0], base + lo, a[2], b[0], base + lo, b[2], b[0], base + hi, b[2], a[0], base + hi, a[2]], 3));
          g.setIndex([0, 1, 2, 0, 2, 3]);
          const m2 = new T.MeshBasicMaterial({ color, side: T.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
          geos.push(g);
          materials.push(m2);
          overlay.add(new T.Mesh(g, m2));
        };
        for (const s of surfaces) {
          add(s, -0.3, 7.2, 16711680);
          add(s, 7.2, 3.9 + (s.floors - 1) * 3.3, 65280);
        }
        const pixels = new Uint8Array(w * ht * 4);
        try {
          r.shadowMap.autoUpdate = false;
          r.setRenderTarget(rt);
          r.setClearColor(0, 1);
          r.autoClear = true;
          scene.overrideMaterial = black;
          r.render(scene, camera);
          r.autoClear = false;
          r.render(overlay, camera);
          r.readRenderTargetPixels(rt, 0, 0, w, ht, pixels);
        } finally {
          scene.overrideMaterial = old.override;
          r.setRenderTarget(old.target);
          r.autoClear = old.clear;
          r.setClearColor(old.color, old.alpha);
          r.shadowMap.autoUpdate = old.shadow;
          rt.dispose();
          black.dispose();
          materials.forEach((m2) => m2.dispose());
          geos.forEach((g) => g.dispose());
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = ht;
        const ctx = canvas.getContext("2d"), data = ctx.createImageData(w, ht);
        for (let y = 0; y < ht; y++) data.data.set(pixels.subarray((ht - 1 - y) * w * 4, (ht - y) * w * 4), y * w * 4);
        ctx.putImageData(data, 0, 0);
        return { png: canvas.toDataURL("image/png").split(",")[1], w, h: ht };
      }, { way });
      const maskFile = file.replace(".png", "-mask.png");
      fs.writeFileSync(path.join(out, maskFile), Buffer.from(masks.png, "base64"));
      const raw = fs.readFileSync(path.join(out, file)).toString("base64"), m = fs.readFileSync(path.join(out, maskFile)).toString("base64");
      const crops = await page.evaluate(async ({ raw: raw2, mask }) => {
        const image = new Image(), mi = new Image();
        image.src = "data:image/png;base64," + raw2;
        mi.src = "data:image/png;base64," + mask;
        await Promise.all([image.decode(), mi.decode()]);
        const c = document.createElement("canvas");
        c.width = image.width;
        c.height = image.height;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(0, 0, c.width, c.height);
        ctx.drawImage(mi, 0, 0);
        const ids = ctx.getImageData(0, 0, c.width, c.height).data, results = [];
        for (const kind of ["podium", "upper"]) {
          const out2 = ctx.createImageData(c.width, c.height);
          let count = 0, sum = 0, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
          const belongs = (x, y) => {
            const i = (y * c.width + x) * 4;
            return kind === "podium" ? ids[i] > 120 && ids[i + 1] < 80 : ids[i + 1] > 120 && ids[i] < 80;
          };
          for (let y = 1; y < c.height - 1; y++) for (let x = 1; x < c.width - 1; x++) {
            if (![[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].every(([a, b]) => belongs(x + a, y + b))) continue;
            const i = (y * c.width + x) * 4;
            out2.data.set(pixels.data.subarray(i, i + 4), i);
            sum += 0.2126 * pixels.data[i] + 0.7152 * pixels.data[i + 1] + 0.0722 * pixels.data[i + 2];
            count++;
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
          ctx.putImageData(out2, 0, 0);
          const crop = document.createElement("canvas");
          crop.width = Math.max(1, x1 - x0 + 1);
          crop.height = Math.max(1, y1 - y0 + 1);
          crop.getContext("2d").drawImage(c, x0, y0, crop.width, crop.height, 0, 0, crop.width, crop.height);
          results.push({ kind, count, mean: count ? sum / count : null, bounds: [x0, y0, x1, y1], png: crop.toDataURL("image/png").split(",")[1] });
        }
        return results;
      }, { raw, mask: m });
      for (const crop of crops) {
        fs.writeFileSync(path.join(out, file.replace(".png", "-" + crop.kind + ".png")), Buffer.from(crop.png, "base64"));
        delete crop.png;
      }
      record.shots.push({ way, file, maskFile, crops, ratio: crops[0].mean / crops[1].mean });
      save();
    }
    await context.close();
    context = null;
    console.log(phase, "art tier", tier, "done");
  }
} catch (e) {
  fs.writeFileSync(path.join(out, "error.log"), e.stack);
  process.exitCode = 1;
} finally {
  clearTimeout(watchdog);
  await context?.close();
  save();
}
process.exit(process.exitCode || 0);

// Manual offline browser evidence. One Chromium; no GPU-performance claim.
// node tests/e3b_polish_probe.mjs --out /work/evidence/e3bffufufu/probe \
//   --base /work/evidence/e3bffufufu/base
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from '/usr/local/lib/node_modules/playwright-core/index.mjs';

const arg = (k, fallback) => {
  const i = process.argv.indexOf('--' + k);
  return i < 0 ? fallback : process.argv[i + 1];
};
const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.resolve(arg('out', '/work/evidence/e3bffufufu/probe'));
const base = arg('base', null);
fs.mkdirSync(out, { recursive: true });
const summary = { hardwareProof: false, method: 'Production effect meshes in an isolated scene; fixed 60 Hz replay plus observed rAF gaps. SwiftShader/readPixels timings include probe overhead, not PC/phone performance.', runs: [] };
const save = () => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2));
save();
let revision = 'final';
const mime = { '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, '');
  if (rel === 'favicon.ico') { res.writeHead(204).end(); return; }
  if (rel === '__e3b_probe') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><body style="margin:0"></body>');
    return;
  }
  if (rel.split('/').includes('..')) { res.writeHead(403).end(); return; }
  const file = revision === 'base' && ['js/citygen.js', 'js/streetlife.js'].includes(rel)
    ? path.join(base, path.basename(rel)) : path.join(root, rel);
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  summary.chromium = browser.version();
  for (revision of base ? ['base', 'final'] : ['final']) for (const touch of [false, true]) {
    const profile = touch ? 'phone' : 'pc', width = touch ? 360 : 640, height = touch ? 640 : 360;
    const errors = { page: [], console: [], http: [] };
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', e => errors.page.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.console.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.http.push({ url: r.url(), status: r.status() }); });
    console.log(JSON.stringify({ revision, profile, phase: 'begin' }));
    await page.goto(origin + '/__e3b_probe?quality=lite&qa=1&qaTier=' + (touch ? 1 : 3));
    const result = await page.evaluate(async ({ width, height, revision, profile }) => {
      const T = await import('three');
      const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
      const { createFishMeshes } = await import('/js/hobby/fish_mesh.js');
      const { createKiteMesh, animateKiteTail } = await import('/js/hobby/kite_mesh.js');
      const { createKiteState, launchKite, stepKite, kitePosition } = await import('/js/hobby/kite_sim.js');
      const { kiteEquilibrium } = await import('/js/shared/kite.js');
      const { buildStreetLifeMeshes } = await import('/js/streetlife.js');
      const { TIER, GPU_NAME } = await import('/js/device.js');
      const { installToneMapping } = await import('/js/post.js');
      const renderer = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
      renderer.setSize(width, height); document.body.append(renderer.domElement);
      installToneMapping(renderer);
      const scene = new T.Scene(); scene.background = new T.Color('#20323b');
      scene.add(new T.HemisphereLight(0xffffff, 0x777777, 3));
      const sun = new T.DirectionalLight(0xffffff, 2); sun.position.set(3, 6, 4); scene.add(sun);
      const camera = new T.PerspectiveCamera(50, width / height, .1, 100);
      const actor = new T.Group(); scene.add(actor);
      const game = { tier: TIER, scene, camera, cam: { reduceMotion: false }, player: { group: actor, setHold() {}, palmWorld(_side, out) { return out.set(-.1, 1.3, 0); } } };
      const fish = createFishMeshes(game), spot = { x: 0, z: 0, cx: 0, cz: 3.5, yaw: 0 };
      const fishState = { active: true, phase: 'floating', elapsed: 0, tension: .3, progress: 0, runLock: false, caught: false };
      const kite = await createKiteMesh('life2_kite_phuong', TIER);
      const hand = new T.Vector3(0, 1.2, 0), wind = { dx: 1, dz: 0, ms: 5 };
      let state, kind, castReleased = false;
      const flags = buildStreetLifeMeshes({ LITE: TIER <= 1, G: {
        propMaterial: () => new T.MeshLambertMaterial(), mergeGeometriesRaw: parts => mergeGeometries(parts),
      }, inst(name, geometry, material, list) {
        const mesh = new T.InstancedMesh(geometry, material, list.length), dummy = new T.Object3D();
        mesh.name = name;
        list.forEach((row, i) => { dummy.position.set(row.x, row.y, row.z); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
        return mesh;
      } }, { overI: [], groundI: [], spillI: [], greenI: [], vines: [], flagsHouse: [{ x: 0, z: 0, y: 0, yo: 0 }], banners: [], gates: [], stats: {} });
      const flag = flags[0];
      function reset(effect) {
        fish.stop(); fish.root.removeFromParent(); fish.rod.removeFromParent(); kite.mesh.removeFromParent(); flag.removeFromParent();
        kind = effect; castReleased = false;
        if (kind.startsWith('fish')) {
          fish.start(spot); fishState.phase = kind === 'fish-cast' ? 'casting' : 'floating';
          fishState.elapsed = 0;
          if (kind === 'fish-float') { fish.release(); castReleased = true; }
          camera.position.set(-4, 3, -4); camera.lookAt(0, 1.6, 1.6);
        } else if (kind === 'kite') {
          state = launchKite(createKiteState()); state.mode = 'flying'; state.L = 12; state.theta = kiteEquilibrium(5, 0);
          kitePosition(state, wind, hand); scene.add(kite.mesh); kite.mesh.position.set(state.x, state.y, state.z); kite.mesh.lookAt(hand);
          const towardHand = hand.clone().sub(kite.mesh.position).normalize();
          camera.position.copy(kite.mesh.position).addScaledVector(towardHand, 6); camera.position.z += 2;
          camera.lookAt(kite.mesh.position);
        } else {
          scene.add(flag); camera.position.set(-2, 1, 4); camera.lookAt(.7, .1, 0);
        }
        camera.updateMatrixWorld();
      }
      const point = new T.Vector3();
      function step(dt, t) {
        if (kind.startsWith('fish')) {
          if (kind === 'fish-cast' && t >= .55 && !castReleased) { fish.release(); castReleased = true; }
          fishState.phase = kind === 'fish-cast' && t < 1.45 ? 'casting' : 'floating';
          fishState.elapsed = fishState.phase === 'casting' ? t : Math.max(0, t - 1.45);
          fish.update(fishState, dt, t, false); point.copy(kind === 'fish-cast' ? fish.tip : fish.bobber.position);
        } else if (kind === 'kite') {
          stepKite(state, dt, 5, 0, 0); kitePosition(state, wind, hand);
          kite.mesh.position.set(state.x, state.y, state.z); kite.mesh.lookAt(hand);
          animateKiteTail(kite, t, 5, false, 6);
          point.copy(kite.mesh.position);
        } else point.set(.85, .32, 0);
        scene.updateMatrixWorld(true);
        const world = point.toArray(); point.project(camera);
        return { world, screen: [(point.x + 1) * width / 2, (1 - point.y) * height / 2] };
      }
      const gl = renderer.getContext(), current = new Uint8Array(width * height * 4), previous = new Uint8Array(current.length);
      const read = () => gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, current);
      function pixels() {
        let changed = 0, sum = 0, max = 0;
        for (let i = 0; i < current.length; i += 4) {
          const d = Math.max(Math.abs(current[i] - previous[i]), Math.abs(current[i + 1] - previous[i + 1]), Math.abs(current[i + 2] - previous[i + 2]));
          changed += +(d > 0); sum += d; max = Math.max(max, d);
        }
        previous.set(current); return { changed, mean: sum / (width * height), max };
      }
      const runs = [];
      for (const effect of ['fish-float', 'fish-cast', 'kite', 'flag']) {
        reset(effect); step(0, 0); renderer.render(scene, camera); read(); previous.set(current);
        const fixed = []; let last;
        for (let i = 1; i <= 120; i++) {
          const pose = step(1 / 60, i / 60); renderer.render(scene, camera); read();
          const delta = last ? Math.hypot(pose.screen[0] - last.screen[0], pose.screen[1] - last.screen[1]) : 0;
          fixed.push({ frame: i, t: i / 60, ...pose, screenDeltaPx: delta, pixels: pixels() }); last = pose;
        }
        const shot = renderer.domElement.toDataURL('image/png').split(',')[1];
        reset(effect); step(0, 0); renderer.render(scene, camera);
        const raf = [], warmupRafMs = []; let stamp = await new Promise(requestAnimationFrame), t = 0;
        // Retain startup scheduling separately; every measured run gets the same
        // eight warmup frames, including completed GPU uploads/readback.
        for (let i = 0; i < 8; i++) {
          const next = await new Promise(requestAnimationFrame); warmupRafMs.push(next - stamp); stamp = next;
          renderer.render(scene, camera); read();
        }
        for (let i = 0; i < 90; i++) {
          const next = await new Promise(requestAnimationFrame), gap = next - stamp; stamp = next;
          const dt = effect.startsWith('fish') ? gap / 1000 : Math.min(.05, gap / 1000); t += dt;
          const begin = performance.now(); step(dt, t); renderer.render(scene, camera); read();
          raf.push({ frame: i, gapMs: gap, workMs: performance.now() - begin });
        }
        runs.push({ effect, fixed, raf, warmupRafMs, shot });
      }
      // Execute the exact emitted chance/hash/selection GLSL in a small target.
      const { fabricMaterial } = await import('/js/citygen.js'), previousWorker = window.Worker;
      window.Worker = class { postMessage() {} };
      let material;
      try { material = fabricMaterial(); } finally { window.Worker = previousWorker; }
      const shader = { vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader, uniforms: {} };
      material.onBeforeCompile(shader, renderer);
      const s = shader.fragmentShader, hash = s.match(/float h21\(vec2 p\)\{[^}]+\}/)[0];
      const zone = s.match(/  vec2 tranPhuDelta = [^\n]+\n  (?:bool tranPhu =|float tranPhuSignChance =)[^\n]+/)[0];
      const selection = s.match(/    if \((?:h21\(vec2\(signSeed[^\n]+|tranPhu\)) rowSign = ss;/)[0];
      const radii = [0, 90, 95, 100, 105, 110, 120];
      const probeMaterial = new T.ShaderMaterial({
        vertexShader: 'void main(){gl_Position=vec4(position.xy,0.0,1.0);}',
        fragmentShader: hash + '\nvoid main(){float r=0.0;\n' + radii.map((r, i) => `if(floor(gl_FragCoord.y)==${i}.0)r=${r}.0;`).join('\n') +
          '\nvec2 vFabXZ=vec2(690.0+r,-245.0);\n' + zone + (s.includes('bool tranPhu =') ? '\nfloat tranPhuSignChance=tranPhu?1.0:0.0;' : '') +
          '\nfloat signSeed=(floor(gl_FragCoord.x)+0.5)/256.0,ss=1.0,rowSign=0.0;\n' + selection +
          '\ngl_FragColor=vec4(tranPhuSignChance,rowSign,0.0,1.0);}',
      });
      const probeScene = new T.Scene(); probeScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), probeMaterial));
      const target = new T.WebGLRenderTarget(256, radii.length), bytes = new Uint8Array(256 * radii.length * 4), repeat = new Uint8Array(bytes.length);
      renderer.setRenderTarget(target); renderer.render(probeScene, camera); renderer.readRenderTargetPixels(target, 0, 0, 256, radii.length, bytes);
      renderer.render(probeScene, camera); renderer.readRenderTargetPixels(target, 0, 0, 256, radii.length, repeat); renderer.setRenderTarget(null);
      const ramp = radii.map((radius, y) => {
        let boosted = 0; for (let x = 0; x < 256; x++) boosted += +(bytes[(y * 256 + x) * 4 + 1] > 127);
        return { radius, chance: bytes[y * 256 * 4] / 255, boosted, samples: 256 };
      });
      return { revision, profile, viewport: { width, height }, touch: navigator.maxTouchPoints, tier: TIER, gpu: GPU_NAME, webgl2: gl instanceof WebGL2RenderingContext, runs, ramp, rampStable: bytes.every((v, i) => v === repeat[i]) };
    }, { width, height, revision, profile });
    const raw = { ...result, errors };
    for (const run of result.runs) {
      fs.writeFileSync(path.join(out, `${revision}-${profile}-${run.effect}.png`), Buffer.from(run.shot, 'base64'));
      delete run.shot;
    }
    fs.writeFileSync(path.join(out, `${revision}-${profile}-raw.json.gz`), gzipSync(JSON.stringify(raw)));
    const stats = values => { const s = [...values].sort((a, b) => a - b); return { mean: values.reduce((a, b) => a + b, 0) / values.length, p95: s[Math.ceil(.95 * s.length) - 1], max: s.at(-1) }; };
    summary.runs.push({ ...result, runs: result.runs.map(run => ({ effect: run.effect, frames: run.fixed.length, rafFrames: run.raf.length,
      rafGapMs: stats(run.raf.map(r => r.gapMs)), warmupRafMs: run.warmupRafMs, probeWorkMs: stats(run.raf.map(r => r.workMs)),
      fixedScreenDeltaPx: stats(run.fixed.map(r => r.screenDeltaPx)), fixedChangedPixels: stats(run.fixed.map(r => r.pixels.changed)),
      replaySha256: createHash('sha256').update(JSON.stringify(run.fixed)).digest('hex'),
    })), errors });
    save(); await context.close();
    console.log(JSON.stringify({ revision, profile, phase: 'done', errors }));
  }
  summary.pass = summary.runs.every(r => {
    const expected = r.revision === 'base' ? [1, 1, 1, 1, 1, 1, 0] : [1, 1, .84375, .5, .15625, 0, 0];
    const rampPass = r.ramp.every((row, i) => Math.abs(row.chance - expected[i]) <= 1 / 255 &&
      (expected[i] === 1 ? row.boosted === 256 : expected[i] === 0 ? row.boosted === 0 : row.boosted > 0 && row.boosted < 256) &&
      (!i || row.boosted <= r.ramp[i - 1].boosted));
    return rampPass && r.rampStable && !r.errors.page.length && !r.errors.console.length && !r.errors.http.length &&
      r.runs.find(e => e.effect === 'flag').fixedChangedPixels.max === 0;
  });
  if (base) summary.replayParity = summary.runs.filter(r => r.revision === 'final').every(r => {
    const before = summary.runs.find(b => b.revision === 'base' && b.profile === r.profile);
    return r.runs.every(run => before.runs.find(b => b.effect === run.effect).replaySha256 === run.replaySha256);
  });
  if (!summary.pass || summary.replayParity === false) process.exitCode = 1;
} catch (e) { summary.error = String(e.stack || e); process.exitCode = 1; }
finally { save(); await browser?.close(); await new Promise(resolve => server.close(resolve)); }

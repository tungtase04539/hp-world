// BEAUTY2: adapted from BEAUTY1's local packaged capture queue. Run through gpulock.
// Queue numbered JSON files containing {steps:[{evaluate}, {camera,hour,file},
// {key}, {click}, {wait}, {stop:true}]}; receipts retain the exact camera and GPU.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';
import {installCast, CAST} from './cast.mjs';

const arg = (key, fallback) => {
  const i = process.argv.indexOf('--' + key);
  return i < 0 ? fallback : process.argv[i + 1];
};
const build = path.resolve(arg('build', 'E/dist'));
const out = path.resolve(arg('out', 'E/beauty2-candidates'));
const queue = path.resolve(arg('queue', 'E/beauty2-queue'));
for (const dir of [out, queue]) fs.mkdirSync(dir, {recursive: true});
const version = JSON.parse(fs.readFileSync(path.join(build, 'version.json')));
assert.equal(version.sha, arg('sha', 'e849a3a4ed684bb41fc392241e58077d89226055'));
const report = {version, viewport: [1920, 1080], quality: 90, server: 'off', cast: CAST, shots: [], commands: [], pageErrors: []};
const save = () => fs.writeFileSync(path.join(out, 'capture.json'), JSON.stringify(report, null, 2) + '\n');
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg'};
const server = http.createServer((req, res) => {
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html';
    const file = path.resolve(build, name);
    assert.ok(file.startsWith(build + path.sep) && fs.statSync(file).isFile());
    res.writeHead(200, {'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store'});
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end('missing'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let game, stopped = false;
const deadline = Date.now() + Number(arg('minutes', '75')) * 60000;
const frames = pg => pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
try {
  game = await openGame({port: server.address().port, quality: 'full', viewport: {width: 1920, height: 1080},
    deviceScaleFactor: 1, blockServiceWorkers: true, seed: 2011, chromeArgs: ['--use-angle=metal'],
    extra: '&server=off&assetsrc=pages&qaTier=3&nq2011=1&nq2011sync=0&nq2011date=2026-11-20T16:30&nq2011ceremony=flowers&time=16.5&timefreeze=1&weather=clear',
    initialStorage: {
      'hp3d.nq.role.v1': JSON.stringify({role: 'student', name: 'Minh An', khoa: '2026\u20132029', at: Date.now()}),
      'hp3d.nq.uniform.v1': JSON.stringify({on: true, look: 'hs'}),
      'hp3d.nq.flowers.v1': JSON.stringify({v: 1, claimDay: '2026-11-20', held: 1, given: {}})
    },
    beforeNavigate: async pg => {
      pg.on('pageerror', e => report.pageErrors.push(e.message));
      await pg.route('**/*', route => {
        const u = new URL(route.request().url());
        return u.hostname === '127.0.0.1' || ['data:', 'blob:'].includes(u.protocol) ? route.continue() : route.abort();
      });
    }});
  assert.ok(game.hpReadyMs, 'packaged city boots');
  assert.equal(game.tier, 3);
  assert.match(game.gpu, /Apple|Metal/i);
  assert.doesNotMatch(game.gpu, /SwiftShader|software|llvmpipe/i);
  Object.assign(report, {gpu: game.gpu, tier: game.tier, bootMs: game.hpReadyMs});
  const pg = game.pg;
  pg.setDefaultTimeout(60000);
  await pg.evaluate(async () => {
    await __hp.nq.ready;
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    document.getElementById('rotateDismiss')?.click();
    __hp.teleport(-240, 283, 0, .3, 8);
    await __hp.player.ready;
    __hp.setPR(1);
    __hp.renderer.domElement.dataset.beauty = '';
  });
  await pg.addStyleTag({content: 'body > :not(canvas[data-beauty]):not(style):not(script){display:none!important}body *{visibility:hidden!important}canvas[data-beauty]{visibility:visible!important}'});
  await pg.waitForTimeout(6000);
  await pg.evaluate(installCast, CAST);
  console.log('BEAUTY_READY', game.gpu); save();
  const done = new Set();
  while (!stopped && Date.now() < deadline) {
    const files = fs.readdirSync(queue).filter(f => /^\d+.*\.json$/.test(f) && !done.has(f)).sort();
    if (!files.length) { await pg.waitForTimeout(500); continue; }
    for (const name of files) {
      done.add(name);
      const receipt = {name, results: []}; report.commands.push(receipt);
      try {
        const command = JSON.parse(fs.readFileSync(path.join(queue, name)));
        for (const step of command.steps) {
          if (step.viewport) {
            assert.ok([[1920,1080],[1080,1350]].some(([w,h]) => step.viewport.width === w && step.viewport.height === h));
            await pg.setViewportSize(step.viewport);
            await pg.waitForTimeout(300);
          }
          if (step.evaluate) receipt.results.push(await pg.evaluate(step.evaluate));
          if (step.key) await pg.keyboard.press(step.key);
          if (step.click) await pg.locator(step.click).click({force: true});
          if (step.hour !== undefined) { await pg.evaluate(h => __hp.setTime(h / 24), step.hour); await pg.waitForTimeout(1300); }
          if (step.camera) await pg.evaluate(c => {
            const hp = __hp, cam = hp.camera;
            cam.position.set(...c.eye); cam.up.set(0, 1, 0); cam.fov = c.fov ?? 45;
            cam.lookAt(...c.target); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); hp._aerialCam = cam;
          }, step.camera);
          if (step.wait) await pg.waitForTimeout(Math.min(step.wait, 30000));
          if (step.file) {
            assert.match(step.file, /^[a-zA-Z0-9_-]+\.jpg$/);
            await frames(pg);
            const meta = await pg.evaluate(() => ({eye: __hp.camera.position.toArray(), quaternion: __hp.camera.quaternion.toArray(),
              fov: __hp.camera.fov, hour: __hp.dayNight.t * 24, crowd: __hp.nq.state().crowd,
              player: __hp.pState.pos.toArray(), playerRig: __hp.player.n1Status(),
              avatars: window.__beauty.receipt(), remote: window.__beauty.remote.stats()}));
            assert.deepEqual(report.pageErrors, [], 'no page errors before saving a shot');
            assert.equal(meta.remote.errors ?? 0, 0, 'remote renderer errors');
            assert.ok(meta.avatars.length >= 2, 'foreground cast exists');
            for (const actor of meta.avatars) {
              assert.ok(actor.n1 && actor.status?.loaded && !actor.status.loading && !actor.status.compatibility && !actor.status.fallback, 'real player model: ' + actor.netId);
              assert.equal(actor.status.lod, 'full', 'full LOD: ' + actor.netId);
              if (actor.look !== 'none') assert.ok(actor.school.dressed, 'school outfit: ' + actor.netId);
            }
            await pg.screenshot({path: path.join(out, step.file), type: 'jpeg', quality: 90});
            const bytes = fs.statSync(path.join(out, step.file)).size;
            assert.ok(bytes <= 3000000, 'JPG <= 3 MB');
            report.shots.push({file: step.file, viewport: pg.viewportSize(), camera: step.camera, ...meta, bytes});
            console.log('BEAUTY_SHOT', step.file, bytes);
          }
          if (step.stop) stopped = true;
        }
        receipt.ok = true;
      } catch (e) { receipt.ok = false; receipt.error = e.stack; console.error('BEAUTY_COMMAND', name, e.message); }
      fs.writeFileSync(path.join(out, 'result-' + name), JSON.stringify(receipt, null, 2) + '\n'); save();
    }
  }
} catch (e) { report.fatal = e.stack; process.exitCode = 1; }
finally {
  await game?.close();
  report.errors = game?.errors ?? [];
  report.httpErrors = game?.failedResponses ?? [];
  const closed = new Promise(resolve => server.close(resolve)); server.closeAllConnections(); await closed;
  save();
  if (report.pageErrors.length || report.errors.length || report.httpErrors.length) process.exitCode = 1;
}
console.log('BEAUTY_CLOSED', JSON.stringify({shots: report.shots.length, errors: report.errors, fatal: report.fatal}));

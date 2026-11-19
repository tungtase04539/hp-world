// FLOWERGAME: real gift button, packaged game, frame strips under gpulock.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';

const arg = (key, fallback) => {const i = process.argv.indexOf('--' + key); return i < 0 ? fallback : process.argv[i + 1];};
const out = path.resolve(arg('out', '/Users/macstudio/hp-world-work/jobs-out/FLOWER_SHARED'));
const builds = arg('builds', 'before,after').split(','), cases = arg('cases', '3_male_school,3_female_school,3_male_casual,3_female_casual,1_male_school,1_female_school').split(',');
const sites = arg('sites', 'stall,indoor').split(',');
const cancelAt = Number(arg('cancel-at', '0'));
const resume = process.argv.includes('--resume');
const roots = {before: path.resolve('E/dist-base'), after: path.resolve('E/dist')};
fs.mkdirSync(out, {recursive: true});
let build = builds[0];
const reportFile = path.join(out, arg('report', 'flowergame-capture.json'));
const report = fs.existsSync(reportFile) ? JSON.parse(fs.readFileSync(reportFile, 'utf8')) : {runs: []};
const save = () => fs.writeFileSync(reportFile, JSON.stringify(report, null, 2) + '\n');
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};
const server = http.createServer((req, res) => {
  try {
    const file = path.resolve(roots[build], decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html');
    if (!file.startsWith(roots[build] + path.sep) || !fs.statSync(file).isFile()) throw Error('missing');
    res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store'); fs.createReadStream(file).pipe(res);
  } catch {res.writeHead(404); res.end('missing');}
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const frames = pg => pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
async function strip(pg, files, file) {
  const images = files.map(f => 'data:image/png;base64,' + fs.readFileSync(path.join(out, f)).toString('base64'));
  const data = await pg.evaluate(async images => {
    const decoded = await Promise.all(images.map(src => new Promise(resolve => {const image = new Image(); image.onload = () => resolve(image); image.src = src;})));
    const c = document.createElement('canvas'), w = 300, h = Math.round(w * decoded[0].height / decoded[0].width);
    c.width = w * 5; c.height = h * Math.ceil(decoded.length / 5);
    const ctx = c.getContext('2d'); decoded.forEach((im, i) => ctx.drawImage(im, i % 5 * w, Math.floor(i / 5) * h, w, h));
    return c.toDataURL('image/png').split(',')[1];
  }, images);
  fs.writeFileSync(path.join(out, file), Buffer.from(data, 'base64'));
}
let game;
try {
  for (build of builds) for (const id of cases) for (const site of sites) {
    const [tierText, gender, outfit] = id.split('_'), tier = Number(tierText), school = outfit === 'school';
    const prefix = `${build}_${id}_${site}${cancelAt ? '_cancel' + Math.round(cancelAt * 1000) : ''}`;
    if (resume && report.runs.some(r => r.prefix === prefix && r.ok && r.frameClock === 'Date/performance/rAF: 60 Hz')) continue;
    report.runs = report.runs.filter(r => r.prefix !== prefix);
    const run = {prefix, build, tier, gender, outfit, site, pageErrors: [], frames: []}; report.runs.push(run); save();
    try {
      game = await openGame({port: server.address().port, quality: tier === 3 ? 'full' : 'lite', mobile: tier === 1,
        viewport: tier === 3 ? {width: 1000, height: 800} : {width: 430, height: 860}, deviceScaleFactor: 1, blockServiceWorkers: true,
        chromeArgs: ['--use-angle=metal'], extra: '&server=off&assetsrc=pages&nq2011sync=0&nq2011=1&time=10.5&timefreeze=1&qaTier=' + tier,
        initialStorage: {'hp3d.nq.flowers.v1': JSON.stringify({v: 1, claimDay: '2026-11-19', held: 1, given: {}}),
          'hp3d.nq.role.v1': JSON.stringify({role: 'student', name: 'Minh An', khoa: '2026\u20132029', at: Date.now()}), 'hp3d.nq.uniform.v1': JSON.stringify({on: school, look: 'hs'})},
        beforeNavigate: async pg => {
          pg.on('pageerror', e => run.pageErrors.push(e.stack ?? e.message));
          await pg.addInitScript(() => {
            const real = Date.now.bind(Date), perf = performance.now.bind(performance), raf = requestAnimationFrame.bind(window);
            window.__flowerClock = {real, perf, value: null, frame: null}; Date.now = () => __flowerClock.value ?? real();
            performance.now = () => __flowerClock.frame ?? perf();
            window.requestAnimationFrame = callback => raf(time => callback(__flowerClock.frame ?? time));
          });
          await pg.route('**/*', route => {const u = new URL(route.request().url()); return u.hostname === '127.0.0.1' || ['data:', 'blob:'].includes(u.protocol) ? route.continue() : route.abort();});
        }});
      const pg = game.pg;
      assert.ok(game.hpReadyMs); assert.equal(game.tier, tier); assert.match(game.gpu, /Apple|Metal/i); assert.doesNotMatch(game.gpu, /SwiftShader|llvmpipe|software/i);
      await pg.waitForFunction(() => window.__hp?.nq?.qa, null, {timeout: 120000}); await pg.evaluate(() => __hp.nq.ready);
      await pg.evaluate(async ({gender, school}) => {
        for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('rotateDismiss')?.click();
        for (const id of ['titleScreen', 'demoToolbar']) document.getElementById(id)?.style.setProperty('display', 'none');
        __hp.player.setGender(gender); await __hp.player.ready;
        const {SITE} = await import('/js/nq/site.js'), {yardLayout} = await import('/js/nq/yard/decor.js');
        const s = yardLayout(SITE).stalls[0], yaw = s.yaw * Math.PI / 180;
        __hp.teleport(s.x + Math.sin(yaw) * 3.05, s.z + Math.cos(yaw) * 3.05, yaw + Math.PI, .3, 3);
        const {outfitControl} = await import('/js/nq/role/outfit.js'); const u = outfitControl(); u.setPreference(school); if (school) u.setLook('hs');
        await __hp.player.ready;
      }, {gender, school});
      await pg.waitForTimeout(2500);
      if (site === 'stall') {
        await pg.waitForFunction(() => __hp.scene.getObjectByName('nq_teacher_aodai:nq_t03'), null, {timeout: 60000});
        await pg.keyboard.press('e');
      } else {
        await pg.evaluate(() => __hp.nq.qa.enter('nq_truyen_thong'));
        await pg.waitForTimeout(2500);
        run.indoorActions = await pg.evaluate(() => __hp.nq.state().actions);
        const teacher = run.indoorActions.find(a => a.act === 'teacher' || /teacher/.test(a.id));
        assert.ok(teacher, 'indoor teacher interaction');
        await pg.evaluate(async teacher => {await __hp.nq.qa.walkTo(teacher.id); __hp.nq.qa.act(teacher.id);}, teacher);
      }
      const teacherId = site === 'stall' ? 'nq_t03' : 'nq_t02';
      await pg.waitForSelector(`[data-nq-teacher-id="${teacherId}"]`, {timeout: 10000});
      run.info = await pg.evaluate(() => ({tier: __hp.tier, gpu: __hp.gpu, n1: __hp.player.n1Status(), uniform: __hp.nq.state().uniform}));
      run.version = await pg.evaluate(async () => (await fetch('/version.json')).json());
      assert.equal(run.info.n1.gender, gender); assert.equal(run.info.uniform, school);
      await pg.evaluate(() => {
        __flowerClock.value = __flowerClock.real(); window.__flowerOrigin = __flowerClock.value;
        __flowerClock.frame = __flowerClock.perf(); window.__flowerFrameOrigin = __flowerClock.frame;
        window.__flowerEvents = []; addEventListener('hp3d:nq', e => {if (e.detail?.type === 'flower_given') __flowerEvents.push({time: (Date.now() - __flowerOrigin) / 1000, teacherId: e.detail.teacherId});});
        const render = __hp.renderer.render;
        __hp.renderer.render = function(scene, camera) {
          const giver = scene === __hp.scene ? __hp.player.group : scene.getObjectByName('nq-player');
          const receiver = scene.getObjectByName('nq_teacher:' + (scene === __hp.scene ? 'nq_t03' : 'nq_t02'));
          if (giver && receiver) {
            const T = __hp.THREE, p = giver.getWorldPosition(new T.Vector3()), q = giver.getWorldQuaternion(new T.Quaternion());
            const f = new T.Vector3(0, 0, 1).applyQuaternion(q), r = new T.Vector3(1, 0, 0).applyQuaternion(q);
            camera.position.copy(p).addScaledVector(f, 1.5).addScaledVector(r, 2.15); camera.position.y += 1.5;
            camera.fov = 40; camera.lookAt(p.x + f.x * .35, p.y + 1.1, p.z + f.z * .35); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
            window.__flowerActors = {giver, receiver};
            for (const child of giver.children) if (child.isSprite) child.visible = false;
          }
          return render.call(this, scene, camera);
        };
      });
      const button = pg.locator(`[data-nq-teacher-id="${teacherId}"] button[data-highlight-gift]`);
      const gift = await button.count() ? button.first() : pg.locator(`[data-nq-teacher-id="${teacherId}"] button`).filter({hasText: 'Tặng hoa'}).first();
      await gift.click(); await frames(pg);
      assert.ok(await pg.evaluate(() => __hp.nq.qa.gestures().flowers), 'real button starts exchange');
      await pg.addStyleTag({content: 'body *{visibility:hidden!important}canvas{visibility:visible!important}'});
      const times = cancelAt ? [...Array.from({length: 15}, (_, i) => cancelAt - .1 + i / 20), 1.05, 1.15, 1.2, 1.4, 1.6, 1.8, 2, 2.3, 2.7] :
        [...Array.from({length: 15}, (_, i) => .7 + i / 20), 1.5, 1.6, 1.9, 2.2, 2.3, 2.4, 2.5, 2.59, 2.7];
      let lastTime = 0;
      for (const time of times) {
        // Step the production animation, physics and gesture clocks together. Screenshot
        // wall time must not run Idle underneath a frozen release pose.
        while (lastTime < time - 1e-6) {
          lastTime = Math.min(time, lastTime + 1 / 60);
          await pg.evaluate(time => {__flowerClock.value = __flowerOrigin + time * 1000; __flowerClock.frame = __flowerFrameOrigin + time * 1000;}, lastTime);
          await frames(pg);
        }
        if (cancelAt && Math.abs(time - cancelAt) < .001) {
          await pg.keyboard.press('Escape'); await frames(pg);
          assert.equal(await pg.evaluate(() => __hp.nq.qa.gestures().flowers), null, 'real Escape cancels the exchange');
        }
        const state = await pg.evaluate(() => {
          const T = __hp.THREE, g = __flowerActors.giver;
          const bones = ['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'Spine01', 'Head'].map(name => {
            const bone = g.getObjectByName(name); return bone ? {name, q: bone.quaternion.toArray(), p: g.worldToLocal(bone.getWorldPosition(new T.Vector3())).toArray()} : null;
          });
          return {gesture: __hp.nq.qa.gestures().flowers, bones, flowerState: JSON.parse(localStorage.getItem('hp3d.nq.flowers.v1')), events: __flowerEvents};
        });
        const name = `${prefix}_${Math.round(time * 1000)}.png`; await pg.screenshot({path: path.join(out, name)}); run.frames.push({time, name, ...state});
        if (run.frames.length === 15) {
          run.strip = prefix + '_strip.png'; await strip(pg, run.frames.map(f => f.name), run.strip); save();
          fs.appendFileSync('/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/FLOWERGAME_NOTE.txt', `${new Date().toISOString()} ${run.strip}: packaged ${run.version.sha}; ${game.gpu}; pageErrors=${run.pageErrors.length}. Frames ${times[0].toFixed(2)}..${times[14].toFixed(2)} s, step 3/60 s; rest/bow follow-up in capture JSON.\n`);
        }
      }
      run.restStrip = prefix + '_rest.png'; await strip(pg, run.frames.slice(15).map(f => f.name), run.restStrip);
      if (cancelAt) {assert.equal(run.frames.at(-1).flowerState.held, 1); assert.deepEqual(run.frames.at(-1).events, []);}
      assert.deepEqual(run.pageErrors, []); run.frameClock = 'Date/performance/rAF: 60 Hz'; run.ok = true;
    } catch (e) {run.ok = false; run.failure = e.stack; process.exitCode = 1;}
    finally {run.consoleErrors = game?.errors; await game?.close(); game = null; if (run.pageErrors.length) run.ok = false; save();}
    console.log('FLOWERGAME_GPU', JSON.stringify({prefix, ok: run.ok, failure: run.failure, pageErrors: run.pageErrors}));
  }
} finally {await game?.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); save();}

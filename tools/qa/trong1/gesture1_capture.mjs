// GESTURE1: packaged city + deterministic close views, under the host's real-GPU lease.
// node tools/qa/gpulock.mjs run -- node tools/qa/trong1/gesture1_capture.mjs E/gesture1
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';

const OUT = path.resolve(process.argv[2] ?? 'E/gesture1'); fs.mkdirSync(OUT, {recursive: true});
const flagReview = process.env.GESTURE1_MODE === 'flag';
const ROOT = process.cwd(), report = {runs: []}; let served = path.join(ROOT, 'E/dist');
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2'};
const server = http.createServer((req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const root = pathname.startsWith('/evidence/') ? OUT : served;
    const relative = pathname.startsWith('/evidence/') ? pathname.slice(10) : pathname.slice(1) || 'index.html';
    let file = path.resolve(root, relative);
    if (process.env.GESTURE1_SOURCE === '1' && served.endsWith('/dist') && pathname.startsWith('/js/')) file = path.resolve(ROOT, relative);
    if ((!file.startsWith(root + path.sep) && !file.startsWith(ROOT + '/js/')) || !fs.statSync(file).isFile()) throw Error('missing');
    res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store'); fs.createReadStream(file).pipe(res);
  } catch {res.writeHead(404); res.end('missing');}
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
async function frames(pg) {await pg.evaluate(() => new Promise(resolve => {let n = 4; function step() {if (--n) requestAnimationFrame(step); else resolve();} requestAnimationFrame(step);}));}
try {
  for (const build of (process.env.GESTURE1_BUILDS ?? 'before,after').split(',')) for (const tier of (process.env.GESTURE1_TIERS ?? '3,1').split(',')) {
    served = path.join(ROOT, build === 'before' ? 'E/dist-base' : 'E/dist');
    let g; const run = {build, tier: Number(tier), shots: [], measures: [], errors: []}; report.runs.push(run);
    try {
      g = await openGame({port, quality: tier === '3' ? 'full' : 'lite', mobile: tier === '1', deviceScaleFactor: 1,
        viewport: tier === '3' ? {width: 1100, height: 800} : {width: 430, height: 900}, blockServiceWorkers: true,
        extra: '&server=off&assetsrc=pages&nq2011sync=0&nq2011=1&nq2011date=2026-11-20T07:46&nq2011ceremony=' + (flagReview ? 'flag' : 'flowers') + '&time=10.5&timefreeze=1&qaTier=' + tier,
        beforeNavigate: async pg => {
          pg.on('pageerror', e => run.errors.push(e.message));
          // Install before campus setup captures Date.now for its animation clock.
          await pg.addInitScript(() => {
            const real = Date.now.bind(Date); window.__gestureRealNow = real;
            Date.now = () => window.__gestureClock?.time ?? real();
          });
          await pg.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
        }});
      assert.ok(g.hpReadyMs, 'packaged city boot');
      run.info = await g.pg.evaluate(() => ({tier: __hp.tier, gpu: __hp.gpu, n1: __hp.player.n1Status(), city: !!__hp.world}));
      assert.ok(!/swiftshader|llvmpipe|software/i.test(run.info.gpu)); assert.equal(run.info.tier, Number(tier));
      const pg = g.pg;
      run.package = await pg.evaluate(async () => (await fetch('/version.json')).json());
      await pg.waitForFunction(() => window.__hp?.nq?.qa, null, {timeout: 120000}); await pg.evaluate(() => __hp.nq.ready);
      await pg.evaluate(async () => {
        await __hp.player.ready;
        for (const d of document.querySelectorAll('dialog[open]')) d.close();
        document.getElementById('rotateDismiss')?.click();
        for (const id of ['titleScreen', 'demoToolbar']) document.getElementById(id)?.style.setProperty('display', 'none');
        const {SITE} = await import('/js/nq/site.js'); window.__gestureSite = SITE;
        window.__gestureClock = {time: __gestureRealNow()};
        const hp = __hp; window.__gestureRender = hp.renderer.render;
        hp.renderer.render = function(scene, camera) {if (scene === hp.scene) window.__gestureBeforeDraw?.(); return __gestureRender.call(this, scene, camera);};
      });
      await pg.waitForTimeout(300);
      const shot = async (item, phase) => {
        await frames(pg); const name = `${build}_t${tier}_${item}_${phase}.png`;
        await pg.screenshot({path: path.join(OUT, name)}); run.shots.push({item, phase, name});
      };
      const advance = async ms => {await pg.evaluate(ms => {__gestureClock.time += ms;}, ms); await frames(pg);};
      const camera = async (target, distance = 2.7, side = .8) => pg.evaluate(({target, distance, side}) => {
        const hp = __hp, p = target ?? hp.pState.pos, yaw = hp.pState.yaw, f = [Math.sin(yaw), Math.cos(yaw)], r = [f[1], -f[0]];
        hp._aerialCam = hp.camera; hp.camera.position.set(p.x + f[0] * distance + r[0] * side, p.y + 1.8, p.z + f[1] * distance + r[1] * side);
        hp.camera.fov = 48; hp.camera.lookAt(p.x, p.y + 1.2, p.z); hp.camera.updateProjectionMatrix(); hp.camera.updateMatrixWorld();
      }, {target, distance, side});
      await shot('city', 'boot');
      if (flagReview) {
        await pg.evaluate(() => {const p = __gestureSite.yard.centre; __hp.teleport(p.x, p.z, 0);});
        await pg.waitForTimeout(1500); await pg.evaluate(() => __hp.nq.qa.yardAct()); await advance(300);
        await camera(null, 7, 4);
        const pose = () => pg.evaluate(() => {
          const T = __hp.THREE, crowd = __hp.scene.getObjectByName('nq_crowd'), flag = __gestureSite.flagpole;
          return (crowd?.children ?? []).map(group => {
            const p = group.getWorldPosition(new T.Vector3()), yaw = Math.atan2(flag.x - p.x, flag.z - p.z);
            return {yawError: Math.atan2(Math.sin(group.rotation.y - yaw), Math.cos(group.rotation.y - yaw)), arms: ['armL', 'armR', 'foreL', 'foreR'].flatMap(n => group.getObjectByName(n).quaternion.toArray())};
          });
        });
        await pg.waitForTimeout(350); const first = await pose(); await advance(500); await pg.waitForTimeout(350); const second = await pose();
        run.flag = {count: second.length, yawError: Math.max(...second.map(r => Math.abs(r.yawError))), armDrift: Math.max(...second.flatMap((r, i) => r.arms.map((v, j) => Math.abs(v - first[i].arms[j]))))};
        assert.ok(run.flag.count > 0); assert.ok(run.flag.yawError < .001); assert.ok(run.flag.armDrift < .001);
        await shot('flag', 'crowd'); assert.equal(run.errors.length, 0);
        fs.writeFileSync(path.join(OUT, `${build}_t${tier}.json`), JSON.stringify(run, null, 2));
        console.log('GESTURE1_FLAG', build, tier, JSON.stringify(run.flag), 'pageErrors=0'); continue;
      }
      await pg.evaluate(() => {const p = __gestureSite.yard.centre; __hp.teleport(p.x, p.z, 0);});
      await pg.waitForTimeout(8000); await camera(null);
      await pg.evaluate(async () => {const {emit} = await import('/js/gamehooks.js'); emit('emote', 3);});
      if (build === 'after') {
        await advance(220);
        assert.ok(await pg.evaluate(() => __hp.nq.qa.gestures().claps > 0), 'live campus clap layer');
        await pg.evaluate(async () => {
          const {createClapGesture, clapTiming} = await import('/js/nq/shared/gesture_clap.js');
          const rig = __hp.player, id = 'film-gesture1', timing = clapTiming(id);
          const c = createClapGesture({THREE: __hp.THREE, rig, id}); c.update(0); c.update(.2);
          window.__clapReplay = {c, timing, time: (3.5 - timing.phase) / timing.rate};
          window.__gestureBeforeDraw = () => c.update(__clapReplay.time);
        });
      } else await pg.evaluate(() => {
        window.__clapReplay = {time: .25};
        window.__gestureBeforeDraw = () => {const p = __hp.player; p.playEmote(3); let left = __clapReplay.time; while (left > 0) {const dt = Math.min(.1, left); p.animate(dt, 0, 0, 0); p.tickN1(dt); left -= dt;}};
      });
      for (const phase of ['open1', 'contact', 'open2']) {
        if (phase !== 'open1') await pg.evaluate(build => {__clapReplay.time += build === 'after' ? .5 / __clapReplay.timing.rate : .25;}, build);
        await shot('clap', phase);
        const measure = await pg.evaluate(phase => {const p = __hp.player, T = __hp.THREE, a = p.palmWorld('L', new T.Vector3()), b = p.palmWorld('R', new T.Vector3()); return {item: 'clap', phase, palmDistance: a.distanceTo(b), state: window.__clapReplay.c?.state()};}, phase);
        run.measures.push(measure);
        if (build === 'after') assert.ok(phase === 'contact' ? measure.palmDistance <= .015 : measure.palmDistance >= .08 && measure.palmDistance <= .12, 'actual rendered palm distance');
      }
      await pg.evaluate(() => {window.__gestureBeforeDraw = null; __clapReplay.c?.dispose(); __hp.player.stopEmote();});
      // Use the actual existing stall and teacher buttons, with a controlled wall clock.
      await pg.evaluate(async () => {
        const {yardLayout} = await import('/js/nq/yard/decor.js'), hooks = await import('/js/gamehooks.js');
        const stall = yardLayout(__gestureSite).stalls[0]; __hp.teleport(stall.x, stall.z, 0);
        hooks.interactions(__hp.pState.pos, __hp).find(a => a.kind === 'nq:stall').run();
        const spot = __hp.nq.state().yardActs.spot; __hp.teleport(spot.x + Math.sin(spot.yaw) * .9, spot.z + Math.cos(spot.yaw) * .9, spot.yaw + Math.PI);
      });
      await frames(pg);
      await pg.evaluate(async () => {
        const hooks = await import('/js/gamehooks.js'); hooks.interactions(__hp.pState.pos, __hp).find(a => a.kind === 'nq:yard-teacher').run();
        const table = await (await fetch('/content/nq/teachers.json')).json();
        [...document.querySelectorAll('[data-nq-teacher-id] button')].find(b => b.textContent === table.ui.give.vi).click();
      });
      await pg.addStyleTag({content: '[data-nq-teacher-id],.nqBoardOverlay{opacity:0!important;pointer-events:none!important}'});
      await camera(null, 2.8, 1.4);
      let previous = 0;
      for (const at of [200, 500, 800, 1500, 2300]) {
        await advance(at - previous); previous = at; await shot('flowers', String(at));
        const measure = await pg.evaluate(at => ({item: 'flowers', at, state: __hp.nq.qa.gestures?.().flowers ?? null}), at);
        run.measures.push(measure);
        if (build === 'after') {assert.ok(measure.state, 'flower exchange active'); assert.equal(measure.state.owner, at < 800 ? 'giver' : 'receiver');}
      }
      await advance(400);
      if (build === 'after') assert.equal(await pg.evaluate(() => __hp.nq.qa.gestures().flowers), null, 'exchange finishes at 2.6 seconds');
      await pg.evaluate(() => document.querySelector('[data-nq-teacher-id] button:last-child')?.click());
      run.boardStart = await pg.evaluate(async () => {
        const {yardLayout} = await import('/js/nq/yard/decor.js'), b = yardLayout(__gestureSite).display, yaw = b.yaw * Math.PI / 180;
        __hp.teleport(b.x + .6 * Math.sin(yaw), b.z + .6 * Math.cos(yaw), yaw + Math.PI);
        const hooks = await import('/js/gamehooks.js'), action = hooks.interactions(__hp.pState.pos, __hp).find(a => a.kind === 'nq:board'); action?.run();
        const hp = __hp; hp._aerialCam = hp.camera;
        hp.camera.position.set(b.x + Math.sin(yaw) * 2.5 + Math.cos(yaw) * 1.2, (hp.pState.pos.y ?? 2) + 1.9, b.z + Math.cos(yaw) * 2.5 - Math.sin(yaw) * 1.2);
        hp.camera.lookAt(b.x, (hp.pState.pos.y ?? 2) + 1.4, b.z); hp.camera.updateMatrixWorld();
        return {offered: !!action, form: !!document.querySelector('.nqBoardOverlay'), pos: {...hp.pState.pos}, gesture: hp.nq.qa.gestures?.()};
      });
      console.log('GESTURE1_BOARD_START', build, tier, JSON.stringify(run.boardStart)); previous = 0;
      if (build === 'after') assert.ok(run.boardStart.offered && run.boardStart.form, 'yard board form opens');
      for (const at of [700, 2300, 4100]) {
        await advance(at - previous); previous = at; await shot('board', String(at));
        const measure = await pg.evaluate(at => ({item: 'board', at, state: __hp.nq.qa.gestures?.().writing ?? null}), at); run.measures.push(measure);
        if (build === 'after') {
          assert.equal(measure.state?.weight, 1, 'yard writing active');
          assert.ok(Math.hypot(...measure.state.tip.map((v, i) => v - measure.state.target[i])) <= .015, 'chalk on board');
        }
      }
      await pg.evaluate(() => document.querySelector('.nqBoardClose')?.click()); await frames(pg); await advance(300);
      if (build === 'after') assert.equal(await pg.evaluate(() => __hp.nq.qa.gestures().writing), null, 'writing releases after close');
      // Review the shipped attention/wave and reproduce the full-LOD grip defect on actual skinned geometry.
      await pg.evaluate(() => {const p = __gestureSite.yard.centre; __hp.teleport(p.x, p.z, 0);}); await camera(null, 3.1, 1);
      for (const item of ['attention', 'wave', 'fishing', 'kite']) {
        await pg.evaluate(async item => {
          const hp = __hp, T = hp.THREE, rig = hp.player; rig.stopEmote(); rig.setHold(null);
          window.__gestureCleanup?.(); window.__gestureCleanup = null;
          if (item === 'attention') {const {NQ_ATTENTION} = await import('/js/shared/nq_attention.js'); rig.playClip(NQ_ATTENTION); for (let i = 0; i < 10; i++) rig.tickN1(.05); window.__gestureBeforeDraw = null;}
          if (item === 'wave') {rig.playEmote(1); for (let i = 0; i < 12; i++) rig.tickN1(.05); window.__gestureBeforeDraw = null;}
          if (item === 'fishing') {
            const {createFishMeshes} = await import('/js/hobby/fish_mesh.js'), {FISHING_SPOTS} = await import('/js/shared/fish_spots.js');
            const m = createFishMeshes({...hp, cam: {reduceMotion: true}}); m.start(FISHING_SPOTS[0]);
            window.__gestureBeforeDraw = () => m.update({active: true, phase: 'floating', elapsed: 1, tension: 0, progress: 0}, 0, 0, false);
            window.__gestureCleanup = () => m.destroy();
          }
          if (item === 'kite') {
            const {createKiteSession} = await import('/js/hobby/kite_session.js');
            const io = {hand: v => rig.palmWorld('L', v), handVector: new T.Vector3(), ground: () => 0, obstacle: () => -Infinity,
              show() {}, hide() {}, showHud() {}, removeHud() {}, addPose() {}, releasePose() {}, draw() {}, updateHud() {}, message() {}, adjustWind: w => {w.ms = 5;}};
            const s = createKiteSession({...hp, cam: {yaw: 0, pitch: .3, dist: 5}, input: {forward: 0, right: 0}, releaseKeys() {}, net: {online: false}, life2: {}}, io);
            s.start({id: 'qa-gesture', x: hp.pState.pos.x, z: hp.pState.pos.z, r: 30, kind: 'park'}, 'life2_kite_phuong');
            window.__gestureBeforeDraw = () => s.update(0, 0); window.__gestureCleanup = () => s.destroy();
          }
        }, item);
        if (item === 'wave') {await frames(pg); await advance(250);}
        await shot(item, 'review');
        const measure = await pg.evaluate(item => {
          const hp = __hp, T = hp.THREE, root = hp.player.group.getObjectByName('N1_male'), box = new T.Box3();
          if (root) box.setFromObject(root, true);
          const bone = name => hp.player.group.getObjectByName(name)?.getWorldPosition(new T.Vector3());
          const shoulder = bone('RightArm'), elbow = bone('RightForeArm'), palm = hp.player.palmWorld('R', new T.Vector3());
          return {item, n1: hp.player.n1Status(), bounds: box.getSize(new T.Vector3()).toArray(),
            wave: item === 'wave' && shoulder && elbow ? {heightAboveShoulder: palm.y - shoulder.y, elbowDegrees: shoulder.clone().sub(elbow).angleTo(palm.clone().sub(elbow)) * 180 / Math.PI, layers: hp.nq.qa.gestures?.().waves, pose: hp.nq.qa.gestures?.().wavePose,
              shoulder: shoulder.toArray(), elbow: elbow.toArray(), palm: palm.toArray(), group: hp.player.group.matrixWorld.toArray()} : null};
        }, item);
        run.measures.push(measure);
        if (build === 'after' && item === 'wave') {assert.ok(measure.wave?.heightAboveShoulder >= .15); assert.ok(measure.wave.elbowDegrees < 135); assert.ok(measure.wave.layers > 0);}
      }
      await pg.evaluate(() => {window.__gestureBeforeDraw = null; window.__gestureCleanup?.(); __hp.player.setHold(null);});
      assert.equal(run.errors.length, 0, 'zero page errors');
      fs.writeFileSync(path.join(OUT, `${build}_t${tier}.json`), JSON.stringify(run, null, 2));
      console.log('GESTURE1_CAPTURE', build, tier, run.info.gpu, 'shots=' + run.shots.length, 'pageErrors=' + run.errors.length);
    } catch (error) {run.fatal = String(error.stack ?? error); console.error('GESTURE1_CAPTURE_FAILED', build, tier, run.fatal);}
    finally {await g?.close(); fs.writeFileSync(path.join(OUT, 'capture.json'), JSON.stringify(report, null, 2));}
  }
} finally {server.closeAllConnections(); await new Promise(resolve => server.close(resolve));}
if (report.runs.some(r => r.fatal || r.errors.length)) process.exitCode = 1;

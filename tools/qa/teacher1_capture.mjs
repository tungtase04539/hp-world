// TEACHER1 — ảnh cô giáo áo dài ở quầy hoa tri ân trong game thật (góc phim, toàn thân, cận mặt, tay) + chuỗi khung
// nhận hoa. MỘT Chrome mỗi lượt, chạy dưới khoá GPU:
//   node tools/qa/gpulock.mjs run -- node tools/qa/teacher1_capture.mjs <outDir> [--tiers full,t1] [--times 10.5,17.3,20.5] [--before]
// --before: chụp bản cũ (js/nq của commit gốc 0b2e05dbc qua route) để ghép ảnh trước–sau.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
const A = process.argv.slice(3), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const OUT = path.resolve(process.argv[2] ?? 'out/co_giao'); fs.mkdirSync(path.join(OUT, 'qa'), {recursive: true});
process.argv[2] = OUT; const {server} = await import('./trong1/serve.mjs'); const port = server.address().port;
const BASE = '0b2e05dbc', before = A.includes('--before');
const OLD = before ? Object.fromEntries(['js/nq/glue/install.js', 'js/nq/teachers/roster.js', 'js/nq/yard/acts.js'].map(f => ['/' + f, execFileSync('git', ['show', BASE + ':' + f], {encoding: 'utf8', maxBuffer: 1 << 24})])) : {};
const ASSETS = /ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync('js/assets.js', 'utf8'))[1];
const result = {runs: []};
try {
  for (const tier of arg('tiers', 'full').split(',')) for (const time of arg('times', '10.5').split(',')) {
    const errors = [], tag = `${before ? 'truoc' : 'sau'}_${tier}_${time.replace('.', 'h')}`; let g;
    const run = {tag, tier, time, shots: [], errors}; result.runs.push(run);
    try {
      g = await openGame({port, quality: tier === 'full' ? 'full' : 'lite', viewport: {width: 1280, height: 720}, extra: `&server=off&nq2011=1&time=${time}&timefreeze=1` + (tier === 't1' ? '&qaTier=1' : ''), blockServiceWorkers: true,
        beforeNavigate: pg => { pg.on('pageerror', e => errors.push(e.message)); return pg.route('**/*', route => {
          const u = new URL(route.request().url());
          if (u.hostname === '127.0.0.1' && /^\/assets(_lite)?\/.*\.glb$/.test(u.pathname) && !fs.existsSync(path.join(process.cwd(), u.pathname))) {
            try { return route.fulfill({status: 200, contentType: 'model/gltf-binary', body: execFileSync('git', ['show', ASSETS + ':' + u.pathname.slice(1)], {maxBuffer: 1 << 28})}); } catch { return route.fulfill({status: 404, body: ''}); }
          }
          if (OLD[u.pathname]) return route.fulfill({status: 200, contentType: 'text/javascript', body: OLD[u.pathname]});
          return route.continue(); }); }});
      const pg = g.pg;
      await pg.waitForFunction(() => window.__hp?.nq, null, {timeout: 240000}); await pg.evaluate(() => __hp.nq.ready);
      const spot = await pg.evaluate(async () => {
        for (const d of document.querySelectorAll('dialog[open]')) d.close();
        for (const id of ['titleScreen', 'demoToolbar']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
        const {SITE} = await import('/js/nq/site.js'), {yardLayout} = await import('/js/nq/yard/decor.js');
        const s = yardLayout(SITE).stalls[0], yaw = s.yaw * Math.PI / 180, x = s.x + Math.sin(yaw) * 1.65, z = s.z + Math.cos(yaw) * 1.65;
        // người chơi đứng đối diện cô giáo, cách 1,5 m, quay mặt về cô
        __hp.teleport(x + Math.sin(yaw) * 1.5 + Math.cos(yaw) * .35, z + Math.cos(yaw) * 1.5 - Math.sin(yaw) * .35, yaw + Math.PI, .3, 3);
        return {x, z, yaw, y: __hp.pState.pos.y};
      });
      await pg.waitForTimeout(1500); await pg.waitForFunction(() => !window.__hp.world?.lmProc?.pending, null, {timeout: 180000}).catch(() => {});
      await pg.evaluate(() => Promise.race([__hp.player.ready, new Promise(r => setTimeout(r, 60000))]));
      if (!before) await pg.waitForFunction(() => { let hit = false; __hp.scene.traverse(o => { if (o.name === 'nq_teacher_aodai:nq_t03') hit = true; }); return hit; }, null, {timeout: 60000}).catch(() => errors.push('MODEL_NOT_ATTACHED'));
      await pg.waitForTimeout(2500);
      run.info = await pg.evaluate(() => { const i = __hp.renderer.info; let t = null; __hp.scene.traverse(o => { if (o.name === 'nq_teacher_aodai:nq_t03') t = o; });
        return {tier: __hp.tier, gpu: __hp.gpu, calls: i.render.calls, tris: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries, model: !!t, visible: t ? t.parent.visible : null}; });
      const cam = async (name, side, dist, height, lookY, fov, lookSide = 0, lookFwd = 0) => {
        await pg.evaluate(([spot, side, dist, height, lookY, fov, lookSide, lookFwd]) => { const hp = __hp, c = hp.camera, f = [Math.sin(spot.yaw), Math.cos(spot.yaw)], l = [f[1], -f[0]]; hp._aerialCam = c;
          c.position.set(spot.x + f[0] * dist + l[0] * side, spot.y + height, spot.z + f[1] * dist + l[1] * side); c.fov = fov; c.updateProjectionMatrix();
          c.lookAt(spot.x + l[0] * lookSide + f[0] * lookFwd, spot.y + lookY, spot.z + l[1] * lookSide + f[1] * lookFwd); c.updateMatrixWorld(); }, [spot, side, dist, height, lookY, fov, lookSide, lookFwd]);
        await pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        const file = `${tag}_${name}.jpg`; await pg.screenshot({path: path.join(OUT, file), type: 'jpeg', quality: 90}); run.shots.push(file);
      };
      await cam('goc_phim', -2.6, 5.2, 1.7, 1.15, 42, -.9);
      await cam('toan_than', -.9, 3.3, 1.35, .85, 40);
      await cam('can_mat', -.25, 1.15, 1.56, 1.47, 30);
      await cam('tay', -.5, 1.5, 1.2, 1.0, 34);
      if (!before && arg('sequence', '1') === '1' && time === arg('times', '10.5').split(',')[0]) {
        await pg.evaluate(() => window.dispatchEvent(new CustomEvent('hp3d:nq', {detail: {type: 'flower_given', teacherId: 'nq_t03', day: 'qa'}})));
        for (let k = 0; k < 8; k++) { await pg.waitForTimeout(k ? 850 : 300); await cam('nhan_hoa_' + k, -3.1, .75, 1.35, 1.05, 38, 0, .75); }
      }
      if (!before && arg('rooms', '0') === '1') for (const [cell, id] of [['nq_lop_hoc', 'nq_t01'], ['nq_hoi_truong', 'nq_t03']]) {
        await pg.evaluate(() => { __hp._aerialCam = null; });
        await pg.evaluate(cell => __hp.nq.qa.enter(cell), cell).catch(e => errors.push('enter ' + cell + ': ' + e.message));
        await pg.waitForTimeout(6000);
        run['room_' + id] = await pg.evaluate(id => { let t = null, root = null; const seen = new Set(), scan = s => { if (!s || seen.has(s)) return; seen.add(s); s.traverse?.(o => { if (o.name === 'nq_teacher_aodai:' + id) { t = o; root = s; } }); };
          scan(__hp.scene); scan(__hp.interior?.scene); scan(__hp.interior?.group); scan(__hp.interior?.root);
          if (!t) return {model: false};
          const p = t.parent.getWorldPosition(new __hp.camera.position.constructor()), q = t.parent.getWorldQuaternion(new __hp.camera.quaternion.constructor()), f = new __hp.camera.position.constructor(0, 0, 1).applyQuaternion(q);
          const c = __hp.camera; __hp._aerialCam = c; c.position.set(p.x + f.x * 2.6 + f.z * .5, p.y + 1.45, p.z + f.z * 2.6 - f.x * .5); c.fov = 42; c.updateProjectionMatrix(); c.lookAt(p.x, p.y + 1.1, p.z); c.updateMatrixWorld();
          return {model: true, visible: t.parent.visible, y: +p.y.toFixed(2)}; }, id);
        await pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        const file = `${tag}_phong_${id}.jpg`; await pg.screenshot({path: path.join(OUT, file), type: 'jpeg', quality: 90}); run.shots.push(file);
        await pg.evaluate(() => { __hp._aerialCam = null; return __hp.nq.qa.leave(); }).catch(() => {}); await pg.waitForTimeout(2500);
      }
      run.after = await pg.evaluate(() => ({calls: __hp.renderer.info.render.calls, tris: __hp.renderer.info.render.triangles}));
    } catch (e) { run.fatal = String(e.stack || e).slice(0, 600); }
    finally { await g?.close?.(); }
  }
} finally { fs.writeFileSync(path.join(OUT, 'qa', `capture_${before ? 'truoc' : 'sau'}_${Date.now()}.json`), JSON.stringify(result, null, 1)); server.closeAllConnections(); await new Promise(r => server.close(r)); }
console.log('TEACHER1_CAPTURE ' + JSON.stringify(result.runs.map(r => ({tag: r.tag, info: r.info, after: r.after, rooms: [r.room_nq_t01, r.room_nq_t03], errors: r.errors, fatal: r.fatal}))));

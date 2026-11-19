// TEACHER1R — tặng hoa THẬT cho cô giáo áo dài ở quầy (GESTURE1 lái người tặng, clip Receive của cô lái người nhận):
// mở hội thoại bằng phím E, bấm "Tặng hoa", chụp lúc trao (≈0,85 s) và lúc cô cầm hoa (≈1,7 s). MỘT Chrome, khoá GPU:
//   node tools/qa/gpulock.mjs run -- node tools/qa/teacher1_give_capture.mjs <outDir>
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
const OUT = path.resolve(process.argv[2] ?? 'out/co_giao'); fs.mkdirSync(path.join(OUT, 'qa'), {recursive: true});
process.argv[2] = OUT; const {server} = await import('./trong1/serve.mjs'); const port = server.address().port;
const ASSETS = /ASSETS_SHA = '([0-9a-f]{40})'/.exec(fs.readFileSync('js/assets.js', 'utf8'))[1];
const result = {errors: [], states: []}; let g;
try {
  g = await openGame({port, quality: 'full', viewport: {width: 1280, height: 720}, extra: '&server=off&nq2011=1&time=10.5&timefreeze=1', blockServiceWorkers: true,
    initialStorage: {'hp3d.nq.flowers.v1': JSON.stringify({v: 1, claimDay: '2026-11-19', held: 1, given: {}})},
    beforeNavigate: pg => { pg.on('pageerror', e => result.errors.push(e.message)); return pg.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.hostname === '127.0.0.1' && /^\/assets(_lite)?\/.*\.glb$/.test(u.pathname) && !fs.existsSync(path.join(process.cwd(), u.pathname))) {
        try { return route.fulfill({status: 200, contentType: 'model/gltf-binary', body: execFileSync('git', ['show', ASSETS + ':' + u.pathname.slice(1)], {maxBuffer: 1 << 28})}); } catch { return route.fulfill({status: 404, body: ''}); }
      }
      return route.continue(); }); }});
  const pg = g.pg;
  await pg.waitForFunction(() => window.__hp?.nq, null, {timeout: 240000}); await pg.evaluate(() => __hp.nq.ready);
  const spot = await pg.evaluate(async () => {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    for (const id of ['titleScreen', 'demoToolbar']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    const {SITE} = await import('/js/nq/site.js'), {yardLayout} = await import('/js/nq/yard/decor.js');
    const s = yardLayout(SITE).stalls[0], yaw = s.yaw * Math.PI / 180, x = s.x + Math.sin(yaw) * 1.65, z = s.z + Math.cos(yaw) * 1.65;
    __hp.teleport(x + Math.sin(yaw) * 1.4, z + Math.cos(yaw) * 1.4, yaw + Math.PI, .3, 3);
    return {x, z, yaw, y: __hp.pState.pos.y};
  });
  await pg.waitForTimeout(1500); await pg.waitForFunction(() => !window.__hp.world?.lmProc?.pending, null, {timeout: 180000}).catch(() => {});
  await pg.evaluate(() => Promise.race([__hp.player.ready, new Promise(r => setTimeout(r, 60000))]));
  await pg.waitForFunction(() => { let hit = false; __hp.scene.traverse(o => { if (o.name === 'nq_teacher_aodai:nq_t03') hit = true; }); return hit; }, null, {timeout: 60000}).catch(() => result.errors.push('MODEL_NOT_ATTACHED'));
  await pg.waitForTimeout(2500);
  result.info = await pg.evaluate(() => ({tier: __hp.tier, gpu: __hp.gpu, n1: __hp.player.n1Status?.() ?? null, hold: typeof __hp.player.setHold}));
  const cam = () => pg.evaluate(spot => { const hp = __hp, c = hp.camera, f = [Math.sin(spot.yaw), Math.cos(spot.yaw)], l = [f[1], -f[0]]; hp._aerialCam = c;
    c.position.set(spot.x + f[0] * .45 + l[0] * -2.5, spot.y + 1.35, spot.z + f[1] * .45 + l[1] * -2.5); c.fov = 36; c.updateProjectionMatrix();
    c.lookAt(spot.x + f[0] * .45, spot.y + 1.08, spot.z + f[1] * .45); c.updateMatrixWorld(); }, spot);
  await pg.keyboard.press('e'); await pg.waitForSelector('[data-nq-teacher-id="nq_t03"]', {timeout: 8000});
  const button = pg.locator('[data-nq-teacher-id="nq_t03"] button[data-highlight-gift]');
  result.giftButton = await button.count();
  await cam();
  await button.first().click(); const t0 = Date.now();
  const snap = async (name, at) => {
    await pg.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await cam();
    const state = await pg.evaluate(() => { const s = __hp.nq.qa.gestures(); let t = null; __hp.scene.traverse(o => { if (o.name === 'nq_teacher_aodai:nq_t03') t = o; });
      const bouquet = __hp.scene.getObjectByName('nq_gesture_bouquet');
      return {flowers: s.flowers && {time: +s.flowers.time.toFixed(2), owner: s.flowers.owner, bouquet: s.flowers.bouquet.map(n => +n.toFixed(2)), receiverClip: s.flowers.receiver?.clipTime ?? null}, lastFailure: s.lastFailure,
        bouquetInScene: !!bouquet, oldFigureVisible: t ? t.parent.children.find(c => c.isSkinnedMesh)?.visible ?? null : null}; });
    await pg.screenshot({path: path.join(OUT, name), type: 'jpeg', quality: 92}); result.states.push({name, wallMs: Date.now() - t0, ...state});
  };
  await snap('nhan_hoa_1.jpg', 500); await snap('nhan_hoa_2.jpg', 1400); // đồng hồ màn trao chạy trước đồng hồ tường ~0,3 s (đo): ≈ 0,8 s và ≈ 1,7 s await snap('qa/nhan_hoa_3_sau.jpg', 3600);
  result.after = await pg.evaluate(() => ({flowers: JSON.parse(localStorage.getItem('hp3d.nq.flowers.v1') ?? 'null'), gestures: __hp.nq.qa.gestures().flowers}));
} catch (e) { result.fatal = String(e.stack || e).slice(0, 700); }
finally { await g?.close?.(); fs.writeFileSync(path.join(OUT, 'qa', 'give_capture.json'), JSON.stringify(result, null, 1)); server.closeAllConnections(); await new Promise(r => server.close(r)); }
console.log('TEACHER1_GIVE ' + JSON.stringify(result));

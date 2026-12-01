// tools/qa/lm_fitdump.mjs — ĐO KHUNG GLB THẬT của địa danh trong game (LMPROC đợt 2: số cho builder thay GLB Meshy bằng js/lm/).
// Nạp game ?lmproc=off (GLB như bản phát hành), teleport tới từng địa danh, chờ GLB đặt xong rồi đo:
//   fit = world.lmFit[key] (th, sx, sy, sz, cx, cz) · bboxWorld (Box3 trục thế giới) · local = hộp trong KHUNG GLB (quay về
//   θ = 0: x = ngang mặt tiền, z = sâu, +z local = hướng mặt tiền GLB) w/h/d (m) + tâm lệch so với (cx, cz) + đáy/đỉnh y.
// usage: node tools/qa/lm_fitdump.mjs --port 9101 --out lm_fit.json [--quality full] [--only nhatho,ga]
//   (giữ KHOÁ GPU qua launch.mjs; HPW_GPU=dgpu|igpu chọn GPU)
import fs from 'fs';
const { openGame, args } = await import('./launch.mjs');
const a = args();
const LIST = { nhatho: 'cathedral', buudien: 'postoffice', ga: 'station_bldg', chuahang: 'chuahang', nhnn: 'nhnn', nhahat: 'opera' };
const only = a.get('only') ? new Set(a.get('only').split(',')) : null;
const g = await openGame({ port: +a.get('port', '9101'), quality: a.get('quality', 'full'), extra: '&lmproc=off' });
const out = { tier: g.tier, gpu: g.gpu, errors: g.errors, items: {} };
try {
  await g.cleanUI();
  const pg = g.pg;
  for (const [name, key] of Object.entries(LIST)) {
    if (only && !only.has(name)) continue;
    const fit = await pg.evaluate((k) => window.__hp.world.lmFit[k], key);
    if (!fit) { out.items[name] = { key, error: 'không có world.lmFit' }; continue; }
    await pg.evaluate(([x, z]) => window.__hp.teleport(x, z, 0, 0.3, 60), [fit.cx, fit.cz]);
    let r = null;
    for (let i = 0; i < 90 && !r; i++) {
      await pg.waitForTimeout(1000);
      r = await pg.evaluate((k) => {
        const hp = window.__hp, T = hp.THREE; let root = null;
        hp.scene.traverse((o) => { if (!root && o.userData.lmKey === k) root = o; });
        if (!root) return null;
        root.updateMatrixWorld(true);
        const bw = new T.Box3().setFromObject(root);
        const keep = root.rotation.y, kp = root.position.clone();
        root.rotation.y = 0; root.updateMatrixWorld(true);
        const bl = new T.Box3().setFromObject(root);
        root.rotation.y = keep; root.position.copy(kp); root.updateMatrixWorld(true);
        let tris = 0, meshes = 0; root.traverse((o) => { if (o.isMesh) { meshes++; const gg = o.geometry; tris += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; } });
        const f = hp.world.lmFit[k], r3 = (v) => Math.round(v * 100) / 100;
        return {
          url: root.userData.lodKey || null, meshes, tris: Math.round(tris),
          bboxWorld: { min: [r3(bw.min.x), r3(bw.min.y), r3(bw.min.z)], max: [r3(bw.max.x), r3(bw.max.y), r3(bw.max.z)] },
          // khung GLB: hộp khi θ = 0 quanh vị trí root — x ngang, z sâu (+z = mặt tiền GLB quay theo θ)
          local: { w: r3(bl.max.x - bl.min.x), h: r3(bl.max.y - bl.min.y), d: r3(bl.max.z - bl.min.z), y0: r3(bl.min.y), y1: r3(bl.max.y),
            dcx: r3((bl.min.x + bl.max.x) / 2 - kp.x), dcz: r3((bl.min.z + bl.max.z) / 2 - kp.z) },
        };
      }, key);
    }
    const r3 = (v) => (typeof v === 'number' ? Math.round(v * 10000) / 10000 : v);
    out.items[name] = { key, fit: Object.fromEntries(Object.entries(fit).map(([k2, v]) => [k2, r3(v)])), ...(r || { error: 'GLB không đặt trong 90 s' }) };
    console.log(name, JSON.stringify(out.items[name]));
  }
  out.errors = g.errors;
} finally {
  await g.close();
}
fs.writeFileSync(a.get('out', 'lm_fit.json'), JSON.stringify(out, null, 1));

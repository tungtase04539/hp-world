// tools/qa/mp_pose.mjs — KIỂM CHỨNG D1-24 trong game THẬT: dáng cử chỉ của người chơi khác (shader người kit), không mạng.
// Một hàng 9 người đứng (không cử chỉ + 8 dáng) + 4 người ngồi; chụp trước/sau cử chỉ; số chương trình shader + draw call trước/sau.
//   python -m http.server 9221 --bind 127.0.0.1   (gốc worktree)
//   HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/mp_pose.mjs --port 9221 --out <thư mục> [--quality full|lite]
import fs from 'fs';
import path from 'path';
import { openGame, args } from './launch.mjs';

const A = args();
const PORT = +A.get('port', 9221), OUT = A.get('out', 'C:/Users/Admin/hp-world-work/w2/d124_out/pose'), Q = A.get('quality', 'full');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SQ = [-6, 49];
const g = await openGame({ port: PORT, quality: Q });
const R = { quality: Q, tier: g.tier, gpu: g.gpu, hpReadyMs: g.hpReadyMs };
try {
  if (!g.hpReadyMs) throw new Error('game không lên');
  await g.cleanUI();
  await g.pg.evaluate(() => window.__hp.setTime(0.45));
  await g.pg.evaluate(() => import('/tools/qa/mp_pose_page.js'));
  // hàng người quay mặt về −Z (yaw π); người chơi đứng trước hàng 3,5 m, nhìn về +Z → camera thấy mặt
  const yaw = Math.PI, x0 = SQ[0] + 5.2, z0 = SQ[1];
  await g.pg.evaluate(([x0, z0, yaw]) => window.__pose.setup(x0, z0, yaw), [x0, z0, yaw]);
  const cx = x0 - 4 * 1.3, view = (dz, pitch, dist, yw = Math.PI, x = cx) => g.pg.evaluate(([x, z, yw, p, d]) => { window.__hp.teleport(x, z, yw, p, d); window.__hp.player.group.visible = false; }, [x, z0 - dz, yw, pitch, dist]);
  await view(4.5, 0.12, 4.2); await wait(3500);
  R.programs0 = await g.pg.evaluate(() => window.__pose.programs());
  R.stats0 = await g.pg.evaluate(() => { const s = window.__pose.stats(); return { drawCalls: s.drawCalls, peds: s.peds, drawn: s.drawn }; });
  await g.pg.screenshot({ path: path.join(OUT, `pose_${Q}_0_none.png`) });
  await g.pg.evaluate(() => window.__pose.play()); await wait(700);
  await g.pg.screenshot({ path: path.join(OUT, `pose_${Q}_1_front.png`) });
  R.dbg = await g.pg.evaluate(() => [100, 101, 102, 103, 104, 105, 106, 107, 108, 201, 202, 203].map((id) => { const d = window.__pose.dbg(id); return [id, d && d.pose, d && d.poseW != null ? +d.poseW.toFixed(2) : null]; }));
  await wait(400);
  await g.pg.screenshot({ path: path.join(OUT, `pose_${Q}_2_front.png`) });
  // cận cảnh: nửa trái (người 0–4) và nửa phải (4–8) của hàng; nghiêng 3/4
  for (const [k, xi, yw] of [['4_closeA', 1.6, Math.PI], ['5_closeB', 6.2, Math.PI], ['6_side', 4, Math.PI - 0.6]]) {
    await g.pg.evaluate(() => window.__pose.play());
    await view(2.4, 0.06, 2.2, yw, x0 - xi * 1.3); await wait(800);
    await g.pg.screenshot({ path: path.join(OUT, `pose_${Q}_${k}.png`) });
  }
  R.programs1 = await g.pg.evaluate(() => window.__pose.programs());
  R.stats1 = await g.pg.evaluate(() => { const s = window.__pose.stats(); return { drawCalls: s.drawCalls, peds: s.peds, drawn: s.drawn }; });
  await g.pg.evaluate(() => window.__pose.stop()); await wait(2600);
  R.after = await g.pg.evaluate(() => [100, 107, 108].map((id) => window.__pose.dbg(id).pose ?? null));
} catch (e) { R.exception = String(e && e.stack || e); } finally { R.errors = g.errors.slice(0, 20); await g.close(); }
fs.writeFileSync(path.join(OUT, `report_${Q}.json`), JSON.stringify(R, null, 1));
console.log(JSON.stringify(R));

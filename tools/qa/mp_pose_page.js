// tools/qa/mp_pose_page.js — phần CHẠY TRONG TRANG của tools/qa/mp_pose.mjs (D1-24): dựng remote_avatars giả (không mạng)
// gắn vào world.updaters, xếp một hàng người chơi khác — mỗi người một cử chỉ có dáng (KIT_POSE 1..8) + người đứng/ngồi đối chứng.
import { createRemoteAvatars } from '../../js/net/remote_avatars.js';
import { MODE } from '../../js/shared/constants.js';

const hp = window.__hp;
const nowS = () => performance.timeOrigin + performance.now();
let ra = null, last = performance.now();
const hook = () => { const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t; if (ra) ra.frame(dt, nowS(), hp.camera.position); };
// cử chỉ đại diện cho 8 dáng: vẫy, vỗ tay, cúi chào, chỉ đường, vui mừng, suy nghĩ, ngồi xổm, nhún nhảy (+ ngồi: vẫy, ngủ gật)
const ROW = [0, 1, 3, 2, 5, 12, 9, 20, 6];
window.__pose = {
  // hàng người tại (x0 + i·dx, z0), quay mặt về yaw; sit = hàng thứ 2 ngồi (x0 .., z0 − 2,5)
  setup(x0, z0, yaw, dx = 1.3, sitRow = true) {
    if (ra) ra.dispose();
    ra = createRemoteAvatars({ scene: hp.scene, world: hp.world, camera: hp.camera, tier: hp.tier });
    if (!hp.world.updaters.includes(hook)) hp.world.updaters.push(hook);
    const app = (i) => new Uint8Array([i * 37 & 255, i % 3 === 0 ? 5 : 16, i * 5 % 22, 1, 0, 128, i & 3, 0]);
    const t = nowS(), ids = [];
    ROW.forEach((e, i) => {
      ra.enter(100 + i, { x: x0 + i * dx * Math.cos(yaw), z: z0 - i * dx * Math.sin(yaw), y: hp.world.surfaceY ? hp.world.surfaceY(x0, z0) : 2, yaw, spd: 0, state: MODE.WALK }, app(i), t - 200);
      ids.push(100 + i);
    });
    if (sitRow) [0, 1, 23, 9].forEach((e, i) => {
      const bx = x0 + (i * 2 + 1) * dx * Math.cos(yaw) - 2.5 * Math.sin(yaw), bz = z0 - (i * 2 + 1) * dx * Math.sin(yaw) - 2.5 * Math.cos(yaw);
      ra.enter(200 + i, { x: bx, z: bz, y: 2, yaw, spd: 0, state: MODE.SIT }, app(i + 20), t - 200);
    });
    return ids.length;
  },
  play(at = 0) {
    ROW.forEach((e, i) => { if (e) ra.emote(100 + i, e); });
    [0, 1, 23, 9].forEach((e, i) => { if (e) ra.emote(200 + i, e); });
    return true;
  },
  stop() { for (let i = 0; i < ROW.length; i++) ra.emote(100 + i, 0); for (let i = 0; i < 4; i++) ra.emote(200 + i, 0); },
  stats: () => ra.stats(),
  dbg: (id) => ra.debug(id),
  programs: () => hp.renderer.info.programs.length,
};

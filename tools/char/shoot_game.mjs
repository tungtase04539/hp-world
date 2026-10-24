// N1 — chụp NHÂN VẬT HIỆN TẠI trong game thật (để so với N1). Khoá GPU qua launch.mjs openGame.
// node tools/char/shoot_game.mjs --port 9503 --out <png> [--x -211.7 --z 114.1 --yaw 0.5 --dist 3.2]
import { openGame, args } from '../qa/launch.mjs';
const A = args(); const a = new Proxy({}, { get: (_, k) => A.get(k) });
const g = await openGame({ port: +(a.port || 9503), quality: a.quality || 'full' });
try {
  await g.pg.evaluate(({ x, z, yaw, dist }) => {
    const hp = window.__hp; hp.camOcclusion && hp.camOcclusion(false);
    hp.teleport(x, z, yaw, -0.05, dist); hp.player.group.visible = true;
  }, { x: +(a.x ?? -211.7), z: +(a.z ?? 114.1), yaw: +(a.yaw ?? 0.5), dist: +(a.dist ?? 3.2) });
  await g.cleanUI();
  await g.pg.waitForTimeout(3500);
  await g.pg.screenshot({ path: a.out || 'game_player.png' });
  console.log(JSON.stringify({ errors: g.errors, tier: await g.pg.evaluate(() => window.__hp.tier) }));
} finally { await g.close(); }

// tools/qa/lakebank_shots.mjs — LAKEBANK1 (19/11/2026): ảnh trước/sau "vệt đất" bờ hồ Tam Bạc (camera tự do, khung trailer).
// Cần server tĩnh ở gốc worktree (python -m http.server <port>). Chạy dưới khoá GPU:
//   node tools/qa/gpulock.mjs run -- node tools/qa/lakebank_shots.mjs --port 8191 --out <thư mục> [--mode before|after|both]
// before = ?lakebank=off (luật tắt), after = mặc định. In __hp.tier + __hp.gpu + lỗi trang.
import fs from 'fs';
import path from 'path';
import { openGame, args } from './launch.mjs';

const A = args();
const port = +A.get('port', '8191'), OUT = A.get('out', 'out/bo_ho_tam_bac'), mode = A.get('mode', 'both');
fs.mkdirSync(OUT, { recursive: true });
// [tên, camera xyz, đích xyz, giờ (0..1)]
const VIEWS = [
  ['ref_trailer', [-378, 5.5, 227], [-390, 1.3, 214], 0.70],
  ['ref_day', [-378, 5.5, 227], [-390, 1.3, 214], 0.42],
  ['ref_night', [-378, 5.5, 227], [-390, 1.3, 214], 0.90],
  ['east_south_corner', [-387, 5.5, 163], [-397, 1.3, 174], 0.42],
  ['west_north_corner', [-1194, 5.5, 368], [-1182, 1.3, 356], 0.42],
  ['west_south_corner', [-1190, 5.5, 287], [-1178, 1.3, 299], 0.42],
  ['north_bank_far', [-560, 6, 272], [-600, 0.5, 262], 0.42],
];
const modes = mode === 'both' ? ['before', 'after'] : [mode];
let errors = 0;
for (const m of modes) {
  const g = await openGame({ port, quality: 'full', viewport: { width: 2160, height: 936 }, extra: '&server=off' + (m === 'before' ? '&lakebank=off' : '') });
  try {
    const info = await g.pg.evaluate(() => ({ tier: window.__hp.tier, gpu: window.__hp.gpu }));
    console.log(m, 'tier', info.tier, 'gpu', info.gpu);
    for (const [name, c, t, tod] of VIEWS) {
      await g.pg.evaluate(({ c, t, tod }) => {
        const hp = window.__hp; hp._aerialCam = null; hp.setTime(tod);
        hp.teleport(c[0], c[2], 0, 0.2, 6); hp.player.group.visible = false;
      }, { c, t, tod });
      await g.pg.waitForTimeout(2500);
      await g.pg.evaluate(({ c, t }) => {
        const hp = window.__hp, cam = hp.camera;
        cam.position.set(c[0], c[1], c[2]); cam.lookAt(t[0], t[1], t[2]); cam.updateMatrixWorld(); hp._aerialCam = cam;
      }, { c, t });
      await g.pg.waitForTimeout(2500);
      const file = path.join(OUT, `${name}_${m}.png`);
      await g.pg.screenshot({ path: file });
      console.log('  ', file);
    }
    console.log(m, g.errors.length ? 'PAGE ERRORS:\n' + g.errors.join('\n') : 'NO PAGE ERRORS');
    errors += g.errors.length;
  } finally { await g.close(); }
}
process.exit(errors ? 1 : 0);

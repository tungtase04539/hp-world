// tools/qa/lakebank_shots.mjs — LAKEBANK1 (19/11/2026): ảnh trước/sau "vệt đất" bờ hồ Tam Bạc (camera tự do, khung trailer).
// Cần server tĩnh ở gốc worktree (python -m http.server <port>). Chạy dưới khoá GPU:
//   node tools/qa/gpulock.mjs run -- node tools/qa/lakebank_shots.mjs --port 8191 --out <thư mục> [--mode before|after|both]
// before = ?lakebank=off (luật tắt), after = mặc định. In __hp.tier + __hp.gpu + lỗi trang.
import fs from 'fs';
import path from 'path';
import { openGame, args } from './launch.mjs';
import { BRIDGE_WAYS, BRIDGES } from '../../js/terrain.js';

const A = args();
const port = +A.get('port', '8191'), OUT = A.get('out', 'out/bo_ho_tam_bac'), mode = A.get('mode', 'both');
const tier = +A.get('tier', '3'), river = A.get('set') === 'rivers'; // RIVERBANK1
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
// --set spots: một chỗ lộ đất nặng nhất (quét lakebank_sweep, trước sửa) mỗi mặt nước; camera đặt phía đất theo ∇waterSD.
const SPOTS = [
  ['ho_sen', 17.6, 852.8], ['ho_ban_nguyet', 216.5, 1238], ['ho_tien_nga', 1590.9, -89.4], ['be_boi_viet_tiep', 1127.4, 990.7],
  ['kenh_2', 1484.9, 237.6], ['kenh_3', 1599.8, 4.8], ['ho_tien_dung', -1603.8, -175.8], ['ao_19', 1524.5, 277],
  ['song_tam_bac', -523.1, -99.9], ['song_dao_ha_ly', -1239.4, -83.1],
];
// RIVERBANK1: owner coordinates, eight distinct sweep defects, every authored
// bridge endpoint, both transit piers and the five core river fishing anchors.
const riverSpots = [
  ['haly_rail', -1239.4, -83.1], ['haly_south', -808.6, -1081.5], ['haly_bend', -837.9, -1088],
  ['tambac_clean_control', -523.1, -99.9], ['tambac_north', -598.7, -1026.4], ['tambac_wedge', -569.1, -857.9], ['tambac_join', -638.3, -1048.9],
];
if (river && !A.get('points')) {
  const sweep = A.get('sweep');
  if (!sweep) throw new Error('--set rivers requires --sweep <baseline.json>');
  const rows = JSON.parse(fs.readFileSync(sweep, 'utf8')).out;
  const picked = [];
  for (const wi of [0, 1, 16, 17]) for (const p of rows.find(r => r.i === wi)?.top || []) {
    if (picked.filter(p => p[3] === wi).length >= 2 || [...riverSpots, ...picked].some(r => Math.hypot(r[1]-p.x, r[2]-p.z) < 25)) continue;
    picked.push([`sweep_${wi}_${picked.length}`, p.x, p.z, wi]);
  }
  if (picked.length !== 8) throw new Error('Need eight distinct extra sweep spots');
  riverSpots.push(...picked.map(([n,x,z]) => [n,x,z]));
  BRIDGE_WAYS.forEach((b, i) => {
    for (const [side, p, q] of [['a', b.pts[0], b.pts[1]], ['b', b.pts.at(-1), b.pts.at(-2)]]) {
      const dx = q[0]-p[0], dz = q[1]-p[1], len = Math.hypot(dx,dz) || 1, ux = dx/len, uz = dz/len;
      // Look along the approach, above its actual deck, even on dry ground
      // where the water-distance gradient is zero.
      riverSpots.push([`bridge_${i}_${side}`, [p[0]-ux*16-uz*10, p[2]+8, p[1]-uz*16+ux*10], [p[0]+ux*18, p[2]+1, p[1]+uz*18]]);
    }
  });
  // Binh is still an analytic arch; Hoang Van Thu uses BRIDGE_WAYS above.
  BRIDGES.slice(1).forEach((b, i) => {
    for (const side of [-1, 1]) {
      const x = b.x + side*b.half*b.sin, z = b.zc + side*b.half*b.cos, ux = -side*b.sin, uz = -side*b.cos;
      riverSpots.push([`bridge_arch_${i+1}_${side<0?'a':'b'}`, [x-ux*16-uz*10, 10, z-uz*16+ux*10], [x+ux*18, 3, z+uz*18]]);
    }
  });
  const transit = JSON.parse(fs.readFileSync(new URL('../../content/v2/transit_geo.json', import.meta.url), 'utf8'));
  for (const side of ['south', 'north']) riverSpots.push([`pier_${side}`, ...transit.ferry[side].bank]);
  const { FISHING_SPOTS } = await import('../../js/shared/fish_spots.js');
  for (const p of FISHING_SPOTS.filter(p => p.kind === 'river' && p.zone === 'core').slice(0, 5)) riverSpots.push([`fish_${p.id}`, p.x, p.z]);
}
// RIVERBANK1: optional explicit coordinates for inspecting survey leftovers.
const customSpots = A.get('points') ? JSON.parse(fs.readFileSync(A.get('points'), 'utf8')) : null;
const LIST = (customSpots || river ? (customSpots || riverSpots).flatMap(([n,x,z]) => [[n+'_day',x,z,0.42],[n+'_night',x,z,0.90]])
  : A.get('set', 'tambac') === 'spots' ? SPOTS.map(([n, x, z]) => [n, x, z, 0.42]) : VIEWS
).filter(row => !A.get('only') || row[0].startsWith(A.get('only') === 'piers' ? 'pier_' : 'bridge_'));
const modes = mode === 'both' ? ['before', 'after'] : [mode];
let errors = 0;
for (const m of modes) {
  const g = await openGame({ port, quality: tier <= 1 ? 'lite' : 'full', mobile: tier <= 1, seed: 19112026,
    viewport: tier <= 1 ? { width: 932, height: 430 } : { width: 1440, height: 900 },
    extra: `&server=off&assetsrc=pages&qaTier=${tier}&aq=0&timefreeze=1&weather=clear` + (A.has('transit') ? '&v2=1' : '') + (m === 'before' ? river ? '&riverbank=off' : '&lakebank=off' : '') });
  try {
    const info = await g.pg.evaluate(() => ({ tier: window.__hp.tier, gpu: window.__hp.gpu }));
    console.log(m, 'tier', info.tier, 'gpu', info.gpu);
    if (!g.hpReadyMs || info.tier !== tier || /swiftshader|llvmpipe|software/i.test(info.gpu)) throw new Error('Native GPU / requested tier not proven');
    let transit = null;
    if (A.has('transit')) {
      await g.pg.waitForFunction(() => !!window.__hp?.v2transit, null, { timeout: 60000 });
      transit = await g.pg.evaluate(() => ({ ferries: window.__hp.v2transit.ferry(), buses: window.__hp.v2transit.buses().length }));
      // The solo origin picker is a DOM overlay, not part of the bank scene.
      await g.pg.addStyleTag({ content: '.v2-origin-layer,.v2-needs,[data-street-help]{visibility:hidden!important}' });
    }
    if (tier <= 1) await g.pg.evaluate(() => document.getElementById('rotateDismiss')?.click());
    await g.cleanUI();
    const frames = [];
    for (const row of LIST) {
      let [name, c, t, tod] = row;
      if (typeof c === 'number') {   // spot: [name, x, z, tod]
        const [, x, z] = row; tod = row[3];
        [c, t] = await g.pg.evaluate(async ({ x, z }) => {
          const T = await import('./js/terrain.js'), e = 1;
          let gx = T.waterSD(x + e, z) - T.waterSD(x - e, z), gz = T.waterSD(x, z + e) - T.waterSD(x, z - e); const L = Math.hypot(gx, gz) || 1; gx /= L; gz /= L;
          const lv = T.waterLevelAt ? T.waterLevelAt(x - gx * 2, z - gz * 2) : 0;
          return [[x + gx * 9 - gz * 3, lv + 6, z + gz * 9 + gx * 3], [x - gx * 2, lv + 0.5, z - gz * 2]];
        }, { x, z });
      }
      await g.pg.evaluate(({ c, t, tod }) => {
        const hp = window.__hp; hp._aerialCam = null; hp.setTime(tod);
        hp.teleport(c[0], c[2], 0, 0.2, 6); hp.player.group.visible = false;
      }, { c, t, tod });
      await g.pg.waitForTimeout(river ? 700 : 2500);
      await g.pg.evaluate(({ c, t }) => {
        const hp = window.__hp, cam = hp.camera;
        cam.position.set(c[0], c[1], c[2]); cam.lookAt(t[0], t[1], t[2]); cam.updateMatrixWorld(); hp._aerialCam = cam;
      }, { c, t });
      await g.pg.waitForTimeout(river ? 700 : 2500);
      await g.pg.evaluate(() => document.querySelector('.lean-coach-close')?.click());
      const file = path.join(OUT, `${name}_${m}.png`);
      await g.pg.screenshot({ path: file });
      frames.push({ name, camera: c, target: t, tod, file, render: await g.pg.evaluate(() => ({ ...window.__hp.renderer.info.render })) });
      console.log('  ', file);
    }
    console.log(m, g.errors.length ? 'PAGE ERRORS:\n' + g.errors.join('\n') : 'NO PAGE ERRORS');
    errors += g.errors.length;
    const budget = await g.pg.evaluate(async () => {
      const hp = window.__hp, gl = hp.renderer.getContext(), LB = await import('./js/lakebank.js'), hb = LB.hardBankTextures();
      const programs = hp.renderer.info.programs.map(p => {
        const uniforms = Array.from({length:gl.getProgramParameter(p.program,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(p.program,i));
        const samplers = uniforms.filter(u=>[gl.SAMPLER_2D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_SHADOW].includes(u.type));
        return { name:p.name, linked:gl.getProgramParameter(p.program,gl.LINK_STATUS), samplers:samplers.map(u=>({name:u.name,size:u.size})), count:samplers.reduce((n,u)=>n+u.size,0) };
      }).filter(p=>p.samplers.some(u=>u.name==='tHardBank'));
      const t0 = performance.now(), rebuilt = LB.makeRiverBankIndex?.(), rebuildMs = performance.now()-t0;
      return { tier:hp.tier,gpu:hp.gpu,webgl2:gl instanceof WebGL2RenderingContext, maxSamplers:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
        lakeBytes:hb.bytes,riverBytes:hb.rivers?.bytes,riverBuildMs:hb.rivers?.buildMs,totalBankBuildMs:hb.buildMs,rebuildMs,programs };
    });
    fs.writeFileSync(path.join(OUT,`${m}_receipt.json`),JSON.stringify({ ...info,budget,transit,errors:g.errors,frames },null,2));
    if (!budget.webgl2 || !budget.programs.length || budget.programs.some(p => !p.linked || p.count > 16)) throw new Error('Ground shader / minimum WebGL2 sampler budget failed');
    if (river && m === 'after' && (!(budget.riverBytes > 0) || budget.riverBytes > 2 * 1024 * 1024 || budget.totalBankBuildMs > 300)) throw new Error('River bank memory / cold build budget failed');
  } finally { await g.close(); }
}
process.exit(errors ? 1 : 0);

// PROMO1 — phim 30 giây "Tri ân 20/11" (tools/promo/film_tri_an_30s.json): đúng 1800 khung @ 60 fps, máy lọt cổng đúng giây 5,0 với khe hở
// theo số đo cổng, cung ngày → đêm, tên tự đặt qua chính sách tên của game, cỡ quay 3:4, và GHÉP THẬT bằng ffmpeg trên cảnh giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateFilm, filmShotSize, loadShots, outputPlan } from '../tools/promo/shots.mjs';
import { createCamera, makeTiming, makeFormation } from '../tools/promo/camera.mjs';
import { lintShots } from '../tools/promo/lint.mjs';
import { parseArgs, planShot } from '../tools/promo/capture.mjs';
import { buildCompose, masterArgs, deliveryArgs, main as composeMain } from '../tools/promo/compose_tri_an_30s.mjs';

const doc = loadShots(new URL('../tools/promo/film_tri_an_30s.json', import.meta.url)), F = doc.film, S = doc.shots;
const by = (id) => S.find((s) => s.id === id);

test('trục phim: hợp lệ, phủ kín đúng 1800 khung (30,000 s @ 60 fps), mốc nhạc/lời bình đúng chỗ', () => {
  const v = validateFilm(doc);
  assert.deepEqual(v.errors, []);
  assert.deepEqual([F.fps, F.frames, F.frames / F.fps], [60, 1800, 30]);
  const fulls = S.filter((s) => s.layout === 'full');
  assert.deepEqual(fulls.map((s) => s.frames), [[0, 420], [420, 570], [570, 708], [708, 858], [858, 1008], [1008, 1200], [1200, 1320], [1656, 1800]]);
  assert.deepEqual([...v.groups].map(([n, l]) => [n, l.length, l[0].frames]), [['tri1', 3, [1320, 1488]], ['tri2', 3, [1488, 1656]]]);
  assert.equal(fulls.reduce((n, s) => n + s.frames[1] - s.frames[0], 0) + 168 * 2, 1800);
  assert.deepEqual(F.beats, { voice: [[3, 9.5], [10.5, 18.5], [21, 27.5]], music: [0, 5, 20, 28], gateFrame: 300, riseFrame: 1200, endCardFrame: 1680 });
  assert.equal(by('f07_vuon_len').frames[0], F.beats.riseFrame, 'cú vươn lên bắt đầu đúng 20,0 s'); assert.equal(by('p08a_thcs').frames[0] / 60, 22); assert.equal(by('p09a_cong_vien').frames[0] / 60, 24.8); assert.equal(by('f10_ket').frames[0] / 60, 27.6);
  const broken = JSON.parse(JSON.stringify(doc)); broken.shots[1].frames = [430, 570]; broken.shots[1].duration = 140 / 60;
  assert.match(validateFilm(broken).errors.join(' | '), /10 khung trống/);
});

test('cảnh 1 liền mạch: máy cắt mặt phẳng cổng ĐÚNG khung 300 (5,000 s), đi đúng tim cổng, hở trụ/vòm/băng rôn theo số đo RECIPE 5.2', () => {
  const s = by('f01_cong_mo'), cam = createCamera(s.camera, { duration: s.duration, aspect: 3 / 4, ground: () => 2 });
  const G = [-198.25, 274.6], D = [-0.9938, 0.1115];
  const rel = (p) => ({ along: (p[0] - G[0]) * D[0] + (p[2] - G[1]) * D[1], side: (p[0] - G[0]) * -D[1] + (p[2] - G[1]) * D[0], h: p[1] - 2 });
  const at = (frame) => rel(cam.at(frame / 60).pos);
  assert.ok(Math.abs(at(300).along) < 0.06, `khung 300 cách mặt phẳng cổng ${at(300).along.toFixed(3)} m`);
  assert.ok(at(299).along < 0 && at(301).along > 0, 'trước cổng ở khung 299, sau cổng ở khung 301');
  let prev = -Infinity, vmax = 0;
  for (let f = 0; f <= 420; f++) {
    const r = at(f);
    assert.ok(r.along > prev, `khung ${f}: máy không bao giờ lùi/đứng (một cú máy liền)`); if (f) vmax = Math.max(vmax, (r.along - prev) * 60); prev = r.along;
    if (Math.abs(r.along) < 1.2) {                                     // đoạn lọt qua khối cổng (trụ sâu 0,8 m, phướn nhô 0,62 m)
      assert.ok(Math.abs(r.side) < 0.1, `lệch tim cổng ${r.side.toFixed(3)} m`);       // mép trong trụ ±2,1 m ⇒ hở ≥ 2,0 m
      assert.ok(r.h > 1.3 && r.h < 1.8, `cao ${r.h.toFixed(2)} m`);                    // chân vòm 2,80 m, băng rôn từ 3,60 m ⇒ hở trên ≥ 1,0 m
    }
  }
  assert.ok(at(0).along < -21 && at(0).h < 1 && at(420).along > 13, 'bắt đầu thấp bên kia phố, kết trong sân');
  assert.ok(vmax < 9, `tốc độ tối đa ${vmax.toFixed(1)} m/s`);
  const v1 = (at(60).along - at(0).along), v2 = (at(300).along - at(240).along); assert.ok(v2 > v1 * 2, 'đổi tốc độ: chậm lúc đầu, nhanh khi lọt cổng');
  const p0 = cam.at(0), p7 = cam.at(7);
  assert.ok(p0.fov < p7.fov, 'tele lúc đầu (cổng + băng rôn đầy khung) → rộng dần khi sân mở ra');
  assert.ok(Math.hypot(p0.look[0] - G[0], p0.look[2] - G[1]) < 0.1 && p0.look[1] - 2 > 3, 'đầu cảnh nhìn vào phần trên cổng: băng rôn + biển tên ở 1/3 trên khung dọc');
  assert.equal(s.traffic.enabled, false); assert.deepEqual(s.needs, ['tribute-dressing']);
  const tm = makeTiming([[0, 0], [2, 0.2], [5, 0.6], [7, 1]]); assert.equal(tm(5), 0.6); assert.equal(tm(0), 0); assert.equal(tm(9), 1);
  for (let t = 0, p = 0; t <= 7; t += 0.01) { const u = tm(t); assert.ok(u >= p - 1e-12); p = u; }
  assert.throws(() => makeTiming([[0, 0], [1, 0.5], [0.5, 1]]), RangeError);
});

test('đám đông sân trường: 56 người + 4 người đi lại, hành lang trục cổng → sân khấu trống cho máy, tên hợp chính sách tên của game', async () => {
  const PN = await import('../js/shared/person_name.js');
  const policy = PN.compileNamePolicy(JSON.parse(fs.readFileSync(new URL('../content/nq/name_policy.json', import.meta.url), 'utf8')));
  const roster = F.rosters.yard;
  assert.equal(roster.length, 56);
  const st = roster.filter((r) => r.kind === 's'), al = roster.filter((r) => r.kind === 'a'), gu = roster.filter((r) => r.kind === 'g');
  assert.deepEqual([st.length, al.length, gu.length], [30, 18, 8]);
  for (const r of st) { const v = PN.parseGiven(r.given, { policy }); assert.ok(v.ok && !v.hold, `tên "${r.given}": ${JSON.stringify(v)}`); assert.ok(['2024–2027', '2025–2028', '2026–2029'].includes(r.khoa)); }
  for (const r of al) { const v = PN.parseName(r.name, { policy }); assert.ok(v.ok && !v.hold, `tên "${r.name}": ${JSON.stringify(v)}`); assert.match(r.khoa, /^\d{4}–\d{4}$/); assert.equal(+r.khoa.slice(5) - +r.khoa.slice(0, 4), 3); assert.ok(+r.khoa.slice(5) <= 2024); }
  assert.equal(new Set([...st.map((r) => r.given), ...al.map((r) => r.name)]).size, 48, 'không trùng tên');
  assert.ok(roster.filter((r) => r.gender === 'f').length >= 24 && roster.filter((r) => r.gender === 'm').length >= 24, 'đủ nam nữ');
  const crowd = by('f01_cong_mo').crowd, spots = makeFormation(crowd, 7);
  assert.equal(spots.length, 56); assert.equal(crowd.walkers.length, 4); assert.equal(crowd.roster, 'yard'); assert.notEqual(crowd.names, true);
  assert.ok(new Set(crowd.looks).size >= 6, 'trang phục đa dạng: đồng phục, nơ, áo khoác, cử nhân, lễ phục/áo dài, thường');
  const G = [-198.25, 274.6], D = [-0.9938, 0.1115];
  for (const p of spots) { const a = (p.x - G[0]) * D[0] + (p.z - G[1]) * D[1], side = Math.abs((p.x - G[0]) * -D[1] + (p.z - G[1]) * D[0]); if (a > 14 && a < 60) assert.ok(side > 1.5, `người đứng chắn trục máy (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`); }
  assert.deepEqual(by('f07_vuon_len').crowd, crowd, 'cú vươn lên dùng lại đúng đám đông của cảnh mở');
  const photo = makeFormation(by('f06_anh_lop').crowd, 1); assert.equal(photo.length, 12); assert.equal(by('f06_anh_lop').crowd.lift, 0.8);
});

test('cung ngày → hoàng hôn → đêm: giờ so với chạng vạng tăng dần qua từng nhát cắt, tua giờ trong cú vươn lên, kỳ vọng hệ số đêm', () => {
  const order = ['f01_cong_mo', 'f02_chao_co', 'f03_trong', 'f04_bang_tri_an', 'f05_tang_hoa', 'f06_anh_lop', 'f07_vuon_len', 'p08a_thcs', 'p09a_cong_vien', 'f10_ket'];
  let prev = -Infinity;
  for (const id of order) { const s = by(id), r = Array.isArray(s.timeRel) ? s.timeRel : [s.timeRel, s.timeRel]; assert.ok(r[0] >= prev && r[1] >= r[0], `${id}: giờ không lùi`); prev = r[1]; assert.ok(s.expect && s.light, id); }
  for (const id of order.slice(0, 5)) assert.ok(by(id).timeRel.length ? by(id).timeRel[1] < -0.9 : by(id).timeRel <= -1, `${id}: ban ngày`);
  assert.ok(by('f01_cong_mo').timeRel[0] <= -6.5, 'cổng quay mặt đông: nắng cuối buổi sáng');
  const rise = by('f07_vuon_len'); assert.deepEqual([rise.timeRel, rise.timeEase], [[-0.14, 0.5], 'inOut']); assert.ok(rise.expect.night[0][1] <= 0.5 && rise.expect.night[1][0] >= 0.9);
  for (const g of ['p08a_thcs', 'p08b_nha_hat', 'p08c_le_chan']) assert.deepEqual(by(g).timeRel, [0.5, 0.55], 'bộ ba 1: giờ xanh');
  for (const g of ['p09a_cong_vien', 'p09b_cau_hvt', 'p09c_ho_tam_bac', 'f10_ket']) assert.ok(by(g).timeRel[0] >= 1.7 && by(g).expect.night[0][0] >= 0.99, `${g}: đêm hẳn`);
  assert.match(by('f06_anh_lop').light.stringLights, /sáng/);
});

test('cỡ quay: master 3:4 2160×2880 (DPR 2, canvas đúng cỡ), dải 2160×960 cho ô 2160×936, lùi 1620×2160 không phóng to; lint tĩnh sạch', async () => {
  assert.deepEqual(F.aspects, { '3x4': '2160x2880', '16x9': '1920x1080' }); assert.equal(F.dpr, 2);
  assert.deepEqual(filmShotSize(doc, by('f01_cong_mo'), '3x4'), { width: 2160, height: 2880 });
  assert.deepEqual(filmShotSize(doc, by('p08b_nha_hat'), '3x4'), { width: 2160, height: 960 });
  assert.deepEqual(filmShotSize(doc, by('p08b_nha_hat'), '3x4', '1620x2160'), { width: 1620, height: 720 });
  assert.deepEqual(filmShotSize(doc, by('p08b_nha_hat'), '16x9'), { width: 720, height: 1080 });
  assert.throws(() => filmShotSize(doc, by('f01_cong_mo'), '3x4', '2880x3840'), /phóng to/);
  const P = F.panels['3x4']; assert.equal(P.panel[1] * 3 + P.gutter * 2, 2880); assert.equal(P.color, '#1C2557');
  const plan = outputPlan({ size: '2160x2880', dpr: 2 }); assert.deepEqual([plan.viewport, plan.dsf, plan.pixelRatio, plan.canvas], [{ width: 1080, height: 1440 }, 2, 2, [2160, 2880]]);
  const o = parseArgs(['--out', 'o', '--shots', 'x.json', '--aspect', '3x4', '--codec', 'prores']); o.film = { aspect: '3x4', fps: 60, dpr: 2, size: (s) => filmShotSize(doc, s, '3x4') };
  const p = planShot(by('p09b_cau_hvt'), o, { build: { kind: 'dist', sha: 'x' } });
  assert.deepEqual([p.out.canvas, p.out.viewport, p.frames.total, p.frames.recorded, p.out.fps], [[2160, 960], { width: 1080, height: 480 }, 168, 168, 60]); assert.ok(p.file.endsWith('.mov'));
  o.draft = true; const d = planShot(by('f01_cong_mo'), o, { build: { kind: 'dist', sha: 'x' } });
  assert.deepEqual([d.out.canvas, d.out.fps, d.frames.recorded], [[1080, 1440], 30, 210], 'nháp phim: nửa cỡ, 30 fps, ĐỦ mọi khung để ghép thử');
  const reps = await lintShots(S, { aspect: 3 / 4 });
  assert.deepEqual(reps.filter((r) => !r.ok).map((r) => r.id), []);
});

const hasFfmpeg = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
test('ghép: kế hoạch đúng số khung/ô/khe; chạy THẬT ffmpeg trên cảnh giả ⇒ master ProRes + 2 bản H.264 đúng cỡ, đúng 30 s', { skip: !hasFfmpeg && 'máy không có ffmpeg/ffprobe' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promo1-film-')), bin = process.env.FFMPEG_PATH || 'ffmpeg';
  try {
    const cap = path.join(dir, 'cap'), out = path.join(dir, 'out'); fs.mkdirSync(cap);
    for (const s of S) {                                                 // cảnh giả: 1/6 cỡ master, 30 fps (như bản nháp)
      const full = s.layout === 'full', w = 360, h = full ? 480 : 160, dur = (s.frames[1] - s.frames[0]) / 60;
      const r = spawnSync(bin, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=${w}x${h}:r=30:d=${dur.toFixed(4)}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', path.join(cap, `${s.id}.mp4`)]);
      assert.equal(r.status, 0, String(r.stderr));
      fs.writeFileSync(path.join(cap, `${s.id}.json`), JSON.stringify({ id: s.id, status: 'done', file: `${s.id}.mp4`, size: [w, h], fps: 30 }));
    }
    fs.writeFileSync(path.join(dir, 'a.txt'), '');
    spawnSync(bin, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=30', path.join(dir, 'mix.wav')]);
    spawnSync(bin, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=white@0.0:s=360x480,format=rgba', '-frames:v', '1', path.join(dir, 'end.png')]);
    const clips = Object.fromEntries(S.map((s) => [s.id, { file: path.join(cap, `${s.id}.mp4`), size: [360, s.layout === 'full' ? 480 : 160], fps: 30 }]));
    const plan = buildCompose(doc, clips, { aspect: '3x4' });
    assert.deepEqual([plan.frames, plan.expectFrames, plan.fps, plan.size, plan.panel, plan.gutter], [900, 900, 30, [360, 480], [360, 156], 6]);
    assert.equal(plan.panel[1] * 3 + plan.gutter * 2, 480);
    assert.match(plan.filter, /concat=n=10:v=1:a=0/); assert.equal((plan.filter.match(/color=c=0x1C2557/g) || []).length, 4, '2 nền khung chia + 2 khe trượt ra ở cảnh kết');
    assert.ok(masterArgs(plan, 'm.mov').includes('prores_ks')); assert.ok(deliveryArgs('m.mov', 'd.mp4', { width: 2160, height: 2880, srcWidth: 2160, fps: 60 }).includes('80M'));
    assert.match(deliveryArgs('m.mov', 'd.mp4', { width: 1080, height: 1440, srcWidth: 2160, fps: 60 }).join(' '), /scale=1080:1440:flags=lanczos.*-crf 14 -maxrate 35M/);
    assert.throws(() => buildCompose(doc, { ...clips, f02_chao_co: undefined }, { aspect: '3x4' }), /thiếu cảnh f02_chao_co/);
    assert.equal(composeMain(['--in', cap, '--out', out, '--aspect', '3x4', '--audio', path.join(dir, 'mix.wav'), '--endcard', path.join(dir, 'end.png')]), 0);
    const probe = (f) => JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,codec_type,width,height,nb_read_frames,pix_fmt', '-of', 'json', path.join(out, f)], { encoding: 'utf8' }).stdout).streams;
    const m = probe('film_tri_an_30s_3x4_master.mov'), mv = m.find((x) => x.codec_type === 'video');
    assert.deepEqual([mv.codec_name, mv.width, mv.height, +mv.nb_read_frames, mv.pix_fmt], ['prores', 360, 480, 900, 'yuv422p10le']); assert.ok(m.some((x) => x.codec_type === 'audio'));
    const d1 = probe('film_tri_an_30s_3x4_360x480.mp4').find((x) => x.codec_type === 'video'), d2 = probe('film_tri_an_30s_3x4_180x240.mp4').find((x) => x.codec_type === 'video');
    assert.deepEqual([d1.codec_name, d1.width, +d1.nb_read_frames, d1.pix_fmt], ['h264', 360, 900, 'yuv420p']); assert.deepEqual([d2.width, d2.height, +d2.nb_read_frames], [180, 240, 900]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

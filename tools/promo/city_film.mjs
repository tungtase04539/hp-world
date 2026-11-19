// Camera revisions live outside the release build. Preserve PROMOA's timeline.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadShots, validateFilm } from './shots.mjs';

export function cityFilm(base, { version = 1, handover = null, seconds = 30 } = {}) {
  if (![30, 40, 50, 51].includes(seconds)) throw new RangeError('Film duration must be 30, 40, 50 or 51 seconds');
  const doc = structuredClone(base);
  const by = (id) => doc.shots.find((s) => s.id === id);
  for (const s of doc.shots.filter((s) => s.frames[0] >= 1200)) {
    s.warm = 2;
    if (s.sizes) s.sizes['3x4'] = '2160x936';
  }
  by('p08a_thcs').camera = { move: 'dolly', path: [[-319, 16, 223], [-324, 18, 221]], look: [-340, 4, 244], lens: { mm: 29 }, ease: 'soft' };
  by('p08b_nha_hat').camera = { move: 'dolly', path: [[-12, 24, 86], [-5, 25, 80]], look: [0, 10, 9], lens: { mm: 34 }, ease: 'soft' };
  by('p08c_le_chan').camera = { move: 'dolly', path: [[-194, 26, 196], [-190, 28, 188]], look: [-234, 6, 166], lens: { mm: 38 }, ease: 'soft' };
  by('p09b_cau_hvt').camera = { move: 'orbit', y: 'abs', center: [-30, 33, -1109], radius: [270, 260], height: [55, 60], startDeg: 100, sweepDeg: -5, lens: { mm: 32 }, ease: 'soft' };
  by('p09b_cau_hvt').anchor = [-35, -1000];
  by('f10_ket').camera = { move: 'crane', path: [[-240, 165, 350], [-229, 174, 342]], look: { from: [-40, 18, -50], to: [-30, 22, -60] }, lens: { mm: 26 }, ease: 'soft' };
  const rise = by('f07_vuon_len');
  if (version >= 2) {
    for (const s of doc.shots.filter((s) => s.frames[0] >= 1200)) s.render = { bloomScale: s === rise ? [1, .55] : .55 };
    by('f10_ket').render.fogDensity = .0011;
    rise.render.fogDensity = [.00075, .0011];
    by('p08a_thcs').camera = { move: 'dolly', path: [[-343, 3.8, 230], [-339, 4.2, 230]], look: [-340, 3.8, 244], lens: { mm: 14 }, ease: 'soft' };
    by('p08c_le_chan').camera = { move: 'dolly', path: [[-200, 33, 207], [-207, 36, 202]], look: [-234, 6, 166], lens: { mm: 38 }, ease: 'soft' };
  }
  if (version >= 3) {
    for (const id of ['p08a_thcs', 'p08c_le_chan']) {
      by(id).timeRel = [.35, .4]; by(id).expect.night = [[.8, 1], [.8, 1]];
      by(id).render.exposureScale = 1.4;
    }
    by('p08a_thcs').camera = { move: 'dolly', y: 'abs', path: [[-351, 4.5, 232], [-348.5, 4.8, 232.5]], look: [-347.81, 5.7, 244.56], lens: { mm: 24 }, ease: 'soft' };
    by('p08c_le_chan').camera = { move: 'crane', y: 'abs', path: [[-213, 6, 182], [-216, 8.5, 180]], look: { from: [-234, 7, 166], to: [-234, 8, 166] }, lens: { mm: 36 }, ease: 'soft' };
    for (const id of ['p09a_cong_vien', 'p09b_cau_hvt', 'p09c_ho_tam_bac']) {
      by(id).timeRel = [.75, .8]; by(id).render.exposureScale = id === 'p09b_cau_hvt' ? 1.15 : 1.65;
    }
    by('p09a_cong_vien').camera = { move: 'dolly', path: [[72, 21, 93], [83, 22, 88]], look: [180, 2.5, 47], lens: { mm: 26 }, ease: 'soft' };
    by('f10_ket').timeRel = [.95, 1]; by('f10_ket').render.exposureScale = 1.7;
    by('f10_ket').camera = { move: 'crane', path: [[-160, 110, 280], [-148, 115, 270]], look: { from: [30, 25, -120], to: [40, 25, -130] }, lens: { mm: 30 }, ease: 'soft' };
    rise.render.exposureScale = [1, 1.35];
  }
  if (handover?.camera) {
    const c = handover.camera;
    rise.camera.y = 'abs';
    rise.camera.path = [c.position, [-244, 16, 290], [-256, 72, 318], [-290, 167, 380]];
    rise.camera.look = { from: c.lookAt, to: [-120, 2, 150] };
    rise.camera.lens = { fov: [c.fov, 73.73979529168804] };
    if (Number.isFinite(handover.clock.timeRelToDuskHours)) rise.timeRel[0] = handover.clock.timeRelToDuskHours;
    else if (Number.isFinite(handover.clock.dayFraction)) {
      delete rise.timeRel;
      rise.time = [handover.clock.dayFraction * 24, 18.171221017837524];
    }
  }
  if (seconds >= 40) {
    doc.about = 'Owner revision 19/11 13:05: 40 seconds, including Lach Tray stadium.';
    doc.film.frames = 2400;
    doc.film.beats = { ...doc.film.beats, voice: [[3, 9.5], [10.5, 18.5], [24, 33]], music: [0, 5, 20, 23, 27, 31, 35, 37], endCardFrame: 2220 };
    const retime = (s, start, end) => { s.frames = [start, end]; s.duration = (end - start) / 60; };
    retime(rise, 1200, 1380);
    for (const s of doc.shots.filter((s) => s.layout?.group === 'tri1')) retime(s, 1380, 1620);
    for (const s of doc.shots.filter((s) => s.layout?.group === 'tri2')) retime(s, 1620, 1860);
    const final = by('f10_ket');
    const stadium = { ...structuredClone(final), id: 'f09_san_lach_tray', title: 'Sân vận động Lạch Tray', titleEn: 'Lach Tray Stadium',
      place: 'Sân vận động Lạch Tray, tâm sân (727.33, 627.805)', feel: 'Khán đài đỏ và sân sáng mở ra giữa thành phố đêm.',
      move: 'Nâng qua vành khán đài đông nam, lướt vào lòng sân.', anchor: [727.33, 627.805],
      timeRel: [.85, .95], stadiumPitch: true, render: { bloomScale: .55, exposureScale: 1.7, fogDensity: .0009 },
      camera: { move: 'crane', y: 'abs', path: [[875, 95, 807], [840, 120, 780]], look: [727.33, 6, 627.805], lens: { mm: [30, 28] }, ease: 'soft' },
      clearance: { skip: [], staticSkip: [], why: 'Camera above the 26 m lighting masts; inspect the entire stadium bowl.' } };
    retime(stadium, 1860, 2100);
    doc.shots.splice(doc.shots.indexOf(final), 0, stadium);
    retime(final, 2100, 2400);
    final.anchor = [727.33, 627.805]; final.timeRel = [.95, 1.05];
    final.stadiumPitch = true;
    final.render = { bloomScale: .55, exposureScale: 1.7, fogDensity: [.0009, .0011] };
    final.camera = { move: 'crane', y: 'abs', path: [[840, 120, 780], [1040, 225, 1020]], look: { from: [727.33, 6, 627.805], to: [300, 25, 200] }, lens: { mm: [28, 26] }, ease: 'soft' };
  }
  if (seconds >= 50) {
    const timeline = JSON.parse(fs.readFileSync(new URL('./city_timeline.json', import.meta.url)));
    if (seconds === 50) { timeline.frames = 3000; timeline.segments.at(-1).frames[1] = 3000; }
    doc.about = timeline.revision;
    Object.assign(doc.film, { frames: timeline.frames, beats: timeline.beats, endCard: timeline.endCard });
    const golden = handover?.clock?.dayFraction ?? .7196064312987858;
    delete rise.timeRel; rise.time = [golden * 24, golden * 24];
    rise.render = { bloomScale: 1, exposureScale: 1, fogDensity: [.00075, .0011] };
    rise.expect.night = [[0, .05], [0, .05]];
    const panel = (id, title, subject, setup, camera) => ({
      ...structuredClone(by('p08b_nha_hat')), id, title, titleEn: title,
      subject: subject || undefined, anchor: subject?.at || [475, -153], setup, events: [], crowd: undefined,
      time: [golden * 24, golden * 24], timeRel: undefined, timeEase: 'smoother',
      expect: { night: [[0, .05], [0, .05]] }, render: { bloomScale: .55, exposureScale: 1 },
      camera, clearance: { skip: [], staticSkip: [], why: 'Inspect native activity framing and sampled real-world clearance.' },
    });
    const fish = panel('p07a_cau_ca', 'Câu cá bên hồ Tam Bạc',
      { kind: 'stand', at: [-382.3, 212.8], yawDeg: -78.4, visible: true },
      [{ do: 'interact', kind: 'life2-fish' }, { do: 'wait', seconds: 1 }],
      { move: 'dolly', y: 'abs', path: [[-378, 5.5, 227], [-380, 5.7, 226]], look: [-390, 1.3, 214], lens: { mm: 24 }, ease: 'soft' });
    fish.events = [{ t: .3, do: 'key', code: 'KeyE', key: 'e' }];
    fish.render.gripWeight = 0;
    const kite = panel('p07b_tha_dieu', 'Thả diều ven hồ',
      { kind: 'stand', at: [-1236, 288], yawDeg: 0, visible: true },
      [{ do: 'kite', spot: 'cong_vien_pho_nguyen_duc_canh_1', kite: 'life2_kite_giay', wind: 5 }],
      { move: 'dolly', y: 'abs', path: [[-1222, 5.5, 295], [-1223, 5.7, 293]], look: [-1235, 4.3, 287], lens: { mm: 22 }, ease: 'soft' });
    kite.render.gripWeight = 0;
    const chess = panel('p07c_co_tuong', 'Cờ tướng bên hồ Tam Bạc',
      { kind: 'stand', at: [-933, 346], yawDeg: 180, visible: true },
      [{ do: 'chessSit', table: 'chess-lake', game: 'xiangqi', seat: 0 }, { do: 'click', selector: '[data-coach="life.chess.join"]' }, { do: 'wait', seconds: 1 }],
      { move: 'dolly', y: 'abs', path: [[-939, 5.2, 350], [-939.5, 5.4, 348.5]], look: [-933, 2.6, 345], lens: { mm: 30 }, ease: 'soft' });
    chess.events = [{ t: .8, do: 'chessPlay', from: 54, to: 45 }];
    chess.crowd = { formation: 'grid', origin: [-931, 342], dir: [1, 0], rows: 1, cols: 2, dx: 1.15, dy: 1, yawDeg: -34, names: false, looks: ['cn', 'hsw'] };
    const nhaken = panel('p10c_nha_ken', 'Nhà Kèn', null, [],
      { move: 'dolly', y: 'abs', path: [[484, 5.2, -135], [486, 5.7, -137]], look: [475, 5.7, -153], lens: { mm: 21 }, ease: 'soft' });
    doc.shots.push(fish, kite, chess, nhaken);
    for (const id of ['p08a_thcs', 'p08b_nha_hat', 'p10c_nha_ken']) {
      const s = by(id); s.time = [17, 18];
      s.timeRel = [-.35, .45]; s.timeEase = 'smoother';
      s.expect = { night: [[0, .15], [.9, 1]] }; s.render.exposureScale = [1, 1.4];
    }
    by('p08c_le_chan').timeRel = [.75, .8];
    const signature = { ...structuredClone(by('f10_ket')), id: 'f09_buu_dien_cau', title: 'Bưu điện đến cầu Hoàng Văn Thụ',
      stadiumPitch: false, anchor: [-21, -719], timeRel: [.75, .8], setup: [{ do: 'landmarkProbe', id: 'buudien' }],
      render: { bloomScale: .55, exposureScale: 1.55, fogDensity: [.0008, .0015] },
      camera: { move: 'fly', y: 'abs',
        path: [[-56, 12, -672], [-54, 12, -675], [-67, 35, -740], [-45, 43, -830], [-10, 48, -915], [75, 75, -930], [150, 95, -872]],
        look: { path: [[-36.27, 12, -701.12], [-35, 40, -900], [-20, 40, -1050], [-25, 28, -1080]] },
        lens: { mm: [30, 24] }, timing: [[0, 0], [1.2, .018], [2, .18], [3.8, .73], [4.6, .94], [5.2, .985], [6, 1]] },
      clearance: { skip: [], staticSkip: [], why: 'Sampled over the post office street and bridge approach; elevated middle route.' } };
    doc.shots.push(signature);
    const school = doc.shots.filter((s) => s.frames[0] < 1200);
    const city = timeline.segments.flatMap((seg) => seg.shots.map((id, panel) => {
      const s = by(id); if (!s) throw new Error('Unknown timeline shot ' + id);
      s.frames = seg.frames.slice(); s.duration = (seg.frames[1] - seg.frames[0]) / timeline.fps;
      s.layout = seg.group ? { group: seg.group, panel } : 'full'; return s;
    }));
    doc.shots = [...school, ...city];
    if (seconds === 51) {
      fish.camera = { move: 'dolly', y: 'abs', path: [[-379.8, 3.1, 216], [-380.3, 3.15, 216.3]], look: [-385.5, 2.95, 212], lens: { mm: 28 }, ease: 'soft' };
      fish.render.exposureScale = 1.25;
      kite.camera = { move: 'dolly', y: 'abs', path: [[-1239.2, 2.75, 286.1], [-1238.9, 2.8, 285.9]], look: [-1234, 3.45, 289.4], lens: { mm: 21.5 }, ease: 'soft' };
      kite.render.exposureScale = 1.25;
      chess.camera = { move: 'dolly', y: 'abs', path: [[-930, 3.7, 348.2], [-930.3, 3.8, 348.4]], look: [-933, 3.15, 346], lens: { mm: 30 }, ease: 'soft' };
      chess.render.exposureScale = 1.35; chess.chessHero = true;
      chess.crowd = { formation: 'grid', origin: [-935, 346], dir: [0, 1], rows: 1, cols: 2, dx: 1.1, dy: 1, yawDeg: 90, names: false, looks: ['cn', 'hsw'] };
      signature.timeRel = [.45, .5]; signature.render.exposureScale = [1.55, 2];
      signature.camera.path = [[-56, 12, -672], [-54, 12, -675], [-68, 32, -750], [-60, 30, -865], [50, 23, -963], [150, 23, -1018], [165, 30, -1100]];
      signature.camera.look = { path: [[-36.27, 12, -701.12], [-50, 20, -880], [-40, 20, -1020], [-35, 26, -1109]], timing: [[0, 0], [1.2, .02], [2, .3], [3, .65], [4.4, 1], [6, 1]] };
      signature.camera.lens = { mm: [30, 22] };
      signature.camera.timing = [[0, 0], [1.2, .018], [2, .18], [3.8, .64], [4.5, .82], [5.2, .95], [6, 1]];
      const stadium = by('f09_san_lach_tray'), final = by('f10_ket');
      stadium.camera = { move: 'fly', y: 'abs', path: [[673, 18, 713], [699, 27, 679], [727, 36, 628], [774, 48, 698]], look: { from: [749, 10, 595], to: [754, 7, 590] }, lens: { mm: [24, 26] }, roll: [0, 2.5], ease: 'soft' };
      stadium.timeRel = [.4, .45]; stadium.render.exposureScale = 1.95;
      final.camera = { move: 'crane', y: 'abs', path: [[774, 48, 698], [1040, 225, 1020]], look: { from: [754, 7, 590], to: [300, 25, 200] }, lens: { mm: 26 }, roll: [2.5, 0], ease: 'soft' };
      final.timeRel = [.45, .5]; final.render.exposureScale = 1.95;
      for (const id of ['p08c_le_chan', 'p09a_cong_vien', 'p09c_ho_tam_bac']) { by(id).timeRel = [.45, .5]; by(id).render.exposureScale = 1.95; }
    }
  }
  if (version >= 4 && seconds === 51) {
    const thcs = by('p08a_thcs');
    // The eastern portal has a clear street sightline between the existing trees.
    thcs.camera = { move: 'dolly', y: 'abs', path: [[-334.5, 4.4, 231.8], [-333.8, 4.5, 231.9]], look: [-332.62, 5.3, 241.49], lens: { mm: 20 }, ease: 'soft' };
    thcs.notes = 'PROMOC: eastern street portal; complete name beam and indigo tribute banner clear for all 270 frames.';
    thcs.move = 'Gentle eastward street dolly, 20 mm; original sunset to blue-hour clock.';
  }
  doc.promoB = { version, seconds, handover, bandCapture: '810x352 draft (one-pixel overscan), 2160x936 master' };
  const valid = validateFilm(doc);
  if (!valid.ok) throw new Error(valid.errors.join('\n'));
  return doc;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), get = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
  const input = get('--film', 'tools/promo/film_tri_an_30s.json'), handoverFile = get('--handover', null);
  const handover = handoverFile && fs.existsSync(handoverFile) ? JSON.parse(fs.readFileSync(handoverFile)) : null;
  fs.writeFileSync(get('--out', 'E/city_film.json'), JSON.stringify(cityFilm(loadShots(input), { version: Number(get('--version', 1)), seconds: Number(get('--seconds', 30)), handover }), null, 2) + '\n');
}

await import('./net/register.mjs');
// NQCAM2 18/11/2026 — kiểm toán camera toàn khuôn viên THPT Ngô Quyền (chủ dự án: "Kiểm tra camera nhân vật khi tham
// quan trường"). Chạy updateCamera THẬT trên hình học thật qua tools/qa/nqcampus/cam_audit.mjs. Mỗi lỗi đã sửa có một
// bài đỏ trên bản nền (TEST_TARGET_ROOT=<cây hotfix/rel2-live>) và xanh sau sửa:
//  1. cổng chính / cổng phụ: nhân vật khuất sau mảng tường trên vòm + mái cổng ~1,7 s, camera chui qua mái;
//  2. cổng nhỏ cho người đi bộ: khuất ~1,8 s sau tường 3,25 m;
//  3. mái không có khối camera (nhà xe N1, mái J2, mái che Y5…): camera vọt lên trên mái, nhân vật bị che;
//  4. lưng dựa tường: cần boom tối thiểu 0,8 m đẩy camera VÀO TRONG tường; mép khung hình cắt tường khi tia lướt dọc tường;
//  5. cửa phòng tầng trệt: cần boom phóng qua từng ô cửa vào vỏ nhà rỗng rồi bị tường cắt lại (4–6 lần nhảy mỗi hiên);
//  6. điểm nhìn giật khi bước lên bậc/bục, đi dưới bản thang.
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const A = await import('../tools/qa/nqcampus/cam_audit.mjs');
const ctx = await A.setup();
const { SITE, surfaceY, CV } = ctx;
const DEG = Math.PI / 180, DEF = { yaw: 'follow', pitch: .34, dist: 13, speed: 3 };
const terrace = id => ctx.b.pend.terraces.find(t => t.id === id);
const along = (t, f, g = .5) => { const R = t.ring; return [R[0][0] + (R[1][0] - R[0][0]) * f + (R[3][0] - R[0][0]) * g, R[0][1] + (R[1][1] - R[0][1]) * f + (R[3][1] - R[0][1]) * g]; };
const grounded = pts => pts.map(([x, z]) => [x, z, surfaceY(x, z, 2.5)]);
// Gate yaw points into the campus; `inn` walks in, −inn walks out to the street.
const inn = [Math.sin(SITE.gate.yaw * DEG), Math.cos(SITE.gate.yaw * DEG)];
const from = (o, d) => [o.x + inn[0] * d, o.z + inn[1] * d];
// Steady camera after a teleport-like snap and 2 s of standing.
function settle(x, z, yref, yawDeg, { pitch = .34, dist = 13 } = {}) {
  const H = A.cameraHost(ctx), y = surfaceY(x, z, yref);
  H.pState.pos.set(x, y, z); Object.assign(H.cam, { yaw: yawDeg * DEG, pitch, dist, cur: dist, snap: true });
  for (let i = 0; i < 120; i++) H.update(1 / 60);
  const c = H.camera.position, see = h => ctx.tri.seg(c.x, c.y, c.z, x, y + h, z, .3, .3) < 0;
  const wall = ctx.solids.find(s => !s.thin && c.y < s.top - .02 && A.pointIn(s.ring, c.x, c.z));
  return { H, y, c, boom: H.cam.cur, visible: see(1.7) || see(1.2), inWall: !!wall };
}

test('NQCAM2 main and side gates: the camera follows through the arch — player never hidden, no boom jump, both ways', () => {
  const side = SITE.sideGate, so = [Math.sin(side.yaw * DEG), Math.cos(side.yaw * DEG)];
  const walks = {
    main_in: grounded([from(SITE.gate, -8), from(SITE.gate, 22)]), main_out: grounded([from(SITE.gate, 22), from(SITE.gate, -8)]),
    side_in: grounded([[side.x + so[0] * 7, side.z + so[1] * 7], [side.x - so[0] * 14, side.z - so[1] * 14]]),
    side_out: grounded([[side.x - so[0] * 14, side.z - so[1] * 14], [side.x + so[0] * 7, side.z + so[1] * 7]]),
  };
  const rows = [];
  for (const [name, pts] of Object.entries(walks)) for (const cfg of [DEF, { ...DEF, speed: 7 }, { ...DEF, dist: 6 }]) {
    let low = Infinity, last = 0;
    const { S } = A.simulate(ctx, pts, cfg, { onFrame: ({ camera, y }) => { last = camera.position.y - (y + 2.2); low = Math.min(low, last); } });
    rows.push([name, cfg.dist, cfg.speed, 'hidden', S.hiddenF, 'jumps', S.jumpE, 'clip', S.clipF, 'low', +low.toFixed(2), 'end', +last.toFixed(2)]);
    assert.ok(S.hiddenF <= 3, name + ': player hidden behind the gate (was 26–105 frames): ' + JSON.stringify(S));
    assert.equal(S.jumpE, 0, name + ': boom jump at the gate');
    assert.ok(S.clipF <= 3, name + ': near plane cuts the gate: ' + S.clipF);
    assert.ok(low < 1.6, name + ': the camera dips to pass under the arch: ' + low);
    if (name === 'main_in') assert.ok(last > (cfg.dist === 6 ? 1.6 : 3.6), name + ': and rises back once the gate is behind the camera: ' + last);
  }
  console.log('NQCAM2_GATES ' + JSON.stringify(rows));
});

test('NQCAM2 pedestrian gates: the low lintel stops the boom, the player stays in view', () => {
  for (const g of SITE.gateWalkways) for (const dir of [1, -1]) {
    const { S } = A.simulate(ctx, grounded(dir > 0 ? [from(g, -6), from(g, 16)] : [from(g, 16), from(g, -6)]), DEF);
    assert.ok(S.hiddenF <= 6, g.id + ' ' + dir + ': hidden frames (was ~109): ' + S.hiddenF);
    assert.ok(S.jumpE <= 1 && S.oscE === 0, g.id + ': one cut at the doorway at most: ' + JSON.stringify(S));
  }
});

test('NQCAM2 every roof of the campus is a camera volume; canopies people walk under are ceilings', () => {
  const cv = CV.campusVolumes(ctx.world.lmMasses, 2, ctx.b.decks.terraces);
  const roofs = cv.vols.filter(v => v.kind === 'roof' || (v.kind === 'ceil' && v.y1 - v.y0 > .31) || v.under);
  assert.ok(roofs.length >= 20, 'roof volumes: ' + roofs.length);
  // Every roof triangle of every roof feature lies in (or within 0.6 m of) some roof volume, height band included.
  const feats = ctx.b.info.campus.features.filter(f => (f.kind === 'roof' || f.kind === 'clock-roof') && !f.id.startsWith('G1_side_'));
  assert.ok(feats.length >= 14, 'roof features: ' + feats.length);
  for (const f of feats) {
    let bad = 0, n = 0;
    for (const P of ctx.probe.tris(ctx.b, f)) {
      const m = [0, 1, 2].map(i => (P[0][i] + P[1][i] + P[2][i]) / 3); n++;
      if (!roofs.some(v => m[1] >= v.y0 - .5 && m[1] <= v.y1 + .5 && (CV.pointIn(v.ring, m[0], m[2]) || ctx.probe.ringDist([m[0], m[2]], v.ring) <= .6))) bad++;
    }
    // J1's lean-to continues the D7 slope BELOW its eave at the D6 corner (roof surface 0.6–1.8 m above the deck near the
    // A3 steps — a modelling defect reported separately): a camera volume that low would close the whole deck.
    assert.ok(n > 0 && bad <= (f.id === 'J1_roof' ? 6 : n * .02), f.id + ': roof triangles outside every camera roof volume: ' + bad + '/' + n);
  }
  // Open-air covers are ceilings (camera stays under them); building roofs only stop the boom.
  const shed = ctx.E.N1.poly.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
  assert.ok(Math.abs(ctx.fp.ceilingAt(shed[0], shed[1], 2.6) - 4.45) < .01, 'bike shed sheet underside');
  assert.ok(ctx.fp.ceilingAt(SITE.gate.x, SITE.gate.z, 2.6) < 7, 'main gate canopy');
  assert.equal(ctx.fp.ceilingAt(SITE.yard.centre.x, SITE.yard.centre.z, 2.6), Infinity, 'yard is open air');
  assert.equal(ctx.fp.ceilingAt(...along(terrace('D8_veranda_1'), .5), 6.63), ctx.E.D8.eave - .22 + 2, 'floor 2 keeps its soffit ceiling');
  assert.ok(cv.under >= 4, 'gate arches + gate roofs let the camera pass under: ' + cv.under);
});

test('NQCAM2 under a roof the player is visible: bike shed, J2 terrace, Y5 awning, stage-door canopy', () => {
  const spots = [['shed', -222.46, 326.05, 2.5, [90, 270]], ['J2 terrace', -268.37, 315.97, 6.4, [45, 90, 135]], ['Y5 awning', -263.7, 247.3, 2.6, [90]], ['stage door', SITE.d1.x, SITE.d1.z, 2.5, [0, 90, 180]]];
  const rows = [];
  for (const [name, x, z, yref, yaws] of spots) for (const yaw of yaws) {
    const s = settle(x, z, yref, yaw); rows.push([name, yaw, +s.boom.toFixed(2), s.visible]);
    assert.ok(s.visible, name + ' yaw ' + yaw + ': player hidden by the roof above (camera ' + s.c.toArray().map(v => v.toFixed(1)) + ')');
    assert.ok(!s.inWall, name + ' yaw ' + yaw + ': camera inside a wall');
  }
  // Walking the whole bike shed, camera across it: was hidden ~48 % of the time.
  const t = ctx.E.N1.poly, mid = f => [t[0][0] + (t[1][0] - t[0][0]) * f + (t[3][0] - t[0][0]) * .5, t[0][1] + (t[1][1] - t[0][1]) * f + (t[3][1] - t[0][1]) * .5];
  for (const yaw of [0, 90, 180, 270]) { const { S } = A.simulate(ctx, grounded([mid(.08), mid(.92)]), { ...DEF, yaw }); assert.ok(S.hiddenF <= S.frames * .15 && S.hiddenMax <= 20, 'shed walk yaw ' + yaw + ' (roof beams may pass in front, never the roof): hidden ' + S.hiddenF + '/' + S.frames + ' streak ' + S.hiddenMax); }
  console.log('NQCAM2_ROOFS ' + JSON.stringify(rows));
});

test('NQCAM2 back against a wall: the camera stays in front of the wall (never inside it) and the player is hidden when it is at the head', () => {
  const rows = [];
  for (const [id, yref, yaws] of [['D8_veranda_1', 6.4, [0, 30, 330]], ['D8_veranda_0', 2.5, [0, 30, 330]], ['D7_veranda_1', 6.4, [180, 150, 210]], ['D7_veranda_0', 2.5, [180, 150, 210]]])
    for (const g of [.5, .25]) for (const f of [.15, .33, .52, .71, .9]) for (const yaw of yaws) {
      const [x, z] = along(terrace(id), f, g), s = settle(x, z, yref, yaw);
      rows.push(s.boom);
      assert.ok(!s.inWall, id + ' f' + f + ' g' + g + ' yaw ' + yaw + ': camera inside the wall (boom ' + s.boom.toFixed(2) + ', camera ' + s.c.toArray().map(v => v.toFixed(2)) + ')');
      assert.ok(s.boom >= CV.NEAR_MIN - 1e-9 && s.boom <= 13);
      assert.equal(!!s.H.cam.hid, s.boom < CV.PLAYER_HIDE, 'player hidden exactly when the camera is at the head: boom ' + s.boom);
    }
  assert.ok(Math.min(...rows) < .8, 'some probes are closer than the old 0.8 m minimum: ' + Math.min(...rows));
  // Leaving the wall shows the player again (hysteresis PLAYER_SHOW).
  const t = terrace('D8_veranda_0'), [x, z] = along(t, .5, .2), s = settle(x, z, 2.5, 0);
  assert.equal(s.H.cam.hid, true, 'boom ' + s.boom);
  s.H.cam.yaw = Math.PI; for (let i = 0; i < 180; i++) s.H.update(1 / 60);
  assert.equal(s.H.cam.hid, false); assert.ok(s.H.cam.cur > 5);
  // pure rule
  assert.equal(CV.nearBoom(5), 4.4); assert.ok(Math.abs(CV.nearBoom(1.4) - .8) < 1e-12); assert.ok(Math.abs(CV.nearBoom(1) - .65) < 1e-12); assert.equal(CV.nearBoom(.5), CV.NEAR_MIN); assert.equal(CV.nearBoom(1.2), .8);
});

test('NQCAM2 veranda walks: no boom shooting through classroom doors, no near-plane clipping along the corridor', () => {
  const rows = [];
  // camera on the classroom side (D8: yaw 0/45/315; D7: 180/135/225) and along the corridor (90/270)
  for (const [id, wallYaws] of [['D8_veranda_0', [0, 45, 315]], ['D7_veranda_0', [180, 135, 225]], ['D8_veranda_1', [0, 45, 315]], ['D7_veranda_1', [180, 135, 225]]]) {
    const t = terrace(id), y = Math.max(...t.rows.map(r => r.y)), pts = [along(t, .03), along(t, .97)].map(([x, z]) => [x, z, y]);
    for (const yaw of wallYaws) {
      const { S } = A.simulate(ctx, pts, { ...DEF, yaw }); rows.push([id, yaw, 'jumps', S.jumpE, 'wall', S.wallF, 'xray', S.xrayF, 'clip', S.clipF]);
      assert.ok(S.jumpE <= 1, id + ' yaw ' + yaw + ': boom jumps (was 4–6 per ground-floor walk): ' + S.jumpE);
      assert.equal(S.oscE, 0, id + ' yaw ' + yaw + ': boom pumping');
      assert.equal(S.wallF, 0, id + ' yaw ' + yaw + ': camera inside a wall');
      assert.ok(S.xrayF <= 12 && S.clipF <= 8, id + ' yaw ' + yaw + ': looking through / clipping the wall: ' + JSON.stringify(S));
    }
    for (const yaw of [90, 270]) {
      const { S } = A.simulate(ctx, pts, { ...DEF, yaw }); rows.push([id, yaw, 'clip', S.clipF, 'min', +S.minBoom.toFixed(1)]);
      assert.ok(S.clipF <= S.frames * .1, id + ' along the corridor yaw ' + yaw + ': near-plane clipping (was ~78 % of frames one way): ' + S.clipF + '/' + S.frames);
      assert.equal(S.jumpE, 0);
    }
  }
  console.log('NQCAM2_VERANDA ' + JSON.stringify(rows));
});

test('NQCAM2 look point: eased under low ceilings and rate-limited on steps (no pop when stepping onto the stage or a stair from the side)', () => {
  // pure rules
  const cam = { snap: true };
  assert.equal(CV.lookStep(cam, Infinity, 1 / 60), 2.2); cam.snap = false;
  const a = CV.lookStep(cam, 2.5, 1 / 60); assert.ok(Math.abs(a - (2.2 - CV.LOOK_RATE / 60)) < 1e-12, 'eases toward 1.5: ' + a);
  for (let i = 0; i < 60; i++) CV.lookStep(cam, 2.5, 1 / 60); assert.equal(cam.look, 1.5);
  for (let i = 0; i < 60; i++) CV.lookStep(cam, Infinity, 1 / 60); assert.equal(cam.look, 2.2);
  assert.equal(CV.lookStep({ snap: true, look: 1.5 }, Infinity, 1 / 60), 2.2, 'teleport snaps');
  assert.equal(CV.lookY(1, 1.05, 1 / 60), 1.05); assert.ok(Math.abs(CV.lookY(1, 2, 1 / 60) - (1 + CV.LOOK_VY / 60)) < 1e-12); assert.ok(Math.abs(CV.lookY(1, 0, 1 / 60) - (1 - CV.LOOK_VY / 60)) < 1e-12);
  // stepping onto the 0.72 m stage from the yard (not by its steps), and back off it
  const P1 = ctx.E.P1.poly, c = P1.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]), e = [(P1[1][0] + P1[2][0]) / 2, (P1[1][1] + P1[2][1]) / 2], out = [e[0] + (e[0] - c[0]) * .8, e[1] + (e[1] - c[1]) * .8];
  for (const pts of [[out, c], [c, out]]) for (const yaw of ['follow', 90]) {
    const { S } = A.simulate(ctx, pts.map(([x, z]) => [x, z, surfaceY(x, z, 3.2)]), { ...DEF, yaw });
    assert.equal(S.tpopE, 0, 'look point pop (> 0.1 m in one frame) at the stage edge: ' + S.maxTgtDy);
    assert.ok(S.maxTgtDy <= CV.LOOK_VY / 60 + 1e-9);
  }
  // S9 up and down, walking and running
  const lower = terrace('S9_lower'), upper = terrace('S9_upper'), land = terrace('S9_landing');
  const mid = (t, d) => { const f = t.frame, cs = Math.cos(f.th), sn = Math.sin(f.th), u = (t.u0 + t.u1) / 2; return [f.ox + u * cs + d * sn, f.oz - u * sn + d * cs]; };
  const rise = t => { const r = t.rows; return r[0].y < r.at(-1).y ? [r[0].d0, r.at(-1).d1] : [r.at(-1).d1, r[0].d0]; };
  const [l0, l1] = rise(lower), [u0, u1] = rise(upper), centre = R => R.reduce((s, p) => [s[0] + p[0] / R.length, s[1] + p[1] / R.length], [0, 0]);
  const up = [mid(lower, l0 + (l0 < l1 ? -.6 : .6)), mid(lower, l1 + (l0 < l1 ? -.2 : .2)), centre(land.ring), mid(upper, u0 + (u0 < u1 ? .2 : -.2)), mid(upper, u1 + (u0 < u1 ? -.2 : .2)), along(terrace('D8_veranda_1'), .1)];
  let y = 2.08; const upY = up.map(([x, z]) => [x, z, y = surfaceY(x, z, y + 1)]);
  for (const [pts, name] of [[upY, 'up'], [upY.slice().reverse(), 'down']]) for (const speed of [3, 7]) {
    const { S } = A.simulate(ctx, pts, { ...DEF, speed });
    assert.equal(S.tpopE, 0, 'S9 ' + name + ' at ' + speed + ' m/s: look point pops ' + S.maxTgtDy);
    assert.equal(S.aboveE, 0); assert.ok(S.hiddenMax <= 30, 'S9 ' + name + ': hidden streak ' + S.hiddenMax);
  }
});

test('NQCAM2 cam_volumes: roof kinds, pass-under volumes (ray skip + pitch cap), zoom limit of the policy', () => {
  const sq = [[-20, -20], [20, -20], [20, 20], [-20, 20]], band = [[5, -2], [5.8, -2], [5.8, 2], [5, 2]], roof = [[4, -3], [7, -3], [7, 3], [4, 3]], shed = [[-9, -3], [-6, -3], [-6, 3], [-9, 3]], house = [[-3, 8], [3, 8], [3, 14], [-3, 14]];
  const v = CV.campusVolumes([{ key: 'k', ring: sq, h: .08, cam: { plates: [{ ring: sq, y: 2.08 }],
    walls: [{ ring: band, y0: 5.1, y1: 7, under: true }],
    roofs: [{ ring: roof, y0: 6.7, y1: 9, cover: true, under: true }, { ring: shed, y0: 4.45, y1: 4.9, cover: true }, { ring: house, y0: 9.3, y1: 12 }] } }], 2);
  assert.equal(v.under, 2);
  assert.equal(v.ceilingAt(5.4, 0, 2.6), 6.7, 'cover roof is a ceiling'); assert.equal(v.ceilingAt(-7, 0, 2.6), 4.45); assert.equal(v.ceilingAt(0, 10, 2.6), Infinity, 'a building roof is not a ceiling');
  const ty = 4.28, sp = Math.sin(.34), cp = Math.cos(.34);
  // plain roof blocks the rising ray inside its band
  const hit = v.ray(0, ty, 0, 0, sp, cp, 40); assert.ok(Math.abs(hit - Math.max(8 / cp, (9 - ty) / sp)) < 1e-9, 'building roof band: ' + hit);
  // shed: a level ray at sheet height stops at its edge (a plain cover never lets the boom through); the pitched ray clears it
  assert.ok(Math.abs(v.ray(0, ty, 0, -1, 0, 0, 13, true, true) - 6) < 1e-9); assert.equal(v.ray(0, ty, 0, -cp, sp, 0, 13, true, true), Infinity);
  assert.equal(v.underCap(0, ty, 0, -1, 0, 13, Math.tan(.34)), Infinity, 'a plain cover gives no cap');
  // gate: without the policy the band blocks; with it the ray is let through and the cap brings it under band and roof
  assert.ok(Math.abs(v.ray(0, ty, 0, cp, sp, 0, 13) - 5 / cp) < 1e-9, 'generic boom: the wall over the arch blocks');
  assert.equal(v.ray(0, ty, 0, cp, sp, 0, 13, true, true), Infinity, 'player camera: passes, the pitch cap does the rest');
  const cap = v.underCap(0, ty, 0, 1, 0, 13, Math.tan(.34));
  assert.ok(Math.abs(cap - (5.1 - CV.CEIL_GAP - ty) / 5.8) < 1e-12, 'cap = clearance under the band at its far edge: ' + cap);
  assert.ok(ty + cap * 5.8 <= 5.1 - CV.CEIL_GAP + 1e-9 && ty + cap * 7 <= 6.7 - CV.CEIL_GAP);
  // from far away the same band is just behind the camera: no cap; a ray passing above the whole gate is left alone
  assert.equal(v.underCap(-10, ty, 0, 1, 0, 13, Math.tan(.34)), Infinity);
  assert.equal(v.underCap(0, ty, 0, 1, 0, 13, Math.tan(1.2)), Infinity, 'looking down over the gate from above');
  assert.ok(v.ray(0, ty, 0, Math.cos(1.2), Math.sin(1.2), 0, 13, true, true) === Infinity);
  // target inside the band ring (standing in the arch): the band is skipped, the roof above is the ceiling rule
  assert.ok(Math.abs(v.underCap(5.4, ty, 0, 1, 0, 13, Math.tan(.34)) - (6.7 - CV.CEIL_GAP - ty) / 1.6) < 1e-12);
  assert.equal(CV.headWant(Infinity, ty, 13, Infinity), Infinity); assert.equal(CV.headWant(6.7, ty, 13, Infinity), 6.7 - CV.CEIL_GAP - ty);
  assert.ok(Math.abs(CV.headWant(Infinity, ty, 13, cap) - 13 * cap / Math.hypot(1, cap)) < 1e-12); assert.equal(CV.headWant(5, ty, 13, 1), 5 - CV.CEIL_GAP - ty);
  // zoomed out beyond UNDER_MAX the policy is off (footprints passes under = false): real campus, 30 m boom over the gate
  const [x, z] = from(SITE.gate, 8), yawOut = Math.atan2(-inn[0], -inn[1]) / DEG, far = settle(x, z, 2.5, yawOut, { dist: 30 });
  assert.ok(far.boom < 12 && far.visible, 'zoom 30 m: the gate stops the boom: ' + far.boom);
  const near = settle(x, z, 2.5, yawOut); assert.ok(near.boom > 12.9 && near.visible, 'zoom 13 m: through the arch: ' + near.boom);
});

test('NQCAM2 far zoom (> 40 m) under a campus ceiling keeps the roof guard; outdoors the free far camera is unchanged', () => {
  // Bug report 18/11: D8 floor-2 veranda, yaw 0, pitch 0.8, zoom 13 → 45 m lifted the camera to y ≈ 40.6, above the roof.
  const roof = ctx.E.D8.eave - .22 + 2, rows = [];
  for (const dist of [45, 90, 640]) for (const [yaw, pitch] of [[0, .8], [180, .8], [90, .34], [225, 1.25], [0, -.15]]) {
    const s = settle(-225.9843, 308.8061, 6.4, yaw, { pitch, dist }); rows.push([dist, yaw, pitch, +s.c.y.toFixed(2), +s.boom.toFixed(1)]);
    assert.equal(s.y, 6.13);
    assert.ok(s.c.y <= roof - .05, 'zoom ' + dist + ' yaw ' + yaw + ' pitch ' + pitch + ': camera above the roof (y ' + s.c.y.toFixed(2) + ' > ' + roof + ')');
    assert.ok(s.visible && !s.inWall, 'zoom ' + dist + ' yaw ' + yaw + ': player hidden / camera in a wall');
  }
  // same on the ground veranda and the stairs
  for (const [x, z, yref] of [[...along(terrace('D7_veranda_0'), .5), 2.5], [...terrace('S9_landing').ring.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]), 4.3]]) {
    const s = settle(x, z, yref, 0, { pitch: .8, dist: 60 }), ceil = ctx.fp.ceilingAt(x, z, s.y + .5);
    assert.ok(Number.isFinite(ceil) && s.c.y <= ceil - .05 && s.visible, 'zoom 60 under a ceiling at ' + [x, z] + ': camera y ' + s.c.y + ' ceiling ' + ceil);
  }
  // open yard, and open-air covers (main gate canopy, bike shed): the far camera flies free exactly as before
  assert.equal(ctx.fp.ceilingAt(SITE.gate.x, SITE.gate.z, 2.6, true), Infinity, 'gate canopy is not an indoor ceiling'); assert.equal(ctx.fp.ceilingAt(-222.46, 326.05, 2.6, true), Infinity);
  assert.ok(Number.isFinite(ctx.fp.ceilingAt(...along(terrace('D7_veranda_0'), .5), 2.6, true)), 'a veranda is');
  for (const dist of [45, 90]) for (const yaw of [0, 90, 180, 270]) for (const c of [SITE.yard.centre, SITE.gate, { x: -222.46, z: 326.05 }]) {
    const s = settle(c.x, c.z, 2.5, yaw, { pitch: .8, dist });
    assert.equal(s.boom, dist); assert.ok(Math.abs(s.c.y - (s.y + 2.2 + Math.sin(.8) * dist)) < 1e-9, 'free far camera in the yard');
  }
  console.log('NQCAM2_FARZOOM ' + JSON.stringify(rows));
});

test('NQCAM2 audit tool: the walk graph reaches every public surface of the campus and the detectors see a planted defect', async () => {
  const nav = A.buildNav(ctx, { step: .5 }), zones = {};
  for (const n of nav.list) { const zn = A.zoneOf(ctx, n.x, n.z, n.y); zones[zn] = (zones[zn] || 0) + 1; }
  for (const id of ['g_yard', 'street', 'P1', 'D7_veranda_0', 'D7_veranda_1', 'D8_veranda_0', 'D8_veranda_1', 'S2', 'S8', 'S9', 'D9', 'J1_deck', 'J2_deck', 'D6_upper_floor', 'g_N1', 'D4_loggia_0.08', 'detail_Y5_platform'])
    assert.ok(zones[id] > 0, 'walk graph reaches ' + id + ': ' + JSON.stringify(zones));
  assert.equal(zones['D4_loggia_4.58'], undefined, 'the upper loggia has no way up');
  // a camera with occlusion switched off must trip the hidden detector under the D8 roof
  const t = terrace('D8_veranda_1'), y = 6.13, pts = [along(t, .2), along(t, .5)].map(([x, z]) => [x, z, y]);
  const off = { ...ctx, fp: { boom: (...a) => a[6], ceilingAt: () => Infinity } };
  const { S } = A.simulate(off, pts, { ...DEF, yaw: 0 });
  assert.ok(S.hiddenF > S.frames * .9 && S.hiddenE >= 1, 'detector sees the roof: ' + JSON.stringify(S));
});

// D2-10 — dời người kẹt trong nhà (DOT2_SPEC §2.5, §0.1). Vị trí lưu nằm TRONG / sát footprint nhà thật (RB) hoặc
// địa danh (LM_POLY, LM_PARTS) < 1 m → máy chủ dời tới điểm gần nhất còn đứng được trong RELOCATE_RADIUS_M (60 m),
// spawnHint.id = 'relocated'; ngoài phố giữ 'saved'; không có điểm nào → điểm xuất hiện thường. Bán kính 0 = như cũ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFootprints, spawnPointFree, relocate } from '../../js/shared/footprints.js';
import { SPAWNS } from '../../js/shared/spawns.js';
import { landOk } from '../../js/shared/move.js';
import { decodeRB } from '../../js/buildings_data.js';
import { RB_B64 } from '../../js/buildings_real.js';
import { chooseSpawn, configureSchoolSpawn } from '../src/game/spawn.js';
import { World } from '../src/game/world.js';
const legacyWorld = new World();
configureSchoolSpawn(legacyWorld, {enabled:false}); // SPAWN1 task 2: retain the full relocation oracle outside the event.
import { bootCore, guest, joinTicket, connectPlayer } from './core_util.mjs';
import { getJson } from './helpers/client.mjs';

const fp = createFootprints();          // one decode for the whole file (like the server builds at boot)
const D = decodeRB(RB_B64);
const OPERA = SPAWNS.find((s) => s.id === 'opera');
const CATHEDRAL = [-120.9, -355.8];     // LM_CENTROID.cathedral — inside the landmark polygon

// Một chỗ LƯU nằm trong NHÀ THẬT: tâm một nhà chữ nhật trên đất gần trung tâm, với một điểm tự do trong 60 m
// (đúng hợp đồng công khai spawnPointFree/relocate mà máy chủ dùng).
function stuckSpot() {
  for (let b = D.nPoly; b < D.nB; b++) {           // [nPoly, nB) = các nhà chữ nhật (decodeRB)
    const s = D.vStart[b], e = D.vStart[b + 1];
    if (e - s !== 4) continue;
    const x = (D.x[s] + D.x[s + 1] + D.x[s + 2] + D.x[s + 3]) / 4;
    const z = (D.z[s] + D.z[s + 1] + D.z[s + 2] + D.z[s + 3]) / 4;
    if (!landOk(x, z) || Math.hypot(x, z) > 1200) continue;
    const to = relocate(fp, x, z, 60);
    if (to) return { x, z, to, b };
  }
  throw new Error('không tìm thấy nhà chữ nhật nào có điểm tự do trong 60 m');
}
const STUCK = stuckSpot();

test('D2-10 §2.5: dist = 0 trong footprint (nhà thật + địa danh), > 1 ngoài phố, Infinity khi xa', () => {
  assert.equal(fp.dist(STUCK.x, STUCK.z), 0, 'tâm nhà thật → 0');
  assert.equal(fp.dist(CATHEDRAL[0], CATHEDRAL[1]), 0, 'trong Nhà thờ lớn (LM_POLY) → 0');
  assert.ok(fp.dist(OPERA.x, OPERA.z) > 1, 'điểm xuất hiện Nhà hát ngoài mọi footprint > 1 m');
  assert.equal(fp.dist(50000, 50000), Infinity, 'không có gì trong 40 m → Infinity');
  assert.equal(fp.free(OPERA.x, OPERA.z, 1), true);
  assert.equal(fp.free(STUCK.x, STUCK.z, 1), false);
  assert.ok(fp.count > 40000, 'chỉ mục có nhà thật RB + địa danh');
});

test('D2-10: cả 8 điểm xuất hiện SPAWNS (và hai mép jitter) đều qua spawnPointFree', () => {
  for (const s of SPAWNS) {
    for (const j of [0, -2.5, 2.5]) {
      const x = s.x + Math.sin(s.yaw) * j, z = s.z + Math.cos(s.yaw) * j;
      assert.ok(spawnPointFree(fp, x, z), `${s.id} (jitter ${j}) không qua spawnPointFree`);
    }
  }
});

test('D2-10: relocate → điểm gần nhất còn đứng được, ≤ 60 m, cách mọi footprint > 1 m', () => {
  const r = relocate(fp, STUCK.x, STUCK.z, 60);
  assert.ok(r, 'phải tìm được chỗ');
  const moved = Math.hypot(r.x - STUCK.x, r.z - STUCK.z);
  assert.ok(moved >= 1 && moved <= 60, `dời ${moved.toFixed(2)} m`);
  assert.ok(fp.free(r.x, r.z, 1), 'ra ngoài footprint');
  assert.ok(spawnPointFree(fp, r.x, r.z));
  // điểm đã tự do → trả chính nó (khoảng cách 0)
  assert.deepEqual(relocate(fp, r.x, r.z, 60), { x: r.x, z: r.z });
  // trong Nhà thờ lớn mà bán kính 8 m không ra tới ngoài → null (không bao giờ trả điểm còn trong nhà)
  assert.equal(relocate(fp, CATHEDRAL[0], CATHEDRAL[1], 8), null);
  assert.equal(relocate(fp, CATHEDRAL[0], CATHEDRAL[1], 0), null);
});

test('D2-10: chooseSpawn — trong nhà → relocated; ngoài phố → saved; bán kính 0 / không có chỉ mục → như cũ', () => {
  const yaw = 1.23;
  const p = chooseSpawn(legacyWorld, { x: STUCK.x, z: STUCK.z, yaw }, () => 0.5, fp, 60);
  assert.equal(p.id, 'relocated');
  assert.equal(p.yaw, yaw);
  assert.ok(Math.hypot(p.x - STUCK.x, p.z - STUCK.z) <= 60);
  assert.ok(fp.free(p.x, p.z, 1));

  assert.deepEqual(chooseSpawn(legacyWorld, { x: OPERA.x, z: OPERA.z, yaw }, () => 0.5, fp, 60),
    { x: OPERA.x, z: OPERA.z, yaw, id: 'saved' });
  assert.deepEqual(chooseSpawn(legacyWorld, { x: STUCK.x, z: STUCK.z, yaw }, () => 0.5, fp, 0),
    { x: STUCK.x, z: STUCK.z, yaw, id: 'saved' }, 'RELOCATE_RADIUS_M=0 → hành vi cũ');
  assert.equal(chooseSpawn(legacyWorld, { x: STUCK.x, z: STUCK.z, yaw }, () => 0.5, null, 60).id, 'saved',
    'chưa có chỉ mục footprint → hành vi cũ');
  // vị trí lưu không hợp lệ (ngoài đĩa chơi) vẫn về điểm xuất hiện thường như trước
  const far = chooseSpawn(legacyWorld, { x: 0, z: 5000, yaw }, () => 0.5, fp, 60);
  assert.ok(SPAWNS.some((s) => s.id === far.id));
});

test('D2-10: /v1/join trả relocated cho vị trí lưu trong nhà, saved ngoài phố; /healthz.world 12 hex', async () => {
  const s = await bootCore({NQYARD_SPAWN_ENABLED:'false'});
  try {
    const h = await getJson(s.game + '/healthz');
    assert.equal(h.status, 200);
    assert.match(h.body.world, /^[0-9a-f]{12}$/);

    const A = await guest(s, 'KetTrongNha');
    await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = $3 WHERE account_id = $4',
      [STUCK.x, STUCK.z, 0.5, A.account.id]);
    const j = await joinTicket(s, A.accessToken);
    assert.equal(j.status, 200, JSON.stringify(j.body));
    assert.equal(j.body.spawnHint.id, 'relocated');
    const { x, z } = j.body.spawnHint;
    assert.ok(Math.hypot(x - STUCK.x, z - STUCK.z) <= 60, 'điểm mới cách chỗ cũ ≤ 60 m');
    assert.ok(fp.free(x, z, 1), 'điểm mới cách mọi footprint > 1 m (kể cả sau làm tròn 2 số lẻ)');
    assert.ok(spawnPointFree(fp, x, z));

    const B = await guest(s, 'DungNgoaiPho');
    await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = $3 WHERE account_id = $4',
      [OPERA.x, OPERA.z, OPERA.yaw, B.account.id]);
    const jb = await joinTicket(s, B.accessToken);
    assert.equal(jb.status, 200, JSON.stringify(jb.body));
    assert.equal(jb.body.spawnHint.id, 'saved');
    assert.equal(jb.body.spawnHint.x, Math.round(OPERA.x * 100) / 100);
    assert.equal(jb.body.spawnHint.z, Math.round(OPERA.z * 100) / 100);

    // RESUME (tài khoản đang có phiên) KHÔNG dời — vị trí do máy chủ vừa kiểm, id 'resume' (§2.5 D2-10 "Biên").
    const C = await connectPlayer(s, 'DangTrongPhien');
    const ent = s.app.get('sessions').get(C.account.id).entity;
    ent.setPose(STUCK.x, STUCK.z, 2, 0.5, 0, 0, 0);
    const jc = await joinTicket(s, C.tokens.accessToken);
    assert.equal(jc.status, 200, JSON.stringify(jc.body));
    assert.equal(jc.body.spawnHint.id, 'resume');
    assert.equal(jc.body.spawnHint.x, Math.round(STUCK.x * 100) / 100);

    // Cửa HELLO của gateway cũng dời (chỉ mục mặc định do main.js đặt): WELCOME.spawn là điểm tự do, ≤ 60 m.
    const E = await guest(s, 'VaoBangHello');
    await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3',
      [STUCK.x, STUCK.z, E.account.id]);
    const W = await connectPlayer(s, 'VaoBangHello', { auth: E });
    assert.ok(W.welcome.spawn, 'WELCOME có spawn');
    assert.ok(fp.free(W.welcome.spawn.x, W.welcome.spawn.z, 1), 'điểm vào thế giới ngoài footprint');
    assert.ok(Math.hypot(W.welcome.spawn.x - STUCK.x, W.welcome.spawn.z - STUCK.z) <= 60);
  } finally { await s.app.stop(); }
});

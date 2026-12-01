// NQQA2 (18/11/2026) — khuôn viên THPT Ngô Quyền là MỘT footprint địa danh trong chỉ mục của máy chủ, nên mọi phiên mới
// (tải lại trang, máy thứ hai, máy chủ khởi động lại, hết hạn RESUME) của người đang đứng trong trường bị "dời" ra ngoài
// ranh khuôn viên 2–44 m. Sân trường là đất đi được: vị trí lưu trong khuôn viên phải giữ nguyên ('saved').
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFootprints, relocate } from '../../js/shared/footprints.js';
import { chooseSpawn, configureSchoolSpawn } from '../src/game/spawn.js';
import { World } from '../src/game/world.js';
import { SITE, POLY, inSite } from '../../js/nq/site.js';

const fp = createFootprints();
const CATHEDRAL = [-120.9, -355.8];     // LM_CENTROID.cathedral — a landmark that must keep relocating
const named = Object.entries({ yard: SITE.yard.centre, photo: SITE.photo, flagpole: SITE.flagpole, plant: SITE.plant, stage: SITE.stage,
  gateInner: SITE.gateWalkways[0].inner });

test('SPAWN1 public yard spawn marks the campus lot walkable in the footprint index', () => {
  for (const [name, p] of named) {
    assert.equal(inSite(p.x, p.z), true, name + ' is inside the campus');
    // SPAWN1 task 1: footprints.js already excludes landmark lots containing a public spawn.
    assert.equal(fp.free(p.x, p.z, 1), true, name + ' lies in the public campus lot');
    const to = relocate(fp, p.x, p.z, 60);
    assert.ok(to && inSite(to.x, to.z) && Math.hypot(to.x - p.x, to.z - p.z) === 0, name + ' stays in the walkable campus lot');
  }
});

test('NQQA2 a saved position anywhere on the campus is kept as saved', () => {
  for (const [name, p] of named) {
    assert.deepEqual(chooseSpawn(null, { x: p.x, z: p.z, yaw: 1.25 }, Math.random, fp, 60), { x: p.x, z: p.z, yaw: 1.25, id: 'saved' }, name);
  }
  const xs = POLY.map((p) => p[0]), zs = POLY.map((p) => p[1]);
  let checked = 0;
  for (let z = Math.min(...zs); z <= Math.max(...zs); z += 6) for (let x = Math.min(...xs); x <= Math.max(...xs); x += 6) {
    if (!inSite(x, z)) continue;
    checked++;
    assert.equal(chooseSpawn(null, { x, z, yaw: 0 }, Math.random, fp, 60).id, 'saved', `${x},${z}`);
  }
  assert.ok(checked > 200, 'the grid covers the whole campus');
});

test('NQQA2 the exemption is the campus only: other landmarks still relocate', () => {
  assert.equal(inSite(CATHEDRAL[0], CATHEDRAL[1]), false);
  const world=new World();configureSchoolSpawn(world,{enabled:false}); // SPAWN1: the old relocation rule after the event.
  const sp = chooseSpawn(world, { x: CATHEDRAL[0], z: CATHEDRAL[1], yaw: 0 }, Math.random, fp, 60);
  assert.equal(sp.id, 'relocated');
  assert.ok(fp.free(sp.x, sp.z, 1));
});

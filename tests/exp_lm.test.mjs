import test from 'node:test';
import assert from 'node:assert/strict';
import { ROADS_DT, BRIDGE_WAYS } from '../js/mapdata.js';
import { LM_MODULES } from '../js/lm/registry.js';
import { EXP_MALL, EXP_TOWER_39, EXP_TOWER_45, EXP_ROUNDABOUT_CENTER, EXP_ROUNDABOUT_SITE } from '../js/lm/exp_data.js';

const area = (P) => Math.abs(P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);

test('footprint mở rộng giữ đúng diện tích và hướng tuyến của dữ liệu nguồn', () => {
  assert.equal(EXP_MALL.length, 31);
  assert.ok(Math.abs(area(EXP_MALL) - 39020) < 30);
  assert.ok(Math.abs(area(EXP_TOWER_39) - 3671) < 15);
  assert.ok(Math.abs(area(EXP_TOWER_45) - 2169) < 15);
  for (const key of ['expmall', 'exptowers', 'exproundabout']) assert.ok(LM_MODULES[key]);
});

test('đảo vòng xuyến nằm trong tim đường OSM, không dựng cầu thiếu dữ liệu', () => {
  const roads = ROADS_DT.filter((r) => r.name === 'Vòng xuyến Ngô Quyền');
  assert.ok(roads.length >= 7);
  const distances = roads.flatMap((r) => r.pts.map(([x, z]) => Math.hypot(x - EXP_ROUNDABOUT_CENTER[0], z - EXP_ROUNDABOUT_CENTER[1])));
  assert.ok(Math.min(...distances) > 25);
  assert.ok(Math.max(...distances) < 55);
  assert.ok(EXP_ROUNDABOUT_SITE.every(([x, z]) => Math.hypot(x - EXP_ROUNDABOUT_CENTER[0], z - EXP_ROUNDABOUT_CENTER[1]) < 14.01));
  assert.ok(!BRIDGE_WAYS.some((b) => /Lê Hồng Phong|Nguyễn Văn Linh/.test(b.n || '')));
});

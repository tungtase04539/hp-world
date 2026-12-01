// Đợt 7 phần còn lại — DATA FIX (22/10/2026): rà dư luật A3b (ki-ốt) + A4 (tường/cổng theo ảnh) sau bản gọn, phản biện bản gọn
// D3/D6/D9/D16. Chạy: node --test tests/wave7_rest.test.mjs (gốc repo; không cần trình duyệt).
import test from 'node:test';
import assert from 'node:assert/strict';
import { WallSet, WALL, GATE_MONUMENT } from '../tools/parcels_ev.mjs';
import { RB_META, RB_PARCELS, RB_B64 } from '../js/buildings_real.js';
import { decodeRB, makeFootprintGrid } from '../js/buildings_data.js';

const S = RB_META.stats;

test('W7R-01 WallSet: gợi ý cổng trên ĐOẠN NGẮN của polyline vẫn thành cổng tại đúng điểm tia', () => {
  const W = new WallSet();
  // polyline 2 đoạn cùng khoá: dài 20 m (trục x) rồi rẽ 12 m (trục z); gợi ý nằm trên đoạn ngắn
  W.add(WALL.MASONRY, 1, [0, 0], [20, 0], 'k', null, 1);
  W.add(WALL.MASONRY, 1, [20, 0], [20, 12], 'k', null, 1);
  W.gateHints.push([20.3, 6, 0]);
  const { gates } = W.build(null);
  assert.equal(gates.length, 1);
  assert.ok(Math.hypot(gates[0].x - 20, gates[0].z - 6) < 0.6, JSON.stringify(gates[0]));
  assert.equal(gates[0].ev, true);
});

test('W7R-02 WallSet: 2 gợi ý cách xa trên một dãy = 2 cổng; gợi ý trùng chỗ không chồng cổng', () => {
  const W = new WallSet();
  W.add(WALL.FENCE, 0, [0, 0], [60, 0], 'k', null, 1);
  W.gateHints.push([12, 0.2, 0], [45, -0.3, 0], [46, 0.1, 0]);
  const { gates } = W.build(null);
  assert.equal(gates.length, 2, JSON.stringify(gates));
  for (let i = 0; i < gates.length; i++) for (let j = i + 1; j < gates.length; j++)
    assert.ok(Math.hypot(gates[i].x - gates[j].x, gates[i].z - gates[j].z) >= (gates[i].w + gates[j].w) / 2, 'cổng chồng nhau');
  assert.ok(W.hintStats.placed === 2 && W.hintStats.overlap === 1, JSON.stringify(W.hintStats));
});

test('W7R-03 WallSet: không gợi ý ⇒ luật cũ (dãy ≥ 10 m, 1 cổng giữa đoạn dài nhất, ev = false); dãy 6–10 m không cổng', () => {
  const W = new WallSet();
  W.add(WALL.MASONRY, 1, [0, 0], [30, 0], 'a', null, 1);
  W.add(WALL.MASONRY, 1, [0, 50], [8, 50], 'b', null, 1);
  const { gates } = W.build(null);
  assert.equal(gates.length, 1);
  assert.ok(Math.abs(gates[0].x - 15) < 0.01 && gates[0].ev === false);
});

test('W7R-04 RB_PARCELS: cổng trang trọng ⇒ có bằng chứng ảnh (ev = 1); cổng không chồng nhau; có ≥ 1 cổng trang trọng', () => {
  const G = RB_PARCELS.gates;
  for (const g of G) if (g[4] === GATE_MONUMENT) assert.equal(g[6], 1, 'cổng kiểu 4 không có bằng chứng ' + JSON.stringify(g));
  assert.ok(G.some((g) => g[4] === GATE_MONUMENT), 'mất hết cổng trang trọng');
  for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
    const d = Math.hypot(G[i][0] - G[j][0], G[i][1] - G[j][1]);
    assert.ok(d >= (G[i][3] + G[j][3]) / 2 - 0.05, 'cổng chồng ' + JSON.stringify([G[i], G[j]]));
  }
  // pano_078 h225/h270: hiên cột nhà văn hoá SAU hàng rào (ghi chú NHÀ 'monumental … columns') — không dựng cổng portal
  assert.ok(!G.some((g) => g[4] === GATE_MONUMENT && Math.hypot(g[0] + 229.6, g[1] + 840.6) < 15), 'cổng trang trọng bịa pano_078');
  assert.ok(S.parcels && S.parcels.hints && S.parcels.hints.placed > 0, 'thống kê gợi ý cổng');
});

test('W7R-05 ki-ốt không ảnh không áp lên nhà có mặt phố (pano_007 h315: nhà ống 2 T dãy Quang Trung)', () => {
  const D = decodeRB(RB_B64); D.dead = new Uint8Array(D.nB);
  const G = makeFootprintGrid(D);
  const b = G.at(-617.9, 172.1);
  assert.ok(b >= 0, 'không thấy nhà tại (−617,9; 172,1)');
  assert.ok(D.floors[b] >= 2, 'nhà ống mặt phố bị hạ thành ki-ốt ' + D.floors[b] + ' T');
  // luật vẫn chạy (nhà nhỏ trong sân/ngõ) — không vô nghĩa (phản biện D16)
  assert.ok(S.kiosk_tiny >= 50 && S.kiosk_tiny <= 300, 'kiosk_tiny ' + S.kiosk_tiny);
  assert.ok(S.real_veto >= 1, 'phủ quyết nhà thật không còn chạy');
});

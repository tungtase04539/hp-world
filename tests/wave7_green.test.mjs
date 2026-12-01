// Đợt 7 phần còn lại — FIXER w7rint vòng 1 (22/10/2026): luật cây sát camera (bằng chứng âm view giữa khung) + bụi/chậu (mỗi bụi
// thật một lần, hàng rào là thuộc tính NHÓM). Chạy: node --test tests/wave7_green.test.mjs (gốc repo; không cần trình duyệt).
import test from 'node:test';
import assert from 'node:assert/strict';
import { evNearTreeOk, evShrubGroups, NEAR_CAM } from '../js/viewev.js';
import { VIEW_TREES, VIEW_TREES_STRIDE as TS } from '../js/view_evidence.js';

test('WG-01 bằng chứng âm: view giữa khung không có cây gần ⇒ cấm (pano_251 θ +9° h270; chỉ h315 ở mép θ −35,7° thấy)', () => {
  const r = evNearTreeOk(-46, -25.4, 6);
  assert.equal(r.ok, false);
  assert.equal(r.why, 'photo-neg');
  assert.equal(NEAR_CAM.NEG, 24);
});

test('WG-02 cây gần CÓ THẬT vẫn trồng được (pano_121 h135 giữa khung có nhóm 2 cây lớn; 189 h000 nhóm phủ gốc dù hẹp)', () => {
  assert.equal(evNearTreeOk(-831, 157, 6).ok, true);
  assert.equal(evNearTreeOk(-495.4, 879.6, 6).ok, true);
});

test('WG-03 mỗi nhóm bụi thật một lần trong một camera: không còn 2 nhóm view khác nhau cùng camera trùng phương ±6°', () => {
  const byCam = new Map();
  const n = evShrubGroups((g) => { let a = byCam.get(g.cam); if (!a) byCam.set(g.cam, (a = [])); a.push(g); });
  assert.ok(n > 1000 && evShrubGroups.dup > 200, `n ${n} dup ${evShrubGroups.dup}`);
  const dAng = (a, b) => ((a - b + 540) % 360) - 180;
  for (const [, a] of byCam) for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
    if (a[i].v === a[j].v) continue;
    const bi = a[i].H + (a[i].t0 + a[i].t1) / 2, bj = a[j].H + (a[j].t0 + a[j].t1) / 2;
    assert.ok(Math.abs(dAng(bi, bj)) > 6, `trùng phương ${bi} ${bj}`);
  }
});

test('WG-04 hàng rào là thuộc tính NHÓM: chỉ nhóm bụi/chậu mang cờ (+4), đủ rộng (≥ 6°), và không phải mọi nhóm của view', () => {
  let hedge = 0, shrub = 0;
  for (let o = 0; o < VIEW_TREES.length; o += TS) {
    const cv = VIEW_TREES[o + 7];
    if (cv & 4) { hedge++; assert.equal(VIEW_TREES[o + 6], 8, 'cờ hàng rào chỉ trên nhóm shrub_potted'); assert.ok(VIEW_TREES[o + 2] - VIEW_TREES[o + 1] >= 60); }
    if (VIEW_TREES[o + 6] === 8) shrub++;
    assert.ok((cv & 3) <= 2);
  }
  assert.ok(hedge > 100 && hedge < shrub / 3, `hedge ${hedge} / shrub ${shrub}`);
});

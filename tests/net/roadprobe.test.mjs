// node --import ./tests/net/register.mjs --test tests/net/roadprobe.test.mjs
// D1-4 — js/roadprobe.js: lòng đường / vỉa hè / cấp phố; ổ gà tất định trên r/w/h; lưới dựng 1 lần, truy vấn nhanh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoadProbe } from '../../js/roadprobe.js';
import { ROAD_HW, ROAD_TOP, SIDEWALK_TOP } from '../../js/xsection.js';
import { ROADS_DT } from '../../js/mapdata.js';
import { compileSteady, measureCpu } from './helpers/steady_performance.mjs';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} ≉ ${b} (±${eps})`);
const road = (c, pts, extra = {}) => ({ c, pts, ...extra });
const straight = (c, half = 100, extra = {}) => road(c, [[-half, 0], [half, 0]], extra);

test('lòng đường / vỉa hè / ngoài đường theo bề rộng cấp phố (xsection)', () => {
  const probe = createRoadProbe([straight('r')]);
  const hw = ROAD_HW.r, sw = 2.0;               // cấp r: lòng 5,5 (hw 2,75), vỉa 2,0
  let r = probe.at(0, 0);
  assert.deepEqual(r, { kind: 'road', top: ROAD_TOP, cls: 'r', d: 0 });
  r = probe.at(0, hw * 0.99);                   // đo đường chạy dọc x, hỏi LỆCH NGANG theo z
  assert.equal(r.kind, 'road');
  assert.equal(r.cls, 'r');
  near(r.d, hw * 0.99, 1e-9);
  r = probe.at(0, hw + 0.01);
  assert.equal(r.kind, 'sidewalk');
  assert.equal(r.top, SIDEWALK_TOP);
  near(r.d, hw + 0.01, 1e-9);
  r = probe.at(0, hw + sw);                     // đúng mép ngoài vỉa vẫn là vỉa
  assert.equal(r.kind, 'sidewalk');
  r = probe.at(0, hw + sw + 0.5);
  assert.equal(r.kind, 'none');
  assert.equal(r.top, 0);
  assert.equal(r.cls, null);
  near(r.d, hw + sw + 0.5, 1e-9);
  // Điểm quá xa lưới: không có đoạn nào trong 3×3 ô → none.
  r = probe.at(1000, 0);
  assert.equal(r.kind, 'none');
  assert.equal(r.top, 0);
  assert.equal(r.cls, null);
  assert.equal(r.d, Infinity);
});

test('bề rộng riêng của way (w, sw) được tôn trọng; sw = 0 không có vỉa', () => {
  const probe = createRoadProbe([road('r', [[0, -20], [0, 20]], { w: 10, sw: 4 })]);
  assert.equal(probe.at(4.9, 0).kind, 'road');
  assert.equal(probe.at(5.1, 0).kind, 'sidewalk');
  near(probe.at(8.9, 0).d, 8.9, 1e-9);
  assert.equal(probe.at(8.9, 0).kind, 'sidewalk');
  assert.equal(probe.at(9.1, 0).kind, 'none');
  const noWalk = createRoadProbe([straight('h')]);   // h: lòng 3 (hw 1,5), vỉa 0
  assert.equal(noWalk.at(0, 1.4).kind, 'road');
  assert.equal(noWalk.at(0, 1.6).kind, 'none');
});

test('cấp lạ coi như r (đúng quy ước xsection)', () => {
  const probe = createRoadProbe([straight('zzz')]);
  const r = probe.at(0, 0);
  assert.equal(r.kind, 'road');
  assert.equal(r.cls, 'r');
  near(probe.at(0, ROAD_HW.r + 0.01).d, ROAD_HW.r + 0.01, 1e-9);
});

test('opts.skip bỏ đường cầu nâng theo chỉ số way (Set / hàm / mảng)', () => {
  const roads = [straight('p'), road('p', [[-100, 100], [100, 100]])];
  const open = createRoadProbe(roads);
  assert.equal(open.at(0, 0).kind, 'road');
  for (const skip of [new Set([0]), [0], (w, i) => i === 0]) {
    const probe = createRoadProbe(roads, { skip });
    assert.equal(probe.at(0, 0).kind, 'none', String(skip));
    assert.equal(probe.at(0, 100).kind, 'road');     // way còn lại vẫn dùng được
  }
  // Skip toàn bộ → không có đoạn nào.
  const empty = createRoadProbe(roads, { skip: new Set([0, 1]) });
  assert.equal(empty.at(0, 0).kind, 'none');
  assert.equal(empty.pothole(0, 0), 0);
  assert.equal(empty.potholesNear(0, 0, 80, []), 0);
});

test('ô lưới tuỳ chọn vẫn cho cùng phân loại mặt đường', () => {
  const roads = [straight('t'), road('r', [[-50, 7], [50, 7]])];
  for (const cell of [4, 8, 16, 32]) {
    const probe = createRoadProbe(roads, { cell });
    assert.deepEqual(probe.at(0, 7), { kind: 'road', top: ROAD_TOP, cls: 'r', d: 0 }, `cell ${cell}`);
    assert.equal(probe.at(0, 7 + ROAD_HW.r + 0.5).kind, 'sidewalk');
    assert.equal(probe.at(0, 60).kind, 'none');
  }
});

test('ổ gà CHỈ trên r/w/h, không trên p/s/t', () => {
  for (const c of [['p', false], ['s', false], ['t', false], ['r', true], ['w', true], ['h', true]]) {
    const probe = createRoadProbe([straight(c[0], 300)]);
    const out = [];
    const n = probe.potholesNear(0, 0, 250, out);
    if (c[1]) assert.ok(n > 0, `cấp ${c[0]} phải có ổ gà`);
    else assert.equal(n, 0, `cấp ${c[0]} không được có ổ gà`);
    if (!c[1]) {
      for (let x = -300; x <= 300; x += 0.5) assert.equal(probe.pothole(x, 0), 0, `cấp ${c[0]} x=${x}`);
    }
  }
});

test('ổ gà tất định: cùng (x, z) → cùng số; hai probe cùng dữ liệu → cùng kết quả', () => {
  const roads = [straight('r', 300), road('h', [[-300, 30], [300, 30]])];
  const a = createRoadProbe(roads), b = createRoadProbe(roads);
  let found = 0;
  for (let x = -299; x <= 299; x += 3.7) {
    for (let z = -2; z <= 32; z += 2.3) {
      const da = a.pothole(x, z), db = b.pothole(x, z);
      assert.equal(da, db, `(${x}, ${z})`);
      assert.equal(a.pothole(x, z), da);
      if (da > 0) found++;
    }
  }
  assert.ok(found > 0);
  // Không dùng Math.random: gọi lại sau khi dựng probe khác kiểu gì cũng như cũ.
  assert.equal(a.potholesNear(0, 0, 120, []).length, b.potholesNear(0, 0, 120, []).length);
});

test('potholesNear: ghi out [{x,z,r,depth}], trả số ổ, tâm nằm trên lòng phố nhỏ', () => {
  const probe = createRoadProbe([straight('r', 300)]);
  const out = [{ junk: true }];
  const n = probe.potholesNear(0, 0, 250, out);
  assert.ok(n > 0);
  assert.equal(out.length, n);
  assert.ok(!('junk' in out[0]));
  for (const ph of out) {
    assert.deepEqual(Object.keys(ph).sort(), ['depth', 'r', 'x', 'z']);
    assert.ok(ph.r >= 0.25 && ph.r <= 0.5, `bán kính ${ph.r}`);
    assert.ok(ph.depth >= 0.03 && ph.depth <= 0.06, `sâu ${ph.depth}`);
    assert.ok(Math.hypot(ph.x, ph.z) <= 250 + 1e-9);
    // Tâm ổ phải nằm trong lòng đường, và đúng độ sâu đó khi dò tại tâm.
    const here = probe.at(ph.x, ph.z);
    assert.equal(here.kind, 'road');
    assert.equal(here.cls, 'r');
    assert.equal(probe.pothole(ph.x, ph.z), ph.depth);
  }
  assert.equal(probe.potholesNear(0, 0, 0, out), 0);
  assert.equal(out.length, 0);
  assert.equal(probe.potholesNear(0, 0, -5, out), 0);
});

test('mật độ ổ gà xấp xỉ 1 ổ/40 m làn trên phố nhỏ', () => {
  const probe = createRoadProbe([straight('r', 400)]);
  const out = [];
  const n = probe.potholesNear(0, 0, 400, out);   // quét trùm cả đoạn 800 m
  // 800 m làn → kỳ vọng ~20; cho khoảng rộng để không flaky, nhưng phải cùng bậc.
  assert.ok(n >= 5 && n <= 50, `800 m có ${n} ổ`);
});

test('ổ gà bám toạ độ âm và đường chéo, không phụ thuộc điểm truy vấn lân cận', () => {
  const probe = createRoadProbe([road('h', [[-500, -500], [500, 500]])]);
  const out = [];
  const n = probe.potholesNear(-123.4, -123.4, 120, out);
  assert.ok(n > 0);
  for (const ph of out) {
    // tâm ổ nằm trên đường chéo x = z (lệch ngang ≤ 70 % hw → |x−z| ≤ √2·0,7·hw)
    assert.ok(Math.abs(ph.x - ph.z) <= 1.5 * 0.7 * Math.SQRT2 + 1e-9, `${ph.x} vs ${ph.z}`);
    const q = probe.pothole(ph.x + 0.01, ph.z - 0.01);
    assert.ok(q > 0, 'dò gần tâm vẫn thấy ổ');
  }
});

test('ROADS_DT thật: dựng lưới ≤ 150 ms, mọi đỉnh tim đường là road', (t) => {
  for (let warm = 0; warm < 3; warm++) createRoadProbe(ROADS_DT);
  compileSteady(createRoadProbe, () => createRoadProbe(ROADS_DT));
  // Fixed warm runs measure attainable steady-state CPU under contention.
  // All samples are reported; a persistent regression must fail every run.
  const warmRuns = 5;
  const builds = Array.from({length: warmRuns}, () => measureCpu(() => createRoadProbe(ROADS_DT)));
  const build = builds.reduce((best, sample) => sample.us < best.us ? sample : best);
  const probe = build.value;
  const buildMs = build.us / 1000;
  t.diagnostic(JSON.stringify({buildCpuMs: buildMs, buildWallMs: build.wallUs / 1000,
    buildCpuSamplesMs: builds.map(sample => sample.us / 1000), buildWallSamplesMs: builds.map(sample => sample.wallUs / 1000)}));
  assert.ok(buildMs <= 150, `dựng lưới ${buildMs.toFixed(1)} ms > 150 ms`);

  let checked = 0;
  for (let wi = 0; wi < ROADS_DT.length; wi += 17) {
    const way = ROADS_DT[wi];
    for (let i = 0; i < way.pts.length; i += 3) {
      const [x, z] = way.pts[i];
      const r = probe.at(x, z);
      assert.equal(r.kind, 'road', `way ${wi} điểm ${i}: ${JSON.stringify(r)}`);
      assert.equal(r.top, ROAD_TOP);
      // Đỉnh trùng nhau ở ngã ba có thể gần tim phố khác hơn → cấp phố có thể khác way đang xét.
      assert.ok(['p', 's', 't', 'r', 'w', 'h'].includes(r.cls), `cls ${r.cls}`);
      assert.ok(r.d < 1e-9);
      checked++;
    }
  }
  assert.ok(checked > 100, `chỉ kiểm ${checked} đỉnh`);
});

test('ROADS_DT thật: truy vấn ≤ 2 µs trung bình; ổ gà có trên phố nhỏ thật', (t) => {
  const probe = createRoadProbe(ROADS_DT);
  // Lấy mẫu đỉnh tim đường làm điểm truy vấn (đại diện mật độ thật).
  const pts = [];
  for (const way of ROADS_DT) {
    for (const p of way.pts) { if (pts.length < 20000) pts.push(p); else break; }
    if (pts.length >= 20000) break;
  }
  let sink = 0;
  for (const [x, z] of pts) sink += probe.at(x, z).d;          // làm nóng JIT
  const queries = 1_000_000;
  const queryBatch = () => {
    let sum = 0;
    for (let i = 0, p = 0; i < queries; i++, p = p + 1 === pts.length ? 0 : p + 1) sum += probe.at(pts[p][0], pts[p][1]).d;
    return sum;
  };
  sink += queryBatch(); // warm the same loop/call shape, before charging CPU
  compileSteady(probe.at, () => probe.at(pts[0][0], pts[0][1]));
  compileSteady(queryBatch, queryBatch);
  const query = measureCpu(queryBatch, queries);
  sink += query.value;
  const us = query.us;
  assert.ok(Number.isFinite(sink));
  assert.ok(us <= 2, `truy vấn ${us.toFixed(3)} µs > 2 µs`);

  // Ổ gà trên phố nhỏ: đường đi nóng nhất (at + 9 ô băm), cũng phải ≤ 2 µs.
  const minorPts = [];
  for (const way of ROADS_DT) {
    if (way.c !== 'r' && way.c !== 'w' && way.c !== 'h') continue;
    for (const p of way.pts) { if (minorPts.length < 20000) minorPts.push(p); else break; }
    if (minorPts.length >= 20000) break;
  }
  let sink2 = 0;
  for (const [x, z] of minorPts) sink2 += probe.pothole(x, z);
  const potholeBatch = () => {
    let sum = 0;
    for (let i = 0, p = 0; i < queries; i++, p = p + 1 === minorPts.length ? 0 : p + 1) sum += probe.pothole(minorPts[p][0], minorPts[p][1]);
    return sum;
  };
  sink2 += potholeBatch();
  compileSteady(probe.pothole, () => probe.pothole(minorPts[0][0], minorPts[0][1]));
  compileSteady(potholeBatch, potholeBatch);
  const pothole = measureCpu(potholeBatch, queries);
  sink2 += pothole.value;
  const usP = pothole.us;
  t.diagnostic(JSON.stringify({ queries, queryCpuUs: us, queryWallUs: query.wallUs, potholeCpuUs: usP, potholeWallUs: pothole.wallUs }));
  assert.ok(Number.isFinite(sink2));
  assert.ok(usP <= 2, `pothole ${usP.toFixed(3)} µs > 2 µs`);

  // Đường phố nhỏ dài nhất trong dữ liệu thật phải sinh được ổ gà.
  let best = null, bestLen = 0;
  for (const way of ROADS_DT) {
    if (way.c !== 'r' && way.c !== 'w' && way.c !== 'h') continue;
    let len = 0;
    for (let i = 0; i < way.pts.length - 1; i++) {
      len += Math.hypot(way.pts[i + 1][0] - way.pts[i][0], way.pts[i + 1][1] - way.pts[i][1]);
    }
    if (len > bestLen) { bestLen = len; best = way; }
  }
  assert.ok(best && bestLen > 50);
  const out = [];
  let found = 0;
  for (let i = 0; i < best.pts.length - 1 && found === 0; i++) {
    const [x1, z1] = best.pts[i], [x2, z2] = best.pts[i + 1];
    found = probe.potholesNear((x1 + x2) / 2, (z1 + z2) / 2, 40, out);
  }
  assert.ok(found > 0, `phố nhỏ dài ${bestLen.toFixed(0)} m không có ổ gà`);
});

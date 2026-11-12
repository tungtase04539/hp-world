await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const fixture = JSON.parse(readFileSync(new URL('./fixtures/sc02/schools.json', import.meta.url)));
const planURL = new URL('../../js/schools/plan.js', import.meta.url);
const stylesURL = new URL('../../js/schools/styles.js', import.meta.url);
async function ownImport(url) {
  try { return await import(url.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return {};
    throw error;
  }
}
const mod = await ownImport(planURL), styles = await ownImport(stylesURL);
const L = fixture.schools.find(s => s.id === 'fixture_l');
const points = ring => Array.from({ length: ring.length / 2 }, (_, i) => ring.slice(i * 2, i * 2 + 2));
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function area(ring) {
  const p = points(ring);
  return p.reduce((sum, a, i) => { const b = p[(i + 1) % p.length]; return sum + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
}
function project(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return [a[0] + t * dx, a[1] + t * dz];
}
const distance = (p, a, b) => { const q = project(p, a, b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
function edgeDistance(p, ring) {
  const r = points(ring);
  return Math.min(...r.map((a, i) => distance(p, a, r[(i + 1) % r.length])));
}
function inside(p, ring) {
  let yes = false;
  const r = points(ring);
  if (edgeDistance(p, ring) < 1e-8) return true;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
function samples(ring, step = .25) {
  const r = points(ring), result = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let j = 0; j <= n; j++) result.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
  }
  return result;
}
function minMargin(blocks, poly) {
  return Math.min(...blocks.flatMap(b => samples(b.ring).map(p => inside(p, poly) ? edgeDistance(p, poly) : -edgeDistance(p, poly))));
}
function crosses(a, b, c, d) {
  return cross(a, b, c) * cross(a, b, d) < -1e-8 && cross(c, d, a) * cross(c, d, b) < -1e-8;
}
function disjoint(a, b) {
  const A = points(a), B = points(b);
  return !A.some(p => inside(p, b)) && !B.some(p => inside(p, a)) &&
    !A.some((p, i) => B.some((q, j) => crosses(p, A[(i + 1) % A.length], q, B[(j + 1) % B.length])));
}
function separation(a, b) {
  if (!disjoint(a, b)) return 0;
  return Math.min(...points(a).map(p => edgeDistance(p, b)), ...points(b).map(p => edgeDistance(p, a)));
}
const inYard = (p, yard) => yard && inside(p, yard.ring) && !yard.holes.some(h => inside(p, h));
const structural = r => ({ ...r, trees: [], fence: r.fence.map(({ post, ...f }) => f), colliders: r.colliders.filter(c => c.k !== 'tree') });
function numbers(value) {
  if (typeof value === 'number') { assert.ok(Number.isFinite(value)); assert.ok(Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'two decimal output: ' + value); }
  else if (value && typeof value === 'object') for (const v of Object.values(value)) numbers(v);
}
function hit(p, c, radius = .45) {
  return c.t === 'c' ? Math.hypot(p[0] - c.x, p[1] - c.z) < radius + c.r - 1e-8 : inside(p, c.ring) || edgeDistance(p, c.ring) < radius;
}

test('SC02 auto-plan builds wings inside the L campus', () => {
  const r = mod.plan ? mod.plan(L, 3) : { blocks: [] };
  const m = minMargin(r.blocks, L.poly);
  assert.ok(r.blocks.length >= 1 && m >= .5, 'SC02 L wings ' + r.blocks.length + ' margin ' + m);
});

for (const school of fixture.schools) test('SC02 geometry and tiers ' + school.id, async () => {
  assert.equal(mod.checkSchool(school), school);
  const before = JSON.stringify(school), results = [0, 1, 2, 3].map(t => mod.plan(school, t));
  const fresh = await import(planURL.href + '?repeat=' + school.id);
  const style = styles.styleFor(school.lv);
  for (let tier = 0; tier < 4; tier++) {
    const r = results[tier];
    assert.deepEqual(Object.keys(r).sort(), ['id', 'lv', 'synth', 'blocks', 'fence', 'gate', 'yard', 'flag', 'trees', 'colliders'].sort());
    assert.equal(r.id, school.id); assert.equal(r.lv, school.lv); assert.equal(r.synth, school.synth);
    assert.equal(r.gate.x, Math.round(school.gate.x * 100) / 100); assert.equal(r.gate.z, Math.round(school.gate.z * 100) / 100);
    assert.equal(r.gate.h, style.gate.h); assert.equal(r.gate.kind, style.gate.kind);
    const roadPoint = project([r.gate.x, r.gate.z], ...school.road), roadVector = [roadPoint[0] - r.gate.x, roadPoint[1] - r.gate.z];
    assert.ok((Math.sin(r.gate.th) * roadVector[0] + Math.cos(r.gate.th) * roadVector[1]) / Math.hypot(...roadVector) >= .7, 'gate faces its road');
    assert.ok(minMargin(r.blocks, school.poly) >= .5, 'block parcel margin');
    for (const [i, b] of r.blocks.entries()) {
      assert.ok(area(b.ring) > 0); assert.ok(['osm', 'plan'].includes(b.src));
      if (b.src === 'plan') {
        assert.equal(b.ring.length, 8);
        const p = points(b.ring), side = p.map((v, i) => Math.hypot(v[0] - p[(i + 1) % 4][0], v[1] - p[(i + 1) % 4][1])).sort((a, b) => a - b);
        assert.ok(Math.abs(side[0] - style.wingDepth) < .015 && Math.abs(side[1] - style.wingDepth) < .015, 'planned wing depth');
        assert.ok(side[2] >= (school.lv === 'mn' ? 8 : 10) - .015, 'planned wing minimum length');
        assert.ok(r.blocks.filter(b => b.src === 'plan').length <= 3);
      }
      assert.ok(b.fl >= style.floors[0] && b.fl <= style.floors[1]);
      assert.equal(b.h, Math.round(b.fl * style.storeyH * 100) / 100); assert.deepEqual(b.roof, style.roof);
      for (const p of samples(b.ring)) for (const seg of school.roads) assert.ok(distance(p, seg.slice(0, 2), seg.slice(2, 4)) >= seg[4] + .3 - 1e-6, 'block street margin');
      assert.ok(!inside([r.flag.x, r.flag.z], b.ring) && edgeDistance([r.flag.x, r.flag.z], b.ring) >= 3, 'flag block clearance');
      for (const other of r.blocks.slice(i + 1)) assert.ok(separation(b.ring, other.ring) >= .5 - 1e-6, 'separate blocks');
      assert.ok(r.colliders.some(c => c.t === 's' && c.k === 'block' && JSON.stringify(c.ring) === JSON.stringify(b.ring) && c.h === b.h));
    }
    if (school.synth === 2) { assert.equal(r.yard, null); assert.deepEqual(r.blocks, []); assert.deepEqual(r.fence, []); }
    else {
      assert.ok(area(r.yard.ring) > 0); assert.ok(r.yard.frac >= .15 && r.yard.frac <= 1);
      assert.ok(Math.abs(r.yard.area - (area(r.yard.ring) - r.blocks.reduce((s, b) => s + area(b.ring), 0))) <= .011);
      assert.equal(r.yard.frac, Math.round(r.yard.area / area(school.poly) * 100) / 100);
      assert.deepEqual(r.yard.holes, r.blocks.map(b => b.ring));
      assert.ok(inYard([r.gate.x - Math.sin(r.gate.th) * 3, r.gate.z - Math.cos(r.gate.th) * 3], r.yard), 'yard gate approach');
      assert.ok(inYard([r.flag.x, r.flag.z], r.yard), 'flag in yard');
    }
    assert.equal(r.flag.h, school.lv === 'mn' ? 6 : 9);
    assert.equal(typeof r.flag.moved, 'boolean');
    assert.equal(r.colliders.filter(c => c.k === 'gate').length, 2);
    assert.equal(r.colliders.filter(c => c.k === 'flag').length, 1);
    for (let along = -3; along <= 3; along += .1) for (const side of [-.6, 0, .6]) {
      const p = [r.gate.x + Math.sin(r.gate.th) * along + Math.cos(r.gate.th) * side, r.gate.z + Math.cos(r.gate.th) * along - Math.sin(r.gate.th) * side];
      assert.ok(!r.colliders.some(c => hit(p, c)), 'clear gate access: ' + JSON.stringify(p));
    }
    for (const f of r.fence) {
      assert.equal(f.post, [0, 0, 3, 2.5][tier]); assert.equal(f.kind, style.fence.kind); assert.equal(f.h, style.fence.h);
      const length = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
      assert.ok(length > 0);
      const centres = r.colliders.filter(c => c.k === 'fence' && distance([c.x, c.z], f.a, f.b) < .008)
        .map(c => { assert.equal(c.t, 'c'); assert.equal(c.r, .3); return Math.hypot(c.x - f.a[0], c.z - f.a[1]); }).sort((a, b) => a - b);
      assert.ok(centres.length && centres[0] <= .3 && length - centres.at(-1) <= .3, 'fence end coverage');
      for (let i = 1; i < centres.length; i++) assert.ok(centres[i] - centres[i - 1] <= 1.2 + 1e-6, 'fence circle spacing');
      for (let j = 0; j <= Math.ceil(length / .1); j++) {
        const p = f.a.map((v, i) => v + (f.b[i] - v) * j / Math.ceil(length / .1));
        assert.ok(Math.hypot(p[0] - r.gate.x, p[1] - r.gate.z) >= school.gate.w / 2, 'fence gate gap');
        for (const seg of school.roads) assert.ok(distance(p, seg.slice(0, 2), seg.slice(2, 4)) >= seg[4] + .3 - 1e-6, 'fence street margin');
      }
    }
    const totalFence = r.fence.reduce((s, f) => s + Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), 0);
    assert.ok(r.colliders.filter(c => c.k === 'fence').length <= totalFence / 1.1 + 2 * r.fence.length, 'linear fence collider budget');
    assert.ok(r.trees.length <= [0, 3, 6, 8][tier]);
    assert.deepEqual(r.trees, results[3].trees.slice(0, r.trees.length));
    assert.equal(r.colliders.filter(c => c.k === 'tree').length, r.trees.length);
    for (const tree of r.trees) {
      const p = [tree.x, tree.z];
      assert.equal(tree.r, .4); assert.ok(inYard(p, r.yard));
      assert.ok(edgeDistance(p, r.yard.ring) >= 2);
      assert.ok(Math.hypot(tree.x - r.flag.x, tree.z - r.flag.z) >= 2);
      for (const b of r.blocks) assert.ok(edgeDistance(p, b.ring) >= 2 && !inside(p, b.ring));
      for (const f of r.fence) assert.ok(distance(p, f.a, f.b) >= 2);
      for (const seg of school.roads) assert.ok(distance(p, seg.slice(0, 2), seg.slice(2, 4)) >= seg[4] + .3);
      const dx = tree.x - r.gate.x, dz = tree.z - r.gate.z, along = -dx * Math.sin(r.gate.th) - dz * Math.cos(r.gate.th), lateral = dx * Math.cos(r.gate.th) - dz * Math.sin(r.gate.th);
      const end = -(r.flag.x - r.gate.x) * Math.sin(r.gate.th) - (r.flag.z - r.gate.z) * Math.cos(r.gate.th) + 3;
      assert.ok(Math.abs(lateral) >= (r.gate.w + 2) / 2 || along < 0 || along > end, 'tree outside gate approach');
      assert.ok(r.colliders.some(c => c.k === 'tree' && c.x === tree.x && c.z === tree.z && c.r === .4));
    }
    assert.deepEqual(structural(r), structural(results[0]), 'tier invariant structures');
    numbers(r);
    assert.equal(JSON.stringify(r), JSON.stringify(mod.plan(school, tier)), 'repeat call');
    assert.equal(JSON.stringify(r), JSON.stringify(fresh.plan(school, tier)), 'fresh module');
  }
  assert.equal(JSON.stringify(school), before, 'input is unchanged');
});

test('SC02 validates schema, rings, finite numbers and tier field paths', () => {
  for (const row of fixture.broken) {
    const school = structuredClone(row.school);
    if (row.nonFinite === 'NaN') school.gate.x = NaN;
    assert.throws(() => mod.checkSchool(school), error => error instanceof TypeError && error.message.includes(row.field), row.field);
    assert.throws(() => mod.plan(school, 3), TypeError);
  }
  for (const tier of [4, 1.5, '3', -1, NaN, Infinity, null, undefined]) {
    assert.throws(() => mod.checkTier(tier), TypeError); assert.throws(() => mod.plan(L, tier), TypeError);
  }
  for (const tier of [0, 1, 2, 3]) assert.equal(mod.checkTier(tier), tier);
  for (const school of [null, [], {}, { ...L, road: [[0, 0], [0, Infinity]] }]) assert.throws(() => mod.checkSchool(school), TypeError);
  for (const poly of [[0, 0, 10, 0, 5, 0, 10, 10, 0, 10], [0, 0, 10, 0, 10, 10, 0, 10, 0, 0]]) assert.throws(() => mod.checkSchool({ ...L, poly }), TypeError);
  for (const [field, mutate] of [
    ['poly[1]', s => { delete s.poly[1]; }],
    ['road[0][1]', s => { delete s.road[0][1]; }],
    ['blocks[0]', s => { s.blocks = Array(1); }],
    ['roads[0]', s => { delete s.roads[0]; }],
    ['roads[0][2]', s => { delete s.roads[0][2]; }],
  ]) {
    const s = structuredClone(L); mutate(s);
    assert.throws(() => mod.checkSchool(s), error => error instanceof TypeError && error.message.includes(field), 'sparse ' + field);
  }
});

test('SC02 OSM fitting, dropped blocks, floors and displaced flag', () => {
  const s = structuredClone(fixture.schools.find(s => s.id === 'fixture_far'));
  s.blocks = [{ ring: [-3, 30, 63, 30, 63, 48, -3, 48], fl: 99 }];
  let r = mod.plan(s, 3);
  assert.equal(r.blocks[0].src, 'osm'); assert.ok(area(r.blocks[0].ring) < area(s.blocks[0].ring)); assert.equal(r.blocks[0].fl, 4);
  s.blocks = [{ ring: [-500, -500, 500, -500, 500, 500, -500, 500], fl: 0 }];
  r = mod.plan(s, 3); assert.ok(r.blocks.every(b => b.src === 'plan'));
  s.blocks = [{ ring: [5, 7, 20, 7, 20, 20, 5, 20], fl: 1 }]; s.flag = { x: 10, z: 10 };
  r = mod.plan(s, 3); assert.equal(r.flag.moved, true); assert.ok(inYard([r.flag.x, r.flag.z], r.yard));
  for (const b of r.blocks) assert.ok(edgeDistance([r.flag.x, r.flag.z], b.ring) >= 3);
  s.blocks = []; s.flag = { x: -100, z: -100 };
  r = mod.plan(s, 3); assert.equal(r.flag.moved, true); assert.ok(inYard([r.flag.x, r.flag.z], r.yard));
  const dx = r.flag.x - r.gate.x, dz = r.flag.z - r.gate.z;
  const along = -dx * Math.sin(r.gate.th) - dz * Math.cos(r.gate.th), lateral = Math.abs(dx * Math.cos(r.gate.th) - dz * Math.sin(r.gate.th));
  assert.ok(along >= 6 - .01 && along <= 12 + .01 && [0, 2, 4].some(v => Math.abs(lateral - v) < .01), 'flag uses the prescribed relocation candidates');
  s.blocks = [{ ring: [26, 10, 34, 10, 34, 18, 26, 18], fl: 3 }]; s.flag = { x: 30, z: 12 };
  r = mod.plan(s, 3);
  assert.equal(r.blocks.length, 1); assert.equal(r.blocks[0].src, 'osm', 'retain an existing block across the flag axis');
  assert.deepEqual(r.blocks[0].ring, s.blocks[0].ring, 'an already fitting OSM block is unchanged');
  assert.equal(r.flag.moved, true); assert.ok(inYard([r.flag.x, r.flag.z], r.yard));
  assert.ok(edgeDistance([r.flag.x, r.flag.z], r.blocks[0].ring) >= 3);
});

test('SC02 rotated parcels and a crossing road retain safe usable components', () => {
  for (const angle of [.31, 1.07, 2.43]) {
    const c = Math.cos(angle), sn = Math.sin(angle), rotate = ([x, z]) => [c * x - sn * z + 731.23, sn * x + c * z - 497.61];
    const s = structuredClone(L);
    s.poly = points(s.poly).map(rotate).flat(); s.road = s.road.map(rotate);
    s.roads = s.roads.map(seg => [...rotate(seg.slice(0, 2)), ...rotate(seg.slice(2, 4)), ...seg.slice(4)]);
    [s.gate.x, s.gate.z] = rotate([s.gate.x, s.gate.z]); s.gate.th -= angle;
    [s.flag.x, s.flag.z] = rotate([s.flag.x, s.flag.z]);
    const r = mod.plan(s, 3);
    assert.ok(r.blocks.length > 0); assert.ok(minMargin(r.blocks, s.poly) >= .5); assert.ok(r.yard.frac >= .15);
    assert.ok(inYard([r.flag.x, r.flag.z], r.yard));
    for (const b of r.blocks) assert.ok(!inside([r.flag.x, r.flag.z], b.ring) && edgeDistance([r.flag.x, r.flag.z], b.ring) >= 3);
    for (const f of r.fence) for (const p of samples([...f.a, ...f.b], .1)) for (const seg of s.roads) assert.ok(distance(p, seg.slice(0, 2), seg.slice(2, 4)) >= seg[4] + .3 - 1e-6);
  }
  const s = structuredClone(fixture.schools.find(s => s.id === 'fixture_far'));
  s.roads.push([-10, 27, 70, 27, 4.75, 2]);
  const r = mod.plan(s, 3);
  assert.ok(r.yard.frac >= .15);
  assert.ok(inYard([r.gate.x, r.gate.z + 3], r.yard));
  for (const p of samples(r.yard.ring)) for (const seg of s.roads) assert.ok(distance(p, seg.slice(0, 2), seg.slice(2, 4)) >= seg[4] + .3 - 1e-6, 'usable ring excludes road');
  for (const b of r.blocks) assert.ok(samples(b.ring).every(p => inYard(p, { ...r.yard, holes: [] })));
});

test('SC02 seeded choices vary and every tree avoids the approach corridor', () => {
  const s = structuredClone(fixture.schools.find(s => s.id === 'fixture_far'));
  const a = mod.plan(s, 3); s.seed += 1; const b = mod.plan(s, 3);
  assert.notEqual(JSON.stringify(a.trees), JSON.stringify(b.trees), 'seed selects the tree order');
  for (const r of [a, b]) for (const t of r.trees) {
    assert.equal(t.x % 5, 0); assert.equal(t.z % 5, 0);
    const dx = t.x - r.gate.x, dz = t.z - r.gate.z, along = -dx * Math.sin(r.gate.th) - dz * Math.cos(r.gate.th), lateral = dx * Math.cos(r.gate.th) - dz * Math.sin(r.gate.th);
    assert.ok(Math.abs(lateral) > (r.gate.w + 2) / 2 || along < 0 || along > Math.hypot(r.flag.x - r.gate.x, r.flag.z - r.gate.z) + 3);
  }
});

test('SC02 level styles and source isolation', () => {
  assert.deepEqual([...styles.LEVELS].sort(), ['mn', 'th', 'thcs', 'thpt', 'lc', 'voc'].sort());
  function frozen(v) { assert.ok(Object.isFrozen(v)); for (const child of Object.values(v)) if (child && typeof child === 'object') frozen(child); }
  frozen(styles.STYLES); frozen(styles.LEVELS);
  for (const lv of styles.LEVELS) {
    const s = styles.styleFor(lv); assert.equal(s, styles.STYLES[lv]);
    for (const color of [s.wall, s.trim, s.roof.color, s.fence.color, s.sign.bg, s.sign.fg]) assert.ok(Number.isInteger(color) && color >= 0 && color <= 0xffffff);
    assert.ok(['mono', 'hip', 'gable', 'flat'].includes(s.roof.kind)); assert.ok(['arch', 'piersRoof', 'piersLintel', 'tallPiers'].includes(s.gate.kind));
    assert.ok(['rail', 'iron', 'pierRail'].includes(s.fence.kind));
    assert.deepEqual(s.floors, lv === 'mn' ? [1, 2] : lv === 'th' ? [2, 3] : lv === 'thcs' ? [3, 3] : [3, 4]);
    assert.equal(s.storeyH, lv === 'mn' ? 3.3 : 3.6); assert.equal(s.wingDepth, lv === 'mn' ? 7 : lv === 'th' ? 8 : 9);
    assert.equal(s.gateW, lv === 'mn' ? 4 : lv === 'th' ? 5 : lv === 'thcs' ? 6 : 7);
    assert.equal(s.gate.h, lv === 'mn' ? 2.6 : lv === 'th' ? 3.2 : lv === 'thcs' ? 3.6 : 4.2);
    assert.equal(s.fence.h, lv === 'mn' ? 1.4 : lv === 'th' ? 1.8 : lv === 'thcs' ? 2 : 2.2);
  }
  assert.equal(styles.STYLES.thcs.sign.bg, 0x28457d); assert.equal(styles.STYLES.thcs.sign.fg, 0xfff0cf);
  assert.deepEqual(styles.STYLES.lc, styles.STYLES.thpt);
  const rgb = n => [n >>> 16, n >>> 8 & 255, n & 255];
  const white = n => rgb(n).every(v => v >= 240);
  const red = n => { const [r, g, b] = rgb(n); return r > g && r > b; };
  const green = n => { const [r, g, b] = rgb(n); return g > r && g > b; };
  const blue = n => { const [r, g, b] = rgb(n); return b > r && b > g; };
  const S = styles.STYLES;
  assert.ok(red(S.mn.wall) && rgb(S.mn.wall)[2] >= 200 && red(S.mn.roof.color));
  assert.ok(S.mn.roof.pitch <= .15 && green(S.mn.sign.bg) && white(S.mn.sign.fg));
  assert.equal(S.th.roof.kind, 'hip'); assert.equal(S.th.fence.kind, 'iron');
  assert.ok(red(S.th.roof.color) && green(S.th.fence.color) && blue(S.th.sign.bg) && white(S.th.sign.fg));
  assert.equal(S.thcs.fence.kind, 'pierRail'); assert.ok(green(S.thcs.roof.color));
  assert.ok(red(S.thpt.trim) && red(S.thpt.roof.color) && rgb(S.thpt.roof.color)[0] < 160);
  assert.ok(red(S.thpt.sign.bg) && rgb(S.thpt.sign.bg)[0] < 160 && rgb(S.thpt.sign.fg)[1] >= 170 && rgb(S.thpt.sign.fg)[2] < 170);
  assert.ok(blue(S.voc.wall) && white(S.voc.trim) && white(S.voc.sign.fg));
  assert.ok(Math.max(...rgb(S.voc.roof.color)) - Math.min(...rgb(S.voc.roof.color)) < 35);
  assert.deepEqual(styles.LEVELS.map(lv => S[lv].gate.kind), ['arch', 'piersRoof', 'piersLintel', 'tallPiers', 'tallPiers', 'tallPiers']);
  for (const lv of ['unknown', '', '__proto__', 'toString', null, new String('thcs'), Object.create(null), { toString: () => 'mn' }]) {
    assert.throws(() => styles.styleFor(lv), error => error instanceof TypeError && error.message.includes('lv'));
    assert.throws(() => mod.checkSchool({ ...L, lv }), error => error instanceof TypeError && error.message.includes('lv'));
  }
  for (const url of [planURL, stylesURL]) {
    const source = readFileSync(url, 'utf8');
    assert.doesNotMatch(source, /[À-ỹ]/u); assert.doesNotMatch(source, /Math\.random|Date\.now|\bTIER\b|\bdocument\b|\bwindow\b|\bthree\b/);
    const imports = [...source.matchAll(/\bimport\s+[^;]*?from\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1] || m[2]);
    assert.deepEqual(imports, url === planURL ? ['./styles.js'] : []);
  }
});

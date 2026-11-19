await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {createHash} = await import('node:crypto');
const THREE = await import('three');
const {makeHumanoid} = await import('../../js/character.js');
const {createCampusGestures} = await import('../../js/nq/shared/gesture_runtime.js');
const A = await import('../../js/nq/world/bouquet_atlas.js');
const started = performance.now();
const Q = await import('../../js/nq/world/bouquet.js');

// Records every 2D call and property write, so two runs can be compared without a rasteriser.
function recorder() {
  const log = [];
  const gradient = id => ({addColorStop: (...a) => log.push('stop' + id + ':' + a.join(','))});
  let gradients = 0;
  const ctx = new Proxy({}, {
    get(_t, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return (...a) => { log.push(String(key) + ':' + a.map(n => +n.toFixed(5)).join(',')); return gradient(gradients++); };
      return (...a) => { log.push(String(key) + ':' + a.map(n => (typeof n === 'number' ? +n.toFixed(5) : typeof n)).join(',')); };
    },
    set(_t, key, value) { log.push(String(key) + '=' + (typeof value === 'object' ? 'gradient' : value)); return true; }
  });
  return {ctx, log, hash: () => createHash('sha256').update(log.join('\n')).digest('hex')};
}
const canvas = () => document.createElement('canvas');
const extent = data => {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let i = 0; i < data.positions.length; i++) { const k = i % 3, v = data.positions[i]; assert.ok(Number.isFinite(v)); lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
  return {lo, hi};
};

test('FLOWER1 six named designs with keys, Vietnamese and English names and a main colour', () => {
  assert.equal(Q.BOUQUET_DESIGNS.length, 6);
  assert.deepEqual(Q.BOUQUET_DESIGNS.map(d => d.key), ['hong_do', 'huong_duong', 'ly_trang', 'hoa_mi_oai_huong', 'sen_hong', 'phuong_do']);
  for (const d of Q.BOUQUET_DESIGNS) { assert.ok(d.vi.length > 3 && d.en.length > 3); assert.match(d.colour, /^#[0-9a-f]{6}$/); }
  assert.equal(new Set(Q.BOUQUET_DESIGNS.map(d => d.paper)).size, 6, 'six different papers');
  assert.equal(Q.bouquetDesignIndex('phuong_do'), 5); assert.equal(Q.bouquetDesignIndex(7), 1); assert.equal(Q.bouquetDesignIndex('khong_co'), 0);
});

test('FLOWER1 triangle budgets per tier, cached geometry and build time', () => {
  const rows = [];
  for (let d = 0; d < 6; d++) for (const tier of [3, 2, 1, 0]) {
    const t0 = performance.now(), data = Q.buildBouquetGeometry(d, tier), ms = performance.now() - t0;
    assert.equal(Q.buildBouquetGeometry(d, tier), data, 'cached per design and tier class');
    assert.equal(data.positions.length, data.triangles * 9); assert.equal(data.uvs.length, data.triangles * 6); assert.equal(data.normals.length, data.triangles * 9);
    assert.ok(data.triangles <= (tier >= 2 ? Q.BOUQUET_BUDGET.full : Q.BOUQUET_BUDGET.lite), `design ${d} tier ${tier}: ${data.triangles}`);
    assert.ok(data.triangles >= (tier >= 2 ? 400 : 200), 'not a placeholder');
    for (const u of data.uvs) assert.ok(u >= 0 && u <= 1);
    if (tier === 3 || tier === 1) rows.push(`${Q.BOUQUET_DESIGNS[d].key}/${tier >= 2 ? 'full' : 'lite'}=${data.triangles} (${ms.toFixed(2)} ms)`);
    assert.ok(ms < 30, 'first build stays far below a frame: ' + ms);
  }
  assert.equal(Q.buildBouquetGeometry(0, 3), Q.buildBouquetGeometry(0, 2)); assert.equal(Q.buildBouquetGeometry(0, 0), Q.buildBouquetGeometry(0, 1));
  assert.notEqual(Q.buildBouquetGeometry(0, 2).triangles, Q.buildBouquetGeometry(0, 1).triangles);
  console.log('FLOWER1 triangles ' + rows.join(' | ') + ' | module import ' + (performance.now() - started).toFixed(1) + ' ms');
});

test('FLOWER1 grip is unchanged: wrap tip at y = -0.12 on the axis, shared wrap, readable size', () => {
  for (const tier of [2, 1]) {
    const first = Q.buildBouquetGeometry(0, tier), wrap = (tier >= 2 ? 12 : 8) * 5 * 9;
    for (let d = 0; d < 6; d++) {
      const data = Q.buildBouquetGeometry(d, tier), {lo, hi} = extent(data);
      assert.ok(Math.abs(lo[1] + .12) < 1e-6, 'tip height ' + lo[1]);
      assert.deepEqual(Array.from(data.positions.subarray(0, wrap)), Array.from(first.positions.subarray(0, wrap)), 'same wrap for the whole family');
      const length = hi[1] - lo[1], width = hi[0] - lo[0];
      assert.ok(length > .38 && length < .5, `design ${d} length ${length}`);
      assert.ok(width > .24 && width < .38, `design ${d} width ${width}`);
      assert.ok(Math.abs(hi[0] + lo[0]) < .05, 'centred on the grip axis');
      // The paper at the grip (y = 0) is a ring of radius 0.04 around the origin: palms 3.5 cm either side close on it.
      let ring = 0;
      for (let i = 0; i < wrap; i += 3) if (Math.abs(data.positions[i + 1]) < 1e-6) { ring++; assert.ok(Math.abs(Math.hypot(data.positions[i], data.positions[i + 2]) - .04) < 1e-5); }
      assert.ok(ring >= 8);
    }
  }
});

test('FLOWER1 one mesh, one material and one shared atlas; 512 px on tier 2+, 256 px below', () => {
  const full = [0, 1, 2, 3, 4, 5].map(design => Q.createBouquet({THREE, canvas, design, tier: 2}));
  let disposed = 0; full[0].mesh.material.map.addEventListener('dispose', () => disposed++);
  full.forEach((b, i) => {
    assert.equal(b.mesh.name, 'nq_gesture_bouquet'); assert.equal(b.mesh.children.length, 0); assert.ok(!Array.isArray(b.mesh.material));
    assert.equal(b.mesh.material.map, full[0].mesh.material.map, 'one atlas for all six');
    assert.ok(b.mesh.material.map.isCanvasTexture); assert.equal(b.mesh.material.map.image.width, 512); assert.equal(b.atlasSize, 512);
    assert.equal(b.design, Q.BOUQUET_DESIGNS[i]); assert.equal(b.triangles, Q.buildBouquetGeometry(i, 2).triangles);
    assert.equal(b.mesh.material.transparent, true, 'the hand-over fade still works');
  });
  const lite = Q.createBouquet({THREE, canvas, design: 'sen_hong', tier: 1});
  assert.equal(lite.mesh.material.map.image.width, 256); assert.notEqual(lite.mesh.material.map, full[0].mesh.material.map); assert.equal(lite.design.key, 'sen_hong');
  assert.ok(lite.triangles <= 350);
  full.slice(1).forEach(b => b.dispose()); assert.equal(disposed, 0, 'atlas lives while one bouquet uses it');
  full[0].dispose(); full[0].dispose(); assert.equal(disposed, 1); lite.dispose();
  const again = Q.createBouquet({THREE, canvas, design: 5, tier: 3}); assert.notEqual(again.mesh.material.map, full[0].mesh.material.map); again.dispose();
});

test('FLOWER1 the GESTURE1 call still works: no design, no tier, even a canvas that cannot draw', () => {
  const plain = Q.createBouquet({THREE});
  assert.equal(plain.design.key, 'hong_do'); assert.ok(plain.triangles <= 600); assert.equal(plain.mesh.frustumCulled, false); plain.dispose();
  const broken = Q.createBouquet({THREE, canvas: () => ({width: 0, height: 0, getContext: () => ({fillRect() {}})})});
  assert.ok(broken.mesh.material.map.isCanvasTexture); broken.dispose(); assert.equal(broken.mesh.parent, null);
});

test('FLOWER1 atlas is deterministic and resolution independent', () => {
  const a = recorder(), b = recorder(), small = recorder();
  A.drawBouquetAtlas(a.ctx, 512); A.drawBouquetAtlas(b.ctx, 512); A.drawBouquetAtlas(small.ctx, 256);
  assert.equal(a.hash(), b.hash()); assert.equal(a.log.length, small.log.length, 'the 256 atlas is the same drawing, scaled');
  assert.ok(a.log.length > 3000, 'real artwork, not flat swatches: ' + a.log.length);
  assert.equal(A.bouquetAtlasSize(3), 512); assert.equal(A.bouquetAtlasSize(2), 512); assert.equal(A.bouquetAtlasSize(1), 256); assert.equal(A.bouquetAtlasSize(0), 256);
  const cells = new Set();
  for (const [name, [x, y, w, h]] of Object.entries(A.BOUQUET_TILES)) {
    assert.ok(x + w <= 8 && y + h <= 8, name);
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const key = (x + i) + ':' + (y + j); assert.ok(!cells.has(key), 'tiles overlap at ' + name); cells.add(key); }
    const uv = A.bouquetTileUV(name); assert.ok(uv[0] < uv[2] && uv[1] < uv[3] && uv[0] > 0 && uv[3] < 1);
  }
  for (let i = 0; i < 6; i++) for (const part of ['paper', 'inner', 'ribbon']) assert.ok(A.BOUQUET_TILES[part + i]);
  console.log('FLOWER1 atlas ops=' + a.log.length + ' sha256=' + a.hash().slice(0, 16));
});

test('FLOWER1 pickBouquetDesign is pure, stable and walks through all six', () => {
  const seen = new Set();
  for (const seed of ['local', 'campus-0', 'p-1842', 'p-1843', '', 42, null, 'Nguyễn Văn A']) {
    const first = Q.pickBouquetDesign(seed);
    assert.ok(Number.isInteger(first) && first >= 0 && first < 6); assert.equal(Q.pickBouquetDesign(seed), first); assert.equal(Q.pickBouquetDesign(seed, 0), first);
    const cycle = [0, 1, 2, 3, 4, 5].map(step => Q.pickBouquetDesign(seed, step));
    assert.equal(new Set(cycle).size, 6); assert.equal(Q.pickBouquetDesign(seed, 6), first);
    for (let i = 0; i < 6; i++) assert.notEqual(cycle[i], Q.pickBouquetDesign(seed, i + 1));
    seen.add(first);
  }
  for (let i = 0; i < 60; i++) seen.add(Q.pickBouquetDesign('player-' + i));
  assert.equal(seen.size, 6, 'different players start on different bouquets');
});

test('FLOWER1 consecutive gifts by one player use different bouquets', () => {
  const scene = new THREE.Scene(), player = makeHumanoid({hat: null}); scene.add(player.group);
  const game = {scene, player, pState: {pos: {x: 0, y: 0, z: 0}}, interior: {active: false}};
  let now = 0;
  const layer = createCampusGestures({THREE, game, tier: 1, now: () => now, inCampus: () => true, getPhase: () => 'show', makeHumanoid, canvas});
  const receiver = makeHumanoid({hat: null}); receiver.group.position.z = .9; receiver.group.rotation.y = Math.PI; scene.add(receiver.group);
  const designs = [], start = layer.state().gifts;
  for (let gift = 0; gift < 4; gift++) {
    assert.equal(layer.give({receiver, scene, place: s => { Object.assign(game.pState.pos, s); }, commit: () => ({ok: true})}), true);
    designs.push(layer.state().flowers.design);
    now += 900; layer.tick(); assert.equal(layer.state().gifts, start + gift + 1, 'counted at the hand-over');
    now += 2000; layer.tick(); assert.equal(layer.busy(), false);
  }
  for (let i = 1; i < designs.length; i++) assert.notEqual(designs[i], designs[i - 1]);
  assert.equal(new Set(designs).size, 4); for (const key of designs) assert.ok(Q.BOUQUET_DESIGNS.some(d => d.key === key));
  // A refused gift does not use up a design.
  layer.give({receiver, scene, place: s => { Object.assign(game.pState.pos, s); }, commit: () => ({ok: false})});
  const refused = layer.state().flowers.design; now += 900; layer.tick(); assert.equal(layer.state().gifts, start + 4);
  now += 3000; layer.tick();
  layer.give({receiver, scene, place: s => { Object.assign(game.pState.pos, s); }, commit: () => ({ok: true})});
  assert.equal(layer.state().flowers.design, refused); layer.dispose();
});

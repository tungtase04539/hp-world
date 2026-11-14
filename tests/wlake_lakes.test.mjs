await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const T = await import('../js/terrain.js');
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const { SPAWNS } = await import('../js/shared/spawns.js');
const { KITE_SPOTS } = await import('../js/shared/kite_spots.js');
const { FISHING_SPOTS } = await import('../js/shared/fish_spots.js');
const { BENCHES, BENCHES_V2, benchSeatWorld } = await import('../js/shared/benches.js');
const { coverage, fullLake, polygonSD, ringArea, supplementRings } = await import('./fixtures/wlake/geometry.mjs');

test('WLAKE Hồ Quần Ngựa ring is water', () => {
  const h = T.groundHeightNoDeck(1062, 847);
  assert.ok(h < -0.5, 'WLAKE Hồ Quần Ngựa (1062,847) dry: h=' + h.toFixed(2));
});

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const lakes = () => [...(T.WATER_MP || []), ...(T.WATER_LAKE_IDX || []).map(i => T.WATER[i])];
const sdL = (x, z) => Math.min(...lakes().map(w => polygonSD(x, z, w)));

test('WLAKE all named probes are wet; islands and stadium stay dry', () => {
  for (const [x, z] of [[835, 800], [950, 690], [909, 426], [1183, 776], [1304, 1004], [1450, 1250], [-666, 1482], [-119, 1690]]) {
    assert.ok(T.isWater(x, z), `dry probe (${x},${z}): ${T.groundHeightNoDeck(x, z)}`);
  }
  for (const [x, z] of [[946, 806], [1419, 1078], [725, 627]]) {
    assert.ok(T.groundHeightNoDeck(x, z) >= 1.9, `flooded island/stadium (${x},${z})`);
    assert.equal(T.isWater(x, z), false);
  }
});

test('WLAKE WATER keeps the pinned BASE hash; new lake ids and holes are complete', () => {
  assert.equal(createHash('sha256').update(JSON.stringify(T.WATER)).digest('hex'), '6466707384d666e035dc10bc7cdd921815b639b604a262719fc2a07e86713829');
  assert.deepEqual(T.WATER_MP.map(w => w.id), ['r18133682', 'r2334040', 'w203720484', 'w240821920']);
  for (const id of ['r2334040', 'r18133682']) assert.equal(T.WATER_MP.find(w => w.id === id).holes.length, 1, id);
  assert.deepEqual(T.WATER_LAKE_IDX, [20, 21, 22]); // w681124218, w744820218, w798646580 (WATER hash above)
  assert.equal(T.WATER_ALL.length, T.WATER.length + T.WATER_MP.length);
  assert.deepEqual(T.WATER_ALL.find(w => w.n === 'Hồ Tam Bạc').pts, T.LAKE_POLY);
});

test('WLAKE every FULL LAKE in the tracked ODbL supplement is exported whole', () => {
  const raw = readFileSync(new URL('../tools/data/osm_water_supp.json', import.meta.url));
  assert.equal(createHash('sha256').update(raw).digest('hex'), 'd16bcabfcc1e9df624e8f54f2ff8c8877c4cf68af4e7e96695dfb04f91ec1ed8');
  const elements = JSON.parse(raw).elements;
  const expected = elements.filter(fullLake).map(e => (e.type === 'relation' ? 'r' : 'w') + e.id).sort();
  assert.deepEqual(T.WATER_MP.map(w => w.id), expected);
  for (const e of elements.filter(fullLake)) {
    const id = (e.type === 'relation' ? 'r' : 'w') + e.id;
    const actual = T.WATER_MP.filter(w => w.id === id);
    const outers = supplementRings(e, 'outer').filter(p => ringArea(p) >= 200);
    const inners = supplementRings(e, 'inner').filter(p => ringArea(p) >= 20);
    assert.equal(actual.length, outers.length, id + ' missing outer');
    assert.equal(actual.flatMap(w => w.holes || []).length, inners.length, id + ' missing inner');
    // Simplify 1.5 m + rounding 0.1 m must preserve each original shoreline.
    for (const p of outers) for (const [x, z] of p) assert.ok(Math.min(...actual.map(w => Math.abs(polygonSD(x, z, w)))) < 1.6, id + ' clipped shoreline');
  }
});

test('WLAKE ALL-LAKES: 4 m grid is at least 99% water beyond the 4 m bank', t => {
  const legacy = json('./fixtures/wlake/base_coverage.json');
  for (const [i, w] of lakes().entries()) {
    const result = coverage(w, T.groundHeightNoDeck);
    assert.ok(result.samples > 0, `empty lake sample ${w.id || i}`);
    assert.ok(result.ratio >= 0.99, `${w.id || 'WATER[' + T.WATER_LAKE_IDX[i - T.WATER_MP.length] + ']'} coverage ${JSON.stringify(result)}`);
    t.diagnostic(`${w.id || w.n || 'rim lake'}: ${result.wet}/${result.samples} wet`);
  }
  const expectedLegacy = T.WATER.map((w, i) => ({ w, i })).filter(({ w }) => w.n !== 'Hồ Tam Bạc' && !/^(Sông|Kênh|Mương)/i.test(w.n) && ringArea(w.pts) >= 1000 && w.pts.some(([x, z]) => Math.hypot(x, z) < 1750));
  assert.deepEqual(legacy.entries.map(e => e.index), expectedLegacy.map(e => e.i), 'legacy census must cover every eligible WATER entry');
  for (const e of legacy.entries) {
    const result = coverage(T.WATER[e.index], T.groundHeightNoDeck);
    if (e.ratio < 0.99) t.diagnostic(`BASE report-only ${e.index} ${e.n}: ${e.ratio}; HEAD ${result.ratio}`);
    else assert.ok(result.ratio >= 0.99, `legacy WATER[${e.index}] ${e.n}: ${JSON.stringify(result)}`);
  }
});

test('WLAKE bucket distances agree with independent even-odd rings, including island edges', () => {
  let seed = 0x574c414b;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const points = [];
  for (let i = 0; i < 12000; i++) points.push([-1959 + rand() * 3918, -1959 + rand() * 3918]);
  for (const w of T.WATER_MP) for (const hole of w.holes || []) for (const [x, z] of hole) for (const [dx, dz] of [[0.1, 0.1], [-2, 2], [4, -4]]) points.push([x + dx, z + dz]);
  for (const [x, z] of points) {
    const sds = T.WATER_ALL.map(w => polygonSD(x, z, w));
    const expected = Math.min(40, ...sds.map(Math.abs)) * (sds.some(sd => sd < 0) ? -1 : 1);
    assert.ok(Math.abs(T.waterSD(x, z) - expected) < 1e-7, `waterSD (${x},${z}) expected ${expected}, got ${T.waterSD(x, z)}`);
    const full = Math.max(-40, Math.min(40, sdL(x, z)));
    assert.ok(Math.abs(T.fullLakeSD(x, z) - full) < 1e-7, `fullLakeSD (${x},${z})`);
  }
});

test('WLAKE no shared spawn/kite/fish/bench anchor or non-bridge road vertex floods', () => {
  const anchors = [...SPAWNS, ...KITE_SPOTS, ...FISHING_SPOTS, ...BENCHES, ...BENCHES_V2];
  for (let i = 0; i < BENCHES.length; i++) for (let j = 0; j < BENCHES[i].seats.length; j++) anchors.push({ ...benchSeatWorld(i, j), id: `${BENCHES[i].id}:seat${j}` });
  for (const a of anchors) for (const w of T.WATER_MP) assert.ok(polygonSD(a.x, a.z, w) >= 0, `${a.id} floods in ${w.id}`);
  const footbridges = new Set([1116, 1117, 1181]);
  for (const [ri, road] of T.ROADS_DT.entries()) if (!footbridges.has(ri)) for (const [x, z] of road.pts) for (const w of T.WATER_MP) assert.ok(polygonSD(x, z, w) >= 0, `ROADS_DT[${ri}] vertex (${x},${z}) in ${w.id}`);
});

test('WLAKE shore roads do not leave land fingers; crossing footbridges retain decks', () => {
  assert.ok(T.groundHeight(1071, 318) < -0.5, 'An Biên shore-road finger');
  for (const ri of [1116, 1117, 1181]) {
    let checked = 0;
    const road = T.ROADS_DT[ri];
    for (let i = 1; i < road.pts.length; i++) for (let k = 1; k < 10; k++) {
      const t = k / 10, x = road.pts[i - 1][0] * (1 - t) + road.pts[i][0] * t, z = road.pts[i - 1][1] * (1 - t) + road.pts[i][1] * t;
      if (!T.WATER_MP.some(w => polygonSD(x, z, w) < -2)) continue;
      assert.ok(T.groundHeight(x, z) >= 2, `footbridge ${ri} lost deck (${x},${z})`);
      checked++;
    }
    assert.ok(checked > 0, `footbridge ${ri} not sampled`);
  }
});

test('WLAKE identity: BASE heights on the entire 10 m grid outside L + 40 m', () => {
  const base = json('./fixtures/wlake/base_grid.json');
  assert.equal(base.base, '35f7005f8ab3305ea7126ab2e4c3a51d706ba183');
  let i = 0, checked = 0;
  for (let z = base.min; z <= base.max; z += base.step) for (let x = base.min; x <= base.max; x += base.step, i++) {
    if (sdL(x, z) <= 40) continue;
    const h = T.groundHeightNoDeck(x, z);
    assert.ok(Math.abs(h - base.heights[i]) <= 1e-9, `outside L (${x},${z}) BASE ${base.heights[i]}, HEAD ${h}`);
    checked++;
  }
  assert.equal(i, 160801);
  assert.ok(checked > 150000, 'identity coverage shrank');
});

// WLAKEF: sample the signed normal on long, straight shore segments. A bank
// reaches its actual land height continuously, with no step at the OSM edge.
test('WLAKEF lake banks meet land continuously over a three metre slope', () => {
  assert.ok(T.groundHeightNoDeck(1062, 847) < -0.5, 'lake must exist before checking its bank');
  let checked = 0;
  for (const w of lakes()) for (const ring of [w.pts, ...(w.holes || [])]) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (length < 12) continue;
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      let nx = -dz / length, nz = dx / length;
      if (polygonSD(x + nx, z + nz, w) < 0) { nx = -nx; nz = -nz; }
      if (Math.abs(polygonSD(x - nx * 3, z - nz * 3, w) + 3) > 0.01) continue;
      // A shared boundary with a river is water on both sides, not a bank.
      if (T.WATER_ALL.some(other => polygonSD(x + nx * 0.001, z + nz * 0.001, other) < 0)) continue;
      const land = T.groundHeightNoDeck(x + nx * 0.001, z + nz * 0.001);
      const edge = T.groundHeightNoDeck(x - nx * 0.001, z - nz * 0.001);
      assert.ok(Math.abs(land - edge) < 0.002, `${w.id || w.n}: shoreline step ${land - edge} at (${x},${z})`);
      let previous = -3.001;
      for (let k = 0; k <= 12; k++) {
        const d = -3 + k / 4;
        const h = T.groundHeightNoDeck(x + nx * d, z + nz * d);
        assert.ok(h >= previous - 0.002 && h <= land + 0.002, `${w.id || w.n}: broken slope at ${d}`);
        previous = h;
      }
      checked++;
    }
  }
  assert.ok(checked >= 60, `only ${checked} banks checked`);
});

test('WLAKEF corrected Ông Báo probe follows the original attachment projection', () => {
  const raw = json('../tools/data/osm_water_supp.json').elements.find(e => e.id === 240821920);
  const original = { pts: supplementRings(raw, 'outer')[0] };
  assert.ok(polygonSD(-119, 1702, original) > 4, 'old probe is on land in the unmodified attachment');
  assert.ok(polygonSD(-119, 1690, original) < -4, 'replacement is safely inside the original lake');
  assert.equal(T.isWater(-119, 1690), true);
});

// Exercise the actual world block, including objects added after buildWorld,
// without booting a browser or substituting a different ownership mask.
const wlakeFixtures = new Map();
async function wlakeOwnerFixture(tier) {
  if (wlakeFixtures.has(tier)) return wlakeFixtures.get(tier);
  const THREE = await import('../lib/three.module.js');
  const source = readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
  const FINE_BOXES = JSON.parse(source.match(/const FINE_BOXES = ([\s\S]*?);/)[1]);
  const scene = new THREE.Scene();
  const material = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const name of ['ground', 'ground_local', 'ground_lake', 'ground_hosen']) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4096, 4096).rotateX(-Math.PI / 2), material());
    mesh.name = name; scene.add(mesh);
  }
  let block = source.slice(source.indexOf('  // ---------- WLAKE:'), source.indexOf('  // ---------- Mặt nước ----------'));
  block = block.replaceAll("await import('./terrain.js')", 'terrain').replaceAll("await import('./water.js')", 'lakeWater');
  const run = new (Object.getPrototypeOf(async function(){}).constructor)('THREE', 'scene', 'FINE_BOXES', 'groundHeightNoDeck', 'coarse', 'luSys', 'BUILD_RADIUS', 'vertexHC', 'terrain', 'lakeWater', 'LITE', block);
  const waterSource = readFileSync(new URL('../js/water.js', import.meta.url), 'utf8');
  const band = waterSource.split('// ---------- WLAKER lake band ----------')[1]?.split('// ---------- End WLAKER lake band ----------')[0];
  const exports = band ? [...band.matchAll(/export (?:function|const) (\w+)/g)].map(m=>m[1]) : [];
  const lakeWater = band ? new Function('THREE', 'fullLakeSD', 'groundHeightNoDeck', 'WLAKE_BANK_WIDTH', 'WLAKE_OWNER_BAND', 'WATER_MP', 'WATER_LAKE_IDX', 'WATER', 'waterSD',
    band.replaceAll('export ', '') + '\nreturn {' + exports.join(',') + '};')(THREE,T.fullLakeSD,T.groundHeightNoDeck,3,11,T.WATER_MP,T.WATER_LAKE_IDX,T.WATER,T.waterSD) : {};
  await run(THREE, scene, FINE_BOXES, T.groundHeightNoDeck, { yAt: () => -5 }, { material }, 1600,
    (x, z, colors, i) => { colors.set([.3, .4, .2], i * 3); return T.groundHeightNoDeck(x, z); }, T, lakeWater, tier === 1);
  const add = name => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4096,4096).rotateX(-Math.PI/2),material()); m.name=name;
    if(name==='horizon_ground') m.material.map=new THREE.DataTexture(new Uint8Array([48,61,43,255]),1,1,THREE.RGBAFormat);
    return m;
  };
  scene.add(add('horizon_ground'));
  const city = new THREE.Group(); city.add(add('cityx_ground')); scene.add(city);
  const local = new THREE.Group(); scene.add(local); local.add(add('ground_local_late'));
  const compile = mesh => {
    const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>\n#include <worldpos_vertex>',
      fragmentShader: '#include <clipping_planes_fragment>\n#include <alphamap_fragment>\n#include <alphatest_fragment>' };
    mesh.material.onBeforeCompile(shader, {});
    const rule = shader.fragmentShader.match(/texture2D\(tWlakeCover,[\s\S]*?\)\.r\s*(<|>=)\s*([\d.]+)\s*\/\s*255\.0/);
    const analytic = shader.fragmentShader.match(/if \(wlakeD\s*(<|>=)\s*([\d.]+)\) discard/);
    return { name: mesh.name, texture: shader.uniforms.tWlakeCover?.value, op: analytic?.[1] || rule?.[1],
      threshold: Number(analytic?.[2] || rule?.[2]), distance: analytic ? lakeWater.lakeCoverDistance : null, shader };
  };
  const patches = [], others = [];
  scene.traverse(o => { if (o.isMesh) (/^ground_wlake_/.test(o.name) ? patches : others).push({ mesh:o, ...compile(o) }); });
  const water = add('water');
  water.material.onBeforeCompile = shader => { shader.fragmentShader += '\nfloat hpDepth=0.0; float hpLake = hpIn * hpSh.g;'; };
  scene.add(water);
  const inherited = water.material.onBeforeCompile;
  const raised = add('water'); raised.material.onBeforeCompile=inherited; scene.add(raised);
  const waterRules=[compile(water),compile(raised)];
  const result = { patches, others, lakeWater, waterRules, inherited }; wlakeFixtures.set(tier,result); return result;
}
function wlakeTextureByte(texture, x, z) {
  const { data, width, height } = texture.image;
  const fx = (x / 4096 + .5) * width - .5, fz = (z / 4096 + .5) * height - .5;
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const at = (i, j) => data[(Math.max(0, Math.min(height - 1, j)) * width + Math.max(0, Math.min(width - 1, i))) * 4];
  return at(ix, iz) * (1-u) * (1-v) + at(ix+1, iz) * u * (1-v) + at(ix, iz+1) * (1-u) * v + at(ix+1, iz+1) * u * v;
}
const wlakeDiscard = (rule, x, z) => {
  const d = rule.distance ? rule.distance(rule.texture,x,z) : wlakeTextureByte(rule.texture,x,z);
  return rule.op === '<' ? d < rule.threshold : rule.op === '>=' ? d >= rule.threshold : false;
};
function wlakeTriangleIndex(patches) {
  const cells = new Map(), step = 16;
  for (const patch of patches) {
    const p = patch.mesh.geometry.attributes.position, indices = patch.mesh.geometry.index.array;
    for (let k = 0; k < indices.length; k += 3) {
      const vertices = [...indices.slice(k, k + 3)].map(i => [p.getX(i), p.getZ(i)]);
      const x0 = Math.min(...vertices.map(p => p[0])), x1 = Math.max(...vertices.map(p => p[0]));
      const z0 = Math.min(...vertices.map(p => p[1])), z1 = Math.max(...vertices.map(p => p[1]));
      for (let j = Math.floor(z0/step); j <= Math.floor(z1/step); j++) for (let i = Math.floor(x0/step); i <= Math.floor(x1/step); i++) {
        const key = i + ',' + j; if (!cells.has(key)) cells.set(key, []); cells.get(key).push({ patch, vertices });
      }
    }
  }
  return (x, z) => {
    const owners = new Set();
    for (const { patch, vertices:[a,b,c] } of cells.get(Math.floor(x/step) + ',' + Math.floor(z/step)) || []) {
      if (owners.has(patch.name) || wlakeDiscard(patch, x, z)) continue;
      const cross = (p, q) => (q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(x-p[0]);
      const u=cross(a,b), v=cross(b,c), w=cross(c,a);
      if (Math.min(u,v,w) >= -1e-6 || Math.max(u,v,w) <= 1e-6) owners.add(patch.name);
    }
    return [...owners];
  };
}

test('WLAKER every lake band has exactly one ground owner', async t => {
  assert.equal(lakes().length, 7, 'the owner census must include all four multipolygon and three rim lakes');
  const results = [];
  for (const tier of [1, 3]) {
    const { patches, others } = await wlakeOwnerFixture(tier), at = wlakeTriangleIndex(patches);
    const triangles = patches.reduce((n,p) => n + p.mesh.geometry.index.count / 3, 0);
    const rows = [];
    for (const [i, lake] of lakes().entries()) {
      const points = lake.pts, pad = 11;
      const x0 = Math.floor((Math.min(...points.map(p=>p[0]))-pad)*2)/2, x1 = Math.max(...points.map(p=>p[0]))+pad;
      const z0 = Math.floor((Math.min(...points.map(p=>p[1]))-pad)*2)/2, z1 = Math.max(...points.map(p=>p[1]))+pad;
      const row = { lake:lake.id || `WATER[${T.WATER_LAKE_IDX[i-T.WATER_MP.length]}]`, samples:0, band:0, zero:0, multiple:0, deepNonPatch:0, first:[] };
      for (let z=z0; z<=z1; z+=.5) for (let x=x0; x<=x1; x+=.5) {
        const sd = polygonSD(x,z,lake); if (sd > pad) continue;
        row.samples++;
        const foreign = others.filter(rule => !wlakeDiscard(rule,x,z)).map(rule=>rule.name);
        if (Math.abs(sd)<=pad) {
          row.band++; const owners=[...at(x,z),...foreign];
          if (!owners.length) row.zero++; if (owners.length>1) row.multiple++;
          if (owners.length!==1 && row.first.length<5) row.first.push({x,z,sd,owners});
        } else if (foreign.length) { row.deepNonPatch++; if(row.first.length<5)row.first.push({x,z,sd,owners:foreign}); }
      }
      rows.push(row);
    }
    results.push({tier,triangles,layers:others.map(r=>({name:r.name,op:r.op,threshold:r.threshold,width:r.texture?.image.width,analytic:!!r.distance})),lakes:rows});
    t.diagnostic(JSON.stringify(results.at(-1)));
  }
  if (process.env.WLAKER_OWNER_OUT) {
    const {writeFileSync}=await import('node:fs');writeFileSync(process.env.WLAKER_OWNER_OUT,JSON.stringify({step:.5,bandWidth:3+8,results},null,2)+'\n');
  }
  for (const r of results) {
    for (const lake of r.lakes) assert.equal(lake.zero+lake.multiple+lake.deepNonPatch,0,`T${r.tier} ${lake.lake}: ${JSON.stringify(lake)}`);
    assert.ok(r.triangles <= (r.tier===1?14000:16000),`T${r.tier} triangle delta ${r.triangles}`);
    assert.ok(r.layers.every(l=>l.width>=2048),'same lake mask must be at most 2 m per texel on every early/late ground layer');
  }
});

// Evaluate the colour function taken from the compiled material, with distinct
// patch/local/HLOD colours. At the ownership cut those inputs must converge;
// counting owners alone accepted the green/cream fringe on fix/WLAKER.
test('WLAKERF outer lake handoff has continuous colour and analytic edges', async t => {
  const rows = [];
  for (const tier of [1,3]) {
    const {patches,others,lakeWater,waterRules,inherited} = await wlakeOwnerFixture(tier);
    assert.ok(patches.length && others.length, 'exercise real patch and early/late ground materials');
    const all=[...patches,...others];
    const glsl=all[0].shader.fragmentShader.match(/vec3 wlakeGroundColour\([^]*?\n\}/)?.[0];
    // This function uses only scalar arithmetic and vector mix/multiply. The
    // translation keeps its expressions and constants rather than restating
    // the fade in the test.
    // The old patch's bank tint has already faded to zero at 3.5 m; at the
    // 13 m cut it therefore returns the original land-use colour. Let that
    // real old path reach the metric, so red records the colour jump itself.
    const body=(glsl ? glsl.slice(glsl.indexOf('{')+1,-1) : 'return original;')
      .replace(/\b(?:float|vec3)\s+(\w+)\s*=/g,'const $1 =')
      .replace(/mud\*\(([^;]+?)\)/g,'scale(mud,($1))');
    const mix=(a,b,v)=>Array.isArray(a)?a.map((q,i)=>q*(1-v)+b[i]*v):a*(1-v)+b*v;
    const smoothstep=(a,b,v)=>{const q=Math.max(0,Math.min(1,(v-a)/(b-a)));return q*q*(3-2*q);};
    const colour=new Function('original','neighbour','d','p','mix','vec3','smoothstep','sin','scale',body);
    const evaluate=(original,neighbour,d,x,z)=>colour(original,neighbour,d,{x,y:z},mix,(...a)=>a,smoothstep,Math.sin,(a,v)=>a.map(q=>q*v));
    const patchUsesNeighbour=patches.every(p=>p.shader.fragmentShader.includes('wlakeGroundColour(neighbour, neighbour, wlakeD, vWlakeXZ)'));
    const patchColour=(original,neighbour,d,x,z)=>evaluate(patchUsesNeighbour?neighbour:original,neighbour,d,x,z);
    let maxStep=0,maxDistanceError=0,samples=0;
    const originals=[[.3,.4,.2],[.12,.18,.16],[.7,.65,.42]], neighbour=[.19,.24,.17];
    for (const lake of lakes()) for (const ring of [lake.pts,...(lake.holes||[])]) for (let i=0;i<ring.length;i++) {
      const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      if (length<4) continue;
      for (const sign of [-1,1]) for (const fraction of [.25,.5,.75]) {
        const x=a[0]+dx*fraction-sign*dz/length*13,z=a[1]+dz*fraction+sign*dx/length*13,d=T.fullLakeSD(x,z);
        if (Math.abs(d-13)>.05) continue;
        const texture=all[0].texture,actual=lakeWater.lakeCoverDistance ? lakeWater.lakeCoverDistance(texture,x,z) : d;
        maxDistanceError=Math.max(maxDistanceError,Math.abs(actual-d));
        const inside=patchColour(originals[0],neighbour,actual-.01,x,z);
        for (const original of originals) {
          const outside=evaluate(original,neighbour,actual+.01,x,z);
          maxStep=Math.max(maxStep,...inside.map((q,k)=>Math.abs(q-outside[k])));
        }
        samples++;
      }
    }
    assert.ok(samples>100,'sample all outer and island rings, including both narrow-lake banks');
    assert.ok(maxDistanceError<.001,`analytic GPU segment error ${maxDistanceError} m`);
    assert.ok(maxStep<.001,`outer-band colour step ${maxStep} linear RGB`);
    assert.ok(all.every(r=>r.distance && /wlakeGroundColour\((?:diffuseColor.rgb|neighbour), neighbour, wlakeD, vWlakeXZ\)/.test(r.shader.fragmentShader)),
      'every ground must apply the analytic distance and the shared handoff colour');
    assert.ok(all.every(rule=>rule.threshold===13&&!rule.coverage),'the complete band has exact complementary ownership without dither');
    const shared=all[0].shader.uniforms;
    assert.equal(shared.uWlakeNeighbourOn.value,1,'late real horizon texture activates the shared neighbour colour');
    for(const rule of all) assert.equal(rule.shader.uniforms.tWlakeNeighbour,shared.tWlakeNeighbour,'all owners borrow the same live neighbour sampler');
    for(const water of waterRules){
      assert.equal((water.shader.fragmentShader.match(/float wlakeSD\(/g)||[]).length,1,'main and inherited raised water each compile one distance function');
      assert.equal((water.shader.fragmentShader.match(/float lakeD =/g)||[]).length,1,'inherited water is not patched twice');
      assert.ok(water.shader.fragmentShader.includes('hpDepth = -lakeD; hpLake = 1.0;'),'inner water tint follows analytic sdL');
      assert.ok(water.shader.fragmentShader.includes('if (lakeD >= -1.32 && lakeD < 0.0) discard;'),
        'the visible inner water line follows the analytic bank contour without cutting neighbouring rivers');
    }
    assert.equal(inherited.lakeCover,all[0].texture);
    // Horizon PNGs store blue RGB even where alpha is zero. Evaluate the
    // compiled sampler on that real failure shape, with opaque dry neighbours.
    const neighbourGLSL=all[0].shader.fragmentShader.match(/vec3 wlakeNeighbourColour\([^]*?\n\}/)?.[0];
    const sampleBody=(neighbourGLSL ? neighbourGLSL.slice(neighbourGLSL.indexOf('{')+1,-1) : 'return texture2D(tWlakeNeighbour,uv).rgb;')
      .replace(/\b(?:float|vec[234])\s+(\w+)\s*=/g,'let $1 =').replace(/\bint\s+(\w+)\s*=/g,'let $1 =')
      .replaceAll('sum += tap.rgb*w','sum = add(sum,scale(tap.rgb,w))').replaceAll('sum/max(weight,0.0001)','scale(sum,1/max(weight,0.0001))');
    const sampler=new Function('uv','fallback','texture2D','tWlakeNeighbour','uWlakeNeighbourTexel','vec2','vec3','float','max','mix','smoothstep','add','scale','floor',sampleBody);
    const dry=[.25,.22,.14],blue=[.05,.28,.42];
    const sampled=sampler({x:0,y:0},[.3,.4,.2],(_t,p)=>p.x===0&&p.y===0?{rgb:blue,a:0}:{rgb:dry,a:1},null,{x:1,y:1},(x,y)=>({x,y}),v=>[v,v,v],Number,Math.max,mix,smoothstep,(a,b)=>a.map((q,i)=>q+b[i]),(a,v)=>a.map(q=>q*v),Math.floor);
    assert.ok(sampled.every((q,i)=>Math.abs(q-dry[i])<1e-12),`transparent water RGB leaked into dry bank: ${sampled}`);
    // One dry bilinear corner disappears while a different dry colour is
    // available in the wider footprint. This is the T3 h2 rectangular seam.
    const green=[.12,.25,.09],soil=[.4,.24,.1];
    const pixel=(x,y)=>x<0?{rgb:green,a:1}:y>0?{rgb:soil,a:1}:{rgb:blue,a:0};
    const raster=(_t,p)=>{
      const x=p.x-.5,y=p.y-.5,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
      const values=[pixel(i,j),pixel(i+1,j),pixel(i,j+1),pixel(i+1,j+1)],w=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy];
      return {rgb:[0,1,2].map(k=>values.reduce((n,v,i)=>n+v.rgb[k]*w[i],0)),a:values.reduce((n,v,i)=>n+v.a*w[i],0)};
    };
    const at=x=>sampler({x,y:0},dry,raster,null,{x:1,y:1},(x,y)=>({x,y}),v=>[v,v,v],Number,Math.max,mix,smoothstep,(a,b)=>a.map((q,i)=>q+b[i]),(a,v)=>a.map(q=>q*v),Math.floor);
    const before=at(.499),after=at(.501),supportStep=Math.max(...before.map((q,i)=>Math.abs(q-after[i])));
    assert.ok(supportStep<.003,`bilinear support colour discontinuity ${supportStep} linear RGB`);
    // The *wider* footprint must also converge as its final dry support
    // disappears. A hard 0.0001 cutoff left a coloured tile near narrow lakes.
    const weakSupport=alpha=>sampler({x:0,y:0},dry,()=>({rgb:green,a:alpha}),null,{x:1,y:1},(x,y)=>({x,y}),v=>[v,v,v],Number,Math.max,mix,smoothstep,(a,b)=>a.map((q,i)=>q+b[i]),(a,v)=>a.map(q=>q*v),Math.floor);
    const weakBefore=weakSupport(.0047),weakAfter=weakSupport(.0049);
    const weakStep=Math.max(...weakBefore.map((q,i)=>Math.abs(q-weakAfter[i])));
    assert.ok(weakStep<.003,`wider support colour discontinuity ${weakStep} linear RGB`);
    assert.ok(weakSupport(0).every((q,i)=>Math.abs(q-dry[i])<1e-12),'zero dry support converges exactly to the fallback');
    const innerFade=glsl.match(/smoothstep\(\s*(-[\d.]+),\s*(-[\d.]+),\s*d\s*\)/);
    assert.ok(innerFade,'the compiled bank uses an analytic inner-water smoothstep');
    assert.ok(Number(innerFade[2])-Number(innerFade[1])>=2*4096/all[0].texture.image.width,'inner-water colour fade spans at least two mask texels');
    for(const patch of patches){const g=patch.mesh.geometry,n=g.attributes.normal,d=g.attributes.lakeBank;for(let i=0;i<d.count;i++)if(d.getX(i)>=0)assert.ok(n.getX(i)===0&&n.getY(i)===1&&n.getZ(i)===0,'dry patch normals match the flat neighbouring ground');}
    const repairGLSL=all[0].shader.fragmentShader.match(/float wlakeDryRepair\([^]*?\n\}/)?.[0];
    assert.ok(repairGLSL,'compile the live HLOD alpha repair');
    const repair=new Function('lakeD','waterD','smoothstep',repairGLSL.slice(repairGLSL.indexOf('{')+1,-1));
    assert.equal(repair(13,13,smoothstep),1,'dry ground beside the ownership cut must survive the old horizon alpha hole');
    for(const d of [-40,-4,0])assert.equal(repair(13,d,smoothstep),0,'real neighbouring river water retains its old mask');
    assert.equal(repair(40,40,smoothstep),0,'ground beyond L+40 remains unchanged');
    for(const rule of others.filter(r=>r.name==='horizon_ground'))assert.ok(rule.shader.fragmentShader.includes('diffuseColor.a = max(diffuseColor.a,wlakeDryRepair(wlakeD,waterD))'));
    // Pixel size is an audit fact, not the ownership oracle.
    assert.equal(4096/all[0].texture.image.width,2);
    rows.push({tier,samples,maxStep,maxDistanceError,supportStep,weakStep,innerFadeWidth:Number(innerFade[2])-Number(innerFade[1]),metresPerTexel:2,handoffWidth:8});
  }
  t.diagnostic(JSON.stringify(rows));
  if(process.env.WLAKER_HANDOFF_OUT){const {writeFileSync}=await import('node:fs');writeFileSync(process.env.WLAKER_HANDOFF_OUT,JSON.stringify(rows,null,2)+'\n');}
});

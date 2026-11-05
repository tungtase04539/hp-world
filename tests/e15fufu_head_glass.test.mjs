// Captures use the supplied 1eaa465 baseline, not the unavailable E15FU history.
import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
register('./net/loader.mjs', import.meta.url);
const M = await import('../js/models_kit.js'), T = await import('../lib/three.module.js');
const base = JSON.parse(readFileSync(new URL('./fixtures/e15fufu_base.json', import.meta.url)));
const sha = value => createHash('sha256').update(value).digest('hex');
function triangleDigest(g, keep = () => true) {
  const arrays = Object.entries(g.attributes).sort(), ix = g.index.array, rows = [];
  for (let i = 0; i < ix.length; i += 3) {
    const ids = Array.from(ix.slice(i, i + 3));
    if (keep(ids, g)) rows.push(ids.map(j => arrays.map(([key,a]) => [key, Array.from(a.array.slice(j*a.itemSize, (j+1)*a.itemSize))])));
  }
  return sha(JSON.stringify(rows));
}
const lum = c => .2126*c[0] + .7152*c[1] + .0722*c[2];
for (const type of M.CAR_TYPES) test(`E15FUFU ${type}: broad sky gradient, curved glass, smaller emitting footprint`, () => {
  const g = M.carGeometry(type), p = g.attributes.position, k = g.attributes.aKit, c = g.attributes.color, ix = g.index.array;
  let area = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const [a,b,d] = ix.slice(i, i+3);
    if (k.getX(a) === M.CH.HEAD_CORE) area += Math.abs((p.getX(b)-p.getX(a))*(p.getY(d)-p.getY(a))-(p.getY(b)-p.getY(a))*(p.getX(d)-p.getX(a))) / 2;
  }
  assert.ok(area <= base.cars[type].headCoreArea*.5, 'reduce emitting area by at least half, including DRL');
  assert.ok(area >= base.cars[type].headCoreArea*.3, 'keep a finite projector/DRL footprint');
  assert.ok(M.triCount(g) <= (type === 'truck' ? 1014 : base.cars[type].tri+48));
  for (const side of [-1,1]) {
    const ids = Array.from({length:p.count}, (_,i) => i).filter(i => k.getX(i) === M.CH.HEAD_LENS && p.getX(i)*side > 0 && p.getZ(i) > g.userData.len/2+.035);
    assert.ok(ids.length);
    const xs = ids.map(i => p.getX(i)), ys = ids.map(i => p.getY(i)), zs = ids.map(i => p.getZ(i));
    const x0 = Math.min(...xs), dx = Math.max(...xs)-x0, y0 = Math.min(...ys), dy = Math.max(...ys)-y0;
    assert.ok(Math.max(...zs)-Math.min(...zs) >= .003, 'cover has actual depth variation');
    // Ray through three parts of the glass: a narrow decorative strip cannot pass.
    for (const u of [.55,.7,.85]) {
      const samples = [.2,.8].map(v => {
        const ray = new T.Ray(new T.Vector3(x0+u*dx, y0+v*dy, g.userData.len/2+.2), new T.Vector3(0,0,-1)), hits = [];
        for (let j = 0; j < ix.length; j += 3) {
          const indices = Array.from(ix.slice(j,j+3));
          if (!indices.every(i => k.getX(i) === M.CH.HEAD_LENS)) continue;
          const points = indices.map(i => new T.Vector3().fromBufferAttribute(p,i)), hit = new T.Vector3();
          if (!ray.intersectTriangle(...points, true, hit)) continue;
          const b = T.Triangle.getBarycoord(hit, ...points, new T.Vector3());
          const rgb = [0,0,0]; indices.forEach((i,n) => [0,1,2].forEach(a => { rgb[a] += c.array[i*3+a]*b.getComponent(n); }));
          hits.push({z:hit.z, rgb});
        }
        hits.sort((a,b) => b.z-a.z); assert.ok(hits.length, `glass sample ${u}/${v}`); return hits[0].rgb;
      });
      assert.ok(lum(samples[1]) > lum(samples[0])*3, 'upper glass is visibly brighter across a broad width');
      assert.ok(samples[1][2] > samples[1][0], 'sky reflection has a cool tint');
    }
  }
  assert.equal(triangleDigest(g, (ids,g) => ids.every(i => g.attributes.position.getZ(i) < 0)), base.cars[type].rearSha256);
  g.dispose();
});
test('E15FUFU: motorcycle geometry is byte-identical at every detail', () => {
  for (const type of M.BIKE_TYPES) for (const det of [0,1,2]) {
    const g = M.motorbikeGeometry(type,{det}); assert.equal(triangleDigest(g),base.bikes[type+'_'+det]); g.dispose();
  }
});
test('E15FUFU: shader, CH, uniforms and all source outside the headlamp builder match supplied base', () => {
  const src = readFileSync(new URL('../js/models_kit.js', import.meta.url),'utf8');
  assert.deepEqual([sha(src.slice(0,src.indexOf('// Pha ô tô gần:'))),sha(src.slice(src.indexOf('// MẶT TRƯỚC/SAU:')))],base.outsideLamp);
  for (const std of [false,true]) {
    const sh = {uniforms:{},vertexShader:T.ShaderLib[std?'standard':'lambert'].vertexShader,fragmentShader:T.ShaderLib[std?'standard':'lambert'].fragmentShader};
    M.kitMaterial({std}).onBeforeCompile(sh);
    assert.deepEqual({vertex:sha(sh.vertexShader),fragment:sha(sh.fragmentShader),uniforms:Object.keys(sh.uniforms).sort()},base.shaders[std]);
  }
});

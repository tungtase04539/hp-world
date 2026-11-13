await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { createHash } = await import('node:crypto');
const THREE = await import('three');
const { SITE, POLY, toSide, inYard } = await import('../../js/nq/site.js');
const { measure } = await import('../../js/nq/kit.js');
const { parseCeremonyTable } = await import('../../js/nq/shared/ceremony.js');
const { scanBrandText } = await import('../../tools/ci_brand_grep.mjs');
const TABLE = parseCeremonyTable(JSON.parse(readFileSync(new URL('../../content/nq/ceremony.json', import.meta.url))));
const propsURL = new URL('../../js/nq/yard/props.js', import.meta.url);
let yardModule;
try { yardModule = await import(propsURL); }
catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || error.url !== propsURL.href) throw error;
  yardModule = null;
}
const at = value => Date.parse(value);
const DECOR = at('2026-11-15T12:00:00+07:00');
const OFF = at('2026-11-25T12:00:00+07:00');
const START = at('2026-11-20T07:30:00+07:00');
const CLOSE = START + 18.5 * 60000;
const FULL = ['banner','board','bunting','flag','photo_frame','stage','stall_a','stall_b'];
const source = name => readFileSync(new URL('../../' + name, import.meta.url), 'utf8');
function fakeCanvas() {
  const commands = [];
  const ctx = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'measureText') return s => ({width: [...s].length * 14, actualBoundingBoxAscent: 26, actualBoundingBoxDescent: 7});
      return (...args) => { commands.push([key, ...args]); };
    },
    set(target, key, value) { commands.push(['set', key, value]); target[key] = value; return true; }
  });
  const cv = {width: 0, height: 0, commands, getContext: () => ctx};
  return cv;
}
function make(tier = 1, time = DECOR, options = {}) {
  assert.ok(yardModule, 'yard module exists');
  const clock = {value: time}, canvases = [];
  const api = yardModule.createYardProps({tier, now: () => clock.value, site: SITE, ceremony: TABLE,
    canvas: () => { const cv = fakeCanvas(); canvases.push(cv); return cv; }, ...options});
  return {api, clock, canvases};
}
function open(tier = 1, time = DECOR, options) {
  const value = make(tier, time, options); value.api.update(SITE.flagpole, time); return value;
}
function resources(group) {
  const result = new Set();
  function texture(value) {
    if (!value || result.has(value)) return;
    result.add(value);
    if (value.isCubeTexture) for (const face of value.image) texture(face);
  }
  group.traverse(o => {
    if (!o.isMesh) return;
    result.add(o.geometry); result.add(o.material);
    texture(o.material.map); texture(o.material.envMap);
    if (o.isInstancedMesh) result.add(o);
  });
  return result;
}

test('NQ11 decor window shows the full yard set', () => {
  const api = yardModule ? open().api : {visibleKinds: () => []};
  assert.deepEqual(api.visibleKinds().sort(), FULL);
  api.dispose?.();
});

test('NQ11 off-window keeps exactly the flag and photo frame; builds lazily', () => {
  const {api,canvases} = make(1, OFF);
  assert.equal(api.stats().built, false);
  assert.equal(canvases.length, 0);
  assert.deepEqual(api.visibleKinds(), []);
  api.update(SITE.flagpole, OFF);
  assert.deepEqual(api.visibleKinds().sort(), ['flag','photo_frame']);
  assert.deepEqual(api.colliders().map(c => c.kind), ['photo_frame']);
  api.dispose();
});

test('NQ11 real recurring ceremony table drives every hoist sample', () => {
  const {api} = open(1, START - 60000);
  assert.equal(api.flagY(), 1.2);
  for (const year of [2026, 2027]) {
    const start = at(year + '-11-20T07:30:00+07:00');
    let previous = -Infinity;
    for (let i = 0; i < 10; i++) {
      api.update(SITE.flagpole, start + i * 24000);
      assert.ok(api.flagY() > previous, `sample ${i} of ${year}`); previous = api.flagY();
    }
    api.update(SITE.flagpole, start + 240000);
    const top = api.flagY(); assert.ok(top > previous);
    api.update(SITE.flagpole, start + 1200000); assert.equal(api.flagY(), top);
    api.update(SITE.flagpole, OFF); assert.equal(api.flagY(), top);
  }
  api.dispose();
});

for (const tier of [0,1,2,3]) {
  test(`NQ11 T${tier} exact budgets, deterministic confetti and 8 second life`, t => {
    const {api} = open(tier);
    const calls = tier < 2 ? 4 : 8, tris = tier < 2 ? 3500 : 10000;
    for (const [mode, time] of [['decor',DECOR],['off-window',OFF],['confetti',CLOSE]]) {
      api.update(SITE.flagpole, time);
      const s = api.stats();
      assert.ok(s.props.calls <= calls); assert.ok(s.props.triangles <= tris);
      assert.equal(s.props.triangles, [1580,1844,6116,7004][tier]);
      t.diagnostic('NQ11_BUDGET ' + JSON.stringify({variant:'placeholder',tier,mode,...s.props,callLimit:calls,triangleLimit:tris,
        callHeadroom:calls-s.props.calls,triangleHeadroom:tris-s.props.triangles,confetti:s.confetti}));
      if (mode === 'confetti') {
        assert.equal(s.confetti.calls, 1);
        assert.equal(s.confetti.count, [120,300,800,1500][tier]);
        assert.equal(s.confetti.triangles, s.confetti.count * 2);
        assert.equal(s.confetti.lifeMs, 8000);
      } else assert.equal(s.confetti.count, 0);
    }
    const particles = api.group.getObjectByName('nq_yard_confetti');
    const snapshot = Array.from(particles.instanceMatrix.array);
    const second = open(tier, CLOSE).api;
    assert.deepEqual(Array.from(second.group.getObjectByName('nq_yard_confetti').instanceMatrix.array), snapshot);
    api.update(SITE.flagpole, CLOSE + 8000);
    assert.deepEqual(Array.from(particles.instanceMatrix.array), snapshot);
    api.update({x:SITE.yard.centre.x+81,z:SITE.yard.centre.z}, CLOSE);
    assert.equal(api.stats().confetti.count, 0);
    api.update({x:SITE.yard.centre.x+80,z:SITE.yard.centre.z}, CLOSE);
    assert.equal(api.stats().confetti.count, [120,300,800,1500][tier]);
    api.update(SITE.flagpole, START + 18*60000);
    assert.equal(api.stats().confetti.count, [120,300,800,1500][tier]);
    api.update(SITE.flagpole, START + 20*60000);
    assert.equal(api.stats().confetti.count, 0);
    api.dispose(); second.dispose();
  });
}

test('NQ11 150 m boundary, no far-frame work, 30 second eviction and rebuild', () => {
  const {api} = make();
  const far = {x:SITE.yard.centre.x+151,z:SITE.yard.centre.z};
  api.update(far, DECOR); assert.equal(api.stats().built, false);
  api.update({x:SITE.yard.centre.x+150,z:SITE.yard.centre.z}, DECOR);
  assert.equal(api.stats().built, true);
  const frames = api.stats().frames;
  for (let i=0;i<100;i++) api.update(far, DECOR+i*100);
  assert.equal(measure(api.group).calls, 0); assert.equal(api.stats().frames, frames);
  assert.equal(api.stats().props.calls, 0); assert.equal(api.stats().confetti.count, 0);
  assert.deepEqual(api.visibleKinds(), []); assert.deepEqual(api.colliders(), []);
  api.update(far,DECOR+29999); assert.equal(api.stats().built,true);
  const counts = new Map([...resources(api.group)].map(r=>[r,0]));
  for(const r of counts.keys())r.addEventListener('dispose',()=>counts.set(r,counts.get(r)+1));
  api.update(far,DECOR+30000); assert.equal(api.stats().built,false);
  for(const count of counts.values())assert.equal(count,1);
  const builds=api.stats().builds;
  api.update(SITE.flagpole,DECOR+31000); assert.equal(api.stats().builds,builds+1);
  assert.deepEqual(api.visibleKinds().sort(),FULL);api.dispose();
});

const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function pointDistance(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],v=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p[0]-a[0]-v*dx,p[1]-a[1]-v*dz);}
function edgeDistance(a,b,c,d){if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return 0;return Math.min(pointDistance(a,c,d),pointDistance(b,c,d),pointDistance(c,a,b),pointDistance(d,a,b));}
test('NQ11 footprint polygons stay in the yard and clear both 3 m pedestrian corridors', () => {
  const {api}=open(3), footprints=api.colliders();
  assert.deepEqual(footprints.map(c=>c.kind).sort(),['board','photo_frame','stage','stall_a','stall_b']);
  const fp=[SITE.flagpole.x,SITE.flagpole.z];
  for(const item of footprints){
    assert.equal(item.ring.length,4);
    for(const p of item.ring)assert.ok(inYard(...p),JSON.stringify({kind:item.kind,uv:toSide(...p)}));
    for(let i=0;i<4;i++){
      const a=item.ring[i],b=item.ring[(i+1)%4];
      assert.ok(pointDistance(fp,a,b)>=.7,item.kind+' pole clearance');
      for(const walk of SITE.gateWalkways){const points=[[walk.x,walk.z],[walk.inner.x,walk.inner.z],fp];
        for(let j=0;j<2;j++)assert.ok(edgeDistance(a,b,points[j],points[j+1])>=1.5,item.kind+' corridor');}
    }
  }
  api.dispose();
});

test('NQ11 rest sheets enclose the pinned real static flag rectangle and ripple only outward', async () => {
  const {makeCtx,TARGETS}=await import('../../js/lm/index.js');
  const {groundHeightNoDeck}=await import('../../js/terrain.js');
  const {default:lm}=await import('../../js/lm/thptnq.js');
  const {k,pend}=makeCtx('thptnq',TARGETS.thptnq,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},null);
  lm.build(k);
  const red=new THREE.Color(0xd02a22),points=[];
  for(const B of pend.builders)for(const b of B.bufs.values())for(let i=0;i<b.p.length;i+=3)
    if(Math.hypot(b.p[i]-SITE.flagpole.x,b.p[i+2]-SITE.flagpole.z)<2&&[red.r,red.g,red.b].every((c,j)=>Math.abs(c-b.c[i+j])<1e-5))points.push(b.p.slice(i,i+3));
  assert.equal(points.length,8);
  const pinned=[[-241.23509248836356,11.86,246.68835178778798],[-241.51152529093883,11.86,245.21404350738652],[-241.51152529093883,12.85,245.21404350738652],[-241.23509248836356,12.85,246.68835178778798]];
  for(const p of pinned)assert.ok(points.some(q=>p.every((v,i)=>Math.abs(v-q[i])<1e-8)));
  const {api}=open(3,OFF);api.group.updateMatrixWorld(true);
  const cloth=api.group.getObjectByName('nq_yard_flag');
  assert.ok(cloth);const inv=cloth.matrixWorld.clone().invert();
  const pos=cloth.geometry.attributes.position;
  const xs=[],ys=[],zs=[];for(let i=0;i<pos.count;i++){xs.push(pos.getX(i));ys.push(pos.getY(i));zs.push(pos.getZ(i));}
  const width=Math.max(...xs)-Math.min(...xs),height=Math.max(...ys)-Math.min(...ys);
  assert.ok(width>=1.5*1.04);assert.ok(height>=.99*1.04);
  assert.ok(Math.min(...zs)<=-.03&&Math.max(...zs)>=.03);
  for(const p of pinned){const q=new THREE.Vector3(...p).applyMatrix4(inv);assert.ok(q.x>=Math.min(...xs)&&q.x<=Math.max(...xs));assert.ok(q.y>=Math.min(...ys)&&q.y<=Math.max(...ys));assert.ok(Math.abs(q.z)<.01);}
  assert.equal(cloth.geometry.userData.sheets,2);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader};
  cloth.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/nqSide/);assert.match(shader.vertexShader,/0\.5 \+ 0\.5 \* sin/);
  const first=shader.uniforms.nqTime.value;api.update(SITE.flagpole,OFF+1000);assert.equal(shader.uniforms.nqTime.value,first+1);
  api.dispose();
});

test('NQ11 text atlas is deterministic, NFC, bilingual, brand-clean and rejects raw strings', async t => {
  assert.ok(yardModule);
  const {paintYardAtlas,YARD}=await import('../../js/nq/tex/banner.js');
  const raw=JSON.parse(source('content/nq/yard.json'));
  const leaves=Object.values(raw);for(const leaf of leaves)for(const lang of ['vi','en']){assert.equal(typeof leaf[lang],'string');assert.ok(leaf[lang].trim());assert.equal(leaf[lang],leaf[lang].normalize('NFC'));}
  for(const lang of ['vi','en']){
    const a=fakeCanvas(),b=fakeCanvas();paintYardAtlas(a.getContext('2d'),YARD,lang);paintYardAtlas(b.getContext('2d'),YARD,lang);
    const hash=commands=>createHash('sha256').update(JSON.stringify(commands)).digest('hex');
    assert.equal(hash(a.commands),hash(b.commands));
    t.diagnostic('NQ11_ATLAS_HASH '+lang+' '+hash(a.commands));
    const texts=a.commands.filter(c=>c[0]==='fillText').map(c=>c[1]);
    assert.deepEqual(texts.slice().sort(),leaves.map(v=>v[lang]).sort());
    assert.deepEqual(scanBrandText('content/nq/yard.json',source('content/nq/yard.json')).hits,[]);
  }
  assert.throws(()=>paintYardAtlas(fakeCanvas().getContext('2d'),'raw'),TypeError);
});

test('NQ11 national flag canvas has 3:2 field, five star points and no text', () => {
  const {api,canvases}=open();
  const cv=canvases.find(c=>c.commands.some(x=>x[0]==='lineTo')&&!c.commands.some(x=>x[0]==='fillText'));
  assert.ok(cv);assert.equal(cv.width/cv.height,1.5);
  assert.equal(cv.commands.filter(c=>c[0]==='lineTo').length,9);
  assert.ok(cv.commands.some(c=>c[0]==='set'&&c[1]==='fillStyle'&&c[2]==='#da251d'));
  api.dispose();
});

test('NQ11 injected board texture stays borrowed; every owned resource is freed once', t => {
  const borrowed=new THREE.Texture();let borrowedDisposals=0;borrowed.addEventListener('dispose',()=>borrowedDisposals++);
  for(const tier of [0,1,2,3]){
    const {api}=open(tier,CLOSE,{boardTexture:borrowed});
    for(const [mode,time] of [['decor',DECOR],['off-window',OFF],['confetti',CLOSE]]){
      api.update(SITE.flagpole,time);
      const s=api.stats(),calls=tier<2?4:8,tris=tier<2?3500:10000;
      assert.equal(s.props.calls,mode==='off-window'?3:4);
      assert.equal(s.props.triangles,[1580,1844,6116,7004][tier]-(mode==='off-window'?12:0));
      assert.ok(s.props.calls<=calls);assert.ok(s.props.triangles<=tris);
      t.diagnostic('NQ11_BUDGET '+JSON.stringify({variant:'injected',tier,mode,...s.props,callLimit:calls,triangleLimit:tris,
        callHeadroom:calls-s.props.calls,triangleHeadroom:tris-s.props.triangles,confetti:s.confetti}));
    }
    const counts=new Map([...resources(api.group)].filter(r=>r!==borrowed).map(r=>[r,0]));
    for(const r of counts.keys())r.addEventListener('dispose',()=>counts.set(r,counts.get(r)+1));
    api.dispose();api.dispose();api.update(SITE.flagpole,CLOSE);
    for(const count of counts.values())assert.equal(count,1);
    assert.equal(api.group.children.length,0);assert.equal(borrowedDisposals,0);
  }
  borrowed.dispose();
});

test('NQ11 shipped JS has no Vietnamese literals, direct text sinks, time reads or event emission', () => {
  for(const path of ['js/nq/yard/props.js','js/nq/yard/flag.js','js/nq/yard/confetti.js','js/nq/yard/decor.js','js/nq/tex/banner.js']){
    const s=source(path);assert.doesNotMatch(s,/[^\x00-\x7f]/);
    assert.doesNotMatch(s,/\.(?:fillText|strokeText|textContent)\b|Date\.now|new Date|dispatchEvent/);
    assert.deepEqual(scanBrandText(path,s).hits,[]);
  }
});

test('NQ11 every textured prop faces into the yard', async () => {
  const { yardLayout } = await import('../../js/nq/yard/decor.js');
  const L = yardLayout(SITE), c = SITE.yard.centre, D = Math.PI / 180;
  for (const [name, s] of Object.entries({ photo: L.photo, stage: L.stage, board: L.display, stall_a: L.stalls[0], stall_b: L.stalls[1] }))
    assert.ok(Math.sin(s.yaw * D) * (c.x - s.x) + Math.cos(s.yaw * D) * (c.z - s.z) > 0, name + ' faces out of the yard');
});

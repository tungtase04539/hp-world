await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const NAME = 'ds_chua_hang_doson';
const MODULE_URL = new URL('../../js/lm/ds_chua_hang_doson.js', import.meta.url);
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
async function load() {
  try { return await import(MODULE_URL.href); }
  catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && e.url === MODULE_URL.href) return {}; throw e; }
}
async function required() { const m = await load(); assert.ok(m.default?.build, 'M2L4 module missing'); return m; }
function child(mode, tier = 3) {
  const r = spawnSync(process.execPath, [SELF, '--probe', mode], {
    cwd: ROOT, env: { ...process.env, HP_TIER: String(tier) }, encoding: 'utf8', timeout: 90000, maxBuffer: 8 << 20,
  });
  assert.equal(r.error, undefined, r.stdout + r.stderr);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').at(-1));
}
function frozen(o) { assert.ok(Object.isFrozen(o)); for (const v of Object.values(o)) if (v && typeof v === 'object') frozen(v); }
const close = (a, b, eps = .001) => assert.ok(Math.abs(a-b) <= eps, `${a} != ${b} (+/-${eps})`);
const local = (x,z) => { const c=Math.cos(.4615),s=Math.sin(.4615),dx=x-11526,dz=z-16579; return [dx*c-dz*s,dx*s+dz*c]; };
function inside(p, P) { let yes=false; for(let i=0,j=P.length-1;i<P.length;j=i++) {const a=P[j],b=P[i]; if((a[1]>p[1])!==(b[1]>p[1]) && p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes; }

function rockSurfaces(buffers,y0) {
  const triangles=[];
  for(const b of buffers.filter(b=>b.mk==='stucco'))for(let j=0;j<b.i.length;j+=3) {
    const ids=b.i.slice(j,j+3),points=ids.map(i=>{const [x,z]=local(b.p[i*3],b.p[i*3+2]);return [x,b.p[i*3+1]-y0,z];});
    triangles.push({points,colours:ids.map(i=>b.c.slice(i*3,i*3+3))});
  }
  return triangles;
}
function assertRockEnds(triangles) {
  const heights=x=>triangles.flatMap(t=>t.points).filter(p=>Math.abs(p[0]-x)<1e-5&&p[2]<-18.7).map(p=>p[1]);
  for(const [end,shoulder]of [[-9,-8],[15,14]]) {
    const caps=triangles.filter(t=>t.points.every(p=>Math.abs(p[0]-end)<.65));
    assert.ok(caps.length>0,'rock end cap exists');
    const xs=caps.flatMap(t=>t.points.map(p=>p[0]));
    assert.ok(Math.max(...xs)-Math.min(...xs)>.12,'rock end cap is a planar vertical cut');
    const edge=heights(end),inner=heights(shoulder);assert.ok(edge.length&&inner.length,'crest taper probes exist');
    assert.ok(Math.max(...edge)+1<Math.max(...inner),'rock crest must taper into grade at each end');
  }
  const front=triangles.filter(t=>t.points.every(p=>p[1]>4&&p[2]>-22&&p[2]<-18.7));
  assert.ok(front.length>20,'front rock colour probe exists');
  const varied=front.filter(t=>t.colours.some(c=>c.some((v,i)=>Math.abs(v-t.colours[0][i])>1e-5)));
  assert.ok(varied.length>front.length*.8,'rock colour must vary across vertices instead of grid cells');
}

async function importProbe() {
  const T=await import('three');
  let canvases=0,materials=0;
  const create=document.createElement;
  document.createElement=function(name,...args){if(name==='canvas')canvases++;return create.call(this,name,...args);};
  Object.defineProperty(T.Material.prototype,'isMaterial',{configurable:true,set(v){materials++;Object.defineProperty(this,'isMaterial',{value:v,writable:true,configurable:true});}});
  const m=await required();
  assert.equal(canvases,0);assert.equal(materials,0);
  assert.deepEqual(Object.keys(m.default),['build']);
  delete T.Material.prototype.isMaterial;document.createElement=create;
  return {canvases,materials};
}
async function geometryProbe() {
  const m=await required(),T=await import('three');
  const {makeCtx}=await import('../../js/lm/index.js');
  const terrain=await import('../../js/terrain.js');
  const tier=+process.env.HP_TIER;
  const grounds=[['terrain',terrain.groundHeightNoDeck],['flat',()=>2],['slope',(x,z)=>2+local(x,z)[0]/6]];
  const results=[];
  for(const [groundName,ground] of grounds) {
    const build=()=>{const world={lmMasses:[],facadeMats:[],roadNet:null};const c=makeCtx(NAME,m.TARGET,{world,LAND_H:2,groundHeightNoDeck:ground},null);return {...c,info:m.default.build(c.k)};};
    const {k,pend,info}=build(),buffers=pend.builders.flatMap(B=>[...B.bufs.values()].filter(b=>b.i.length));
    assert.equal(info.tier,tier);close(k.F.y0,info.y0);close(k.F.th,.4615);
    let groundMax=-Infinity;for(const [half,z0,z1]of [[7,-.6,-10.6],[6,-10.6,-17.6]])for(let x=-half;x<=half;x++)for(let z=z0;z>=z1-.00001;z-=1)groundMax=Math.max(groundMax,ground(...m.localToWorld(x,z)));
    close(info.y0,groundMax+.05);
    const tris=buffers.reduce((n,b)=>n+b.i.length/3,0),calls=buffers.length;
    assert.ok(tris <= m.BUDGET[tier>=2?3:1],`${tris} over budget`);
    assert.ok(tris >= (tier>=2?9000:2500),`${tris} below geometry floor`);
    assert.ok(calls <= m.BUDGET.calls);
    const all=[],triangles=[];
    for(const b of buffers) {
      assert.equal(b.bk,'core');
      for(const key of ['p','n','c','u','e']) {assert.ok(b[key]?.every(Number.isFinite),`${key} finite`);}
      assert.equal(b.e.length,b.p.length/3*2);
      for(let i=0;i<b.n.length;i+=3)close(Math.hypot(...b.n.slice(i,i+3)),1,1e-5);
      for(const i of b.i)assert.ok(Number.isInteger(i)&&i>=0&&i<b.p.length/3);
      const points=[];
      for(let i=0;i<b.p.length;i+=3) {
        const [x,z]=local(b.p[i],b.p[i+2]),y=b.p[i+1]-info.y0,p=[x,y,z];points.push(p);all.push({p,mk:b.mk,e:b.e[i/3*2],ny:b.n[i+1]});
        assert.ok(x>=-10.006&&x<=16.006&&z>=-35.006&&z<=4.000001,`outside site ${p}`);
        assert.ok(local(Math.fround(b.p[i]),Math.fround(b.p[i+2]))[1]<=4,'Float32 road clearance');
      }
      const volumes=[[-1.55,.05,-.599,1.55,3.3,.599],[4.1,.7,-21.5,7.9,3.0,-19.1],[-1.2,.36,-12.05,1.2,2.45,-11.65]];
      for(let j=0;j<b.i.length;j+=3) {
        const triangle=new T.Triangle(...b.i.slice(j,j+3).map(i=>new T.Vector3(...points[i])));triangles.push({triangle,mk:b.mk});
        for(const v of volumes)assert.equal(new T.Box3(new T.Vector3(...v.slice(0,3)),new T.Vector3(...v.slice(3))).intersectsTriangle(triangle),false,`blocked clear volume ${v}: ${JSON.stringify(triangle)}`);
      }
    }
    const rayDistance=(origin,direction)=>{const ray=new T.Ray(new T.Vector3(...origin),new T.Vector3(...direction)),hit=new T.Vector3();let d=Infinity;for(const {triangle} of triangles)if(ray.intersectTriangle(triangle.a,triangle.b,triangle.c,false,hit))d=Math.min(d,hit.distanceTo(ray.origin));return d;};
    close(rayDistance([0,1,0],[1,0,0]),1.6,.001);
    close(rayDistance([0,1,0],[-1,0,0]),1.6,.001);
    close(rayDistance([0,1,0],[0,1,0])+1,3.8,.001);
    for(const x of [-3,3]) {
      close(rayDistance([x,1,0],[1,0,0])+.0,.7,.001);
      close(rayDistance([x,1,0],[0,1,0])+1,2.6,.001);
    }
    // Probe emitted surfaces, independently of PLAN and build metadata.
    const points=(mk,pred)=>all.filter(v=>v.mk===mk&&pred(v)).map(v=>v.p);
    const extent=(P,axis)=>{assert.ok(P.length,'surface probe empty');return Math.max(...P.map(p=>p[axis]))-Math.min(...P.map(p=>p[axis]));};
    const court=points('stone',v=>Math.abs(v.p[1])<1e-7&&v.p[2]>=-10.60001&&v.p[2]<=-.59999);
    close(extent(court,0),14,.1);close(extent(court,2),10,.1);
    const hall=points('stone',v=>Math.abs(v.p[1]-.3)<1e-7&&v.p[2]<=-10.5999&&v.p[2]>=-17.60001);
    close(extent(hall,0),12,.1);close(extent(hall,2),7,.1);
    const roof=points('tileVN',v=>v.p[2]<-9);
    close(Math.max(...roof.map(p=>p[1])),6,.3);
    assert.ok(roof.some(p=>Math.abs(p[1]-3)<.05),'hall eave 3m');
    const gateRoof=points('tileVN',v=>Math.abs(v.p[2])<2);close(Math.max(...gateRoof.map(p=>p[1])),5,.01);
    for(const sign of [-1,1])close(Math.max(...gateRoof.filter(p=>p[0]*sign>3.2).map(p=>p[1])),4.2,.01);
    const mouth=all.filter(v=>Math.abs(v.p[2]+19)<1e-7&&v.p[0]>=3.9999&&v.p[0]<=8.0001&&v.p[1]>=.5999&&v.p[1]<=3.6001).map(v=>v.p);
    close(extent(mouth,0),4,.1);close(extent(mouth,1),3,.1);
    for(const v of all.filter(v=>v.mk==='stone'&&v.ny>.99)) {
      assert.ok(v.p[1]+info.y0>=ground(...m.localToWorld(v.p[0],v.p[2]))-1e-6,'floor below terrain');
    }
    assert.ok(Math.min(...points('stone',()=>true).map(p=>p[1]))+info.y0 <= info.groundMin-.4999,'skirt depth');
    assert.ok(Math.min(...points('stucco',v=>v.p[2]<-18.7).map(p=>p[1]))+info.y0 <= info.groundMin-2.9999,'rock depth');
    // The 14/16.5/12 crest anchors sit inside the two-metre end tapers.
    for(const [x,height]of [[-7,14],[3,16.5],[13,12]])close(Math.max(...points('stucco',v=>v.p[2]<-18.7&&Math.abs(v.p[0]-x)<.00001).map(p=>p[1])),height,.01);
    assertRockEnds(rockSurfaces(buffers,info.y0));
    // Exclude the inward-displaced end caps, which also have buried side normals.
    const slopeTop=all.filter(v=>v.mk==='stucco'&&v.p[2]<-23&&v.p[2]>-33.9&&v.p[0]>-8.4&&v.p[0]<14.4);assert.ok(slopeTop.length>20);assert.ok(slopeTop.every(v=>v.ny>0),'back slope faces sky');
    assert.ok(all.some(v=>v.e>0&&v.p[0]>5&&v.p[0]<7&&v.p[2]<-21.5),'altar emission');
    for(const side of [-1,1])assert.ok(all.some(v=>v.e>0&&v.p[0]*side>2&&v.p[2]>.6&&v.p[2]<2),'lantern emission');
    assert.ok(info.steps.count<=30);assert.ok(info.steps.rise<=.170001);
    assert.equal(pend.solids.length,8);assert.equal(pend.colliders.length,3);assert.equal(pend.plants.length,0);
    const rings=pend.solids.map(s=>s.ring.map(p=>local(...p)));
    for(const probe of [[0,0],[6,-20],[0,-11.9]])assert.ok(!rings.some(P=>inside(probe,P)),`collision blocks ${probe}`);
    const rock=rings.at(-1);assert.ok(rock.length>=8);assert.ok(inside([0,-25],rock));assert.ok(!inside([6,-20.5],rock));
    assert.equal(pend.colliders[0][2],.7);assert.deepEqual(pend.colliders.slice(1).map(c=>c[2]),[.35,.35]);
    assert.ok(info.courtyard.trees.every(t=>t.tris<=500));
    const digest=c=>{const h=createHash('sha256');for(const B of c.pend.builders)for(const b of B.bufs.values())for(const key of ['p','n','c','u','e','i'])h.update(Buffer.from((key==='i'?new Uint32Array(b[key]):new Float64Array(b[key])).buffer));return h.digest('hex');};
    const hash=digest({pend});assert.equal(hash,digest(build()),'deterministic geometry');
    results.push({tier,ground:groundName,tris,calls,y0:info.y0,groundMin:info.groundMin,groundMax:info.groundMax,hash,steps:info.steps});
  }
  // A cliff is handled explicitly instead of silently emitting >30 risers.
  const cliff=makeCtx(NAME,m.TARGET,{world:{lmMasses:[],facadeMats:[]},groundHeightNoDeck:(x,z)=>local(x,z)[1]>3?-100:2},null);
  const cliffInfo=m.default.build(cliff.k);assert.ok(cliffInfo.warn);assert.equal(cliffInfo.steps.terrace,true);assert.equal(cliffInfo.steps.count,0);
  for(const B of cliff.pend.builders)for(const b of B.bufs.values())if(b.mk==='stone')for(let i=0;i<b.p.length;i+=3)if(b.n[i+1]>.99)assert.ok(b.p[i+1]>=cliff.k.ground(b.p[i],b.p[i+2])-1e-6,'overflow terrace floor below ground');
  return results;
}

async function fixProbe(mode) {
  const m=await required(),{makeCtx}=await import('../../js/lm/index.js');
  const ground=mode==='overflow'?(x,z)=>local(x,z)[1]>3?-100:2:()=>2;
  const c=makeCtx(NAME,m.TARGET,{world:{lmMasses:[],facadeMats:[]},groundHeightNoDeck:ground},null),info=m.default.build(c.k);
  const buffers=c.pend.builders.flatMap(B=>[...B.bufs.values()]);
  if(mode==='overflow') {
    for(const b of buffers.filter(b=>b.mk==='stone'))for(let i=0;i<b.p.length;i+=3)if(b.n[i+1]>.99)assert.ok(b.p[i+1]>=c.k.ground(b.p[i],b.p[i+2])-1e-6,'overflow terrace floor below ground');
    assert.equal(info.steps.count,0);assert.equal(info.steps.rise,0);assert.equal(info.steps.landingY,info.y0);assert.ok(info.warn);
  } else assertRockEnds(rockSurfaces(buffers,info.y0));
  return {mode,tier:info.tier,ok:true};
}

if(process.argv.includes('--probe')) {
  const mode=process.argv[process.argv.indexOf('--probe')+1];
  console.log(JSON.stringify(await (mode==='import'?importProbe():['overflow','rock'].includes(mode)?fixProbe(mode):geometryProbe())));
} else {
  test('M2L4 module exports BUDGET',async()=>{const mod=await load();assert.deepEqual(mod.BUDGET,{3:20000,1:7000,calls:5},'M2L4 module missing');});
  test('M2L4 exports immutable metadata and imports without allocations',async()=>{
    const m=await required();assert.equal(m.NAME,NAME);assert.deepEqual(m.TITLE,{vi:'Chùa Hang (Đồ Sơn)',en:'Hang Pagoda (Đồ Sơn)'});
    for(const o of [m.BUDGET,m.TITLE,m.TARGET,m.PLAN])frozen(o);
    assert.deepEqual(m.TARGET.center,[11526,16579]);assert.equal(m.TARGET.key,NAME);assert.equal(m.TARGET.title,m.TITLE.vi);assert.deepEqual(m.TARGET.legacy,{});
    assert.deepEqual(m.TARGET.site,[[ -10,-35],[16,-35],[16,4],[-10,4]].map(p=>m.localToWorld(...p).map(n=>+n.toFixed(2))));
    close(m.localToWorld(0,0)[0],11526);close(m.localToWorld(0,0)[1],16579);assert.deepEqual(child('import'),{canvases:0,materials:0});
  });
  test('M2L4 stays absent from production activation and import graphs',async()=>{
    await required();const registry=await import('../../js/lm/registry.js'),{TARGETS}=await import('../../js/lm/index.js');
    for(const table of [registry.LM_MODULES,registry.LM_BUDGETS,registry.LM_REPLACES,TARGETS])assert.equal(Object.hasOwn(table,NAME),false);
    assert.equal(registry.LM_OPT_IN.includes(NAME),false);
    const files=[];function walk(p){for(const e of fs.readdirSync(path.join(ROOT,p),{withFileTypes:true})){const n=path.posix.join(p,e.name);if(e.isDirectory())walk(n);else files.push(n);}}
    walk('js');walk('content');files.push('index.html','sw.js');
    assert.deepEqual(files.filter(p=>read(p).includes(NAME)),[`js/lm/${NAME}.js`]);
    const source=read(`js/lm/${NAME}.js`);assert.doesNotMatch(source,/Math\.random|Date\.now|Meshy|Google|Street View|audit\//i);
    const {lexJavaScript}=await import('../../tools/ci_brand_grep.mjs');
    const vi=/[ăâđêôơưĂÂĐÊÔƠƯ\u0300\u0301\u0303\u0309\u0323\u1ea0-\u1ef9àáãèéìíòóõùúýÀÁÃÈÉÌÍÒÓÕÙÚÝ]/u;
    const titleStart=source.indexOf('export const TITLE = '),titleEnd=source.indexOf(';',titleStart);
    const vietnamese=lexJavaScript(source).spans.filter(s=>['string','template'].includes(s.kind)&&vi.test(source.slice(s.start,s.end)));
    assert.equal(vietnamese.length,2);assert.ok(vietnamese.every(s=>s.start>titleStart&&s.end<titleEnd));
    const {scanJsLiterals}=await import('../../tools/check_i18n_js.mjs');
    // The shared scanner must accept the frozen vi/en title pair.
    assert.equal(typeof scanJsLiterals,'function');
    assert.deepEqual(scanJsLiterals(source,{file:`js/lm/${NAME}.js`}),[]);
    assert.deepEqual([...source.matchAll(/^import .*? from ['"](.+?)['"]/gm)].map(m=>m[1]),['./kit.js']);
  });
  test('M2L4F overflow terrace has no buried upward stone surface',async()=>{await required();for(const tier of [0,1,2,3])assert.equal(child('overflow',tier).ok,true);});
  test('M2L4F rock ends are displaced and tapered with spatial vertex colour',async()=>{await required();for(const tier of [0,1,2,3])assert.equal(child('rock',tier).ok,true);});
  const tiers=[];
  for(const tier of [0,1,2,3])test(`M2L4 T${tier}: terrain, dimensions, clearance, collision, emission and determinism`,async t=>{
    await required();const result=child('geometry',tier);tiers[tier]=result;t.diagnostic(JSON.stringify(result));
  });
  test('M2L4 LOD is monotone on all ground fixtures',async()=>{await required();assert.equal(tiers.length,4);for(let i=0;i<3;i++)for(let g=0;g<3;g++)assert.ok(tiers[i][g].tris<=tiers[i+1][g].tris);});
}

await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

const moduleUrl=new URL('../tools/gfx/ring_lib/surface.mjs',import.meta.url);
const surface=await import(moduleUrl.href).catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===moduleUrl.href)return {};
  throw error;
});

test('RSURFB elevated bridge cells are non-null',async()=>{
  const terrain=surface.ringTerrain(),nullKeys=[];
  for(const key of ['-1,22','-2,22','16,4']){
    const result=await surface.ringSurfaceCell({key,terrain});
    if(result.cell===null)nullKeys.push(key);
  }
  assert.deepEqual(nullKeys, [], 'RSURFB null elevated cells: ' + nullKeys.join(';'));
});

const {readRing}=await import('../tools/data/ring_common.mjs');
const {bbox,segDist}=await import('../tools/bgeom.mjs');
const {roadHW,ROAD_TOP}=await import('../js/xsection.js');
const root=new URL('../',import.meta.url),read=p=>JSON.parse(fs.readFileSync(new URL(p,root)));
const fixture=read('tests/fixtures/ring_surface_elevated/r0.json'),expected=read('tests/fixtures/ring_surface_elevated/expected.json');
const real=Object.fromEntries(['roads','graph','water','features','sectors'].map(k=>[k,readRing('tools/data/ring',k)]));
const E=real.graph.edges.filter(e=>e.br==='viaduct'||e.br==='yes'&&e.layer>=2);
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const digest=v=>createHash('sha256').update(JSON.stringify(stable(v))).digest('hex');
const round=v=>Math.round(v*1e6)/1e6;
const normalized=v=>JSON.parse(JSON.stringify(v,(_k,x)=>typeof x==='number'?round(x):x));
const list=v=>v.map(x=>JSON.stringify(stable(normalized(x)))).sort();
const unpack=a=>{const b=Buffer.from(a.data,'base64');return new globalThis[a.type](b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const box=k=>{const[x,z]=k.split(',').map(Number);return[x*450,z*450,(x+1)*450,(z+1)*450];};
const inside=(k,x,z)=>{const b=box(k);return x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3];};
const nudge=(k,p)=>{const b=box(k);return p.map((v,i)=>Math.max(b[i]+.02,Math.min(b[i+2]-.02,v)));};
const cls=c=>/^h/.test(c)?'h':c;
const rank=c=>({p:5,s:4,t:3,r:2,w:1,h:0}[cls(c)]??2);
const base=(t,c,x,z)=>Math.max(t.height(x,z),2)+ROAD_TOP+.004*rank(c);
function crossing(a,b,c,d){const ux=b[0]-a[0],uz=b[1]-a[1],vx=d[0]-c[0],vz=d[1]-c[1],den=ux*vz-uz*vx;if(Math.abs(den)<1e-10)return null;const t=((c[0]-a[0])*vz-(c[1]-a[1])*vx)/den,u=((c[0]-a[0])*uz-(c[1]-a[1])*ux)/den;return t>=-1e-9&&t<=1+1e-9&&u>=-1e-9&&u<=1+1e-9?[a[0]+ux*t,a[1]+uz*t]:null;}
function meets(poly,b){for(const [axis,edge,sign]of [[0,b[0],1],[0,b[2],-1],[1,b[1],1],[1,b[3],-1]]){const next=[];for(let i=0;i<poly.length;i++){const a=poly[i],c=poly[(i+1)%poly.length],da=sign*(a[axis]-edge),db=sign*(c[axis]-edge);if(da>=0)next.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);next.push(a.map((v,j)=>v+(c[j]-v)*t));}}poly=next;if(!poly.length)return false;}return true;}
const stripTouches=(e,k)=>{const half=roadHW({c:cls(e.c)}),b=box(k);for(let i=1;i<e.pts.length;i++){const a=e.pts[i-1],c=e.pts[i],len=Math.hypot(c[0]-a[0],c[1]-a[1]);if(!len)continue;const ux=(c[0]-a[0])/len,uz=(c[1]-a[1])/len,nx=-uz*half,nz=ux*half,A=[a[0]-.001*ux,a[1]-.001*uz],B=[c[0]+.001*ux,c[1]+.001*uz];if(meets([[A[0]+nx,A[1]+nz],[B[0]+nx,B[1]+nz],[B[0]-nx,B[1]-nz],[A[0]-nx,A[1]-nz]],b))return true;}return false;};
const A=real.sectors.sectors.filter(s=>s.world!=='out'&&E.some(e=>stripTouches(e,s.key))).map(s=>s.key).sort();
const terrain=surface.ringTerrain(),cells=new Map();
const cell=async key=>{if(!cells.has(key))cells.set(key,await surface.ringSurfaceCell({key,terrain}));return cells.get(key);};

test('RSURFB fixtures match whole R0 surfaces and pinned canonical hashes',async()=>{
  let bytes=0;for(const f of fs.readdirSync(new URL('./fixtures/ring_surface_elevated/',import.meta.url)))bytes+=fs.statSync(new URL('./fixtures/ring_surface_elevated/'+f,import.meta.url)).size;assert.ok(bytes<=1024**2);
  for(const key of fixture.keys){const f=await surface.ringSurfaceCell({key,r0:fixture}),r=await cell(key);assert.ok(f.cell&&r.cell,key);assert.equal(digest(f.cell),digest(r.cell),key+' fixture versus complete R0');assert.equal(digest(r.cell),expected.surfaceSha256[key]);}
  for(const group of ['roads','features'])for(const [name,rows]of Object.entries(fixture[group])){const originals=new Set(real[group][name].map(r=>JSON.stringify(r)));for(const row of rows)assert.ok(originals.has(JSON.stringify(row)),group+'.'+name+' original row');}
  const originalEdges=new Set(real.graph.edges.map(e=>JSON.stringify(e)));for(const e of fixture.graph.edges)assert.ok(originalEdges.has(JSON.stringify(e)),'unmodified graph edge');
  assert.deepEqual(fixture.sectors.sectors,real.sectors.sectors.filter(s=>fixture.keys.includes(s.key)));
});

test('RSURFB whole affected census has decks, bounded grade, continuous boundaries and exact short list',{timeout:300000},async()=>{
  assert.deepEqual(A,expected.affectedKeys);const shorts=new Map(),profiles=new Map();let denseHits=0,boundaryHits=0,anchors=0;
  for(const key of A){const r=await cell(key);assert.ok(r.cell?.meshes.ground&&r.cell.meshes.roads,key);assert.deepEqual(r.unsupported,[]);assert.equal(r.diagnostics.roadOverWater,0,key+' ordinary water audit');
    for(const s of r.diagnostics.fallbacks.filter(s=>s.reason==='clearance-short'))shorts.set(JSON.stringify(s),s);
    for(const d of r.diagnostics.decks.filter(d=>d.kind==='elevated')){
      profiles.set(d.wayId+':'+JSON.stringify([d.pts[0].slice(0,2),d.pts.at(-1).slice(0,2)]),d);
      const edge=E.find(e=>e.w===d.wayId&&Math.hypot(e.pts[0][0]-d.pts[0][0],e.pts[0][1]-d.pts[0][1])<1e-6);assert.ok(edge);
      for(const [x,z,y]of d.pts)if(inside(key,x,z)){denseHits++;const hit=surface.sampleSurfaceY(r.cell,x,z,{kind:'deck'});assert.ok(Number.isFinite(hit),key+' dense '+d.wayId);assert.ok(hit>=y-surface.RING_SEAM_TOLERANCE.heightM,'top-most deck');}
      for(let i=1;i<d.pts.length;i++){const a=d.pts[i-1],b=d.pts[i],ds=Math.hypot(b[0]-a[0],b[1]-a[1]);if(ds<1e-7)continue;const da=a[2]-base(terrain,edge.c,...a),db=b[2]-base(terrain,edge.c,...b);assert.ok(Math.abs(db-da)/ds<=surface.RING_DECK_RULE.maxGrade+1e-6,d.wayId+' lift grade');
        for(const axis of [0,1])if(Math.floor(a[axis]/450)!==Math.floor(b[axis]/450)){const v=Math.max(Math.floor(a[axis]/450),Math.floor(b[axis]/450))*450,t=(v-a[axis])/(b[axis]-a[axis]),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];const lo=p.slice(),hi=p.slice();lo[axis]-=.02;hi[axis]+=.02;const keys=[lo,hi].map(q=>`${Math.floor(q[0]/450)},${Math.floor(q[1]/450)}`);if(!keys.every(k=>A.includes(k)))continue;const ys=[];for(let j=0;j<2;j++)ys.push(surface.sampleSurfaceY((await cell(keys[j])).cell,...nudge(keys[j],p),{kind:'deck'}));assert.ok(ys.every(Number.isFinite),d.wayId+' boundary');assert.ok(Math.abs(ys[0]-ys[1])<=surface.RING_SEAM_TOLERANCE.heightM,d.wayId+' boundary dy');boundaryHits++;}
      }
      for(const [id,p]of [[edge.a,d.pts[0]],[edge.b,d.pts.at(-1)]])if(inside(key,...p)&&real.graph.edges.some(e=>![...E].includes(e)&&[e.a,e.b].includes(id))){const ys=[];for(const dx of [-.1,0,.1])for(const dz of [-.1,0,.1]){const y=surface.sampleSurfaceY(r.cell,p[0]+dx,p[1]+dz,{kind:'road'});if(Number.isFinite(y))ys.push(y);}assert.ok(ys.some(y=>Math.abs(y-p[2])<=surface.RING_SEAM_TOLERANCE.heightM),d.wayId+' anchored road');anchors++;}
    }
  }
  assert.ok(denseHits>1000&&boundaryHits>0&&anchors>0);assert.equal(profiles.size,E.length);assert.deepEqual(list([...shorts.values()]),list(expected.clearanceShort));assert.ok(![...shorts.values()].some(s=>[894916681,894916682].includes(s.wayId)&&s.crossWayId===893200190));
});

test('RSURFB Da Do keeps primary 893200190 below the elevated motorway and deckTop agrees',async()=>{
  for(const edge of E.filter(e=>[894916681,894916682].includes(e.w)))for(const road of real.graph.edges.filter(e=>e.w===893200190))for(let i=1;i<edge.pts.length;i++)for(let j=1;j<road.pts.length;j++){const p=crossing(edge.pts[i-1],edge.pts[i],road.pts[j-1],road.pts[j]);if(!p)continue;const key=`${Math.floor(p[0]/450)},${Math.floor(p[1]/450)}`,r=await cell(key),low=surface.sampleSurfaceY(r.cell,...p,{kind:'road'}),high=surface.sampleSurfaceY(r.cell,...p,{kind:'deck'});assert.ok(Number.isFinite(low)&&Number.isFinite(high));assert.ok(Math.abs(low-base(terrain,road.c,...p))<=surface.RING_SEAM_TOLERANCE.heightM);assert.ok(high-low>=surface.RING_DECK_RULE.clearM-surface.RING_SEAM_TOLERANCE.heightM);assert.ok(Math.abs(terrain.deckTop(...p)-high)<=surface.RING_SEAM_TOLERANCE.heightM);assert.equal(surface.sampleSurfaceY(JSON.parse(JSON.stringify(r.cell)),...p,{kind:'deck'}),high);}
});

test('RSURFB ordinary neighbour cells retain their BASE canonical hashes',async()=>{
  assert.ok(Object.hasOwn(expected.baseShas,'-14,10'));for(const [key,sha]of Object.entries(expected.baseShas)){assert.ok(!A.includes(key));assert.equal(digest((await cell(key)).cell),sha,key);}
});

test('RSURFB anchored layer 2 is a trapezoid; degenerate bridge rejects only its touched square',async()=>{
  const r0={roads:{roads:[],alleys:[],areas:[]},graph:{edges:[{w:1,a:1,b:2,br:'yes',layer:2,c:'r',pts:[[50,100],[350,100]]},{w:2,a:3,b:1,c:'r',pts:[[20,100],[50,100]]},{w:3,a:2,b:4,c:'r',pts:[[350,100],[380,100]]}]},features:{landuse:[],poi:[]},water:{polygons:[]}};
  const t={height:()=>2,isWater:()=>false,terrainWet:()=>false,osmWet:()=>false,outsideWorld:()=>false};
  const before=JSON.stringify(r0),r=await surface.ringSurfaceCell({key:'0,0',r0,terrain:t}),d=r.diagnostics.decks.find(d=>d.kind==='elevated');assert.ok(Object.isFrozen(surface.RING_DECK_RULE));assert.equal(surface.RING_DECK_RULE.clearM,5);assert.equal(surface.RING_DECK_RULE.maxGrade,.06);
  for(const [x,z,y]of d.pts){const lift=Math.min(.06*(x-50),.06*(350-x),5);assert.ok(Math.abs(y-base(t,'r',x,z)-lift)<1e-9);}
  assert.equal(JSON.stringify(r0),before);const g=r.cell.meshes.roads,a=unpack(g.aSurf);assert.ok(Array.from(a).some((v,i)=>i%4===3&&v===98));assert.ok(surface.sampleSurfaceY(r.cell,200,100,{kind:'deck'})>7);assert.equal(surface.sampleSurfaceY(r.cell,200,100,{kind:'road'}),null);
  for(const invalid of [{w:4,br:'yes',layer:2,c:'r',pts:[[100,100],[NaN,100]]},{w:5,a:5,b:6,br:'viaduct',c:'r',pts:[]}]){const bad={...r0,graph:{nodes:[{id:5,x:100,z:100},{id:6,x:200,z:100}],edges:[invalid]}};const near=await surface.ringSurfaceCell({key:'0,0',r0:bad,terrain:t}),far=await surface.ringSurfaceCell({key:'2,2',r0:bad,terrain:t});assert.equal(near.cell,null);assert.deepEqual(near.unsupported,[{wayId:invalid.w,reason:'degenerate'}]);assert.ok(far.cell);assert.deepEqual(far.unsupported,[]);}
});

test('RSURFB every graph/road/alley crossing retains its clearance or its exact short diagnostic',{timeout:300000},async()=>{
  const ids=new Set(E.map(e=>e.w)),candidates=[...real.graph.edges.filter(e=>!E.includes(e)).map(e=>({id:e.w,c:e.c,pts:e.pts})),...real.roads.roads.filter(r=>!ids.has(r.id)),...real.roads.alleys.filter(r=>!ids.has(r.id)).map(r=>({...r,c:'h'}))];let count=0;
  for(const e of E){const eb=bbox(e.pts);for(const r of candidates){const rb=bbox(r.pts);if(eb[0]>rb[2]||eb[2]<rb[0]||eb[1]>rb[3]||eb[3]<rb[1])continue;for(let i=1;i<e.pts.length;i++)for(let j=1;j<r.pts.length;j++){const p=crossing(e.pts[i-1],e.pts[i],r.pts[j-1],r.pts[j]);if(!p)continue;const shared=[['a',e.pts[0]],['b',e.pts.at(-1)]].some(([end,q])=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6&&real.graph.edges.some(g=>g.w===r.id&&!E.includes(g)&&[g.a,g.b].includes(e[end])));if(shared)continue;const key=`${Math.floor(p[0]/450)},${Math.floor(p[1]/450)}`;if(!A.includes(key))continue;const result=await cell(key),y=surface.sampleSurfaceY(result.cell,...p,{kind:'deck'});assert.ok(Number.isFinite(y),e.w+' crossing '+r.id);const short=expected.clearanceShort.some(s=>s.wayId===e.w&&s.crossWayId===r.id);if(!short)assert.ok(y-base(terrain,r.c,...p)>=surface.RING_DECK_RULE.clearM-surface.RING_SEAM_TOLERANCE.heightM,e.w+' clearance over '+r.id);count++;}}}
  assert.ok(count>50,'real crossing census');
});

test('RSURFB fixture contains every halo or chain-near R0 row without rewriting sources',async()=>{
  const {pointInPoly}=await import('../tools/bgeom.mjs');
  const shape=r=>r.pts??r.outer??r.poly??(Number.isFinite(r.x)?[[r.x,r.z]]:[]),overlap=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1],boxes=fixture.keys.map(k=>box(k).map((v,i)=>v+(i<2?-60:60)));
  const close=(r,e)=>{const p=shape(r),q=e.pts;if(!p.length||!overlap(bbox(p),bbox(q).map((v,i)=>v+(i<2?-60:60))))return false;if(!r.pts&&p.length>=3&&q.some(([x,z])=>pointInPoly(p,x,z)))return true;for(const a of p)for(let j=1;j<q.length;j++)if(segDist(...a,...q[j-1],...q[j])<=60)return true;const end=r.pts?p.length-1:p.length;for(let i=0;i<end;i++)for(let j=1;j<q.length;j++){const a=p[i],b=p[(i+1)%p.length],c=q[j-1],d=q[j];if(crossing(a,b,c,d)||segDist(...c,...a,...b)<=60||segDist(...d,...a,...b)<=60)return true;}return false;};
  const chosen=new Set(E.filter(e=>boxes.some(b=>overlap(bbox(e.pts),b))));let changed=true;while(changed){changed=false;for(const e of E)if(!chosen.has(e)&&[...chosen].some(q=>[e.a,e.b].some(id=>[q.a,q.b].includes(id))||close(e,q))){chosen.add(e);changed=true;}}
  const selected=rows=>rows.filter(r=>{const p=shape(r);return p.length&&(boxes.some(b=>overlap(bbox(p),b))||[...chosen].some(e=>close(r,e)));});
  assert.deepEqual(fixture.chainEdges,[...chosen].map(e=>({w:e.w,a:e.a,b:e.b})));for(const group of ['roads','features'])for(const [name,rows]of Object.entries(fixture[group]))assert.deepEqual(rows,selected(real[group][name]),group+'.'+name);assert.deepEqual(fixture.graph.edges,selected(real.graph.edges));assert.deepEqual(fixture.water.polygons,selected(real.water.polygons));
});

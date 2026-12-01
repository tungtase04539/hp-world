await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const moduleUrl=new URL('../tools/gfx/ring_lib/surface.mjs',import.meta.url);
const m=await import(moduleUrl.href).catch(e=>{if(e.code==='ERR_MODULE_NOT_FOUND'&&e.url===moduleUrl.href)return {};throw e;});
const {sha,canonical,r0,read,elevated,dense,crossing,box,inside,affected,footprintTouches,unpack}=await import('./fixtures/ring_surface_elevated/oracle.mjs');
const {Grid,bbox}=await import('../tools/bgeom.mjs');
const {legacyRingSurfaces}=await import('../tools/qa/roadclear/roadclear3_legacy_capture.mjs'),legacy=await legacyRingSurfaces(); // ROADCLEAR3 A exact source undo for immutable shape pins only.
const {ROAD_TOP,roadHW}=await import('../js/xsection.js');
const data=r0(),sectors=read('tools/data/ring/sectors.json').sectors,terrain=m.ringTerrain({r0:data});
const A=affected(data,sectors),E=data.graph.edges.filter(elevated),cells=new Map();
const get=async key=>{if(!cells.has(key))cells.set(key,await m.ringSurfaceCell({key,r0:data,terrain}));return cells.get(key);};
const dir=new URL('./fixtures/ring_surface_elevated/',import.meta.url),fixture=JSON.parse(fs.readFileSync(new URL('r0.json',dir))),expected=JSON.parse(fs.readFileSync(new URL('expected.json',dir)));
const graphRoad=e=>({id:e.w,c:'pstrwh'.includes(e.c)&&e.c.length===1?e.c:e.c?.startsWith('h')?'h':'r'});
const base=(e,p)=>Math.max(terrain.height(...p),2)+ROAD_TOP+.004*({p:5,s:4,t:3,r:2,w:1,h:0}[graphRoad(e).c]);
const pair=c=>c.wayId+':'+c.crossWayId;
function events(){
  const source=[...data.graph.edges.filter(e=>!elevated(e)),...data.roads.roads.map(r=>({...r,w:r.id})),...data.roads.alleys.map(r=>({...r,w:r.id,c:'h'}))],segments=[],grid=new Grid(64),eids=new Set(E.map(e=>e.w));
  for(const e of source)if(!eids.has(e.w))for(let i=1;i<e.pts.length;i++){grid.insert(segments.length,bbox([e.pts[i-1],e.pts[i]]));segments.push({e,a:e.pts[i-1],b:e.pts[i]});}
  const out=[],seen=new Set();for(const e of E)for(let i=1;i<e.pts.length;i++)grid.query(bbox([e.pts[i-1],e.pts[i]]),k=>{const s=segments[k],hit=crossing(e.pts[i-1],e.pts[i],s.a,s.b);if(!hit)return;
    if(['a','b'].some(end=>e[end]!==undefined&&data.graph.edges.some(n=>!elevated(n)&&n.w===s.e.w&&[n.a,n.b].includes(e[end]))&&Math.hypot(hit.p[0]-e.pts[end==='a'?0:e.pts.length-1][0],hit.p[1]-e.pts[end==='a'?0:e.pts.length-1][1])<1e-6))return;
    const id=e.w+':'+s.e.w+':'+hit.p.map(v=>v.toFixed(6)).join(',');if(seen.has(id))return;seen.add(id);out.push({e,cross:s.e,p:hit.p});
  });return out;
}

test('RSURFB elevated bridge cells are non-null',async()=>{
  const nullKeys=[];
  for(const key of ['-1,22','-2,22','16,4'])if(!(await m.ringSurfaceCell({key})).cell)nullKeys.push(key);
  assert.deepEqual(nullKeys, [], 'RSURFB null elevated cells: ' + nullKeys.join(';'));
});

test('RSURFB real-data and hermetic fixture surfaces match their final pins',async()=>{
  for(const key of fixture.keys){const real=await get(key),small=await m.ringSurfaceCell({key,r0:fixture});assert.ok(real.cell&&small.cell);assert.equal(sha(canonical(small.cell)),sha(canonical(real.cell)),key+' fixture vs real');assert.equal(sha(canonical((await legacy.ringSurfaceCell({key,r0:data})).cell)),expected.surfaceSha256[key],key+' final pin after exact ROADCLEAR3 undo');}
  const sizes=fs.readdirSync(dir).reduce((n,f)=>n+fs.statSync(new URL(f,dir)).size,0);assert.ok(sizes<=1024**2,'fixture exceeds 1 MiB');
  const chains=new Set(E.filter(e=>fixture.keys.some(k=>footprintTouches(e,k))));let more=true;while(more){more=false;const nodes=new Set([...chains].flatMap(e=>[e.a,e.b]));for(const e of E)if(!chains.has(e)&&[e.a,e.b].some(n=>n!==undefined&&nodes.has(n))){chains.add(e);more=true;}}
  const halos=[...fixture.keys.map(k=>box(k).map((v,i)=>v+(i<2?-60:60))),...[...chains].flatMap(e=>e.pts.slice(1).map((p,i)=>bbox([e.pts[i],p]).map((v,j)=>v+(j<2?-60:60))))],selected=rows=>rows.filter(r=>{const p=r.pts??r.outer??r.poly??(Number.isFinite(r.x)?[[r.x,r.z]]:null);return p?.length&&halos.some(b=>{const a=bbox(p);return a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];});});
  for(const group of ['roads','features'])for(const [kind,rows]of Object.entries(fixture[group]))for(const row of selected(data[group][kind]))assert.ok(rows.some(r=>canonical(r)===canonical(row)),group+'.'+kind+' missing '+(row.id??row.w));
  for(const row of selected(data.graph.edges))assert.ok(fixture.graph.edges.some(r=>canonical(r)===canonical(row)),'graph halo row missing '+row.w);
  for(const row of selected(data.water.polygons))assert.ok(fixture.water.polygons.some(r=>canonical(r)===canonical(row)),'water row missing '+row.id);
  assert.deepEqual(fixture.sectors.sectors,sectors.filter(s=>fixture.keys.includes(s.key)));
});

test('RSURFB whole affected census has decks, bounded grade, continuous boundaries and exact short list',{timeout:300000},async()=>{
  assert.deepEqual(A.filter(k=>['3,6','3,7'].includes(k)),['3,6','3,7']);
  const tol=m.RING_SEAM_TOLERANCE.heightM,G=m.RING_DECK_RULE.maxGrade,byWay=new Map(),short=new Set(),diagnosed=new Set();let probes=0,boundaries=0,anchors=0,maxGrade=0,maxDy=0,maxAnchorDy=0;
  for(const key of A){const r=await get(key),b=box(key);assert.ok(r.cell,key+' null');assert.deepEqual(r.unsupported,[]);assert.ok(r.cell.meshes.ground&&r.cell.meshes.roads,key+' missing ground/roads');assert.equal(r.diagnostics.roadOverWater,0,key+' ordinary water audit');
    for(const c of r.diagnostics.clearanceShort??[])diagnosed.add(pair(c));
    for(const e of E.filter(e=>footprintTouches(e,key))){const p=r.diagnostics.decks.find(d=>d.wayId===e.w&&d.kind==='elevated'&&Math.hypot(d.pts[0][0]-e.pts[0][0],d.pts[0][1]-e.pts[0][1])<1e-6);assert.ok(p,key+' missing elevated way '+e.w);const id=e.w+':'+e.s;
      if(byWay.has(id))assert.deepEqual(p.pts,byWay.get(id).pts,'profile changed across cell '+key);else byWay.set(id,{...p,e});
      for(const q of dense(e.pts).filter(p=>inside(p,b))){const y=m.sampleSurfaceY(r.cell,...q,{kind:'deck'});assert.ok(Number.isFinite(y),key+' missing dense deck '+e.w+' '+q);probes++;}
      for(let i=1;i<p.pts.length;i++){const a=p.pts[i-1],z=p.pts[i],ds=Math.hypot(z[0]-a[0],z[1]-a[1]);if(ds<1e-7)continue;const grade=Math.abs((z[2]-base(e,z.slice(0,2)))-(a[2]-base(e,a.slice(0,2))))/ds;assert.ok(grade<=G+1e-6,e.w+' grade '+grade);maxGrade=Math.max(maxGrade,grade);}
    }
  }
  for(const {e,pts}of byWay.values()){
    for(const end of ['a','b']){const a=e.pts[end==='a'?0:e.pts.length-1],shared=data.graph.edges.some(n=>!elevated(n)&&[n.a,n.b].includes(e[end]));if(!shared)continue;const key=Math.floor(a[0]/450)+','+Math.floor(a[1]/450);if(!A.includes(key))continue;const r=await get(key),deck=m.sampleSurfaceY(r.cell,...a,{kind:'deck'}),road=m.sampleSurfaceY(r.cell,...a,{kind:'road'});assert.ok(Number.isFinite(deck)&&Number.isFinite(road),'anchor missing '+e.w+' '+a);const dy=Math.abs(deck-road);assert.ok(dy<=tol,'anchor dy '+e.w+' '+dy);maxAnchorDy=Math.max(maxAnchorDy,dy);anchors++;}
    for(let i=1;i<pts.length;i++){const a=pts[i-1],z=pts[i];for(const axis of [0,1]){if(Math.abs(z[axis]-a[axis])<1e-8)continue;const lo=Math.ceil(Math.min(a[axis],z[axis])/450),hi=Math.floor(Math.max(a[axis],z[axis])/450);for(let n=lo;n<=hi;n++){const t=(n*450-a[axis])/(z[axis]-a[axis]);if(t<0||t>1)continue;const p=a.slice(0,2).map((v,j)=>v+(z[j]-v)*t),u=[...p],v=[...p];u[axis]-=.02;v[axis]+=.02;const ka=Math.floor(u[0]/450)+','+Math.floor(u[1]/450),kb=Math.floor(v[0]/450)+','+Math.floor(v[1]/450);if(!A.includes(ka)||!A.includes(kb))continue;const ya=m.sampleSurfaceY((await get(ka)).cell,...u,{kind:'deck'}),yb=m.sampleSurfaceY((await get(kb)).cell,...v,{kind:'deck'});assert.ok(Number.isFinite(ya)&&Number.isFinite(yb),'boundary deck missing '+e.w+' '+p);const dy=Math.abs(ya-yb);assert.ok(dy<=tol,'boundary dy '+e.w+' '+dy);maxDy=Math.max(maxDy,dy);boundaries++;}}}
  }
  let crossings=0,stacked=0,crossingsOutsideA=0;for(const c of events()){const key=Math.floor(c.p[0]/450)+','+Math.floor(c.p[1]/450);if(!A.includes(key))crossingsOutsideA++;const deck=m.sampleSurfaceY((await get(key)).cell,...c.p,{kind:'deck'});assert.ok(Number.isFinite(deck),'crossing deck missing '+c.e.w);
    // The public deck sampler deliberately returns the highest overlapping
    // deck. Audit this chain too: a higher neighbouring strip must not hide a
    // clearance-short in the lower chain's independently interpolated profile.
    const profile=[...byWay.values()].find(p=>p.e===c.e);assert.ok(profile);let own=null,best=Infinity;
    for(let i=1;i<profile.pts.length;i++){const a=profile.pts[i-1],b=profile.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;if(!l2)continue;const t=Math.max(0,Math.min(1,((c.p[0]-a[0])*dx+(c.p[1]-a[1])*dz)/l2)),d=Math.hypot(c.p[0]-a[0]-dx*t,c.p[1]-a[1]-dz*t);if(d<best){best=d;own=a[2]+(b[2]-a[2])*t;}}
    assert.ok(best<1e-5&&Number.isFinite(own));assert.ok(deck>=own-tol,'emitted deck below its chain profile');if(deck>own+tol)stacked++;
    const clearance=own-base(c.cross,c.p),id=c.e.w+':'+c.cross.w;if(clearance<m.RING_DECK_RULE.clearM-tol)short.add(id);if([894916681,894916682].includes(c.e.w)&&c.cross.w===893200190)assert.ok(clearance>=m.RING_DECK_RULE.clearM-tol,'Da Do flattened');crossings++;}
  const wanted=expected.clearanceShort.map(pair).sort();assert.deepEqual([...short].sort(),wanted,'exact emitted clearance-short list');assert.deepEqual([...diagnosed].sort(),wanted,'exact diagnostic clearance-short list');
  assert.ok(probes>100&&boundaries>10&&anchors>10&&crossings>10);console.log('RSURFB_CENSUS_COMPLETE '+JSON.stringify({cells:A.length,probes,boundaries,anchors,crossings,crossingsOutsideA,stacked,maxGrade,maxDy,maxAnchorDy,clearanceShort:short.size}));
});

test('RSURFB Da Do keeps the primary road below the elevated motorway',async()=>{
  const c=events().find(c=>c.e.w===894916681&&c.cross.w===893200190);assert.ok(c);const key=Math.floor(c.p[0]/450)+','+Math.floor(c.p[1]/450),r=await get(key),road=m.sampleSurfaceY(r.cell,...c.p,{kind:'road'}),deck=m.sampleSurfaceY(r.cell,...c.p,{kind:'deck'});assert.ok(Number.isFinite(road)&&Number.isFinite(deck));assert.ok(Math.abs(road-base(c.cross,c.p))<=m.RING_SEAM_TOLERANCE.heightM);assert.ok(deck-road>=m.RING_DECK_RULE.clearM-m.RING_SEAM_TOLERANCE.heightM);assert.ok(Math.abs(terrain.deckTop(...c.p)-deck)<=m.RING_SEAM_TOLERANCE.heightM);
});

test('RSURFB preserves baseline probe cells outside the elevated footprint',async()=>{
  assert.ok(Object.keys(expected.baseShas).length>=6);for(const [key,pin]of Object.entries(expected.baseShas)){assert.ok(!A.includes(key));assert.equal(sha(canonical((await legacy.ringSurfaceCell({key,r0:data})).cell)),pin,key+' outside A changed after exact ROADCLEAR3 undo');}
});

test('RSURFB anchored layer-2 lift is a bounded trapezoid and degenerate data closes only touched cells',async()=>{
  assert.ok(Object.isFrozen(m.RING_DECK_RULE));assert.equal(m.RING_DECK_RULE.clearM,5);assert.equal(m.RING_DECK_RULE.maxGrade,.06);assert.match(m.RING_DECK_RULE.derivation,/4\.75/);
  const edge={w:1,a:10,b:20,c:'r',br:'yes',layer:2,pts:[[-6200,4700],[-5900,4700]]},r0={roads:{roads:[],alleys:[],areas:[]},graph:{edges:[edge]},water:{polygons:[]},features:{landuse:[],poi:[]}},t={height:()=>2,isWater:()=>false,terrainWet:()=>false,osmWet:()=>false,outsideWorld:()=>false};
  const r=await m.ringSurfaceCell({key:'-14,10',r0,terrain:t}),p=r.diagnostics.decks.find(d=>d.kind==='elevated');assert.ok(p);for(const [x,z,y]of p.pts)assert.ok(Math.abs(y-(2+ROAD_TOP+.008+Math.min(5,.06*(x+6200),.06*(-5900-x))))<1e-9);
  assert.equal(m.sampleSurfaceY(r.cell,-6050,4700,{kind:'road'}),null);assert.ok(Math.abs(m.sampleSurfaceY(r.cell,-6050,4700,{kind:'deck'})-7.118)<=m.RING_SEAM_TOLERANCE.heightM);
  const legacy=JSON.parse(JSON.stringify(r.cell));assert.equal(m.sampleSurfaceY(legacy,-6050,4700,{kind:'road'}),null);
  const bad={...r0,graph:{edges:[{...edge,pts:[[-6100,4600],[NaN,4601]]}]}},near=await m.ringSurfaceCell({key:'-14,10',r0:bad,terrain:t}),far=await m.ringSurfaceCell({key:'10,10',r0:bad,terrain:t});assert.equal(near.cell,null);assert.deepEqual(near.unsupported,[{wayId:1,reason:'degenerate'}]);assert.ok(far.cell);assert.deepEqual(far.unsupported,[]);
});

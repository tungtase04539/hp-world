await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const SELF=fileURLToPath(import.meta.url);
const FIX=JSON.parse(fs.readFileSync(new URL('./fixtures/m2l1/osm_hondau.json',import.meta.url)));
const sha=s=>createHash('sha256').update(s).digest('hex');
globalThis.__LM_WORKER=true;
async function ownImport(name) {
  const url=new URL('../../js/lm/'+name,import.meta.url);
  try {return await import(url.href);} catch(e) {
    if(e.code==='ERR_MODULE_NOT_FOUND' && e.url===url.href) return {};
    throw e;
  }
}
const close=(a,b,eps=.001)=>assert.ok(Math.abs(a-b)<=eps,`${a} vs ${b} (+/- ${eps})`);
function samples(ring,centre) {
  const R=ring.slice(0,-1),c=centre??R.reduce((s,p)=>s.map((v,j)=>v+p[j]/R.length),[0,0]);
  return [c,...R.flatMap((a,i)=>Array.from({length:7},(_,j)=>a.map((v,k)=>v+(R[(i+1)%R.length][k]-v)*j/6)))];
}
function obb(ring) {
  let best;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;
    const u=[(b[0]-a[0])/L,(b[1]-a[1])/L],v=[-u[1],u[0]];
    const us=ring.map(p=>p[0]*u[0]+p[1]*u[1]),vs=ring.map(p=>p[0]*v[0]+p[1]*v[1]);
    const du=Math.max(...us)-Math.min(...us),dv=Math.max(...vs)-Math.min(...vs),area=du*dv;
    if(!best||area<best.area)best={area,dims:[du,dv].sort((a,b)=>b-a)};
  }return best.dims;
}
function validateBuffers(pend,ground,floor) {
  let tris=0,calls=0;const mats=[],positions=[],normals=[],hash=createHash('sha256');
  for(const B of pend.builders)for(const [key,b] of B.bufs){
    if(!b.i.length)continue;calls++;tris+=b.i.length/3;mats.push(key);
    for(const field of ['p','n','c','u','i','e'])if(b[field]){
      for(const v of b[field])assert.ok(Number.isFinite(v),key+'/'+field+' is finite');
      hash.update(field);hash.update(new Uint8Array(new Float64Array(b[field]).buffer));
    }
    for(let i=0;i<b.n.length;i+=3)close(Math.hypot(...b.n.slice(i,i+3)),1,.02);
    for(const idx of b.i)assert.ok(Number.isInteger(idx)&&idx>=0&&idx<b.p.length/3);
    for(let j=0;j<b.p.length;j+=3){
      const p=b.p.slice(j,j+3);positions.push(p);normals.push(b.n.slice(j,j+3));
      if(Math.hypot(p[0]-13998.87,p[2]-21128)<=40 && p[1]>floor+8.00001)
        assert.ok(Math.hypot(p[0]-13998.87,p[2]-21128)<=4.2001,'keepClear above floor + 8');
    }
  }
  return {tris,calls,mats:[...new Set(mats)].sort(),digest:hash.digest('hex'),positions,normals};
}
async function build(ground=()=>0) {
  const mod=await ownImport('ds_hondau.js');
  const {makeCtx}=await import('../../js/lm/index.js');
  const world={lmMasses:[],facadeMats:[],roadNet:null};
  const {initKit}=await import('../../js/lm/kit.js');initKit(world);
  const {k,pend}=makeCtx('hondau',mod.HONDAU_TARGET_ROW??{key:'hondau'}, {world,LAND_H:2,groundHeightNoDeck:ground},null);
  const logs=[];k.log=(...v)=>logs.push(v);
  const info=mod.default?.build?.(k);
  return {mod,k,pend,info,logs};
}
async function probe() {
  const groundSamples=[];
  const result=await build((x,z)=>{groundSamples.push([x,z]);return 0;});assert.ok(result.info,'builder exists');
  const {info,k,pend}=result;
  for(const name of ['keepers','annex','weather_yard'])for(const p of samples(FIX.ways[name].pts,FIX.ways[name].centroid))
    assert.ok(groundSamples.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<1e-6),'seven inclusive edge samples and OSM centre: '+name);
  const metrics=validateBuffers(pend,()=>0,0);
  assert.ok(metrics.tris<=(+process.env.HP_TIER>=2?25000:9000));assert.ok(metrics.calls<=6);
  const tower=pend.solids.find(s=>Math.abs(s.h-22.7)<.01);assert.ok(tower,'tower solid');
  const cx=tower.ring.reduce((s,p)=>s+p[0]/tower.ring.length,0),cz=tower.ring.reduce((s,p)=>s+p[1]/tower.ring.length,0);
  close(Math.hypot(cx-13998.87,cz-21128),0,.5);
  const P=metrics.positions;
  const base=P.filter(p=>Math.abs(p[1])<.001&&Math.hypot(p[0]-cx,p[2]-cz)<4.3);
  assert.ok(base.length>=8);
  const radial=base.map(p=>Math.hypot(p[0]-cx,p[2]-cz));close(Math.max(...radial)*2*Math.cos(Math.PI/8),7.7,.15);
  if(+process.env.HP_TIER>=1){
    const deck=P.filter(p=>Math.abs(p[1]-17.2)<.001);assert.ok(deck.some(p=>Math.abs(Math.hypot(p[0]-cx,p[2]-cz)-3.5)<.1),'deck 17.2 / diameter 7');
    assert.ok(P.some(p=>Math.abs(p[1]-18.3)<.001),'railing top 18.3');
  }
  const glass=[...pend.builders.flatMap(B=>[...B.bufs.values()])].find(b=>b.mk==='glass');assert.ok(glass,'lantern glass');
  const radii=[];for(let i=0;i<glass.p.length;i+=3)radii.push(Math.hypot(glass.p[i]-cx,glass.p[i+2]-cz));
  close(Math.max(...radii)*2,3,.1);
  for(const [name,h] of [['keepers',4],['annex',3.6]]){
    const solid=pend.solids.find(s=>s.h===h);assert.ok(solid,name+' solid');
    const expected=FIX.ways[name].pts.slice(0,-1),dims=obb(solid.ring),want=obb(expected);
    dims.forEach((d,i)=>close(d,want[i],.5));
    for(const p of expected)assert.ok(solid.ring.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.5));
  }
  const yardSolids=pend.solids.filter(s=>s.h===1.5);assert.equal(yardSolids.length,5,'four sides with one split gate');
  const yardDims=obb(yardSolids.flatMap(s=>s.ring)),yardExpected=obb(FIX.ways.weather_yard.pts.slice(0,-1));
  yardDims.forEach((v,i)=>close(v,yardExpected[i],.5));
  const yc=FIX.ways.weather_yard.centroid;
  assert.ok(P.some(p=>Math.hypot(p[0]-yc[0],p[2]-yc[1])<12&&Math.abs(p[1]-8)<.001),'weather mast reaches 8 m in every tier');
  const paving=pend.builders.flatMap(B=>[...B.bufs.values()]).find(b=>b.mk==='flat');
  let upwardPaving=0;
  for(let i=0;i<paving.p.length;i+=3)if(paving.p[i+1]>.02&&paving.p[i+1]<.03){assert.ok(paving.n[i+1]>.99,'draped apron faces upward');upwardPaving++;}
  assert.ok(upwardPaving>20,'apron and connecting paving exist');
  close(info.towerTop,22.7,.3);close(info.y0.keepers,0);close(info.y0.annex,0);close(info.y0.yard,0);
  const local=p=>{const [x,z]=k.toLocal(p[0],p[2]);return [x,p[1],z];};
  const wall=P.map(local).filter(p=>Math.abs(p[1]-4)<.01);assert.ok(wall.length,'keepers eave 4');
  const roofBuf=pend.builders.flatMap(B=>[...B.bufs.values()]).find(b=>b.mk==='tileFR');assert.ok(roofBuf,'hip roof');
  for(let i=0;i<roofBuf.n.length;i+=3)if(roofBuf.n[i+1]>.4)close(Math.acos(roofBuf.n[i+1])*180/Math.PI,28,1);
  const veranda=info.veranda;assert.ok(veranda,'veranda layout');assert.equal(veranda.arches,9);
  const jetty=FIX.ways.jetty.centroid,centre=FIX.ways.keepers.centroid;
  assert.ok(veranda.outward[0]*(jetty[0]-centre[0])+veranda.outward[1]*(jetty[1]-centre[1])>0);
  close(veranda.depth,2.4,.01);
  if(+process.env.HP_TIER>=1){
    const facades=pend.builders.flatMap(B=>[...B.bufs.values()]).filter(b=>b.mk==='ds_facade'),centres=[];
    for(const b of facades)for(let u=0;u<b.u.length;u+=8)if(Math.abs(b.u[u]-.755)<1e-8&&Math.abs(b.u[u+1]-.15)<1e-8){
      const p=u/2*3;centres.push([0,1,2].map(axis=>[0,1,2,3].reduce((sum,j)=>sum+b.p[p+j*3+axis],0)/4));
    }
    const outline=FIX.ways.annex.pts.slice(0,-1);
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/L,tz=(b[1]-a[1])/L;
      const us=centres.filter(p=>Math.abs((p[0]-a[0])*(-tz)+(p[2]-a[1])*tx)<.06).map(p=>(p[0]-a[0])*tx+(p[2]-a[1])*tz).filter(u=>u>0&&u<L).sort((a,b)=>a-b);
      assert.ok(us.length>=2,'annex shuttered windows on each side');
      for(let j=1;j<us.length;j++)close(us[j]-us[j-1],3.4,.02);
    }
  }
  const T=await import('three'),scene=new T.Scene();
  for(const B of pend.builders)B.flush(scene,'hondau_test');scene.updateMatrixWorld(true);
  const ray=new T.Raycaster(),{a,b,outward}=veranda;
  if(+process.env.HP_TIER>=2){
    for(let i=0;i<9;i++){
      const t=(i+.5)/9,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
      ray.set(new T.Vector3(x+outward[0],1.1,z+outward[1]),new T.Vector3(-outward[0],0,-outward[1]));
      const hits=ray.intersectObjects(scene.children);assert.ok(hits.length,'inner veranda wall');
      assert.ok(hits[0].distance>2.8,'nine open arch bays, not a closed facade');
    }
  }
  for(const [distance,height] of [[.06,.51],[.18,.34],[.30,.17]]){
    ray.set(new T.Vector3((a[0]+b[0])/2+outward[0]*distance,1,(a[1]+b[1])/2+outward[1]*distance),new T.Vector3(0,-1,0));
    const hits=ray.intersectObjects(scene.children);assert.ok(hits.length,'plinth tread exists');
    close(hits[0].point.y,height,.005);
  }
  for(const [name,ground] of [['flat15',()=>15.2],['slope',(x,z)=>(x-13998.87)*.1]]){
    const r=await build(ground);
    // y0 is the minimum ground datum; clearance is above the raised occupied floor.
    const terrainMetrics=validateBuffers(r.pend,ground,r.info.foundations.keepers.sill);
    for(const key of ['keepers','annex','yard']){
      const source=key==='yard'?'weather_yard':key,ys=samples(FIX.ways[source].pts,FIX.ways[source].centroid).map(p=>ground(...p));
      close(r.info.y0[key],Math.min(...ys),.002);
      const f=r.info.foundations[key];assert.ok(f.sill>=Math.max(...ys)+.45,'no buried sill');
      for(const p of f.contact){
        close(p[1],ground(p[0],p[2]),.05);
        if(key!=='yard')assert.ok(terrainMetrics.positions.some(q=>Math.hypot(...q.map((v,j)=>v-p[j]))<.005),'skirt vertex physically reaches sampled terrain');
      }
      assert.ok(f.contact.length>=28,'seven samples per edge');
      if(Math.max(...ys)-Math.min(...ys)>2.5)assert.ok(r.logs.some(v=>v[0]==='GROUND_SPAN'&&v[1]===key),'report ground span');
    }
  }
  const repeated=await build();assert.equal(validateBuffers(repeated.pend,()=>0,0).digest,metrics.digest,'deterministic buffer bytes');
  return {tier:+process.env.HP_TIER,tris:metrics.tris,calls:metrics.calls,mats:metrics.mats,digest:metrics.digest};
}
if(process.argv.includes('--tier-probe')) {
  console.log('M2L1_METRICS '+JSON.stringify(await probe()));
} else if(process.argv.includes('--inert-probe')) {
  // Count the complete fresh import graph after register.mjs, including dependencies.
  let calls=0;const previous=document.createElement;
  document.createElement=(...a)=>{calls++;return previous(...a);};
  globalThis.OffscreenCanvas=class {constructor(){calls++;}};
  await ownImport('ds_hondau.js');await ownImport('ds_hondau_light.js');assert.equal(calls,0);
  console.log('M2L1_INERT 0');
} else {
  process.env.HP_TIER='3';
  test('M2L1 Hòn Dấu tower top 22.7 m',async()=>{
    const {info}=await build();const top=info?.towerTop??NaN;
    assert.ok(Math.abs(top-22.7)<=.3,'M2L1 tower top '+top);
  });
  test('M2L1 tiers: finite geometry, dimensions, terrain contact, LOD caps and determinism',()=>{
    const rows=[];
    for(const tier of [0,1,2,3]){
      const r=spawnSync(process.execPath,[SELF,'--tier-probe'],{cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024});
      assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
      const marker=r.stdout.split('\n').find(s=>s.startsWith('M2L1_METRICS '));assert.ok(marker);
      rows.push(JSON.parse(marker.slice(13)));
    }
    for(let i=1;i<rows.length;i++)assert.ok(rows[i-1].tris<=rows[i].tris,'monotone triangles');
    assert.ok(rows[1].mats.every(m=>rows[3].mats.includes(m)),'T1 material subset of T3');
    console.log('M2L1_TIERS '+JSON.stringify(rows));
  });
  test('M2L1 light: real API, double sweep cadence, caps and resource disposal',async()=>{
    const T=await import('three'),{createHonDauLight}=await ownImport('ds_hondau_light.js');assert.equal(typeof createHonDauLight,'function');
    for(const tier of [0,1,2,3])for(const mobile of [false,true]){
      const light=createHonDauLight({THREE:T,tier,mobile,at:[13998.87,18.4,21128]});
      assert.ok(light.group.isGroup);assert.equal(typeof light.lamp.emissiveIntensity,'number');
      light.lamp.emissiveIntensity=2;light.beam.mat.opacity=.28;light.update(0,2.5);
      close(light.beam.pivot.rotation.y,Math.PI/4);close(light.beam.mat.opacity,.28);
      let calls=0,tris=0,disposed=0;const geos=new Set(),mats=new Set();
      light.group.traverse(o=>{if(o.isMesh||o.isSprite){calls++;if(o.geometry){tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;geos.add(o.geometry);}mats.add(o.material);}});
      assert.ok(calls<=3);assert.ok(tris<=500);
      if(tier>=2){
        const beam=light.beam.pivot.children.find(o=>o.isMesh);assert.ok(beam,'single combined beam mesh');assert.equal(light.beam.pivot.children.length,1);
        const p=beam.geometry.attributes.position;let left=0,right=0;
        for(const side of [-1,1]){
          const end=[];for(let i=0;i<p.count;i++)if(p.getX(i)*side>100)end.push([p.getX(i),p.getY(i),p.getZ(i)]);
          const centre=end.reduce((a,p)=>a.map((v,j)=>v+p[j]/end.length),[0,0,0]);
          close(Math.hypot(...centre),120,.01);close(Math.atan2(centre[1],Math.abs(centre[0])),-.06,.001);
        }
        for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);if(x>119)right++;if(x< -119)left++;assert.ok(y<=.001,'both beams tilt downward');}
        assert.ok(left&&right,'opposite 120m cones');assert.equal(light.beam.mat.depthWrite,false);assert.equal(light.beam.mat.fog,false);assert.equal(light.beam.mat.blending,T.AdditiveBlending);
        if(mobile&&tier===2)assert.equal(beam.geometry.index.count/3,20,'10 segments per mobile cone');
      }
      for(const bearing of [0,90,200]){
        let flashes=0;
        light.update(0,-.01);
        let previous=Math.abs(Math.atan2(Math.sin(2*(light.beam.pivot.rotation.y-bearing*Math.PI/180)),Math.cos(2*(light.beam.pivot.rotation.y-bearing*Math.PI/180))))<.05;
        for(let i=0;i<6000;i++){
          light.update(.01,i*.01);
          const angle=light.beam.pivot.rotation.y,b=bearing*Math.PI/180;
          const hit=Math.abs(Math.atan2(Math.sin(2*(angle-b)),Math.cos(2*(angle-b))))<.05;
          if(hit&&!previous)flashes++;previous=hit;
        }assert.equal(flashes,6,'six flashes / 60 s at '+bearing);
      }
      if(tier===0){
        const glow=light.group.children.find(o=>o.isSprite);assert.ok(glow);
        light.update(0,-.01);let wasOn=glow.material.opacity>.196,flashes=0;
        for(let i=0;i<6000;i++){light.update(.01,i*.01);const on=glow.material.opacity>.196;if(on&&!wasOn)flashes++;wasOn=on;}
        assert.equal(flashes,6,'T0 visible glow pulses six times, independent of bearing');
      }
      for(const o of [...geos,...mats])o.addEventListener('dispose',()=>disposed++);
      light.dispose();assert.equal(disposed,geos.size+mats.size);assert.equal(light.group.children.length,0);light.dispose();
    }
  });
  test('M2L1 imports allocate no canvas and default registry stays inert, including after overlay',async()=>{
    const {LM_MODULES,LM_OPT_IN,lmActiveList}=await import('../../js/lm/registry.js');
    assert.ok(!Object.hasOwn(LM_MODULES,'hondau')||(LM_MODULES.hondau==='ds_hondau.js'&&LM_OPT_IN.includes('hondau')));
    assert.ok(!lmActiveList().some(([key])=>key==='hondau'));
    const r=spawnSync(process.execPath,[SELF,'--inert-probe'],{cwd:ROOT,encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stdout+r.stderr);assert.match(r.stdout,/M2L1_INERT 0/);
  });
  test('M2L1 source provenance, palette and no lettering or watched tokens',async()=>{
    const {BRAND_WATCH}=await import('../../js/brands.js');
    for(const file of ['ds_hondau.js','ds_hondau_light.js']){
      const source=fs.readFileSync(new URL('../../js/lm/'+file,import.meta.url),'utf8');
      assert.doesNotMatch(source,/[À-ỹ]/u);assert.doesNotMatch(source,/fillText|strokeText|Math\.random|\bDate\b|\bwindow\b/);
      assert.doesNotMatch(source,/Google|Street View|Meshy|audit\//i);
      for(const brand of BRAND_WATCH){const escaped=brand.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');assert.doesNotMatch(source,new RegExp('(^|[^\\p{L}\\p{N}])'+escaped+'(?=[^\\p{L}\\p{N}]|$)','iu'));}
    }
    const mod=await ownImport('ds_hondau.js');assert.deepEqual(mod.HONDAU_BUDGET,{3:25000,1:9000,calls:6});
    for(const name of ['keepers','annex','weather_yard','tower'])assert.deepEqual(mod.HONDAU_OSM[name].pts,FIX.ways[name].pts);
    assert.match(FIX.source,/ODbL/);assert.equal(sha(fs.readFileSync(new URL('./fixtures/m2l1/osm_hondau.json',import.meta.url))),'48502269c14e4b5ed45078361c345c10ce9d3987e7b9e1269d253d90936e2b1a');
    assert.ok(!('title' in mod.HONDAU_TARGET_ROW));
  });
}

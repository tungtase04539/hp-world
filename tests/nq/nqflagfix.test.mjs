await import('../net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (no windows, mac/INTEG2 04668286d); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 (D2 street bay walls stop at NQROOF1's parapet face at 7.82 m, one owner per plane) + 239/239/377/377 (N124 shaded-ochre upper veranda wall restored around the new D7/D8 screens) - 4 (room 23 plate aliased to its own D7 door, old J1 door card removed) = 12505/12559/28750/32238; 8 calls. owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; T1 cap 12559 + 150 = 12709, T3 cap 32238 + 500 = 32738.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {readFileSync}=await import('node:fs');
const THREE=await import('three');
const {SITE}=await import('../../js/nq/site.js');
const {NQ_PHASES,parseCeremonyTable}=await import('../../js/nq/shared/ceremony.js');
const {createYardProps}=await import('../../js/nq/yard/props.js');
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const TABLE=parseCeremonyTable(JSON.parse(readFileSync(new URL('../../content/nq/ceremony.json',import.meta.url))));
const options={timeout:60000};

function census(tier){
  const source=`
    const {makeCtx,TARGETS}=await import('./js/lm/index.js');
    const {groundHeightNoDeck}=await import('./js/terrain.js');
    const {SITE}=await import('./js/nq/site.js');
    const {default:mod}=await import('./js/lm/thptnq.js');
    const {k,pend}=makeCtx('thptnq',TARGETS.thptnq,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},null);
    await mod.build(k);
    let calls=0,tris=0;const buffers=[];
    for(const B of pend.builders)for(const [key,b]of B.bufs){
      if(!b.i.length)continue;calls++;tris+=b.i.length/3;
      const vertex=j=>Math.hypot(b.p[j*3]-SITE.flagpole.x,b.p[j*3+2]-SITE.flagpole.z)<=2.5&&b.p[j*3+1]>=(SITE.groundY??2)+15.6&&
        ((b.c[j*3]>.5&&b.c[j*3+1]<.08&&b.c[j*3+2]<.08)||(b.c[j*3]>.7&&b.c[j*3+1]>.5&&b.c[j*3+2]<.1));
      const cloth=[];
      for(let i=0;i<b.i.length;i+=3)if([0,1,2].every(v=>vertex(b.i[i+v])))cloth.push(i);
      let tailK=0;for(let i=b.i.length-3;cloth.includes(i);i-=3)tailK++;
      const neutral=j=>Math.hypot(b.p[j*3]-SITE.flagpole.x,b.p[j*3+2]-SITE.flagpole.z)<.1&&b.p[j*3+1]>=(SITE.groundY??2)&&
        Math.min(...b.c.slice(j*3,j*3+3))>.4&&Math.max(...b.c.slice(j*3,j*3+3))-Math.min(...b.c.slice(j*3,j*3+3))<.05;
      let poleK=0;for(let i=b.i.length-tailK*3-3;i>=0&&[0,1,2].every(v=>neutral(b.i[i+v]));i-=3)poleK++;
      const redTris=cloth.filter(i=>[0,1,2].every(v=>b.c[b.i[i+v]*3+1]<.08)).length;
      const preceding=b.i.slice(b.i.length-tailK*3-3,b.i.length-tailK*3).map(j=>({p:b.p.slice(j*3,j*3+3),c:b.c.slice(j*3,j*3+3)}));
      buffers.push({key,count:b.i.length,cloth,tailK,poleK,redTris,yellowTris:cloth.length-redTris,preceding});
    }
    console.log('NQFLAGFIX_CENSUS '+JSON.stringify({tier:Number(process.env.HP_TIER),calls,tris,buffers}));`;
  const child=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',source],
    {cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:45000,maxBuffer:4*1024*1024});
  assert.equal(child.status,0,child.stderr||child.error?.message||child.stdout);
  return JSON.parse(child.stdout.split('\n').find(s=>s.startsWith('NQFLAGFIX_CENSUS ')).slice('NQFLAGFIX_CENSUS '.length));
}

for(const tier of [1,3])test(`NQFLAGFIX T${tier} cloth occupies the flat core tail without extra calls`,options,t=>{
  const row=census(tier),flat=row.buffers.find(b=>b.key==='flat|core');
  assert.ok(flat?.tailK>=4,'NQFLAGFIX cloth not at flat tail');
  assert.equal(flat.tailK,24);
  assert.equal(flat.poleK,12);assert.equal(flat.redTris,4);assert.equal(flat.yellowTris,20);
  assert.deepEqual(flat.cloth,Array.from({length:flat.tailK},(_,i)=>flat.count-(flat.tailK-i)*3),'NQFLAGFIX cloth not at flat tail');
  assert.equal(row.buffers.reduce((n,b)=>n+b.cloth.length,0),flat.tailK,'cloth occurs only at this tail');
  for(const v of flat.preceding){
    assert.ok(Math.hypot(v.p[0]-SITE.flagpole.x,v.p[2]-SITE.flagpole.z)<.1,'pole immediately precedes cloth');
    assert.ok(Math.max(...v.c)-Math.min(...v.c)<.05,'preceding pole is neutral');
  }
  assert.equal(row.calls,8);assert.equal(row.tris,tier===1?15720:35645); // INTEG1 provenance: RIDGE1 c4d70d683 removes 9 floating ridge caps (-4 T1 / -36 T3); cloth unchanged. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): D7-J1-D6 corridor link +51 T1 / +123 T3 (8847->8898, 23585->23708); calls stay 6, cloth assertions unchanged.
  t.diagnostic('NQFLAGFIX_CENSUS '+JSON.stringify(row));
});

function fakeCanvas(){
  const ctx=new Proxy({},{get(t,k){if(k in t)return t[k];if(k==='measureText')return s=>({width:String(s).length*14,actualBoundingBoxAscent:26,actualBoundingBoxDescent:7});return ()=>{};},set(t,k,v){t[k]=v;return true;}});
  return {width:0,height:0,getContext:()=>ctx};
}
// FLAGGAME (owner 19/11): the static card now spans y=17.65..19.25, width 2.4 m.
function landmark({middle=false,count=24,colour=[.63,.023,.016],height=18,radius=.5}={}){
  const p=[],c=[],indices=[];
  function tri(points,rgb){for(const point of points){indices.push(p.length/3);p.push(...point);c.push(...rgb);}}
  const filler=()=>tri([[0,0,0],[1,0,0],[0,1,0]],[.3,.3,.3]);
  filler();filler();filler();
  for(let i=0;i<count;i++)tri([[SITE.flagpole.x,SITE.groundY??2,SITE.flagpole.z],[SITE.flagpole.x+radius,height,SITE.flagpole.z],[SITE.flagpole.x,height+.5,SITE.flagpole.z]].map((v,j)=>j===0?[v[0],height,v[2]]:v),i>=4?[.888,.67,.051]:colour);
  if(middle)filler();
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));geo.setIndex(indices);
  geo.setDrawRange(3,indices.length-3);
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true}));mesh.name='lmp_thptnq_flat';return mesh;
}
function make({mesh=landmark(),attached=true,parented=true}={}){
  let state={phase:'gather',tPhase:0,decorOn:false};
  const scene=new THREE.Scene(),parent=new THREE.Group();
  const api=createYardProps({tier:1,now:()=>0,site:SITE,ceremony:TABLE,canvas:fakeCanvas,getState:()=>state});
  if(parented){parent.add(api.group);if(attached)scene.add(parent);}
  if(mesh)scene.add(mesh);
  return {api,scene,parent,mesh,setState:next=>{state={...state,...next};}};
}
const drawn=o=>{if(!o)return false;for(;o;o=o.parent)if(!o.visible)return false;return true;};
function cloths(h){
  const g=h.mesh.geometry,tail=g.index.count-72;
  return Number(drawn(h.mesh)&&g.drawRange.start+g.drawRange.count>tail)+Number(drawn(h.api.group.getObjectByName('nq_yard_flag')));
}
const near=SITE.flagpole,far={x:SITE.yard.centre.x+500,z:SITE.yard.centre.z};
function dispose(h){h.api.dispose();h.mesh?.geometry.dispose();h.mesh?.material.dispose();}

test('NQFLAGFIX drawRange hides one cloth in every phase and restores across lifecycle',options,()=>{
  const h=make(),g=h.mesh.geometry,original={...g.drawRange};
  const positions=g.attributes.position.array.slice(),colours=g.attributes.color.array.slice(),indices=g.index.array.slice();
  const material=h.mesh.material;
  try{
    h.api.update(near,0);
    assert.ok(g.drawRange.count<original.count,'NQFLAGFIX drawRange never changes');
    for(const phase of NQ_PHASES){
      h.setState({phase,tPhase:.5});h.api.update(near,100);
      assert.equal(cloths(h),1,phase);assert.equal(h.api.stats().landmarkCloth,'hidden');
      const height=phase==='gather'?2:phase==='flag'?(2+15.65)/2:15.65;assert.ok(Math.abs(h.api.flagY()-height)<1e-10,phase+' hoist height');
    }
    h.api.update(far,1000);assert.deepEqual(g.drawRange,original);assert.equal(cloths(h),1);assert.equal(h.api.stats().landmarkCloth,'shown');
    h.api.update(near,1100);assert.equal(cloths(h),1);
    h.parent.visible=false;h.api.update(near,1200);assert.deepEqual(g.drawRange,original);assert.equal(cloths(h),1);
    h.parent.visible=true;h.api.update(near,1300);assert.equal(cloths(h),1);
    const flag=h.api.group.getObjectByName('nq_yard_flag');flag.visible=false;h.api.update(near,1400);assert.deepEqual(g.drawRange,original);
    flag.visible=true;h.api.update(near,1500);assert.equal(cloths(h),1);
    h.api.update(far,2000);h.api.update(far,32000);assert.equal(h.api.stats().built,false);assert.deepEqual(g.drawRange,original);
    h.api.update(near,33000);assert.equal(cloths(h),1);assert.equal(h.api.stats().builds,2);
    h.api.dispose();assert.deepEqual(g.drawRange,original);assert.equal(cloths(h),1);
    assert.deepEqual(g.attributes.position.array,positions);assert.deepEqual(g.attributes.color.array,colours);assert.deepEqual(g.index.array,indices);
    assert.equal(h.mesh.material,material);assert.equal(h.mesh.visible,true);
  }finally{dispose(h);}
});

test('NQFLAGFIX late publish, detached mesh and exact infinite drawRange restoration',options,()=>{
  const h=make({mesh:null}),mesh=landmark();mesh.geometry.setDrawRange(0,Infinity);
  const original={...mesh.geometry.drawRange};
  try{
    for(const now of [0,100,200])h.api.update(near,now);
    h.scene.add(mesh);h.api.update(near,300);assert.deepEqual(mesh.geometry.drawRange,original);
    h.api.update(near,500);assert.equal(mesh.geometry.drawRange.count,mesh.geometry.index.count-72,'late publish hidden by 500ms');
    h.scene.remove(mesh);h.api.update(near,1000);assert.deepEqual(mesh.geometry.drawRange,original,'detached original restored');
    const next=landmark();h.mesh=next;h.scene.add(next);h.api.update(near,1500);assert.equal(cloths(h),1);
    h.api.dispose();assert.deepEqual(next.geometry.drawRange,{start:3,count:next.geometry.index.count-3});
  }finally{dispose(h);mesh.geometry.dispose();mesh.material.dispose();}
});

test('NQFLAGFIX unverified base or diet geometry is untouched with at most one warning',options,()=>{
  const warn=console.warn,error=console.error,warnings=[],errors=[];const cases=[];
  console.warn=(...args)=>warnings.push(args);console.error=(...args)=>errors.push(args);
  try{
    for(const shape of [{middle:true},{count:3},{colour:[.3,.3,.3],count:4},{height:8},{radius:4}]){
      const h=make({mesh:landmark(shape)});cases.push(h);const original={...h.mesh.geometry.drawRange};
      for(let i=0;i<20;i++)h.api.update(near,i*100);
      assert.deepEqual(h.mesh.geometry.drawRange,original);assert.equal(h.api.stats().landmarkCloth,'missing');
    }
    assert.ok(warnings.length<=1,'warning is session bounded');assert.equal(errors.length,0);
    if(warnings.length)assert.equal(warnings[0][0],'[nq] landmark flag cloth not found');
  }finally{console.warn=warn;console.error=error;for(const h of cases)dispose(h);}
});

test('NQFLAGFIX no parent or no scene is a no-op',options,()=>{
  for(const init of [{parented:false},{attached:false}]){
    const h=make(init),original={...h.mesh.geometry.drawRange};
    try{h.api.update(near,0);assert.deepEqual(h.mesh.geometry.drawRange,original);assert.equal(h.api.stats().landmarkCloth,'missing');}
    finally{dispose(h);}
  }
});

test('NQFLAGFIX resolved update median and unresolved lookup throttle',options,t=>{
  const h=make(),missing=make({mesh:null});let lookups=0;
  const marker=new THREE.Group();Object.defineProperty(marker,'name',{get(){lookups++;return 'unrelated';}});missing.scene.add(marker);
  try{
    h.api.update(near,0);const original=h.mesh.geometry.index.count-3;
    assert.ok(h.mesh.geometry.drawRange.count<original,'NQFLAGFIX drawRange never changes');
    const samples=[];
    for(let batch=0;batch<10;batch++){
      const start=performance.now();for(let i=0;i<1000;i++)h.api.update(near,batch*1000+i);
      samples.push((performance.now()-start)/1000);
    }
    const median=samples.sort((a,b)=>a-b)[5];assert.ok(median<=.02,'resolved updates median '+median+' ms');
    for(let now=0;now<10000;now+=100)missing.api.update(near,now);
    assert.ok(lookups>0&&lookups<=20,'at most one root-child lookup per 500ms: '+lookups);
    t.diagnostic('NQFLAGFIX_COST '+JSON.stringify({updates:10000,medianMs:median,unresolvedLookups:lookups}));
  }finally{dispose(h);dispose(missing);}
});

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.

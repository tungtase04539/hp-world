await import('../net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (no windows, mac/INTEG2 04668286d); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 (D2 street bay walls stop at NQROOF1's parapet face at 7.82 m, one owner per plane) + 239/239/377/377 (N124 shaded-ochre upper veranda wall restored around the new D7/D8 screens) - 4 (room 23 plate aliased to its own D7 door, old J1 door card removed) = 12505/12559/28750/32238; 8 calls. owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; T1 cap 12559 + 150 = 12709, T3 cap 32238 + 500 = 32738.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const THREE=await import('three');
const {SITE,toWorld}=await import('../../js/nq/site.js');
const {NQ_PLAN}=await import('../../js/lm/thptnq_plan.js');
const {createYardFlag}=await import('../../js/nq/yard/flag.js');
const {createYardProps}=await import('../../js/nq/yard/props.js');
const {parseCeremonyTable,ceremonyStateAt}=await import('../../js/nq/shared/ceremony.js');
const root=fileURLToPath(new URL('../../',import.meta.url));
const table=parseCeremonyTable(JSON.parse(readFileSync(new URL('../../content/nq/ceremony.json',import.meta.url))));
const near=(a,b,epsilon=1e-5)=>assert.ok(Math.abs(a-b)<epsilon,`${a} != ${b}`);
// INTEG2: canonicalise every numeric position, normal, colour, UV and collision field
// to the nearest 1e-5 (metres for spatial values), stabilising half-grid ties
// within 1e-12 m before rounding. Keep all vertex/material order,
// counts, keys and topology. libm last-bit noise is below rendering precision.
const {canonical}=await import('../../tools/qa/integ2/census.mjs');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function canvas(){
  const star=[],ctx=new Proxy({moveTo:(x,y)=>star.push([x,y]),lineTo:(x,y)=>star.push([x,y])},{get:(o,k)=>k in o?o[k]:k==='measureText'?s=>({width:String(s).length*14}):/Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{},set:(o,k,v)=>(o[k]=v,true)});
  return {width:0,height:0,star,getContext:()=>ctx};
}

async function census(){
  const {buildTarget,featureOf,summary}=await import('../../tools/qa/nqcampus/probe.mjs');
  const built=await buildTarget(),feature=featureOf(built,'pole')[0],r=feature.ranges[0],buf=built.buffers.get(r.key);
  const positions=buf.i.slice(r.start,r.start+r.count).map(i=>buf.p.slice(i*3,i*3+3));
  const rest=[];
  for(const [key,b]of built.buffers)for(let i=0;i<b.i.length;i++)if(key!==r.key||i<r.start||i>=r.start+r.count){const v=b.i[i];rest.push([key,...b.p.slice(v*3,v*3+3),...b.n.slice(v*3,v*3+3),...b.c.slice(v*3,v*3+3),...b.u.slice(v*2,v*2+2)]);}
  // STAIRCAM1 task §1–3: new camera-only payload; retain every original walking/collision byte.
  const physical=structuredClone(built.pend.terraces);for(const t of physical){delete t.stairCameras;if(t.walls)t.walls=t.walls.filter(w=>!w.stairHall);}
  return {summary:summary(built),feature,positions,rest:digest(canonical(rest)),colliders:built.pend.colliders,
    collision:digest(canonical([built.pend.colliders,built.pend.solids,physical])),trees:built.info.campus.treeInfo};
}

if(process.argv.includes('--census'))console.log('FLAGGAME_CENSUS '+JSON.stringify(await census()));
else {
  test('FLAGGAME owner dimensions: model 17 m, runtime offset and base/collider unchanged',()=>{
    const f=NQ_PLAN.elements.F1;
    assert.equal(f.height_m.top_model,17);assert.equal(f.top,17.4);assert.equal(SITE.flagpole.h,17.4);
    assert.equal(f.base,.8);assert.equal(SITE.flagpole.base,.8);assert.equal(f.radius,.4);assert.equal(SITE.flagpole.r,.4);
    assert.deepEqual(f.point,[SITE.flagpole.x,SITE.flagpole.z]);
  });

  for(const tier of [1,3])test(`FLAGGAME T${tier}: exact cloth, fixed hoist duration, star scales, night readable`,()=>{
    const flag=createYardFlag({tier,site:SITE,canvas});
    try{
      const box=flag.mesh.geometry.boundingBox,size=box.getSize(new THREE.Vector3());near(size.x,2.4);near(size.y,1.6);
      assert.equal(flag.mesh.geometry.attributes.position.count/3,tier===1?72:512,'no tessellation growth');
      assert.equal(flag.mesh.material.type,'MeshBasicMaterial','cloth retains its existing night visibility');
      const texture=flag.mesh.material.map;assert.equal(texture.image.width/texture.image.height,1.5);
      const {star,width:tw,height:th}=texture.image;assert.equal(star.length,10);
      near(Math.max(...star.map(([x,y])=>Math.hypot(x-tw/2,y-th/2)))*size.y/th,.48);
      const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader};flag.mesh.material.onBeforeCompile(shader);
      near(Number(/nqSide \* ([\d.]+)/.exec(shader.vertexShader)[1]),.085*1.4);
      const start=Date.parse('2026-11-20T07:30:00+07:00');
      const samples=[[-1,2],[0,2],[120000,8.825],[240000,15.65]];
      for(const [elapsed,y]of samples){flag.update(ceremonyStateAt(start+elapsed,table),start+elapsed);near(flag.flagY(),y);near(flag.mesh.position.y+box.min.y,SITE.groundY+y);}
      assert.equal(table.phases.find(p=>p.id==='flag').lengthMs,240000);
      near(flag.mesh.position.y+box.max.y,19.25);
      assert.ok(flag.mesh.position.y+box.min.y-SITE.groundY>13.1+2.5,'entire raised cloth clears the roof ridge');
    }finally{flag.dispose();}
  });

  for(const tier of [1,3])test(`FLAGGAME T${tier}: static geometry, collision and non-F1 campus preserved`,()=>{
    const child=spawnSync(process.execPath,['--import','./tests/net/register.mjs','tests/nq/flaggame.test.mjs','--census'],{cwd:root,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:4<<20});
    assert.equal(child.status,0,child.stderr);const row=JSON.parse(child.stdout.split('\n').find(s=>s.startsWith('FLAGGAME_CENSUS ')).slice(15));
    assert.equal(row.summary.triangles,tier===1?14716:34333); // NQROOMS3 owner 20/11: 15720/35645 -1004/-1312 (per-room interiors).assert.equal(row.summary.calls,8);assert.equal(row.positions.length,108);
    const shaft=row.positions.slice(0,36),cloth=row.positions.slice(36,48),star=row.positions.slice(48);
    near(Math.max(...shaft.map(p=>p[1]))-SITE.groundY,17.4);near(Math.min(...shaft.map(p=>p[1]))-SITE.groundY,.8);
    const radius=p=>Math.hypot(p[0]-SITE.flagpole.x,p[2]-SITE.flagpole.z);
    near(Math.max(...shaft.map(radius)),.075);near(Math.min(...shaft.map(radius)),.05625);
    near(Math.min(...cloth.map(p=>p[1])),17.65);near(Math.max(...cloth.map(p=>p[1])),19.25);
    near(Math.max(...cloth.map(radius)),2.4,.00001);assert.equal(star.length,60);
    assert.deepEqual(row.colliders[0],[-255.3,291.47,.4]);
    // INTEG2: full final geometry census, all non-flag attributes retained.
    assert.equal(row.rest,tier===1?'6f4df4724613adf9a77e58b26f1f1cbc3b08e0ac9e37098be6c0c9d1fea6ff45':'7b99bba008d095b9ed4f48680af79da9061763d2b5b3e0b97e92fd7ed23de4c7'); // NQROOMS3 owner 20/11: interior attributes re-pinned (collision unchanged).
    assert.equal(row.collision,'5cb248fb11c003cb079c8516352905de7e7dd94e11e94f199602c9c86e4aaba6'); // orchestrator 20/11: D6CORE1 a4a12dfe + NQPASS1 D7 strip ⇒ 5cb248fb
    for(const tree of row.trees)assert.ok(Math.hypot(tree.point[0]-SITE.flagpole.x,tree.point[1]-SITE.flagpole.z)-tree.r>2.6,tree.id+' crown clears the full hoist envelope');
  });

  test('FLAGGAME the wider static cloth hides completely and restores when the event leaves',async()=>{
    const {makeCtx,TARGETS}=await import('../../js/lm/index.js');
    const {groundHeightNoDeck}=await import('../../js/terrain.js');
    const {default:lm}=await import('../../js/lm/thptnq.js');
    const {k,pend}=makeCtx('thptnq',TARGETS.thptnq,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},null);lm.build(k);
    const b=pend.builders.flatMap(B=>[...B.bufs]).find(([key])=>key==='flat|core')[1],geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));geo.setIndex(b.i);
    const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial());mesh.name='lmp_thptnq_flat';const scene=new THREE.Scene();scene.add(mesh);
    const api=createYardProps({tier:3,now:()=>Date.parse('2026-11-20T07:32:00+07:00'),site:SITE,ceremony:table,canvas});scene.add(api.group);
    try{api.update(SITE.flagpole);assert.equal(api.stats().landmarkCloth,'hidden');assert.equal(geo.drawRange.count,b.i.length-72);api.update({x:0,z:0});assert.equal(geo.drawRange.count,Infinity);}
    finally{api.dispose();geo.dispose();mesh.material.dispose();}
  });

  test('FLAGGAME cloth/shaft projection clears both bunting strings throughout hoisting',()=>{
    const flag=createYardFlag({tier:1,site:SITE,canvas});
    try{
      flag.update({phase:'gather'},0);flag.mesh.updateMatrixWorld(true);
      const points=[new THREE.Vector3(-1.2,0,0),new THREE.Vector3(1.2,0,0)].map(p=>p.applyMatrix4(flag.mesh.matrixWorld));
      const distance=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);};
      for(const fraction of [.40,.73]){
        const y=SITE.yard,a=toWorld(y.u0+1,y.v0+(y.v1-y.v0)*fraction),b=toWorld(y.u1-1,y.v0+(y.v1-y.v0)*fraction);
        for(let i=0;i<=24;i++){const p=points[0].clone().lerp(points[1],i/24);assert.ok(distance(p,a,b)>.4,'including maximum wave/rope thickness');}
      }
    }finally{flag.dispose();}
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.

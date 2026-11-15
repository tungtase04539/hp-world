await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const {createHash}=await import('node:crypto');
const ROOT=process.env.LTSTADEXT_ROOT||fileURLToPath(new URL('../',import.meta.url));
const load=file=>import(pathToFileURL(ROOT+'/'+file));
// Load the subject stadium before any candidate-only helper. BASE failures
// must name a missing feature, never a helper/import/metadata-loader failure.
const stadium=await load('js/lm/svd_lachtray.js');
const {makeCtx,TARGETS}=await load('js/lm/index.js');
const {groundHeightNoDeck}=await load('js/terrain.js');
const survey=JSON.parse(readFileSync(new URL('./fixtures/ltstadext/survey.json',import.meta.url)));
const calibration=survey.g2Calibration||survey.followupCalibration;
const LT=(t,o)=>[478+.7586*t+.6518*o,624+.6518*t-.7586*o];
const sha=value=>createHash('sha256').update(JSON.stringify(value,(key,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v)).digest('hex');

function buildSubject(){
  const create=document.createElement,paints=new Map();
  document.createElement=function(...args){
    const canvas=create.apply(this,args),get=canvas.getContext,ops=[];
    if(args[0]==='canvas'){
      paints.set(canvas,ops);
      canvas.getContext=function(...params){const target=get.apply(this,params);return new Proxy(target,{
        get(t,key){if(key==='fillRect')return(...p)=>{ops.push({kind:'fill',colour:t.fillStyle,args:p});return t.fillRect(...p);};
          if(key==='fillText')return(...p)=>{ops.push({kind:'text',colour:t.fillStyle,text:p[0]});return t.fillText(...p);};
          const v=Reflect.get(t,key);return typeof v==='function'?v.bind(t):v;},set(t,key,v){t[key]=v;return true;}});};
    }return canvas;
  };
  try{
    const world={lmMasses:[],facadeMats:[],roadNet:null};
    const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world,LAND_H:2,groundHeightNoDeck},null);
    const info=stadium.default.build(k);return {k,pend,info,paints,world};
  }finally{document.createElement=create;}
}

async function measure(){
  const subject=buildSubject(),{k,pend,info,paints}=subject,B=pend.builders[0];
  assert.ok(info.exterior?.parts.some(p=>p.id==='facade.V.0'),'K3 production V-support geometry is required');
  assert.equal(info.exterior.parts.filter(p=>p.id.startsWith('gate.brace.')).length,8,'K1 triangular braces are required');
  const {auditProduction,partVertices,bounds,distanceToPolygon,capsuleClearance}=await import('../tools/qa/ltstadext/audit.mjs');
  const audit=auditProduction(subject,survey);assert.deepEqual(audit.issues,[]);
  const e=info.exterior;
  assert.ok(e.gate.rise/e.gate.span>=.10&&e.gate.rise/e.gate.span<=.25);
  assert.deepEqual(e.gate.centre,survey.gate.centre);assert.ok(Math.abs(e.gate.rotation-survey.frame.rotation)<1e-12);
  assert.equal(e.gate.text,'S\u00e2n v\u1eadn \u0111\u1ed9ng L\u1ea1ch Tray');
  assert.equal(e.materials.sign,e.gate.text);assert.equal(e.gate.text,TARGETS.svd_lachtray.title,'official atlas name agrees with registry');
  for(let i=0;i<10;i++){
    const box=bounds(partVertices(B,e.parts.find(p=>p.id==='facade.V.'+i)));
    assert.ok(box.size[1]>=12&&box.size[0]>2&&box.size[2]>.4,'two physical V legs in bay '+i);
  }
  assert.ok(e.facade.glazing.length>=2&&e.facade.open.length>=2);
  assert.ok(e.facade.portico.depth>=1.5);assert.equal(e.facade.portico.depth,survey.facade.porticoDepth);
  assert.ok(e.facade.lobby.width>=1.2&&e.facade.lobby.height>=2.4);
  for(const p of e.practice.pitch)assert.equal(distanceToPolygon(...p,survey.practice.court),0,'practice pitch stays inside supplied court');
  assert.equal(e.practice.netSides.length,3);assert.ok(e.practice.poles.length>=4);
  for(const p of e.parts.filter(p=>p.id.startsWith('practice.net.'))){
    assert.equal(p.ranges.reduce((n,r)=>n+(r.to-r.from)/3,0),2,'one cutout card per net side, no strand meshes');
    assert.ok(bounds(partVertices(B,p)).size[1]>=5);
  }
  assert.equal(e.track.lanes,4);assert.ok(e.track.decalHeight>=.01&&e.track.decalHeight<=.03);
  for(const [x,,z]of partVertices(B,e.parts.find(p=>p.id==='track.lanes'))){assert.ok(distanceToPolygon(x,z,survey.track.inner)>.45,'lane is outside the grass/track inner boundary');assert.ok(distanceToPolygon(x,z,survey.track.outer)<.05,'lane stays on the supplied track ground');}
  assert.equal(e.dugouts.length,2);assert.ok(e.dugouts.every(p=>p.alpha>0&&p.alpha<1));
  const roof=stadium.terraces.find(t=>t.id==='W'),points=[...B.bufs.values()].flatMap(b=>b.p.reduce((out,_,i)=>{if(i%3===0)out.push(b.p.slice(i,i+3));return out;},[]));
  let ribs=0;
  for(let u=roof.u0+3;u<roof.u1-2;u+=16){
    const d=roof.rows.at(-1).d1-.35,c=Math.cos(roof.frame.th),s=Math.sin(roof.frame.th),x=roof.frame.ox+u*c+d*s,z=roof.frame.oz-u*s+d*c;
    if(points.some(p=>p[1]>15.5&&p[1]<16.14&&Math.hypot(p[0]-x,p[2]-z)<.4))ribs++;
  }
  assert.ok(ribs>=6,'physical ribs at both TIERs inside frozen W envelope');
  const seat=B.custom.get('stadium_seats').m,ops=paints.get(seat.map.image)||[];
  const colours=ops.filter(p=>p.kind==='fill'&&/^#[0-9a-f]{6}$/i.test(p.colour)).map(p=>p.colour);
  assert.ok(colours.length>3,'observe actual canvas palette painting');
  assert.ok(colours.every(hex=>{const c=new k.THREE.Color(hex);return c.r>c.g&&c.r>c.b;}),'K5 every painted seat palette is red/pink; green/blue palette rejected');
  assert.ok(ops.some(p=>p.kind==='text'&&p.text==='L\u1ea0CH TRAY'),'opposite official letters painted into real seat UV atlas');
  assert.equal(seat.emissive.getHex(),0x585858);assert.equal(seat.emissiveIntensity,0);
  const {ROADS_DT}=await load('js/mapdata.js'),{roadW}=await load('js/xsection.js');
  const streets=ROADS_DT.filter(r=>/Lạch Tray/.test(r.name||''));
  assert.equal(sha(streets),'b1030d8ca170d3aaa4d39cb49252de00afa8db50c73c8236447b91981ec09bca','BASE street centreline, width and topology');
  const street=streets.find(r=>r.id===71210758);assert.equal(roadW(street),14);assert.equal(street.traffic.oneway,0);
  const [a,c]=street.pts,dx=c[0]-a[0],dz=c[1]-a[1],length=Math.hypot(dx,dz);
  for(const p of e.parts)for(const [x,,z]of partVertices(B,p))assert.ok(Math.abs((x-a[0])*dz-(z-a[1])*dx)/length>=7-.01,'no new prop on asphalt: '+p.id);
  assert.equal(pend.plants.length,0,'reuse vegetation');
  assert.equal(pend.colliders.length,0,'new collision is polygonal piers/leaves only');
  const route=capsuleClearance([LT(188,6),LT(188,40),LT(188,80),LT(188,84.7),LT(176,84.7)],pend.solids);
  assert.ok(route.pass&&route.samples>300,'capsule route at .25 m spacing, radius .35 m, clearance .45 m');
  assert.ok(audit.requiredMargin<=130);assert.equal(audit.requiredMargin,81,'independent ceil(max distance)+1');
  const added=e.parts.flatMap(p=>partVertices(B,p));
  const group=new k.THREE.Group(),published=B.flush(group,'lmp_svd_lachtray');
  assert.equal(published.tris,k.hi?14899:3577);assert.equal(published.meshes.length,5);
  assert.equal(new Set(published.meshes.map(m=>m.name)).size,5,'five distinct actual meshes, no near/flat omissions');
  const addition=new k.THREE.BufferGeometry();addition.setAttribute('position',new k.THREE.Float32BufferAttribute(added.flat(),3));
  const blockerMesh=new k.THREE.Mesh(addition,new k.THREE.MeshBasicMaterial({side:k.THREE.DoubleSide}));blockerMesh.updateMatrixWorld(true);
  for(const stand of ['W','E','NW','SE']){const rows=stadium.seats.filter(r=>r.stand===stand);for(const row of [rows[0],rows[Math.floor(rows.length/2)],rows.at(-1)]){const origin=new k.THREE.Vector3((row.a[0]+row.b[0])/2,row.y+1.65,(row.a[1]+row.b[1])/2),target=new k.THREE.Vector3(727.33,2.8,627.805),delta=target.sub(origin),length=delta.length(),ray=new k.THREE.Raycaster(origin,delta.normalize(),.05,length-.05);assert.equal(ray.intersectObject(blockerMesh).length,0,stand+' head-to-pitch ray gains no new blocker');}}
  addition.dispose();blockerMesh.material.dispose();
  for(const m of published.meshes)m.geometry.dispose();
  // An unrounded descriptor is never repinned to accommodate an art edit.
  assert.equal(sha({terraces:stadium.terraces,seats:stadium.seats,zones:stadium.default.zones,camSlabs:stadium.camSlabs}),'cac37d24e4554c3651de1ac60df20d586a94b37a75c6c10c308cb8a7b45c9f99','1e-6 descriptor hash measured on pinned BASE');
  console.log('LTSTADEXT_GEOMETRY '+JSON.stringify({tier:k.tier,...audit,route,ribs}));
}

async function followup(){
  const subject=buildSubject(),{k,pend,info}=subject,{partVertices,bounds,footSeatSweep}=await import('../tools/qa/ltstadext/audit.mjs');
  for(let i=0;i<10;i++)assert.ok(bounds(partVertices(pend.builders[0],info.exterior.parts.find(p=>p.id==='facade.V.'+i))).max[1]>=16.2,'follow-up V '+i+' must reach roof fascia, not end as a short needle');
  const th=Math.atan2(-.6518,.7586),c=Math.cos(th),s=Math.sin(th),shapes=Array.from({length:10},(_,i)=>partVertices(pend.builders[0],info.exterior.parts.find(p=>p.id==='facade.V.'+i)).map(([x,y,z])=>[(x-478)*c-(z-624)*s-134-i*12,y,(x-478)*s+(z-624)*c].map(n=>Math.round(n*1e6)/1e6)));
  for(const shape of shapes)assert.deepEqual(shape,shapes[0],'all ten supports have the identical physical silhouette');
  const {exteriorPalette}=await load('js/lm/lachtray_materials.js');
  assert.equal(exteriorPalette.wall,0xe8e2d8);assert.equal(exteriorPalette.recess,0xe0714a);assert.equal(exteriorPalette.pier,0xb8b4aa);
  const lines=info.exterior.parts.find(p=>p.id==='facade.floorLines');assert.ok(lines,'three closed storey beams shared across the bays');
  assert.equal(lines.ranges.reduce((n,r)=>n+(r.to-r.from)/3,0),k.hi?60:36);
  const rail=pend.builders[0].custom.get('stadium_rail').m;
  assert.equal(rail.depthWrite,false);assert.ok(rail.transparent&&rail.forceSinglePass);assert.ok(rail.emissiveIntensity<=.6);
  const opaque=pend.builders[0].custom.get('flat').m;assert.equal(opaque.depthWrite,true);
  const columns=info.exterior.parts.filter(p=>p.id.startsWith('roof.column.'));assert.equal(columns.length,8);
  assert.ok(columns.every(p=>p.ranges.every(r=>r.key==='flat|core'))&&!opaque.emissiveMap,'vertical posts never inherit repeating tread-edge emission');
  const v=calibration.views.find(v=>v.id==='V1'),camera=new k.THREE.PerspectiveCamera(v.fov,4/3,.1,16000);
  camera.position.fromArray(v.eye);camera.lookAt(...v.target);camera.rotateZ(v.roll||0);camera.updateMatrixWorld(true);
  const {checkGateSignRatio}=await import('../tools/qa/ltstadext/run.mjs'),gate=checkGateSignRatio(subject,camera);assert.ok(gate.ratio>=.4);
  for(const v of calibration.views)assert.ok(v.ties.filter(t=>t.errorDiagonal<=.05).length>=4,v.id+' numeric photo tie gate (visibility is measured separately)');
  const {makeDeckIndex}=await load('js/bridges.js'),decks=makeDeckIndex([]);for(const t of pend.terraces)decks.addTerrace(t);
  const bowl=calibration.views.find(v=>v.id==='V6');
  assert.ok(Math.abs(decks.yAt(bowl.eye[0],bowl.eye[2],bowl.eye[1]-1.65)+1.65-bowl.eye[1])<1e-6,'V6 eye stands on the real terrace tread');
  const guard=info.exterior.parts.find(p=>p.id==='terrace.landing');
  assert.ok(guard,'V6 side guard is required');
  const feet=partVertices(pend.builders[0],guard).filter(p=>p[1]===2.8||p[1]===5);
  assert.ok(feet.length>=4);for(const [x,y,z]of feet)assert.ok(Math.abs(decks.yAt(x,z,y)-y)<1e-6,'V6 guard posts must touch actual treads');
  const sweep=footSeatSweep(subject,stadium.seats,decks);
  assert.equal(sweep.bodyClips,0,JSON.stringify(sweep));assert.equal(sweep.maxFootError,0);
  // Independent pinned-BASE sweep exposes the same low-tier arc chord gaps.
  // Keep the absolute FAIL in evidence; the exterior must add no misses.
  assert.equal(sweep.footMisses,k.hi?0:2352,JSON.stringify(sweep));
  assert.equal(sweep.footMissSignature,k.hi?'811c9dc5':'a106aa14','same inherited missed foot samples as pinned BASE');
  if(process.env.LTSTADEXT_EVIDENCE){const {writeFileSync}=await import('node:fs');writeFileSync(process.env.LTSTADEXT_EVIDENCE+'/foot-seats-T'+k.tier+'.json',JSON.stringify({gate,sweep},null,2)+'\n');}
  console.log('LTSTADEXTFU_SWEEP '+JSON.stringify({gate,sweep}));
}

async function corridor(){
  const subject=buildSubject(),{exteriorCorridor}=await import('../tools/qa/ltstadext/audit.mjs');
  const route=[LT(188,84.7),LT(176,84.7)],result=exteriorCorridor(subject,route);
  assert.equal(result.pass,true,'portico floor and full-height body/clearance corridor: '+JSON.stringify(result));
  assert.ok(result.samples>=49);assert.equal(result.floorMisses,0);
  const B=subject.pend.builders[0],portico=subject.info.exterior.parts.find(p=>p.id==='facade.portico'),saved=[];
  for(const r of portico.ranges){const b=B.bufs.get(r.key);for(let i=r.from;i<r.to;i+=3){
    if(b.i.slice(i,i+3).every(n=>Math.abs(b.p[n*3+1]-2.02)<1e-6)){
      saved.push([b,i,b.i.slice(i,i+3)]);b.i[i+1]=b.i[i+2]=b.i[i];
    }
  }}
  assert.ok(saved.length,'mutate actual portico floor triangles');
  assert.ok(exteriorCorridor(subject,route).floorMisses>0,'an absent floor cannot pass a collider-only route');
  for(const [b,i,indices]of saved)b.i.splice(i,3,...indices);
  const a=LT(180,83),c=LT(180,86.4),from=B.mat('flat')._buf().i.length;
  B.quad([a[0],2,a[1]],[c[0],2,c[1]],[c[0],4,c[1]],[a[0],4,a[1]]);
  subject.info.exterior.parts.push({id:'corridor.testBlocker',ranges:[{key:'flat|core',from,to:B._buf().i.length}]});
  assert.equal(exteriorCorridor(subject,route).pass,false,'an actual full-height facade blocker fails without adding a collider');
  if(process.env.LTSTADEXT_EVIDENCE){const {writeFileSync}=await import('node:fs');writeFileSync(process.env.LTSTADEXT_EVIDENCE+'/corridor-geometry-T'+subject.k.tier+'.json',JSON.stringify(result,null,2)+'\n');}
  console.log('LTSTADEXTG2_CORRIDOR '+JSON.stringify(result));
}

if(process.argv.includes('--measure'))await measure();
else if(process.argv.includes('--followup'))await followup();
else if(process.argv.includes('--corridor'))await corridor();
else {
  for(const tier of [1,3])test('LTSTADEXTG2 T'+tier+' portico has a route-clear standing corridor and continuous real floor',()=>{
    const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--corridor'],{cwd:new URL('../',import.meta.url),env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
  for(const tier of [1,3])test('LTSTADEXTFU follow-up T'+tier+' fascia reach, pale palette, gate ratio and exhaustive foot/seat sweep',()=>{
    const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--followup'],{cwd:new URL('../',import.meta.url),env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:120000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
  for(const tier of [1,3])test('LTSTADEXT T'+tier+' production K1–K7, descriptors, polygons, routes and raw ledger',()=>{
    const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--measure'],{cwd:new URL('../',import.meta.url),env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:90000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  });
  test('LTSTADEXT real support/net deletion, duplicate gate and blocked entry mutations are rejected',async()=>{
    const subject=buildSubject();assert.ok(subject.info.exterior?.parts,'K3 production V-supports required before mutation gates');
    const {auditProduction,capsuleClearance}=await import('../tools/qa/ltstadext/audit.mjs');
    for(const id of ['facade.V.0','practice.net.1']){
      const B=subject.pend.builders[0],part=subject.info.exterior.parts.find(p=>p.id===id),saved=[];
      for(const r of part.ranges){const b=B.bufs.get(r.key);saved.push([b,b.i.slice()]);for(let i=r.from;i<r.to;i++)b.i[i]=0;}
      assert.ok(auditProduction(subject,survey).issues.length,'deleted physical '+id+' cannot pass');
      for(const [b,indices]of saved)b.i=indices;
    }
    subject.info.exterior.parts.push(subject.info.exterior.parts.find(p=>p.id==='gate.arch'));
    assert.ok(auditProduction(subject,survey).issues.some(x=>x.startsWith('gate.arch:')),'duplicate gate rejected');subject.info.exterior.parts.pop();
    const q=LT(188,10),blocker={ring:[[q[0]-2,q[1]-2],[q[0]+2,q[1]-2],[q[0]+2,q[1]+2],[q[0]-2,q[1]+2]],h:3};
    assert.equal(capsuleClearance([LT(188,6),LT(188,40)],[...subject.pend.solids,blocker]).pass,false,'blocked gate entry rejected');
  });
}

await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {LM,LM_FACE}=await import('../js/mapdata.js');
const {LM_POLY,LM_CENTROID}=await import('../js/landmark_polys.js');
const {LM_MODULES}=await import('../js/lm/registry.js');
const url=new URL('../js/lm/place_signs.js',import.meta.url);
const api=fs.existsSync(url)?await import(url):null;
const safe={road:false,water:false,insideSolid:false,obstructed:false,stairs:false,crossing:false,kerbDistance:2,walkable:true,sidewalk:true,y:2.25,surface:.25};

test('LMSIGN1 regression: opera sign belongs beside the entrance axis',async()=>{
  const entrance=[.322,25.1],normal=[Math.sin(.0023),Math.cos(.0023)];
  const actual=api?api.solveSignPlacement({entrance,normal},()=>safe).position:(await import('../js/landmarks.js')).LANDMARKS.find(p=>p.id==='opera');
  const [x,z]=Array.isArray(actual)?actual:[actual.x,actual.z];
  const lateral=Math.abs((x-entrance[0])*normal[1]-(z-entrance[1])*normal[0]);
  assert.ok(lateral>=1&&lateral<=2.5,`actual lateral error ${lateral.toFixed(2)} m; expected 1–2.5 m`);
});

test('one placement rule preserves offsets, orientation and all clearance predicates for the entire registry',()=>{
  assert.ok(api,'the placement and retirement API must exist');
  const aliases={nhahat:'opera',baotang:'museum',buudien:'postoffice',nhatho:'cathedral',ga:'station_bldg'};
  for(const id of Object.keys(LM_MODULES)){
    const key=aliases[id]||id,center=LM_CENTROID[key]||LM[key]||[0,0];
    const anchor=api.deriveEntrance(center,LM_FACE[key]||[0,1],LM_POLY[key]);
    const spec={id,entrance:anchor.point,normal:anchor.normal};
    let probes=0;const row=api.solveSignPlacement(spec,()=>{probes++;return probes<9?{...safe,obstructed:true}:safe;});
    assert.ok(row,id);assert.ok(probes>8,'obstacles cannot be ignored');
    const dx=row.position[0]-spec.entrance[0],dz=row.position[1]-spec.entrance[1];
    const side=dx*anchor.normal[1]-dz*anchor.normal[0],along=dx*anchor.normal[0]+dz*anchor.normal[1];
    // NQTAIL1 item 4: the two-post NQ board needs 2.65 m at its centre to clear 1.6 m at the inner post.
    assert.ok(Math.abs(side)>=1-1e-8&&Math.abs(side)<=(id==='thptnq'?2.65:2.5)+1e-8,id);
    assert.ok(along>0,id);assert.equal(row.insideSolid,false);assert.equal(row.y,2.25);assert.equal(row.onSidewalk,true);
    assert.ok(row.normal[0]*anchor.normal[0]+row.normal[1]*anchor.normal[1]>.866,id);
    for(const flag of ['road','water','insideSolid','obstructed','stairs','crossing'])assert.equal(api.solveSignPlacement(spec,()=>({...safe,[flag]:true})),null,`${id} / ${flag}`);
    for(const invalid of [{kerbDistance:.59},{walkable:false},{y:NaN}])assert.equal(api.solveSignPlacement(spec,()=>({...safe,...invalid})),null,id);
  }
});

test('footprint entrance uses the ray intersection, including concave shapes',()=>{
  assert.ok(api,'the placement and retirement API must exist');
  assert.deepEqual(api.deriveEntrance([0,0],[0,1],[[-3,-2],[3,-2],[3,5],[1,5],[1,2],[-1,2],[-1,5],[-3,5]]).point,[0,2]);
});

test('thin post pushes only the supplied player and leaves routes and elevated floors alone',()=>{
  assert.ok(api,'the placement and retirement API must exist');
  // LMSIGN2 owner geometry: two posts at +/-1.01 m, each radius .035 m.
  const rows=[{position:[0,0],y:2}],player={x:1.11,z:0,y:2},vehicle={x:0,z:0};
  api.pushFromSignPosts(player,rows);assert.ok(player.x>1.46&&player.x<1.47);assert.deepEqual(vehicle,{x:0,z:0});
  const above={x:0,z:0,y:8};api.pushFromSignPosts(above,rows);assert.deepEqual(above,{x:0,z:0,y:8});
  const exact={x:1.01,z:0,y:2};api.pushFromSignPosts(exact,rows);assert.ok(Number.isFinite(exact.z)&&exact.z>0);
});

test('the baked legacy board is removed without touching triangles crossing its bounds',async()=>{
  assert.ok(api,'the placement and retirement API must exist');
  const THREE=await import('three');const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,.5,0,0,0,.5,0, 0,0,0,2,0,0,0,2,0],3));
  assert.equal(api.trimLegacyBoard(geometry,{min:[-1,-1,-1],max:[1,1,1]}),1);
  assert.deepEqual([...geometry.index.array],[3,4,5]);geometry.dispose();
});

test('concave legacy campus entrances agree with the public edge selected by the builder',()=>{
  assert.ok(api,'the placement and retirement API must exist');
  for(const id of ['thcsnq','thcstp','viettiep']){
    const a=api.entranceOnStreetEdge(LM_POLY[id],LM_FACE[id],0);
    assert.ok(a.normal[0]*LM_FACE[id][0]+a.normal[1]*LM_FACE[id][1]>.8,id);
    const distances=LM_POLY[id].map((p,i)=>{const q=LM_POLY[id][(i+1)%LM_POLY[id].length];return Math.hypot((p[0]+q[0])/2-a.point[0],(p[1]+q[1])/2-a.point[1]);});
    assert.ok(Math.min(...distances)<1e-8,id);
  }
});

test('public open gates take priority over a closed gate or a plot centroid',()=>{
  assert.ok(api,'the placement and retirement API must exist');
  const world={lmProc:{planned:{thcsnq:{info:{center:[-350,280],face:[0,-1],gate:[-340,280],gates:[{center:[-340,280],closed:true},{center:[-355,280],closed:false}]}}}}};
  const rows=api.placeAnchors(world,[]);assert.deepEqual(rows.find(r=>r.id==='thcsnq').entrance,[-355,280]);
  const u=api.placeAnchors({lmProc:{planned:{ubnd:{info:{layout:{entrance:{gate:[[170,-788],[174,-788]]}}}}}}},[]).find(r=>r.id==='ubnd');
  assert.deepEqual(u.entrance,[172,-788]);
});

test('bare grass is rejected and a real raised forecourt supplies its actual height',async()=>{
  assert.ok(api,'the placement and retirement API must exist');
  const THREE=await import('three');
  const world={groundHeight:()=>2,roadNet:{surfaceAt:()=>0},isFree:()=>true};
  const scene=new THREE.Scene(),a={module:'fixture',key:'fixture',forecourt:true};
  assert.equal(api.worldProbe(world,()=>2,scene)(0,0,a).walkable,false,'empty land is not a paved forecourt');
  const floor=new THREE.Mesh(new THREE.BoxGeometry(4,.1,4));floor.name='lmp_fixture_paving';floor.position.y=2.05;scene.add(floor);scene.updateMatrixWorld(true);
  const state=api.worldProbe(world,()=>2,scene)(0,0,a);
  assert.equal(state.walkable,true);assert.ok(Math.abs(state.y-2.1)<1e-7);assert.equal(state.stairs,false);
  floor.geometry.dispose();floor.material.dispose();
});

test('retirement strips every triangle of both real embedded boards and preserves the rest',async()=>{
  assert.ok(api,'the placement and retirement API must exist');
  const THREE=await import('three'),{makeCtx,TARGETS}=await import('../js/lm/index.js'),{initKit}=await import('../js/lm/kit.js'),{groundHeightNoDeck}=await import('../js/terrain.js');
  for(const id of ['nhaken','lechan']){
    const world={lmMasses:[],facadeMats:[]};initKit(world);const {k,pend}=makeCtx(id,TARGETS[id],{world,LAND_H:2,groundHeightNoDeck},null);
    const info=(await import('../js/lm/'+id+'.js')).default.build(k);let removed=0,retained=0;
    const p=info.signMove?.nhaken,box=id==='nhaken'?{min:[p[0]-1.201,k.F.y0-.001,p[1]-.151],max:[p[0]+1.201,k.F.y0+3.001,p[1]+.151]}:{min:[-12.126,.099,19.514],max:[-9.874,2.251,19.681]};
    for(const b of pend.builders)for(const buf of b.bufs.values()){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(buf.p,3));g.setIndex(buf.i);
      removed+=api.trimLegacyBoard(g,box,id==='lechan'?k.F:null);retained+=g.index.count/3;g.dispose();
    }
    assert.equal(removed,id==='nhaken'?36:40,id+' complete board only');assert.ok(retained>1000,id+' surrounding architecture remains');
  }
});

test('painted-apron exceptions cannot admit grass outside their surveyed entrance strip',()=>{
  assert.ok(api,'the placement and retirement API must exist');
  const a={id:'thcsnq',entrance:[0,0],normal:[0,1]};
  assert.equal(api.paintedForecourtAt(2,1,a),true);
  for(const p of [[2,5],[3,1],[2,-1]])assert.equal(api.paintedForecourtAt(...p,a),false);
  assert.equal(api.paintedForecourtAt(2,1,{...a,id:'viettiep'}),false,'the palace lawn never becomes a forecourt');
});

test('LMSIGN1 regression: the real opera world hook leaves no old road board and keeps its merged flag',async()=>{
  assert.ok(api?.retireOperaDiscoveryBoard,'the legacy replacement board must be retired too');
  const THREE=await import('three'),O=await import('../js/opera_banners.js'),{LANDMARKS}=await import('../js/landmarks.js'),{EXTRAS}=await import('../js/mapdata.js');
  const old=LANDMARKS.find(l=>l.id==='opera'),scene=new THREE.Scene(),world={groundHeight:()=>2,farHideList:[]};
  const board=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.2,.16),new THREE.MeshLambertMaterial());board.position.set(old.x,4.4,old.z);
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(4,2.6),new THREE.MeshLambertMaterial());flag.userData.dyn=true;
  flag.position.set(EXTRAS.square[0]+LM_FACE.opera[0]*9+20,16.5,EXTRAS.square[1]+LM_FACE.opera[1]*9-6);scene.add(board,flag);
  assert.deepEqual(O.finishOperaDisplays({scene,world}),{boards:1,flag:true,displayCalls:1,bannerCalls:1});
  const mesh=scene.getObjectByName('opera_displays'),g=mesh.geometry,count=g.index.count;
  const p=g.attributes.position,expected=[];for(let i=0;i<count;i+=3){const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];if(ids.every(j=>p.getY(j)>10))expected.push(...ids);}
  assert.ok(expected.length>0,'the actual square flag is in the merged buffer');
  assert.equal(api.retireOperaDiscoveryBoard(scene,world,[old.x,old.z]),124);
  assert.deepEqual([...g.index.array],expected,'every flag index survives, every board index is gone');
  assert.equal(api.retireOperaDiscoveryBoard(scene,world,[old.x,old.z]),0,'idempotent');
  g.dispose();board.geometry.dispose();flag.geometry.dispose();board.material.dispose();flag.material.dispose();
});

test('LMSIGN1 regression: the named legacy youth palace is covered while its optional module is off',async()=>{
  assert.ok(api,'legacy named places need entrance readers too');
  const {claimsAll}=await import('../js/claims.js'),claims=claimsAll(),count=claims.length;
  claims.push({type:'box',kind:'civic',name:'cvh_thanhnien',cx:100,cz:200,hx:30,hz:27,rot:0});
  try{const a=api.placeAnchors({lmProc:{planned:{}}},[]).find(r=>r.id==='cvhkhu');assert.ok(a);assert.deepEqual(a.entrance,[100,173]);assert.ok(Math.abs(a.normal[0])<1e-9&&a.normal[1]===-1);}
  finally{claims.length=count;}
});

test('LMSIGN1 regression: a water barrier cannot put an entrance sign on the opposite shore',()=>{
  assert.ok(api,'an entrance approach must remain on the same shore');
  const a={entrance:[0,0],normal:[0,1]};
  assert.equal(api.solveSignPlacement(a,(x,z)=>z<1?{...safe,walkable:false}:z<3?{...safe,water:true}:safe),null);
});

test('LMSIGN1 regression: landscaped hall forecourt edges stay within the entrance strip',()=>{
  assert.ok(api?.landscapedForecourtAt,'do not move a hall sign to a distant street across its garden');
  for(const id of ['viettiep','cvhkhu']){
    const a={id,entrance:[0,0],normal:[0,1]};assert.equal(api.landscapedForecourtAt(2,1,a),true);
    for(const p of [[2,5],[3,1],[2,-1]])assert.equal(api.landscapedForecourtAt(...p,a),false);
    const w={groundHeight:()=>2,roadNet:{surfaceAt:()=>0},isFree:()=>true};
    assert.equal(api.worldProbe(w,()=>2,null)(2,1,{...a,forecourt:true}).walkable,true);
    assert.equal(api.worldProbe(w,()=>2,null)(2,5,{...a,forecourt:true}).walkable,false);
  }
});

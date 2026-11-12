await import('../net/register.mjs');
const {default:test}=await import('node:test');
const assert=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const THREE=await import('three');
const {emit,on}=await import('../../js/gamehooks.js');
const {startI1World}=await import('../../js/v2/integration/world.js');
const {host,worldHarness,deferred}=await import('./fixtures/nx34b/host.mjs');
const events=await import('../../js/v2/street_events.js');
const {streetModelParts,streetProfile}=await import('../../js/v2/world_meshes.js');
const {gameTime,gameHourFloat,GAME_DAY_S,V2_CLOCK_EPOCH_MS}=await import('../../js/shared/v2/clock.js');
const candleURL=new URL('../../js/v2/candle_decor.js',import.meta.url);
const candles=async()=>{
  try{return await import(candleURL.href);}
  catch(error){if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===candleURL.href)return {};throw error;}
};
const N=1793579904166,D=1793562564583,Q=1793570337500;
function harness({at=N,tier=3,stallId='obj.tea_stall.k7.03',position}={}){
  const h=worldHarness(),{game}=host(),load=h.loadModules;
  const stall=h.tables.transit_geo.objects.find(row=>row.id===stallId);
  game.tier=tier;const pose=position??stall.render.pose;
  game.pState.pos.set(pose.x,game.surfaceY(pose.x,pose.z,2),pose.z);
  let now=at;
  h.options.now=()=>now;h.options.installVehicles=()=>({dispose(){}});
  h.options.loadModules=async()=>{const modules=await load();modules[1]=events;return modules;};
  return {...h,game,stall,setNow:value=>{now=value;}};
}

test('SEVc K7 power cut lights candles at obj.tea_stall.k7.03',async()=>{
  const h=harness(),session=await startI1World(h.game,h.options);
  try{
    emit('frame');
    const root=h.game.scene.getObjectByName('sevc-candles');
    assert.ok(root?.userData.sites?.includes('k7.3.0:obj.tea_stall.k7.03'), 'SEVc candle root missing for k7.3.0 at obj.tea_stall.k7.03');
  }finally{session.dispose();}
});

const presentations=(tables,now)=>events.activeStreetEvents(tables,now).map(event=>events.eventPresentation(tables,event,now));
const countLights=root=>{let total=0;root.traverse(object=>{if(object.isLight)total++;});return total;};
function direct({at=N,tier=3,stallId='obj.tea_stall.k7.03',tables=worldHarness().tables,active,reducedMotion,alive=()=>true,position}={}){
  const {game}=host(),stall=tables.transit_geo.objects.find(row=>row.id===stallId);
  const p=position??stall.render.pose;game.tier=tier;game.pState.pos.set(p.x,2,p.z);
  let now=at,real=1000,reads=0,listener=null,unsubscribed=0;
  const ctx={tables,tier,scene:game.scene,document:globalThis.document,player:{pos:()=>game.pState.pos},nowMs:()=>now};
  const hooks={on(name,fn){assert.equal(name,'frame');listener=fn;return ()=>{unsubscribed++;listener=null;};}};
  return {game,ctx,options:{active:()=>{reads++;return active?active():presentations(tables,now);},hooks,alive,realNow:()=>real,reducedMotion},
    setNow:value=>{now=value;},setReal:value=>{real=value;},frame:()=>listener?.(),reads:()=>reads,unsubscribed:()=>unsubscribed};
}
function watchResources(root){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root.traverse(object=>{if(object.geometry)geometries.add(object.geometry);if(object.material){materials.add(object.material);if(object.material.map)textures.add(object.material.map);}});
  const count={geometries:0,materials:0,textures:0};
  for(const [key,resources]of Object.entries({geometries,materials,textures}))for(const resource of resources)resource.addEventListener('dispose',()=>count[key]++);
  return {geometries,materials,textures,count};
}

test('SEVc seeded schedule keeps N/D/Q, K8 day candles and zone isolation',async()=>{
  const {startCandleDecor}=await candles(),tables=worldHarness().tables;
  assert.ok(presentations(tables,N).some(e=>e.id==='k7.3.0'&&e.zone==='K7'));
  assert.ok(presentations(tables,D).some(e=>e.id==='k8.1.0'&&e.zone==='K8'));
  assert.ok(!presentations(tables,Q).some(e=>['K7','K8'].includes(e.zone)));
  const h=harness({at:D,stallId:'obj.tea_stall.k8.01'}),session=await startI1World(h.game,h.options);
  try{
    emit('frame');const root=h.game.scene.getObjectByName('sevc-candles');
    assert.ok(root.userData.sites.includes('k8.1.0:obj.tea_stall.k8.01'));
    assert.ok(root.children.every(mesh=>mesh.userData.class!=='halo'));
  }finally{session.dispose();}
  for(const opts of [{at:Q},{at:N,position:{x:0,z:0}},{at:N,stallId:'obj.tea_stall.k8.01'},{at:D,stallId:'obj.tea_stall.k7.03'}]){
    const d=direct(opts),before=d.game.scene.children.length,controller=startCandleDecor(d.ctx,d.game,d.options);
    try{
      d.frame();assert.equal(d.game.scene.getObjectByName('sevc-candles'),undefined);
      assert.equal(d.game.scene.children.length,before);assert.equal(controller.stats().calls,0);
      assert.equal(controller.stats().materials,0,'offscreen/irrelevant sites must remain lazy');
    }finally{controller.dispose();}
  }
});

test('SEVc candleSites is pure, deeply frozen, deduplicated, id-sorted and driven by candleDecor data',async()=>{
  const {candleSites,CANDLE_DECOR_VERSION}=await candles(),tables=worldHarness().tables;
  assert.equal(CANDLE_DECOR_VERSION,1);
  const input=presentations(tables,N),before=JSON.stringify([tables,input]),sites=candleSites(tables,input);
  assert.deepEqual(sites.map(s=>s.stallId),['obj.chuahang-tea','obj.tea_stall.k7.01','obj.tea_stall.k7.02','obj.tea_stall.k7.03']);
  assert.equal(JSON.stringify([tables,input]),before);
  assert.ok(Object.isFrozen(sites));assert.ok(sites.every(Object.isFrozen));
  assert.deepEqual(candleSites(tables,[...input,...input].reverse()),sites);
  assert.deepEqual(candleSites(tables,[{id:'unknown',zone:'K7',type:'unregistered'}]),[]);
  for(const absent of [null,undefined,{},[]])assert.deepEqual(candleSites(tables,absent),[]);
  for(const site of sites){
    const stall=tables.transit_geo.objects.find(o=>o.id===site.stallId);
    assert.deepEqual(Object.keys(site).sort(),['id','eventId','zone','stallId','x','z','yaw','sellerOnly'].sort());
    assert.deepEqual([site.x,site.z,site.yaw],Object.values(stall.render.pose));
    assert.equal(site.sellerOnly,stall.render.existingGeometry===true);
    const road=tables.events.positions.find(p=>p.zone==='K7'&&p.typeId===input.find(e=>e.id===site.eventId).type);
    assert.notDeepEqual([site.x,site.z],[road.x,road.z]);
  }
  const clone=structuredClone(tables),original=clone.events.rows.find(row=>row.effects?.candleDecor===true);
  const other=clone.events.rows.find(row=>row.id!==original.id);
  other.effects={...other.effects,candleDecor:true};original.effects.candleDecor=false;
  const moved=candleSites(clone,[{id:'data.occurrence',type:other.id,zone:'K8'}]);
  assert.equal(moved.length,3);assert.ok(moved.every(s=>s.eventId==='data.occurrence'));
  assert.deepEqual(candleSites(clone,input.filter(e=>e.type===original.id)),[],'the former type must stop producing candles when its effect is removed');
});

test('SEVc real I1 frames keep quiet/far/foreign-zone scenes stable and retire candles at endHour',async()=>{
  for(const opts of [{at:Q},{at:N,position:{x:0,z:0}},{at:N,stallId:'obj.tea_stall.k8.01'}]){
    const h=harness(opts),session=await startI1World(h.game,h.options);
    try{
      const before=h.game.scene.children.length;emit('frame');emit('frame');
      assert.equal(h.game.scene.getObjectByName('sevc-candles'),undefined);
      assert.equal(h.game.scene.children.length,before);
    }finally{session.dispose();}
  }
  const h=harness(),session=await startI1World(h.game,h.options);
  const root=h.game.scene.getObjectByName('sevc-candles'),resources=watchResources(root);
  try{
    const event=session.world.events.active().find(e=>e.id==='k7.3.0');
    h.setNow(Math.ceil(V2_CLOCK_EPOCH_MS+(event.gameDay+event.endHour/24)*GAME_DAY_S*1000));
    emit('frame');assert.equal(root.parent,null);assert.equal(root.children.length,0);
    assert.equal(resources.count.geometries,resources.geometries.size);
  }finally{session.dispose();}
  assert.deepEqual(resources.count,{geometries:resources.geometries.size,materials:resources.materials.size,textures:resources.textures.size});
});

function bounds(part){
  let g;
  if(part.t==='b')g=new THREE.BoxGeometry(...part.s);
  else if(part.t==='c')g=new THREE.CylinderGeometry(...part.s,part.seg??8,1,part.open===true);
  else if(part.t==='p')g=new THREE.PlaneGeometry(...part.s);
  else{
    const r=part.s[0],h=part.s[1];
    g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-r,0,-r,r,h,r],3));
  }
  try{
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...part.p),new THREE.Quaternion().setFromEuler(
      new THREE.Euler((part.rx??0)*Math.PI/180,(part.ry??0)*Math.PI/180,(part.rz??0)*Math.PI/180)),new THREE.Vector3(1,1,1));
    g.applyMatrix4(matrix);g.computeBoundingBox();return g.boundingBox.clone();
  }finally{g.dispose();}
}
const triangles=part=>part.t==='b'?12:part.t==='c'?(part.open?2:4)*part.seg:2;
test('SEVc cabinet anchor, inset and 2cm AABB clearance hold at all seven K7/K8 stalls in T1 and T3',async()=>{
  const {candleSites,candleParts}=await candles(),tables=worldHarness().tables;
  const sites=[...candleSites(tables,presentations(tables,N)),...candleSites(tables,presentations(tables,D))];
  assert.equal(sites.length,7);assert.equal(sites.filter(s=>s.sellerOnly).length,2);
  for(const tier of [1,3])for(const site of sites){
    const stall=tables.transit_geo.objects.find(o=>o.id===site.stallId),placement={id:stall.id,...stall.render,sellerOnly:site.sellerOnly};
    const source=streetModelParts(tables,placement,tier),frame=source.find(p=>p.id==='tea_box_frame'),parts=candleParts(tables,site,tier);
    const anchor=frame.p[1]+frame.s[1]/2,tray=parts.find(p=>p.id==='tray');
    assert.ok(Math.abs(anchor-.83)<1e-8);assert.ok(Math.abs(bounds(tray).min.y-anchor)<=.01);
    assert.deepEqual(candleParts(tables,site,tier),parts,'pure recipe');
    assert.ok(parts.every(p=>['body','flame','halo'].includes(p.class)));
    assert.equal(parts.filter(p=>/^candle\.\d+$/.test(p.id)).length,tier===1?2:5);
    assert.ok(parts.filter(p=>/^candle\.\d+$/.test(p.id)).every(p=>p.seg===(tier===1?5:8)));
    assert.ok(parts.reduce((sum,p)=>sum+triangles(p),0)<=(tier===1?64:400));
    for(const part of parts){
      const box=bounds(part),label=`${site.stallId} T${tier} ${part.id}`;
      assert.ok(box.min.x>=frame.p[0]-frame.s[0]/2+.04-1e-6,label+' x min inset');
      assert.ok(box.max.x<=frame.p[0]+frame.s[0]/2-.04+1e-6,label+' x max inset');
      assert.ok(box.min.z>=frame.p[2]-frame.s[2]/2+.04-1e-6,label+' z min inset');
      assert.ok(box.max.z<=frame.p[2]+frame.s[2]/2-.04+1e-6,label+' z max inset');
      for(const other of source.filter(p=>!p.id.startsWith('tea_box')))
        assert.ok(!box.clone().expandByScalar(.02-1e-6).intersectsBox(bounds(other)),label+' intersects '+other.id);
    }
  }
});

test('SEVc tiers merge classes within actual triangle/call budgets, with zero added lights and no shadows',async()=>{
  const {startCandleDecor}=await candles();
  for(const tier of [0,1,2,3]){
    const d=direct({tier}),lights=countLights(d.game.scene),controller=startCandleDecor(d.ctx,d.game,d.options);
    try{
      const s=controller.stats(),geometryTriangles=controller.root.children.reduce((sum,mesh)=>sum+mesh.geometry.attributes.position.count/3,0);
      assert.equal(s.profile,streetProfile(tier));assert.equal(s.calls,tier<2?2:3);assert.equal(s.triangles,geometryTriangles);
      assert.equal(s.perSite.length,1);assert.ok(s.triangles<=(tier<2?64:400));
      assert.equal(new Set(controller.root.children.map(mesh=>mesh.userData.class)).size,s.calls);
      assert.ok(controller.root.children.every(mesh=>mesh.castShadow===false&&(!mesh.material.transparent||mesh.material.forceSinglePass)));
      assert.equal(countLights(d.game.scene),lights);assert.equal(s.lights,0);
      assert.equal(s.textures,tier<2?0:1);assert.equal(s.textureBytes,tier<2?0:4*(tier===2?32:64)**2);
    }finally{controller.dispose();}
  }
});

test('SEVc multiple sites merge into the same two/three calls with per-site caps',async()=>{
  const {startCandleDecor}=await candles();
  for(const tier of [1,3]){
    const tables=structuredClone(worldHarness().tables),stalls=tables.transit_geo.objects.filter(o=>o.kind==='tea_stall'&&o.zone==='K7');
    for(const stall of stalls)stall.render.pose={x:353.31,z:932.53,yaw:stall.render.pose.yaw};
    const d=direct({tier,tables}),controller=startCandleDecor(d.ctx,d.game,d.options);
    try{
      const stats=controller.stats();assert.equal(stats.sites.length,4);assert.equal(stats.calls,tier===1?2:3);
      assert.ok(stats.perSite.every(s=>s.triangles<=(tier===1?64:400)));
      assert.equal(stats.perSite.reduce((sum,s)=>sum+s.triangles,0),stats.triangles);
    }finally{controller.dispose();}
  }
});

test('SEVc day/night and range transitions reuse materials; the halo is a text-free radial canvas',async()=>{
  const {startCandleDecor}=await candles();
  for(const tier of [2,3]){
    const tables=worldHarness().tables,fixed=presentations(tables,N),d=direct({tier,tables,active:()=>fixed});
    const drawn=[],doc=globalThis.document;
    d.ctx.document={createElement(tag){
      assert.equal(tag,'canvas');const canvas=doc.createElement(tag),getContext=canvas.getContext.bind(canvas);
      canvas.getContext=type=>new Proxy(getContext(type),{get(target,key){
        const value=target[key];
        if(['createRadialGradient','fillText','strokeText'].includes(key))return (...args)=>{drawn.push(String(key));return value.apply(target,args);};
        return typeof value==='function'?value.bind(target):value;
      }});return canvas;
    }};
    const controller=startCandleDecor(d.ctx,d.game,d.options),original=new Map(controller.root.children.map(m=>[m.userData.class,m.material]));
    try{
      const halo=original.get('halo');assert.equal(halo.map.image.width,tier===2?32:64);assert.equal(halo.map.image.height,tier===2?32:64);
      assert.deepEqual(drawn,['createRadialGradient']);
      d.setNow(D);d.frame();assert.equal(controller.stats().halo,false);
      assert.equal(controller.root.children.find(m=>m.userData.class==='body').material,original.get('body'));
      assert.equal(controller.stats().triangles,344);
      d.game.pState.pos.set(0,2,0);d.frame();assert.equal(controller.root.parent,null);
      d.game.pState.pos.set(353.31,2,932.53);d.setNow(N);d.frame();
      for(const mesh of controller.root.children)assert.equal(mesh.material,original.get(mesh.userData.class));
      assert.deepEqual(drawn,['createRadialGradient'],'canvas is created once per owner');
    }finally{controller.dispose();}
  }
});

test('SEVc tier-one and reduced motion flicker stay constant; high-tier flicker changes one material scalar',async()=>{
  const {startCandleDecor}=await candles();
  for(const opts of [{tier:1},{tier:3,reducedMotion:true},{tier:3,reducedMotion:()=>true},{tier:3,reducedMotion:false}]){
    const d=direct(opts),controller=startCandleDecor(d.ctx,d.game,d.options),resources=watchResources(controller.root);
    try{
      const before=controller.stats(),flame=controller.root.children.find(m=>m.userData.class==='flame').material;
      const version=flame.version;d.setReal(1234);d.frame();
      const after=controller.stats();assert.equal(after.builds,before.builds);assert.equal(flame.version,version);
      if(opts.reducedMotion||opts.tier===1)assert.equal(after.flicker,before.flicker);
      else assert.notEqual(after.flicker,before.flicker);
      assert.deepEqual(resources.count,{geometries:0,materials:0,textures:0});
    }finally{controller.dispose();}
  }
});

test('SEVc lazy range follows visibleM, reevaluating only on a game second or at least 2m movement',async()=>{
  const {startCandleDecor}=await candles();
  for(const tier of [1,3]){
    const radius=tier===1?40:80,d=direct({tier}),pose=d.game.pState.pos.clone();
    d.game.pState.pos.x+=radius+3;
    const before=d.game.scene.children.length,controller=startCandleDecor(d.ctx,d.game,d.options);
    try{
      assert.equal(controller.root.parent,null);assert.equal(d.game.scene.children.length,before);
      const reads=d.reads();d.game.pState.pos.x-=1.9;d.frame();assert.equal(d.reads(),reads);
      d.game.pState.pos.x-=1.2;d.frame();assert.ok(controller.root.parent);assert.equal(d.reads(),reads+1);
      const resources=watchResources(controller.root),built=controller.stats().builds;
      d.game.pState.pos.copy(pose);controller.update();assert.equal(controller.stats().builds,built,'no rebuild for unchanged site set');
      d.setNow(N+Math.ceil(GAME_DAY_S*1000/86400));d.frame();assert.equal(d.reads(),reads+3);
      d.game.pState.pos.x+=radius+3;d.frame();assert.equal(controller.root.parent,null);
      assert.equal(resources.count.geometries,resources.geometries.size);
      assert.equal(controller.stats().geometryBytes,0);assert.deepEqual(controller.root.userData.sites,[]);
    }finally{controller.dispose();}
  }
});

test('SEVc exact endHour removes root and releases every owned resource once; no rebuild after disposal',async()=>{
  const {startCandleDecor}=await candles(),d=direct(),controller=startCandleDecor(d.ctx,d.game,d.options);
  const resources=watchResources(controller.root),occurrence=presentations(d.ctx.tables,N).find(e=>e.id==='k7.3.0');
  const end=Math.ceil(V2_CLOCK_EPOCH_MS+(occurrence.gameDay+occurrence.endHour/24)*GAME_DAY_S*1000);
  d.setNow(end);d.frame();assert.equal(controller.root.parent,null);assert.equal(controller.stats().calls,0);
  assert.equal(resources.count.geometries,resources.geometries.size);
  controller.dispose();controller.dispose();
  assert.deepEqual(resources.count,{geometries:resources.geometries.size,materials:resources.materials.size,textures:resources.textures.size});
  assert.equal(d.unsubscribed(),1);assert.equal(controller.stats().textures,0);
  const builds=controller.stats().builds;d.setNow(N);controller.update(true);d.frame();
  assert.equal(controller.stats().builds,builds);assert.equal(controller.root.parent,null);
});

test('SEVc alive false releases the frame listener, geometry, materials and halo texture',async()=>{
  const {startCandleDecor}=await candles();let alive=true;
  const d=direct({alive:()=>alive}),controller=startCandleDecor(d.ctx,d.game,d.options),resources=watchResources(controller.root);
  alive=false;d.frame();controller.dispose();
  assert.equal(controller.root.parent,null);assert.equal(controller.stats().disposed,true);assert.equal(d.unsubscribed(),1);
  assert.deepEqual(resources.count,{geometries:resources.geometries.size,materials:resources.materials.size,textures:resources.textures.size});
  alive=true;controller.update(true);assert.equal(controller.root.parent,null);
});

test('SEVc I1 load is gated, abort-safe while importing, and disposes its owned controller',async()=>{
  const missing=harness();missing.game.v2.search='?v2=0';let loads=0;
  const off=await startI1World(missing.game,{...missing.options,loadCandles:async()=>{loads++;return candles();}});
  off.dispose();assert.equal(loads,0);
  const h=harness(),gate=deferred(),entered=deferred(),abort=new AbortController();let starts=0;
  const pending=startI1World(h.game,{...h.options,signal:abort.signal,loadCandles:async()=>{entered.resolve();return gate.promise;}});
  await entered.promise;abort.abort();gate.resolve({startCandleDecor(){starts++;}});
  await assert.rejects(pending,/i1_session_unavailable/);assert.equal(starts,0);
  assert.equal(h.game.scene.getObjectByName('sevc-candles'),undefined);assert.equal(Object.hasOwn(h.game,'worldV2Ports'),false);
  const normal=harness(),module=await candles();let disposed=0;
  const session=await startI1World(normal.game,{...normal.options,loadCandles:async()=>({startCandleDecor(...args){const c=module.startCandleDecor(...args);return {...c,dispose(){disposed++;c.dispose();}};}})});
  session.dispose();session.dispose();emit('frame');assert.equal(disposed,1);
  assert.equal(normal.game.scene.getObjectByName('sevc-candles'),undefined);
});

test('SEVc source keeps approved imports, deterministic quality and no custom shader or lights',()=>{
  const source=readFileSync(candleURL,'utf8');
  assert.doesNotMatch(source,/[À-ỹ]/u);
  assert.doesNotMatch(source,/Math\.random|Date\.now|setInterval|HAS_TOUCH|IS_MOBILE|\bLITE\b|onBeforeCompile|PointLight|SpotLight|mat_dien/);
  assert.deepEqual([...source.matchAll(/^import .* from ['"]([^'"]+)['"]/gm)].map(m=>m[1]),['three','./world_meshes.js','../shared/v2/clock.js']);
});

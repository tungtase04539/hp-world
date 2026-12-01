await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const {createChosatScene}=await import('../../js/interior/special/chosat.js');
const {createNhahatScene}=await import('../../js/interior/special/nhahat.js');
const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import('../../js/shared/v2/clock.js');
const day=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3;

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const THREE=await import('three');
const {createKit,createView,SPECIAL_MATERIAL_PORT_VERSION}=await import('../../js/interior/special/kit.js');
const hasAdapter=fs.existsSync(new URL('../../js/interior/special/material_port.js',import.meta.url));
const {createSpecialMaterialPort,SPECIAL_MATERIAL_PORT_ADAPTER_VERSION}=hasAdapter?await import('../../js/interior/special/material_port.js'):{};
const {DATA:MARKET}=await import('../../js/interior/special/data_chosat.js');
const {DATA:THEATRE}=await import('../../js/interior/special/data_nhahat.js');
const {stallSlots}=await import('../../js/interior/special/layout.js');
const {signature,snapshots}=await import('./fixtures/nx04/legacy_snapshot.mjs');
const {trackedLibrary,realPort,instrument,compile,paintAt,host,used,materialIds,catalog,night}=hasAdapter?await import('./fixtures/nx04/helpers.mjs'):{};
const legacy=JSON.parse(fs.readFileSync(new URL('./fixtures/nx04/legacy.json',import.meta.url)));
const lots=new Map(stallSlots().map(s=>[s.slotId,{holder:'me',open:true,level:3,name:''}]));
const close=(...v)=>v.forEach(x=>x?.dispose());
function meshes(v){const a=[];v.current.group.traverse(o=>{if(o.isMesh)a.push(o);});return a;}
function classStats(stat){const {materialRoutes,liveBindings,...plain}=stat;return plain;}
function costs(v){const s=v.stats();return {calls:s.calls,triangles:s.triangles,static:s.static,labels:s.labels};}
function watchResources(records){
  const seen=new Map(),events=[];
  for(const r of records)for(const value of [r.mesh.geometry,r.mesh,r.material,r.descriptor.map,r.descriptor.normal])if(value?.addEventListener&&!seen.has(value)){
    seen.set(value,0);value.addEventListener('dispose',()=>{seen.set(value,seen.get(value)+1);events.push(value);});
  }
  return {seen,events};
}

test('NX04 regression: both real G23 scenes bind streamed meshes before render',async()=>{
  for(const [factory,first,next] of [[createChosatScene,'chosat_1A','chosat_1C'],[createNhahatScene,'nhahat_sanh','nhahat_khan_phong']]){
    const owner=hasAdapter?await realPort():null;
    const bound=[];let releases=0;
    const materialPort={version:1,bind(mesh,descriptor){
      assert.equal(mesh.isMesh,true);assert.equal(mesh.parent,null,'bind before insertion');
      assert.ok(mesh.geometry.attributes.position.count>0);assert.equal(descriptor.cellId,bound.length===0?first:descriptor.cellId);
      if(mesh.isInstancedMesh)assert.ok(mesh.instanceMatrix.array.some(n=>n!==0),'final instance transforms');
      bound.push({mesh,descriptor});let live=true;
      const binding=owner?.port.bind(mesh,descriptor)??{material:mesh.material,route:'local',release(){}};
      return {...binding,release(){if(live){live=false;releases++;binding.release();}}};
    }};
    let v;
    try{
      v=factory({tier:3,cell:first,now:day,materialPort});
      assert.ok(bound.length>0,`${first}: supplied materialPort must bind real meshes before render`);
      const before=bound.length;v.setCell(next);
      assert.ok(bound.length>before,`${next}: streamed cell must use the same port`);
      assert.ok(bound.slice(before).every(b=>b.descriptor.cellId===next));assert.ok(releases>0,'old cell bindings released');
    }finally{v?.dispose();v?.dispose();owner?.port.dispose();owner?.library.dispose();}
    assert.equal(releases,bound.length,'one release per binding');
  }
});

test('NX04 no-port signatures match all 64 actual BASE cell/tier/day/show snapshots',async()=>{
  const actual=await snapshots();assert.deepEqual(actual,legacy);
});

test('NX04 real XB3 composition T1/T3: all cells, routes, paint, floors, labels, taper, fade and budgets',async()=>{
  const table=[];
  for(const tier of [1,3]){
    const {library,log,port}=await realPort({tier});const wire=instrument(port);
    try{
      for(const cell of [...MARKET.market.cells.map(c=>c.id),'nhahat_sanh','nhahat_khan_phong']){
        const factory=cell.startsWith('chosat')?createChosatScene:createNhahatScene;
        const opts={tier,cell,lots,now:day,showState:'show'};
        const plain=factory(opts),start=wire.records.length,view=factory({...opts,materialPort:wire.materialPort});
        try{
          view.update({dt:2.5});plain.update({dt:2.5});
          assert.deepEqual(costs(view),costs(plain));
          assert.deepEqual(classStats(view.stats()),plain.stats());
          const records=wire.records.slice(start),converted=records.filter(r=>r.route==='converted'),local=records.filter(r=>r.route==='local');
          assert.equal(records.length,meshes(view).length,'every cell mesh bound, actor/rings separately owned');
          assert.ok(converted.length>0&&local.length>0);assert.deepEqual(view.stats().materialRoutes,{converted:converted.length,local:local.length});
          assert.equal(view.stats().liveBindings,records.length);
          assert.equal(port.stats().bindings,records.length);assert.equal(log.releases,0,'caller lease stays live between cells');
          for(const r of records){
            const {mesh,descriptor:d,material,route}=r;
            assert.equal(d.cellId,cell);assert.equal(d.tier,tier);assert.ok(Object.isFrozen(d));assert.ok(Object.isFrozen(d.paint));assert.ok(Object.isFrozen(d.state));
            if(route==='converted'){
              assert.ok(mesh.instanceColor==null);assert.ok(material.isMeshStandardMaterial);assert.ok(material.userData.gfx);
              assert.ok(!log.materials.has(material),'binding clone, never borrowed source in kit resources');
              assert.equal(material.map,d.map);assert.equal(material.normalMap,d.normal);
              for(const key of ['transparent','depthWrite','side','forceSinglePass','blending','toneMapped'])assert.equal(material[key],d.state[key],`preserve ${key} on ${d.materialClass}`);
              assert.ok(['gfxLayer','gfxTint','gfxAux'].every(k=>mesh.geometry.getAttribute(k)));
              assert.equal(mesh.geometry.getAttribute('gfxLayer').isInstancedBufferAttribute,mesh.isInstancedMesh||undefined);
              const shader=compile(material);assert.match(shader.vertexShader,/attribute float gfxLayer/);assert.match(shader.vertexShader,/attribute vec3 gfxTint/);
              assert.equal(shader.uniforms.gfxWet,library.wet.uniform);
              assert.equal(shader.uniforms.gfxAlbedo.value,material.userData.gfx.uniforms.gfxAlbedo.value);
              assert.match(shader.fragmentShader,/float gfxWetFactor/);assert.match(shader.fragmentShader,/nx04Roughness/);
              if(d.g23Taper)assert.match(shader.vertexShader,/transformed.xz \*= mix\(1.0, g23Taper/);
              if(d.g23Uv)assert.match(shader.vertexShader,/vGfxUV = g23Uv/);
              if(d.g23Opacity){assert.match(shader.fragmentShader,/diffuseColor.a \*= vG23Opacity/);assert.equal(material.alphaTest,0);assert.equal(material.depthWrite,false);}
              assert.match(material.customProgramCacheKey(),/^gfx2:xb3:v1:opaque:T[13]:.*\|nx04-v1:/);
              for(const i of new Set([0,(mesh.count??mesh.geometry.attributes.position.count)-1])){
                const expected=new THREE.Color(d.paint[d.paint.length===1?0:i]).toArray(),actual=paintAt(mesh,i);
                actual.forEach((v,k)=>assert.ok(Math.abs(v-expected[k])<1e-6,`${cell} ${d.materialClass} paint ${i}`));
              }
            }else{
              assert.ok(!material.userData.gfx,'local never counted as conversion');
              assert.ok(material.isMeshLambertMaterial||material.isMeshBasicMaterial);assert.ok(!['floor','wood','fabric','plastic','metal'].includes(d.materialClass));
            }
          }
          assert.ok(records.some(r=>r.descriptor.materialClass==='floor'&&r.route==='converted'));
          assert.ok(records.some(r=>r.descriptor.materialClass==='decal'&&r.route==='local'&&r.descriptor.map));
          if(cell.endsWith('A'))assert.ok(records.some(r=>r.descriptor.feature==='stringer'&&r.route==='converted'));
          if(cell==='nhahat_khan_phong'){
            assert.equal(records.filter(r=>r.descriptor.feature==='curtain'&&r.route==='converted').length,2);
            assert.equal(view.scene.getObjectByName('special-stage-pools').material.opacity,.3);
            const seat=view.scene.getObjectByName('d3:b:fabric'),floor=view.scene.getObjectByName('special-floor'),luma=a=>a[0]*.2126+a[1]*.7152+a[2]*.0722;
            const floorLum=luma(paintAt(floor));assert.ok(floorLum<=.009);
            assert.ok(Array.from({length:seat.count},(_,i)=>luma(paintAt(seat,i))).some(l=>(l+.05)/(floorLum+.05)>=3));
          }
          if(cell.startsWith('chosat')){
            assert.ok(records.filter(r=>r.route==='converted'&&r.descriptor.materialClass==='metal').some(r=>r.descriptor.paint.includes('#2f6b5e')),'authored green steel retained');
            const o=view.current.occluders[0],centre=o.bounds[0].getCenter(new THREE.Vector3()),target=centre.clone().add(new THREE.Vector3(0,0,-12));
            view.current.occlude({position:centre.clone().add(new THREE.Vector3(0,0,8))},target);assert.equal(o.opacity.getX(0),.25);
            view.current.occlude({position:target.clone().add(new THREE.Vector3(0,0,-40))},target);assert.equal(o.opacity.getX(0),1);
          }
          table.push({tier,cell,...costs(view),routes:view.stats().materialRoutes,bindings:records.length});
        }finally{close(view,plain);}
        assert.equal(port.stats().bindings,0);assert.ok(wire.records.slice(start).every(r=>r.releases===1));
      }
      assert.ok(log.prepares>0&&log.sets>1000,'real prepare/setInstance called on actual composition');
      assert.equal(log.disposals,0);port.dispose();port.dispose();assert.equal(log.releases,1);assert.equal(used(library),0);
    }finally{port.dispose();library.dispose();}
  }
  console.log('NX04_ROUTE_COST_TABLE '+JSON.stringify(table));
});

test('NX04 two scenes share port: independent maps/uniforms/hooks, rebuild, show and deferred port disposal',async()=>{
  const {library,log,port}=await realPort();const wire=instrument(port);
  let a,b;
  try{
    a=createChosatScene({tier:3,now:day,lots,materialPort:wire.materialPort});b=createNhahatScene({tier:3,cell:'nhahat_khan_phong',materialPort:wire.materialPort});
    const floorA=meshes(a).find(m=>m.material.userData.nx04?.feature.includes(':floor:'))??meshes(a)[0],floorB=b.scene.getObjectByName('special-floor');
    assert.notEqual(floorA.material,floorB.material);assert.notEqual(floorA.material.map,floorB.material.map);
    assert.notEqual(floorA.material.userData.gfx,floorB.material.userData.gfx);assert.notEqual(floorA.material.userData.gfx.uniforms,floorB.material.userData.gfx.uniforms);
    assert.notEqual(floorA.material.userData.gfx.uniforms.gfxDebug,floorB.material.userData.gfx.uniforms.gfxDebug);
    assert.equal(floorA.material.userData.gfx.uniforms.gfxWet,floorB.material.userData.gfx.uniforms.gfxWet);
    assert.notEqual(floorA.material.userData.nx04.uniforms,floorB.material.userData.nx04.uniforms);
    const src=[...log.materials][0],saved={compile:src.onBeforeCompile,key:src.customProgramCacheKey(),map:src.map,opacity:src.opacity,emissive:src.emissive.toArray()};
    const bMaterials=new Set(meshes(b).map(m=>m.material)),bMaps=new Set([...bMaterials].map(m=>m.map).filter(Boolean));let bDisposed=0;
    for(const r of [...bMaterials,...bMaps])r.addEventListener('dispose',()=>bDisposed++);
    const bCounts=b.stats().liveBindings;
    a.setCell('chosat_1C');a.setLotStates(lots);a.update({now:night});a.rebuild();assert.equal(bDisposed,0);assert.equal(port.stats().bindings,a.stats().liveBindings+bCounts);
    b.setShowState('show');b.update({dt:2.5,now:day+9000});assert.equal(b.stats().curtain,1);assert.equal(a.stats().hours,'closed');
    library.wet.set(.7);assert.equal(compile(floorB.material).uniforms.gfxWet.value,.7);
    assert.deepEqual({compile:src.onBeforeCompile,key:src.customProgramCacheKey(),map:src.map,opacity:src.opacity,emissive:src.emissive.toArray()},saved);
    const bound=wire.records.filter(r=>r.releases===0),watch=watchResources(bound),cloneSet=new Set(bound.filter(r=>r.route==='converted').map(r=>r.material));
    let sourcesDisposed=0;for(const m of log.materials)m.addEventListener('dispose',()=>sourcesDisposed++);
    port.dispose();port.dispose();assert.equal(log.releases,0);assert.ok(port.stats().bindings>0);assert.throws(()=>a.rebuild(),/disposed|aborted/);
    a.dispose();a.dispose();assert.equal(bDisposed,0);assert.ok(port.stats().bindings>0);assert.equal(log.releases,0);
    // Still-live B renders/updates after port closing; a failed rebuild cannot kill it.
    b.update({dt:1});for(const m of meshes(b))if(m.material.userData.gfx)compile(m.material);
    b.dispose();b.dispose();assert.equal(port.stats().bindings,0);assert.equal(log.releases,1);assert.equal(used(library),0);assert.equal(sourcesDisposed,0);
    for(const r of cloneSet)assert.equal(watch.seen.get(r),1,'adapter clones disposed once by binding release');
    assert.ok(wire.records.every(r=>r.releases===1));assert.equal(log.disposals,0);
  }finally{close(a,b);port.dispose();library.dispose();}
});

test('NX04 two ports sharing one library retain separate leases and keep surviving cells alive',async()=>{
  const tracked=trackedLibrary(),one=await realPort({library:tracked}),two=await realPort({library:tracked});let a,b;
  try{
    a=createChosatScene({tier:3,now:day,materialPort:one.port});b=createNhahatScene({tier:3,materialPort:two.port});
    assert.equal(tracked.log.acquires,2);one.port.dispose();a.dispose();assert.equal(tracked.log.releases,1);assert.ok(used(tracked.library)>0);
    b.setCell('nhahat_khan_phong');b.rebuild();assert.ok(b.stats().materialRoutes.converted>0);assert.equal(two.port.stats().closing,false);
    two.port.dispose();assert.equal(tracked.log.releases,1);b.dispose();assert.equal(tracked.log.releases,2);assert.equal(used(tracked.library),0);
  }finally{close(a,b);close(one.port,two.port,tracked.library);}
});

test('NX04 later bind throw/invalid return/thenable cleans partial constructors and streamed cells',async()=>{
  const {library,log,port}=await realPort();
  try{
    for(const [factory,cell]of [[createChosatScene,'chosat_1A'],[createNhahatScene,'nhahat_khan_phong']]){
      const wire=instrument(port,{throwAt:5}),resources=[];
      wire.materialPort.bind=((original)=>function(mesh,d){resources.push(mesh.geometry,d.map);return original.call(this,mesh,d);})(wire.materialPort.bind);
      const disposed=new Map();
      const oldBind=wire.materialPort.bind;wire.materialPort.bind=function(m,d){for(const r of [m.geometry,d.map].filter(Boolean))if(!disposed.has(r)){disposed.set(r,0);r.addEventListener('dispose',()=>disposed.set(r,disposed.get(r)+1));}return oldBind.call(this,m,d);};
      assert.throws(()=>factory({tier:3,cell,now:day,materialPort:wire.materialPort}),/nx04_injected_later_bind/);
      assert.equal(port.stats().bindings,0);assert.ok(wire.records.every(r=>r.releases===1));assert.ok([...disposed.values()].every(n=>n===1));
    }
    const partial=instrument(port,{throwAt:2}),kit=createKit(MARKET,3,{cellId:'chosat_1A',materialPort:partial.materialPort}),root=new THREE.Group(),foreign=new THREE.Object3D();root.add(foreign);
    kit.box([1,1,1],[1,1,1],'wood','wd.light');kit.box([2,1,1],[1,1,1],'metal','m.iron_green');
    assert.throws(()=>kit.build(root),/nx04_injected_later_bind/);assert.deepEqual(root.children,[foreign],'kit removes only meshes inserted by its failed build');
    assert.equal(port.stats().bindings,0);assert.ok(partial.records.every(r=>r.releases===1));kit.dispose();kit.dispose();assert.throws(()=>kit.build(root),/special_kit_disposed/);
    let count=0,lateReleased=0;
    for(const result of [()=>({material:{},route:'converted',release(){lateReleased++;}}),()=>Promise.resolve({release(){lateReleased++;}})]){
      const kit=createKit(MARKET,3,{cellId:'chosat_1A',materialPort:{version:1,bind:result}});kit.box([1,1,1],[1,1,1],'wood','wd.light');
      assert.throws(()=>kit.build(new THREE.Group()),/invalid_special_material_binding|synchronous/);kit.dispose();count++;
    }
    await Promise.resolve();await Promise.resolve();assert.equal(lateReleased,2);
    const first=instrument(port),view=createChosatScene({tier:3,now:day,materialPort:first.materialPort});
    const original=first.materialPort.bind;first.materialPort.bind=function(){throw Error('next-cell');};
    assert.throws(()=>view.setCell('chosat_1C'),/next-cell/);assert.equal(view.current,null);assert.equal(port.stats().bindings,0);view.dispose();view.dispose();first.materialPort.bind=original;
    assert.equal(log.releases,0,'failures never dispose caller-owned port or lease');
  }finally{port.dispose();library.dispose();}
});

test('NX04 adapter validates explicit canonical mapping/profile/state and cleans acquisition abort/reject',async()=>{
  const tracked=trackedLibrary();await tracked.library.ready;const base=used(tracked.library);
  try{
    for(const args of [
      {},{library:tracked.library,profile:'T1',materialIds},{library:tracked.library,profile:'T3',materialIds:{}},
      {library:tracked.library,profile:'T3',materialIds:{...materialIds,metal:'missing'}},
      {library:tracked.library,profile:'T3',materialIds:{...materialIds,metal:'XD5/metal_painted_green_a'}},
      {library:tracked.library,profile:'T3',materialIds:{...materialIds,glass:'XD5/door_glass_alu'}},
      {library:tracked.library,profile:'T3',materialIds:{...materialIds,wood:'XD2-F10-12/f10_wall_breeze_block'}}
    ])await assert.rejects(createSpecialMaterialPort(args));
    assert.equal(tracked.log.acquires,0);
    const pre=new AbortController();pre.abort();await assert.rejects(createSpecialMaterialPort({library:tracked.library,profile:'T3',materialIds,signal:pre.signal}),{name:'AbortError'});
    let readyResolve;const ready=tracked.library.ready;tracked.library.ready=new Promise(r=>{readyResolve=r;});
    const mid=new AbortController(),waiting=createSpecialMaterialPort({library:tracked.library,profile:'T3',materialIds,signal:mid.signal});mid.abort();readyResolve();await assert.rejects(waiting,{name:'AbortError'});tracked.library.ready=ready;
    const originalAcquire=tracked.library.acquire;let releaseAcquire;
    tracked.library.acquire=async ids=>{const lease=await originalAcquire(ids);await new Promise(r=>{releaseAcquire=r;});return lease;};
    const late=new AbortController(),pending=createSpecialMaterialPort({library:tracked.library,profile:'T3',materialIds,signal:late.signal});
    while(!releaseAcquire)await new Promise(r=>setImmediate(r));assert.ok(used(tracked.library)>base);late.abort();releaseAcquire();await assert.rejects(pending,{name:'AbortError'});assert.equal(used(tracked.library),base);assert.equal(tracked.log.releases,1);
    tracked.library.acquire=originalAcquire;
    const material=tracked.library.material;tracked.library.material=()=>{throw Error('source-reject');};
    await assert.rejects(createSpecialMaterialPort({library:tracked.library,profile:'T3',materialIds}),/source-reject/);assert.equal(used(tracked.library),base);tracked.library.material=material;
    const rejectLibrary=trackedLibrary({capacities:1});
    try{await assert.rejects(createSpecialMaterialPort({library:rejectLibrary.library,profile:'T3',materialIds:{...materialIds,wood:'XD5/wall_plaster_white_b'}}),/overflow/);assert.equal(used(rejectLibrary.library),0);}finally{rejectLibrary.library.dispose();}
    const after=new AbortController(),p=await createSpecialMaterialPort({library:tracked.library,profile:'T3',materialIds,signal:after.signal}),v=createNhahatScene({tier:3,materialPort:p});
    after.abort();assert.ok(p.stats().bindings>0);assert.equal(p.stats().leaseReleased,false);v.dispose();assert.equal(p.stats().leaseReleased,true);p.dispose();
  }finally{tracked.library.dispose();}
});

test('NX04 installer forwards same ready port on enter/setCell/rebuild/re-entry and owns no port',async()=>{
  const {library,log,port}=await realPort(),wire=instrument(port),h=host({materialPort:wire.materialPort});
  try{
    const c=h.install();assert.equal(wire.records.length,0,'install is lazy');
    for(const place of ['cho_sat_hall','nha_hat_lobby']){
      assert.equal(await c.enter(place),true);assert.ok(wire.records.length>0);h.render();
      if(place==='cho_sat_hall'){await c.setCell('chosat_1C');c.setLotStates(lots);assert.equal(c.snapshot.cell,'chosat_1C');}
      else {await c.setCell('nhahat_khan_phong');c.setShowStateOverride('show');h.render();assert.equal(h.timers.size,1);}
      assert.deepEqual(c.snapshot.stats.materialRoutes,{converted:wire.records.filter(r=>!r.releases&&r.route==='converted').length,local:wire.records.filter(r=>!r.releases&&r.route==='local').length});
      await c.leave();assert.equal(port.stats().bindings,0);assert.equal(h.timers.size,0);assert.equal(h.body.children.length,0);
    }
    assert.equal(await c.enter('cho_sat_hall'),true);c.dispose();c.dispose();assert.equal(port.stats().bindings,0);assert.ok(wire.records.every(r=>r.releases===1));assert.equal(log.releases,0);assert.equal(log.disposals,0);
  }finally{h.restore();port.dispose();library.dispose();}
});

test('NX04 installer cancellation during lazy fonts/load/transition and constructor reentrancy leaves nothing live',async()=>{
  const {library,port}=await realPort();
  try{
    for(const cancel of ['leave','dispose']){
      const wire=instrument(port),h=host({materialPort:wire.materialPort});let resolveFonts;
      h.doc.fonts={load:()=>new Promise(r=>{resolveFonts??=r;})};
      const waits=[];h.doc.fonts.load=()=>new Promise(r=>waits.push(r));
      const c=h.install(),pending=c.enter('cho_sat_hall');
      while(!waits.length)await new Promise(r=>setImmediate(r));
      await c[cancel]();waits.forEach(r=>r());assert.equal(await pending,false);assert.equal(wire.records.length,0);assert.equal(port.stats().bindings,0);assert.equal(h.timers.size,0);h.restore();
    }
    const wire=instrument(port),h=host({materialPort:wire.materialPort});let callback;
    h.game.interior.transition=async fn=>{callback=fn;};const c=h.install();await c.enter('nha_hat_lobby');c.dispose();callback();assert.equal(port.stats().bindings,0);assert.equal(h.timers.size,0);h.restore();
    for(const cancel of ['leave','dispose'])for(const place of ['cho_sat_hall','nha_hat_lobby']){
      const h2=host();let c2,cancelled=false,cancellation;
      const injected=instrument(port,{onBind(){if(!cancelled){cancelled=true;cancellation=c2[cancel]();}}});c2=h2.install({materialPort:injected.materialPort});
      try{
        assert.equal(await c2.enter(place),false,`${cancel} during constructor must cancel enter`);await cancellation;
        assert.equal(c2.active,false);assert.equal(c2.snapshot,null);assert.equal(port.stats().bindings,0);assert.ok(injected.records.every(r=>r.releases===1));assert.equal(h2.timers.size,0);assert.equal(h2.body.children.length,0);
        if(cancel==='leave'){assert.equal(await c2.enter(place),true,'leave permits a fresh enter');await c2.leave();assert.equal(port.stats().bindings,0);}
      }finally{h2.restore();}
    }
    const bad=host({materialPort:instrument(port,{throwAt:5}).materialPort});const controller=bad.install();assert.equal(await controller.enter('nha_hat_lobby'),false);assert.equal(controller.active,false);assert.equal(port.stats().bindings,0);assert.equal(bad.timers.size,0);bad.restore();
  }finally{port.dispose();library.dispose();}
});

test('NX04 cancellation during setCell/rebuild releases late cells before adoption',async()=>{
  const {library,port}=await realPort();
  try{
    for(const [factory,first,next]of [[createChosatScene,'chosat_1A','chosat_1C'],[createNhahatScene,'nhahat_sanh','nhahat_khan_phong']])for(const operation of ['setCell','rebuild']){
      let cancel=false,view;
      const wire=instrument(port,{onBind(){if(cancel){cancel=false;view.dispose();}}});
      view=factory({tier:3,cell:first,now:day,materialPort:wire.materialPort});
      cancel=true;operation==='setCell'?view.setCell(next):view.rebuild();
      assert.equal(view.current,null);assert.equal(view.scene.children.length,0);
      assert.equal(port.stats().bindings,0);assert.ok(wire.records.every(r=>r.releases===1));view.dispose();
    }
    let cancel=false,controller;
    const wire=instrument(port,{onBind(){if(cancel){cancel=false;controller.dispose();}}}),h=host({materialPort:wire.materialPort});
    try{
      controller=h.install();assert.equal(await controller.enter('nha_hat_lobby'),true);
      cancel=true;await controller.setCell('nhahat_khan_phong');
      assert.equal(controller.active,false);assert.equal(h.timers.size,0);assert.equal(h.body.children.length,0);
      assert.equal(port.stats().bindings,0);assert.ok(wire.records.every(r=>r.releases===1));
    }finally{h.restore();}
  }finally{port.dispose();library.dispose();}
});

test('NX04 local route retains its animated material and abort inside prepare disposes clones once',async()=>{
  let clone,releases=0;
  const bad=createKit(MARKET,3,{cellId:'chosat_1A',materialPort:{version:1,bind(mesh){clone=mesh.material.clone();return {material:clone,route:'local',release(){releases++;clone.dispose();}};}}});
  bad.box([1,1,1],[1,1,1],'matte','paper');assert.throws(()=>bad.build(new THREE.Group()),/local_material_must_be_retained/);bad.dispose();assert.equal(releases,1);
  const tracked=trackedLibrary(),abort=new AbortController(),port=await createSpecialMaterialPort({library:tracked.library,profile:'T3',materialIds,signal:abort.signal});
  const prepare=tracked.library.prepare;let disposed=0;
  tracked.library.prepare=mesh=>{mesh.material.addEventListener('dispose',()=>disposed++);abort.abort();return prepare(mesh);};
  try{
    assert.throws(()=>createChosatScene({tier:3,materialPort:port}),{name:'AbortError'});
    assert.equal(disposed,1);assert.equal(port.stats().bindings,0);assert.equal(tracked.log.releases,1);assert.equal(used(tracked.library),0);
  }finally{port.dispose();tracked.library.dispose();}
});

test('NX04 version/Provides/Requires and flag-off import graph remain explicit and light',()=>{
  assert.equal(SPECIAL_MATERIAL_PORT_VERSION,1);assert.equal(SPECIAL_MATERIAL_PORT_ADAPTER_VERSION,1);
  const requires=[['js/interior/special/index.js','export\\s+function\\s+installSpecialPlaces\\b'],['js/interior/special/chosat.js','export\\s+function\\s+createChosatScene\\b'],['js/interior/special/nhahat.js','export\\s+function\\s+createNhahatScene\\b'],['js/interior/special/kit.js','export\\s+function\\s+createKit\\b'],['js/interior/special/kit.js','export\\s+function\\s+createView\\b'],['js/interior/special/kit.js','g23Taper'],['js/interior/special/kit.js','g23Opacity'],['js/gfx/materials/library.js','export\\s+function\\s+createMaterialLibrary\\b'],['js/gfx/materials/library.js','function\\s+prepare\\(target\\)'],['js/gfx/materials/library.js','function\\s+setInstance\\(target,index,id,'],['js/gfx/materials/library.js','async\\s+function\\s+acquire\\(ids\\)'],['js/gfx/materials/library.js','function\\s+release\\(lease\\)'],['content/gfx/materials.json','"materials"\\s*:'],['tools/ci_brand_grep.mjs','export\\s+function\\s+scanBrandText\\b']];
  const provides=[['js/interior/special/kit.js','export\\s+const\\s+SPECIAL_MATERIAL_PORT_VERSION\\s*=\\s*1\\b'],['js/interior/special/kit.js','export\\s+function\\s+createKit\\([^)]*\\bmaterialPort\\b'],['js/interior/special/index.js','export\\s+function\\s+installSpecialPlaces\\([^)]*\\bmaterialPort\\b'],['js/interior/special/chosat.js','export\\s+function\\s+createChosatScene\\([^)]*\\bmaterialPort\\b'],['js/interior/special/nhahat.js','export\\s+function\\s+createNhahatScene\\([^)]*\\bmaterialPort\\b'],['js/interior/special/material_port.js','export\\s+async\\s+function\\s+createSpecialMaterialPort\\b'],['js/interior/special/material_port.js','export\\s+const\\s+SPECIAL_MATERIAL_PORT_ADAPTER_VERSION\\s*=\\s*1\\b'],['docs/v2/NX04_SPECIAL_MATERIAL.md','NX04_SPECIAL_MATERIAL_V1']];
  for(const [file,pattern]of [...requires,...provides])assert.ok(new RegExp(pattern,'m').test(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8')),file+' :: '+pattern);
  const source=fs.readFileSync(new URL('../../js/interior/special/index.js',import.meta.url),'utf8');
  for(const line of source.split('\n').filter(l=>/^import /.test(l)))assert.doesNotMatch(line,/three|material_port|library|layout\.js|data_|kit\.js|chosat\.js|nhahat\.js/);
  const {installSpecialPlaces}=awaitImportIndex;assert.equal(installSpecialPlaces(null,{enabled:false,materialPort:{get version(){throw Error('disabled touched');}}}),null);
});
const awaitImportIndex=await import('../../js/interior/special/index.js');

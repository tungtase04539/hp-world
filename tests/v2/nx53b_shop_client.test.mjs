import test from 'node:test';
import assert from 'node:assert/strict';
import '../net/register.mjs';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {Matrix4} from 'three';
import {createShop4Scene} from '../../js/interior/shop4.js';
import {noodle} from './fixtures/nx53b/oracles.mjs';
import {harness,watchScene,deferred,turn} from './fixtures/nx53b/client_harness.mjs';
import {shop4RoomContract,shop4Neighbours,encodeNode,selectable} from '../../js/shared/shop4_room.js';
const d3=JSON.parse(readFileSync(new URL('./fixtures/nx53b/d3.json',import.meta.url)));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ~= ${b}`);
const kitPlace=(shopType='banh_da_cua',level=1)=>({kind:'shop4',shopType,shopKit:{version:1,shopType,level},gameHour:()=>12});
const moves=h=>h.data.wire.filter(r=>r.body.action==='move').map(r=>r.body);
function measured(scene){let calls=0,triangles=0;scene.traverseVisible(o=>{if(!o.isMesh)return;calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);});return {calls,triangles};}
function captureScenes(fn){
  const found=new Set(),original=THREE.Object3D.prototype.add;
  THREE.Object3D.prototype.add=function(...objects){if(this.isScene)found.add(this);return original.apply(this,objects);};
  try{fn();return [...found];}finally{THREE.Object3D.prototype.add=original;}
}

test('NX53b actual shop route uses D3 geometry and metre entry pose', () => {
  const view = createShop4Scene({kind: 'shop4', shopType: 'banh_da_cua',
    shopKit: {version: 1, shopType: 'banh_da_cua', level: 1}, gameHour: () => 12}, 1);
  try {
    view.update({people: [{account_id: 'guest', x: 0, z: 0, pose: noodle.entry}]});
    const actors = view.scene.children.at(-1), matrix = new Matrix4();
    actors.getMatrixAt(0, matrix);
    assert.ok(Math.abs(matrix.elements[12] - noodle.entry.x) < 1e-6,
      'v1 shop entry must use D3 metres (-1.2), not encoded wire x=0');
    assert.ok(Math.abs(matrix.elements[14] - noodle.entry.z) < 1e-6);
    let floor = false;
    view.scene.traverse(o => {
      if (o.geometry?.type === 'PlaneGeometry' &&
          o.geometry.parameters.width === noodle.room.W &&
          o.geometry.parameters.height === noodle.room.D) floor = true;
    });
    assert.ok(floor, 'the route must build the authored 12 × 7 m D3 floor');
  } finally { view.dispose(); }
});

test('NX53b every non-v1 metadata value preserves the legacy fallback, including unknown types',()=>{
  for(const shopType of ['banh_da_cua','unknown',undefined])for(const version of [null,0,2,'1']){
    const legacy=createShop4Scene({shopType,gameHour:()=>12}),candidate=createShop4Scene({shopType,shopKit:{version,shopType:'unsupported',level:99},gameHour:()=>12});
    try{
      assert.deepEqual(candidate.counts,legacy.counts);assert.equal(candidate.scene.children.some(o=>o.isGroup),false);
      candidate.update({people:[{x:2,z:7,pose:noodle.entry}]});const m=new Matrix4();candidate.scene.children.at(-1).getMatrixAt(0,m);
      assert.equal(m.elements[12],2);assert.equal(m.elements[14],7);
    }finally{legacy.dispose();candidate.dispose();}
  }
});

test('NX53b dynamic producers, DTO data, NXLd graph and consumer exports are callable',async()=>{
  const families=[
    [await import('../../js/interior/shop4_food.js'),await import('../../js/shared/shop4_food_data.js')],
    [await import('../../js/interior/shop4_service.js'),await import('../../js/shared/shop4_service_data.js')],
    [await import('../../js/interior/shop4_retail.js'),await import('../../js/shared/shop4_retail_data.js')],
  ];
  for(const [producer,data]of families){
    assert.equal(typeof producer.createShopKit,'function');assert.ok(Object.isFrozen(data.KIT_DATA));
    const kit=producer.createShopKit({shopType:data.SHOP_KIT_TYPES[0],level:1});
    assert.equal(kit.root.parent,null);assert.ok(Object.isFrozen(kit.layout));kit.dispose();
  }
  const graph=await import('../../js/shared/shop4_room.js');assert.equal(graph.SHOP4_ROOM_VERSION,1);
  for(const name of ['shop4RoomContract','encodeNode','decodeCell','selectable','shop4Neighbours'])assert.equal(typeof graph[name],'function');
  // On BASE this must fail on routed behavior before importing the new export.
  const routed=createShop4Scene(kitPlace());
  try{assert.ok(routed.scene.children.some(o=>o.isGroup),'v1 metadata must route to a detached D3 kit');}finally{routed.dispose();}
  const {createShop4View}=await import('../../js/interior/shop4_view.js');assert.equal(typeof createShop4View,'function');
  const v=createShop4View(kitPlace());v.dispose();
});

test('NX53b ten D3 types × L1–4 × T0–3: geometry, actors, fixed camera, budgets and owned disposal',()=>{
  for(const row of d3.shops)for(const level of [1,2,3,4])for(const tier of [0,1,2,3]){
    const place=kitPlace(row.shopType,level),view=createShop4Scene(place,tier),watch=watchScene(view.scene);
    try{
      const root=view.scene.children.find(o=>o.isGroup&&o.children.some(c=>c.isMesh));assert.ok(root,'detached producer root attached by view');
      let floor=false;root.traverse(o=>{if(o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters.width===row.room.W&&o.geometry.parameters.height===row.room.D)floor=true;});
      assert.ok(floor,`${row.shopType} authored room floor`);
      const graph=shop4RoomContract(row.shopType,level);assert.deepEqual(graph.nodes[0].x,row.entry.x);assert.equal(graph.nodes[0].z,row.entry.z);
      for(const seat of row.seats[level-1]){const n=graph.nodes.find(n=>n.id===seat.id);for(const k of ['x','y','z','yaw'])assert.equal(n[k],seat[k]);}
      const actors=view.scene.children.at(-1);assert.equal(actors.isInstancedMesh,true);assert.equal(actors.instanceMatrix.count,48);
      assert.equal(view.scene.children.filter(o=>o.isPointLight).length,[0,0,2,4][tier]);
      assert.ok(view.scene.children.filter(o=>o.isLight).every(o=>!o.castShadow));
      const people=Array.from({length:20},(_,i)=>({x:23,z:15,pose:i===0?{...noodle.seat,yaw:90}:{...noodle.entry}}));
      view.update({place,people});assert.equal(actors.count,48);
      const matrix=new Matrix4();actors.getMatrixAt(1,matrix);
      close(matrix.elements[12],noodle.seat.x);close(matrix.elements[13],noodle.seat.y+.61);close(matrix.elements[14],noodle.seat.z);
      close(matrix.elements[0],0);close(matrix.elements[2],-.5); // degree yaw, preserved on seated torso
      assert.deepEqual(measured(view.scene),view.counts);
      assert.ok(view.counts.calls<=view.budget.calls&&view.counts.triangles<=view.budget.triangles);
      const resources=[...watch.seen.keys()],order=[];let sizeObject;
      for(const [w,h]of [[1280,720],[390,844],[844,390],[2000,400],[1280,720]]){
        view.render({getSize:v=>{if(sizeObject)assert.equal(v,sizeObject);sizeObject=v;return v.set(w,h);},setRenderTarget:t=>{assert.equal(t,null);order.push('target');},render:(scene,camera)=>{
          order.push('render');assert.equal(scene,view.scene);assert.equal(camera,view.camera);assert.equal(camera.aspect,w/h);assert.equal(camera.fov,43);
          const k=Math.max(1,.9/(w/h));close(camera.position.x,row.room.W/2+1.15*row.room.W*k);close(camera.position.y,1.08*row.room.W*k);close(camera.position.z,row.room.D/2+1.33*row.room.W*k);
          const direction=camera.getWorldDirection(new THREE.Vector3()),expected=new THREE.Vector3(row.room.W/2,0,row.room.D/2).sub(camera.position).normalize();close(direction.distanceTo(expected),0);
        }});
      }
      assert.deepEqual(order,['target','render','target','render','target','render','target','render','target','render']);
      assert.deepEqual([...watch.seen.keys()],resources);assert.ok([...watch.seen.values()].every(n=>n===0));
      view.dispose();view.dispose();watch.assertDisposed();assert.equal(view.scene.children.length,0);
      view.update({people});view.render({render:()=>assert.fail('disposed scene rendered')});
    }finally{view.dispose();}
  }
});

test('NX53b generic localized canvas sign repaints on place update; authored lighting follows the clock',()=>{
  let hour=12;const place={...kitPlace(),gameHour:()=>hour,sign:'Untrusted shop name'},view=createShop4Scene(place,3),sign=view.scene.getObjectByName('shop4-sign');
  const renderer={getSize:v=>v.set(390,844),setRenderTarget(){},render(){}};
  try{
    assert.equal(sign.userData.text,'Quán bánh đa cua');const version=sign.material.map.version;
    document.documentElement??={};document.documentElement.lang='en';view.update({place:{...place,sign:'Another untrusted name'}});
    assert.equal(sign.userData.text,'Noodle shop');assert.ok(sign.material.map.version>version);
    const sky=view.scene.children.find(o=>o.isHemisphereLight),sun=view.scene.children.find(o=>o.isDirectionalLight),pools=view.scene.getObjectByName('shop4-light-pools');
    view.render(renderer);assert.equal(sky.intensity,.9);assert.equal(sun.intensity,1);assert.equal(pools.material.opacity,0);
    hour=21;view.render(renderer);assert.equal(sky.intensity,.35);assert.equal(sun.intensity,0);assert.equal(pools.material.opacity,.25);
    for(const point of view.scene.children.filter(o=>o.isPointLight)){assert.equal(point.intensity,1.2);assert.equal(point.distance,7);assert.equal(point.decay,2);}
    hour=12;view.render(renderer);assert.equal(sky.intensity,.9);
  }finally{document.documentElement.lang='vi';view.dispose();}
});

test('NX53b invalid metadata/tier throws and failed partial construction releases every tracked resource',()=>{
  for(const meta of [{version:1,shopType:'unknown',level:1},{version:1,shopType:'tiem_anh',level:1},{version:1,shopType:'banh_da_cua',level:0},
    {version:1,shopType:'banh_da_cua',level:1.5},{version:1,shopType:'banh_da_cua',level:1,designType:'other'}])assert.throws(()=>createShop4Scene({...kitPlace(),shopKit:meta}),TypeError);
  for(const tier of [-1,4,1.5])assert.throws(()=>createShop4Scene(kitPlace(),tier),TypeError);
  const tracked=new Map(),patched=[];
  const patch=(prototype,name,wrapper)=>{const original=prototype[name];prototype[name]=wrapper(original);patched.push(()=>prototype[name]=original);};
  const enroll=o=>{if(!tracked.has(o))tracked.set(o,0);};
  patch(THREE.BufferGeometry.prototype,'setAttribute',original=>function(...args){enroll(this);return original.apply(this,args);});
  patch(THREE.Material.prototype,'setValues',original=>function(...args){enroll(this);return original.apply(this,args);});
  patch(THREE.InstancedMesh.prototype,'setMatrixAt',original=>function(...args){enroll(this);return original.apply(this,args);});
  const needsUpdate=Object.getOwnPropertyDescriptor(THREE.Texture.prototype,'needsUpdate');
  Object.defineProperty(THREE.Texture.prototype,'needsUpdate',{...needsUpdate,set(value){enroll(this);needsUpdate.set.call(this,value);}});
  patched.push(()=>Object.defineProperty(THREE.Texture.prototype,'needsUpdate',needsUpdate));
  for(const prototype of [THREE.BufferGeometry.prototype,THREE.Material.prototype,THREE.Texture.prototype,THREE.InstancedMesh.prototype])patch(prototype,'dispose',original=>function(...args){enroll(this);tracked.set(this,tracked.get(this)+1);return original.apply(this,args);});
  const create=document.createElement;
  document.createElement=function(tag){const c=create.call(this,tag);if(tag==='canvas'){const get=c.getContext;c.getContext=function(...args){const ink=get.apply(this,args);return new Proxy(ink,{get(t,k){if(k==='fillText')return text=>{if(text==='Quán bánh đa cua')throw Error('injected_sign_failure');};return Reflect.get(t,k);},set(t,k,v){t[k]=v;return true;}});};}return c;};
  try{
    assert.throws(()=>createShop4Scene(kitPlace()),/injected_sign_failure/);assert.ok(tracked.size>15);
    for(const [resource,count]of tracked)assert.equal(count,1,resource.type+' leaked or disposed twice');
  }finally{document.createElement=create;for(const undo of patched.reverse())undo();}
});

test('NX53b actual initInteriors merges authority metadata, replaces upgraded/tier views and preserves management',async()=>{
  const h=harness({level:1});try{
    h.game.shop4.state=()=>({level:4});h.api.prefetch(h.place);assert.equal(h.api.stats.prefetched,false);
    await h.enter({...h.place,shopType:'chup_anh'});assert.equal(h.api.snapshot.place.shopKit.level,1);assert.equal(h.api.snapshot.place.shopType,'banh_da_cua');
    const first=h.paint(),watch=watchScene(first);assert.ok(!h.doc.body.textContent.includes('in progress'));assert.ok(h.doc.body.textContent.includes('Quản lý cửa hàng'));
    h.data.level=4;await h.poll();const upgraded=h.paint();assert.notEqual(first,upgraded);watch.assertDisposed();
    const watch2=watchScene(upgraded);h.game.tier=3;const tier3=h.paint();assert.notEqual(tier3,upgraded);watch2.assertDisposed();
    assert.equal(tier3.children.filter(o=>o.isPointLight).length,4);
    const watch3=watchScene(tier3);await h.api.leave();h.api.render(h.renderer);assert.equal(h.api.active,false);watch3.assertDisposed();
  }finally{h.close();}
});

test('NX53b online holderId comes from the real owned-shop publisher and clears on account change',async()=>{
  const h=harness({holder:true,level:4});try{
    assert.equal(Object.hasOwn(h.place,'holderId'),false,'no injected holderId in the entrance');
    await h.enter();
    assert.equal(h.api.snapshot.place.holderId,'guest','server session owner must reach the real room merge');
    assert.equal(h.api.snapshot.place.shopKit.level,4,'the authoritative holder level survives the merge');
    // D3's owner-only till is left of the public lattice point (2, 4).
    const graph=h.graph(),ownerNode=graph.nodes.find(n=>n.id==='till');
    assert.equal(ownerNode.who,'owner');
    const start=graph.nodes.find(n=>n.kind==='lattice'&&n.x===2&&n.z===4).n,arrow='←';
    h.data.node=start;await h.poll();await h.click(arrow);
    assert.equal(h.api.snapshot.people[0].pose.node,ownerNode.n,'owner can enter the owner-only station');
    const oldPlace=h.api.snapshot.place,oldView=watchScene(h.paint());h.data.account='different-account';h.paint();await turn();
    assert.equal(h.api.snapshot,null,'account change tears down the owner room');oldView.assertDisposed();
    assert.equal(h.api.places.some(p=>p.kind==='shop4'),false,'account change clears published ownership');
    await h.enter(oldPlace);
    assert.equal(h.api.snapshot.place.holderId,null,'another account cannot inherit ownership from the entrance');
    h.data.node=start;await h.poll();const before=moves(h).length;await h.click(arrow);
    assert.ok(moves(h).slice(before).every(p=>p.x!==encodeNode(ownerNode.n).x||p.z!==encodeNode(ownerNode.n).z),
      'visitor cannot enter the owner-only station');
    assert.notEqual(h.api.snapshot.people[0].pose.node,ownerNode.n);
  }finally{h.close();}
});

test('NX53b solo uses account level capped by the lot, shared entry and no guessed cap',async()=>{
  for(const cap of [1,2,3,4]){
    const h=harness({online:false,type:'chup_anh',level:4,cap});try{
      await h.enter();assert.equal(h.api.snapshot.shopKit.level,cap);assert.equal(h.api.snapshot.shopKit.designType,'tiem_anh');
      assert.equal(h.api.snapshot.people[0].pose.x,-1.2);assert.equal(h.api.snapshot.people[0].pose.node,0);assert.equal(h.api.snapshot.people[0].pose.yaw,90);
      const original=h.paint(),watch=watchScene(original);h.data.solo.level=1;await h.click('→');assert.equal(h.api.snapshot.shopKit.level,1);
      if(cap!==1){assert.notEqual(h.paint(),original);watch.assertDisposed();}
      assert.equal(h.data.wire.length,0);
    }finally{h.close();}
  }
  for(const invalid of ['closed','no_cap','no_level']){
    const h=harness({online:false});try{
      if(invalid==='closed')h.data.solo.places[0].open=false;
      if(invalid==='no_cap')delete h.place.kitMaxLevel;
      if(invalid==='no_level')delete h.data.solo.level;
      await h.enter();assert.equal(h.api.active,false);assert.ok(h.data.toasts.length);assert.equal(h.data.scenes.length,0);
    }finally{h.close();}
  }
});

test('NX53b all types use identical eligible graph moves and BFS seats in solo and online',async()=>{
  for(const row of d3.shops){
    const outcomes=[];
    for(const online of [true,false]){
      const h=harness({online,type:row.shopType,level:4,holder:true});try{
        await h.enter();for(const arrow of ['→','→','↑','↓','→','←','↓'])await h.click(arrow);
        await h.click('Ngồi chỗ trống gần nhất');const me=h.api.snapshot.people[0];outcomes.push(me.pose);
        if(row.seats[3].length)assert.ok(me.pose.seatId);else assert.ok(h.data.toasts.includes('Chưa có chỗ ngồi trống.'));
        if(online){assert.ok(moves(h).length>0);assert.equal(h.maxInFlight,1);}
      }finally{h.close();}
    }
    assert.deepEqual(outcomes[0],outcomes[1],row.shopType+' online / solo parity');
  }
});

test('NX53b arrows respect the 45 degree cone, active edges, ordinal ties, permissions and pose occupancy',async()=>{
  for(const holder of [false,true]){
    const h=harness({holder});try{
      await h.enter();const g=h.graph();
      // Independent polar-angle ordering checks the user-visible cardinal choice.
      for(const start of g.nodes.filter(n=>(n.activeMask&1)&&n.n<55))for(const [label,angle]of [['→',0],['↓',Math.PI/2],['←',Math.PI],['↑',-Math.PI/2]]){
        h.data.node=start.n;await h.poll();const before=moves(h).length;
        const expected=shop4Neighbours(g,start.n).map(n=>g.nodes[n]).filter(n=>selectable(n,{isHolder:holder})).map(n=>{
          const bearing=Math.atan2(n.z-start.z,n.x-start.x),difference=Math.abs(Math.atan2(Math.sin(bearing-angle),Math.cos(bearing-angle)));
          return {n:n.n,difference,distance:Math.hypot(n.x-start.x,n.z-start.z)};
        }).filter(n=>n.difference<=Math.PI/4+1e-9).sort((a,b)=>Math.abs(a.difference-b.difference)>1e-9?a.difference-b.difference:a.distance-b.distance||a.n-b.n);
        await h.click(label);const sent=moves(h).slice(before);
        assert.equal(sent.length,expected.length?1:0);if(expected.length)assert.deepEqual(sent[0],{action:'move',...encodeNode(expected[0].n),cell:0});
      }
      assert.equal(h.maxInFlight,1);
    }finally{h.close();}
  }
  for(const online of [true,false])for(const occupiedBy of ['node','seatId']){
    const h=harness({online});try{
      await h.enter();const seat=h.graph().nodes.find(n=>n.id==='t1.s1'),other=h.person(0,'other');
      if(occupiedBy==='node')other.pose.node=seat.n;else other.pose.seatId=seat.id;
      if(online)h.data.others=[other];else h.api.snapshot.people.push(other);
      await h.click('Ngồi chỗ trống gần nhất');assert.ok(h.api.snapshot.people[0].pose.seatId);assert.notEqual(h.api.snapshot.people[0].pose.seatId,seat.id);
    }finally{h.close();}
  }
});

test('NX53b cancelled prefetch construction releases partial views on epoch, account and tier changes',()=>{
  for(const change of ['epoch','account','tier']){
    const h=harness(),watches=[],originalAdd=THREE.Object3D.prototype.add,create=h.doc.createElement;
    try{
      THREE.Object3D.prototype.add=function(...objects){const result=originalAdd.apply(this,objects);if(this.isScene)for(const o of objects)watches.push(watchScene(o));return result;};
      let first=true;h.doc.createElement=tag=>{if(tag==='canvas'&&first){first=false;if(change==='epoch')h.api.leave();if(change==='account')h.data.account='changed';if(change==='tier')h.game.tier=3;}return create(tag);};
      h.api.prefetch({...h.place,shopKit:{version:1,shopType:'banh_da_cua',level:1}});
      assert.equal(h.api.stats.prefetched,false);assert.equal(h.api.active,false);assert.ok(watches.some(w=>w.seen.size));
      for(const watch of watches)if(watch.seen.size)watch.assertDisposed();
    }finally{THREE.Object3D.prototype.add=originalAdd;h.doc.createElement=create;h.close();}
  }
});

test('NX53b English seat and management controls use the real controller',async()=>{
  const h=harness({online:false});try{
    h.doc.documentElement.lang='en';await h.enter();assert.ok(h.doc.body.textContent.includes('Manage shop'));
    assert.equal(h.paint().getObjectByName('shop4-sign').userData.text,'Noodle shop');
    await h.click('Sit at nearest free seat');assert.equal(h.api.snapshot.people[0].pose.seatId,'t1.s1');
  }finally{h.close();}
});

test('NX53b seat walk awaits each response, stops on occupancy/failure, and refreshes before retry',async()=>{
  const h=harness();try{
    await h.enter();const held=deferred();let first=true;
    h.data.handler=async(body,authority)=>{if(body.action==='move'&&first){first=false;await held.promise;}return authority();};
    const walking=h.click('Ngồi chỗ trống gần nhất');await turn();await turn();assert.equal(moves(h).length,1);
    await h.click('→');assert.equal(moves(h).length,1);held.resolve();await walking;
    assert.equal(h.maxInFlight,1);assert.equal(h.api.snapshot.people[0].pose.seatId,'t1.s1');
    h.data.node=0;await h.poll();let count=0;
    h.data.handler=async(body,authority)=>{if(body.action==='move'&&++count===2)h.data.others=[h.person(h.graph().nodes.find(n=>n.id==='t1.s1').n,'other')];return authority();};
    const before=moves(h).length;await h.click('Ngồi chỗ trống gần nhất');assert.equal(moves(h).length-before,2,'stop as soon as authority reports the chosen seat occupied');assert.equal(h.api.snapshot.people[0].pose.seatId,null);
    const retryStart=h.data.wire.length;h.data.handler=null;await h.click('Ngồi chỗ trống gần nhất');
    assert.equal(h.data.wire[retryStart].body.action,'poll');assert.notEqual(h.api.snapshot.people[0].pose.seatId,'t1.s1');
    h.data.node=0;await h.poll();let fail=true;h.data.handler=(body,authority)=>{if(body.action==='move'&&fail){fail=false;return {ok:false,error:'seat_occupied'};}return authority();};
    await h.click('Ngồi chỗ trống gần nhất');assert.ok(h.data.toasts.includes('seat_occupied'));
    const next=h.data.wire.length;await h.click('→');assert.equal(h.data.wire[next].body.action,'poll');
  }finally{h.close();}
});

test('NX53b changed level, tier, room or account stops an outstanding seat path and disposes replaced views',async()=>{
  for(const change of ['level','tier','room','account','leave','pagehide']){
    const h=harness();try{
      await h.enter();const watch=watchScene(h.paint()),held=deferred();let first=true;
      h.data.handler=async(body,authority)=>{if(body.action==='move'&&first){first=false;await held.promise;}return authority();};
      const walking=h.click('Ngồi chỗ trống gần nhất');await turn();await turn();assert.equal(moves(h).length,1);
      let leaving;
      if(change==='level')h.data.level=4;if(change==='tier')h.game.tier=3;if(change==='room')h.data.roomId='changed-room';
      if(change==='account')h.data.account='new-account';if(change==='leave')leaving=h.api.leave();if(change==='pagehide')h.win.dispatchEvent(new Event('pagehide'));
      held.resolve();await walking;await leaving;assert.equal(moves(h).length,1,change+' must stop path');
      if(['account','leave','pagehide'].includes(change)){assert.equal(h.api.active,false);watch.assertDisposed();}
      if(['level','tier'].includes(change)){assert.notEqual(h.paint(),h.data.scenes[0]);watch.assertDisposed();}
    }finally{h.close();}
  }
});

test('NX53b prefetch keys include type, level and tier; matching reuse and every stale cache dispose once',async()=>{
  const h=harness();try{
    const p={...h.place,shopKit:{version:1,shopType:'banh_da_cua',level:1}},scenes=captureScenes(()=>h.api.prefetch(p));
    assert.equal(scenes.length,1);const watch=watchScene(scenes[0]);
    assert.deepEqual(captureScenes(()=>h.api.prefetch(p)),[]);await h.enter();assert.equal(h.paint(),scenes[0]);
    await h.api.leave();watch.assertDisposed();
    for(const change of ['level','type','tier','account']){
      const [cached]=captureScenes(()=>h.api.prefetch(p)),old=watchScene(cached);
      if(change==='level')h.api.prefetch({...p,shopKit:{...p.shopKit,level:4}});
      if(change==='type')h.api.prefetch({...p,shopType:'chup_anh',shopKit:{version:1,shopType:'chup_anh',level:1}});
      if(change==='tier'){h.game.tier=h.game.tier===1?3:1;h.api.prefetch(p);}
      if(change==='account'){h.data.account='another';h.api.prefetch(p);}
      old.assertDisposed();await h.api.leave();
    }
    const [cached]=captureScenes(()=>h.api.prefetch(p)),old=watchScene(cached);h.data.type='unknown';
    // An invalid authoritative kit must not borrow the valid cached room.
    h.data.handler=body=>body.action==='leave'?{ok:true,data:{left:true}}:{ok:true,data:{location:h.place.id,people:[],shopKit:{version:1,shopType:'unknown',level:1}}};
    await h.enter();assert.equal(h.api.active,false);old.assertDisposed();assert.ok(h.data.toasts.includes('invalid_shop_kit'));
  }finally{h.close();}
});

test('NX53b stale joins/polls, leave/re-entry and account changes cannot resurrect a room; wire ordering stays serial',async()=>{
  for(const phase of ['join','poll'])for(const cause of ['leave','account']){
    const h=harness();try{
      const held=deferred();if(phase==='poll')await h.enter();
      const watch=phase==='poll'?watchScene(h.paint()):null;let once=true;
      h.data.handler=async(body,authority)=>{if(body.action===phase&&once){once=false;await held.promise;}return authority();};
      const pending=phase==='poll'?h.poll():h.enter();await turn();await turn();
      let left;if(cause==='leave')left=h.api.leave();else h.data.account='changed';held.resolve();await pending;await left;
      assert.equal(h.api.active,false,phase+' '+cause);watch?.assertDisposed();assert.equal(h.maxInFlight,1);
    }finally{h.close();}
  }
  const h=harness();try{
    const held=deferred();let first=true;h.data.handler=async(body,authority)=>{if(body.action==='join'&&first){first=false;await held.promise;}return authority();};
    const entering=h.enter();await turn();const leaving=h.api.leave(),reentering=h.enter();held.resolve();await Promise.all([entering,leaving,reentering]);
    assert.deepEqual(h.data.wire.map(r=>r.body.action),['join','leave','join']);assert.equal(h.api.active,true);assert.equal(h.maxInFlight,1);
  }finally{h.close();}
});

test('NX53b KeyE exits near the decoded D3 entry, leaves distant seats alone, and retains the legacy exit',async()=>{
  const h=harness();try{
    await h.enter();await h.click('Ngồi chỗ trống gần nhất');h.key('e','KeyE');await turn();assert.equal(h.api.active,true);
    h.data.node=h.graph().nodes.find(n=>n.kind==='lattice'&&Math.hypot(n.x+1.2,n.z-3.5)<.5).n;await h.poll();
    assert.ok(h.api.snapshot.people[0].x>2||h.api.snapshot.people[0].z!==7,'wire grid is not a physical exit coordinate');
    h.key('e','KeyE');await turn();assert.equal(h.api.active,false);
  }finally{h.close();}
  const legacy=harness({metadata:false});try{
    await legacy.enter();legacy.api.snapshot.people[0].x=2;legacy.api.snapshot.people[0].z=7;legacy.key('e','KeyE');await turn();assert.equal(legacy.api.active,false);
  }finally{legacy.close();}
});

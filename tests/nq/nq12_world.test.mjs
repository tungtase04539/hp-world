await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const mod = await import('../../js/nq/world/interactions.js').catch(e => { if (e?.code === 'ERR_MODULE_NOT_FOUND') return {}; throw e; });
const entrances = await import('../../js/nq/world/entrances.js').catch(e => { if (e?.code === 'ERR_MODULE_NOT_FOUND') return {}; throw e; });
const crowds = await import('../../js/nq/world/crowd.js').catch(e => { if (e?.code === 'ERR_MODULE_NOT_FOUND') return {}; throw e; });
const site = await import('../../js/nq/site.js');
const {L, CELL_IDS, NQ_EVENT} = await import('../../js/nq/contract.js');
const hooks = await import('../../js/gamehooks.js');
const {LM, LM_FACE} = await import('../../js/mapdata.js');
const {LM_POLY} = await import('../../js/landmark_polys.js');
const THREE = await import('three');
const {measure} = await import('../../js/nq/kit.js');
const stringsURL = new URL('../../content/nq/world.json', import.meta.url);
const strings = fs.existsSync(stringsURL) ? JSON.parse(fs.readFileSync(stringsURL, 'utf8')) : {};
const anchors = () => entrances.anchorsFrom(site);
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const shifted = (p,x,z=0) => ({x:p.x+x,z:p.z+z});
const far = a => shifted(a.centre,1000);
function world(extra={}) { return mod.createNqInteractions({enabled:true,anchors:anchors(),strings,L,...extra}); }
function nearestEdge(p, poly=LM_POLY.thptnq) {
  return poly.map((a,i) => {
    const b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz)));
    return {x:a[0]+t*dx,z:a[1]+t*dz};
  }).sort((a,b)=>distance(p,a)-distance(p,b))[0];
}
function crossing(g,a) {
  const edge=nearestEdge(g),d=distance(edge,a.centre);
  const normal={x:(a.centre.x-edge.x)/d,z:(a.centre.z-edge.z)/d};
  return {outside:{x:edge.x-normal.x*3,z:edge.z-normal.z*3},inside:{x:edge.x+normal.x*3,z:edge.z+normal.z*3}};
}

test('NQ12 gate prompt appears within 4 m and not beyond', () => {
  assert.equal(typeof mod.createNqInteractions, 'function', 'NQ12: createNqInteractions missing');
  const a=anchors(),w=world();
  assert.equal(w.provider(shifted(a.gates[0],3.9)).filter(i=>i.kind==='nq:gate').length,1);
  assert.equal(w.provider(shifted(a.gates[0],4.1)).filter(i=>i.kind==='nq:gate').length,0);
  assert.equal(w.provider(shifted(a.gates[0],4)).filter(i=>i.kind==='nq:gate').length,1);
  const item=w.provider(a.gates[0])[0];
  assert.equal(item.label,'<b>E</b> — '+L(strings.prompt.gate));
  assert.equal(item.d,0);assert.equal(typeof item.run,'function');w.dispose();
  const withoutPrefix=world({strings:{prompt:strings.prompt}});
  assert.equal(withoutPrefix.provider(a.gates[0])[0].label,'<b>E</b> — '+L(strings.prompt.gate));withoutPrefix.dispose();
});

test('NQ12 disabled providers, steps and installer have no side effects', () => {
  const a=anchors();let calls=0;
  const fail=()=>{calls++;throw Error('disabled dependency called');};
  const w=mod.createNqInteractions({anchors:a,strings,L,now:fail,emit:fail,isIndoor:fail,decorOn:fail});
  for(const p of [a.gates[0],a.d1,a.flag,a.photo,a.stalls[0],far(a)]) {assert.deepEqual(w.provider(p),[]);w.step(1,p);}
  const dispose=mod.installNqWorld({hooks:{addInteraction:fail,on:fail}},{anchors:a,strings,L,makeBody:fail});
  assert.equal(typeof dispose,'function');dispose();dispose();w.dispose();w.dispose();assert.equal(calls,0);
});

test('NQ12 ride, mounted, indoor and far gates precede dependency work', () => {
  const a=anchors();let inside=false,reads=0;
  const w=world({isIndoor:()=>inside,decorOn:()=>{reads++;return true;},now:()=>{throw Error('far clock');},emit:()=>{throw Error('far event');}});
  for(const pState of [{ride:true},{mounted:true}])assert.deepEqual(w.provider(a.gates[0],{pState}),[]);
  inside=true;assert.deepEqual(w.provider(a.gates[0]),[]);inside=false;
  assert.deepEqual(w.provider(far(a)),[]);w.step(1,far(a));assert.equal(reads,0);w.dispose();
});

// NQA34: the standalone photo prompt is gone (the class photo owns the photo step), even when a photo API is passed.
test('NQ12 D1 and stall prompts use the injected package APIs; no standalone photo prompt', () => {
  const a=anchors(),entered=[],claimed=[],photos=[];
  let decor=false;
  const controller={enter(id){assert.equal(this,controller);entered.push(id);}};
  const flowers={claim(){assert.equal(this,flowers);claimed.push(true);}};
  const photo={shoot(p){assert.equal(this,photo);photos.push(p);}};
  const w=world({controller,flowers,photo,decorOn:()=>decor});
  assert.deepEqual(world().provider(a.d1).filter(i=>i.kind==='nq:d1'),[]);
  const door=w.provider(a.d1).find(i=>i.kind==='nq:d1');door.run();assert.deepEqual(entered,[CELL_IDS.HANH_LANG]);
  assert.deepEqual(w.provider(a.stalls[0]).filter(i=>i.kind==='nq:stall'),[]);
  decor=true;w.provider(a.stalls[0]).find(i=>i.kind==='nq:stall').run();assert.equal(claimed.length,1);
  const p=shifted(a.photo,1);assert.deepEqual(w.provider(p).filter(i=>i.kind==='nq:photo'),[]);assert.deepEqual(photos,[]);
  const dual=entrances.anchorsFrom(site,{stalls:site.SITE.stalls});
  const two=mod.createNqInteractions({enabled:true,anchors:dual,strings,L,flowers,decorOn:()=>true});
  for(const stall of dual.stalls)assert.equal(two.provider(stall).filter(i=>i.kind==='nq:stall').length,1);
  for(const [point,kind] of [[a.d1,'nq:d1'],[a.stalls[0],'nq:stall']]) {
    assert.equal(w.provider(shifted(point,4)).filter(i=>i.kind===kind).length,1);
    assert.equal(w.provider(shifted(point,4.01)).filter(i=>i.kind===kind).length,0);
  }
  const stale=door;w.dispose();stale.run();assert.equal(entered.length,1);two.dispose();
});

test('NQ12 flag visits require an entry edge, a 10 m exit and 60 seconds', () => {
  const a=anchors(),events=[];let time=0;
  const w=world({emit:(type,detail)=>events.push({type,...detail}),now:()=>time});
  w.step(.1,shifted(a.flag,6.01));assert.equal(events.length,0);
  w.step(.1,shifted(a.flag,6));w.step(.1,a.flag);assert.deepEqual(events,[{type:'flag_visit'}]);
  time=60000;w.step(.1,shifted(a.flag,9));w.step(.1,a.flag);assert.equal(events.length,1);
  w.step(.1,shifted(a.flag,10));w.step(.1,a.flag);assert.equal(events.length,1);
  w.step(.1,shifted(a.flag,10.01));time=59999;w.step(.1,a.flag);assert.equal(events.length,1);
  time=60000;w.step(.1,a.flag);assert.equal(events.length,1);
  w.step(.1,shifted(a.flag,10.01));w.step(.1,a.flag);assert.equal(events.length,2);
  w.step(.1,far(a));time=120000;w.step(.1,a.flag);assert.equal(events.length,3);
  w.dispose();w.step(1,a.flag);assert.equal(events.length,3);
});

test('NQ12 walkway crossings emit gate entry and share a 30 second prompt cooldown', () => {
  const a=anchors(),events=[];let time=0;
  const w=world({emit:(type,detail)=>events.push({type,...detail}),now:()=>time});
  const gate=a.gates[0],p=crossing(gate,a);
  assert.equal(site.inSite(p.outside.x,p.outside.z),false);assert.equal(site.inSite(p.inside.x,p.inside.z),true);
  w.provider(gate).find(i=>i.kind==='nq:gate').run();
  w.step(.1,p.outside);time=1000;w.step(.1,p.inside);w.step(.1,p.inside);
  assert.deepEqual(events,[{type:'gate_enter',via:'prompt',gate:gate.id}]);
  w.step(.1,p.outside);time=29999;w.step(.1,p.inside);assert.equal(events.length,1);
  w.step(.1,p.outside);time=30000;w.step(.1,p.inside);assert.equal(events.length,2);
  assert.deepEqual(events[1],{type:'gate_enter',via:'walk',gate:gate.id});
  w.provider(gate)[0].run();assert.equal(events.length,2);w.dispose();
  for(const g of a.gates) {
    const q=crossing(g,a),seen=[];const v=world({emit:(type,detail)=>seen.push({type,...detail}),now:()=>0});
    v.step(.1,q.outside);v.step(.1,q.inside);assert.equal(seen[0]?.gate,g.id);v.dispose();
  }
  const seen=[],v=world({emit:(...args)=>seen.push(args)});
  v.step(.1,{x:a.centre.x,z:200});v.step(.1,a.centre);assert.deepEqual(seen,[]);v.dispose();
});

test('NQ12 default event bus is guarded without window and uses the contract event', () => {
  const old=globalThis.window;
  try {
    delete globalThis.window;const noWindow=world();assert.doesNotThrow(()=>noWindow.provider(anchors().gates[0])[0].run());noWindow.dispose();
    const seen=[];globalThis.window={CustomEvent:class {constructor(type,{detail}){this.type=type;this.detail=detail;}},dispatchEvent:event=>{seen.push(event);return true;}};
    const w=world();w.provider(anchors().gates[0])[0].run();assert.equal(seen[0].type,NQ_EVENT);assert.equal(seen[0].detail.type,'gate_enter');w.dispose();
  } finally {globalThis.window=old;}
});

test('NQ12 installer registers real hooks, steps frames and disposes exactly once', () => {
  const a=anchors(),seen=[];const game={pState:{pos:a.flag}};
  const off=mod.installNqWorld(game,{enabled:true,anchors:a,strings,L,emit:(...event)=>seen.push(event)});
  assert.equal(hooks.interactions(a.gates[0],game).filter(i=>i.kind==='nq:gate').length,1);
  hooks.emit('frame',.1,1,game);assert.equal(seen[0]?.[0],'flag_visit');
  off();off();assert.deepEqual(hooks.interactions(a.gates[0],game).filter(i=>i.kind.startsWith('nq:')),[]);
  hooks.emit('frame',.1,2,game);assert.equal(seen.length,1);
  let added=0,removed=0,listenerOff=0;
  const spy={addInteraction(fn){assert.equal(typeof fn,'function');added++;return()=>removed++;},on(name,fn){assert.equal(name,'frame');assert.equal(typeof fn,'function');return()=>listenerOff++;}};
  const dispose=mod.installNqWorld({hooks:spy,pState:game.pState},{enabled:true,anchors:a,strings,L});dispose();dispose();
  assert.deepEqual([added,removed,listenerOff],[1,1,1]);
});

test('NQ12 anchors are immutable site copies with polygon and sign clearance', () => {
  const a=anchors(),s=site.SITE;
  assert.equal(a.gates.length,2);assert.deepEqual(a.gates,s.gateWalkways.map(({id,x,z})=>({id,x,z})));
  assert.deepEqual(a.d1,s.d1);assert.deepEqual(a.flag,{x:s.flagpole.x,z:s.flagpole.z});
  assert.deepEqual(a.photo,{x:s.photo.x,z:s.photo.z});assert.deepEqual(a.yard,s.yard);assert.deepEqual(a.centre,s.yard.centre);
  const south=s.gateWalkways.find(g=>g.id==='gate_s'),d=distance(south,s.yard.centre);
  assert.ok(Math.abs(distance(a.stalls[0],south)-3)<1e-9);
  assert.ok(Math.abs(a.stalls[0].x-(south.x+3*(s.yard.centre.x-south.x)/d))<1e-9);
  const sign={x:LM.thptnq[0]+LM_FACE.thptnq[0]*58,z:LM.thptnq[1]+LM_FACE.thptnq[1]*58};
  for(const p of [...a.gates,a.d1,a.flag,a.photo,...a.stalls,a.centre]) {
    assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.z));assert.ok(distance(p,sign)>=13);assert.ok(Object.isFrozen(p));
  }
  for(const p of [a.d1,a.flag,a.photo,...a.stalls,a.centre])assert.ok(site.inSite(p.x,p.z)&&distance(p,nearestEdge(p))>1e-8);
  for(const p of a.gates)assert.ok(site.inSite(p.x,p.z)||distance(p,nearestEdge(p))<=2);
  assert.ok(Object.isFrozen(a)&&Object.isFrozen(a.gates)&&Object.isFrozen(a.stalls)&&Object.isFrozen(a.yard.corners));
  const mutable=structuredClone(s);const copied=entrances.anchorsFrom(mutable);mutable.yard.corners[0].x=0;assert.notEqual(copied.yard.corners[0].x,0);
  for(const change of [s=>{s.d1.x=NaN;},s=>{s.photo.x=0;},s=>{s.flagpole.x=0;},s=>{s.gateWalkways[0].x=0;},s=>{s.yard.u0=Infinity;},s=>{s.d1.yaw=NaN;}]) {
    const bad=structuredClone(s);change(bad);assert.throws(()=>entrances.anchorsFrom(bad),TypeError);
  }
  for(const stalls of [[],[{x:0,z:0}],[{x:NaN,z:250}],Array(3).fill(s.stalls[0])])assert.throws(()=>entrances.anchorsFrom(site,{stalls}),TypeError);
});

function fakeBodies() {
  const parent=new THREE.Group(),shared=new THREE.MeshBasicMaterial();shared.name='hp_humanoid';
  parent.add(new THREE.Group());const rigs=[],schemes=[];let animated=0,geometryDisposed=0,materialDisposed=0;
  shared.addEventListener('dispose',()=>materialDisposed++);
  function makeBody(scheme) {
    schemes.push(scheme);const group=new THREE.Group(),geo=new THREE.BoxGeometry(.3,1.6,.2),blobGeo=new THREE.CircleGeometry(.4,8);
    for(const g of [geo,blobGeo])g.addEventListener('dispose',()=>geometryDisposed++);
    const blob=new THREE.Mesh(blobGeo,new THREE.MeshBasicMaterial());group.add(new THREE.Mesh(geo,shared),blob);
    const rig={group,blob,animate(){animated++;}};rigs.push(rig);return rig;
  }
  return {parent,rigs,schemes,makeBody,get animated(){return animated;},get geometryDisposed(){return geometryDisposed;},get materialDisposed(){return materialDisposed;}};
}
const active=(phase='gather',tPhase=0)=>({decorOn:true,session:{id:'fixture'},phase,tPhase});
function clearPositions(points,a,avoid=[]) {
  for(const p of points) {
    assert.equal(site.inYard(p.x,p.z,.5),true,JSON.stringify(p));
    for(const obstacle of [a.flag,a.d1,...a.gates])assert.ok(distance(p,obstacle)>=1.5-1e-8);
    for(const circle of avoid)assert.ok(distance(p,circle)>=circle.r+.5-1e-8);
  }
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)assert.ok(distance(points[i],points[j])>=.6-1e-8);
}

test('NQ12 crowd tier counts, full gather paths and visible draw budgets', () => {
  const a=anchors(),avoid=[{...a.centre,r:2.2}];
  for(const [tier,expected] of [8,12,16,24].entries()) {
    const f=fakeBodies(),c=crowds.createNqCrowd({tier,anchors:a,parent:f.parent,makeBody:f.makeBody,seed:1201,avoid});
    assert.equal(c.count(),0);c.update(.1,a.centre,{decorOn:true,session:null});assert.equal(f.rigs.length,0);
    for(let tick=0;tick<=20;tick++) {
      c.update(.1,a.centre,active('gather',tick/20));assert.equal(c.count(),expected);clearPositions(c.positions(),a,avoid);
    }
    const rows=c.positions();c.update(.1,a.centre,active('flag',0));assert.deepEqual(c.positions(),rows);
    const before=f.animated;for(let i=0;i<10;i++)c.update(.1,a.centre,active('speech',i/10));assert.equal(f.animated,before);
    for(const rig of f.rigs) {
      assert.equal(rig.blob.visible,tier>=2);
      const p=rig.group.position;assert.ok(Math.abs(rig.group.rotation.y-Math.atan2(a.flag.x-p.x,a.flag.z-p.z))<1e-8);
    }
    assert.equal(measure(f.parent).calls,expected*(tier>=2?2:1));assert.equal(c.stats().calls,measure(f.parent).calls);
    for(const scheme of f.schemes) {assert.equal(scheme.shirt,0xffffff);assert.equal(scheme.shorts,0x182b4a);assert.equal(scheme.hat,null);assert.equal(scheme.backpack,null);}
    c.update(.1,far(a),active());assert.equal(c.count(),0);assert.equal(measure(f.parent).calls,0);assert.equal(f.parent.children.length,1);
    assert.equal(f.geometryDisposed,expected*2);assert.equal(f.materialDisposed,0);
    c.dispose();c.dispose();assert.equal(f.geometryDisposed,expected*2);
  }
});

test('NQ12 crowd hysteresis, far idle, walk distance and session cleanup', () => {
  const a=anchors(),f=fakeBodies(),c=crowds.createNqCrowd({tier:3,anchors:a,parent:f.parent,makeBody:f.makeBody,seed:19});
  const mustNotRead=new Proxy({},{get(){throw Error('far state read');}});
  c.update(.1,far(a),mustNotRead);assert.equal(f.rigs.length,0);
  c.update(.1,shifted(a.centre,150.01),active());assert.equal(c.count(),0);
  c.update(.1,shifted(a.centre,150),active());assert.equal(c.count(),24);
  c.update(.1,shifted(a.centre,170),active());assert.equal(c.count(),24);
  const before=f.animated;c.update(.1,shifted(a.centre,80.01),active('gather',.2));assert.equal(f.animated,before);
  c.update(.1,shifted(a.centre,80),active('gather',.4));assert.ok(f.animated>before);
  const walked=f.animated;c.update(.1,shifted(a.centre,80.01),active('gather',.5));assert.equal(f.animated,walked);
  c.update(.1,shifted(a.centre,80.01),active('flag'));assert.equal(f.animated,walked);
  c.update(.1,shifted(a.centre,170.01),mustNotRead);assert.equal(c.count(),0);
  c.update(.1,a.centre,active());assert.equal(c.count(),24);
  c.update(.1,a.centre,{session:null});assert.equal(c.count(),0);assert.equal(f.parent.children.length,1);
  c.dispose();c.update(.1,a.centre,active());assert.equal(c.count(),0);assert.equal(f.parent.children.length,1);
});

test('NQ12 crowd seed is deterministic and defaults lazily build real rigs', async () => {
  const a=anchors(),instances=[];
  try {
    for(const seed of [91,91,92]) {
      const f=fakeBodies(),c=crowds.createNqCrowd({tier:2,anchors:a,parent:f.parent,makeBody:f.makeBody,seed});instances.push(c);c.update(.1,a.centre,active('gather',.35));
    }
    assert.deepEqual(instances[0].positions(),instances[1].positions());assert.notDeepEqual(instances[0].positions(),instances[2].positions());
    const parent=new THREE.Group(),c=crowds.createNqCrowd({tier:0,anchors:a,parent,seed:7});instances.push(c);
    assert.equal(parent.children.length,0);await c.update(.1,a.centre,active('flag'));assert.equal(c.count(),8);assert.equal(measure(parent).calls,8);
    c.dispose();assert.equal(parent.children.length,0);
    const cancelled=new THREE.Group(),late=crowds.createNqCrowd({tier:1,anchors:a,parent:cancelled,seed:4});instances.push(late);
    const pending=late.update(.1,a.centre,active());late.update(.1,far(a),active());late.dispose();await pending;assert.equal(cancelled.children.length,0);
  } finally {for(const instance of instances)instance.dispose();}
});

test('NQ12 content is paired and world modules respect source boundaries', () => {
  for(const key of ['gate','d1','l1','stall'])for(const lang of ['vi','en'])assert.ok(strings.prompt?.[key]?.[lang]?.trim(),key+'/'+lang);
  assert.equal(strings.prompt.photo,undefined,'NQA34: no standalone photo prompt copy');
  for(const name of ['interactions','entrances','crowd']) {
    const source=fs.readFileSync(new URL('../../js/nq/world/'+name+'.js',import.meta.url),'utf8');
    assert.doesNotMatch(source,/[À-ỹ]/u);assert.doesNotMatch(source,/setInterval|Math\.random/);
    assert.doesNotMatch(source,/^\s*import[^\n]*['"]three/m);
    if(name!=='crowd')assert.doesNotMatch(source,/\bdocument\b|import\(['"]three/);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mountPilot } from '../../js/jobs4/port/pilot.js';
import { createPilotProps } from '../../js/jobs4/port/pilot_props.js';
import { pilotPlugin } from '../../js/shared/v2/jobs/port/pilot.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { loadTables } from './harness.mjs';
import * as THREE from 'three';

const canvasFactory=()=>({getContext:()=>new Proxy({}, {
  get:(_,key)=>key==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true
})});

// DOM-only G14 port double. This validates the published G3a consumer ABI;
// the real kit/online host remains G3h's integration, not a substituted module.
function environment() {
  const counts={listeners:0,created:0,input:0,camera:0,releaseInput:0,releaseCamera:0,views:[],restores:0,cancels:[],events:[]};
  class Target extends EventTarget {
    addEventListener(...a){counts.listeners++;super.addEventListener(...a);}
    removeEventListener(...a){counts.listeners--;super.removeEventListener(...a);}
  }
  const attrKey=k=>k.replace(/^data-/,'').replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
  class El extends Target {
    constructor(tag,doc){super();counts.created++;this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.dataset={};this.style={setProperty:(k,v)=>this.style[k]=v};this.className='';this.attrs={};this.textContent='';this.hidden=false;this.value='0';
      this.classList={add:c=>{if(!this.className.split(' ').includes(c))this.className+=' '+c;},remove:c=>this.className=this.className.split(' ').filter(k=>k!==c).join(' ')};}
    append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentNode=this;}}
    remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}
    replaceChildren(...nodes){for(const n of [...this.children])n.remove();this.append(...nodes);}
    setAttribute(k,v){if(k.startsWith('data-'))this.dataset[attrKey(k)]=String(v);else this.attrs[k]=String(v);}
    toggleAttribute(k,on){if(k==='hidden')this.hidden=on;else if(on)this.attrs[k]='';else delete this.attrs[k];}
    getBoundingClientRect(){return {width:390,height:844,left:0,top:0};}
    matches(q){const m=q.match(/^\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]$/);if(m){const value=m[1].startsWith('data-')?this.dataset[attrKey(m[1])]:this.attrs[m[1]];return value!==undefined&&(m[2]===undefined||value===m[2]);}return this.tagName.toLowerCase()===q;}
    querySelectorAll(q){return this.children.flatMap(c=>[...(c.matches(q)?[c]:[]),...c.querySelectorAll(q)]);}
    querySelector(q){return this.querySelectorAll(q)[0]??null;}
    closest(q){return this.matches(q)?this:this.parentNode?.closest(q);}
    focus(){this.ownerDocument.activeElement=this;}
    getContext(){return canvasFactory().getContext();}
    click(){dispatch(this.parentNode,'click',{target:this});}
  }
  const win=new Target();win.matchMedia=()=>Object.assign(new Target(),{matches:false});
  const doc={defaultView:win,documentElement:{dataset:{}}};doc.createElement=tag=>new El(tag,doc);doc.head=doc.createElement('head');
  const root=doc.createElement('main');let ms=0;
  const keys=(p,k)=>assert.deepEqual(Object.keys(p).sort(),k.sort());
  const kit={render:{
    ShiftTimer(p){keys(p,['remainingS']);const e=doc.createElement('span');e.component='timer';return e;},
    QualityMeter(p){keys(p,['quality','estimate','label']);const e=doc.createElement('span');e.component='quality';return e;},
    MiniGameFrame(p){keys(p,['title','header','body']);const e=doc.createElement('section');e.component='frame';const title=doc.createElement('h2'),footer=doc.createElement('footer'),leave=doc.createElement('button');leave.dataset.action='leave';footer.append(leave);e.append(title,p.header,p.body,footer);return e;}
  },update(e,p){if(e.component==='frame')keys(p,['title']);else if(e.component==='timer')keys(p,['remainingS']);else keys(p,['quality','estimate','label']);},ensureCss(){}};
  const clock={nowMs:()=>ms},input={acquire(p){counts.input++;counts.disconnect=p.onDisconnect;return {release:()=>counts.releaseInput++,releaseHolds:()=>{}};}};
  const camera={acquire(){counts.camera++;return {release:()=>counts.releaseCamera++,resize:()=>{}};},setMode(mode){counts.views.push(mode);return ()=>counts.restores++;}};
  const task=pilotPlugin.makeTask('dom','tho',{jobsTable:loadTables().jobs.rows,gameHour:12});
  const host={event:e=>counts.events.push(e),cancel:reason=>counts.cancels.push(reason)};
  const options={enabled:true,root,kit,input,camera,clock,task,host};
  const tick=(mount,t)=>{ms=t;for(let i=0;i<10000;i++){mount.update();const s=mount.snapshot().simulation;if(s.caughtUp&&s.queued===0)return;}assert.fail('did not drain');};
  return {counts,doc,win,root,options,tick,setTime:t=>ms=t};
}
function dispatch(node,type,fields={}) {
  const e=new Event(type,{cancelable:true});for(const [k,v]of Object.entries(fields))Object.defineProperty(e,k,{value:v});
  for(let target=node;target;target=target.parentNode)target.dispatchEvent(e);
  return e;
}

test('G3d disabled mount has zero DOM/listener/timer/lease work', () => {
  const m=mountPilot({enabled:false,host:new Proxy({},{get(){throw Error('disabled host touched');}})});
  m.update(); m.resize(); m.dispose(); m.dispose(); assert.ok(Object.isFrozen(m));
});

test('G3d complete props scene, common quay/fenders included, fits every profile and preserves external materials', () => {
  const jobsTable=loadTables().jobs.rows;
  for(const profile of ['T3','T2','T2M','T1','T0']) for(const vesselKind of ['cargo_ship_60','cargo_ship_98','feeder_120']) {
    const small=vesselKind==='cargo_ship_60';
    const context={jobsTable,gameHour:small?12:21,weather:{kind:small?'clear':'fog'},scenario:{vesselKind}};
    let task;for(let seed=0;seed<100;seed++){task=pilotPlugin.makeTask(seed,small?'tho':'tho_ca',context);if(task.buoys.length===9)break;}
    assert.equal(task.buoys.length,9,'exercise maximum buoy count');
    const props=createPilotProps({task,profile,canvasFactory});
    assert.ok(props.root.children.length>0);
    const counts=props.stats(), cap=PORT_DESIGN.budgets.classes.outdoor;
    for(const k of ['calls','tris','texMiB','particles','lights']) assert.ok(counts[k]<=cap[k][profile],`${profile} ${k}`);
    assert.equal(counts.lights,0); assert.equal(counts.particles,0);
    let calls=0,tris=0;props.root.traverse(n=>{if(n.isMesh||n.isLineSegments){calls++;if(n.isMesh)tris+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3*(n.isInstancedMesh?n.count:1);}});
    assert.equal(counts.calls,calls);assert.equal(counts.tris,tris);
    assert.ok(counts.texMiB>0);for(const p of counts.perProp)assert.ok(p.tris<=p.ceiling,p.kind);
    assert.ok(props.root.getObjectByName('port-quay'));
    assert.ok(props.root.getObjectByName('port-fenders'));
    assert.equal(props.ship.userData.bowEyes,false);
    assert.equal(props.ship.userData.dimensions.LOA,task.vessel.lengthM);
    const shipState={x:0,z:0,yawRad:0,yawRateRadS:0,vx:0,vz:0,commandRudderDeg:0,telegraph:1};
    props.update({atMs:0,phase:'ladder',ship:shipState});
    assert.equal(props.pilotBoat.visible,true);assert.equal(props.ladder.visible,true);assert.equal(props.tug.visible,false);
    props.update({atMs:0,phase:'tug',ship:shipState});
    assert.equal(props.pilotBoat.visible,false);assert.equal(props.ladder.visible,false);assert.equal(props.tug.visible,true);
    const camera=new THREE.PerspectiveCamera(45,844/370,.1,4000);
    camera.position.set(0,45,-250);camera.lookAt(0,0,300);camera.updateMatrixWorld();
    props.updateView({camera,height:370});
    const marks=props.root.getObjectByName('game-buoy-digits'),positions=marks.geometry.attributes.position;
    assert.equal(positions.count,4*(task.buoys.length+1),'lateral and north cardinal marks share one batch');
    for(let i=0;i<positions.count;i+=4){
      const top=new THREE.Vector3().fromBufferAttribute(positions,i).project(camera),bottom=new THREE.Vector3().fromBufferAttribute(positions,i+2).project(camera);
      assert.ok((top.y-bottom.y)*370/2>=35.99,'buoy mark remains at least 36 CSS px at play distance');
    }
    if(!small){
      const lit=Array.from(marks.geometry.attributes.uv.array);
      props.update({atMs:2500,phase:'tug',ship:shipState});props.updateView({camera,height:370});
      assert.notDeepEqual(Array.from(marks.geometry.attributes.uv.array),lit,'night light has an off phase');
      props.update({atMs:2500,phase:'tug',ship:shipState},{reducedMotion:true});props.updateView({camera,height:370});
      assert.deepEqual(Array.from(marks.geometry.attributes.uv.array),lit,'reduced motion holds a steady night light');
    }
    props.dispose(); props.dispose(); assert.equal(props.root.children.length,0);
  }
});

test('G3d 17:30 lights differ from noon through the flash cycle; far touch marks stay 30 by 45 CSS px without extra draws', () => {
  const jobsTable=loadTables().jobs.rows;
  const camera=new THREE.PerspectiveCamera(55,390/824,.1,5000);camera.zoom=1.25;
  camera.position.set(0,45,-450);camera.lookAt(0,0,300);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const ship={x:0,z:0,yawRad:0,yawRateRadS:0,vx:0,vz:0,commandRudderDeg:0,telegraph:1};
  for(const profile of ['T0','T1']) {
    const day=createPilotProps({task:pilotPlugin.makeTask('dusk','tho',{jobsTable,gameHour:12}),profile,canvasFactory});
    const dusk=createPilotProps({task:pilotPlugin.makeTask('dusk','tho',{jobsTable,gameHour:17.5}),profile,canvasFactory});
    const cells=(props,atMs,reducedMotion=false)=>{
      props.update({atMs,phase:'channel',ship},{reducedMotion});props.updateView({camera,height:824,touch:true});
      return Array.from(props.root.getObjectByName('game-buoy-digits').geometry.attributes.uv.array);
    };
    const noon=cells(day,0),on=cells(dusk,0);
    assert.notDeepEqual(on,noon,'17:30 selects the lighted cells even while the scene remains in daylight');
    assert.deepEqual(cells(dusk,1999),on);assert.deepEqual(cells(dusk,2500),noon);
    assert.deepEqual(cells(dusk,2500,true),on,'reduced motion keeps the dusk halo on');
    assert.deepEqual(cells(day,2500,true),noon,'no daytime halo');
    assert.deepEqual(dusk.stats(),day.stats(),'lights reuse the exact same scene allocation');
    const marks=dusk.root.getObjectByName('game-buoy-digits'),pos=marks.geometry.attributes.position;
    for(let i=0;i<pos.count;i+=4){
      const tl=new THREE.Vector3().fromBufferAttribute(pos,i).project(camera),br=new THREE.Vector3().fromBufferAttribute(pos,i+3).project(camera);
      assert.ok(Math.abs(br.x-tl.x)*390/2>=29.99,'far touch mark width');
      assert.ok(Math.abs(br.y-tl.y)*824/2>=44.99,'far touch mark height');
    }
    day.dispose();dusk.dispose();
  }
});

test('G3d mount real controls consume ONLY recorded inputs; board restores chase camera; blur/cancel release input, camera and CSS', () => {
  const e=environment(),m=mountPilot(e.options),{task}=e.options;
  assert.equal(e.doc.head.children.length,2);assert.deepEqual(e.counts.views,['cam.ladder_qte']);
  e.tick(m,task.ladder.firstPeakAtMs);e.root.querySelector('[data-pilot-action="board"]').click();e.tick(m,task.ladder.firstPeakAtMs+20);
  assert.equal(m.snapshot().simulation.state.phase,'bridge');assert.equal(e.counts.views.at(-1),'cam.ship_chase');assert.equal(e.counts.restores,1);
  e.tick(m,task.ladder.firstPeakAtMs+317);e.root.querySelector('[data-pilot-action="bridge"]').click();e.tick(m,task.ladder.firstPeakAtMs+340);
  e.setTime(task.ladder.firstPeakAtMs+501);dispatch(e.win,'keydown',{code:'KeyA',key:'a',target:e.root});e.tick(m,task.ladder.firstPeakAtMs+1000);
  assert.equal(m.snapshot().recorder.held.length,1);assert.ok(m.snapshot().simulation.state.input.rudder<0);
  assert.notEqual(m.snapshot().simulation.state.ship.commandRudderDeg,m.snapshot().simulation.state.ship.rudderDeg);
  dispatch(e.win,'blur');assert.equal(m.snapshot().recorder.held.length,0);
  e.tick(m,task.ladder.firstPeakAtMs+1200);dispatch(e.win,'keydown',{code:'KeyD',key:'d',target:e.root});
  dispatch(e.root.children[0],'pointercancel');assert.equal(m.snapshot().recorder.held.length,0);
  dispatch(e.win,'keydown',{key:'Escape',code:'Escape',target:e.root});
  m.dispose();m.dispose();assert.deepEqual(e.counts.cancels,['escape']);assert.equal(e.counts.releaseInput,1);assert.equal(e.counts.releaseCamera,1);
  assert.equal(e.counts.listeners,0);assert.equal(e.doc.head.children.length,0);assert.equal(e.root.children.length,0);
  assert.deepEqual(e.counts.events,m.snapshot().recorder.events);
});

test('G3d disconnect/abort/leave and remount/resize dispose exactly once; preaborted mounts create nothing', () => {
  for(const why of ['disconnect','abort','leave']) {
    const e=environment(),signal=new AbortController(),scene=new THREE.Scene(),previous=()=>{},m=mountPilot({...e.options,scene:Object.assign(scene,{onBeforeRender:previous}),signal:signal.signal});
    assert.notEqual(scene.onBeforeRender,previous);
    if(why==='disconnect')e.counts.disconnect();
    if(why==='abort')signal.abort();
    if(why==='leave')e.root.querySelector('[data-action="leave"]').click();
    assert.deepEqual(e.counts.cancels,[why]);assert.equal(e.counts.listeners,0);assert.equal(e.doc.head.children.length,0);m.dispose();
    assert.equal(scene.onBeforeRender,previous,'dispose restores the scene render hook');
    e.setTime(0);const next=mountPilot(e.options);next.resize({width:844,height:390});assert.equal(e.root.children[0].dataset.layout,'land');next.dispose();
    assert.equal(e.counts.releaseInput,2);assert.equal(e.counts.releaseCamera,2);
  }
  const e=environment(),controller=new AbortController();controller.abort();const before=e.counts.created;
  mountPilot({...e.options,signal:controller.signal}).dispose();assert.equal(e.counts.created,before);assert.equal(e.counts.input,0);
});

test('G3d props respect external material ownership and T0 drops rope/overlay meshes', () => {
  const task=pilotPlugin.makeTask('props','tho',{jobsTable:loadTables().jobs.rows}),external=new THREE.MeshBasicMaterial({vertexColors:true});
  let disposed=0;external.addEventListener('dispose',()=>disposed++);
  const p=createPilotProps({task,profile:'T0',materialFactory:()=>({material:external,owned:false})});
  assert.equal(p.root.getObjectByName('predicted-beam-60s'),undefined);
  assert.equal(p.root.getObjectByName('ladder-rungs').geometry.index.count/3<=60,true);
  p.dispose();p.dispose();assert.equal(disposed,0);external.dispose();assert.equal(disposed,1);
  const q=createPilotProps({task,profile:'T1'});assert.ok(q.root.getObjectByName('predicted-beam-60s'));q.dispose();
});

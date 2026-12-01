import test from 'node:test';
import assert from 'node:assert/strict';
import {mountWelder} from '../../js/jobs4/port/welder.js';
import {createWelderProps} from '../../js/jobs4/port/welder_props.js';
test('G3e disabled mount does no DOM, listeners, props or host work',()=>{
 const poison=new Proxy({},{get(){throw Error('disabled side effect');}});
 const m=mountWelder({enabled:false,task:poison,host:poison,root:poison});
 m.update();m.resize();m.dispose();m.dispose();assert.equal(m.root,null);assert.ok(Object.isFrozen(m));
 assert.equal(typeof createWelderProps,'function');
});
import {welderPlugin}from '../../js/shared/v2/jobs/port/welder.js';
import {loadTables,replayLog}from './harness.mjs';
import {initialWeldState,replayWeld,weldPoint}from '../../js/shared/v2/jobs/port/weld_physics.js';
import {PORT_DESIGN}from '../../js/shared/v2/jobs/port/design.js';
import {effects}from '../../js/shared/v2/needs.js';
import fs from 'node:fs';
import * as THREE from 'three';
export function environment(){
 const life={size:{width:390,height:844},listeners:0,input:0,camera:0,releasedInput:0,releasedCamera:0,events:[],cancel:[]};let time=200;
 class Target extends EventTarget{addEventListener(t,f){life.listeners++;super.addEventListener(t,f);}removeEventListener(t,f){life.listeners--;super.removeEventListener(t,f);}}
 class El extends Target{
  constructor(tag,doc){super();this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.style={setProperty:(k,v)=>this.style[k]=v};this.className='';this.hidden=false;this.classList={add:c=>this.className+=' '+c,remove:c=>this.className=this.className.replace(c,'')};}
  append(...list){for(const e of list){e.remove();this.children.push(e);e.parentNode=this;}}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(e=>e!==this);this.parentNode=null;}}
  setAttribute(k,v){this[k]=v;}getBoundingClientRect(){return {left:0,top:0,width:life.size.width,height:life.size.height};}
  find(fn){return fn(this)?this:this.children.map(c=>c.find(fn)).find(Boolean);}
  querySelector(s){const match=s.match(/data-port-slot="([^"]+)/);return this.find(e=>match?e.dataset.portSlot===match[1]:e.tagName===s);}
  focus(){}setPointerCapture(){}releasePointerCapture(){}
 }
 const win=new Target();win.matchMedia=()=>Object.assign(new Target(),{matches:false});
 const doc={defaultView:win,documentElement:{dataset:{}}};doc.createElement=t=>new El(t,doc);doc.head=doc.createElement('head');
 const root=doc.createElement('main'),kit={render:{ShiftTimer:()=>doc.createElement('timer'),QualityMeter:()=>doc.createElement('meter'),MiniGameFrame:p=>{const n=doc.createElement('section');n.append(p.header,p.body);return n;}},update(){},ensureCss(){}};
 const opts={enabled:true,root,kit,profile:'T0',clock:{nowMs:()=>time},task:welderPlugin.makeTask(7,'tho',{jobsTable:loadTables().jobs}),
 input:{acquire(){life.input++;return {releaseHolds(){},release(){life.releasedInput++;}};}},camera:{acquire(){life.camera++;return {release(){life.releasedCamera++;}};}},
 host:{event:e=>life.events.push(e),cancel:r=>life.cancel.push(r)}};
 return {opts,doc,win,root,life,setTime:t=>time=t,evt:(t,p={})=>Object.assign(new Event(t,{cancelable:true,bubbles:true}),p)};
}
test('G3e mount leases, CSS, touch calibration, blur, pointercancel, Esc and remount release exactly once',()=>{
 for(const why of ['blur','pointercancel','escape','disconnect','abort']){
  const e=environment(),controller=new AbortController(),m=mountWelder({...e.opts,signal:controller.signal});
  assert.equal(e.doc.head.children.length,2);const work=m.root.find(n=>n.className==='pc-weld-work');
  e.setTime(500);work.dispatchEvent(e.evt('pointerdown',{pointerId:1,pointerType:'touch',button:0,clientX:20,clientY:478}));
  assert.equal(m.snapshot().recorder.held.length,1);const tip=work.find(n=>n.className==='pc-weld-tip');
  assert.equal(tip.style.top,'422px');assert.equal(m.snapshot().recorder.events[0].payload.y,0);
  m.resize({width:844,height:390});assert.equal(work.dataset.calibrated,'yes');
  if(why==='blur')e.win.dispatchEvent(e.evt('blur'));
  if(why==='pointercancel')work.dispatchEvent(e.evt('pointercancel'));
  if(why==='escape')e.win.dispatchEvent(e.evt('keydown',{key:'Escape'}));
  if(why==='disconnect')e.win.dispatchEvent(e.evt('disconnect'));
  if(why==='abort')controller.abort();
  assert.equal(m.snapshot().recorder.held.length,0);m.dispose();m.dispose();
  assert.equal(e.life.releasedInput,1);assert.equal(e.life.releasedCamera,1);assert.equal(e.life.listeners,0);assert.equal(e.doc.head.children.length,0);
  const again=mountWelder(e.opts);again.dispose();assert.equal(e.life.input,2);
 }
});
test('G3e whole scene and D5 rig ceilings include shared allocations and dispose idempotently',()=>{
 const task=welderPlugin.makeTask(7,'tho_ca',{jobsTable:loadTables().jobs});
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const p=createWelderProps({profile,task});p.update(initialWeldState(task),{arc:true,gameHour:21});
  const s=p.stats(),cap=PORT_DESIGN.budgets.classes.outdoor;assert.ok(s.rigCalls<=4);assert.ok(s.rigTris<=(profile==='T0'?700:profile==='T1'?1600:profile==='T2M'?2800:5200));
  for(const key of Object.keys(cap))assert.ok(s[key]<=cap[key][profile],profile+': '+key);
  assert.equal(s.lights,['T0','T1'].includes(profile)?0:1);
  assert.ok(s.common.calls>0);if(profile==='T0'){assert.equal(s.particles,0);assert.equal(s.lights,0);}p.dispose();p.dispose();assert.equal(p.root.children.length,0);
 }
});
test('G3e flat, overhead and pipe fixtures preserve the allocated draw and triangle baseline on every profile',()=>{
 // Includes the full bead allocation, even before any ribbon is drawn.
 // T1's idle renderer submits 744 tris; allocated geometry totals 1044.
 const baseline={T0:[3,630,2,606,0],T1:[4,1044,3,1020,1/1024],
  T2M:[5,1600,4,1576,17/1024],T2:[5,1600,4,1576,17/1024],T3:[5,1600,4,1576,17/1024]};
 for(const kind of ['flat','overhead','pipe'])for(const [profile,expected]of Object.entries(baseline)){
  const task=welderPlugin.makeTask(7,kind==='flat'?'tho':'tho_ca',{jobsTable:loadTables().jobs,gameHour:21});
  const seamIndex=task.seams.findIndex(s=>s.kind===kind),state={...initialWeldState(task),seamIndex},p=createWelderProps({task,profile});
  try{
   p.update(state,{arc:false,gameHour:21});const s=p.stats();
   assert.deepEqual([s.calls,s.tris,s.rigCalls,s.rigTris,s.texMiB],expected,kind+': '+profile);
   p.update(state,{arc:true,gameHour:21});p.update(state,{arc:false,gameHour:12});
   assert.deepEqual(p.stats(),s,kind+': '+profile+' light changes preserve the budget');
  }finally{p.dispose();}
 }
});
test('G3e warm work fill is local to each rig and borrowed material hooks survive without mutation',()=>{
 const task=welderPlugin.makeTask(7,'tho_ca',{jobsTable:loadTables().jobs}),state=initialWeldState(task);
 const shared=new THREE.MeshStandardMaterial({roughness:.73,vertexColors:true}),compile=shared.onBeforeCompile;
 let baseCompiles=0,disposed=0;shared.addEventListener('dispose',()=>disposed++);
 shared.onBeforeCompile=function(shader){baseCompiles++;shader.uniforms.baseRoughness={value:this.roughness};};
 shared.customProgramCacheKey=()=> 'shared-xb3';
 const originalHook=shared.onBeforeCompile,originalKey=shared.customProgramCacheKey;
 const make=()=>createWelderProps({profile:'T1',task,materialFactory:()=>({material:shared,owned:false})});
 const a=make(),b=make();
 const shader=p=>{const m=p.root.getObjectByName('rig').material,s={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  assert.notEqual(m,shared);assert.equal(m.roughness,.73);m.onBeforeCompile(s);return s;};
 const sa=shader(a),sb=shader(b);assert.equal(baseCompiles,2);assert.equal(sa.uniforms.baseRoughness.value,.73);
 a.update(state,{arc:true,gameHour:21});b.update(state,{arc:false,gameHour:12});
 assert.equal(sa.uniforms.hpWeldNight.value,1);assert.equal(sa.uniforms.hpWeldArc.value,1);
 assert.equal(sb.uniforms.hpWeldNight.value,0);assert.equal(sb.uniforms.hpWeldArc.value,0);
 assert.deepEqual(sa.uniforms.hpWeldTip.value.toArray(),Object.values(weldPoint(task,0,0)));
 const mask=a.root.getObjectByName('rig').geometry.getAttribute('weldWork');
 assert.ok(mask.array.some(v=>v===0));assert.ok(mask.array.some(v=>v>0));
 const geometry=a.root.getObjectByName('rig').geometry,roof=geometry.getAttribute('weldRoof'),plate=geometry.getAttribute('weldPlate'),normal=geometry.getAttribute('normal'),position=geometry.getAttribute('position');
 assert.equal(plate.count,mask.count);let couponVertices=0;
 for(let i=0;i<plate.count;i++){
  const y=position.getY(i);
  if(y>1.899&&y<1.913&&mask.getX(i)){couponVertices++;assert.equal(plate.getX(i),1,'coupon underside and bevel share the grain');}
  if(y>2.21)assert.equal(plate.getX(i),0,'steel grain must not tint the canopy');
 }
 assert.ok(couponVertices>0);
 assert.equal(roof.count,mask.count);let underside=0;
 for(let i=0;i<roof.count;i++)if(roof.getX(i)){
  underside++;assert.equal(mask.getX(i),0,'cool fill must not tint work surfaces');
  assert.ok(Math.abs(position.getY(i)-2.215)<1e-5);assert.ok(normal.getY(i)<-.99,'only the canopy underside gets cool fill');
 }
 assert.equal(underside,6,'the two underside triangles share the rig batch');
 a.update(state,{arc:false,gameHour:6});assert.equal(sa.uniforms.hpWeldNight.value,0);assert.equal(sa.uniforms.hpWeldArc.value,0);
 a.update(state,{arc:false,gameHour:-3});assert.equal(sa.uniforms.hpWeldNight.value,1);
 assert.equal(a.stats().lights,0);assert.equal(shared.onBeforeCompile,originalHook);assert.equal(shared.customProgramCacheKey,originalKey);
 a.dispose();b.dispose();assert.equal(disposed,0);assert.equal(shared.onBeforeCompile,originalHook);
 shared.onBeforeCompile=compile;shared.dispose();assert.equal(disposed,1);
});
test('G3e night arc lights the working side of overhead and pipe coupons and stops without removing the fill',()=>{
 const task=welderPlugin.makeTask(7,'tho_ca',{jobsTable:loadTables().jobs}),p=createWelderProps({profile:'T2M',task}),s=initialWeldState(task);
 const lamp=p.root.getObjectByName('job-arc-only');p.update(s,{arc:true,gameHour:21});
 assert.ok(lamp.intensity>0);assert.ok(lamp.color.r>lamp.color.b);assert.ok(lamp.distance<=1.5);assert.ok(lamp.position.y<1.9);
 const pipe={...s,seamIndex:1,torch:{x:task.seams[1].lengthCm/4,y:0}};
 p.update(pipe,{arc:true,gameHour:21});assert.ok(lamp.position.z>1.05);
 p.update(pipe,{arc:false,gameHour:21});assert.equal(lamp.intensity,0);
 assert.ok(p.root.getObjectByName('cooling-bead').material.emissiveIntensity>0);
 p.update(pipe,{arc:true,gameHour:12});assert.equal(lamp.color.getHexString(),new THREE.Color(PORT_DESIGN.props.colours['wr.arc']).getHexString());
 assert.equal(p.root.getObjectByName('cooling-bead').material.emissiveIntensity,0);p.dispose();
});
test('G3e injected shared materials survive disposal; T0/T1 curtains stay opaque',()=>{
 const task=welderPlugin.makeTask(7,'tho',{jobsTable:loadTables().jobs}),material=new THREE.MeshStandardMaterial();let disposed=0;
 material.addEventListener('dispose',()=>disposed++);
 const p=createWelderProps({profile:'T1',task,materialFactory:()=>({material,owned:false})});p.dispose();p.dispose();assert.equal(disposed,0);
 material.dispose();assert.equal(disposed,1);
 for(const profile of ['T0','T1']){const p=createWelderProps({profile,task});assert.equal(p.root.children.find(o=>o.name==='rig').material.transparent,false);p.dispose();}
});
function drive(e,m,trace){
 const work=m.root.find(n=>n.className==='pc-weld-work'),button=m.root.find(n=>n.className==='pc-weld-action');
 let p={x:0,y:0},held=false;
 let time=0;const update=t=>{while(time<t){time=Math.min(t,time+200);e.setTime(200+time);m.update();}m.update();};
 const pointer=(type,t)=>{update(t);const i=Math.min(m.snapshot().recorder.events.filter(v=>v.kind==='tap'&&v.payload.id==='inspect').length,e.opts.task.seams.length-1),L=e.opts.task.seams[i]?.lengthCm??150;
  work.dispatchEvent(e.evt(type,{pointerId:1,pointerType:'mouse',button:0,clientX:20+p.x/L*350,clientY:422+p.y/L*350}));};
 for(const v of trace.events){
  if(v.kind==='pt'){p=v.payload;if(held)pointer('pointermove',v.atMs);}
  else if(v.kind==='kd'){pointer('pointerdown',v.atMs-1);held=true;}
  else if(v.kind==='ku'){pointer('pointerup',v.atMs);held=false;}
  else{update(v.atMs);assert.equal(!!button.disabled,false);button.dispatchEvent(e.evt('click'));}
 }
 update(trace.events.at(-1).atMs+500);return m.snapshot();
}
test('G3e overhead and pipe camera rays reach the coupon above its bench through both overview controls',()=>{
 const trace=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).main.find(f=>f.name==='tho_ca-1.25');
 const e=environment(),views=[],scene=new THREE.Scene();e.opts.task=welderPlugin.makeTask(7,'tho_ca',{jobsTable:loadTables().jobs,gameHour:21});
 e.opts.host.camera=view=>views.push(view);const m=mountWelder({...e.opts,scene});
 function check(mode){
  const view=views.at(-1),{position,target}=view.override;assert.equal(view.workMode,mode);assert.ok(position[1]<2.215);
  const camera=new THREE.PerspectiveCamera(40,16/9,.01,10);camera.position.fromArray(position);camera.lookAt(...target);camera.updateMatrixWorld();scene.updateMatrixWorld(true);
  const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(),camera);
  const hits=ray.intersectObject(scene,true);assert.ok(hits.length);assert.equal(hits[0].object.name,'rig');
  if(mode==='overhead'){assert.ok(Math.abs(hits[0].point.y-1.9)<.004);assert.ok(view.override.pitchDeg>0);}
  else{
   assert.ok(view.override.pitchDeg<0);assert.ok(hits[0].point.y>=.9&&hits[0].point.y<=1.2);assert.ok(hits[0].point.z>=.75&&hits[0].point.z<=1.05);
   const down=new THREE.Raycaster(new THREE.Vector3(.1,.895,.9),new THREE.Vector3(0,-1,0));
   assert.ok(Math.abs(down.intersectObject(scene,true)[0].point.y-.85)<.002);
  }
 }
 check('overhead');const inspect=trace.events.find(v=>v.kind==='tap'&&v.payload.id==='inspect');
 drive(e,m,{events:trace.events.filter(v=>v.atMs<=inspect.atMs)});check('pipe');
 const before=views.length;e.win.dispatchEvent(e.evt('keydown',{key:'Tab'}));assert.equal(views.length,before+1);check('pipe');
 m.root.find(n=>n.tagName==='button'&&n.textContent==='Toàn tấm · Tab').dispatchEvent(e.evt('click'));check('pipe');
 m.dispose();assert.equal(scene.children.length,0);
});
test('G3e overhead overview shows coupon edges with 50–70 percent coverage and canopy below 25 percent',()=>{
 const e=environment(),views=[],scene=new THREE.Scene();e.opts.task=welderPlugin.makeTask(7,'tho_ca',{jobsTable:loadTables().jobs,gameHour:21});
 const m=mountWelder({...e.opts,scene,host:{...e.opts.host,camera:v=>views.push(v)}});
 try{
  scene.updateMatrixWorld(true);
  const check=()=>{
   // Include the canvas bounds after the frame's 12px inset and 64px header.
   for(const [w,h]of [[390,844],[1280,720],[366,738],[1256,614]]){
    m.resize({width:w,height:h});
    const {position,target}=views.at(-1).override;
    const portrait=w<h;
    assert.ok(new THREE.Vector3().fromArray(target).distanceTo(new THREE.Vector3(0,portrait?1.85:1.9,0))<1e-9);
    const camera=new THREE.PerspectiveCamera(40,w/h,.05,50);camera.position.fromArray(position);camera.lookAt(...target);camera.updateMatrixWorld();
    const ray=new THREE.Raycaster(),grid=40;let roof=0,coupon=0,support=0,bench=0,lowerRig=0;
    for(let y=0;y<grid;y++)for(let x=0;x<grid;x++){
     ray.setFromCamera(new THREE.Vector2((x+.5)/grid*2-1,1-(y+.5)/grid*2),camera);
     const hit=ray.intersectObject(scene,true)[0];if(!hit||hit.object.name!=='rig')continue;
     if(hit.point.y>2.21&&hit.point.y<2.29)roof++;
     if(Math.abs(hit.point.y-1.9)<.004)coupon++;
     else if(Math.abs(hit.point.z+.42)<.031&&hit.point.y>1.83&&hit.point.y<1.91)support++;
     if(y>=grid*2/3&&hit.point.y<1.3){lowerRig++;if(Math.abs(hit.point.y-.85)<.005)bench++;}
    }
    assert.ok(roof/(grid*grid)<.25,`${w}x${h}: canopy ${roof/(grid*grid)}`);
    assert.ok(coupon/(grid*grid)>=.5,`${w}x${h}: coupon too small ${coupon/(grid*grid)}`);
    assert.ok(coupon/(grid*grid)<=.7,`${w}x${h}: coupon fills the frame ${coupon/(grid*grid)}`);
    assert.ok(support/(grid*grid)>.03,`${w}x${h}: rig support hidden ${support/(grid*grid)}`);
    if(portrait){
     assert.ok(coupon/(grid*grid)>=.55&&coupon/(grid*grid)<=.6,`${w}x${h}: portrait coupon ${coupon/(grid*grid)}`);
     assert.ok(bench/(grid*grid)>.003,`${w}x${h}: bench hidden in the lower third`);
     assert.ok(lowerRig/(grid*grid)>.03,`${w}x${h}: rig hidden in the lower third`);
    }
    // Probe both sides of the real perimeter, inside the view: a smaller area
    // alone can still leave every coupon edge clipped or hidden by other props.
    const visible=p=>{
     const ndc=p.clone().project(camera);if(Math.abs(ndc.x)>.96||Math.abs(ndc.y)>.96||Math.abs(ndc.z)>1)return null;
     ray.setFromCamera(new THREE.Vector2(ndc.x,ndc.y),camera);
     return ray.intersectObject(scene,true)[0];
    };
    let edgeSamples=0;
    for(let i=0;i<=20;i++)for(const side of [-1,1]){
     const along=i/20*2-1;
     for(const [inside,outside]of [
      [[along*.72,1.9,side*.48],[along*.72,1.9,side*.52]],
      [[side*.73,1.9,along*.47],[side*.77,1.9,along*.47]]
     ]){
      const p=new THREE.Vector3(...inside),q=new THREE.Vector3(...outside),a=visible(p),b=visible(q),ndc=q.clone().project(camera);
      if(Math.abs(ndc.x)>.96||Math.abs(ndc.y)>.96||Math.abs(ndc.z)>1)continue;
      if(a?.object.name==='rig'&&a.point.distanceTo(p)<.006&&(!b||Math.abs(b.point.y-1.9)>.004))edgeSamples++;
     }
    }
    assert.ok(edgeSamples>=3,`${w}x${h}: only ${edgeSamples} visible coupon edge samples`);
   }
  };
  check();
  const trace=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).main.find(f=>f.name==='tho_ca-1.25'),strike=trace.events.find(e=>e.kind==='kd'&&e.payload.c==='arc');
  drive(e,m,{events:trace.events.filter(e=>e.atMs<=strike.atMs)});
  const mask=()=>{
   const view=views.at(-1);assert.equal(view.preset,'cam.weld_mask');
   const delta=new THREE.Vector3().fromArray(view.override.position).sub(new THREE.Vector3().fromArray(view.override.target));
   assert.ok(delta.distanceTo(new THREE.Vector3(.12,-.45,.28))<1e-9,'overview fitting must preserve the torch camera');
  };
  const button=m.root.find(n=>n.tagName==='button'&&n.textContent==='Toàn tấm · Tab');
  mask();e.win.dispatchEvent(e.evt('keydown',{key:'Tab'}));check();
  button.dispatchEvent(e.evt('click'));mask();button.dispatchEvent(e.evt('click'));check();
 }finally{m.dispose();}
});
test('G3e retry status explains the first replay flag in Vietnamese and preserves its host code',()=>{
 const e=environment(),incomplete=[];e.opts.host.incomplete=code=>incomplete.push(code);const m=mountWelder(e.opts);
 const action=m.root.find(n=>n.className==='pc-weld-action');
 e.setTime(500);action.dispatchEvent(e.evt('click'));e.setTime(900);action.dispatchEvent(e.evt('click'));
 e.setTime(1800);do{m.update();}while(!m.snapshot().simulation.caughtUp);
 assert.deepEqual(m.snapshot().simulation.state.flags,['incomplete','operation_order']);
 const status=m.root.find(n=>n.className==='pc-weld-status');assert.match(status.textContent,/Cần làm lại: chưa làm đủ/);
 assert.ok(!status.textContent.includes('operation_order'));assert.equal(incomplete.at(-1),'incomplete');
 m.dispose();
});
test('G3e mask camera follows recorded torch movement without inheriting the last cleaning endpoint',()=>{
 const trace=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).main[0];
 const strike=trace.events.find(v=>v.kind==='kd'&&v.payload.c==='arc').atMs,e=environment(),views=[];
 e.opts.host.camera=v=>views.push(v);const m=mountWelder(e.opts);drive(e,m,{events:trace.events.filter(v=>v.atMs<=strike)});
 let view=views.at(-1);assert.equal(view.preset,'cam.weld_mask');assert.deepEqual(view.override.target,Object.values(weldPoint(e.opts.task,0,0)));
 const work=m.root.find(n=>n.className==='pc-weld-work');e.setTime(200+strike+700);
 work.dispatchEvent(e.evt('pointermove',{pointerId:1,pointerType:'mouse',clientX:20+5/150*350,clientY:422}));m.update();
 view=views.at(-1);assert.ok(Math.abs(view.override.target[0]-weldPoint(e.opts.task,0,5).x)<1e-8);
 e.win.dispatchEvent(e.evt('keydown',{key:'Tab'}));assert.equal(views.at(-1).preset,'cam.weld_overview');
 m.root.find(n=>n.tagName==='button'&&n.textContent==='Toàn tấm · Tab').dispatchEvent(e.evt('click'));
 assert.equal(views.at(-1).preset,'cam.weld_mask');assert.deepEqual(views.at(-1).override.target,view.override.target);m.dispose();
});
test('G3e full production handlers resume stationary strokes and keep cold/low-needs scoring range',()=>{
 const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))),tables=loadTables();
 for(const weather of [{kind:'clear'},{kind:'cold',rain:true}])for(const trace of fixtures.main.filter(f=>f.rank==='tho'&&f.seed===7)){
  const e=environment(),actors=[],results=[];e.opts.host.actor=v=>actors.push(v);e.opts.host.result=v=>results.push(v);
  e.opts.task=welderPlugin.makeTask(trace.seed,trace.rank,{jobsTable:tables.jobs,weather,gameHour:21});
  const m=mountWelder({...e.opts,needsEffects:effects({hunger:0,energy:20})}),s=drive(e,m,trace);
  const score=replayLog(tables,welderPlugin,e.opts.task,s.recorder.events);
  assert.equal(score.valid,true,JSON.stringify(score));assert.ok(Math.abs(score.quality-trace.quality)<=.03);
  const {tick,pending,...replayed}=replayWeld(s.recorder.events,e.opts.task,{endMs:s.simulation.atMs});
  assert.equal(pending,0);assert.deepEqual(s.simulation.state,replayed);
  assert.ok(actors.some(v=>v.action==='grind'&&v.heavyTaskMul===.9));
  assert.equal(m.finish().valid,true);m.finish();assert.equal(results.length,1);m.dispose();
 }
});
test('G3e authoritative result replaces the labelled estimate even for an invalid completed shift',()=>{
 const e=environment(),updates=[];e.opts.kit.update=(node,p)=>updates.push(p);
 const m=mountWelder(e.opts);m.update({result:{quality:.8,valid:false,flags:['incomplete']}});
 assert.ok(updates.some(p=>p.quality===.8&&p.estimate===false&&p.label==='Kết quả'));m.dispose();
});
test('G3e live update pumps at most 30 substeps after a stall and retains backlog',()=>{
 const e=environment(),m=mountWelder(e.opts);e.setTime(60200);m.update();const a=m.snapshot().simulation;
 assert.ok(a.tick<=30);assert.equal(a.caughtUp,false);assert.equal(a.targetMs,59600);
 m.update();const b=m.snapshot().simulation;assert.ok(b.tick-a.tick<=30);assert.ok(b.atMs>a.atMs);assert.equal(b.caughtUp,false);m.dispose();
});
test('G3e pointercancel and blur extinguish a genuinely active arc immediately',()=>{
 const f=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).main[0],strike=f.events.find(v=>v.kind==='kd'&&v.payload.c==='arc').atMs;
 for(const why of ['pointercancel','blur']){
  const e=environment(),audio=[],scene=new THREE.Scene();e.opts.host.audio=v=>audio.push(v);const m=mountWelder({...e.opts,scene,profile:'T2M'});
  const s=drive(e,m,{events:f.events.filter(v=>v.atMs<=strike+200)});
  m.update({gameHour:21});const lamp=scene.getObjectByName('job-arc-only');assert.ok(lamp.intensity>0);
  assert.ok(s.recorder.held.some(v=>v.payload.c==='arc'));assert.equal(m.root.dataset.arc,'on');
  const target=why==='blur'?e.win:m.root.find(n=>n.className==='pc-weld-work');target.dispatchEvent(e.evt(why));
  assert.equal(m.snapshot().recorder.held.length,0);assert.equal(m.root.dataset.arc,'off');
  assert.equal(lamp.intensity,0);assert.ok(scene.getObjectByName('cooling-bead').material.emissiveIntensity>0);
  assert.ok(audio.some(v=>v.id==='sfx-weld-arc-loop'&&v.playing===false));m.dispose();
 }
});
test('G3e DOM bead preserves partial coverage and distinguishes even from offset travel',()=>{
 const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url)));
 for(const [name,grade,word]of [['tho-1.25','good','✓ Đều'],['tho-1','warn','↗ Lệch']]){
  const f=fixtures.main.find(f=>f.name===name),strike=f.events.find(v=>v.kind==='kd'&&v.payload.c==='arc').atMs;
  const until=f.events.find(v=>v.atMs>strike&&v.kind==='pt'&&v.payload.x>=15).atMs;
  const e=environment(),m=mountWelder(e.opts),s=drive(e,m,{events:f.events.filter(v=>v.atMs<=until)});
  const chips=m.root.find(n=>n.className==='pc-weld-segments'),bead=m.root.find(n=>n.className==='pc-weld-bead');
  assert.equal(chips.children[0].dataset.grade,grade);assert.equal(chips.children[0].textContent,word);
  assert.equal(bead.children[0].dataset.grade,grade);
  const ranges=s.simulation.state.seams[0].segments[1].ranges;assert.ok(ranges.length);
  assert.ok(ranges[0][1]>10&&ranges[0][1]<20);
  const paint=bead.children[1].style['--weld-deposit'];
  assert.ok(paint.includes('var(--weld-bead-color)'));assert.ok(paint.endsWith('transparent 100%)'));
  assert.equal(chips.children[2].dataset.grade,'pending');
  assert.equal(bead.children[2].dataset.covered,'no');assert.ok(!bead.children[2].style['--weld-deposit'].includes('var(--weld-bead-color)'));
  m.dispose();
 }
});
test('G3e DOM overheat recovers after release while a stationary burn never paints welded length',()=>{
 const f=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).main[0],strike=f.events.find(v=>v.kind==='kd'&&v.payload.c==='arc').atMs;
 const e=environment(),m=mountWelder(e.opts);drive(e,m,{events:f.events.filter(v=>v.atMs<=strike)});
 const heat=m.root.find(n=>n.className==='pc-weld-heat'),bead=m.root.find(n=>n.className==='pc-weld-bead'),chips=m.root.find(n=>n.className==='pc-weld-segments');
 let time=strike+500;const advance=end=>{while(time<end){time=Math.min(end,time+200);e.setTime(200+time);m.update();}};
 assert.equal(heat.dataset.heat,'normal');advance(strike+7000);
 assert.ok(m.snapshot().simulation.state.heat>.9);assert.equal(heat.dataset.heat,'over');assert.match(heat.textContent,/Quá nhiệt/);
 assert.equal(chips.children[0].dataset.grade,'burn');assert.equal(bead.children[0].dataset.covered,'no');
 assert.ok(!bead.children[0].style['--weld-deposit'].includes('var(--weld-bead-color)'));
 e.win.dispatchEvent(e.evt('blur'));assert.equal(m.root.dataset.arc,'off');advance(strike+15000);
 assert.equal(heat.dataset.heat,'normal');assert.equal(chips.children[0].dataset.grade,'burn');m.dispose();
});
test('G3e full helper handlers submit their own verified endpoint',()=>{
 const trace=JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url))).helper[0],e=environment(),tables=loadTables();
 e.opts.task=welderPlugin.makeTask(trace.seed,trace.rank,{jobsTable:tables.jobs,role:'tho_phu'});
 const m=mountWelder(e.opts),s=drive(e,m,trace),score=replayLog(tables,welderPlugin,e.opts.task,s.recorder.events);
 assert.equal(score.valid,true,JSON.stringify(score));assert.equal(score.quality,1.25);m.dispose();
});

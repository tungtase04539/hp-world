import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createFoodPresentation } from '../../js/jobs4/food/presentation.js';
import { foodLayout, normalizeFoodState } from '../../js/jobs4/food/hud.js';

const look = JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food_look.json', import.meta.url)));
const model = (overrides = {}) => ({ jobId:'banh_da_cua',stationId:'noi_rieu',orderId:'o1',cueId:'c1',stageId:'noi_tang',quality:1.12,remainingMs:61000,
  gauges:[{ id:'rieu',kind:'G2',value:3,min:0,max:4,target:3,word:'Nổi tảng' }],
  controls:[{ id:'work',kind:'work',label:'Giữ để vớt',enabled:true },{ id:'R1',kind:'btn',label:'Ra bát',enabled:true }],
  accessibility:{ leftHanded:false,tapToHold:false,reducedMotion:false },feedback:null,...overrides });

// EventTarget dispatch is real; only element layout/creation and G14 painting are doubled.
export function foodEnvironment(width = 390, height = 844) {
  const counts = { listeners:0, frames:0, timers:0, quality:0, updates:[] };
  class Target extends EventTarget {
    addEventListener(t,f,o) { counts.listeners++; super.addEventListener(t,f,o); }
    removeEventListener(t,f,o) { counts.listeners--; super.removeEventListener(t,f,o); }
  }
  class El extends Target {
    constructor(tag, doc) { super(); this.nodeType=1;this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.dataset={};this.attributes={};this.className='';this._text='';this.style={setProperty(k,v){this[k]=v;}};
      this.classList={add:(...v)=>{this.className+=' '+v.join(' ');},remove:(v)=>{this.className=this.className.split(' ').filter(s=>s!==v).join(' ');},contains:v=>this.className.split(' ').includes(v)}; }
    append(...nodes) { for(const n of nodes){n.remove();n.parentNode=this;this.children.push(n);} }
    replaceChildren(...nodes) { for(const n of this.children)n.parentNode=null;this.children=[];this._text='';this.append(...nodes); }
    remove() { if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null; }
    set textContent(v) { this.replaceChildren();this._text=String(v??''); }
    get textContent() { return this._text+this.children.map(n=>n.textContent).join(''); }
    setAttribute(k,v) { this.attributes[k]=String(v); }
    getAttribute(k) { return this.attributes[k]??null; }
    removeAttribute(k) { delete this.attributes[k]; }
    matches(s) { const m=s.match(/^\[data-([\w-]+)(?:="([^"]+)")?\]$/),key=m?.[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());return s[0]==='.'?this.classList.contains(s.slice(1)):m?this.dataset[key]!==undefined&&(m[2]===undefined||this.dataset[key]===m[2]):s===this.tagName.toLowerCase(); }
    querySelectorAll(s) { return this.children.flatMap(n=>[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)]); }
    querySelector(s) { return this.querySelectorAll(s)[0]??null; }
    closest(s) { return this.matches(s)?this:this.parentNode?.closest(s); }
    contains(n) { return n===this||this.children.some(c=>c.contains(n)); }
    getBoundingClientRect() { return { left:0,top:0,width,height,right:width,bottom:height }; }
    click() { if(!this.disabled)this.dispatchEvent(new Event('click')); }
    setPointerCapture() {} releasePointerCapture() {} hasPointerCapture(){return true;}
    focus() { this.ownerDocument.activeElement=this; }
  }
  const win=new Target();win.CustomEvent=class extends Event {constructor(type,init){super(type);this.detail=init.detail;}};
  win.matchMedia=()=>({matches:false});
  const doc={defaultView:win};doc.createElement=t=>new El(t,doc);doc.createElementNS=(_ns,t)=>new El(t,doc);doc.head=doc.createElement('head');
  const root=doc.createElement('main');let time=1000;
  const word=q=>q===null?'—':q<0.9?'Tạm được':q<1.05?'Ổn':q<1.15?'Khéo':'Rất khéo';
  const render={
    ShiftTimer(p){counts.timers++;const e=doc.createElement('div');e.className='v2k-shift-timer';e.props=p;return e;},
    QualityMeter(p){counts.quality++;const e=doc.createElement('div');e.className='v2k-quality-meter';const state=doc.createElement('p');state.className='v2k-state';state.textContent=word(p.value);e.append(state);e.props=p;return e;},
    MiniGameFrame(p){counts.frames++;const e=doc.createElement('section');e.className='v2k-mini-game-frame';const header=doc.createElement('div');header.className='v2k-mini-header';header.append(render.ShiftTimer({remainingMs:p.remainingMs}),render.QualityMeter({value:p.quality}));const actions=doc.createElement('div');actions.className='v2k-actions';const leave=doc.createElement('button');leave.dataset.action='abandon';leave.textContent='Bỏ ca';actions.append(leave);e.append(header,p.bodyElement,actions);return e;}
  };
  const kit={render,ensureCss(){},glyph(){return doc.createElement('svg');},update(e,p){counts.updates.push(p);e.props={...e.props,...p};if(e.classList.contains('v2k-quality-meter'))e.querySelector('.v2k-state').textContent=word(p.value);}};
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,width/height,0.01,200);camera.position.set(5,6,7);camera.lookAt(1,2,3);camera.updateMatrixWorld();
  const renderer={info:{render:{calls:0,triangles:0}},domElement:{width,height,clientWidth:width,clientHeight:height}};
  const intents=[],bridge=intent=>root.dispatchEvent(new win.CustomEvent('food-action',{detail:intent}));
  const listener=e=>intents.push(e.detail);root.addEventListener('food-action',listener);
  return {root,doc,win,counts,scene,camera,renderer,kit,clock:{now:()=>time},setTime:t=>{time=t;},onAction:bridge,intents,cleanup:()=>root.removeEventListener('food-action',listener)};
}
const event=(type,props={})=>Object.assign(new Event(type,{cancelable:true}),props);
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;

test('G4b HUD revision 2: replace snapshots, gauges, plain detail and safe invalid state',()=>{
  const state=normalizeFoodState(model({detail:{noi_rieu:{heat:2}}}),look);
  assert.deepEqual(Object.keys(state).sort(),['jobId','stationId','orderId','cueId','stageId','quality','remainingMs','gauges','controls','accessibility','feedback','detail'].sort());
  assert.deepEqual(state.gauges[0],model().gauges[0]);assert.ok(Object.isFrozen(state));
  const empty=normalizeFoodState({quality:NaN,gauges:[{id:'bad',kind:'G2'}],detail:()=>1},look);
  assert.equal(empty.jobId,null);assert.equal(empty.quality,null);assert.deepEqual(empty.gauges,[]);assert.deepEqual(empty.controls,[]);assert.deepEqual(empty.detail,{});
});

test('G4b T-WORK layout snapshots: overrides and mirrored controls never enter the work rectangle',()=>{
  // Reserve a compact estimate card and an explicit gap below the timer.
  for(const [width,height,rail,gauge,work,quality,timer] of [[390,844,[12,104,366,48],[12,158,366,52],[12,254,366,410],[266,56,112,44],[266,12,112,36]],[844,390,[212,10,420,40],[12,104,128,200],[150,84,544,238],[720,52,112,38],[720,10,112,36]],[1280,720,[360,24,560,56],[1080,260,176,260],[220,130,800,450],[1080,76,176,44],[1124,24,132,40]]]){
    for(const leftHanded of [false,true]){
      const l=foodLayout({width,height,leftHanded,look,jobId:'banh_da_cua'});
      for(const [name,expected] of [['rail',rail],['gauges',gauge],['work',work],['quality',quality],['timer',timer]]){const r=l[name];assert.deepEqual([r.x,r.y,r.w,r.h],leftHanded&&name!=='rail'?[width-expected[0]-expected[2],...expected.slice(1)]:expected);}
      for(const [name,r] of Object.entries(l)){if(!r||typeof r.x!=='number'||name==='work')continue;assert.equal(overlap(r,l.work),false,name);assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=width+0.01&&r.y+r.h<=height+0.01,name);}
      for(const r of Object.values(l.controls))assert.ok(r.w>=44&&r.h>=44&&!overlap(r,l.work));
      const overlays=[l.rail,l.gauges,l.quality,l.timer,l.job,l.hint,l.leave,l.tabs,...Object.values(l.controls)];
      for(const [i,r] of overlays.entries())for(const other of overlays.slice(i+1))assert.equal(overlap(r,other),false,`${width}x${height}: overlays ${i}`);
    }
  }
});

test('G4b injected kit uses one frame and its one quality/timer pair with G14 millisecond/value props',()=>{
  const e=foodEnvironment(),p=createFoodPresentation({...e,look,profile:'T1'});p.setState(model());p.update(1000);
  assert.equal(e.counts.frames,1);assert.equal(e.counts.timers,1);assert.equal(e.counts.quality,1);
  assert.equal(e.root.querySelector('.food-timer').props.remainingMs,61000);assert.equal(e.root.querySelector('.food-quality').props.value,1.12);
  p.setState({});p.update(1001);assert.equal(e.root.querySelector('.food-timer').props.remainingMs,null);assert.equal(e.root.querySelector('.food-quality').props.value,null);
  assert.equal(e.counts.timers,1);assert.equal(e.counts.quality,1);p.dispose();e.cleanup();assert.equal(e.counts.listeners,0);
});

test('G4b actual DOM bridge receives each pointer intent once, no client clock or score',()=>{
  const e=foodEnvironment(),p=createFoodPresentation({...e,look,profile:'T0'});p.setState(model());
  const work=e.root.querySelector('.food-work');work.dispatchEvent(event('pointerdown',{pointerId:1,clientX:30,clientY:300}));work.dispatchEvent(event('pointerup',{pointerId:1,clientX:32,clientY:305}));
  e.root.querySelector('[data-food-control="R1"]').click();
  assert.deepEqual(e.intents.map(i=>i.kind),['work','work','btn']);assert.deepEqual(e.intents.map(i=>i.value?.phase??i.value),['start','end','R1']);
  for(const i of e.intents){assert.deepEqual(Object.keys(i).sort(),['kind','cueId','orderId','stationId','value'].sort());assert.equal(i.cueId,'c1');assert.equal(i.stationId,'noi_rieu');}
  assert.equal(e.counts.listeners>0,true);p.dispose();e.cleanup();assert.equal(e.counts.listeners,0);
});

test('G4b tap-to-hold, pointercancel, blur and replacing a cue release exactly once',()=>{
  for(const mode of ['tap','cancel','blur','replace','dispose']){
    const e=foodEnvironment(),p=createFoodPresentation({...e,look,profile:'T1'});p.setState(model({accessibility:{tapToHold:mode==='tap',leftHanded:true,reducedMotion:true}}));
    const work=e.root.querySelector('.food-work');work.dispatchEvent(event('pointerdown',{pointerId:2,clientX:30,clientY:300}));if(mode==='tap')work.dispatchEvent(event('pointerup',{pointerId:2}));
    if(mode==='tap'){work.dispatchEvent(event('pointerdown',{pointerId:3}));work.dispatchEvent(event('pointerup',{pointerId:3}));}
    else if(mode==='cancel')work.dispatchEvent(event('pointercancel',{pointerId:2}));
    else if(mode==='blur')e.win.dispatchEvent(new Event('blur'));
    else if(mode==='replace')p.setState(model({cueId:'c2'}));
    else p.dispose();
    assert.equal(e.intents.filter(i=>i.value?.phase==='start').length,1);
    assert.equal(e.intents.filter(i=>['end','cancel'].includes(i.value?.phase)).length,1);
    p.dispose();p.dispose();e.cleanup();assert.equal(e.counts.listeners,0);
  }
});

test('G4b bounded live presentation restores camera and keeps external resources alive',()=>{
  for(const profile of ['T3','T2','T2M','T1','T0']){
    const e=foodEnvironment(),before={position:e.camera.position.toArray(),quaternion:e.camera.quaternion.toArray(),aspect:e.camera.aspect,view:e.camera.view};
    const external=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());e.scene.add(external);let disposed=0;external.geometry.addEventListener('dispose',()=>disposed++);
    const p=createFoodPresentation({...e,look,profile});p.setState(model({accessibility:{reducedMotion:true}}));p.setStation('noi_rieu',{x:2,y:0,z:4,yaw:0});p.update(1000);
    const handles=[];for(let i=0;i<30;i++){const h=p.addServing(look.foods[i].id,'rat_kheo');if(h?.ok!==false)handles.push(h);}
    assert.ok(handles.length>0&&handles.length<=5);assert.equal(p.addServing('banh_da_cua','on').ok,false);
    for(const h of handles)p.removeServing(h);p.dispose();p.dispose();
    assert.deepEqual(e.camera.position.toArray(),before.position);assert.deepEqual(e.camera.quaternion.toArray(),before.quaternion);assert.equal(e.camera.aspect,before.aspect);assert.equal(e.camera.view,before.view);
    assert.deepEqual(e.scene.children,[external]);assert.equal(disposed,0);external.geometry.dispose();external.material.dispose();e.cleanup();assert.equal(e.counts.listeners,0);
  }
});

test('G4b visual states use words, stage glyphs, shapes, focus and reduced-motion/profile markers',()=>{
  const e=foodEnvironment(),p=createFoodPresentation({...e,look,profile:'T0'});p.setOrders(Array.from({length:8},(_,i)=>({id:`o${i}`,foodId:look.foods[i].id,seat:`B${i+1}`,wait:0.5})));
  p.setState(model({accessibility:{leftHanded:true,tapToHold:true,reducedMotion:true}}));p.update(1000);
  assert.match(e.root.textContent,/Nổi tảng/);assert.match(e.root.textContent,/\+3/);
  const frame=e.root.querySelector('.food-frame');assert.equal(frame.dataset.profile,'T0');assert.equal(frame.dataset.motion,'reduced');assert.equal(frame.dataset.hand,'left');
  const button=e.root.querySelector('[data-food-control="R1"]');button.focus();p.setState(model());assert.equal(e.doc.activeElement,button);
  assert.ok(e.root.querySelectorAll('.food-shape').length>0);p.dispose();e.cleanup();
});

test('G4b coffee uses four D5 phin tabs at one physical station and emits an index intent',()=>{
  const e=foodEnvironment(),p=createFoodPresentation({...e,look,profile:'T1'});
  p.setState(model({jobId:'ca_phe',stationId:'pha_phin',stageId:'giot',gauges:[],controls:[{id:'tabs',kind:'tabs',label:'Chọn phin',enabled:true}],detail:{pha_phin:{activePhin:2}}}));
  const tabs=e.root.querySelectorAll('.food-tab');assert.equal(tabs.length,4);assert.equal(tabs[2].getAttribute('aria-pressed'),'true');tabs[2].click();
  assert.equal(e.intents.length,1);assert.equal(e.intents[0].kind,'tabs');assert.equal(e.intents[0].stationId,'pha_phin');assert.equal(e.intents[0].value,2);p.dispose();e.cleanup();
});

test('G4b plated serving stays visible above the line pass shelf at all three viewports',()=>{
  for(const [width,height] of [[1280,720],[390,844],[844,390]]){
    const e=foodEnvironment(width,height),p=createFoodPresentation({...e,look,profile:'T1'});
    p.setState(model({jobId:'phu_bep',stationId:'bay_mon',gauges:[],controls:[],accessibility:{reducedMotion:true}}));
    assert.equal(p.setStation('bay_mon').ok,true);p.addServing('banh_da_cua','on');p.update(1000);e.scene.updateMatrixWorld(true);
    let dish;p.object.traverse(o=>{if(o.isMesh&&o.name.startsWith('food:'))dish=o;});assert.ok(dish);
    const target=new THREE.Box3().setFromObject(dish).getCenter(new THREE.Vector3());
    const ray=new THREE.Raycaster(e.camera.position,target.clone().sub(e.camera.position).normalize());
    assert.equal(ray.intersectObjects(p.object.children,true).find(hit=>hit.object.isMesh)?.object,dish,`${width}x${height}: serving occluded`);
    p.dispose();e.cleanup();
  }
});

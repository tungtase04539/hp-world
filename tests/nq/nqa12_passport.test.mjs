await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
const hooks=await import('../../js/gamehooks.js');
const {SITE}=await import('../../js/nq/site.js');
const ui=await import('../../js/shared/ui_text.js');
const {createNqView}=await import('../../js/nq/glue/view.js');
const {createVisitTracker}=await import('../../js/nq/visit/tracker.js');
const {createRoleTasks}=await import('../../js/nq/role/tasks.js');
const {createIdentity}=await import('../../js/nq/role/identity.js');
const {ROLES}=await import('../../js/nq/role/picker.js');
const tables=await import('../../js/nq/glue/content.js');
const {installNq}=await import('../../js/nq/index.js');

const read=file=>JSON.parse(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
const VISIT=read('content/nq/visit.json'), TEXT=read('content/nq/integration.json'), ROLE_TEXT=read('content/nq/roles.json');
const NOW=Date.parse('2026-11-20T09:00:00+07:00');

class Target {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); this['on'+event.type]?.(event); return true; }
}
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
const memory = () => { const values=new Map(); return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)}; };
function dom() {
  const win=new Target(), doc=new Target();
  class Element extends Target {
    constructor(tag) { super(); this.tagName=tag.toUpperCase(); this.children=[]; this.style={}; this.dataset={}; this.attributes={}; this.textContent=''; this.value=''; this.width=0; this.height=0; this.className=''; this.hidden=false; }
    append(...nodes) { for (const node of nodes) { node.parentNode=this; this.children.push(node); } }
    appendChild(node) { this.append(node); return node; }
    replaceChildren(...nodes) { for (const node of this.children) node.parentNode=null; this.children=[]; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(node=>node!==this); this.parentNode=null; }
    setAttribute(key,value) { this.attributes[key]=String(value); if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value); }
    getAttribute(key) { return this.attributes[key] ?? (key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:null) ?? null; }
    focus() { doc.activeElement=this; }
    closest() { return null; }
    querySelector(selector) { return doc.find(selector,this); }
    getContext() { return this.ctx ??= new Proxy({measureText:s=>({width:[...s].length*12})}, {get:(target,key)=>key in target?target[key]:key.startsWith('create')?()=>({addColorStop(){}}):()=>{}}); }
  }
  doc.head=new Element('head'); doc.body=new Element('body'); doc.documentElement={lang:'vi'}; doc.defaultView=win;
  doc.createElement=tag=>new Element(tag); doc.activeElement=doc.body;
  doc.find=(selector,root={children:[doc.head,doc.body]})=>descendants(root).find(node=>{
    const named=/\[name=["']?([^\]"']+)/.exec(selector); if(named)return node.name===named[1];
    const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector); if(data)return node.getAttribute?.('data-'+data[1])!=null && (!data[2]||node.getAttribute('data-'+data[1])===data[2]);
    return node.tagName?.toLowerCase()===selector;
  }) ?? null;
  doc.querySelector=s=>s.includes('aria-modal')?descendants(doc.body).find(node=>node.attributes?.['aria-modal']==='true')??null:doc.find(s);
  win.CustomEvent=class { constructor(type,{detail}={}) { this.type=type; this.detail=detail; } };
  win.navigator={maxTouchPoints:0};
  return {win,doc,nodes:()=>descendants(doc.body)};
}
const fire=(win,detail)=>win.dispatchEvent(new win.CustomEvent('hp3d:nq',{detail}));
function viewFixture(size={}, calls=[], visit=tables.visit) {
  const d=dom();Object.assign(d.win,size);
  const view=createNqView({doc:d.doc,win:d.win,content:tables.integration,interior:tables.interior,captions:{ceremony:{}},lang:()=>d.doc.documentElement.lang,onRole(){},onTasks:()=>calls.push('tasks'),onUniform(){},...(visit?{visit}:{})});
  return {...d,view,calls,controls:()=>d.nodes().find(node=>node.dataset?.nqControls)};
}

test('NQA12 passport lists the seven journey steps with label, hint and done mark above the role tasks', () => {
  for (const [role,ids] of [['student',['flag','seat','duty','drum']],['alumni',['visit','reunion','old_class']],['guest',['tour','flowers']]]) {
    const h=viewFixture(), events=new Target(), tracker=createVisitTracker({content:tables.visit,events,storage:memory(),now:()=>NOW});
    try {
      for (const detail of [{type:'gate_enter'},{type:'flag_visit'},{type:'photo_taken'}]) events.dispatchEvent({type:'hp3d:nq',detail});
      h.view.activities(ROLES,ids,{done:[ids[0]],assignedSeat:null},tables.classroom,tracker.progress());
      const dialog=h.nodes().find(node=>node.dataset?.nqReader), kids=dialog.children;
      assert.equal(kids[0].tagName,'H2');assert.equal(kids[0].textContent,TEXT.tasks.vi);
      const heading=kids.find(node=>node.tagName==='H3');
      assert.equal(heading.textContent,'Về thăm trường: 3/7 bước',role);
      const list=kids.find(node=>node.className==='nqPassport');assert.equal(list.tagName,'OL');
      assert.deepEqual(list.children.map(row=>row.dataset.nqStep),VISIT.steps.map(step=>step.id));
      list.children.forEach((row,index)=>{
        const done=['gate','flag','photo'].includes(row.dataset.nqStep);
        assert.equal(row.dataset.done,done?'1':'0');
        assert.equal(row.children.find(node=>node.tagName==='STRONG').textContent,VISIT.steps[index].label.vi);
        assert.equal(row.children.find(node=>node.tagName==='P').textContent,VISIT.steps[index].hint.vi);
        assert.equal(row.children.find(node=>node.tagName==='SMALL')?.textContent,done?VISIT.ui.done.vi:undefined);
      });
      // Role tasks keep their old markup and follow the passport.
      const firstTask=kids.findIndex(node=>node.tagName==='H3'&&node.textContent===ROLE_TEXT.activities[ids[0]].title.vi);
      assert.ok(firstTask>kids.indexOf(list),role+' tasks follow the passport');
      assert.equal(kids.filter(node=>node.tagName==='H3').length,1+ids.length);
      assert.equal(kids.filter(node=>node.tagName==='SMALL'&&node.textContent===TEXT.done.vi).length,1);
      assert.equal(kids.some(node=>node.textContent===VISIT.ui.earned.vi),false);
    } finally { h.view.dispose(); tracker.dispose(); }
  }
});

test('NQA12 passport is bilingual, shows the earned line and the old four-argument panel is unchanged', () => {
  const h=viewFixture();
  try {
    h.doc.documentElement.lang='en';
    const steps=VISIT.steps.map(step=>({id:step.id,done:true}));
    h.view.activities(ROLES,[],{done:[],assignedSeat:null},tables.classroom,{steps,count:7,total:7,badge:true});
    let kids=h.nodes().find(node=>node.dataset?.nqReader).children;
    assert.equal(kids.find(node=>node.tagName==='H3').textContent,'School visit: 7/7 steps');
    assert.ok(kids.some(node=>node.tagName==='P'&&node.textContent===VISIT.ui.earned.en));
    assert.equal(kids.find(node=>node.className==='nqPassport').children[4].children[0].textContent,VISIT.steps[4].label.en);
    assert.equal(kids.some(node=>node.tagName==='HR'),false,'no divider without role tasks');
    h.doc.documentElement.lang='vi';
    h.view.activities(ROLES,['tour'],{done:[],assignedSeat:null},tables.classroom);
    kids=h.nodes().find(node=>node.dataset?.nqReader).children;
    assert.deepEqual(kids.map(node=>node.tagName),['H2','BUTTON','H3','P']);
  } finally { h.view.dispose(); }
});

test('NQA12 progress chip renders the existing progress string, updates in place and opens the panel', () => {
  const h=viewFixture({innerWidth:1920,innerHeight:1080});
  try {
    h.view.showControls(true);
    assert.equal(h.nodes().filter(node=>node.dataset?.nqControl).length,3,'no chip before the host supplies progress');
    h.view.setVisit(2,7);
    const chip=h.nodes().find(node=>node.dataset?.nqControl==='visit');
    assert.ok(chip,'chip appears next to the NQ chips');assert.equal(chip.parentNode,h.controls());
    assert.equal(chip.tagName,'BUTTON');assert.equal(chip.className,'nq-chip');assert.ok(!chip.hidden);
    assert.equal(chip.textContent,'Về thăm trường: 2/7 bước');
    h.view.setVisit(3,7);
    assert.equal(h.nodes().find(node=>node.dataset?.nqControl==='visit'),chip);assert.equal(chip.textContent,'Về thăm trường: 3/7 bước');
    chip.onclick();assert.deepEqual(h.calls,['tasks']);
    // Rebuilt controls (after an interior or dialog) keep the chip.
    h.view.showControls(true,true);assert.equal(h.controls(),undefined);
    h.view.showControls(true,false);
    assert.equal(h.nodes().filter(node=>node.dataset?.nqControl==='visit').length,1);
    h.doc.documentElement.lang='en';h.view.setVisit(4,7);
    assert.equal(h.nodes().find(node=>node.dataset?.nqControl==='visit').textContent,'School visit: 4/7 steps');
  } finally { h.view.dispose(); }
  // A host that passes no visit table (older callers) keeps the three original chips and the old panel.
  const old=viewFixture({innerWidth:1920,innerHeight:1080},[],null);
  try {
    old.view.setVisit(2,7);old.view.showControls(true);
    assert.equal(old.nodes().filter(node=>node.dataset?.nqControl).length,3);
    old.view.activities(ROLES,['tour'],{done:[],assignedSeat:null},tables.classroom,{steps:[],count:0,total:7,badge:false});
    assert.equal(old.nodes().some(node=>node.className==='nqPassport'),false);
  } finally { old.view.dispose(); }
});

test('NQA12 progress chip follows the phone "Thêm" menu and the 44 px chip rule', () => {
  const h=viewFixture({innerWidth:932,innerHeight:430});h.win.navigator.maxTouchPoints=5;
  try {
    h.view.setVisit(0,7);h.view.showControls(true);
    const chip=h.nodes().find(node=>node.dataset?.nqControl==='visit'), menu=h.nodes().find(node=>node.className.includes('nqControlsMenu'));
    assert.equal(h.controls().dataset.compact,'1');assert.equal(menu.hidden,false);assert.equal(chip.hidden,true);
    menu.onclick();assert.equal(chip.hidden,false);
    chip.onclick();assert.equal(h.controls().dataset.menuOpen,'0');assert.deepEqual(h.calls,['tasks']);
  } finally { h.view.dispose(); }
  const css=fs.readFileSync(new URL('../../css/nq.css',import.meta.url),'utf8');
  assert.match(css,/\[data-nq-controls\] \.nq-chip\{[^}]*min-width:44px;min-height:44px/);
  assert.match(css,/\[data-nq-controls\]\{pointer-events:none\}/);assert.match(css,/\[data-nq-controls\] \.nq-chip\{pointer-events:auto\}/);
  assert.match(css,/\.nqPassport small::before/);
});

function taskFixture(role, storage=memory()) {
  const events=new Target(), emitted=[];let at=NOW, pos={x:0,z:0};
  const identity=createIdentity({storage:memory(),now:()=>at});
  identity.set({role,...(role!=='guest'?{name:'Nguyễn Văn An',khoa:role==='alumni'?'1990–1993':'2024–2027'}:{})});
  const tasks=createRoleTasks({identity,now:()=>at,storage,events,emit:detail=>emitted.push(detail),getPos:()=>pos});
  return {tasks,identity,storage,events,emitted,setTime(value){at=value;},fire:detail=>events.dispatchEvent({type:'hp3d:nq',detail})};
}
test('NQA12 guest tasks complete: tour on the first room entry, flowers on flower_given, kept for the day', () => {
  const f=taskFixture('guest');f.tasks.start();
  assert.deepEqual(f.tasks.available(),['tour','flowers']);
  assert.equal(f.tasks.roomEntered(),true);assert.equal(f.tasks.roomEntered(),false,'once a day');
  f.fire({type:'flower_given',teacherId:'nq_t01',day:'2026-11-20'});f.fire({type:'flower_given',teacherId:'nq_t02',day:'2026-11-20'});
  assert.deepEqual(f.emitted,[{type:'role_task',task:'tour',day:'2026-11-20'},{type:'role_task',task:'flowers',day:'2026-11-20'}]);
  assert.deepEqual(f.tasks.progress().done,['tour','flowers']);
  f.tasks.stop();
  // A reload on the same VN day keeps guest tasks done; the next day starts clean.
  const again=createRoleTasks({identity:f.identity,now:()=>NOW+3600000,storage:f.storage,events:f.events,emit:detail=>f.emitted.push(detail)});
  again.start();assert.deepEqual(again.progress().done,['tour','flowers']);assert.equal(again.roomEntered(),false);again.stop();
  const tomorrow=createRoleTasks({identity:f.identity,now:()=>NOW+86400000,storage:f.storage,events:f.events,emit:detail=>f.emitted.push(detail)});
  tomorrow.start();assert.deepEqual(tomorrow.progress().done,[]);assert.equal(tomorrow.roomEntered(),true);tomorrow.stop();
});
test('NQA12 guest task triggers never complete student or alumni tasks, nor run while stopped', () => {
  for (const role of ['student','alumni']) {
    const f=taskFixture(role);f.tasks.start();
    assert.equal(f.tasks.roomEntered(),false);f.fire({type:'flower_given',teacherId:'nq_t01',day:'2026-11-20'});
    assert.deepEqual(f.emitted,[]);assert.deepEqual(f.tasks.progress().done,[]);f.tasks.stop();
  }
  const idle=taskFixture('guest');assert.equal(idle.tasks.roomEntered(),false);idle.fire({type:'flower_given',teacherId:'nq_t01'});assert.deepEqual(idle.emitted,[]);
});

class Param {calls=[];setValueAtTime(v,t){this.calls.push(['set',v,t]);}linearRampToValueAtTime(v,t){this.calls.push(['linear',v,t]);}exponentialRampToValueAtTime(v,t){this.calls.push(['exp',v,t]);}cancelScheduledValues(){}}
class AudioNode {constructor(ctx,kind){this.ctx=ctx;this.kind=kind;ctx.nodes.push(this);this.frequency=new Param();this.gain=new Param();this.Q=new Param();this.starts=[];this.stops=[];}connect(){}disconnect(){}start(t){this.starts.push(t);}stop(t){this.stops.push(t);}}
class AudioContext {static all=[];constructor(){this.nodes=[];this.currentTime=0;this.sampleRate=44100;this.state='running';this.destination={};AudioContext.all.push(this);}createGain(){return new AudioNode(this,'gain');}createOscillator(){return new AudioNode(this,'oscillator');}createBufferSource(){return new AudioNode(this,'buffer');}createBiquadFilter(){return new AudioNode(this,'filter');}createBuffer(ch,len,rate){const data=new Float32Array(len);return {getChannelData:()=>data,length:len,sampleRate:rate};}resume(){return Promise.resolve();}close(){return Promise.resolve();}advance(t){this.currentTime=t;for(const n of this.nodes)if(!n.ended&&n.stops.length&&Math.min(...n.stops)<=t){n.ended=true;n.onended?.();}}}
// The bell cue starts with a 530 Hz partial (js/nq/audio/sfx.js).
const bells=()=>AudioContext.all.flatMap(ctx=>ctx.nodes).filter(node=>node.kind==='oscillator'&&node.frequency.calls.some(([,value])=>value===530)).length;

function host({at=NOW, role='guest'}={}) {
  const old=Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,globalThis[key]]));
  const d=dom(), {win,doc}=d, toasts=[];
  globalThis.window=win;globalThis.document=doc;globalThis.CustomEvent=win.CustomEvent;
  globalThis.location=win.location={hostname:'localhost',search:'?qa=1&nq2011=1'};win.__hp={};
  let now=at, adapter=null;
  const storage=memory();
  if(role)storage.setItem('hp3d.nq.role.v1',JSON.stringify({role,...(role!=='guest'?{name:'Nguyễn Văn An',khoa:role==='alumni'?'1990–1993':'2024–2027'}:{}),at}));
  const player=makeHumanoid({shirt:0xffffff,shorts:0x253853,hat:null,backpack:null});
  const game={tier:1,scene:new THREE.Scene(),player,hooks,pState:{pos:{x:0,y:2,z:0},yaw:0,mounted:null},world:{colliders:[]},net:{},
    ui:{toast:text=>toasts.push(text)},releaseKeys(){},dismountNow(){this.pState.mounted=null;},
    place(x,z,yaw){Object.assign(this.pState.pos,{x,z});this.pState.yaw=yaw;},
    interior:{get active(){return !!adapter;},transition:async fn=>fn(),adopt:value=>{adapter=value;}}};
  const renderer={toneMapping:0,toneMappingExposure:1,getSize:v=>v.set(640,360),setRenderTarget(){},render(){}};
  return {...d,game,storage,toasts,advance:ms=>now+=ms,render:()=>adapter?.render(renderer),frame:()=>hooks.emit('frame',.016,now/1000,game),
    fire:detail=>fire(win,detail),
    install:search=>installNq(game,{win,doc,storage,now:()=>now,THREE,AudioContext,search:search??'?nq2011=1',loadSync:null}),
    restore(){player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});player.blob?.material.dispose();for(const [key,value]of Object.entries(old))globalThis[key]=value;}};
}
const stepToast=(index,left)=>TEXT.stepToast.vi.replace('{label}',VISIT.steps[index].label.vi).replace('{n}',String(left));

test('NQA12 each new passport step toasts once with the bell; the chip follows; the last step uses the badge flow', async () => {
  AudioContext.all=[];const h=host({role:'guest'});let api;
  try {
    api=await h.install();await api.ready;
    h.game.place(SITE.yard.centre.x,SITE.yard.centre.z,0);h.frame();
    const chip=()=>h.nodes().find(node=>node.dataset?.nqControl==='visit');
    // NQMISC2 items 2/3: arriving anywhere starts the passport, then notices stay 5.2 s apart.
    assert.equal(chip()?.textContent,'Về thăm trường: 1/7 bước');assert.deepEqual(h.toasts,[stepToast(0,6)]);assert.equal(bells(),1);
    h.fire({type:'gate_enter',via:'walk',gate:'main'});
    assert.deepEqual(h.toasts,['Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương.']);
    assert.equal(bells(),1);assert.equal(chip().textContent,'Về thăm trường: 1/7 bước');
    h.fire({type:'gate_enter',via:'walk',gate:'main'});h.fire({type:'seat',cell:'nq_hoi_truong',seatId:'s1'});
    assert.equal(h.toasts.length,1,'no toast unless the count rises');assert.equal(bells(),1);
    h.advance(5200);h.frame();h.fire({type:'flag_visit'});assert.equal(h.toasts.at(-1),stepToast(1,5));
    for(const id of ['a','b','c','d'])h.fire({type:'exhibit_view',id,cell:'nq_truyen_thong'});
    assert.equal(h.toasts.length,2);
    h.advance(5200);h.frame();h.fire({type:'exhibit_view',id:'e',cell:'nq_truyen_thong'});assert.equal(h.toasts.at(-1),stepToast(2,4));
    h.advance(5200);h.frame();h.fire({type:'board_post',kind:'template'});assert.equal(h.toasts.at(-1),stepToast(3,3),'seat then note completes the fourth step');
    h.advance(5200);h.frame();h.fire({type:'show_watched',showId:'nq_hoi_truong'});assert.equal(h.toasts.at(-1),stepToast(4,2));
    h.advance(5200);h.frame();h.fire({type:'photo_taken',spot:'frame'});assert.equal(h.toasts.at(-1),stepToast(6,1));
    assert.equal(h.toasts.length,6);assert.equal(bells(),6);assert.equal(chip().textContent,'Về thăm trường: 6/7 bước');
    for(const ctx of AudioContext.all)ctx.advance(10);   // earlier bells have rung out
    // The seventh step: guest task toast + the existing badge toast and card, no "0 steps left" line.
    h.fire({type:'flower_given',teacherId:'nq_t01',day:'2026-11-20'});
    assert.deepEqual(h.toasts.slice(6),[],'NQMISC2: badge and task wait behind the card');
    await new Promise(resolve=>setTimeout(resolve,20));   // NQA34: thẻ kỷ niệm mở bất đồng bộ; không vẽ được (harness không có canvas) thì rơi về thẻ huy hiệu cũ
    assert.ok(h.nodes().some(node=>node.dataset?.nqReader||String(node.className||'').includes('nq-keepsake')),'badge card opened');
    assert.equal(api.progress().badge,true);assert.equal(bells(),8,'bell for the last step and for the task');
    h.nodes().find(node=>node.className==='u3-button nqDialogClose').onclick();h.advance(5200);h.frame();
    assert.deepEqual(h.toasts.slice(6),[TEXT.badge.vi]);h.advance(5200);h.frame();
    assert.deepEqual(h.toasts.slice(6),[TEXT.badge.vi,'Hoàn thành: Gửi một bó hoa']);
    assert.equal(chip().textContent,'Về thăm trường: 7/7 bước');
  } finally { await api?.dispose(); h.restore(); }
});

test('NQA12 restored progress stays silent; role tasks toast "Hoàn thành: …"; a guest tour completes on room entry', async () => {
  AudioContext.all=[];const h=host({role:'guest'});let api;
  h.storage.setItem('hp3d.nq.visit.v1',JSON.stringify({v:1,started:true,done:{gate:true,flag:true},exhibits:[],seat:false,board:false,badgeAt:null}));
  try {
    api=await h.install();await api.ready;
    h.game.place(SITE.yard.centre.x,SITE.yard.centre.z,0);h.frame();
    assert.deepEqual(h.toasts,[]);assert.equal(bells(),0);
    assert.equal(h.nodes().find(node=>node.dataset?.nqControl==='visit').textContent,'Về thăm trường: 2/7 bước');
    assert.equal(await api.qa.enter('nq_hanh_lang'),true);h.render();
    assert.deepEqual(h.toasts,['Hoàn thành: Dạo thăm trường']);assert.equal(bells(),1);
    assert.deepEqual(api.state().tasks.done,['tour']);
    h.render();h.render();assert.equal(h.toasts.length,1);
    await api.qa.leave();h.frame();
    // The panel opened from the chip now carries the passport.
    h.nodes().find(node=>node.dataset?.nqControl==='visit').onclick();
    const dialog=h.nodes().find(node=>node.dataset?.nqReader), list=dialog.children.find(node=>node.className==='nqPassport');
    assert.equal(list.children.length,7);assert.deepEqual(list.children.filter(row=>row.dataset.done==='1').map(row=>row.dataset.nqStep),['gate','flag']);
    assert.ok(dialog.children.some(node=>node.tagName==='SMALL'&&node.textContent===TEXT.done.vi),'tour task marked done');
  } finally { await api?.dispose(); h.restore(); }
});

test('NQA12 watching the yard ceremony performance completes the "show" step; passing by does not', async () => {
  const show=Date.parse('2026-11-20T07:38:30+07:00');
  for (const [name,x,z,expected] of [['yard',SITE.yard.centre.x,SITE.yard.centre.z,true],['street',SITE.yard.centre.x+400,SITE.yard.centre.z+400,false]]) {
    AudioContext.all=[];const h=host({at:show,role:'alumni'}), watched=[];let api;
    h.win.addEventListener('hp3d:nq',event=>{if(event.detail.type==='show_watched')watched.push(event.detail);});
    try {
      api=await h.install();await api.ready;
      h.fire({type:'gate_enter',via:'walk',gate:'main'});
      h.game.place(x,z,0);h.frame();assert.equal(api.state().phase,'show',name);
      for(let i=0;i<19;i++){h.advance(1000);h.frame();}
      assert.equal(watched.length,0,name+' needs a short stay');
      for(let i=0;i<40;i++){h.advance(1000);h.frame();}
      assert.equal(watched.length,expected?1:0,name);
      assert.equal(api.progress().steps.find(step=>step.id==='show').done,expected,name);
      if(expected){assert.deepEqual(watched[0],{type:'show_watched',showId:'ceremony'});assert.ok(h.toasts.includes(stepToast(4,5)));}
    } finally { await api?.dispose(); h.restore(); }
  }
});

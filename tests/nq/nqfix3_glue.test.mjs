await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
const hooks=await import('../../js/gamehooks.js');
const {SITE}=await import('../../js/nq/site.js');
const {installNq}=await import('../../js/nq/index.js');

class Target {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); this['on'+event.type]?.(event); return true; }
}
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
function dom() {
  const win=new Target(), doc=new Target(), drawn=[];
  class Element extends Target {
    constructor(tag) { super(); this.tagName=tag.toUpperCase(); this.children=[]; this.style={}; this.dataset={}; this.attributes={}; this.textContent=''; this.value=''; this.width=0; this.height=0; this.className=''; this.hidden=false; }
    append(...nodes) { for (const node of nodes) { node.parentNode?.children && (node.parentNode.children=node.parentNode.children.filter(other=>other!==node)); node.parentNode=this; this.children.push(node); } }
    appendChild(node) { this.append(node); return node; }
    replaceChildren(...nodes) { for (const node of this.children) node.parentNode=null; this.children=[]; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(node=>node!==this); this.parentNode=null; }
    setAttribute(key,value) { this.attributes[key]=String(value); if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value); }
    getAttribute(key) { return this.attributes[key] ?? (key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:null) ?? null; }
    focus() { doc.activeElement=this; }
    closest() { return null; }
    querySelector(selector) { return doc.find(selector,this); }
    getContext() {
      const state={fillStyle:'',font:''};
      return this.ctx ??= new Proxy(state, {get:(target,key)=>key in target?target[key]
        :key==='measureText'?s=>({width:[...s].length*(parseFloat(/(\d+(?:\.\d+)?)px/.exec(target.font)?.[1]??'16')*.5)})
        :key==='fillText'?(text,x,y)=>{drawn.push({text,x,y,fill:target.fillStyle,font:target.font});}
        :key.startsWith?.('create')?()=>({addColorStop(){}}):()=>{},
        set:(target,key,value)=>{target[key]=value;return true;}});
    }
  }
  doc.head=new Element('head'); doc.body=new Element('body'); doc.documentElement={lang:'vi'}; doc.defaultView=win;
  doc.createElement=tag=>new Element(tag); doc.activeElement=doc.body;
  doc.find=(selector,root={children:[doc.head,doc.body]})=>descendants(root).find(node=>{
    const named=/\[name=["']?([^\]"']+)/.exec(selector); if(named)return node.name===named[1];
    const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector); if(data)return node.getAttribute?.('data-'+data[1])!=null && (!data[2]||node.getAttribute('data-'+data[1])===data[2]);
    return node.tagName?.toLowerCase()===selector;
  }) ?? null;
  doc.querySelectorAll=s=>descendants(doc.body).filter(node=>s.split(',').some(selector=>{
    const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector);
    if(data)return node.getAttribute?.('data-'+data[1])!=null&&(!data[2]||node.getAttribute('data-'+data[1])===data[2]);
    if(selector.trim().startsWith('.'))return node.className?.split(/\s+/).includes(selector.trim().slice(1));
    return selector.includes('aria-modal')&&node.attributes?.['aria-modal']==='true';
  }));
  doc.querySelector=s=>s.includes('aria-modal')?descendants(doc.body).find(node=>node.attributes?.['aria-modal']==='true')??null:doc.find(s);
  win.CustomEvent=class { constructor(type,{detail}={}) { this.type=type; this.detail=detail; } };
  win.navigator={maxTouchPoints:0};
  return {win,doc,drawn,nodes:()=>descendants(doc.body)};
}
function host({at, search='?nq2011=1'}) {
  const old=Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,globalThis[key]]));
  const d=dom(), {win,doc}=d;
  globalThis.window=win;globalThis.document=doc;globalThis.CustomEvent=win.CustomEvent;
  globalThis.location=win.location={hostname:'localhost',search:'?qa=1&nq2011=1'};win.__hp={};
  let now=at, adapter=null;const toasts=[];
  const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  storage.setItem('hp3d.nq.visit.v1',JSON.stringify({v:1,started:true,done:{gate:true},exhibits:[],seat:false,board:false,badgeAt:null}));
  storage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'guest',at}));
  const player=makeHumanoid({shirt:0xffffff,shorts:0x253853,hat:null,backpack:null});
  const game={tier:1,scene:new THREE.Scene(),player,hooks,pState:{pos:{x:SITE.yard.centre.x,y:2,z:SITE.yard.centre.z},yaw:0,mounted:null},world:{colliders:[]},net:{},
    ui:{toast:(text,ms)=>toasts.push({text,ms})},releaseKeys(){},dismountNow(){},place(){},
    interior:{get active(){return !!adapter;},transition:async fn=>fn(),adopt:value=>{adapter=value;}}};
  return {...d,game,toasts,advance:ms=>now+=ms,frame:()=>hooks.emit('frame',.016,now/1000,game),
    install:()=>installNq(game,{win,doc,storage,now:()=>now,THREE,AudioContext:null,search,loadSync:null}),
    clock:()=>d.nodes().find(node=>node.dataset?.nqClock)?.children[0].textContent??null,
    restore(){player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});player.blob?.material.dispose();for(const [key,value]of Object.entries(old))globalThis[key]=value;}};
}
const NOW=Date.parse('2026-11-20T11:20:20+07:00');
const fire=(h,detail)=>h.win.dispatchEvent(new h.win.CustomEvent('hp3d:nq',{detail}));
const node=(h,key,value='1')=>{const n=h.doc.createElement('section');n.dataset[key]=value;h.doc.body.append(n);return n;};

test('NQFIX3 L2 locale changes repaint clock and chalk once within the same minute',async()=>{
  const h=host({at:NOW});let api;
  try{
    api=await h.install();await api.ready;h.frame();
    assert.equal(h.clock(),'Lễ tri ân tiếp theo lúc 12:00 · còn 40 phút');
    const texture=h.game.scene.getObjectByName('nq_yard_messages').material.map,version=texture.version;
    h.doc.documentElement.lang='en';h.advance(16);h.frame();
    assert.equal(h.clock(),'Next tribute ceremony at 12:00 · in 40 min');
    // NQMISC2 item 9: repaint once; rebuilding the translated yard atlas also
    // rebinds the shared chalk texture's sampler (+1 version, same-frame upload).
    assert.equal(texture.version,version+2);
    assert.ok(h.drawn.some(row=>row.text==='Next tribute ceremony at 12:00 · in 40 min'));
    for(let i=0;i<100;i++){h.advance(16);h.frame();}
    assert.equal(texture.version,version+2,'no per-frame repaint');
    h.doc.documentElement.lang='vi';h.frame();assert.equal(texture.version,version+4);
    assert.equal(h.clock(),'Lễ tri ân tiếp theo lúc 12:00 · còn 40 phút');
  }finally{await api?.dispose();h.restore();}
});

for(const [label,key,value] of [['timeline','nqTimeline',''],['class photo','nqClassphoto','panel'],['keepsake','nqKeepsake','1'],['activities','nqReader','1'],['teacher','nqTeacherId','nq_t02']])
test('NQFIX3 M2 defers step toast behind '+label+' without delaying progress',async()=>{
  const h=host({at:NOW});let api;
  try{
    api=await h.install();await api.ready;h.frame();
    const modal=node(h,key,value);
    for(const id of ['a','b','c','d','e'])fire(h,{type:'exhibit_view',id,cell:'nq_truyen_thong'});
    assert.equal(api.progress().steps.find(s=>s.id==='exhibits').done,true);
    assert.match(h.nodes().find(n=>n.dataset.nqControl==='visit').textContent,/2\/7/,'chip updates immediately');
    assert.deepEqual(h.toasts,[],'no step toast over an input modal');
    for(let i=0;i<10;i++){h.advance(1000);h.frame();}assert.deepEqual(h.toasts,[]);
    modal.remove();h.doc.documentElement.lang='en';h.frame();
    assert.equal(h.toasts.length,1);assert.match(h.toasts[0].text,/View five keepsakes/);assert.equal(h.toasts[0].ms,5200);
    h.frame();fire(h,{type:'exhibit_view',id:'e',cell:'nq_truyen_thong'});assert.equal(h.toasts.length,1,'no duplicate');
  }finally{await api?.dispose();h.restore();}
});

test('NQFIX3 M2 queue survives modal handoff, spaces notices, ignores hidden photo and clears on dispose',async()=>{
  const h=host({at:NOW});let api;
  try{
    api=await h.install();await api.ready;
    const reader=node(h,'nqReader');fire(h,{type:'flag_visit'});fire(h,{type:'photo_taken'});
    assert.deepEqual(h.toasts,[]);reader.remove();const timeline=node(h,'nqTimeline','');h.frame();assert.deepEqual(h.toasts,[]);
    timeline.remove();const photo=node(h,'nqClassphoto','panel');photo.hidden=true;
    h.frame();assert.equal(h.toasts.length,1);h.advance(5199);h.frame();assert.equal(h.toasts.length,1);
    h.advance(1);h.frame();assert.equal(h.toasts.length,2);
    photo.hidden=false;fire(h,{type:'show_watched'});await api.dispose();photo.remove();h.advance(6000);api.tick(NOW+60000);assert.equal(h.toasts.length,2);
  }finally{await api?.dispose();h.restore();}
});

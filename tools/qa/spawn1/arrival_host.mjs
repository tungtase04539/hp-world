await import('../../../tests/net/register.mjs');
// Reuse the NQ13 integration host shape to exercise the real installation and picker.
const THREE=await import('three');
const {makeHumanoid}=await import('../../../js/character.js');
const hooks=await import('../../../js/gamehooks.js');
class Target {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); this['on'+event.type]?.(event); return true; }
  count() { return [...this.listeners.values()].reduce((n,set)=>n+set.size,0); }
}
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
export function host({tier=1, at=Date.parse('2026-11-20T07:31:00+07:00'), role='alumni', publicHost=false}={}) {
  const old = Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,globalThis[key]]));
  const win = new Target(), doc = new Target(), drawn = [], toasts = [], frames = [];
  class Element extends Target {
    constructor(tag) { super(); this.tagName=tag.toUpperCase(); this.children=[]; this.style={}; this.dataset={}; this.attributes={}; this.textContent=''; this.value=''; this.width=0; this.height=0; this.className=''; }
    append(...nodes) { for (const node of nodes) { node.parentNode=this; this.children.push(node); } }
    appendChild(node) { this.append(node); return node; }
    replaceChildren(...nodes) { for (const node of this.children) node.parentNode=null; this.children=[]; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(node=>node!==this); this.parentNode=null; }
    setAttribute(key,value) { this.attributes[key]=String(value); if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value); }
    getAttribute(key) { return this.attributes[key] ?? (key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:null) ?? null; }
    focus() { doc.activeElement=this; }
    closest() { return null; }
    querySelector(selector) { return doc.find(selector,this); }
    getContext() { return this.ctx ??= new Proxy({measureText:s=>({width:[...s].length*12}),fillText:(s)=>drawn.push(s),strokeText:s=>drawn.push(s)}, {get:(target,key)=>key in target?target[key]:key.startsWith('create')?()=>({addColorStop(){}}):()=>{}}); }
  }
  doc.head=new Element('head'); doc.body=new Element('body'); doc.documentElement={lang:'vi'}; doc.defaultView=win;
  doc.createElement=tag=>new Element(tag); doc.activeElement=doc.body;
  doc.find=(selector,root={children:[doc.head,doc.body]})=>descendants(root).find(node=>{
    const named=/\[name=["']?([^\]"']+)/.exec(selector); if(named)return node.name===named[1];
    const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector); if(data)return node.getAttribute?.('data-'+data[1])!=null && (!data[2]||node.getAttribute('data-'+data[1])===data[2]);
    return node.tagName?.toLowerCase()===selector;
  }) ?? null;
  doc.querySelector=s=>doc.find(s);
  globalThis.window=win; globalThis.document=doc;
  globalThis.CustomEvent=win.CustomEvent=class { constructor(type,{detail}={}) { this.type=type; this.detail=detail; } };
  globalThis.location=win.location={hostname:publicHost?'example.org':'localhost',search:'?qa=1&nq2011=1'};
  win.__hp={};
  let now=at, adapter=null;
  const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  if(role)storage.setItem('hp3d.nq.role.v1',JSON.stringify({role,...(role!=='guest'?{name:'Nguyễn Văn An',khoa:role==='alumni'?'1990–1993':'2024–2027'}:{}),at}));
  const player=makeHumanoid({shirt:0xffffff,shorts:0x253853,hat:null,backpack:null});
  const game={tier,scene:new THREE.Scene(),player,hooks,pState:{pos:{x:0,y:2,z:0},yaw:0,mounted:null},world:{colliders:[]},net:{nqBoardApi:async()=>({ok:true,data:{enabled:false,entries:[]}}),social:{trust:()=>({caps:{freeSay:true,readFree:true}})}},
    ui:{toast:text=>toasts.push(text)},releaseKeys(){},dismountNow(){this.pState.mounted=null;},
    place(x,z,yaw){Object.assign(this.pState.pos,{x,z});this.pState.yaw=yaw;},
    interior:{get active(){return !!adapter;},transition:async fn=>fn(),adopt:value=>{adapter=value;}}};
  const renderer={toneMapping:0,toneMappingExposure:1,getSize:v=>v.set(640,360),setRenderTarget(){},render(scene){frames.push(scene);}};
  const event=(type,extra={})=>({type,preventDefault(){},stopPropagation(){},...extra});
  const click=node=>{if(!node)throw Error('missing UI control');node.dispatchEvent(event('click'));};
  return {game,win,doc,storage,values,drawn,toasts,frames,THREE,now:()=>now,advance:ms=>now+=ms,setNow:ms=>now=ms,
    get adapter(){return adapter;},render:()=>adapter?.render(renderer),frame:()=>hooks.emit('frame',.016,now/1000,game),
    nodes:()=>descendants(doc.body),click,submit:form=>form.dispatchEvent(event('submit')),
    restore(){player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});player.blob?.material.dispose();for(const [key,value]of Object.entries(old))globalThis[key]=value;}
  };
}

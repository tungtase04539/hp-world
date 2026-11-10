import fs from 'node:fs';
import assert from 'node:assert/strict';
import {ShaderLib,Color} from 'three';
import {createMaterialLibrary} from '../../../../js/gfx/materials/library.js';
import {createSpecialMaterialPort} from '../../../../js/interior/special/material_port.js';
import {installSpecialPlaces} from '../../../../js/interior/special/index.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../../../js/shared/v2/clock.js';
import {materialIds} from './mappings.mjs';
export {materialIds};
export const catalog=JSON.parse(fs.readFileSync(new URL('../../../../content/gfx/materials.json',import.meta.url)));
export const day=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3;
export const night=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000*23/24;
export const used=library=>library.stats().pools.reduce((n,p)=>n+p.used,0);
export function trackedLibrary({profile='T3',...options}={}){
  const library=createMaterialLibrary({profile,catalog,capacities:8,...options});
  const real={acquire:library.acquire,release:library.release,prepare:library.prepare,setInstance:library.setInstance,material:library.material,dispose:library.dispose};
  const log={acquires:0,releases:0,prepares:0,sets:0,disposals:0,leases:[],materials:new Set()};
  library.acquire=async ids=>{log.acquires++;const lease=await real.acquire(ids);log.leases.push(lease);return lease;};
  library.release=lease=>{log.releases++;return real.release(lease);};
  library.prepare=target=>{log.prepares++;return real.prepare(target);};
  library.setInstance=(...args)=>{log.sets++;return real.setInstance(...args);};
  library.material=(...args)=>{const m=real.material(...args);log.materials.add(m);return m;};
  library.dispose=()=>{log.disposals++;return real.dispose();};
  return {library,log,real};
}
export async function realPort({tier=3,library:provided,signal}={}){
  const tracked=provided??trackedLibrary({profile:'T'+tier});
  const port=await createSpecialMaterialPort({library:tracked.library,profile:'T'+tier,materialIds,signal});
  return {...tracked,port};
}
export function instrument(port,{throwAt=Infinity,onBind}={}){
  const records=[];let attempts=0;
  const wrapped={version:1,bind(mesh,descriptor){
    assert.equal(this,wrapped,'same port identity at every cell');
    assert.equal(mesh.parent,null);assert.equal(mesh.isMesh,true);
    assert.ok(mesh.matrix.elements.every(Number.isFinite));
    attempts++;onBind?.(mesh,descriptor,attempts);
    if(attempts===throwAt)throw Error('nx04_injected_later_bind');
    const result=port.bind(mesh,descriptor),record={mesh,descriptor,material:result.material,route:result.route,releases:0};records.push(record);
    return {...result,release(){record.releases++;return result.release();}};
  }};
  return {materialPort:wrapped,records,get attempts(){return attempts;}};
}
export function compile(material){
  const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
  material.onBeforeCompile(shader);return shader;
}
export function paintAt(mesh,i=0){
  if(mesh.instanceColor){const c=new Color();mesh.getColorAt(i,c);return c.toArray();}
  const g=mesh.geometry,a=g.getAttribute('gfxTint'),m=mesh.material;
  if(!a)return m.color.toArray();
  const scale=m.userData.nx04.uniforms.nx04TintScale.value;return [a.getX(i),a.getY(i),a.getZ(i)].map((v,k)=>v*scale[k]);
}
class Target{
  constructor(){this.listeners=new Map();}
  addEventListener(name,fn){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name).add(fn);}
  removeEventListener(name,fn){this.listeners.get(name)?.delete(fn);}
  dispatchEvent(event){for(const fn of [...(this.listeners.get(event.type)??[])])fn(event);return true;}
  listenerCount(){return [...this.listeners.values()].reduce((n,a)=>n+a.size,0);}
}
class Element extends Target{
  constructor(tag,canvas){super();this.tagName=tag;this.children=[];this.parentNode=null;this.dataset={};this.style={};this.textContent='';this.className='';this.width=0;this.height=0;this.canvas=canvas;}
  append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
  replaceChildren(...nodes){for(const n of this.children)n.parentNode=null;this.children=[];this.append(...nodes);}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}
  setAttribute(name,value){this[name]=String(value);}
  closest(){return null;}
  getContext(...args){return this.canvas.getContext(...args);}
}
// Same real G23 host/canvas conventions as g23_client/g23_scene; no factory injection.
export function host(extra={}){
  const old={window:globalThis.window,document:globalThis.document,CustomEvent:globalThis.CustomEvent,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval};
  const canvas=document.createElement('canvas'),win=new Target(),doc=new Target(),head=new Element('head',canvas),body=new Element('body',canvas);
  doc.head=head;doc.body=body;doc.documentElement={lang:'vi'};doc.createElement=tag=>new Element(tag,canvas);
  doc.querySelector=s=>s==='link[data-g23-special]'?head.children.find(c=>c.dataset.g23Special==='1'):null;
  globalThis.document=doc;globalThis.window=win;globalThis.CustomEvent=win.CustomEvent=class{constructor(type,{detail}){this.type=type;this.detail=detail;}};
  const timers=new Map();let serial=0;globalThis.setInterval=(fn,delay)=>{timers.set(++serial,{fn,delay});return serial;};globalThis.clearInterval=id=>timers.delete(id);
  let now=day,adapter=null,controller;
  const game={tier:3,pState:{pos:{x:0,y:0,z:0}},ui:{toast(){}},releaseKeys(){},interior:{get active(){return !!adapter;},transition:async fn=>fn(),adopt:value=>{adapter=value;}}};
  const options={enabled:true,now:()=>now,shopsTable:JSON.parse(fs.readFileSync(new URL('../../../../content/v2/shops.json',import.meta.url))),eventsTable:JSON.parse(fs.readFileSync(new URL('../../../../content/v2/events.json',import.meta.url))),...extra};
  const render=()=>adapter?.render({toneMapping:0,toneMappingExposure:1,getSize:v=>v.set(640,360),setRenderTarget(){},render(){}});
  return {game,doc,win,timers,body,render,install:opts=>(controller=installSpecialPlaces(game,{...options,...opts})),advance:ms=>now+=ms,
    get adapter(){return adapter;},restore(){controller?.dispose();for(const [k,v]of Object.entries(old))globalThis[k]=v;}};
}

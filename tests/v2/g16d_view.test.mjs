import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createV2Registry} from '../../js/v2/registry.js';
import {createMemorySoloStore} from './harness.mjs';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';
import {soProgress} from '../../js/shared/v2/so.js';
import {soRewards} from '../../js/shared/v2/so16/rewards.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
const get=n=>read('content/v2/so16/'+n+'.json');
const cat=buildSoCatalog({index:read('content/v2/so_index.json'),rows16:get('rows'),overlay:get('overlay'),missions:get('missions_src'),kites:get('kites_extra'),art:{...get('art'),layout:get('layout'),frames:get('frames'),rewards:get('rewards')}});
const state={entries:{},evidence:{fishMaxG:{},missions:{}},toldStories:[]};
state.progress=soProgress(state,cat);state.rewards=soRewards(state.progress,state,cat);
const view=()=>import('../../js/v2/so_view.js');

function dom(){
 let doc;
 class Element extends EventTarget{
  constructor(tag){super();this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.dataset={};this.style={setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};this.className='';this._text='';this.hidden=false;this.clientWidth=358;this.clientHeight=360;this.scrollTop=0;this.value='';this.classList={add:(...a)=>this.className=[...new Set(this.className.split(' ').filter(Boolean).concat(a))].join(' '),remove:(...a)=>this.className=this.className.split(' ').filter(v=>!a.includes(v)).join(' '),contains:a=>this.className.split(' ').includes(a)};}
  append(...nodes){for(const node of nodes){if(node==null)continue;const n=typeof node==='string'?doc.createTextNode(node):node;n.parentNode=this;this.children.push(n);}}
  prepend(node){node.parentNode=this;this.children.unshift(node);}
  replaceChildren(...nodes){for(const n of this.children)n.parentNode=null;this.children=[];this._text='';this.append(...nodes);}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(v=>v!==this);this.parentNode=null;}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  removeAttribute(k){delete this.attrs[k];if(k==='src')this.src='';}
  set textContent(v){this.replaceChildren();this._text=String(v??'');}
  get textContent(){return this._text+this.children.map(n=>n.textContent??'').join('');}
  get isConnected(){return this===doc.body||this===doc.head||!!this.parentNode?.isConnected;}
  matches(selector){const s=selector.trim();if(s.startsWith('.'))return this.classList.contains(s.slice(1));if(s.startsWith('#'))return this.id===s.slice(1);
   const m=/^\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]$/.exec(s);if(m){const key=m[1];let value=this.attrs[key];if(key.startsWith('data-'))value=this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())];return value!==undefined&&(m[2]===undefined||value===m[2]);}
   return this.tagName.toLowerCase()===s.toLowerCase();}
  querySelectorAll(s){return this.children.flatMap(n=>[...(n.matches?.(s)?[n]:[]),...(n.querySelectorAll?.(s)??[])]);}
  querySelector(s){return this.querySelectorAll(s)[0]??null;}
  closest(s){return this.matches(s)?this:this.parentNode?.closest(s);}
  focus(){doc.activeElement=this;}
  click(){if(!this.disabled)this.onclick?.({target:this,preventDefault(){},stopPropagation(){}});}
  decode(){return Promise.resolve();}
  getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight,top:0,bottom:this.clientHeight};}
  showModal(){this.open=true;}close(){this.open=false;this.onclose?.();}
 }
 doc={createElement:tag=>new Element(tag),createElementNS:(_ns,tag)=>new Element(tag),createTextNode:text=>({textContent:String(text)}),querySelector:s=>doc.head.querySelector(s)??doc.body.querySelector(s),documentElement:{lang:'vi',dataset:{}},activeElement:null};
 doc.head=new Element('head');doc.body=new Element('body');return doc;
}
async function withDOM(fn){const old=globalThis.document,d=dom();globalThis.document=d;try{return await fn(d);}finally{globalThis.document=old;}}

test('G16d presentation hides unseen names/art, words pending/locked and exact evidence',async()=>{
 const {entryPresentation}=await view(),row=cat.byId['so.cong_trinh.ct01'];
 const unseen=entryPresentation(row,state,cat,'vi');assert.equal(unseen.title,'Chưa mở');assert.equal(unseen.showArt,false);
 const pending=entryPresentation(row,{...state,entries:{[row.id]:{state:'seen_unconfirmed'}}},cat,'vi');assert.equal(pending.state,'pending');assert.equal(pending.opacity,.4);
 const locked=entryPresentation(cat.rows.find(r=>r.waiting),state,cat,'vi');assert.equal(locked.state,'locked');assert.match(locked.hint,/vùng/);
 const food=entryPresentation(cat.byId['so.am_thuc.mon01'],{...state,entries:{'so.am_thuc.mon01':{state:'confirmed',stamps:{tim:1,nem:2}}}},cat,'vi');assert.deepEqual(food.stamps,[true,true,false]);
 const fish=entryPresentation(cat.byId['so.ca.ca01'],{...state,entries:{'so.ca.ca01':{state:'confirmed',weightG:9000}},evidence:{...state.evidence,fishMaxG:{'so.ca.ca01':2400}}},cat,'vi');assert.match(fish.record,/2,4/);
});
test('G16d frame previews preserve transparent 9-slice and only unlocked supplied labels',async()=>{
 const {frameStyle,frameChoices}=await view(),styles=cat.pages.frames.frames;
 const css=frameStyle(styles.polaroid);assert.match(css.borderImageSlice,/16 16 54 16/);assert.equal(css.borderImageSlice.includes('fill'),false);assert.match(css.borderImageSource,/polaroid\.svg/);
 const choices=frameChoices(state,cat,'vi');assert.equal(choices.length,4);assert.ok(choices.some(v=>v.label==='Ảnh lấy liền'));assert.equal(choices.some(v=>v.id==='tem'),false);assert.equal(choices.some(v=>v.label==='polaroid'),false);
});
test('G16d virtual tile window is viewport plus next row and retains at most40 tiles',async()=>{
 const {tileRange}=await view();
 assert.deepEqual(tileRange({count:100,width:358,height:246,scrollTop:0,extra:0}),{start:0,end:9,rowHeight:123});
 const next=tileRange({count:100,width:358,height:246,scrollTop:123,extra:0});assert.equal(next.start,3);assert.equal(next.end,12);
 assert.ok(tileRange({count:100,width:358,height:2000,scrollTop:0,extra:36}).end<=40);
});
test('G16d image leases revoke decoded URLs on close and never allocate after unmount',async()=>{
 const {albumImageLease}=await view();
 await withDOM(async d=>{
  let created=0,revoked=0;
  const urls={createObjectURL(){created++;return 'blob:test';},revokeObjectURL(){revoked++;}};
  const api={albumImage:async()=>({ok:true,data:new Blob(['jpeg'],{type:'image/jpeg'})})};
  const a=albumImageLease({api,id:'id',size:'tile',document:d,urls});await a.ready;assert.equal(created,1);a.dispose();a.dispose();assert.equal(revoked,1);
  let finish;const b=albumImageLease({api:{albumImage:()=>new Promise(r=>finish=r)},id:'late',size:'tile',document:d,urls});b.dispose();finish({ok:true,data:new Blob(['jpeg'])});await b.ready;assert.equal(created,1);assert.equal(revoked,1);
 });
});
test('G16d both phone mounts return synchronous cleanup without disposing game service',async()=>{
 const [{mount:mountSo},{mount:mountAlbum},{startSo}]=await Promise.all([import('../../js/phone/so.js'),import('../../js/phone/album.js'),import('../../js/v2/so_boot.js')]);
 await withDOM(async d=>{
  const registry=createV2Registry().init({v2:{buildFlag:true}}),events=new EventTarget();
  const backend={state:async()=>({ok:true,data:state}),albumList:async()=>({ok:true,data:{photos:[],capacity:100}})};
  const game={v2:{getV2Enabled:()=>true},net:{online:false},soOptions:{registry,eventTarget:events,content:{catalog:cat,titles:{},authored:async()=>null},backend,overlay:false,import:false,setInterval:()=>1,clearInterval(){}}};
  const host=d.createElement('main');d.body.append(host);
  const a=mountSo(host,{game,lang:'vi'},{});assert.equal(typeof a,'function');assert.equal(a?.then,undefined);await startSo(game).ready;await new Promise(r=>setImmediate(r));
  assert.match(host.textContent,/281/);assert.equal(host.querySelectorAll('.so16-page-tile').length,8);
  a();assert.equal(startSo(game).disposed,false);
  const b=mountAlbum(host,{game,lang:'vi'},{});assert.equal(typeof b,'function');await new Promise(r=>setImmediate(r));assert.match(host.textContent,/100/);b();assert.equal(startSo(game).disposed,false);startSo(game).dispose();
 });
});
test('G16d async phone cleanup prevents stale fetch from writing into a replacement screen',async()=>{
 const {mount}=await import('../../js/phone/so.js'),{startSo}=await import('../../js/v2/so_boot.js');
 await withDOM(async d=>{
  let finish;const game={v2:{getV2Enabled:()=>true},net:{online:false},soOptions:{registry:createV2Registry().init({v2:{buildFlag:true}}),eventTarget:new EventTarget(),content:{catalog:cat,titles:{},authored:async()=>null},backend:{state:()=>new Promise(r=>finish=r)},overlay:false,import:false,setInterval:()=>1,clearInterval(){}}};
  const host=d.createElement('main');d.body.append(host);const dispose=mount(host,{game,lang:'vi'},{});
  await Promise.resolve();dispose();host.textContent='Màn thay thế';finish({ok:true,data:state});await startSo(game).ready;await new Promise(r=>setImmediate(r));assert.equal(host.textContent,'Màn thay thế');startSo(game).dispose();
 });
});
test('G16d frame picker previews unlocked style and passes it only to the hanging port',async()=>{
 const {mountAlbumView}=await view();
 await withDOM(async d=>{
  const photo={id:'10000000-0000-4000-8000-000000000001',capturedAtMs:1790000000000,hour:10,weather:{state:'clear',precipitation:0},landmarkId:null,missionId:null,frameId:'polaroid'},calls=[];
  const game={soOptions:{hanging:{hang:async value=>{calls.push(value);return {ok:true};}}}};
  const service={enabled:true,online:false,current:()=>true,status:'ready',content:{catalog:cat},state,metrics:{saved:0},signal:new AbortController().signal,ready:Promise.resolve(),subscribe:()=>()=>{},api:{albumList:async()=>({ok:true,data:{photos:[photo],capacity:100}}),albumImage:async()=>({ok:true,data:new Blob(['jpeg'])}),command:()=>assert.fail('no frame-update endpoint')}};
  const host=d.createElement('main');d.body.append(host);const stop=mountAlbumView(host,{game,lang:'vi'},{},service);await new Promise(r=>setImmediate(r));
  host.querySelector('.so16-album-tile').click();const picker=host.querySelector('[data-frame-picker]');
  assert.equal(picker.children.some(o=>o.value==='tem'),false);picker.value='vien_trang';picker.onchange();
  assert.equal(host.querySelector('.so16-photo-frame').dataset.frameId,'vien_trang');assert.equal(photo.frameId,'polaroid');assert.equal(calls.length,0);
  host.querySelectorAll('button').find(b=>b.textContent.includes('Treo ở nhà')).click();await new Promise(r=>setImmediate(r));
  assert.equal(calls[0].frameId,'vien_trang');assert.equal(calls[0].photoId,photo.id);assert.deepEqual(calls[0].d3Defaults,cat.pages.frames.d3Defaults);stop();
 });
});
test('G16d overlay cancels delayed shutter on camera close and restores scoped hint',async()=>{
 const {createSoOverlay}=await import('../../js/v2/so_overlay.js');
 await withDOM(async d=>{
  const oldSet=globalThis.setTimeout,oldClear=globalThis.clearTimeout;let pending=null;
  globalThis.setTimeout=fn=>{pending=fn;return 1;};globalThis.clearTimeout=()=>pending=null;
  try{
   const root=d.createElement('section');root.className='d4-photo';d.body.append(root);
   const shutter=d.createElement('button');shutter.className='a4-shutter';root.append(shutter);
   const game={soOptions:{document:d},photoMode:{camera:{}},dayNight:{hours:10}};
   const service={missionId:null,status:'ready',online:false,current:()=>true},overlay=createSoOverlay({game,service,content:{catalog:cat}});overlay.update();
   assert.equal(root.classList.contains('so16-saving'),true);assert.match(root.querySelector('.so16-save-status').textContent,/máy này/);
   root.querySelector('.so16-timer').click();const click=new Event('click',{cancelable:true});Object.defineProperty(click,'target',{value:shutter});root.dispatchEvent(click);assert.equal(typeof pending,'function');
   game.photoMode=null;overlay.update();assert.equal(pending,null);assert.equal(root.querySelector('.so16-overlay').hidden,true);
   overlay.dispose();assert.equal(root.classList.contains('so16-saving'),false);assert.equal(root.querySelector('.so16-save-status'),null);
  }finally{globalThis.setTimeout=oldSet;globalThis.clearTimeout=oldClear;}
 });
});
test('G16d scoped styles include 3 columns, D1 PC spread, pending40 and reduced motion',async()=>{
 await view();const css=fs.readFileSync(new URL('../../css/v2/so.css',import.meta.url),'utf8');
 for(const pattern of [/repeat\(3/,/1280px/,/760px/,/prefers-reduced-motion/,/opacity:\s*\.4/,/dotted/,/so16-saving[^}]*a4-photo-hint/])assert.match(css,pattern);
 assert.equal(/border-image[^;]*fill/.test(css),false);
});

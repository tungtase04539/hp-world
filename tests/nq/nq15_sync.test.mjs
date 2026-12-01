await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const syncURL=new URL('../../js/nq/board/sync.js',import.meta.url);
const available=fs.existsSync(syncURL);
const gate={skip:!available&&'implementation absent on base'};
const module=available?await import(syncURL):null;
const templates=JSON.parse(fs.readFileSync(new URL('../../content/nq/board_templates.json',import.meta.url),'utf8'));
const tpl={o:templates.openers[0].id,t:templates.targets[0].id,w:templates.wishes[0].id};
const {vnDay}=await import('../../js/shared/v2/clock.js');
const {latestLines,composeTemplate}=await import('../../js/nq/board/rules.js');
const {createBoardStore}=await import('../../js/nq/board/store.js');
const {groupByKhoa}=await import('../../js/nq/wall/wall.js');
const at=Date.parse('2026-11-20T08:00:00+07:00');
const local=(surface='board',id='local-1')=>({id,kind:'tpl',tpl:{...tpl},...(surface==='board'?{sig:'student'}:{khoa:'1990–1993'}),day:vnDay(at),at});
const publicRow=(surface='board',id='1',extra={})=>({id,surface,kind:'tpl',tpl:{...tpl},text:null,sig:surface==='board'?'student':null,khoa:surface==='wall'?'1990–1993':null,day:vnDay(at),at,...extra});
function storage() {const map=new Map();return {map,getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};}
function fixture(options={}) {
  let clock=at, online=true, serial=0;
  const calls=[], backing=options.storage??storage();
  const request=options.request??(async(method,body,query)=>{
    calls.push({method,body,query});
    return method==='GET'?{ok:true,data:{enabled:true,entries:options.rows??[]}}:
      {ok:true,data:{enabled:true,entry:publicRow(body.surface,String(++serial),{kind:body.kind,tpl:body.tpl??null,text:body.text??null,sig:body.sig??null,khoa:body.khoa??null,day:vnDay(clock),at:clock})}};
  });
  const sync=module.createNqSync({request,isOnline:()=>online,storage:backing,now:()=>clock,templates,readFree:()=>true,...options});
  return {sync,calls,storage:backing,advance:ms=>clock+=ms,offline:()=>online=false};
}

test('NQ15 offline sync makes zero requests and preserves local rows',gate,async()=>{
  const f=fixture();f.offline();assert.equal((await f.sync.pull('board')).ok,false);assert.equal((await f.sync.push('board',local())).ok,false);assert.deepEqual(f.calls,[]);f.sync.dispose();
});
test('NQ15 throwing connectivity and blocked localStorage getters never escape',gate,async()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('blocked');}});
  try{const sync=module.createNqSync({templates,isOnline(){throw Error('offline');},request(){assert.fail('request');}});assert.equal((await sync.pull('wall')).ok,false);assert.equal((await sync.push('wall',local('wall'))).ok,false);sync.dispose();}
  finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;}
});
test('NQ15 disabled server blocks both POST surfaces and rechecks only after ten minutes',gate,async()=>{
  let clock=at, count=0;
  const sync=module.createNqSync({templates,now:()=>clock,storage:null,isOnline:()=>true,request:async method=>{assert.equal(method,'GET');count++;return {ok:true,data:{enabled:false,entries:[]}};}});
  await sync.pull('board');await sync.push('board',local());await sync.push('wall',local('wall'));clock+=599999;await sync.pull('wall');assert.equal(count,1);
  clock++;await sync.pull('board');assert.equal(count,2);sync.dispose();
});
test('NQ15 pulls are independent per surface and limited to one each minute',gate,async()=>{
  const f=fixture();await Promise.all([f.sync.pull('board'),f.sync.pull('board'),f.sync.pull('wall')]);assert.equal(f.calls.length,2);
  f.advance(59999);await f.sync.pull('board');assert.equal(f.calls.length,2);f.advance(1);await f.sync.pull('board');assert.equal(f.calls.length,3);f.sync.dispose();
});
test('NQ15 thrown GET backs off five minutes without losing the local store',gate,async()=>{
  let clock=at,count=0;
  const store=createBoardStore({storage:storage(),now:()=>clock});assert.equal(store.post(local()).ok,true);const before=store.list();
  const sync=module.createNqSync({templates,now:()=>clock,isOnline:()=>true,storage:null,request(){count++;throw Error('network');}});
  await sync.pull('board');clock+=299999;await sync.pull('board');assert.equal(count,1);assert.deepEqual(store.list(),before);
  clock++;await sync.pull('board');assert.equal(count,2);sync.dispose();
});
test('NQ15 rejects at least ten malformed remote row variants',gate,async()=>{
  const good=publicRow(), bad=[{...good,extra:'private'},{...good,id:'private-id'},{...good,kind:'raw'},{...good,surface:'wall'},{...good,sig:'principal'},{...good,khoa:'1990–1993'},
    {...good,tpl:{...tpl,extra:true}},{...good,tpl:{...tpl,o:'unknown'}},{...good,text:'unexpected'},{...good,at:NaN},{...good,day:'2026-02-30'},
    {...good,kind:'free',tpl:null,text:'ơ'.repeat(141)},{...good,kind:'free',tpl:null,text:'Gọi em 0912 345 678 nhé'},{...good,kind:'free',tpl:null,text:'xem tại abc.com nhé'},
    {...good,kind:'free',tpl:null,text:'Nhà em ở số 12 Ngô Quyền'},Object.fromEntries(Object.entries(good).filter(([key])=>key!=='day'))];
  assert.ok(bad.length>=10);const f=fixture({rows:[good,...bad]});await f.sync.pull('board');assert.equal(f.sync.remote('board').length,1);assert.equal(f.sync.remote('board')[0].id,'remote-board-1');f.sync.dispose();
});
test('NQ15 wall cohort and surface-specific fields are checked',gate,async()=>{
  const good=publicRow('wall'),f=fixture({rows:[good,{...good,khoa:'1919-1922'},{...good,khoa:'2025-2028'},{...good,sig:'alumni'},{...good,khoa:'1990-1991'}]});
  await f.sync.pull('wall');assert.deepEqual(f.sync.remote('wall'),[{...local('wall','remote-wall-1')}]);f.sync.dispose();
});
test('NQ15 free rows are filtered at read time when viewer permission changes',gate,async()=>{
  let allowed=true;const f=fixture({rows:[publicRow('board','1',{kind:'free',tpl:null,text:'Em cảm ơn thầy cô trường Ngô Quyền'})],readFree:()=>allowed});
  await f.sync.pull('board');assert.equal(f.sync.remote('board').length,1);allowed=false;assert.deepEqual(f.sync.remote('board'),[]);f.sync.dispose();
});
test('NQ15 untrusted viewer never caches free text and runtime brands are refused',gate,async()=>{
  const {BRAND_WATCH}=await import('../../js/brands.js');
  const f=fixture({rows:[publicRow('board','1',{kind:'free',tpl:null,text:BRAND_WATCH[0]}),publicRow('board','2',{kind:'free',tpl:null,text:'Em cảm ơn thầy cô'})],readFree:()=>false});
  await f.sync.pull('board');assert.deepEqual(f.sync.remote('board'),[]);f.sync.dispose();
  const g=fixture({rows:[publicRow('board','1',{kind:'free',tpl:null,text:BRAND_WATCH[0]})]});
  await g.sync.pull('board');assert.deepEqual(g.sync.remote('board'),[]);g.sync.dispose();
});
test('NQ15 concurrent bus and wall calls share one idempotent POST',gate,async()=>{
  const f=fixture();await f.sync.pull('wall');const entry=local('wall');
  const wallSync={post:row=>f.sync.push('wall',row)};
  const results=await Promise.all([f.sync.push('wall',entry),wallSync.post(entry),wallSync.post(entry)]);
  assert.ok(results.every(r=>r.ok));assert.equal(f.calls.filter(c=>c.method==='POST').length,1);assert.equal(f.sync.remote('wall')[0].id,entry.id);f.sync.dispose();
});
test('NQ15 acknowledged local ids survive a reload without another POST',gate,async()=>{
  const f=fixture();await f.sync.push('board',local());assert.ok(f.storage.map.has('hp3d.nq.sync.v1'));f.sync.dispose();
  const g=fixture({storage:f.storage});assert.equal((await g.sync.push('board',local())).ok,true);assert.deepEqual(g.calls,[]);g.sync.dispose();
});
test('NQ15 throwing storage still deduplicates within the live installation',gate,async()=>{
  const f=fixture({storage:{getItem(){throw Error('read');},setItem(){throw Error('write');}}});
  await f.sync.push('board',local());await f.sync.push('board',local());assert.equal(f.calls.filter(c=>c.method==='POST').length,1);f.sync.dispose();
});
test('NQ15 synchronous POST throws back off then allow an idempotent retry',gate,async()=>{
  let clock=at,posts=0;const sync=module.createNqSync({templates,storage:null,isOnline:()=>true,now:()=>clock,request(method){if(method==='GET')return Promise.resolve({ok:true,data:{enabled:true,entries:[]}});posts++;throw Error('post');}});
  const row=local();await sync.push('board',row);await sync.push('board',row);assert.equal(posts,1);clock+=300000;await sync.push('board',row);assert.equal(posts,2);assert.deepEqual(row,local());sync.dispose();
});
test('NQ15 a server kill switch response disables subsequent writes',gate,async()=>{
  let posts=0;const f=fixture({request:async method=>method==='GET'?{ok:true,data:{enabled:true,entries:[]}}:(posts++,{ok:false,status:503,error:'nq_board_off'})});
  await f.sync.push('board',local());await f.sync.push('wall',local('wall'));assert.equal(posts,1);f.sync.dispose();
});
test('NQ15 dispose ignores an in-flight response and creates no timers',gate,async()=>{
  let release;const old=globalThis.setTimeout;let timers=0;globalThis.setTimeout=(...args)=>{timers++;return old(...args);};
  try{const f=fixture({request:()=>new Promise(resolve=>release=resolve)});const pending=f.sync.pull('board');await Promise.resolve();f.sync.dispose();release({ok:true,data:{enabled:true,entries:[publicRow()]}});await pending;assert.deepEqual(f.sync.remote('board'),[]);assert.equal((await f.sync.push('board',local())).ok,false);assert.equal(timers,0);}
  finally{globalThis.setTimeout=old;}
});
test('NQ15 remote snapshots are defensive copies',gate,async()=>{
  const f=fixture({rows:[publicRow()]});await f.sync.pull('board');f.sync.remote('board')[0].tpl.o='mutated';assert.deepEqual(f.sync.remote('board')[0].tpl,tpl);f.sync.dispose();
});
test('NQ15 mergeEntries orders, deduplicates and caps the board without mutating inputs',gate,()=>{
  const a=local(),b={...local('board','remote-board-1'),at:at+1},c={...local('board','third'),at:at+2};
  const input=JSON.stringify([a,b,c]);assert.deepEqual(module.mergeEntries([a,c],[b],new Map([[a.id,b.id]])).map(r=>r.id),['third','remote-board-1']);assert.equal(JSON.stringify([a,b,c]),input);
  assert.equal(module.mergeEntries(Array.from({length:160},(_,i)=>({...local('board','b'+i),at:at+i})),[]).length,120);
});
test('NQ15 mergeEntries caps wall rows and prefers the remote copy of a shared id',gate,()=>{
  const a=local('wall'),b={...a,at:at+1};assert.equal(module.mergeEntries([a],[b])[0].at,b.at);
  assert.equal(module.mergeEntries([],Array.from({length:260},(_,i)=>({...local('wall','w'+i),at:at+i}))).length,240);
});
test('NQ15 latestLines and groupByKhoa consume merged local and remote rows',gate,async()=>{
  const f=fixture({rows:[publicRow()]});await f.sync.pull('board');const merged=module.mergeEntries([local('board','different')],f.sync.remote('board'));
  assert.equal(latestLines({entries:merged,templates,n:12}).length,2);assert.equal(latestLines({entries:merged,templates})[0],composeTemplate(templates,tpl,'vi'));
  assert.equal(groupByKhoa(module.mergeEntries([local('wall')],[local('wall','other')]))[0].marks.length,2);f.sync.dispose();
});

test('NQ15 net.nqBoardApi has offline, authenticated online, timeout and no-throw behavior',gate,async()=>{
  // Exercise the real method with its actual closure names, without starting the
  // unrelated multiplayer worker/UI lifecycle.
  const source=fs.readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8');
  const match=/async nqBoardApi\(method='GET', body, query=''\) \{([\s\S]*?)\n    \},/.exec(source);assert.ok(match);
  let fetches=0,accesses=0,fail=false,accessFail=false;
  const fetch=async(url,options)=>{fetches++;assert.equal(url,'http://fixture.invalid/v1/nq/board?surface=board');assert.equal(options.headers.authorization,'Bearer fixture-only');assert.ok(options.signal instanceof AbortSignal);if(fail)throw Error('network');return {ok:true,json:async()=>({enabled:true,entries:[]})};};
  const session={ensureAccess:async()=>{accesses++;if(accessFail)throw Error('access');return {ok:true,token:'fixture-only'};}};
  const make=(mode,conn)=>new Function('mode','conn','session','cfg','fetch','return async function(method="GET",body,query=""){'+match[1]+'}')(mode,conn,session,{http:'http://fixture.invalid'},fetch);
  assert.deepEqual(await make('solo','live')(),{ok:false,error:'offline'});assert.equal(fetches,0);assert.equal(accesses,0);
  assert.deepEqual(await make('online','live')('GET',undefined,'?surface=board'),{ok:true,data:{enabled:true,entries:[]}});
  fail=true;assert.deepEqual(await make('online','live')('GET',undefined,'?surface=board'),{ok:false,error:'network'});
  accessFail=true;assert.deepEqual(await make('online','live')(),{ok:false,error:'network'});
  assert.match(match[1],/AbortSignal\.timeout\(8000\)/);
});

const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
class Target {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); this['on'+event.type]?.(event); return true; }
  count() { return [...this.listeners.values()].reduce((n,set)=>n+set.size,0); }
}
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
function host({tier=1, at=Date.parse('2026-11-20T07:31:00+07:00'), role='alumni', publicHost=false}={}) {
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

const hooks=await import('../../js/gamehooks.js');
const {SITE}=await import('../../js/nq/site.js');
const {yardLayout}=await import('../../js/nq/yard/decor.js');

const installModule=await import('../../js/nq/index.js');
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
async function installation({search='?nq2011=1&nq2011sync=1',enabled=true,noNet=false,rows=[],setup=()=>{},loadSync,waitReady=true}={}) {
  const h=host(), calls=[];
  h.game.net={online:true,social:{trust:()=>({caps:{freeSay:true,readFree:true}})},nqBoardApi:async(method,body,query)=>{
    calls.push({method,body,query});
    return method==='GET'?{ok:true,data:{enabled,entries:rows.filter(row=>query==='?surface='+row.surface)}}:
      {ok:true,data:{enabled:true,entry:publicRow(body.surface,String(calls.length),{kind:body.kind,tpl:body.tpl??null,text:body.text??null,sig:body.sig??null,khoa:body.khoa??null,at:h.now(),day:vnDay(h.now())})}};
  }};
  if(noNet)delete h.game.net.nqBoardApi;
  setup(h);
  const api=await installModule.installNq(h.game,{win:h.win,doc:h.doc,storage:h.storage,now:h.now,THREE,AudioContext:null,search,...(loadSync===undefined?{}:{loadSync})});
  if(waitReady)await api.ready;await settle();
  return {h,api,calls,async dispose(){await api.dispose();h.restore();}};
}
async function act(api,id) {assert.equal(api.qa.walkTo(id),true);assert.equal(await api.qa.act(id),true);}
async function classroom(api) {
  assert.equal(await api.qa.enter('nq_hanh_lang'),true);
  const link=api.state().actions.find(row=>row.act==='cell_link'&&row.point.o.to==='nq_lop_hoc');assert.ok(link);await act(api,link.id);
}
test('NQ15 installNq board_post pushes exactly once and preserves local entries',gate,async()=>{
  const f=await installation();
  try {
    await classroom(f.api);const action=f.api.state().actions.find(row=>row.act==='write_board');assert.ok(action);await act(f.api,action.id);
    const form=f.h.nodes().find(node=>node.tagName==='FORM');assert.ok(form);f.h.submit(form);await settle();
    assert.equal(f.calls.filter(call=>call.method==='POST').length,1,'NQ15 board post must reach the shared synchronizer');
    assert.equal(JSON.parse(f.h.values.get('hp3d.nq.board.v1')).entries.length,1);
    assert.ok(f.h.values.has('hp3d.nq.sync.v1'));
  }finally{await f.dispose();}
});
test('NQ15 installNq wall bus and direct sync share one POST',gate,async()=>{
  const f=await installation();
  try {
    assert.equal(await f.api.qa.enter('nq_hanh_lang'),true);const action=f.api.state().actions.find(row=>row.act==='wall');assert.ok(action);await act(f.api,action.id);
    const form=f.h.nodes().find(node=>node.tagName==='FORM');assert.ok(form);f.h.submit(form);await settle();
    const posts=f.calls.filter(call=>call.method==='POST');assert.equal(posts.length,1,'NQ15 wall post must use the same synchronizer');assert.equal(posts[0].body.surface,'wall');
  }finally{await f.dispose();}
});
test('NQ15 installNq kill switch and missing net stay inert',gate,async()=>{
  for(const options of [{search:'?nq2011=1&nq2011sync=0'},{noNet:true},{setup:h=>h.game.net.nqBoardApi={}}]){
    let loads=0;
    const f=await installation({...options,loadSync:async()=>{loads++;return module;}});
    try{await classroom(f.api);const action=f.api.state().actions.find(row=>row.act==='write_board');await act(f.api,action.id);f.h.submit(f.h.nodes().find(node=>node.tagName==='FORM'));await settle();assert.equal(f.calls.length,0);assert.equal(loads,0);}
    finally{await f.dispose();}
  }
});
test('NQ15 installNq disabled server keeps local posts without a remote POST',gate,async()=>{
  const f=await installation({enabled:false});
  try{await classroom(f.api);const action=f.api.state().actions.find(row=>row.act==='write_board');await act(f.api,action.id);f.h.submit(f.h.nodes().find(node=>node.tagName==='FORM'));await settle();assert.ok(f.calls.some(call=>call.method==='GET'),'NQ15 disabled state must come from the server');assert.equal(f.calls.filter(call=>call.method==='POST').length,0);assert.equal(JSON.parse(f.h.values.get('hp3d.nq.board.v1')).entries.length,1);}
  finally{await f.dispose();}
});
test('NQ15 installNq pulls both surfaces on school entry and teardown removes listeners and timers',gate,async t=>{
  let timers=0;
  for(const name of ['setTimeout','setInterval']){
    const original=globalThis[name];
    t.mock.method(globalThis,name,(...args)=>{timers++;return original(...args);});
  }
  const f=await installation();
  try {
    f.h.win.dispatchEvent(new CustomEvent('hp3d:nq',{detail:{type:'gate_enter',via:'prompt',gate:'gate'}}));await settle();
    assert.deepEqual(f.calls.filter(call=>call.method==='GET').map(call=>call.query).sort(),['?surface=board','?surface=wall']);
    await f.api.dispose();assert.equal(f.h.win.count(),0);assert.equal(f.h.doc.count(),0);
    const before=f.calls.length;f.h.win.dispatchEvent(new CustomEvent('hp3d:nq',{detail:{type:'board_post'}}));await settle();assert.equal(f.calls.length,before);assert.equal(timers,0);
  }finally{await f.dispose();}
});

test('NQ15FU queues every board post and the wall post while the loader starts',gate,async()=>{
  let release;
  const f=await installation({waitReady:false,loadSync:()=>new Promise(resolve=>release=()=>resolve(module))});
  try {
    assert.equal(typeof release,'function');
    f.h.win.dispatchEvent(new CustomEvent('hp3d:nq',{detail:{type:'gate_enter',via:'prompt',gate:'gate'}}));
    await classroom(f.api);await act(f.api,'write_board');
    const form=f.h.nodes().find(node=>node.name==='board-form');
    f.h.submit(form);f.h.advance(1);f.h.frame();f.h.submit(form);
    f.h.click(f.h.nodes().find(node=>node.className.includes('nqBoardClose')));
    await f.api.qa.leave();await f.api.qa.enter('nq_hanh_lang');await act(f.api,'wall');
    f.h.submit(f.h.nodes().find(node=>node.tagName==='FORM'));
    assert.deepEqual(f.calls,[]);
    release();await f.api.ready;await settle();
    const posts=f.calls.filter(call=>call.method==='POST');
    assert.deepEqual(posts.map(call=>call.body.surface).sort(),['board','board','wall']);
    const saved=JSON.parse(f.h.values.get('hp3d.nq.board.v1')).entries;
    assert.equal(saved.length,2);
    assert.deepEqual(posts.filter(call=>call.body.surface==='board').map(call=>call.body.clientId).sort(),saved.map(entry=>entry.id).sort());
    assert.deepEqual(f.calls.filter(call=>call.method==='GET').map(call=>call.query).sort(),['?surface=board','?surface=wall']);
  }finally{release?.();await f.api.ready;await f.dispose();}
});

test('NQ15FU board and wall opens pull their own surface with the existing cooldown',gate,async()=>{
  const f=await installation();
  try {
    assert.deepEqual(f.calls,[]);
    await classroom(f.api);await act(f.api,'write_board');await settle();
    assert.deepEqual(f.calls.map(call=>call.query),['?surface=board']);
    const closeBoard=()=>f.h.click(f.h.nodes().find(node=>node.className.includes('nqBoardClose')));
    closeBoard();await act(f.api,'write_board');await settle();assert.equal(f.calls.length,1);
    closeBoard();f.h.advance(60000);f.h.frame();await act(f.api,'write_board');await settle();
    assert.deepEqual(f.calls.map(call=>call.query),['?surface=board','?surface=board']);
    closeBoard();await f.api.qa.leave();await f.api.qa.enter('nq_hanh_lang');await act(f.api,'wall');await settle();
    assert.deepEqual(f.calls.map(call=>call.query),['?surface=board','?surface=board','?surface=wall']);
  }finally{await f.dispose();}
});

test('NQ15FU merged canvas and UI feeds use readFree independently of freeSay',gate,async()=>{
  const caps={freeSay:false,readFree:true};
  const boardText='Em cảm ơn thầy cô',wallText='Thank you.';
  const localBoard='Em cảm ơn thầy cô trường Ngô Quyền',localWall='Thank you for your patient guidance.';
  const boardRows=[local('board','saved-board'),{...local('board','local-board-free'),kind:'free',text:localBoard}];delete boardRows[1].tpl;
  const wallRows=[local('wall','saved-wall'),{...local('wall','local-wall-free'),kind:'free',text:localWall}];delete wallRows[1].tpl;
  const f=await installation({rows:[publicRow('board','1',{kind:'free',tpl:null,text:boardText,at:at+2}),publicRow('wall','2',{kind:'free',tpl:null,text:wallText,at:at+2}),publicRow('board','3'),publicRow('wall','4')],setup(h){
    h.game.net.social.trust=()=>({caps});
    h.storage.setItem('hp3d.nq.board.v1',JSON.stringify({version:1,entries:boardRows}));
    h.storage.setItem('hp3d.nq.wall.v1',JSON.stringify({version:1,entries:wallRows}));
    h.storage.setItem('hp3d.nq.sync.v1',JSON.stringify({version:1,pushed:{board:{'saved-board':'remote-board-3'},wall:{'saved-wall':'remote-wall-4'}}}));
  }});
  try {
    f.h.win.dispatchEvent(new CustomEvent('hp3d:nq',{detail:{type:'gate_enter',via:'prompt',gate:'gate'}}));await settle();
    await classroom(f.api);await act(f.api,'write_board');
    const boardLines=()=>f.h.nodes().filter(node=>node.className==='nqBoardEntry').map(node=>node.textContent);
    assert.ok(f.h.drawn.includes(boardText),'board canvas reads free text without write permission');
    assert.ok(boardLines().some(text=>text.includes(boardText)));
    assert.ok(boardLines().some(text=>text.includes(localBoard)));
    const templateLine=composeTemplate(templates,tpl,'vi');
    assert.equal(boardLines().filter(text=>text.includes(templateLine)).length,1,'acknowledged board entry is merged once');
    assert.equal(f.h.nodes().some(node=>node.tagName==='TEXTAREA'),false);
    f.h.click(f.h.nodes().find(node=>node.className.includes('nqBoardClose')));
    await f.api.qa.leave();await f.api.qa.enter('nq_hanh_lang');await act(f.api,'wall');
    const wallLines=()=>f.h.nodes().filter(node=>node.tagName==='ARTICLE').map(node=>node.children[0].textContent);
    assert.ok(f.h.drawn.includes(wallText),'wall canvas consumes the remote feed');
    assert.ok(wallLines().includes(wallText));assert.ok(wallLines().includes(localWall));
    assert.equal(wallLines().filter(text=>text===templateLine).length,1,'acknowledged wall entry is merged once');
    assert.equal(f.h.nodes().some(node=>node.tagName==='TEXTAREA'),false);
    const wallContent=JSON.parse(fs.readFileSync(new URL('../../content/nq/wall_seed.json',import.meta.url),'utf8'));
    const closeWall=()=>f.h.click(f.h.nodes().find(node=>node.tagName==='BUTTON'&&node.textContent===wallContent.ui.close.vi));
    closeWall();caps.readFree=false;caps.freeSay=true;f.h.drawn.length=0;
    f.h.win.dispatchEvent(new CustomEvent('hp3d:nq',{detail:{type:'role_set',role:'alumni'}}));
    await act(f.api,'wall');
    assert.equal(wallLines().some(text=>text===wallText||text===localWall),false);
    assert.equal(f.h.nodes().some(node=>node.tagName==='TEXTAREA'),true);
    closeWall();await f.api.qa.leave();await classroom(f.api);await act(f.api,'write_board');
    assert.equal(boardLines().some(text=>text.includes(boardText)||text.includes(localBoard)),false);
    assert.equal(f.h.drawn.includes(boardText)||f.h.drawn.includes(wallText),false);
    assert.equal(JSON.parse(f.h.values.get('hp3d.nq.board.v1')).entries.length,2);
    assert.equal(JSON.parse(f.h.values.get('hp3d.nq.wall.v1')).entries.length,2);
    assert.equal(f.calls.some(call=>call.method==='POST'),false);
  }finally{await f.dispose();}
});

test('NQ15FU teardown drops queued posts and disposes a late loader without creating sync',gate,async()=>{
  let release,created=0,disposed=0;
  const f=await installation({waitReady:false,loadSync:()=>new Promise(resolve=>release=()=>resolve({...module,createNqSync(){created++;assert.fail('late factory');},dispose(){disposed++;}}))});
  try {
    assert.equal(typeof release,'function');await classroom(f.api);await act(f.api,'write_board');
    f.h.submit(f.h.nodes().find(node=>node.name==='board-form'));
    await f.api.dispose();release();await f.api.ready;await settle();
    assert.equal(created,0);assert.equal(disposed,1);assert.deepEqual(f.calls,[]);
    assert.equal(f.h.win.count(),0);assert.equal(f.h.doc.count(),0);
  }finally{release?.();await f.api.ready;await f.dispose();}
});

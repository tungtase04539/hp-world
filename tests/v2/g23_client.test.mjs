import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../net/register.mjs');
const {installSpecialPlaces}=await import('../../js/interior/special/index.js');
const {interactions}=await import('../../js/gamehooks.js');
const {specialPlaces}=await import('../../js/interior/special/places.js');
const {stallSlots,stationPoints,cellById}=await import('../../js/interior/special/layout.js');
const {GAME_DAY_S,V2_CLOCK_EPOCH_MS}=await import('../../js/shared/v2/clock.js');
const eventsTable=JSON.parse(fs.readFileSync(new URL('../../content/v2/events.json',import.meta.url)));
const shopsTable=JSON.parse(fs.readFileSync(new URL('../../content/v2/shops.json',import.meta.url)));
class Target{
  constructor(){this.listeners=new Map();}
  addEventListener(name,fn){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name).add(fn);}
  removeEventListener(name,fn){this.listeners.get(name)?.delete(fn);}
  dispatchEvent(event){for(const fn of [...(this.listeners.get(event.type)??[])])fn(event);return true;}
  listenerCount(){return [...this.listeners.values()].reduce((n,a)=>n+a.size,0);}
}
class Element extends Target{
  constructor(tag){super();this.tagName=tag;this.children=[];this.parentNode=null;this.dataset={};this.style={};this.textContent='';this.className='';this.width=0;this.height=0;}
  append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
  replaceChildren(...nodes){for(const n of this.children)n.parentNode=null;this.children=[];this.append(...nodes);}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}
  setAttribute(name,value){this[name]=String(value);}
  closest(){return null;}
  getContext(){return new Proxy({},{get:(_,key)=>key==='measureText'?text=>({width:text.length*10}):key.startsWith('create')?()=>({addColorStop(){}}):()=>{}});}
}
function host(){
  const old={window:globalThis.window,document:globalThis.document,CustomEvent:globalThis.CustomEvent,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval,fetch:globalThis.fetch};
  const win=new Target(),doc=new Target(),head=new Element('head'),body=new Element('body');doc.head=head;doc.body=body;doc.documentElement={lang:'vi'};doc.createElement=tag=>new Element(tag);
  doc.querySelector=s=>s==='link[data-g23-special]'?head.children.find(c=>c.dataset.g23Special==='1'):null;
  globalThis.document=doc;globalThis.window=win;globalThis.CustomEvent=win.CustomEvent=class{constructor(type,{detail}){this.type=type;this.detail=detail;}};
  const timers=new Map();let serial=0;globalThis.setInterval=(fn,delay)=>{timers.set(++serial,{fn,delay});return serial;};globalThis.clearInterval=id=>timers.delete(id);
  let now=Math.floor(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3),adapter=null;
  const calls=[],phone=[],toasts=[],stations=[];win.addEventListener('hp3d:v2:station',e=>stations.push(e.detail));
  const game={tier:1,pState:{pos:{x:0,y:0,z:0},mounted:true},ui:{toast:x=>toasts.push(x)},releaseKeys:()=>calls.push('release'),dismountNow:()=>{game.pState.mounted=false;calls.push('dismount');},
    interior:{get active(){return !!adapter;},transition:async fn=>{calls.push('transition');return fn();},adopt:value=>{calls.push(value?'adopt':'adopt(null)');adapter=value;}}};
  const options={enabled:true,now:()=>now,eventsTable,shopsTable,openPhone:(...args)=>phone.push(args)};
  let controller;const install=extra=>(controller=installSpecialPlaces(game,{...options,...extra}));
  const render=()=>adapter?.render({toneMapping:0,toneMappingExposure:1,getSize:v=>v.set(640,360),setRenderTarget(){},render(){}});
  const restore=async()=>{controller?.dispose();await Promise.resolve();for(const [key,value]of Object.entries(old))globalThis[key]=value;};
  return {game,options,install,calls,phone,toasts,stations,win,doc,timers,body,render,restore,advance:ms=>now+=ms,get adapter(){return adapter;}};
}
test('controller static boundary and disabled imports register no provider or listeners',()=>{
  const source=fs.readFileSync(new URL('../../js/interior/special/index.js',import.meta.url),'utf8');
  for(const line of source.split('\n').filter(l=>/^import /.test(l)))assert.doesNotMatch(line,/three|layout\.js|data_|kit\.js|chosat\.js|nhahat\.js|phone/);
  assert.equal(installSpecialPlaces(null,{enabled:false}),null);assert.equal(interactions(specialPlaces()[0].door).some(a=>a.kind==='special-door'),false);
  assert.doesNotMatch(source,/\/v1\/|ledger\(|\.command\(|\.transact\(|wallet\.|counter_start|state\(\)/);
});
test('world prompts, fade/adopt, dismount, re-entry and complete listener/timer teardown',async()=>{
  const h=host();let controller;try{
    controller=h.install();const d=controller.places[0].door;
    assert.equal(interactions(d).filter(a=>a.kind==='special-door').length,1);assert.match(interactions(d).find(a=>a.kind==='special-door').label,/Vào chợ Sắt/);
    assert.equal(interactions({x:d.x+4.01,z:d.z}).filter(a=>a.kind==='special-door').length,0);
    h.doc.documentElement.lang='en';assert.match(interactions(d).find(a=>a.kind==='special-door').label,/Enter Chợ Sắt/);h.doc.documentElement.lang='vi';
    const entering=controller.enter('cho_sat_hall');assert.equal(await controller.enter('nha_hat_lobby'),false);assert.equal(await entering,true);
    assert.equal(controller.active,true);assert.ok(h.calls.indexOf('transition')<h.calls.indexOf('adopt'));assert.equal(h.game.pState.mounted,false);assert.equal(typeof h.adapter.render,'function');assert.equal(typeof h.adapter.leave,'function');assert.equal(h.body.children.length,1);
    assert.deepEqual(interactions(d).filter(a=>a.kind==='special-door'),[]);assert.ok(h.win.listenerCount()>1);h.render();
    const exitStart=h.calls.length;await controller.leave();assert.equal(h.calls.slice(exitStart).filter(x=>x==='transition').length,1);assert.ok(h.calls.indexOf('adopt(null)',exitStart)>h.calls.indexOf('transition',exitStart));assert.equal(h.body.children.length,0);assert.equal(h.timers.size,0);assert.equal(h.win.listenerCount(),1);assert.equal(controller.active,false);
    assert.equal(await controller.enter('cho_sat_hall'),true);await h.adapter.leave();controller.dispose();assert.deepEqual(interactions(d).filter(a=>a.kind==='special-door'),[]);
  }finally{await h.restore();}
});
test('mapped rental/own station/manage/other browse and unmapped decoration use only G8 phone or local notification',async()=>{
  const h=host();try{const c=h.install();await c.enter('cho_sat_hall');const slot=stallSlots()[0],lotId='lot.k3.chosat_001';
    assert.equal(c.setPosition(slot.customer),true);assert.ok(c.actions().some(a=>a.id==='rent:'+slot.slotId));await c.act('rent:'+slot.slotId);assert.deepEqual(h.phone,[['shop4',{lotId,kind:'stall',from:'cho_sat_hall'}]]);
    c.setLotStates(new Map([[lotId,{holder:'me',open:true,tempClosed:false,name:'Anh Nam'}]]));c.setPosition(slot.owner);await c.act('sell:'+slot.slotId);
    assert.deepEqual(h.stations,[{place:'cho_sat_hall',station:'ban_hang_cho',slotId:slot.slotId,lotId}]);assert.equal(c.snapshot.stats.stalls[slot.slotId],'open');
    await c.act('manage:'+slot.slotId);assert.deepEqual(h.phone.at(-1),['shop4',{lotId}]);
    c.setLotStates({[lotId]:{holder:'other',open:true,tempClosed:false}});c.setPosition(slot.customer);assert.ok(c.actions().some(a=>a.text==='Xem hàng'));await c.act('browse:'+slot.slotId);assert.equal(h.phone.length,2);assert.equal(h.stations.length,1);await c.leave();c.dispose();
    const d=h.install({shopsTable:{lots:[]}});await d.enter('cho_sat_hall');d.setPosition(slot.customer);await d.act('rent:'+slot.slotId);assert.equal(h.toasts.at(-1),'Sạp này chưa cho thuê');assert.equal(h.phone.length,2);
  }finally{await h.restore();}
});
test('theatre lobby/hall, performer event, timetable without sale, photo, seat and collision',async()=>{
  const h=host();try{const c=h.install();await c.enter('nha_hat_stage');assert.equal(c.snapshot.cell,'nhahat_sanh');
    c.setPosition(cellById('nhahat_sanh').pointsOut.find(p=>p.id==='ticket'));await c.act('ticket');assert.equal(h.phone.length,0);assert.equal(h.stations.length,0);assert.ok(h.body.children[0].children.some(n=>n.className==='g23Schedule'));
    c.setPosition(cellById('nhahat_sanh').pointsOut.find(p=>p.id==='photo'));await c.act('photo');assert.deepEqual(h.stations.at(-1),{place:'nha_hat_lobby',station:'chup_anh'});
    c.setPosition({x:6.5,z:9.7});const bench=c.actions().find(a=>a.id.startsWith('bench:'));assert.ok(bench);await c.act(bench.id);assert.equal(c.snapshot.player.seatY,.48);c.step(1,0,.1);assert.equal(c.snapshot.player.seatId,undefined);
    c.setPosition(cellById('nhahat_sanh').pointsOut.find(p=>p.id==='hall'));await c.act('hall');assert.equal(c.snapshot.cell,'nhahat_khan_phong');
    assert.ok(h.timers.size===1);assert.ok([...h.timers.values()].every(t=>t.delay>=GAME_DAY_S*1000/1440));
    c.setShowStateOverride({state:'show',eventId:'k1.4.0'});const mark=stationPoints('nghe_si')[0];c.setPosition(mark);await c.act(mark.markId);assert.deepEqual(h.stations.at(-1),{place:'nha_hat_stage',station:'nghe_si',markId:'mark1',showState:'show',eventId:'k1.4.0'});
    h.render();h.advance(1250);h.render();assert.equal(c.snapshot.stats.curtain,.5);h.advance(1250);h.render();assert.equal(c.snapshot.stats.curtain,1);
    c.setShowStateOverride('idle');await c.act(mark.markId);assert.equal(h.stations.at(-1).eventId,null);
    c.setShowStateOverride({state:'preshow',eventId:'k1.4.0'});await c.act(mark.markId);assert.equal(h.stations.at(-1).eventId,null);
    c.setPosition({x:4.15,z:11});const seat=c.actions().find(a=>a.id.startsWith('seat:'));assert.ok(seat);await c.act(seat.id);assert.equal(c.snapshot.player.seatId,'LA1');assert.equal(c.snapshot.player.seatY,.46);c.step(0,-1,.1);assert.equal(c.snapshot.player.seatId,undefined);
    c.setPosition({x:11,z:7.85});const before=c.snapshot.player.z;for(let i=0;i<20;i++)c.step(0,-1,.1);assert.ok(c.snapshot.player.z>=7.5);assert.ok(c.snapshot.player.z<=before);
    await c.leave();assert.equal(h.timers.size,0);assert.equal(h.body.children.length,0);
  }finally{await h.restore();}
});
test('one lazy same-origin event load, failure becomes idle, and leaving during import/fade stays closed',async()=>{
  const h=host();let fetches=0;try{
    globalThis.fetch=async url=>{fetches++;assert.equal(url.pathname.endsWith('/content/v2/events.json'),true);throw Error('offline');};
    const c=h.install({eventsTable:undefined});assert.equal(fetches,0);await c.enter('cho_sat_hall');assert.equal(fetches,0);await c.leave();await c.enter('nha_hat_lobby');await new Promise(resolve=>setImmediate(resolve));assert.equal(fetches,1);assert.equal(c.snapshot.show.state,'idle');await c.leave();await c.enter('nha_hat_lobby');await new Promise(resolve=>setImmediate(resolve));assert.equal(fetches,1);assert.deepEqual(h.toasts,[]);
    await c.leave();let release;h.game.interior.transition=fn=>new Promise(r=>release=()=>r(fn()));const entering=c.enter('cho_sat_hall');await new Promise(resolve=>setImmediate(resolve));await c.leave();release();assert.equal(await entering,false);assert.equal(c.active,false);assert.equal(h.body.children.length,0);
  }finally{await h.restore();}
});
test('compact touch HUD keeps primary E action and releases held movement on pointer cancellation',async()=>{
  const h=host(),descend=n=>[n,...n.children.flatMap(descend)];h.win.navigator={maxTouchPoints:1};
  try{const c=h.install();await c.enter('cho_sat_hall');const panel=h.body.children[0];assert.equal(panel.dataset.touch,'1');
    const nodes=()=>descend(panel),moves=nodes().filter(n=>n.className.includes('g23Move ')||n.className.endsWith('g23Move'));assert.equal(moves.length,4);
    c.setPosition(stallSlots()[0].customer);assert.equal(nodes().find(n=>n.className.includes('g23Primary')).textContent,'E · Thuê sạp');
    const right=moves.find(n=>n.dataset.direction==='ArrowRight');h.render();right.dispatchEvent({type:'pointerdown',pointerId:1,preventDefault(){}});const x=c.snapshot.player.x;h.advance(100);h.render();assert.ok(c.snapshot.player.x>x);
    right.dispatchEvent({type:'pointercancel'});const stopped=c.snapshot.player.x;h.advance(100);h.render();assert.equal(c.snapshot.player.x,stopped);
    c.setLotStates({'lot.k3.chosat_001':{holder:'me',open:true}});c.setPosition(stallSlots()[0].owner);
    assert.equal(nodes().find(n=>n.className.includes('g23Primary')).textContent,'E · Bán hàng');assert.ok(nodes().some(n=>n.textContent==='E · Quản lý sạp'));
    h.win.dispatchEvent({type:'keydown',key:'e',preventDefault(){},stopImmediatePropagation(){}});assert.equal(h.stations.at(-1).station,'ban_hang_cho');
    await c.leave();assert.equal(h.body.children.length,0);assert.equal(h.win.listenerCount(),1);
  }finally{await h.restore();}
});

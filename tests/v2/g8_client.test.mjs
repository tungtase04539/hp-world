import test from 'node:test';
import assert from 'node:assert/strict';
import '../net/register.mjs';
import {makeDocument,makeStorage} from '../net/dom_stub.mjs';
import {loadTables} from './harness.mjs';
const {mount,prepareShop4,shop4Sign,SHOP4_TEXT}=await import('../../js/phone/shop4.js');
const {mountQueue}=await import('../../js/phone/shop4_queue.js');
const {createShop4Scene,SHOP4_TEMPLATES}=await import('../../js/interior/shop4.js');
const {init}=await import('../../js/v2/registry.js');
const {v2InteriorPlaces,interiorPlaces,ROOM_BUDGETS}=await import('../../js/shared/interior.js');
const {SHOP_TYPE_META}=await import('../../js/shared/v2/shop_sim.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const tables={...loadTables(),...loadTables(undefined,['places'])};
function dom(){globalThis.document=makeDocument();const create=document.createElement;document.createElement=tag=>{if(tag!=='canvas')return create(tag);const drawnText=[],context={fillRect(){},fillText(text){drawnText.push(text);}};return {width:0,height:0,drawnText,getContext:()=>context};};globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};const host=document.createElement('div');document.body.append(host);return host;}
function state(){return {ok:true,solo:true,wallet:500000,level:1,places:[],available:tables.shops.lots.slice(0,2),queues:{k1:0},offers:[],notices:[],catalog:tables.shops,serverNow:Date.now()};}
const buttons=host=>host.querySelectorAll('button');
test('G8 phone: flag guard, VI/EN management actions, no late mount or account change command',async()=>{
 const host=dom(),game={},calls=[];
 init({v2:{search:''}});mount(host,{game},{api:{state(){throw Error('flag off touched API');}}});assert.equal(host.children.length,0);
 init({v2:{search:'?v2=1'}});
 let current=true;
 const api={tables,account:'fixture',current:()=>current,state:async()=>state(),command:async body=>{calls.push(body);return {ok:true};}};
 const off=mount(host,{game,lang:'vi'},{api});await tick();await tick();
 assert.match(host.textContent,/Ví: 500\.000 đ/);assert.match(host.textContent,/Mua xe đẩy/);assert.match(host.textContent,/Chợ Sắt/);
 await buttons(host).find(b=>b.textContent.startsWith('Mua xe đẩy')).onclick();assert.equal(calls[0].kind,'buy_cart');
 await buttons(host).find(b=>b.textContent==='Hàng chờ').onclick();assert.match(host.textContent,/Chơi một mình: không cần xếp hàng/);
 current=false;off();assert.equal(host.children.length,0);
 const en=mount(host,{game,lang:'en'},{api:{...api,current:()=>true}});await tick();await tick();assert.match(host.textContent,/Buy cart/);assert.match(host.textContent,/Wallet/);en();
 let resolve;const delayed=new Promise(r=>resolve=r);const late=mount(host,{game},{api:{...api,state:()=>delayed}});await tick();late();resolve(state());await tick();assert.equal(host.children.length,0);
 const stale=mount(host,{game},{api:{...api,current:()=>current}});await tick();stale();assert.equal(calls.length,1);
 assert.equal(shop4Sign('Cà phê','Linh'),'Cà phê · Linh');
 assert.deepEqual(Object.keys(SHOP4_TEXT.vi).sort(),Object.keys(SHOP4_TEXT.en).sort());
});
test('G8 queue screen: real position, zone choice and offer commands with server-relative countdown',async()=>{
 const host=dom(),sent=[],view={...state(),solo:false,queues:{k1:2,k2:0},offers:[{lotId:'lot.k1.fixture_front',zone:'k1',expiresAt:Date.now()+3*86400000}]};
 const off=mountQueue(host,{state:view,lang:'en',zones:tables.places.zones,send:(kind,args)=>sent.push({kind,...args}),onBack(){}});
 assert.match(host.textContent,/Position: 2/);assert.match(host.textContent,/Time left: [23]d/);
 buttons(host).find(b=>b.textContent==='Leave queue').onclick();buttons(host).find(b=>b.textContent==='Join queue').onclick();buttons(host).find(b=>b.textContent==='Accept purchase').onclick();buttons(host).find(b=>b.textContent==='Decline').onclick();
 assert.deepEqual(sent,[{kind:'queue_leave',zone:'k1'},{kind:'queue_join',zone:'k2'},{kind:'offer_accept',lotId:'lot.k1.fixture_front',hold:'buy'},{kind:'offer_decline',lotId:'lot.k1.fixture_front'}]);off();assert.equal(host.children.length,0);
});
test('G8 phone keeps an uncertain transaction requestId until retry succeeds',async()=>{
 const host=dom(),sent=[];init({v2:{search:'?v2=1'}});
 const api={tables,account:'solo',state:()=>state(),command:async body=>{sent.push(body);if(sent.length===1)throw Error('network');return {ok:true};}};
 const off=mount(host,{game:{}},{api});await tick();await tick();
 await buttons(host).find(b=>b.textContent.startsWith('Mua xe đẩy')).onclick();
 await buttons(host).find(b=>b.textContent==='Thử lại giao dịch đang chờ').onclick();
 assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);off();
});
test('G8 ten grey-box templates obey every tier budget and dispose owned resources once',()=>{
 dom();
 assert.equal(Object.keys(SHOP4_TEMPLATES).length,10);
 for(const shopType of Object.keys(SHOP_TYPE_META))for(const tier of [0,1,2,3]){
  let hour=12;const view=createShop4Scene({shopType,gameHour:()=>hour},tier);assert.ok(view.counts.calls<=ROOM_BUDGETS[tier].calls);assert.ok(view.counts.triangles<=ROOM_BUDGETS[tier].triangles);
  const actors=view.scene.children.filter(child=>child.isInstancedMesh).at(-1);view.update({people:[{x:1,z:2},{x:3,z:4}]});assert.equal(actors.count,6);
  view.update({people:Array.from({length:16},(_,i)=>({x:i,z:7}))});assert.equal(actors.count,48);
  for(hour of [0,6,12,18,21]){
   view.render({getSize:target=>target.set(844,390),setRenderTarget(){},render(){}});
   const meshes=view.scene.children.filter(child=>child.isMesh),calls=meshes.filter(mesh=>!mesh.isInstancedMesh||mesh.count>0).length;
   const triangles=meshes.reduce((n,mesh)=>n+(mesh.geometry.index.count/3)*(mesh.isInstancedMesh?mesh.count:1),0);
   assert.equal(calls,view.counts.calls);assert.equal(triangles,view.counts.triangles);
   assert.ok(calls<=ROOM_BUDGETS[tier].calls);assert.ok(triangles<=ROOM_BUDGETS[tier].triangles);
   const lamps=meshes.filter(mesh=>mesh.material.emissiveIntensity>0&&mesh.material.emissive.getHex()!==0);
   assert.equal(lamps.length,1);assert.equal(lamps[0].count,1);
  }
  let disposed=0;actors.geometry.addEventListener('dispose',()=>disposed++);view.dispose();view.dispose();assert.equal(disposed,1);assert.equal(view.scene.children.length,0);
 }
});
test('G8 room follows the live game clock with tungsten light, darker surfaces and one lamp',()=>{
 dom();let hour=12;const view=createShop4Scene({shopType:'tra_da',gameHour:()=>hour});
 const renderer={getSize:target=>target.set(844,390),setRenderTarget(){},render(){}};
 const lights=view.scene.children.filter(child=>child.isLight),floor=view.scene.getObjectByName('shop4-floor'),walls=view.scene.getObjectByName('shop4-walls'),lamp=view.scene.getObjectByName('shop4-lamp');
 view.render(renderer);const day={lights:lights.map(light=>({color:light.color.clone(),intensity:light.intensity})),floor:floor.material.color.clone(),walls:walls.material.color.clone(),lamp:lamp.material.emissiveIntensity};
 hour=21;view.render(renderer);
 for(const [i,light]of lights.entries()){assert.ok(light.color.r/light.color.b>day.lights[i].color.r/day.lights[i].color.b);assert.ok(light.intensity<day.lights[i].intensity);}
 const luminance=color=>color.r*.2126+color.g*.7152+color.b*.0722;
 assert.ok(luminance(floor.material.color)<luminance(day.floor));assert.ok(luminance(walls.material.color)<luminance(day.walls));assert.ok(lamp.material.emissiveIntensity>day.lamp);
 hour=12;view.render(renderer);assert.ok(floor.material.color.equals(day.floor));assert.ok(walls.material.color.equals(day.walls));
 view.dispose();
});
test('G8 tea stall tag and door match the VI/EN phone card title, with counter actions grouped',async()=>{
 for(const lang of ['vi','en']){
  const host=dom(),id='lot.k3.chosat_001',holder={id,holder:'solo',kind:'stall',shopType:'tra_da',open:true};let places=[],entered;
  init({v2:{search:'?v2=1'}});
  const game={net:{hudIdentity:()=>({playerName:'Linh#1234'})},shop4Geometry:{lotDoor:()=>({x:12,z:34})},interior:{setShop4Places:next=>{places=next;},enter:place=>{entered=place;}},dayNight:{frozen:true,hours:21}};
  const off=mount(host,{game,lang},{api:{tables,account:'solo',state:()=>({...state(),places:[holder]}),command:()=>({ok:true})}});
  try{
   await tick();await tick();const title=host.querySelector('h3').textContent;
   assert.equal(title,shop4Sign(tables.shops.types.find(type=>type.id==='tra_da').name[lang],'Linh#1234'));assert.equal(places[0].label,title);
   const counter=buttons(host).find(b=>b.textContent===SHOP4_TEXT[lang].counter);assert.ok(counter.parentNode.classList.contains('shop4-actions'));
   await buttons(host).find(b=>b.textContent===SHOP4_TEXT[lang].enter).onclick();assert.equal(entered.label,title);
   assert.equal(entered.gameHour(),21);
   const view=createShop4Scene(entered);try{const sign=view.scene.getObjectByName('shop4-sign');assert.deepEqual(sign.material.map.image.drawnText,[title]);}finally{view.dispose();}
  }finally{off();}
 }
});
test('G8 prefetched room replaces a stale street tag when entry supplies the current shop title',()=>{
 dom();const view=createShop4Scene({shopType:'tra_da',sign:'Cà phê vỉa hè · chợ Sắt'}),counts={...view.counts};
 try{
  const title=shop4Sign('Trà đá','Linh');view.update({place:{shopType:'tra_da',sign:title,gameHour:()=>21},people:[]});
  assert.deepEqual(view.scene.getObjectByName('shop4-sign').material.map.image.drawnText,['Cà phê vỉa hè · chợ Sắt',title]);assert.deepEqual(view.counts,counts);
 }finally{view.dispose();}
});
test('G8 additive interior reader requires open ownership and injected door; old places stay identical',()=>{
 const before=structuredClone(interiorPlaces()),id=tables.shops.lots[0].id,holder={id,holder:'solo',kind:'stall',shopType:'tra_da',open:true};
 assert.deepEqual(v2InteriorPlaces(tables,{holders:[holder]}),[]);
 const places=v2InteriorPlaces(tables,{holders:[holder],lotDoor:()=>({x:12,z:34})});assert.equal(places[0].id,'shop4:'+id);assert.equal(places[0].x,12);
 assert.deepEqual(v2InteriorPlaces(tables,{holders:[{...holder,open:false}],lotDoor:()=>({x:12,z:34})}),[]);assert.deepEqual(interiorPlaces(),before);
});
test('G8 actual boot registry module registers the solo adapter and shares G20 wallet/store',async()=>{
 dom();globalThis.localStorage=makeStorage();const saved=globalThis.fetch,search=location.search;location.search='?v2=1';
 const v2=await import('../../js/v2/registry.js'),game={v2,pState:{pos:{x:0,z:0}}};
 const fs=await import('node:fs');
 globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(url,'utf8'))});
 try{
  const api=await prepareShop4({game,solo:true});assert.equal(api.account,'solo');assert.equal(game.shop4,api.adapter);assert.equal(v2.init(game).solo('shop4').store,api.adapter.store);
  assert.equal(api.state().solo,true);assert.equal(await prepareShop4({game,solo:true}),api);
 }finally{globalThis.fetch=saved;location.search=search;delete globalThis.localStorage;}
});

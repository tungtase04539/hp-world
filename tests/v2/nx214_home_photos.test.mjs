import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as m from '../../js/shared/home.js';
import * as phone from '../../js/phone/house.js';
import * as registries from '../../js/v2/registry.js';
import * as homes from '../../js/v2/solo/home.js';
import * as wallets from '../../js/v2/solo/wallet.js';
import {createMemorySoloStore,loadTables,seededRandom} from './harness.mjs';
import {createTestDocument,turn,deferred} from '../../tools/qa/i1d_test_support.mjs';

const furniture=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'));
const tables={...loadTables(),furniture},houses=tables.houses;
const ids=Array.from({length:20},(_,i)=>`aabbccdd-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
const owns=Object.fromEntries(furniture.rows.map(r=>[r.id,200]));
const wall=(item='khung_treo_s',u=1,photoId)=>({item,wall:'B',u,y:1,...(photoId===undefined?{}:{photoId})});
const table={item:'home_table',x:1,z:2,rotation:0};
const surface=(item='khung_ban_go',photoId)=>({item,host:0,slot:0,...(photoId===undefined?{}:{photoId})});
const valid=(layout,houseId='apartment',qty=owns)=>m.validLayoutV2(houses,furniture,houseId,layout,qty);

test('NX214 exports version and recognizes exactly the eight photo items, excluding art and calendars',()=>{
  assert.equal(m.HOME_PHOTO_VERSION,1);
  assert.equal(typeof m.isHomePhotoItem,'function');
  assert.deepEqual(furniture.rows.filter(m.isHomePhotoItem).map(r=>r.id),[
    'khung_ban_go','khung_ban_den','khung_treo_s','khung_treo_m','khung_treo_l','khung_vang_co','khung_tre','bang_ghim_anh',
  ]);
  for(const item of [null,undefined,{},[],{category:'khung_anh',flags:{photo:0}},...furniture.rows.filter(r=>r.category!=='khung_anh')])assert.equal(m.isHomePhotoItem(item),false);
});

test('NX214 every authored wall/surface photo frame accepts one optional binding, including the first pinboard photo',()=>{
  for(const item of furniture.rows.filter(r=>r.category==='khung_anh')){
    const layout=item.mount==='surface'?[table,surface(item.id,ids[0])]:[wall(item.id,1,ids[0])];
    assert.equal(valid(layout,'townhouse'),true,item.id);
    assert.equal(valid(layout.map(({photoId,...p})=>p),'townhouse'),true,item.id+' without a photo');
  }
  assert.equal(furniture.rows.find(r=>r.id==='bang_ghim_anh').parts.filter(p=>p.photo).length,4);
  assert.equal(valid([wall('bang_ghim_anh',1,ids[0]),wall('khung_treo_s',3.5,ids[1]),wall('khung_treo_s',4.5,ids[2])]),true);
});

test('NX214 UUID must be lowercase and exact, with no duplicate across wall/surface or cells',()=>{
  assert.equal(valid([table,wall('khung_treo_s',1,ids[0]),surface('khung_ban_go',ids[1])]),true);
  for(const photoId of ['',null,1,{},[],ids[0].toUpperCase(),ids[0]+'\n',ids[0]+'x',ids[0].slice(1),'g'+ids[0].slice(1)])assert.equal(valid([wall('khung_treo_s',1,photoId)]),false,JSON.stringify(photoId));
  assert.equal(valid([{...wall(),photoId:undefined}]),false);
  assert.equal(valid([table,wall('khung_treo_s',1,ids[0]),surface('khung_ban_go',ids[0])]),false);
  assert.equal(valid([{...wall('khung_treo_s',1,ids[0]),cell:'nhapho_t1'},{...wall('khung_treo_s',1,ids[0]),cell:'nhapho_t2'}],'townhouse'),false);
  assert.equal(valid([{...wall('khung_treo_s',1,ids[0]),extra:true}]),false);
});

test('NX214 bindings are rejected on paintings, calendar, and every non-photo placement kind',()=>{
  for(const item of ['tranh_phong_canh','tranh_hoa_phuong','lich_treo']){
    assert.equal(valid([wall(item)]),true,item+' remains a valid decoration');
    assert.equal(valid([wall(item,1,ids[0])]),false,item);
  }
  for(const p of [table,{item:'den_tha_den',ceiling:'c1'},{item:'san_go',room:'main'}]){
    assert.equal(valid([p]),true,p.item+' placement is otherwise valid');
    assert.equal(valid([{...p,photoId:ids[0]}]),false,p.item);
  }
  assert.equal(valid([table,{item:'am_sieu_toc',host:0,slot:0}]),true);
  assert.equal(valid([table,{item:'am_sieu_toc',host:0,slot:0,photoId:ids[0]}]),false);
  const synthetic={...furniture,rows:[...furniture.rows,{...furniture.rows.find(r=>r.id==='home_chair'),category:'khung_anh',flags:{photo:1}}].slice(1)};
  assert.equal(m.validLayoutV2(houses,synthetic,'apartment',[{item:'home_chair',x:1,z:1,rotation:0,photoId:ids[0]}],owns),false,'even a floor photo item cannot bind');
});

test('NX214 room/apartment/townhouse photo caps keep counting empty frames, paintings, and all four pins',()=>{
  assert.deepEqual(houses.rows.map(r=>r.photos),[0,0,6,12]);
  for(const withPhoto of [false,true]){
    const p=surface('khung_ban_go',withPhoto?ids[0]:undefined);
    assert.equal(valid([table,p],'room'),false);
    const layout=[.5,1,1.5,3.5,4,4.5,5].map((u,i)=>wall('khung_treo_s',u,withPhoto?ids[i]:undefined));
    assert.equal(valid(layout.slice(0,6)),true);assert.equal(valid(layout),false);
    const board=[wall('bang_ghim_anh',1,withPhoto?ids[0]:undefined),wall('bang_ghim_anh',4,withPhoto?ids[1]:undefined)];
    assert.equal(valid(board),false);assert.equal(valid(board,'townhouse'),true);
  }
  const mixed=[wall('bang_ghim_anh',1,ids[0]),wall('tranh_hoa_phuong',4),wall('khung_treo_s',5,ids[1]),wall('khung_treo_s',6,ids[2])];
  assert.equal(valid(mixed.slice(0,3)),true);assert.equal(valid(mixed),false);
});

test('NX214 hungPhotoIds is pure, ordered, unique, limited to valid photo bindings and safe on bad input',()=>{
  assert.equal(typeof m.hungPhotoIds,'function');
  const layout=[wall('khung_treo_s',1,ids[2]),table,surface('khung_ban_go',ids[0]),wall('khung_treo_s',2,ids[2]),wall('tranh_phong_canh',3,ids[1]),wall('khung_treo_s',4,ids[1].toUpperCase()),wall(),null];
  const before=structuredClone(layout),tableBefore=JSON.stringify(furniture);
  assert.deepEqual(m.hungPhotoIds(furniture,layout),[ids[2],ids[0]]);
  assert.deepEqual(layout,before);assert.equal(JSON.stringify(furniture),tableBefore);
  for(const bad of [null,undefined,{},'layout',1])assert.deepEqual(m.hungPhotoIds(furniture,bad),[]);
  for(const bad of [null,undefined,{},[],{rows:{}}])assert.deepEqual(m.hungPhotoIds(bad,layout),[]);
  assert.deepEqual(m.hungPhotoIds(furniture,[{item:'unknown',photoId:ids[0]},{...table,photoId:ids[1]}]),[]);
});

// The photo-free admission oracle below is frozen from f0f47516e1ff2abe7b1259c07a04af97edda6f7e.
// It deliberately retains the old exact key sets. Geometry helpers are unchanged.
const {homeCell,homeItemBounds}=m;
const snapped = (n, step) => Number.isFinite(n) && Math.abs(n / step - Math.round(n / step)) < 1e-7;
const rectangleOverlap = (a, b, gap = 0) => a[0] < b[2] + gap - 1e-7 && a[2] + gap > b[0] + 1e-7 &&
  a[1] < b[3] + gap - 1e-7 && a[3] + gap > b[1] + 1e-7;
const keysAre = (p, keys) => Object.keys(p).filter(k => k !== 'cell').sort().join(',') === keys.sort().join(',');
const surfaceCount = item => (item.flags.surface ?? []).reduce((n, s) => n + s.slots, 0);

const photoFreeOracle = Object.freeze((houses, furnitureTable, houseId, layout, ownedQty) => {
  try {
    const level = houses.rows.find(r => r.id === houseId), rank = houses.rows.findIndex(r => r.id === houseId);
    if (!level || !Array.isArray(layout) || !ownedQty || typeof ownedQty !== 'object') return false;
    let slots = 0, photos = 0, cabinet = 0;
    const used = new Map(), occupied = new Set(), walls = [], mounts = new Set();
    for (const p of layout) {
      if (!p || typeof p !== 'object') return false;
      const item = furnitureTable.rows.find(r => r.id === p.item), cell = homeCell(furnitureTable, houseId, p.cell);
      if (!item || !cell || houses.rows.findIndex(r => r.id === item.minHome) > rank) return false;
      const qty = (used.get(item.id) ?? 0) + 1; used.set(item.id, qty);
      if (!Number.isSafeInteger(ownedQty[item.id]) || qty > ownedQty[item.id]) return false;
      slots += item.mount !== 'finish' ? 1 : 0;
      photos += item.flags.photo ?? 0;
      cabinet += Array.isArray(item.flags.displaySlots) ? item.flags.displaySlots.length : item.flags.displaySlots ?? item.flags.display ?? 0;
      if (slots > level.slots || photos > level.photos || cabinet > level.cabinet) return false;
      if (item.mount === 'floor') {
        if (!keysAre(p, ['item','x','z','rotation']) || ![p.x,p.z,p.rotation].every(Number.isInteger) || p.rotation < 0 || p.rotation > 3 || !cell.grid) return false;
        const w = p.rotation % 2 ? item.footprint.d : item.footprint.w, d = p.rotation % 2 ? item.footprint.w : item.footprint.d, g = cell.grid;
        if (p.x < g.x || p.z < g.z || p.x + w > g.x + g.w || p.z + d > g.z + g.d) return false;
        for (let x = p.x; x < p.x + w; x++) for (let z = p.z; z < p.z + d; z++) {
          const key = `${cell.id}:${x},${z}`;
          if (occupied.has(key) || cell.reserved?.some(([a,b]) => a === x && b === z)) return false;
          occupied.add(key);
        }
        // D3 partitions are fixed geometry; keep door gaps and walls clear.
        if (cell.rects.some(r => r.prop === 'partition' && rectangleOverlap([p.x,p.z,p.x+w,p.z+d], [r.x,r.z,r.x+r.w,r.z+r.d]))) return false;
      } else if (item.mount === 'wall') {
        if (!keysAre(p, ['item','wall','u','y']) || !snapped(p.u, .5) || !snapped(p.y, .1)) return false;
        const b = homeItemBounds(item), band = item.category === 'cua_so' ? 'slot:cua_so' : 'slot:wall';
        // D3 windows replace an existing opening at its exact authored size.
        // The snapped selector lies inside it; its min corner need not be on the half-metre grid.
        const opening=band==='slot:cua_so'?cell.walls.find(([,kind,wall,u0,u1,y0,y1])=>kind===band&&wall===p.wall&&p.u>=u0&&p.u<u1&&p.y>=y0&&p.y<y1):null;
        const rect = opening?[opening[3],opening[5],opening[4],opening[6]]:[p.u, p.y, p.u + b.w, p.y + b.h];
        if (!cell.walls.some(([,kind,wall,u0,u1,y0,y1]) => kind === band && wall === p.wall && rect[0] >= u0 - 1e-7 && rect[2] <= u1 + 1e-7 && rect[1] >= y0 - 1e-7 && rect[3] <= y1 + 1e-7)) return false;
        if (walls.some(w => w.cell === cell.id && w.wall === p.wall && rectangleOverlap(rect, w.rect, .1))) return false;
        if (cell.walls.some(([,kind,wall,u0,u1,y0,y1,o]) => wall === p.wall && (o.opening || kind === 'slot:cua_so' && band !== kind) && rectangleOverlap(rect,[u0,y0,u1,y1]))) return false;
        walls.push({cell:cell.id, wall:p.wall, rect});
      } else if (item.mount === 'surface') {
        if (!keysAre(p, ['item','host','slot']) || !Number.isInteger(p.host) || !Number.isInteger(p.slot) || p.host < 0 || p.slot < 0) return false;
        const host = layout[p.host], hostItem = furnitureTable.rows.find(r => r.id === host?.item);
        if (!hostItem || !['floor','wall'].includes(hostItem.mount) || p.host === layout.indexOf(p) ||
          homeCell(furnitureTable, houseId, host.cell)?.id !== cell.id || p.slot >= surfaceCount(hostItem)) return false;
        const key = `${cell.id}:surface:${p.host}:${p.slot}`;
        if (mounts.has(key)) return false; mounts.add(key);
      } else if (item.mount === 'ceiling') {
        if (!keysAre(p, ['item','ceiling']) || !cell.ceiling.some(([id,kind]) => id === p.ceiling && kind === 'slot:ceiling')) return false;
        const key = `${cell.id}:ceiling:${p.ceiling}`;
        if (mounts.has(key)) return false; mounts.add(key);
      } else if (item.mount === 'finish') {
        const rooms = cell.rooms?.map(r => r.id) ?? [cell.room ?? 'main'];
        if (!keysAre(p, ['item','room']) || !rooms.includes(p.room) || cell.open && item.flags.finish === 'wall') return false;
        const key = `${cell.id}:finish:${p.room}:${item.flags.finish}`;
        if (mounts.has(key)) return false; mounts.add(key);
      } else return false;
    }
    return true;
  } catch { return false; }
});

test('NX214 property: 2500 generated photo-free layouts keep the pinned-base admission result',()=>{
  const random=seededRandom(214),kinds=['floor','wall','surface','ceiling','finish'];let accepted=0,rejected=0;
  for(let n=0;n<2500;n++){
    const houseId=houses.rows[n%houses.rows.length].id,layout=n%5===0?[]:[{...table}],qty={...owns};
    const count=Math.floor(random()*15);
    for(let j=0;j<count;j++){
      const kind=kinds[Math.floor(random()*kinds.length)],rows=furniture.rows.filter(r=>r.mount===kind),item=rows[Math.floor(random()*rows.length)];
      let p=kind==='floor'?{item:item.id,x:Math.floor(random()*14)-1,z:Math.floor(random()*12)-1,rotation:Math.floor(random()*5)}:
        kind==='wall'?{item:item.id,wall:random()<.8?'B':'L',u:Math.floor(random()*20)/2,y:.3+Math.floor(random()*20)/10}:
        kind==='surface'?{item:item.id,host:0,slot:Math.floor(random()*4)}:kind==='ceiling'?{item:item.id,ceiling:'c'+(1+Math.floor(random()*4))}:{item:item.id,room:random()<.8?'main':'unknown'};
      if(random()<.1)p.extra=1;if(random()<.15)p.cell='unknown';if(random()<.1)qty[item.id]=0;
      layout.push(p);
    }
    const expected=photoFreeOracle(houses,furniture,houseId,layout,qty);
    assert.equal(m.validLayoutV2(houses,furniture,houseId,layout,qty),expected,JSON.stringify({n,houseId,layout}));
    if(expected)accepted++;else rejected++;
  }
  assert.ok(accepted>50);assert.ok(rejected>1000);
});

const all=e=>[e,...e.children.flatMap(all)];
const byText=(root,text)=>all(root).find(e=>e.tagName==='button'&&e.textContent===text);
// This harness keeps setAttribute and dataset in separate maps.
const getPicker=root=>all(root).find(e=>e.getAttribute?.('data-home-photo-picker')!=null)??null;
async function phoneFixture(t,{online=false,lang='en',photos=ids.slice(0,3),layout=[table,wall(),{item:'khung_ban_go',host:0,slot:0,photoId:ids[1]}],albumImage,facade=true}={}){
  const doc=createTestDocument({lowercaseTags:true}),host=doc.createElement('main');doc.body.append(host);
  const previous=globalThis.document;globalThis.document=doc;t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  registries.init({v2:{search:'?v2=1'}});
  const store=createMemorySoloStore(),wallet=wallets.createSoloWallet({store,tables,now:()=>0}),adapter=homes.createSoloHome({store,wallet,tables,now:()=>0});adapter.state();
  store.tx(q=>{const s=q.get('v2home:solo:state');s.active='apartment';s.homes.push({houseId:'apartment',hold:'buy',pricePaid:0,acquiredAt:0,layout:structuredClone(layout),revision:0});s.furniture={home_table:1,khung_treo_s:2,khung_ban_go:2};q.set('v2home:solo:state',s);});
  const calls=[],imageCalls=[],urls=[],revoked=[],services=new Map([['home',adapter],['wallet',{store,wallet}]]);
  const so={async albumList(){calls.push('albumList');return {ok:true,data:{photos:photos.map(id=>({id,capturedAtMs:1})),capacity:100}};},async albumImage(id,size){imageCalls.push({id,size});return albumImage?albumImage(id,size):{ok:true,data:new Blob(['tile'],{type:'image/jpeg'})};}};
  if(facade)services.set('so',so);
  t.mock.method(URL,'createObjectURL',()=>{const url='blob:nx214-'+urls.length;urls.push(url);return url;});
  t.mock.method(URL,'revokeObjectURL',url=>revoked.push(url));
  const game={v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true,content:{tables}}),solo:name=>services.get(name)??null,registerSolo(name,service){if(services.has(name))return false;services.set(name,service);return true;}},net:{online,cfg:{v2:true},economyAccountId:()=> 'account',async home(path,body){calls.push({path,body});if(path==='/v2')return{ok:true,data:adapter.state()};if(path==='/v2/act')return{ok:true,data:adapter.act(body)};return{ok:true,data:{access:'public',guest_limit:8,invites:[],blocks:[]}};}}};
  const dispose=phone.mount(host,{game,solo:!online,lang,tables,store,wallet,now:()=>0},{page:'layout'});t.after(dispose);await dispose.ready;
  return{doc,host,store,adapter,game,services,so,calls,imageCalls,urls,revoked,dispose};
}
async function click(root,text){const b=byText(root,text);assert.ok(b,'missing action '+text);assert.equal(b.disabled,false);await b.onclick();await turn();await turn();return b;}

test('NX214 online phone hangs and removes through validated normal layout bodies and revokes tile URLs',async t=>{
  const f=await phoneFixture(t,{online:true});
  assert.match(f.host.textContent,/Photos hung 1\/6/);
  await click(f.host,'Hang photo');const picker=getPicker(f.host);assert.ok(picker);
  assert.equal(f.host.querySelector('[data-frame-picker]'),null);
  assert.deepEqual(f.imageCalls.map(c=>c.id),[ids[0],ids[2]],'already hung elsewhere is excluded before loading tiles');
  assert.ok(f.imageCalls.every(c=>c.size==='tile'));
  const picks=picker.querySelectorAll('[data-home-photo-id]');assert.equal(picks.length,2);
  assert.ok(picker.querySelectorAll('button').every(b=>parseFloat(b.style.minHeight)>=44&&parseFloat(b.style.minWidth)>=44));
  await picks[0].onclick();await turn();
  let request=f.calls.filter(c=>c.path==='/v2/act').at(-1);assert.equal(request.body.action,'layout');assert.equal(request.body.layout[1].photoId,ids[0]);assert.equal(request.body.revision,0);assert.match(request.body.requestId,/^[0-9a-f-]{36}$/);
  assert.equal(valid(request.body.layout),true);assert.equal(getPicker(f.host),null);assert.deepEqual(f.revoked.sort(),f.urls.sort());
  assert.match(f.host.textContent,/Photos hung 2\/6/);
  await click(f.host,'Remove photo');request=f.calls.filter(c=>c.path==='/v2/act').at(-1);
  assert.equal(Object.hasOwn(request.body.layout[1],'photoId'),false);assert.equal(request.body.layout[2].photoId,ids[1]);
  assert.match(f.host.textContent,/Photos hung 1\/6/);
});

test('NX214 solo phone uses the registered album facade and existing home adapter',async t=>{
  const f=await phoneFixture(t,{layout:[table,wall()],lang:'vi'});
  assert.match(f.host.textContent,/Ảnh treo 0\/6/);await click(f.host,'Treo ảnh');
  const picker=getPicker(f.host);assert.ok(picker);
  await picker.querySelector('[data-home-photo-id]').onclick();await turn();
  assert.equal(f.adapter.state().activeHome.layout[1].photoId,ids[0]);assert.ok(f.calls.includes('albumList'));assert.equal(f.calls.some(c=>c.path),false);
  await click(f.host,'Gỡ ảnh');assert.equal(Object.hasOwn(f.adapter.state().activeHome.layout[1],'photoId'),false);
  assert.ok(all(f.host).every(e=>e.tagName!=='text'));assert.doesNotMatch(f.host.textContent,/\p{Extended_Pictographic}/u);
});

test('NX214 empty album gives one camera hint; deleted binding remains removable in both languages',async t=>{
  for(const [lang,hang,remove,deleted,hint] of [['en','Hang photo','Remove photo','Photo deleted','Take a photo with the camera to add it to your album.'],['vi','Treo ảnh','Gỡ ảnh','Ảnh đã xoá','Chụp ảnh bằng máy ảnh để thêm vào album.']]){
    const f=await phoneFixture(t,{lang,photos:[],layout:[wall('khung_treo_s',1,ids[0])]});
    assert.ok(f.host.textContent.includes(deleted));assert.ok(byText(f.host,remove));await click(f.host,hang);
    const picker=getPicker(f.host);assert.ok(picker);assert.equal(picker.querySelectorAll('[data-home-photo-id]').length,0);assert.ok(picker.textContent.includes(hint));
    await click(picker,lang==='en'?'Close':'Đóng');await click(f.host,remove);assert.equal(Object.hasOwn(f.adapter.state().activeHome.layout[0],'photoId'),false);f.dispose();
  }
});

test('NX214 picker closes on disposal and discards late tile results without leaking object URLs',async t=>{
  const pending=deferred(),f=await phoneFixture(t,{layout:[wall()],photos:[ids[0]],albumImage:()=>pending.promise});
  await click(f.host,'Hang photo');assert.ok(getPicker(f.host));f.dispose();pending.resolve({ok:true,data:new Blob(['late'])});await turn();await turn();
  assert.equal(f.host.children.length,0);assert.equal(f.urls.length,0);assert.deepEqual(f.revoked,f.urls);
});

test('NX214 closing the sheet revokes all URLs and reopening replaces them; late closed-sheet results are ignored',async t=>{
  const f=await phoneFixture(t,{layout:[wall()],photos:[ids[0]]});await click(f.host,'Hang photo');assert.equal(f.urls.length,1);
  await click(getPicker(f.host),'Close');assert.equal(getPicker(f.host),null);assert.deepEqual(f.revoked,f.urls);
  const pending=deferred();f.so.albumImage=()=>pending.promise;await click(f.host,'Hang photo');await click(getPicker(f.host),'Close');
  pending.resolve({ok:true,data:new Blob(['late'])});await turn();await turn();assert.equal(f.urls.length,1);assert.deepEqual(f.revoked,f.urls);
  f.so.albumImage=async()=>({ok:true,data:new Blob(['new'])});await click(f.host,'Hang photo');assert.equal(f.urls.length,2);f.dispose();assert.deepEqual(f.revoked,f.urls);
});

test('NX214 phone validates a binding locally before issuing a layout request',async t=>{
  const f=await phoneFixture(t,{online:true,photos:[ids[0].toUpperCase()],layout:[wall()]});await click(f.host,'Hang photo');
  const choice=f.host.querySelector('[data-home-photo-id]');assert.ok(choice);await choice.onclick();await turn();
  assert.equal(f.calls.filter(c=>c.path==='/v2/act').length,0);assert.equal(Object.hasOwn(f.adapter.state().activeHome.layout[0],'photoId'),false);
  assert.equal(f.host.querySelector('[data-error="bad_layout"]')?.dataset.error,'bad_layout');
});

test('NX214 lazy album boot waits for service.ready before calling the registered facade',async t=>{
  const f=await phoneFixture(t,{facade:false,layout:[wall()]}),ready=deferred();let lists=0;
  f.game.soOptions={registry:f.game.v2,overlay:false,import:false,eventTarget:new EventTarget(),setInterval:()=>1,clearInterval(){},loadContent:()=>ready.promise,backend:{async state(){return{ok:true,data:{entries:{}}};},async albumList(){lists++;return f.so.albumList();},albumImage:f.so.albumImage}};
  const opening=byText(f.host,'Hang photo');assert.ok(opening);await opening.onclick();await turn();
  assert.ok(f.services.get('so'),'boot registers a facade before readiness');assert.equal(lists,0);
  const boot=await import('../../js/v2/so_boot.js'),service=boot.startSo({game:f.game});t.after(()=>service.dispose());
  ready.resolve({catalog:{pages:{},rows:[],byId:{}}});await service.ready;for(let i=0;i<4;i++)await turn();
  assert.equal(lists,1);assert.equal(f.host.querySelectorAll('[data-home-photo-id]').length,3);
});

test('NX214 phone translates photo_not_owned and keeps the binding unchanged after rejection',async t=>{
  const f=await phoneFixture(t,{online:true,layout:[wall()]});const original=f.game.net.home;
  f.game.net.home=async(path,body)=>path==='/v2/act'?{ok:false,error:'photo_not_owned'}:original(path,body);
  await click(f.host,'Hang photo');await f.host.querySelector('[data-home-photo-id]').onclick();await turn();
  assert.match(f.host.textContent,/This photo is no longer in your album/);assert.equal(Object.hasOwn(f.adapter.state().activeHome.layout[0],'photoId'),false);
});

test('NX214 Provides patterns and lazy import boundary are present in production modules',()=>{
  const shared=fs.readFileSync(new URL('../../js/shared/home.js',import.meta.url),'utf8'),server=fs.readFileSync(new URL('../../server/src/game/homes.js',import.meta.url),'utf8'),ui=fs.readFileSync(new URL('../../js/phone/house.js',import.meta.url),'utf8');
  for(const re of [/export const HOME_PHOTO_VERSION\s*=\s*1/,/export (const|function) hungPhotoIds\b/,/export (const|function) isHomePhotoItem\b/])assert.match(shared,re);
  assert.match(server,/photoTiles/);assert.match(server,/photo_not_owned/);assert.match(ui,/data-home-photo-picker/);
  assert.equal((ui.match(/^import /gm)??[]).length,6,'NX55 import chains include the shared v2 binding');assert.match(ui,/import\('\.\.\/v2\/so_boot\.js'\)/);
});

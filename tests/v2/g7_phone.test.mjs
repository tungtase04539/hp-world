import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mount,createHomeClient,loadHomeTables} from '../../js/phone/house.js';
import {init,getV2Enabled} from '../../js/v2/registry.js';
import {createSoloHome} from '../../js/v2/solo/home.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createMemorySoloStore,loadTables} from './harness.mjs';
import {removeHomePlacement} from '../../js/shared/home.js';
const tables={...loadTables(),furniture:JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'))};
class Element{
 constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.attributes={};this.style={};this.textContent='';this.value='';}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attributes[k]=String(v);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}
 set innerHTML(s){this.markup=s;}
}
const all=e=>[e,...e.children.flatMap(all)];
function dom(){const doc={createElement:tag=>new Element(tag,doc),createElementNS:(_,tag)=>new Element(tag,doc)};return{doc,host:new Element('main',doc)};}
function context(){const store=createMemorySoloStore(),wallet=createSoloWallet({store,tables,now:()=>0});return {store,wallet,now:()=>0,solo:true,lang:'vi',tables};}
const find=(root,tag,text)=>all(root).find(e=>e.tagName===tag&&e.textContent===text);

test('G7 phone: flag gate, HTML labels, table quotes, starter, category shop and quantity limits',async()=>{
 const {doc,host}=dom();globalThis.document=doc;
 init({v2:{search:''}});assert.equal(getV2Enabled(),false);let dispose=mount(host,context());assert.ok(find(host,'p','Nhà v2 chưa mở.'));dispose();assert.equal(host.children.length,0);
 init({v2:{search:'?v2=1'}});const ctx=context();dispose=mount(host,ctx);assert.equal(typeof dispose,'function');await dispose.ready;
 assert.ok(find(host,'h2',tables.houses.rows[0].name.vi));assert.ok(find(host,'p','Miễn phí'));
 const rent=all(host).find(e=>e.tagName==='button'&&e.textContent.startsWith('Thuê · '));await rent.onclick();
 assert.ok(find(host,'h2',tables.houses.rows[1].name.vi));assert.equal(all(host).filter(e=>e.tagName==='article').length,166);
 const television=all(host).find(e=>e.dataset.item==='tivi_lon');assert.equal(all(television).find(e=>e.tagName==='input').max,1);assert.equal(find(television,'button','Mua').disabled,true);
 assert.ok(find(television,'small','Cần nhà: '+tables.houses.rows[2].name.vi));assert.ok(all(television).some(e=>e.className==='g7-swatch'));
 const inventory=all(host).find(e=>e.attributes['aria-label']==='Đồ trong kho');assert.ok(inventory.children.length>=7);
 assert.ok(all(host).every(e=>e.tagName!=='text'));assert.ok(!all(host).some(e=>/\p{Extended_Pictographic}/u.test(e.textContent)));
 const put=all(host).find(e=>e.tagName==='button'&&e.dataset.coach==='home.place');assert.ok(put);
 dispose();assert.equal(host.children.length,0);
});
test('G7 phone: each placement kind, remove host reindex, English, and disposal during a pending state load',async()=>{
 const {doc,host}=dom();globalThis.document=doc;init({v2:{search:'?v2=1'}});const ctx={...context(),lang:'en'};
 // Use the same durable state shape, and grant inventory in the fixture rather than a second purse.
 const solo=createSoloHome(ctx);solo.state();ctx.store.tx(q=>{const s=q.get('v2home:solo:state');s.active='townhouse';s.homes.push({houseId:'townhouse',hold:'buy',pricePaid:0,acquiredAt:0,layout:[],revision:0});for(const i of tables.furniture.rows)s.furniture[i.id]=1;q.set('v2home:solo:state',s);});
 const dispose=mount(host,ctx);await dispose.ready;assert.ok(find(host,'h2','Townhouse'));
 for(const mountKind of ['floor','wall','surface','ceiling','finish']){
  const item=tables.furniture.rows.find(i=>i.mount===mountKind&&!(i.category==='cua_so'));
  const select=all(host).find(e=>e.attributes['aria-label']==='Stored furniture');select.value=item.id;select.onchange();
  const expected={floor:'Column',wall:'Wall position (m)',surface:'Surface slot',ceiling:'Ceiling point',finish:'Room'}[mountKind];
  assert.ok(all(host).some(e=>e.attributes['aria-label']===expected),mountKind);
 }
 dispose();
 assert.deepEqual(removeHomePlacement([{item:'a',x:1,z:1,rotation:0},{item:'b',x:2,z:1,rotation:0},{item:'c',host:1,slot:0},{item:'d',host:0,slot:0}],0),[{item:'b',x:2,z:1,rotation:0},{item:'c',host:0,slot:0}]);
 let resolve;const game={net:{online:true,economyAccountId:()=> 'account',home:()=>new Promise(r=>resolve=r)}};
 const stopped=mount(host,{game,solo:false,tables,lang:'en'});await Promise.resolve();await Promise.resolve();stopped();const count=all(host).length;
 resolve({ok:true,data:solo.state()});await stopped.ready;assert.equal(all(host).length,count);
});
test('G7 client: one request ID survives ambiguous network failure; stale account responses rejected',async()=>{
 let account='a',fail=true,release;const requests=[],game={net:{online:true,economyAccountId:()=>account,async home(path,body,owner){requests.push({path,body,owner});if(fail){fail=false;return{ok:false,error:'network'};}return{ok:true,data:{ok:true,revision:1}};}}};
 const client=await createHomeClient({game,solo:false,tables}),intent={action:'rent',houseId:'room'};
 await assert.rejects(client.act(intent),/network/);await assert.rejects(client.act({action:'buy',houseId:'apartment'}),/pending_action/);await client.act(intent);
 assert.equal(requests.length,2);assert.equal(requests[0].body.requestId,requests[1].body.requestId);assert.equal(requests[0].path,'/v2/act');assert.equal(requests[0].owner,'a');
 game.net.home=()=>new Promise(r=>release=r);const pending=client.state();account='b';release({ok:true,data:{active:'apartment'}});await assert.rejects(pending,/account_changed/);
});
test('G7 content loader fetches only the three local tables and retries failed loads',async()=>{
 await assert.rejects(loadHomeTables(async()=>({ok:false})),/home_content_unavailable/);const urls=[];
 const loaded=await loadHomeTables(async url=>{urls.push(url);return{ok:true,json:async()=>tables[url.pathname.split('/').at(-1).slice(0,-5)]};});assert.equal(loaded.furniture.rows.length,166);assert.equal(urls.length,3);assert.ok(urls.every(url=>url.protocol==='file:'&&url.pathname.includes('/content/v2/')));
});
test('G7 host uses the registered G20 wallet/store and keeps a blocked-storage home across mounts',async()=>{
 await import('../net/register.mjs');
 const {createV2Registry}=await import('../../js/v2/registry.js');
 const registry=createV2Registry().init({v2:{search:'?v2=1'}}),funds=context();registry.registerSolo('wallet',{store:funds.store,wallet:funds.wallet});
 const game={v2:registry},a=await createHomeClient({game,solo:true,tables,storage:null,now:()=>0});await a.act({action:'rent',houseId:'room'});
 const b=await createHomeClient({game,solo:true,tables,storage:null,now:()=>0});assert.equal(b.adapter.store,funds.store);assert.equal(b.adapter.wallet,funds.wallet);assert.equal((await b.state()).active,'room');
 // Without a pre-installed wallet, G20 is initialized once by the explicit v2 host path.
 const other=createV2Registry().init({v2:{search:'?v2=1'}}),blocked={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};
 const first=await createHomeClient({game:{v2:other},solo:true,tables,storage:blocked,now:()=>0});await first.act({action:'rent',houseId:'room'});
 const second=await createHomeClient({game:{v2:other},solo:true,tables,storage:blocked,now:()=>0});assert.equal(second.adapter.store,first.adapter.store);assert.equal((await second.state()).active,'room');
});

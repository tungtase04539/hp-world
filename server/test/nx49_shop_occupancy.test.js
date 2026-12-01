import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {gzipSync} from 'node:zlib';
import {fixture,front,stall} from '../../tests/v2/fixtures/g8_server.mjs';
import * as shopAuthority from '../src/game/shop4.js';
import {register} from '../src/api/shop4.js';
import {CAPS} from '../../js/shared/protocol.js';
import {zoneOf} from '../../js/shared/v2/world/objects.js';
import {mount,geo,session,deferred,storedCart,dto,frontRow,reply,requestQueue} from './fixtures/nx49/harness.mjs';

const {createShop4,loadShop4Tables}=shopAuthority;
const SHOP_OCCUPANCY_SCHEMA='shop-occupancy/1';

test('NX49 authenticated occupancy route: observer sees owner claim, open, close and release',async t=>{
 const f=await fixture(t),owner=await f.account(),observer=await f.account(),h=await mount(f);
 const ownerToken=await h.login(owner),observerToken=await h.login(observer);
 const initial=await h.get(observerToken);
 // On unchanged BASE this must fail as 404, before any new client import.
 assert.equal(initial.status,200,'enabled GET /v1/shop4/occupancy must exist');
 assert.equal(shopAuthority.SHOP_OCCUPANCY_SCHEMA,SHOP_OCCUPANCY_SCHEMA);
 assert.equal(typeof h.shop.occupancy,'function','returned authority exposes the reader');
 assert.deepEqual(initial.body.rows,[]);
 assert.equal(initial.headers['cache-control'],'private, no-store');
 const command=async(kind,args={})=>h.shop.command(owner,f.body(kind,args));
 await command('claim',{lotId:front,hold:'rent'});
 const claimed=(await h.get(observerToken)).body;
 assert.deepEqual(claimed.rows,[{id:front,lotId:front,kind:'front',area:'K1',open:false,shopType:null,position:{x:12,z:34}}]);
 await command('open',{lotId:front});
 const opened=(await h.get(observerToken)).body;
 assert.equal(opened.rows[0].open,true);assert.notEqual(opened.revision,claimed.revision);
 assert.deepEqual((await h.get(ownerToken)).body,opened);
 await command('close',{lotId:front});
 const closed=(await h.get(observerToken)).body;
 assert.deepEqual(closed,claimed);
 await command('release',{lotId:front});
 assert.deepEqual((await h.get(observerToken)).body,initial.body);
 const {createShopOccupancyReader}=await readerModule();
 const reader=createShopOccupancyReader({current:()=>true,request:async()=>{
  const response=await h.get(observerToken);return {ok:response.status===200,data:response.body,error:response.body.error??null,status:response.status};
 }});
 await reader.refresh();assert.deepEqual(reader.snapshot().data,initial.body);
 await command('claim',{lotId:front,hold:'rent'});await reader.invalidate();assert.equal(reader.snapshot().data.rows[0].open,false);
 await command('open',{lotId:front});await reader.refresh();assert.equal(reader.snapshot().data.rows[0].open,true);
 await command('close',{lotId:front});await reader.refresh();assert.equal(reader.snapshot().data.rows[0].open,false);
 await command('release',{lotId:front});await reader.refresh();assert.deepEqual(reader.snapshot().data.rows,[]);reader.dispose();
 assert.equal(h.timerCalls(),0);
});

const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'
 ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
function strictDto(value){
 assert.deepEqual(Object.keys(value).sort(),['area','ok','revision','rows','schema']);
 assert.equal(value.ok,true);assert.equal(value.schema,SHOP_OCCUPANCY_SCHEMA);
 assert.match(value.area,/^K[1-8]$/);assert.match(value.revision,/^[a-f0-9]{64}$/);
 assert.equal(value.revision,hash(canonical({schema:value.schema,area:value.area,rows:value.rows})));
 const ids=value.rows.map(row=>row.id);assert.deepEqual(ids,[...ids].sort());assert.equal(new Set(ids).size,ids.length);
 for(const row of value.rows){
  assert.deepEqual(Object.keys(row).sort(),['area','id','kind','lotId','open','position','shopType']);
  assert.equal(row.area,value.area);assert.equal(typeof row.open,'boolean');
  if(row.position){assert.deepEqual(Object.keys(row.position).sort(),['x','z']);assert.ok(Number.isFinite(row.position.x)&&Number.isFinite(row.position.z));}
 }
}
const readerModule=()=>import('../../js/v2/shop_occupancy.js'); // Only reached after the base-red assertion above.

test('NX49 persisted front/stall/cart projection, coordinate area, closed cart, private fields and salted identity',async t=>{
 const f=await fixture(t,{hotspots:()=>[]}),owner=await f.account(),observer=await f.account();
 assert.equal(f.tables.shops.lots.find(row=>row.id===stall).zone,'cho_sat');
 await f.cmd(owner,'claim',{lotId:front,hold:'rent'});await f.cmd(owner,'claim',{lotId:stall,hold:'rent'});
 const cart=(await f.cmd(owner,'buy_cart')).lotId;
 const unplaced=(await f.cmd(owner,'buy_cart')).lotId;
 f.positions.set(owner,{x:700,z:0,at:f.now(),sidewalk:true});await f.cmd(owner,'open',{lotId:cart});await f.cmd(owner,'close',{lotId:cart});
 await f.db.query("UPDATE v2_shop4_holders SET data=data||$1::jsonb WHERE lot_id=$2",[{
  shopType:'tra_da',wallet:999,till:999,stock:[{account:owner}],device:owner,prices:{private:owner},receipt:owner,queue:[owner],
  position:{x:700,z:0,private:{account:owner}},
 },cart]);
 await f.db.query("UPDATE v2_shop4_holders SET data=data||$1::jsonb WHERE lot_id=$2",[{shopType:'toString',position:{x:99,z:99},private:{account:owner}},front]);
 await storedCart(f.db,owner,'lot.ring_a.nx49',{position:{x:700,z:0}});
 await storedCart(f.db,owner,'lot.ring_b.nx49',{position:{x:700,z:0}});
 await storedCart(f.db,owner,'lot.k1.nx49_outside',{position:{x:9000,z:0}});
 await storedCart(f.db,owner,'lot.k1.nx49_bad',{position:{x:'700',z:0}});
 const h=await mount(f),token=await h.login(observer);
 const k1=(await h.get(token,{query:'area=K7&accountId='+owner,json:{area:'K7',accountId:owner}})).body;
 strictDto(k1);assert.deepEqual(k1.rows,[{id:front,lotId:front,kind:'front',area:'K1',open:false,shopType:null,position:{x:12,z:34}}]);
 h.byAccount.get(observer).entity={x:-600,z:200};
 const k3=(await h.get(token)).body;strictDto(k3);assert.deepEqual(k3.rows,[{id:stall,lotId:stall,kind:'stall',area:'K3',open:false,shopType:null,position:null}]);
 h.byAccount.get(observer).entity={x:700,z:0};
 const k7=(await h.get(token)).body;strictDto(k7);
 assert.equal(k7.rows.length,1);const publicCart=k7.rows[0];
 assert.deepEqual(publicCart,{id:publicCart.id,lotId:null,kind:'cart',area:'K7',open:false,shopType:'tra_da',position:{x:700,z:0}});
 assert.match(publicCart.id,/^cart_[a-f0-9]{16}$/);
 assert.ok(!JSON.stringify(k7).includes(owner));assert.ok(!JSON.stringify(k7).includes(owner.replaceAll('-','')));
 assert.notEqual(publicCart.id,'cart_'+hash(cart).slice(0,16));
 assert.notEqual(publicCart.id,'cart_'+createHash('sha256').update(cart).digest('hex').slice(0,16));
 assert.deepEqual((await h.get(token)).body,k7);
 const other=createShop4({db:f.db,tables:f.tables,transitGeo:geo});
 assert.notEqual((await other.occupancy('K7')).rows[0].id,publicCart.id);
 await f.db.query("UPDATE v2_shop4_holders SET data=data||$1::jsonb WHERE lot_id=$2",[{private:{changed:true},wallet:1,stock:[{id:'ignored'}]},cart]);
 assert.deepEqual((await h.get(token)).body,k7,'private-only changes do not change revision');
 await f.db.query("UPDATE v2_shop4_holders SET data=data||$1::jsonb WHERE lot_id=$2",[{shopType:'ca_phe'},cart]);
 assert.notEqual((await h.get(token)).body.revision,k7.revision);
 assert.ok(!k7.rows.some(row=>row.id===unplaced));
 // A persisted unoccupied lot is also excluded, regardless of the catalog.
 assert.equal((await f.db.one('SELECT count(*) AS n FROM v2_shop4_lots')).n>k7.rows.length,true);
});

test('NX49 one SELECT without transaction/lock, unchanged durable dumps with pending passive income',async t=>{
 const f=await fixture(t),owner=await f.account(),observer=await f.account();
 for(const [kind,args]of [['claim',{lotId:front,hold:'rent'}],['menu',{lotId:front,shopType:'tra_da',price:3000}],['restock',{lotId:front,quantity:100}],['open',{lotId:front}]])await f.cmd(owner,kind,args);
 f.advance(600000);
 const probes=[],readDb={query:async(sql,args)=>{probes.push(sql);return f.db.query(sql,args);},
  tx(){assert.fail('occupancy opened a transaction');},one(){assert.fail('occupancy used an extra read');},exec(){assert.fail('occupancy exec');}};
 const fail=()=>assert.fail('occupancy called an economy/gameplay port');
 const h=await mount(f,{db:readDb,position:fail,frontDoors:fail,hotspots:fail,weather:fail,soState:fail,bus:{emit:fail},passive:{registerCapSource(){},load:fail,credit:fail}});
 const token=await h.login(observer),tables=['v2_shop4_holders','v2_shop4_lots','v2_till','v2_shop4_settlements','v2_shop4_passive_days','v2_passive_day','v2_passive_credit','wallet_ledger','v2_shop4_queue','v2_shop4_offers'];
 async function dump(){const out={};for(const table of tables)out[table]=(await f.db.query(`SELECT * FROM ${table} ORDER BY 1,2`)).rows;return JSON.stringify(out);}
 const before=await dump();
 for(let i=0;i<5;i++){assert.equal((await h.get(token)).status,200);assert.equal(probes.length,i+1);}
 const after=await dump();assert.equal(after,before);
 const expected="SELECT h.lot_id,h.kind,h.open,h.data->'position' AS position,h.data->>'shopType' AS shop_type FROM v2_shop4_holders h JOIN v2_shop4_lots l USING(lot_id)";
 for(const sql of probes)assert.equal(sql.replace(/\s+/g,' ').trim(),expected);
 assert.equal(h.timerCalls(),0);
 // Prove there really was unaccrued income, using the original write path only AFTER comparison.
 assert.equal((await f.db.one('SELECT till FROM v2_shop4_holders WHERE lot_id=$1',[front])).till,0);
 await f.shop.tick();assert.ok((await f.db.one('SELECT till FROM v2_shop4_holders WHERE lot_id=$1',[front])).till>0);
 if(fs.existsSync('/work/evidence/nxka')){
  fs.writeFileSync('/work/evidence/nxka/read-only-before.json.gz',gzipSync(before));
  fs.writeFileSync('/work/evidence/nxka/read-only-after.json.gz',gzipSync(after));
  fs.writeFileSync('/work/evidence/nxka/read-only.json',JSON.stringify({
   generatedFixture:true,tables,beforeSha256:createHash('sha256').update(before).digest('hex'),afterSha256:createHash('sha256').update(after).digest('hex'),equal:before===after,sql:probes,occupancySelects:probes.length,transactions:0,timers:h.timerCalls(),pendingIncomeProved:true,
  },null,2));
 }
});

test('NX49 lazy geo: no import/construct reads, five frozen tables unchanged and per-instance read cache',async t=>{
 const original=fs.readFileSync,reads=[];
 t.mock.method(fs,'readFileSync',function(file,...args){if(String(file).endsWith('/transit_geo.json'))reads.push(String(file));return original.call(this,file,...args);});
 const tables=loadShop4Tables(),before=JSON.stringify(tables);
 assert.deepEqual(Object.keys(tables),['economy','shops','fleet','jobs','places']);
 const db={query:async()=>({rows:[]})};
 const first=createShop4({db,tables}),second=createShop4({db,tables});
 assert.equal(reads.length,0);await first.occupancy('K1');await first.occupancy('K3');assert.equal(reads.length,1);
 await second.occupancy('K1');assert.equal(reads.length,2);
 assert.equal(JSON.stringify(tables),before);assert.ok(Object.isFrozen(first.tables));assert.ok(Object.isFrozen(first.tables.shops));
 const injected=createShop4({db,tables,transitGeo:geo});await injected.occupancy('K1');assert.equal(reads.length,2);
 await assert.rejects(first.occupancy('ring_a'),/area_unavailable/);
});

test('NX49 real access auth, age/play/rate gates and flag-off have no route/timer effects',async t=>{
 const f=await fixture(t),id=await f.account(),h=await mount(f),token=await h.login(id);
 assert.equal((await h.get()).status,401);assert.equal((await h.get('invalid_access')).status,401);
 await f.db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1",[id]);assert.equal((await h.get(token)).status,403);
 await f.db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[id]);assert.equal((await h.get(token)).status,200);
 await f.db.query("UPDATE accounts SET status='banned' WHERE id=$1",[id]);assert.equal((await h.get(token)).status,403);
 await f.db.query("UPDATE accounts SET status='active',age_band='18+' WHERE id=$1",[id]);
 h.setPlay({canPlay:false});assert.equal((await h.get(token)).status,403);
 h.setPlay({canPlay:true,dailyLimitReached:true});assert.equal((await h.get(token)).status,403);
 h.setPlay({canPlay:true});
 const results=[];for(let i=0;i<20;i++)results.push((await h.get(token)).status);
 assert.ok(results.includes(200));assert.ok(results.includes(429));assert.equal(h.timerCalls(),0);
 const app=new Proxy({config:{v2:{enabled:false}}},{get(target,key){if(key==='config')return target.config;throw Error('flag-off app access: '+String(key));}});
 await register(app);await register(app,{enabled:false});
 const off=await mount(f,{enabled:false});assert.deepEqual(off.app.http.routes,[]);assert.equal((await off.get(token)).status,404);assert.equal(off.timerCalls(),0);
});

test('NX49 accepted session area, freshness, session replacement and trusted resolver are checked after awaits',async t=>{
 const f=await fixture(t),id=await f.account(),h=await mount(f),token=await h.login(id);
 for(const change of [s=>{s.caps=0;},s=>{s.conn=null;},s=>{s.state='ghost';},s=>{s.v.pending=true;},s=>{s.lastAcceptT=7999;},s=>{s.lastAcceptT=10001;},s=>{s.connectedAt=10001;},s=>{s.entity.x=NaN;},s=>{s.entity.x=9000;}]){
  const s=session();change(s);h.byAccount.set(id,s);const result=await h.get(token);assert.equal(result.status,409);assert.equal(result.body.error,'area_unavailable');
 }
 h.byAccount.set(id,session());assert.equal((await h.get(token,{query:'area=K7'})).body.area,'K1');
 for(const mutate of [s=>{s.entity.x=700;},s=>{h.byAccount.set(id,session());},s=>{s.v.pending=true;},s=>{h.byAccount.delete(id);},s=>{h.setAt(12001);}]){
  const entered=deferred(),release=deferred();h.setAt(10000);h.byAccount.set(id,session());
  const readDb={query:async(...args)=>{entered.resolve();await release.promise;return f.db.query(...args);}};
  const gated=await mount(f,{db:readDb});gated.services.set('sessions',h.services.get('sessions'));
  gated.app.nowMs=h.app.nowMs;gated.services.set('auth',h.services.get('auth'));
  const pending=gated.get(token);await entered.promise;mutate(h.byAccount.get(id));release.resolve();
  const response=await pending;assert.equal(response.status,409);assert.equal(response.body.error,'area_changed');
 }
 let selected={session:{},area:'K7'};
 const override=await mount(f,{occupancyArea:()=>selected});const overrideToken=await override.login(id);
 assert.equal((await override.get(overrideToken)).body.area,'K7');selected={session:{},area:'ring_a'};
 assert.equal((await override.get(overrideToken)).body.error,'area_unavailable');
});

test('NX49 route uses lazy shipped geometry even when session.area is forged; actual HTTP response',async t=>{
 const f=await fixture(t),id=await f.account(),original=fs.readFileSync,reads=[];
 t.mock.method(fs,'readFileSync',function(file,...args){if(String(file).endsWith('/transit_geo.json'))reads.push(file);return original.call(this,file,...args);});
 const h=await mount(f,{transitGeo:undefined}),token=await h.login(id);assert.equal(reads.length,0);
 const shipped=JSON.parse(original(new URL('../../content/v2/transit_geo.json',import.meta.url),'utf8'));
 const [x,z]=shipped.zones.find(row=>row.id==='K3').seeds[0];
 h.byAccount.set(id,session(x,z));assert.equal(zoneOf({transit_geo:shipped},x,z),'K3');
 const server=createServer((req,res)=>{const url=new URL(req.url,'http://127.0.0.1');const transport={sent:false,aborted:false,send(status,headers,body){this.sent=true;res.writeHead(status,headers);res.end(body);}};
  h.app.http.handle({method:req.method,path:url.pathname,query:url.search.slice(1),headers:req.headers},transport).catch(error=>{res.destroy(error);});});
 t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));server.listen(0,'127.0.0.1');await once(server,'listening');
 const url=`http://127.0.0.1:${server.address().port}/v1/shop4/occupancy?area=K8`;
 const response=await fetch(url,{headers:{authorization:'Bearer '+token}});assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');
 const data=await response.json();strictDto(data);assert.equal(data.area,'K3');const n=reads.length;assert.ok(n>0);
 await h.get(token);assert.equal(reads.length,n);assert.equal(h.timerCalls(),0);
});

test('NX49 overflow returns 503 for rows and UTF-8 bytes, never a truncated snapshot',async t=>{
 const f=await fixture(t),id=await f.account();
 const hugeRows=Array.from({length:1001},(_,i)=>({lot_id:'lot.k1.overflow_'+i,kind:'front',open:false,shop_type:null,position:null}));
 for(const persisted of [hugeRows,[{lot_id:'lot.k1.'+'x'.repeat(140000),kind:'front',open:false,shop_type:null}]]){
  let queries=0;const readDb={query:async()=>{queries++;return {rows:persisted};}};
  const h=await mount(f,{db:readDb}),token=await h.login(id),response=await h.get(token);
  assert.equal(response.status,503);assert.equal(response.body.error,'occupancy_overflow');assert.equal(queries,1);assert.ok(!Object.hasOwn(response.body,'rows'));
 }
 // Real SQL path reaches the row bound without bypassing database constraints.
 await f.db.query("INSERT INTO v2_shop4_lots(lot_id,kind,zone) SELECT 'lot.k1.overflow_'||n,'cart','k1' FROM generate_series(1,1001) n");
 await f.db.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,open,data)
  SELECT lot_id,kind,$1,'buy',0,'overflow:'||lot_id,1,'2026-11-06','2026-11-06',false,'{"position":{"x":0,"z":0}}'::jsonb FROM v2_shop4_lots`,[id]);
 const h=await mount(f),token=await h.login(id);assert.equal((await h.get(token)).body.error,'occupancy_overflow');
 await f.db.query("DELETE FROM v2_shop4_holders WHERE lot_id='lot.k1.overflow_1001'");
 const full=await h.get(token);assert.equal(full.status,200);assert.equal(full.body.rows.length,1000);strictDto(full.body);
});

test('NX49 client import and construction have no fetch, storage, DOM, auth or timer effects',async()=>{
 const script=`
  const die=()=>{throw Error('unexpected global effect');};
  for(const key of ['fetch','setTimeout','setInterval','requestAnimationFrame'])globalThis[key]=die;
  for(const key of ['window','document','localStorage','sessionStorage'])Object.defineProperty(globalThis,key,{get:die});
  const {createShopOccupancyReader,SHOP_OCCUPANCY_SCHEMA}=await import('./js/v2/shop_occupancy.js');
  if(SHOP_OCCUPANCY_SCHEMA!=='shop-occupancy/1')throw Error('schema');
  const r=createShopOccupancyReader({request:die,current:()=>true});
  if(r.snapshot().data!==null)throw Error('state');r.dispose();
  let calls=0;
  const reader=createShopOccupancyReader({current:()=>true,request:async()=>{calls++;return {ok:true,status:200,error:null,data:{ok:true,schema:'shop-occupancy/1',area:'K1',revision:'0'.repeat(64),rows:[]}};}});
  await reader.refresh();await reader.invalidate();await reader.setConnected(false);await reader.setConnected(true);reader.dispose();
  if(calls!==3)throw Error('explicit lifecycle');
 `;
 const child=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:new URL('../..',import.meta.url),timeout:30000,encoding:'utf8'});
 assert.equal(child.status,0,child.stderr);
});

test('NX49 server import/construct has no geometry read or timer and a database failure is a 503',async t=>{
 const script=`
  import fs from 'node:fs';
  const original=fs.readFileSync;
  fs.readFileSync=function(file,...args){if(String(file).endsWith('/transit_geo.json'))throw Error('eager geo');return original.call(this,file,...args);};
  const die=()=>{throw Error('unexpected effect');};
  globalThis.setTimeout=globalThis.setInterval=die;
  const {createShop4,loadShop4Tables}=await import('./server/src/game/shop4.js');
  await import('./server/src/api/shop4.js');
  const shop=createShop4({tables:loadShop4Tables(),db:{query:die,tx:die}});
  if(typeof shop.occupancy!=='function')throw Error('missing reader');
 `;
 const child=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:new URL('../..',import.meta.url),timeout:30000,encoding:'utf8'});assert.equal(child.status,0,child.stderr);
 const f=await fixture(t),id=await f.account(),h=await mount(f,{db:{query:async()=>{throw Error('fixture failure');}}}),token=await h.login(id);
 const result=await h.get(token);assert.equal(result.status,503);assert.equal(result.body.error,'service_unavailable');assert.equal(h.timerCalls(),0);
});

test('NX49 client frozen full snapshots, closed/released removal, area changes, failures and unsubscribe',async()=>{
 const {createShopOccupancyReader}=await readerModule(),responses=[reply(dto('K1',[frontRow()])),reply(dto('K1',[frontRow(false)],'1'.repeat(64))),reply(dto()),reply(dto('K7',[],'2'.repeat(64))),{ok:false,data:null,error:'timeout',status:503}];
 const calls=[],notifications=[],reader=createShopOccupancyReader({request:async options=>{calls.push(options);return responses.shift();},current:()=>true});
 assert.deepEqual(reader.snapshot(),{data:null,stale:true,error:null,connected:true});const unsubscribe=reader.subscribe(value=>notifications.push(value));
 await reader.refresh();const first=reader.snapshot();assert.equal(first.stale,false);assert.ok(Object.isFrozen(first)&&Object.isFrozen(first.data)&&Object.isFrozen(first.data.rows)&&Object.isFrozen(first.data.rows[0]));
 await reader.refresh();assert.equal(reader.snapshot().data.rows[0].open,false);
 await reader.refresh();assert.deepEqual(reader.snapshot().data.rows,[]);
 await reader.refresh();assert.equal(reader.snapshot().data.area,'K7');
 const accepted=reader.snapshot().data;await reader.refresh();assert.equal(reader.snapshot().data,accepted);assert.equal(reader.snapshot().stale,true);assert.equal(reader.snapshot().error,'timeout');
 assert.ok(notifications.filter(s=>!s.stale).length===4);
 for(const call of calls){assert.deepEqual(Object.keys(call).sort(),['method','path','signal']);assert.equal(call.method,'GET');assert.equal(call.path,'/v1/shop4/occupancy');}
 unsubscribe();unsubscribe();const n=notifications.length;reader.dispose();assert.equal(notifications.length,n);
 assert.equal(reader.snapshot().data,null);
});

test('NX49 client invalidation bursts coalesce to one follow-up and obsolete completions never publish',async()=>{
 const {createShopOccupancyReader}=await readerModule(),q=requestQueue(),accepted=[];
 const reader=createShopOccupancyReader({request:q.request,current:()=>true});reader.subscribe(s=>{if(!s.stale)accepted.push(s.data);});
 const pending=reader.refresh();assert.equal(reader.refresh(),pending);const first=await q.started(1);
 for(let i=0;i<100;i++)assert.equal(reader.invalidate(),pending);
 assert.equal(q.calls.length,1);first.resolve(reply(dto('K1',[frontRow()])));
 const second=await q.started(2);assert.equal(accepted.length,0);assert.equal(reader.snapshot().data,null);
 second.resolve(reply(dto('K1',[frontRow(false)],'1'.repeat(64))));await pending;
 assert.equal(q.calls.length,2);assert.equal(accepted.length,1);assert.equal(reader.snapshot().data.rows[0].open,false);
 const burst=reader.invalidate();for(let i=0;i<100;i++)reader.invalidate();const third=await q.started(3);third.resolve(reply(dto()));await burst;
 assert.equal(q.calls.length,3);assert.equal(accepted.length,2);assert.equal(reader.snapshot().data.rows.length,0);reader.dispose();
});

test('NX49 client reconnect ignores out-of-order aborted promises; disconnect clears data and coalesced work',async()=>{
 const {createShopOccupancyReader}=await readerModule(),q=requestQueue(),reader=createShopOccupancyReader({request:q.request,current:()=>true});
 const old=reader.refresh(),first=await q.started(1);reader.invalidate();await reader.setConnected(false);
 assert.equal(first.options.signal.aborted,true);assert.deepEqual(reader.snapshot(),{data:null,stale:true,error:null,connected:false});
 await old;const fresh=reader.setConnected(true),second=await q.started(2);
 second.resolve(reply(dto('K7',[],'3'.repeat(64))));await fresh;
 first.resolve(reply(dto('K1',[frontRow()])));await first.promise;
 assert.equal(reader.snapshot().data.area,'K7');assert.equal(q.calls.length,2);
 const again=reader.refresh(),third=await q.started(3);await reader.setConnected(false);await again;
 third.reject(Error('late failure'));await third.promise.catch(()=>{});assert.equal(reader.snapshot().data,null);reader.dispose();
});

test('NX49 client abort, account guard and dispose clear subscriptions and make late callbacks inert',async()=>{
 const {createShopOccupancyReader}=await readerModule();
 for(const stop of ['dispose','abort','account']){
  const q=requestQueue(),controller=new AbortController();let current=true,count=0;
  const reader=createShopOccupancyReader({request:q.request,current:()=>current,signal:controller.signal});reader.subscribe(()=>count++);
  const pending=reader.refresh(),read=await q.started(1);
  if(stop==='dispose')reader.dispose();else if(stop==='abort')controller.abort();else{current=false;reader.snapshot();}
  await pending;const n=count;assert.equal(read.options.signal.aborted,true);assert.equal(reader.snapshot().data,null);assert.equal(reader.snapshot().connected,false);
  read.resolve(reply(dto('K1',[frontRow()])));await read.promise;await reader.refresh();reader.invalidate();reader.dispose();
  assert.equal(count,n);assert.equal(q.calls.length,1);assert.equal(reader.snapshot().data,null);
 }
 let current=true;const q=requestQueue(),reader=createShopOccupancyReader({request:q.request,current:()=>current});
 const pending=reader.refresh(),read=await q.started(1);current=false;read.resolve(reply(dto('K1',[frontRow()])));await pending;
 assert.equal(reader.snapshot().data,null);assert.equal(reader.snapshot().connected,false);
 const accountFailure=createShopOccupancyReader({request:async()=>({ok:false,error:'account_changed',status:0}),current:()=>true});
 await accountFailure.refresh();assert.equal(accountFailure.snapshot().connected,false);
});

test('NX49 client rejects wrong schema, private/nested/duplicate/invalid/truncated DTO and enforces UTF-8 limits',async()=>{
 const {createShopOccupancyReader}=await readerModule();
 const malformed=[
  {...dto(),schema:'shop-occupancy/2'}, {...dto(),wallet:1}, {...dto(),revision:3}, {...dto(),rows:null},
  dto('ring_a'),dto('K1',[{...frontRow(),area:'K7'}]),dto('K1',[frontRow(),frontRow()]),
  dto('K1',[{...frontRow(),wallet:1}]),dto('K1',[{...frontRow(),position:{x:1,z:2,account:'private'}}]),
  dto('K1',[{...frontRow(),position:{x:Infinity,z:2}}]),dto('K1',[{...frontRow(),position:{x:'1',z:2}}]),
  dto('K1',[{...frontRow(),kind:'ring_a'}]),dto('K1',[{...frontRow(),shopType:'toString'}]),
  dto('K1',[{...frontRow(),lotId:'lot.k7.forged'}]),dto('K1',[{...frontRow(),open:1}]),
  dto('K1',[{...frontRow(),kind:'cart',lotId:null}]),dto('K1',[{...frontRow(),kind:'cart',id:'cart_0123456789abcdef',lotId:null}]),
  {...dto(),rows:Array.from({length:1001},(_,i)=>({...frontRow(),id:'lot.k1.n'+i,lotId:'lot.k1.n'+i}))},
  dto('K1',[{...frontRow(),id:'lot.k1.'+'x'.repeat(140000),lotId:'lot.k1.'+'x'.repeat(140000)}]),
 ];
 const missing=dto('K1',[frontRow()]);delete missing.rows[0].position;malformed.push(missing);
 // Position numeric getters remain numbers but wire expansion is still bounded in UTF-8.
 const extraArray=dto();extraArray.rows.private={account:'hidden'};malformed.push(extraArray);
 const unicode=dto('K1',[frontRow()]);unicode.rows[0].shopType='trà_'.repeat(90000);malformed.push(unicode);
 let next=reply(dto('K1',[frontRow()]));const reader=createShopOccupancyReader({request:async()=>next,current:()=>true});
 await reader.refresh();const good=reader.snapshot().data;
 for(const invalid of malformed){next=reply(invalid);await reader.refresh();assert.equal(reader.snapshot().data,good);assert.equal(reader.snapshot().stale,true);assert.equal(reader.snapshot().error,'invalid_occupancy');}
 next={ok:false,data:dto('K7'),error:'network',status:0};await reader.refresh();assert.equal(reader.snapshot().data,good);assert.equal(reader.snapshot().stale,true);
 next={...reply(dto('K7')),status:206};await reader.refresh();assert.equal(reader.snapshot().data,good);assert.equal(reader.snapshot().stale,true);
 next=reply(dto('K1',[frontRow()]));await reader.refresh();assert.equal(reader.snapshot().data,good);assert.equal(reader.snapshot().stale,false);reader.dispose();
});

test('NX49 client copies nested positions, handles rejected reads and requires an account guard',async()=>{
 const {createShopOccupancyReader}=await readerModule();assert.throws(()=>createShopOccupancyReader({request:async()=>reply(dto())}),TypeError);
 let source=dto('K7',[{id:'cart_0123456789abcdef',lotId:null,kind:'cart',area:'K7',open:false,shopType:'tra_da',position:{x:700,z:0}}]),fail=false;
 const reader=createShopOccupancyReader({current:()=>true,request:async()=>{if(fail)throw Error('request failed');return reply(source);}});
 await reader.refresh();const data=reader.snapshot().data;assert.ok(Object.isFrozen(data.rows[0].position));
 source.rows[0].position.x=900;source.rows.length=0;assert.equal(data.rows.length,1);assert.equal(data.rows[0].position.x,700);
 fail=true;await reader.refresh();assert.equal(reader.snapshot().data,data);assert.equal(reader.snapshot().stale,true);assert.equal(reader.snapshot().error,'network');reader.dispose();
 const controller=new AbortController();controller.abort();let calls=0;
 const stopped=createShopOccupancyReader({request:async()=>{calls++;},current:()=>true,signal:controller.signal});await stopped.refresh();assert.equal(calls,0);assert.equal(stopped.snapshot().connected,false);
});

test('NX49 client disposal from a subscriber is safe and current guard stops later delivery',async()=>{
 const {createShopOccupancyReader}=await readerModule();let reader,live=true,leaked=0;
 reader=createShopOccupancyReader({request:async()=>reply(dto('K1',[frontRow()])),current:()=>live});
 reader.subscribe(s=>{if(!s.stale)live=false;});reader.subscribe(s=>{if(!s.stale)leaked++;});
 await reader.refresh();assert.equal(leaked,0);assert.equal(reader.snapshot().data,null);assert.equal(reader.snapshot().connected,false);
 const q=requestQueue(),second=createShopOccupancyReader({request:q.request,current:()=>true});
 const pending=second.refresh(),first=await q.started(1);first.resolve(reply(dto()));await pending;
 second.subscribe(s=>{if(s.stale)second.dispose();});await second.refresh();assert.equal(second.snapshot().data,null);assert.equal(q.calls.length,1);
});

test('NX49 client loses its account before the deferred request starts: no request is sent',async()=>{
 const {createShopOccupancyReader}=await readerModule();let live=true,calls=0;
 const reader=createShopOccupancyReader({current:()=>live,request:async()=>{calls++;return reply(dto());}});
 const pending=reader.refresh();live=false;await pending;
 assert.equal(calls,0);assert.deepEqual(reader.snapshot(),{data:null,stale:true,error:null,connected:false});
});

test('NX49 client accepts the producer lot prefix and both sides bound UTF-8 bytes',async()=>{
 const {createShopOccupancyReader}=await readerModule();
 const id='lot.k1.nx49.segment-1';
 let next=reply(dto('K1',[{...frontRow(),id,lotId:id}]));
 const reader=createShopOccupancyReader({request:async()=>next,current:()=>true});
 await reader.refresh();assert.equal(reader.snapshot().data?.rows[0].id,id);
 const accepted=reader.snapshot().data;
 const largeId='lot.k1.'+'\u1ebf'.repeat(50000),large=dto('K1',[{...frontRow(),id:largeId,lotId:largeId}]);
 const wire=JSON.stringify(large);
 assert.ok(wire.length<262144);assert.ok(Buffer.byteLength(wire,'utf8')>262144);
 next=reply(large);await reader.refresh();assert.equal(reader.snapshot().data,accepted);
 assert.equal(reader.snapshot().stale,true);assert.equal(reader.snapshot().error,'invalid_occupancy');reader.dispose();
 const shop=createShop4({transitGeo:geo,db:{query:async()=>({rows:[{lot_id:largeId,kind:'front',open:false,shop_type:null}]})}});
 await assert.rejects(shop.occupancy('K1'),error=>error.message==='occupancy_overflow'&&error.status===503);
});

test('NX49 client retains stale data when an I1 reply reports an error beside a valid DTO',async()=>{
 const {createShopOccupancyReader}=await readerModule();let next=reply(dto('K1',[frontRow()]));
 const reader=createShopOccupancyReader({request:async()=>next,current:()=>true});
 await reader.refresh();const accepted=reader.snapshot().data;
 next={...reply(dto('K7')),error:'network'};await reader.refresh();
 assert.equal(reader.snapshot().data,accepted);assert.equal(reader.snapshot().stale,true);
 assert.equal(reader.snapshot().error,'network');reader.dispose();
});

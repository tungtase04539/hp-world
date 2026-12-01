import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as database from '../src/db/db.js';
import * as migrations from '../src/db/migrate.js';
import * as registry from '../src/game/v2/registry.js';
import * as m from '../src/game/homes.js';
import * as rules from '../../js/shared/home.js';

const tables=Object.fromEntries(['houses','economy','furniture'].map(n=>[n,JSON.parse(fs.readFileSync(new URL(`../../content/v2/${n}.json`,import.meta.url),'utf8'))]));
const wall=(u=1,photoId)=>({item:'khung_treo_s',wall:'B',u,y:1,...(photoId===undefined?{}:{photoId})});
const chair=(x=1,z=2,cell)=>({item:'home_chair',x,z,rotation:0,...(cell?{cell}:{})});
const table={item:'home_table',x:1,z:2,rotation:0};

// Same in-memory Postgres/migration/account fixture pattern as homes_v2.test.js.
// No existing test or album module is imported for its test side effects.
async function setup(t){
  const db=await database.createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrations.migrate(db);
  const stops=[];await registry.register({config:{v2:{enabled:true}},provide(){},onStop:fn=>stops.push(fn)},{send(){}});t.after(()=>{for(const stop of stops)stop();});
  const sql=[],spy={...db,tx:fn=>db.tx(q=>fn({...q,query(text,params){sql.push({text,params});return q.query(text,params);},one(text,params){sql.push({text,params});return q.one(text,params);}}))};
  const homes=m.createHomes({db:spy,enabled:true,tables,now:()=>Date.UTC(2026,10,12)});let serial=0;
  async function account(){const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;await db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,$3,$2)',[id,'Nguoi'+(++serial),1000+serial]);await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,100000000,1)",[id,'seed:'+id]);return id;}
  const act=(id,action,args={})=>homes.v2Act(id,{action,requestId:crypto.randomUUID(),...args});
  async function home(id,houseId='apartment'){await act(id,'buy',{houseId});await db.query('INSERT INTO game.v2_home_furniture(account_id,item_id,qty) VALUES($1,$2,100),($1,$3,100),($1,$4,100),($1,$5,100) ON CONFLICT(account_id,item_id) DO UPDATE SET qty=100',[id,'khung_treo_s','khung_ban_go','home_chair','home_table']);return homes.v2State(id);}
  async function album(id,{photoId=crypto.randomUUID(),tile=Buffer.from([255,216,1,255,217])}={}){await db.query("INSERT INTO v2_so_album(photo_id,account_id,captured_at_ms,shot,authority,image,tile) VALUES($1,$2,1,'{}','{}',$3,$4)",[photoId,id,Buffer.from([255,216,255,217]),tile]);return photoId;}
  async function layout(id,placements,houseId='apartment'){const state=await homes.v2State(id);return act(id,'layout',{houseId,layout:placements,revision:state.homes.find(h=>h.houseId===houseId).revision});}
  const albumSql=()=>sql.filter(q=>/\bv2_so_album\b/.test(q.text));
  const saved=id=>db.one("SELECT layout,revision FROM game.v2_home_layout WHERE account_id=$1 AND house_id='apartment'",[id]);
  const receipts=async id=>(await db.one('SELECT count(*)::int AS n FROM game.v2_home_receipts WHERE account_id=$1',[id])).n;
  return{db,homes,account,act,home,album,layout,sql,albumSql,saved,receipts};
}

test('NX214 authority hangs owned wall and surface photos with one ownership query before writes',async t=>{
  const f=await setup(t),id=await f.account();await f.home(id);const a=await f.album(id),b=await f.album(id);
  f.sql.length=0;
  const result=await f.act(id,'layout',{houseId:'apartment',revision:0,layout:[table,wall(1,a),{item:'khung_ban_go',host:0,slot:0,photoId:b}]});
  assert.equal(result.activeHome.revision,1);assert.deepEqual(result.activeHome.layout.map(p=>p.photoId).filter(Boolean),[a,b]);
  const reads=f.albumSql();assert.equal(reads.length,1);assert.match(reads[0].text,/SELECT\s+photo_id\s+FROM\s+v2_so_album\s+WHERE\s+account_id\s*=\s*\$1\s+AND\s+photo_id\s*=\s*ANY\(\$2::uuid\[\]\)/i);assert.deepEqual(reads[0].params,[id,[a,b]]);
  const readAt=f.sql.indexOf(reads[0]),writeAt=f.sql.findIndex((q,i)=>i>readAt&&/INSERT INTO game\.v2_home_(?:owned|layout|receipts)/.test(q.text));assert.ok(writeAt>readAt);
});

test('NX214 foreign or missing photo rejects 400 photo_not_owned with no state, receipt or ledger changes',async t=>{
  const f=await setup(t),id=await f.account(),foreign=await f.account();await f.home(id);
  const own=await f.album(id),theirs=await f.album(foreign),before=await f.homes.v2State(id),saved=await f.saved(id),receipts=await f.receipts(id),wallet=(await f.db.query('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[id])).rows;
  for(const photoId of [theirs,crypto.randomUUID()]){
    const requestId=crypto.randomUUID();
    await assert.rejects(f.homes.v2Act(id,{action:'layout',requestId,houseId:'apartment',revision:0,layout:[wall(1,own),wall(4,photoId)]}),e=>e.message==='photo_not_owned'&&e.status===400);
    assert.deepEqual(await f.homes.v2State(id),before);assert.deepEqual(await f.saved(id),saved);assert.equal(await f.receipts(id),receipts);
    assert.equal(await f.db.one('SELECT 1 FROM game.v2_home_receipts WHERE account_id=$1 AND request_id=$2',[id,requestId]),null);
    assert.deepEqual((await f.db.query('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[id])).rows,wallet);
  }
});

test('NX214 receipt replay is unchanged even after photo deletion and issues no ownership query',async t=>{
  const f=await setup(t),id=await f.account();await f.home(id);const photoId=await f.album(id),body={action:'layout',requestId:crypto.randomUUID(),houseId:'apartment',revision:0,layout:[wall(1,photoId)]};
  const first=await f.homes.v2Act(id,body),count=await f.receipts(id);await f.db.query('DELETE FROM v2_so_album WHERE photo_id=$1',[photoId]);f.sql.length=0;
  assert.deepEqual(await f.homes.v2Act(id,body),first);assert.equal(f.albumSql().length,0);assert.equal(await f.receipts(id),count);
  await assert.rejects(f.homes.v2Act(id,{...body,layout:[wall(4,photoId)]}),e=>e.message==='idempotency_conflict'&&e.status===409);
});

test('NX214 keeping a deleted hung photo while moving furniture succeeds; only newly added ids are checked',async t=>{
  const f=await setup(t),id=await f.account();await f.home(id);const a=await f.album(id),b=await f.album(id);
  await f.layout(id,[wall(1,a),chair()]);await f.db.query('DELETE FROM v2_so_album WHERE photo_id=$1',[a]);f.sql.length=0;
  const moved=await f.act(id,'layout',{houseId:'apartment',revision:1,layout:[wall(4,a),chair(3)]});assert.equal(moved.activeHome.revision,2);assert.equal(moved.activeHome.layout[0].photoId,a);assert.equal(f.albumSql().length,0);
  f.sql.length=0;await f.act(id,'layout',{houseId:'apartment',revision:2,layout:[wall(4,a),chair(3),wall(5,b)]});assert.deepEqual(f.albumSql().map(q=>q.params),[[id,[b]]]);
  const joined=await f.homes.room(id,{action:'join'});assert.deepEqual(Object.keys(joined.photoTiles),[b]);
  await f.layout(id,[chair(3),wall(5,b)]);await assert.rejects(f.layout(id,[wall(4,a),chair(3),wall(5,b)]),/photo_not_owned/,'once removed the deleted id cannot be newly hung');
});

test('NX214 ownership difference uses the edited house, including a retained deleted id in an inactive home',async t=>{
  const f=await setup(t),id=await f.account();await f.home(id);const a=await f.album(id);await f.layout(id,[wall(1,a)]);
  await f.home(id,'townhouse');await f.db.query('DELETE FROM v2_so_album WHERE photo_id=$1',[a]);f.sql.length=0;
  const out=await f.act(id,'layout',{houseId:'apartment',revision:1,layout:[wall(4,a)]});assert.equal(out.active,'townhouse');assert.equal(out.homes.find(h=>h.houseId==='apartment').layout[0].photoId,a);assert.equal(f.albumSql().length,0);
  await assert.rejects(f.layout(id,[{...wall(1,a),cell:'nhapho_t1'}],'townhouse'),/photo_not_owned/);
});

test('NX214 owner and guest join get exactly hung owner tiles, omitting deleted, foreign, unhung and inactive rows',async t=>{
  const f=await setup(t),owner=await f.account(),guest=await f.account();await f.home(owner);const a=await f.album(owner),b=await f.album(owner),unhung=await f.album(owner),foreign=await f.album(guest),missing=crypto.randomUUID();
  await f.layout(owner,[wall(1,a),wall(4,b)]);
  // Simulate old/corrupt stored bindings; guest must still never receive foreign bytes.
  await f.db.query("UPDATE game.v2_home_layout SET layout=$2 WHERE account_id=$1 AND house_id='apartment'",[owner,JSON.stringify([wall(1,a),wall(4,b),wall(5,foreign),wall(6,missing)])]);
  await f.home(owner,'townhouse');await f.layout(owner,[{...wall(1,unhung),cell:'nhapho_t1'}],'townhouse');await f.act(owner,'move_in',{houseId:'apartment'});
  await f.homes.edit(owner,{action:'settings',access:'public',guestLimit:2,requestId:crypto.randomUUID()});
  const expected=Object.fromEntries([a,b].map(id=>[id,'data:image/jpeg;base64,'+Buffer.from([255,216,1,255,217]).toString('base64')]));
  f.sql.length=0;const host=await f.homes.room(owner,{action:'join'}),visitor=await f.homes.room(guest,{action:'join',target:owner});
  assert.deepEqual(host.photoTiles,expected);assert.deepEqual(visitor.photoTiles,expected);assert.equal(f.albumSql().length,2);
  for(const q of f.albumSql()){assert.match(q.text,/JOIN accounts\b/i);assert.match(q.text,/status\s*<>\s*'deleted'/i);assert.equal(q.params[0],owner);assert.deepEqual(new Set(q.params[1]),new Set([a,b,foreign,missing]));}
  await f.db.query('DELETE FROM v2_so_album WHERE photo_id=ANY($1::uuid[])',[[a,b]]);assert.deepEqual((await f.homes.room(owner,{action:'join'})).photoTiles,{});
  for(const action of ['poll','move','leave']){f.sql.length=0;const out=await f.homes.room(guest,{action,...(action==='move'?{x:0,z:0}:{})});assert.equal(Object.hasOwn(out,'photoTiles'),false,action);assert.equal(f.albumSql().length,0,action);}
});

test('NX214 deleted owner rejects join as not_eligible before any tile read',async t=>{
  const f=await setup(t),owner=await f.account(),guest=await f.account();await f.home(owner);const a=await f.album(owner);await f.layout(owner,[wall(1,a)]);await f.homes.room(owner,{action:'join'});
  await f.db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[owner]);f.sql.length=0;
  for(const id of [owner,guest])await assert.rejects(f.homes.room(id,{action:'join',target:owner}),e=>e.message==='not_eligible'&&e.status===403);
  assert.equal(f.albumSql().length,0);
});

test('NX214 photo-free layouts and joins add no album SQL or photoTiles; legacy room stays unchanged',async t=>{
  const f=await setup(t),id=await f.account();await f.home(id);f.sql.length=0;
  await f.act(id,'layout',{houseId:'apartment',revision:0,layout:[table,wall()]});assert.equal(f.albumSql().length,0);
  f.sql.length=0;for(const action of ['join','poll','move','leave']){const out=await f.homes.room(id,{action,...(action==='move'?{x:0,z:0}:{})});assert.equal(Object.hasOwn(out,'photoTiles'),false,action);}assert.equal(f.albumSql().length,0);
  const legacy=m.createHomes({db:f.db,enabled:false}),other=await f.account();await legacy.state(other);assert.deepEqual(Object.keys(await legacy.room(other,{action:'join'})).sort(),['guestLimit','layout','owner','people','revision']);
});

test('NX214 measured full townhouse request and 12 maximum tiles fit the published limits',async t=>{
  const f=await setup(t),id=await f.account();await f.home(id,'townhouse');const placements=[],qty={khung_treo_s:100,home_chair:100};
  for(const cell of Object.values(tables.furniture.cells).filter(c=>c.houseId==='townhouse'))for(let y=.3;y<=2.5;y+=1)for(let u=.5;u<10;u+=1){
    if(placements.length===12)break;const p={...wall(u),y:Math.round(y*10)/10,cell:cell.id};if(rules.validLayoutV2(tables.houses,tables.furniture,'townhouse',[...placements,p],qty))placements.push(p);
  }
  assert.equal(placements.length,12);
  for(let i=0;i<12;i++)placements[i].photoId=await f.album(id,{tile:Buffer.alloc(8000,17+i)});
  // Fill the remaining 68 slots with actual non-overlapping floor placements.
  const bare=()=>placements.map(({photoId,...p})=>p);
  for(const cell of Object.values(tables.furniture.cells).filter(c=>c.houseId==='townhouse'))for(let z=cell.grid.z;z<cell.grid.z+cell.grid.d;z++)for(let x=cell.grid.x;x<cell.grid.x+cell.grid.w;x++){
    if(placements.length===80)break;const p=chair(x,z,cell.id);if(rules.validLayoutV2(tables.houses,tables.furniture,'townhouse',[...bare(),p],qty))placements.push(p);
  }
  assert.equal(placements.length,80);const body={action:'layout',requestId:crypto.randomUUID(),houseId:'townhouse',revision:0,layout:placements},requestBytes=Buffer.byteLength(JSON.stringify(body));assert.ok(requestBytes<32768);
  await f.homes.v2Act(id,body);const joined=await f.homes.room(id,{action:'join'});assert.ok(joined.photoTiles,'maximum tile join must include photoTiles');assert.equal(Object.keys(joined.photoTiles).length,12);
  for(const tile of Object.values(joined.photoTiles))assert.equal(Buffer.from(tile.split(',')[1],'base64').length,8000);
  const joinBytes=Buffer.byteLength(JSON.stringify(joined));assert.ok(joinBytes>128000&&joinBytes<145000);
  const result={joinBytes,requestBytes,layoutItems:placements.length,photoIds:12,tileBytes:8000,requestLimit:32768,clientFetchTimeoutMs:1800};t.diagnostic('NX214_SIZE '+JSON.stringify(result));
  if(process.env.NX214_EVIDENCE)fs.writeFileSync(process.env.NX214_EVIDENCE+'/sizes.json',JSON.stringify(result,null,2)+'\n');
});

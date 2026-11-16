await import('../../tests/net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {createDb}=await import('../src/db/db.js');
const {migrate}=await import('../src/db/migrate.js');
const {createLife2}=await import('../src/game/life2.js');
const {createShuttle}=await import('../src/game/shuttle2.js');
const {extend}=await import('../src/game/shuttle2_ext_c.js');
const {MARKET,gearShops}=await import('../../js/shared/life2.js');
const id=s=>'life2_cau_'+s;
async function setup(t,{funds=100000}={}){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 if(funds)await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',$3,$3,1)",[account,crypto.randomUUID(),funds]);
 let pos={...MARKET,mode:0,age:0};const shuttle=createShuttle({db,position:()=>pos});const app={get:name=>{assert.equal(name,'shuttle');return shuttle;}};extend(shuttle,app);
 const shop=createLife2({db,position:()=>pos,stallsLive:true,shuttleProgress:(q,id)=>app.get('shuttle').progress(q,id)});
 const body=(item,extra={})=>({action:'buy',item,requestId:crypto.randomUUID(),...extra});
 const bag=()=>shuttle.command(account,{action:'bag',requestId:crypto.randomUUID()});
 async function stars(levels){for(const [level,bits]of Object.entries(levels))await db.query('INSERT INTO shuttle_progress(account_id,level,bits) VALUES($1,$2,$3) ON CONFLICT(account_id,level) DO UPDATE SET bits=$3',[account,Number(level),bits]);}
 return {db,account,shuttle,shop,body,bag,stars,setPos:value=>{pos={...pos,...value};}};
}
test('C a fresh account owns just the implicit default; default and gift purchases are bad_item',async t=>{
 const f=await setup(t),state=await f.bag();assert.equal(state.shuttles.length,8,'DACAU2C bag action must be installed');assert.deepEqual(state.shuttles.filter(row=>row.owned).map(row=>row.id),[id('do_pho')]);
 for(const item of [id('do_pho'),id('anh_sao')])await assert.rejects(f.shop.command(f.account,f.body(item)),e=>e.message==='bad_item');
 assert.equal((await f.db.one('SELECT count(*)::int AS n FROM life2_items WHERE account_id=$1',[f.account])).n,0);
});
test('C only Chợ Sắt within sixty metres sells shuttles, even with all ACTGEAR stalls enabled',async t=>{
 const f=await setup(t);await f.stars({1:1,2:1});f.setPos({x:MARKET.x+70});await assert.rejects(f.shop.command(f.account,f.body(id('phuong'))),/market_required/);
 f.setPos(gearShops({stallsLive:true}).find(shop=>!shop.market));await assert.rejects(f.shop.command(f.account,f.body(id('phuong'))),/market_required/);
 f.setPos({x:MARKET.x+10,z:MARKET.z});const purchase=f.body(id('phuong'),{price:1});assert.equal((await f.shop.command(f.account,purchase)).item,id('phuong'));
 f.setPos({x:0,z:0});assert.deepEqual(await f.shop.command(f.account,purchase),{action:'buy',item:id('phuong')},'committed receipts replay away from the shop');
 assert.equal(Number((await f.db.one("SELECT amount FROM wallet_ledger WHERE account_id=$1 AND source='life2_buy'",[f.account])).amount),-3000);
 assert.equal((await f.db.one('SELECT quantity FROM life2_items WHERE account_id=$1 AND item_id=$2',[f.account,id('phuong')])).quantity,1);
 f.setPos(MARKET);await assert.rejects(f.shop.command(f.account,f.body(id('phuong'))),/already_owned/);
 await assert.rejects(f.shop.command(f.account,{...purchase,item:id('song')}),/idempotency_conflict/);
});
test('C missing stars returns 409 stars_required without charging, and insufficient funds stays unchanged',async t=>{
 const f=await setup(t,{funds:1000});await assert.rejects(f.shop.command(f.account,f.body(id('den_long'))),e=>e.message==='stars_required'&&e.status===409);
 await f.stars({1:1,2:1});await assert.rejects(f.shop.command(f.account,f.body(id('song'))),/insufficient_funds/);
 assert.equal((await f.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='life2_buy'",[f.account])).n,0);
});
test('C gift becomes equippable at thirty stars without a row or grant job',async t=>{
 const f=await setup(t);await f.stars(Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,i===9?3:7])));assert.equal((await f.bag()).shuttles.find(row=>row.id===id('anh_sao')).owned,false);
 await f.stars({10:7});const state=await f.bag();assert.equal(state.progress.totalStars,30);assert.equal(state.shuttles.find(row=>row.id===id('anh_sao')).equippable,true);assert.equal(state.shuttles.find(row=>row.id===id('anh_sao')).buyable,false);
 assert.equal(await f.db.one('SELECT quantity FROM life2_items WHERE account_id=$1 AND item_id=$2',[f.account,id('anh_sao')]),null);await assert.rejects(f.shop.command(f.account,f.body(id('anh_sao'))),/bad_item/);
});

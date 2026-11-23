await import('../../tests/net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const {createDb}=await import('../src/db/db.js');
const {migrate}=await import('../src/db/migrate.js');
const {createTransport}=await import('../src/net/transport.js');
const {loadShop4Tables}=await import('../src/game/shop4.js');
const {mount,storedCart}=await import('./fixtures/nx49/harness.mjs');
const {legacyQuanToShop,basePrice}=await import('../../js/shared/v2/shop_sim.js');

const now=()=>Date.UTC(2026,10,6,5);
const tables=loadShop4Tables();
const intent=(kind,lotId,fields={})=>({kind,lotId,requestId:crypto.randomUUID(),...fields});
const menu=(lotId,shopType)=>intent('menu',lotId,{shopType,price:basePrice(tables,shopType)});
const aLot='lot.k1.cart_fixture_a',bLot='lot.k1.cart_fixture_b',oldLot='lot.k1.cart_fixture_old';
const viewStock=view=>view.places.map(p=>[p.id,p.ingredients,p.stock]);

async function start(db){
 const h=await mount({db,tables,now,positions:new Map()});
 const http=await createTransport({kind:'ws'});
 http.onHttp(h.app.http.handle);
 const port=await http.listen('127.0.0.1',0);
 async function client(id){
  const access=await h.login(id);
  return async(body,status=200)=>{
   const r=await fetch('http://127.0.0.1:'+port+'/v1/shop4'+(body?'/command':''),{
    method:body?'POST':'GET',headers:{authorization:'Bearer '+access,'content-type':'application/json'},
    ...(body?{body:JSON.stringify(body)}:{})});
   const data=await r.json();
   assert.equal(r.status,status,data.error);
   assert.equal(r.headers.get('cache-control'),status===200?'private, no-store':'no-store');
   return data;
  };
 }
 return {client,close:()=>http.close()};
}
async function account(db,balance){
 const {id}=await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id");
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',$3,$3,1)",[id,'fund:'+id,balance]);
 return id;
}
async function seedCart(db,owner,lotId,dish_id,ingredients,stock,old=false){
 const m=legacyQuanToShop({mode:'cart',x:12,z:34,dish_id,stock,ingredients});
 await storedCart(db,owner,lotId,{dishId:m.dishId,shopType:null,price:0,priceFactor:1,
  hours:{start:6,end:18},decor:[],stock:m.stock?[{id:m.dishId,quantity:m.stock}]:[],feeDays:{},accruedAt:now(),
  helpers:0,temporaryClosed:false,...(old?{}:{ingredients:m.ingredients})});
}

test('G8 HTTP owner inventory survives transaction failure, retries and a PGlite reconnect',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'g8kho1-db-'));
 const connect=()=>createDb({driver:'pglite',pgliteDir:dir});
 let db,server;
 t.after(async()=>{try{await server?.close();}finally{try{await db?.close();}finally{await rm(dir,{recursive:true,force:true});}}});
 db=await connect();await migrate(db);
 const a=await account(db,150000),b=await account(db,90000);
 const dish='banh_da_cua',stock=q=>[{id:dish,quantity:q}];
 await seedCart(db,a,aLot,dish,3,2);
 await seedCart(db,b,bLot,'nem_cua_be',80,0);
 await seedCart(db,b,oldLot,dish,0,2,true);
 server=await start(db);
 let owner=await server.client(a),other=await server.client(b);
 assert.deepEqual(viewStock(await owner()),[[aLot,3,stock(2)]]);
 assert.deepEqual(viewStock(await other()),[[bLot,80,[]],[oldLot,0,stock(2)]]);
 const cook=intent('cook',aLot,{quantity:1});
 assert.equal((await owner(cook,409)).error,'recipe_unmapped');
 assert.equal((await other(cook,409)).error,'not_owned');
 await owner(menu(aLot,dish));
 await other(menu(bLot,'nem_hai_san'));
 const first=await Promise.all([owner(cook),owner(cook)]);
 assert.deepEqual(first[0],first[1]);
 assert.deepEqual(viewStock(first[0].state),[[aLot,2,stock(3)]]);
 assert.equal(first[0].state.wallet,150000);
 const otherResult=await other({...cook,lotId:bLot,quantity:5});
 const otherStock=[[bLot,75,[{id:'nem_cua_be',quantity:5}]],[oldLot,0,stock(2)]];
 assert.deepEqual(viewStock(otherResult.state),otherStock);
 assert.equal(otherResult.state.wallet,90000);
 await server.close();server=null;await db.close();db=null;
 db=await connect();server=await start(db);
 owner=await server.client(a);other=await server.client(b);
 assert.deepEqual(await owner(cook),first[0]);
 assert.equal((await owner({...cook,quantity:2},409)).error,'idempotency_conflict');
 assert.equal((await owner(intent('cook',aLot,{quantity:3}),409)).error,'no_ingredients');
 const before=await owner();
 assert.deepEqual(viewStock(before),[[aLot,2,stock(3)]]);assert.equal(before.wallet,150000);
 assert.deepEqual(viewStock(await other()),otherStock);
 t.diagnostic(JSON.stringify({reconnected:viewStock(before),wallet:before.wallet,other:otherStock}));

 // Fail after the holder UPDATE, at the receipt INSERT. Retry the same bytes after rollback.
 const retry={...cook,requestId:'rollback_cook',quantity:2};
 await db.exec(`CREATE FUNCTION reject_fixture_cook() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN RAISE EXCEPTION 'fixture rollback'; END $$;
  CREATE TRIGGER reject_fixture_cook BEFORE INSERT ON v2_shop4_commands
  FOR EACH ROW WHEN (NEW.request_id='rollback_cook') EXECUTE FUNCTION reject_fixture_cook()`);
 assert.equal((await owner(retry,503)).error,'service_unavailable');
 assert.deepEqual(await owner(),before);
 assert.equal(await db.one('SELECT 1 FROM v2_shop4_commands WHERE account_id=$1 AND request_id=$2',[a,retry.requestId]),null);
 await db.exec('DROP TRIGGER reject_fixture_cook ON v2_shop4_commands');
 const spent=await owner(retry);
 assert.deepEqual(viewStock(spent.state),[[aLot,0,stock(5)]]);
 assert.equal(spent.state.wallet,150000);
 assert.equal((await db.one("SELECT count(*) AS n FROM wallet_ledger WHERE source<>'fixture'")).n,0);
 const n=await db.one('SELECT count(*) AS n FROM v2_shop4_commands WHERE request_id=$1',[cook.requestId]);
 assert.equal(n.n,2,'one committed receipt per owner');
});

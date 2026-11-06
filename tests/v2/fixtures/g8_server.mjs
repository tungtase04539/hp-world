import {createDb} from '../../../server/src/db/db.js';
import {migrate} from '../../../server/src/db/migrate.js';
import {createShop4,loadShop4Tables} from '../../../server/src/game/shop4.js';
import {register} from '../../../server/src/game/v2/registry.js';
export const front='lot.k1.g8_a',stall='lot.k3.g8_s';
export const fakeCounter=Object.freeze({
 menuFor:()=>['food_test'],
 makeCounterTask:({jobId,seed})=>({jobId,seed,rank:'chu',mode:'counter',durationS:240,orders:[{id:'order_1',foodId:'food_test'}]}),
 evaluateShift:({events,elapsedS,afkMs})=>({valid:elapsedS>=240&&afkMs<300000&&events.at(-1)?.atMs>=240000,quality:1}),
 serveCustomer:order=>{if(order.soState?.learned!==true)throw Object.assign(Error('not_learned'),{code:'not_learned'});return 1;},
});
export async function fixture(t,{N3=true,adapter=fakeCounter,oneFront=false,...options}={}){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const stops=[];await register({provide(){},onStop:fn=>stops.push(fn)},{enabled:true,features:[]});t.after(()=>stops.reverse().forEach(fn=>fn()));
 const tables=loadShop4Tables();tables.shops.inactivity.N3_requireOpenDay=N3;tables.shops.lots=[{id:front,kind:'front',zone:'k1'},{id:'lot.k1.g8_b',kind:'front',zone:'k1'},{id:stall,kind:'stall',zone:tables.shops.queue.stallZone}];
 if(oneFront)tables.shops.lots=tables.shops.lots.filter(l=>l.id!=='lot.k1.g8_b');
 let at=Date.UTC(2026,10,6,5);const positions=new Map();
 const shop=createShop4({db,tables,adapter,now:()=>at,position:async id=>positions.get(id)??null,soState:async()=>({learned:true}),...options});
 async function account({balance=100000000,deviceId=crypto.randomUUID(),level=7}={}){
  const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',$3,$3,1)",[id,'fixture:'+id,balance]);
  await db.query("INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at) VALUES($1,$2,$3,$4)",[id,Buffer.from(crypto.randomUUID()),deviceId,new Date(at+86400000)]);
  await db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',$2,0)",[id,level]);return id;
 }
 const body=(kind,args={})=>({kind,requestId:crypto.randomUUID(),...args});
 const cmd=(id,kind,args={})=>shop.command(id,body(kind,args));
 const balance=async id=>(await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance;
 const ledgerRows=async()=> (await db.query('SELECT account_id,idempotency_key,source,amount FROM wallet_ledger ORDER BY id')).rows;
 return {db,shop,tables,account,cmd,body,balance,ledgerRows,positions,now:()=>at,setNow:time=>at=time,advance:ms=>at+=ms};
}

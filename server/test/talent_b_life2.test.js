// Real LIFE2 + local PGlite, with the proposed CORE hook injected only in test.
// This does not claim that the production bridge has been connected.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createLife2} from '../src/game/life2.js';
import {reelDeadlineB} from '../src/game/talent/effects-b.js';
import {FISHING_SPOTS,MARKET} from '../../js/shared/life2.js';

test('TAL B proposed cast hook: real LIFE2 extended window, once-only reel and durable retry',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});
 t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,`fixture:${id}`]);
 let pos={...MARKET,age:0,mode:0},clock=Date.parse('2026-10-25T23:59:54+07:00'),owned=['river.t1','river.t2'];
 const tx=db.tx.bind(db);
 const bridgeDb=new Proxy(db,{get(target,key){
  if(key!=='tx')return target[key];
  return work=>tx(q=>work(new Proxy(q,{get(target,key){
   if(key!=='query')return target[key];
   return (sql,params)=>{
    if(sql.startsWith('INSERT INTO life2_casts')) {
     const expiry=reelDeadlineB({nodes:[...owned]},{biteAt:params[3].getTime(),baselineExpiresAt:params[4].getTime()});
     // Legacy shares this Date with its response. The real bridge must update
     // both persisted expiry and response from one explicit hook output.
     params[4].setTime(expiry);
     return target.query(sql,params);
    }
    return target.query(sql,params);
   };
  }})));
 }});
 const life=createLife2({db:bridgeDb,position:()=>pos,now:()=>clock});
 const command=(action,item)=>({action,item,requestId:crypto.randomUUID()});
 await life.command(id,command('buy','life2_rod_son'));await life.command(id,command('buy','life2_bait'));
 pos={...FISHING_SPOTS[0],age:0,mode:0};
 const cast=await life.command(id,command('cast',pos.id));
 const persisted=await db.one('SELECT bite_at,expires_at FROM life2_casts WHERE account_id=$1',[id]);
 assert.equal(new Date(persisted.expires_at)-new Date(persisted.bite_at),3500);
 assert.equal(Date.parse(cast.expiresAt)-Date.parse(cast.biteAt),3500);
 // Simulated reconnect: read persisted expiry; respec does not rewrite active cast.
 owned=[];clock=Date.parse(cast.biteAt)+3200;
 assert.equal(new Date(clock+7*3600000).toISOString().slice(0,10),'2026-10-26');
 const reel=command('reel',pos.id),caught=await life.command(id,reel);
 assert.equal(caught.caught,true);assert.deepEqual(await life.command(id,reel),caught);
 await assert.rejects(life.command(id,command('reel',pos.id)),/no_cast/);
 assert.equal(Number((await db.one('SELECT quantity FROM life2_items WHERE account_id=$1 AND item_id=$2',[id,caught.fishId])).quantity),1);
 const base=await life.command(id,command('cast',pos.id));
 clock=Date.parse(base.biteAt)+3200;
 assert.equal((await life.command(id,command('reel',pos.id))).caught,false);
 // Fish-sale cap remains in the original ledger, unrelated to talent allocation.
 pos={...MARKET,age:0,mode:0};
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'life2_sell',12000,99500,4)",[id,`fixture-cap:${id}`]);
 await assert.rejects(life.command(id,command('sell',caught.fishId)),/daily_cap/);
 assert.equal(Number((await db.one('SELECT quantity FROM life2_items WHERE account_id=$1 AND item_id=$2',[id,caught.fishId])).quantity),1);
});

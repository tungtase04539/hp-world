// Disposable Compose only: real HTTP commands and PG ledger, never live accounts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {post,sleep,Client,joinTicket} from '../../server/test/core_util.mjs';
import {S2C} from '../../js/shared/protocol.js';
import {createEconomy} from '../../server/src/game/economy.js';
import {THEMES,CLOTHES,PITY,drawPrize} from '../../js/shared/economy.js';

export async function verifyDemo16({db,s,auth,restart,out}) {
 const account=auth.account.id,headers={authorization:'Bearer '+auth.accessToken};
 let client;
 const connect=async()=>{const ticket=await joinTicket(s,auth.accessToken);assert.equal(ticket.status,200);client=await Client.open(s.game.replace('http:','ws:')+'/play');client.hello(ticket.body.ticket);await client.op(S2C.WELCOME);await client.op(S2C.WORLD);client.ready();await client.op(S2C.SNAPSHOT);};
 try {
 await connect();
 const evidence={scope:'Local production Compose PG17; Auth and starting capital fixtures; deterministic RNG/time simulation labelled separately',http:[],wheels:[]};
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',20000000,20000000,1)",[account,crypto.randomUUID()]);
 const read=async()=>{const r=await fetch(s.game+'/v1/economy',{headers});assert.equal(r.status,200);return r.json();};
 const send=async(action,item)=>{
  const b={action,item,requestId:crypto.randomUUID()};
  await sleep(550);
  const r=await post(s,'/v1/economy',b,headers);assert.equal(r.status,200,JSON.stringify(r.body));
  await sleep(550);
  const replay=await post(s,'/v1/economy',b,headers);assert.equal(replay.status,200);assert.deepEqual(replay.body,r.body);
  assert.equal(Number((await db.one('SELECT count(*) AS n FROM economy_receipts WHERE account_id=$1 AND request_id=$2',[account,b.requestId])).n),1);
  evidence.http.push({action,item,receipt:b.requestId,result:r.body});return r.body;
 };
 await send('buy','n2_phuong_do');await send('equip','n2_phuong_do');
 await send('rent','port_car');await send('buy','port_bike');
 for(let tier=1;tier<=3;tier++)assert.equal((await send('upgrade','port_bike')).tier,tier);
 const free=await send('spin','phuong');assert.equal(free.free,true);
 assert.equal((await send('spin','bien')).free,false);
 const {verifyWalletBrowser}=await import('./demo16_wallet_browser.mjs');
 evidence.browser=await verifyWalletBrowser({s,headers,account,out,db});
 const before=await read();client.ws.terminate();await restart();await connect();const after=await read();
 assert.equal(after.balance,before.balance);assert.equal(after.equipped,36);
 assert.deepEqual(after.items.sort(),before.items.sort());
 assert.equal(after.vehicles.find(v=>v.vehicle_id==='port_bike').tier,3);
 evidence.restartPreservesWalletWardrobeGarage=true;
 const rows=(await db.query('SELECT source,amount,balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[account])).rows;
 let sum=0;for(const row of rows){sum+=Number(row.amount);assert.equal(Number(row.balance),sum);}
 assert.equal(sum,after.balance);evidence.ledger=rows;
 // Independent simulation account, using exactly the production service against PG17.
 // Clock/RNG are injected here, never into the running server or its HTTP results.
 const id=crypto.randomUUID();
 await db.query('INSERT INTO auth.users(id) VALUES($1)',[id]);
 await db.query('INSERT INTO accounts(id) VALUES($1)',[id]);
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',20000000,20000000,1)",[id,crypto.randomUUID()]);
 let clock=Date.UTC(2026,9,26,16,59);
 const econ=createEconomy({db,now:()=>clock,random:()=>9999});
 const spin=theme=>econ.transact(id,{action:'spin',item:theme,requestId:crypto.randomUUID()});
 for(const theme of THEMES){
  let rare=0;for(let roll=0;roll<10000;roll++)if(drawPrize(theme.id,0,roll).rarity==='rare')rare++;
  assert.equal(rare,200);assert.equal(CLOTHES.filter(i=>i.theme===theme.id).reduce((n,i)=>n+i.weight,0),100);
  const first=await spin(theme.id);
  for(let n=1;n<PITY-1;n++)assert.equal((await spin(theme.id)).guaranteed,false);
  const last=await spin(theme.id);assert.equal(last.guaranteed,true);assert.equal(last.misses,0);
  const duplicate=await spin(theme.id);assert.equal(duplicate.duplicate,true);assert.equal(duplicate.refund,6000);
  evidence.wheels.push({theme:theme.id,baseRarePer10000:rare,firstFree:first.free,pityAt:PITY,duplicateRefund:duplicate.refund});
 }
 clock+=60000;assert.equal((await spin('phuong')).free,true);
 assert.equal((await spin('bien')).free,false);evidence.vnMidnightResetsOneGlobalFree=true;
 evidence.status='PASS';fs.writeFileSync(path.join(out,'demo16-economy.json'),JSON.stringify(evidence,null,2));return evidence;
 } finally {client?.ws.terminate();}
}

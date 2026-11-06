import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {startServer,FEATURES} from '../../src/main.js';
import {testConfig,openWs} from './client.mjs';
import {nullLogger} from '../../src/log.js';
import {Writer,encodePing} from '../../../js/shared/codec.js';
import {buildPlan} from '../../bots/scenarios.mjs';
import {guest,connectPlayer} from '../core_util.mjs';
import {S2C,EVENT,ACTION,CAPS} from '../../../js/shared/protocol.js';

// Read-only test instrumentation, installed before the unchanged FEATURES.
// This works at dispatch BASE and does not depend on any I1c tooling.
export async function i1OffInventory(value) {
 const prior=process.env.V2_ENABLED;
 if(value===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=value;
 const timers=[],subscriptions=new Map();
 const inspect={register(app){
  const on=app.bus.on;
  app.bus.on=(event,fn)=>{subscriptions.set(event,(subscriptions.get(event)??0)+1);const off=on(event,fn);return()=>{subscriptions.set(event,subscriptions.get(event)-1);off();};};
  for(const method of ['after','every','loop']){const original=app.timers[method];app.timers[method]=(...args)=>{timers.push([method,...args.filter(v=>typeof v!=='function')]);return original(...args);};}
 }};
 let app,ws,player;
 try {
  app=await startServer({config:testConfig({TRANSPORT:'ws',INVITE_REQUIRED:'false'}),log:nullLogger,ports:{game:0,admin:0},features:[['i1-inspect',inspect],...FEATURES]});
  await new Promise(resolve=>setTimeout(resolve,0));
  const http=[];
  for(const url of ['/v1/fleet','/v1/services','/v1/world/state','/v1/quest3/state','/v1/economy','/v1/homes','/v1/life','/v1/origin']){
   const r=await fetch(`http://127.0.0.1:${app.ports.game}${url}`);http.push([url,r.status,await r.text()]);
  }
  // Existing bot plan supplies the reproducible input; pre-HELLO PING/PONG is
  // a legacy WS path with exact bytes and no random account/session fields.
  const plan=buildPlan('smoke',{n:1,durS:1,dropPerMin:0}),frames=[],writer=new Writer(64);
  ws=await openWs(`ws://127.0.0.1:${app.ports.game}/play`);
  for(const clientT of [12345+plan.specs[0].idx,22222]){
   const waiting=new Promise(resolve=>ws.once('message',data=>resolve(Buffer.from(data))));ws.send(encodePing(writer,clientT));
   const bytes=await waiting;frames.push(bytes.toString('hex'));
  }
  // Real authenticated legacy actions, selected from the existing seeded
  // smoke cohort. Auth/JOIN responses are setup only and never retained.
  const server={app,game:`http://127.0.0.1:${app.ports.game}`,ws:`ws://127.0.0.1:${app.ports.game}`};
  const auth=await guest(server,'KhachThu');player=await connectPlayer(server,'KhachThu',{auth});
  await player.c.wait(m=>m.op===S2C.SNAPSHOT);
  const id=auth.account.id,headers={authorization:'Bearer '+auth.accessToken,'content-type':'application/json'};
  await app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'i1-off-seed','fixture',10000000,10000000,100)",[id]);
  const legacyHttp=[];
  for(const [url,body]of [['/v1/economy',null],['/v1/economy',{action:'buy',item:'port_bike',requestId:'i1_off_buy_0'}],['/v1/economy',{action:'buy',item:'port_bike',requestId:'i1_off_buy_0'}],['/v1/economy',{action:'buy',item:'port_bike',requestId:'i1_off_buy_1'}],['/v1/economy/vehicle',{item:'port_bike'}],['/v1/economy',{action:'equip',item:'none',requestId:'i1_off_equip'}]]){
   const r=await fetch(server.game+url,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});legacyHttp.push([url,r.status,await r.text()]);
  }
  const legacyFrames=[];
  for(const [reqId,type,arg]of [[101,ACTION.CAPS,CAPS.SOCIAL1],[102,ACTION.CALL_MOTO,0],[103,ACTION.DISMOUNT,0]]){
   const bytes=new Promise((resolve,reject)=>{const timer=setTimeout(()=>{player.c.ws.off('message',listener);reject(Error('legacy_action_timeout'));},5000);const listener=data=>{const b=Buffer.from(data);if(b.length>=8&&b[0]===S2C.EVENT&&b.readUInt16LE(1)===EVENT.ACTION_RESULT&&b.readInt32LE(4)===reqId){clearTimeout(timer);player.c.ws.off('message',listener);resolve(b.toString('hex'));}};player.c.ws.on('message',listener);});
   player.c.action(reqId,type,0,arg);legacyFrames.push(await bytes);
  }
  return {routes:app.http.routes,adminRoutes:app.admin.routes,timers,
   subscriptions:[...subscriptions].sort(([a],[b])=>a.localeCompare(b)),timerCount:app.timers.count,http,frames,legacyHttp,legacyFrames,plan};
 } finally {
  player?.c.terminate();ws?.terminate();await app?.stop('i1-off-inventory');
  if(prior===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=prior;
 }
}

export async function writeI1Inventory(directory){
 fs.mkdirSync(directory,{recursive:true});
 for(const value of [undefined,'0'])fs.writeFileSync(path.join(directory,`${value??'unset'}.json`),JSON.stringify(await i1OffInventory(value),null,2)+'\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await writeI1Inventory(process.argv[2]);

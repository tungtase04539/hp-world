import fs from 'node:fs';
import assert from 'node:assert/strict';
import {startServer,FEATURES} from '../../server/src/main.js';
import {testConfig} from '../../server/test/helpers/client.mjs';
import {nullLogger} from '../../server/src/log.js';
import {BENCHES,benchSeatWorld} from '../../js/shared/benches.js';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/mech/build-4',origin='http://127.0.0.1:11586';
const config=testConfig({QUEST3_ENABLED:'true',INVITE_REQUIRED:'false',GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1',PUBLIC_WS_URL:'ws://127.0.0.1:11586/play',ALLOWED_ORIGINS:'http://127.0.0.1:11580,http://127.0.0.1:11586'});
const app=await startServer({config,log:nullLogger,features:[['qa/staging',{register(app){app.provide('quest3Staging',true);}}],...FEATURES],ports:{game:11586,admin:11587}});
let g;const result={method:'real auth/HTTP/WebSocket, returning-character location and wallet fixtures; UI seated gift, 200ms delayed lost ACK, retry and reload reconnect'};
try{
 const response=await fetch(origin+'/v1/auth/guest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({nickname:'BanQuanNgo',ageBand:'18+',deviceId:'mech4-'+crypto.randomUUID()})});assert.equal(response.status,200);const who=await response.json(),id=who.account.id;
 const p=benchSeatWorld(BENCHES.findIndex(p=>p.id==='opera-tea'),0);
 await app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[p.x,p.z,id]);
 await app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,crypto.randomUUID()]);
 g=await openGame({port:11580,quality:'lite',initialStorage:{'hp3d.server':origin,'hp3d.mp.v1':JSON.stringify({[origin]:{refreshToken:who.refreshToken,account:who.account}}),'hp3d.progress.v1':JSON.stringify({flowers:2,food:true,discovered:['opera']})},extra:'&server='+encodeURIComponent(origin)});
 assert.ok(g.hpReadyMs);await g.pg.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});await g.cleanUI();await g.pg.evaluate(()=>__hp.life.open('opera-tea'));
 await g.pg.locator('[data-coach="life.cafe.join"]').click();await g.pg.waitForFunction(()=>__hp.pState.sit);
 await g.pg.locator('[data-neighbor-action="talk"]').click();await g.pg.waitForFunction(()=>document.querySelector('[data-neighbor-action="talk"]')?.disabled);
 let dropped=false;
 await g.pg.route('**/v1/life',async route=>{
  const body=route.request().postDataJSON();if(body.action!=='neighborGift'||dropped){await route.continue();return;}
  dropped=true;await route.fetch();await new Promise(resolve=>setTimeout(resolve,200));await route.abort('failed');
 });
 await g.pg.locator('[data-neighbor-gift="tea"]').click();
 const retry=g.pg.getByRole('button',{name:'Thử lại yêu cầu đang chờ',exact:true});await retry.waitFor();await retry.click();
 await g.pg.waitForSelector('[data-neighbor-choice="bells"]');await g.pg.locator('[data-neighbor-choice="bells"]').click();
 await g.pg.waitForFunction(()=>__hp.life.states.get('opera-tea')?.progress.neighbors['opera-tea'].scene===1);
 const debit=await app.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='life_drink'",[id]);assert.equal(debit.n,1);
 result.progress=await g.pg.evaluate(()=>__hp.life.states.get('opera-tea').progress);
 await g.pg.locator('[data-neighbor]').scrollIntoViewIfNeeded();await g.pg.screenshot({path:out+'/online-after.png'});
 await g.pg.reload();await g.pg.waitForFunction(()=>!!globalThis.__hp?.life,null,{timeout:120000});
 await g.pg.evaluate(()=>document.getElementById('startBtn')?.click());
 await g.pg.waitForFunction(()=>globalThis.__hp?.net?.status().conn==='live',null,{timeout:45000});
 const restored=await g.pg.evaluate(async()=>{const p=__hp.life.points.find(p=>p.id==='opera-tea');return __hp.life.command(p,'poll');});assert.equal(restored.progress.neighbors['opera-tea'].choices[0],'bells');
 result.droppedAck=dropped;result.giftDebits=debit.n;result.tier=g.tier;result.gpu=g.gpu;
 result.rawErrors=g.errors;result.expectedTransportConsole=g.errors.filter(e=>e==='console: Failed to load resource: net::ERR_FAILED');
 assert.equal(result.expectedTransportConsole.length,1);
 result.errors=g.errors.filter(e=>e!=='console: Failed to load resource: net::ERR_FAILED');assert.deepEqual(result.errors,[]);result.ok=true;
}catch(e){result.failure=e.stack;throw e;}finally{fs.writeFileSync(out+'/online.json',JSON.stringify(result,null,2));await g?.close();await app.stop();}

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {setFlagsFromString} from 'node:v8';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
import {transaction,holdTransaction,chessMove,closeViews} from './g2_places_controls.mjs';
import {LIFE_POINTS} from '../../js/shared/life.js';
import {MARKET,FISHING_SPOTS,CHECKINS,GEAR} from '../../js/shared/life2.js';
import {S2C} from '../../js/shared/protocol.js';

// Disposable HTTP/WS authority, never production Compose or a live account.
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
const {bootTestServer}=await import('../../server/test/helpers/client.mjs');
const {guest,connectPlayer,post}=await import('../../server/test/core_util.mjs');
const out=path.resolve(process.env.G2_PLACES_OUT||'C:/Users/Admin/hp-world-work/fix-build-out/online');
const port=Number(process.env.G2_PLACES_PORT||17484);
assert.ok((port>=17480&&port<=17517)||(port>=17640&&port<=17677)||(port>=17760&&port<=17797)||(port>=17760&&port<=17797),'use assigned fix-build/merge ports');fs.mkdirSync(out,{recursive:true});
const report={method:'Real Chrome through gpulock; disposable PGlite HTTP/WS authority. Initial funds/onboarding and accepted source positions are fixtures. No receipt, RNG, cast clock or reward override. One rendered player and one protocol chess peer; functional evidence only.',checks:[]};
let host,backend,g,peer,timer;const positions=new Map();
const save=()=>fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2),'utf8');
try{
 host=await serveActivities({port});
 backend=await bootTestServer({INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000'},{ports:{game:port+1,admin:port+2}});
 const chess=LIFE_POINTS.find(p=>p.id==='chess-opera');
 const account=async name=>{const auth=await guest(backend,name);await backend.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[chess.x,chess.z,auth.account.id]);await backend.app.db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true) ON CONFLICT(account_id) DO UPDATE SET step=13,finished=true',[auth.account.id]);positions.set(auth.account.id,chess);return auth;};
 const a=await account('BanKiemTra'),b=await account('BanCoHai');
 await backend.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',40000,40000,1)",[a.account.id,crypto.randomUUID()]);
 timer=setInterval(()=>{for(const [id,pos] of positions){const s=backend.app.get('sessions').byAccount.get(id);if(s?.entity){Object.assign(s.entity,{x:pos.x,z:pos.z,mode:0});s.lastAcceptT=backend.app.nowMs();}}},100);
 peer=await connectPlayer(backend,'BanCoHai',{auth:b});await peer.c.op(S2C.SNAPSHOT);
 g=await openGame({port,quality:'lite',qa:false,publicEntry:true,blockServiceWorkers:true,viewport:{width:1280,height:850},extra:'&assetsrc=pages&server='+encodeURIComponent(backend.game),initialStorage:{'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:a.refreshToken,account:a.account}}),'hp3d.coach.enabled':'false'}});
 assert.ok(g.hpReadyMs,JSON.stringify(g.errors));const p=g.pg;await p.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:45000});await g.cleanUI();
 const relocate=async point=>{
  await closeViews(p);positions.set(a.account.id,point);
  const session=backend.app.get('sessions').byAccount.get(a.account.id);
  // Public online clients deliberately reject __hp.teleport. Use the existing
  // server CORRECT/ACK path for this explicitly labelled position fixture.
  backend.app.get('platformTeleport').move(session,{entity:{x:point.x-1.5,z:point.z}});
  await p.waitForFunction(v=>Math.hypot(__hp.pState.pos.x-v.x,__hp.pState.pos.z-v.z)<1,point);
 };
 const leisure=async coach=>{await p.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('activities',{activity:'thu-vui'}));await p.locator(`.a4-life-list [data-coach="${coach}"]`).click();await p.locator('#activityOverlay[open]').waitFor();};
 const call=(action,extra={})=>post(backend,'/v1/life',{point:chess.id,action,requestId:crypto.randomUUID(),...extra},{authorization:'Bearer '+b.accessToken});
 await p.evaluate(()=>__hp.life.open('chess-opera'));await p.locator('[data-coach="life.chess.join"]').click();await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.you>=0);assert.equal((await call('join')).status,200);await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.players===2);
 await chessMove(p,54,45);await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply===1);assert.equal((await call('move',{from:27,to:36})).status,200);await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply===2);assert.equal((await call('resign')).status,200);await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.winner==='red');
 report.achievement=await backend.app.db.one("SELECT value FROM life_achievements WHERE account_id=$1 AND achievement='garden_chess'",[a.account.id]);assert.equal(report.achievement.value,1);await p.screenshot({path:path.join(out,'chess-award.png')});report.checks.push('Current chess DOM makes legal move; real peer reply/resign grants garden_chess');save();
 await relocate(CHECKINS[0]);await leisure('life.checkin.tab');await transaction(p,p.locator('[data-coach="life.checkin"]'),'stamp');assert.ok(await backend.app.db.one("SELECT stamp_id FROM life2_stamps WHERE account_id=$1 AND stamp_id='opera'",[a.account.id]));await p.screenshot({path:path.join(out,'checkin.png')});report.checks.push('Current directory row opens check-in and persists stamp receipt');save();
 await relocate(MARKET);await leisure('life.view.tam_bac_ke_3');await transaction(p,p.getByRole('button',{name:/^Mua cần ·/}),'buy');await p.getByRole('button',{name:/^Mua cần ·/}).waitFor({state:'detached'});await transaction(p,p.getByRole('button',{name:/^Mua 5 mồi ·/}),'buy');await p.locator('.hobby-gear').getByText('5',{exact:true}).waitFor();
 await relocate(FISHING_SPOTS[0]);await leisure('life.view.tam_bac_ke_1');await transaction(p,p.locator('[data-coach="life.fish.cast"]'),'cast');await p.locator('.hobby-status[data-hot="true"]').waitFor({timeout:20000});await p.getByRole('button',{name:'Giật ngay!',exact:true}).click();report.catch=await holdTransaction(p,p.getByRole('button',{name:'Giữ để kéo dây',exact:true}),'reel');assert.equal(report.catch.caught,true);await p.locator('.hobby-caught').waitFor();await p.screenshot({path:path.join(out,'fish-caught.png')});
 await relocate(MARKET);await leisure('life.view.tam_bac_ke_3');await p.locator('.hobby-bag summary').click();report.sale=await transaction(p,p.getByRole('button',{name:'Bán',exact:true}),'sell');assert.ok(report.sale.earned>0);
 report.receipts=(await backend.app.db.query('SELECT request_id,intent,result FROM life2_receipts WHERE account_id=$1 ORDER BY created_at',[a.account.id])).rows;assert.equal(report.receipts.length,6);
 report.wallet=(await backend.app.db.query("SELECT source,amount,balance FROM wallet_ledger WHERE account_id=$1 AND source IN ('life2_buy','life2_sell') ORDER BY id",[a.account.id])).rows;assert.deepEqual(report.wallet.map(r=>Number(r.amount)),[-GEAR.rod.price,-GEAR.bait.price,report.sale.earned]);
 assert.equal((await backend.app.db.one('SELECT quantity FROM life2_items WHERE account_id=$1 AND item_id=$2',[a.account.id,report.catch.fishId])).quantity,0);await p.screenshot({path:path.join(out,'fish-sale.png')});report.checks.push('Real buy debits, live bite/hook, held mouse reel receipt, fish inventory and sale credit agree');
 report.gpu=g.gpu;report.tier=g.tier;report.errors=g.errors;report.failedResponses=g.failedResponses;assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);report.status='PASS';
}catch(e){report.status='FAIL';report.error=e.stack;await g?.pg.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});if(g)report.dom=await g.pg.evaluate(()=>document.body.innerText.slice(-6500)).catch(()=>null);process.exitCode=1;}
finally{save();await g?.close();clearInterval(timer);peer?.c.ws?.terminate();await backend?.app.stop();if(host)await new Promise(r=>host.close(r));console.log(JSON.stringify({status:report.status,checks:report.checks,error:report.error},null,2));}

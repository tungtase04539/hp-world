import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setFlagsFromString} from 'node:v8';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
import {FISHING_SPOTS} from '../../js/shared/life2.js';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
const {bootTestServer,getJson}=await import('../../server/test/helpers/client.mjs');
const {guest}=await import('../../server/test/core_util.mjs');
const port=Number(process.env.ACT_B_ONLINE_PORT||16964);
const out=process.env.ACT_B_ONLINE_OUT||'C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-b';
fs.mkdirSync(out,{recursive:true});
const host=await serveActivities({port});let backend,g;
const report={method:'Real test PGlite/HTTP/WS and rendered browser. Initial wallet/onboarding and explicit accepted-position fixtures only. No cast/result/clock/RNG override.',receipts:[]};
try{
 backend=await bootTestServer({INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000'},{ports:{game:port+1,admin:port+2}});
 const auth=await guest(backend,'BanCauCa');
 await backend.app.db.query('UPDATE characters SET pos_x=-1056,pos_z=210,yaw=0 WHERE account_id=$1',[auth.account.id]);
 await backend.app.db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true) ON CONFLICT(account_id) DO UPDATE SET step=13,finished=true',[auth.account.id]);
 await backend.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',40000,40000,1)",[auth.account.id,crypto.randomUUID()]);
 g=await openGame({port,quality:'lite',qa:false,publicEntry:true,blockServiceWorkers:true,viewport:{width:1280,height:720},extra:'&assetsrc=pages&qaTier=2&server='+encodeURIComponent(backend.game),initialStorage:{'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:auth.refreshToken,account:auth.account}}),'hp3d.coach.enabled':'false'}});
 assert.ok(g.hpReadyMs,JSON.stringify(g.errors));const p=g.pg;await p.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:45000});await g.cleanUI();
 p.on('response',async response=>{if(!response.url().endsWith('/v1/life2')||response.request().method()!=='POST')return;const data=await response.json().catch(()=>null);if(data)report.receipts.push({status:response.status(),...data});});
 const open=async()=>p.evaluate(async()=>{(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:'shop'});});await open();
 await p.locator('.gear-row[data-item="life2_rod_son"]').getByRole('button',{name:/Mua ·/}).click();await p.locator('.gear-row[data-item="life2_rod_son"]').getByRole('button',{name:'Dùng ngay',exact:true}).click();await p.getByRole('button',{name:'Mồi câu',exact:true}).click();await p.locator('.gear-row[data-item="life2_bait"]').getByRole('button',{name:/Mua ·/}).click();
 const headers={authorization:'Bearer '+auth.accessToken};let state=await getJson(backend.game+'/v1/life2',{headers});assert.ok(state.body.items.some(i=>i.item_id==='life2_rod_son'&&i.quantity===1));
 // Server's existing QA accepted-position fixture; client still sends real movement.
 const sess=backend.app.get('sessions').byAccount.get(auth.account.id);assert.ok(sess);
 await p.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();});
 const point=FISHING_SPOTS[0];
 // platformTeleport visits beside a target (+1.5m X). Compensate exactly as
 // the release harness does; CORRECT/ACK still moves the real client.
 backend.app.get('platformTeleport').move(sess,{entity:{x:point.x-1.5,z:point.z}});
 await p.waitForFunction(point=>Math.hypot(__hp.pState.pos.x-point.x,__hp.pState.pos.z-point.z)<1,point);await open();
 await p.locator('[data-coach="life.fish.cast"]').click();await p.locator('.hobby-fishing-field[data-phase="waiting"]').waitFor();await p.screenshot({path:out+'/online-fish-waiting.png',scale:'css'});
 await p.locator('.hobby-fishing-field[data-phase="bite"]').waitFor({timeout:20000});await p.locator('[data-coach="life.fish.cast"]').click();await p.locator('.hobby-reel').waitFor();
 const r=await p.locator('[data-coach="life.fish.cast"]').boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.locator('.hobby-caught').waitFor();await p.mouse.up();await p.screenshot({path:out+'/online-fish-caught.png',scale:'css'});
 state=await getJson(backend.game+'/v1/life2',{headers});report.inventory=state.body.items;assert.equal(state.body.items.filter(i=>i.item_id.startsWith('fish_')).reduce((n,i)=>n+i.quantity,0),1);assert.equal(state.body.cast,null);
 report.tier=g.tier;report.gpu=g.gpu;report.errors=g.errors;report.failedResponses=g.failedResponses;assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);report.ok=true;console.log(JSON.stringify(report,null,2));
}catch(e){report.error=e.stack;if(g)report.failure=await g.pg.evaluate(()=>({position:{x:__hp.pState.pos.x,z:__hp.pState.pos.z},focused:document.activeElement?.outerHTML,activity:document.getElementById('activityOverlay')?.textContent})).catch(()=>null);throw e;}finally{fs.writeFileSync(out+'/online.json',JSON.stringify(report,null,2));await g?.close();await backend?.app.stop();await new Promise(r=>host.close(r));}

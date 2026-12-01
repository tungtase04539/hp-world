import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setFlagsFromString} from 'node:v8';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
import {LIFE_POINTS} from '../../js/shared/life.js';
import {S2C} from '../../js/shared/protocol.js';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
// Wall-clock-only morning fixture, installed before authority captures Date.now.
const NativeDate=Date,offset=NativeDate.parse('2026-10-25T06:00:00+07:00')-NativeDate.now();
globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}};
const {bootTestServer}=await import('../../server/test/helpers/client.mjs');
const {guest,connectPlayer,post,clk}=await import('../../server/test/core_util.mjs');
const port=Number(process.env.ACT_A_ONLINE_PORT||16942);
const out=process.env.ACT_A_ONLINE_OUT||'C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-a';
fs.mkdirSync(out,{recursive:true});
const report={method:'Real local HTTP/WS/PGlite authority and rendered WebGL controls. Starting positions, onboarding, initial wallet and VN morning wall clock are QA fixtures; no activity responses fabricated.',checks:[],runs:[]};
const save=()=>fs.writeFileSync(out+'/online.json',JSON.stringify(report,null,2));
const host=await serveActivities({port});let backend,g;const peers=[],timers=[];
try{
 backend=await bootTestServer({INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000'},{ports:{game:port+1,admin:port+2}});
 const account=async(name,point)=>{const a=await guest(backend,name);await backend.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[point.x,point.z,a.account.id]);await backend.app.db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true) ON CONFLICT(account_id) DO UPDATE SET step=13,finished=true',[a.account.id]);return a;};
 const call=(auth,id,action,extra={})=>post(backend,'/v1/life',{point:id,action,requestId:crypto.randomUUID(),...extra},{authorization:'Bearer '+auth.accessToken});
 for(const [kind,id]of [['cafe','opera-tea'],['exercise','exercise-lake'],['shuttle','shuttle-opera']]){
  console.log('Online',kind);const point=LIFE_POINTS.find(p=>p.id===id),a=await account('Ban'+kind,point);
  if(kind==='cafe')await backend.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[a.account.id,crypto.randomUUID()]);
  g=await openGame({port,quality:'lite',qa:false,publicEntry:true,viewport:{width:1280,height:720},blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=12&timefreeze=1&server='+encodeURIComponent(backend.game),initialStorage:{'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:a.refreshToken,account:a.account}}),'hp3d.coach.enabled':'false'}});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));const p=g.pg;
  await p.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:45000});await g.cleanUI();
  await p.evaluate(id=>{document.querySelector('[data-coach="resident.later"]')?.click();__hp.life.open(id);},id);await p.locator('#activityOverlay[open]').waitFor();
  if(kind==='cafe'){
   assert.equal(await p.locator('.act-life-wallet').count(),0,'unknown balance stays absent');
   await p.locator('[data-action=join]').click();await p.waitForFunction(()=>__hp.pState.sit===true);
   await p.locator('[data-action=chat]').waitFor({state:'visible'});assert.match(await p.locator('[data-action=order]').getAttribute('class'),/act-primary/);
   await p.locator('[data-action=drink-tea]').click();await p.locator('[data-action=order]').click();await p.waitForFunction(()=>__hp.life.states.get('opera-tea')?.progress?.drink?.balance===97000);
   assert.match(await p.locator('.act-life-wallet').innerText(),/97.000/);assert.ok((await call(a,id,'poll')).body.progress.drink.balance===97000);
   report.checks.push('Cafe: actual D1 seat, drink receipt and 3000 debit; wallet hidden before authority returns balance.');
  }else if(kind==='exercise'){
   await p.locator('[data-action=exercise]').click();await p.waitForFunction(()=>__hp.life.states.get('exercise-lake')?.progress?.exercise);
   await p.waitForFunction(()=>document.activeElement?.dataset.action==='beat-main');
   let hit=false;
   for(let n=0;n<4&&!hit;n++){
    const s=(await call(a,id,'poll')).body,delay=1000-((Date.now()-s.progress.exercise.start)%1000);await p.waitForTimeout(Math.max(0,delay-50));
    await p.keyboard.press('Space');await p.waitForTimeout(100);hit=(await call(a,id,'poll')).body.progress.exercise.hits>0;
   }
   assert.ok(hit);report.checks.push('Exercise: real HTTP authority in 05:00–07:00 accepts Space and increments hits.');
  }else{
   await p.locator('[data-action=join]').click();await p.waitForFunction(()=>__hp.life.states.get('shuttle-opera')?.you===0);
   // First contact uses the actual fallback NPC; then add a second real WS peer.
   const kick=async()=>{
    for(let n=0;n<5;n++){
     const s=(await call(a,id,'poll')).body;if(s.flight?.to!==0){await p.waitForTimeout(700);continue;}
     const delay=s.flight.at+1600-Date.now();if(delay>0)await p.waitForTimeout(Math.max(0,delay-40));
     await p.locator('[data-action=kick]').click();await p.waitForTimeout(100);
     const after=(await call(a,id,'poll')).body;if(after.hits>s.hits&&after.flight.from===0)return after;
    }throw Error('No actual shuttle hit');
   };
   await kick();await p.screenshot({path:out+'/online-shuttle-npc.png'});
   const b=await account('BanCauHai',point),peer=await connectPlayer(backend,b.account.nickname,{auth:b});peers.push(peer);await peer.c.op(S2C.SNAPSHOT);
   const send=()=>peer.c.state({x:peer.welcome.spawn.x,z:peer.welcome.spawn.z,clientMs:clk()});send();timers.push(setInterval(send,300));await p.waitForTimeout(150);
   assert.equal((await call(b,id,'join')).status,200);await p.waitForFunction(()=>__hp.life.states.get('shuttle-opera')?.players===2);
   let current=(await call(a,id,'poll')).body;
   if(current.flight.to===1){const delay=current.flight.at+1600-Date.now();if(delay>0)await p.waitForTimeout(delay);const reply=await call(b,id,'kick');assert.equal(reply.status,200,JSON.stringify(reply.body));}
   const state=await kick();if(state.flight.to===1){const delay=state.flight.at+1600-Date.now();if(delay>0)await p.waitForTimeout(delay);const reply=await call(b,id,'kick');assert.equal(reply.status,200,JSON.stringify(reply.body));}
   report.checks.push('Shuttle: actual NPC fallback, two real HTTP/WS participants, timed rendered kick and peer return.');
  }
  await p.screenshot({path:out+'/online-'+kind+'.png',scale:'css'});
  if(kind==='cafe'){
   // cleanUI hides the HUD ancestor for evidence shots; restore it before
   // checking the real chat form's visibility rather than weakening the check.
   await p.evaluate(()=>document.getElementById('hud')?.style.removeProperty('display'));
   await p.locator('[data-action=chat]').click();assert.equal(await p.locator('#activityOverlay').count(),0);assert.equal(await p.locator('#chatForm').isVisible(),true);assert.equal(await p.locator('.chatChanBtn.on[data-chan=bench]').count(),1);
   await p.screenshot({path:out+'/online-cafe-chat.png',scale:'css'});report.checks.push('Cafe table chat opens after the Bench channel becomes available, selects Bench, and preserves existing chat permissions.');
  }
  report.runs.push({kind,tier:g.tier,gpu:g.gpu,errors:g.errors,failedResponses:g.failedResponses});assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);save();
  await g.close();g=null;
 }
 report.ok=true;
}catch(e){report.error=e.stack;if(g)await g.pg.screenshot({path:out+'/online-failure.png'}).catch(()=>{});throw e;}
finally{save();for(const timer of timers)clearInterval(timer);for(const peer of peers)peer.c.ws.close();await g?.close();await backend?.app.stop();await new Promise(r=>host.close(r));}

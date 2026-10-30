// FIX-INPUT R2: actual Chrome input; no position/progress fixtures.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {openGame} from './launch.mjs';
process.env.HPW_TOUCH_SERVE_ONLY='1';
const port=Number(process.env.FIXINPUT_PORT||16814);
assert.ok(Number.isInteger(port)&&port>=1024&&port<=65532,'FIX-INPUT loopback port');
process.env.HPW_TOUCH_PORT=String(port);
const {server}=await import('./ui3_touch_review.mjs');
const out=process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/fix-input-r2/final';
fs.mkdirSync(out,{recursive:true});
const report={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),runs:[]};
let game,fixture;
const save=()=>fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));
try{
for(const mobile of [true,false]){
 game=await openGame({port,mobile,quality:'lite',viewport:mobile?{width:390,height:844}:{width:1280,height:720},seed:314159,extra:'&qaTier=1&time=12&timefreeze=1',blockServiceWorkers:true});
 const p=game.pg,row={mobile,tier:game.tier,gpu:game.gpu,checks:[]};report.runs.push(row);save();assert.ok(game.hpReadyMs);
 await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.skip"]')?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
 await p.waitForTimeout(1200);
 if(mobile){
  await p.evaluate(async()=>{const i=await import('/js/input.js');window.probe=[];window.probeEnabled=true;for(const id of ['btnJumpT','btnHorn','ctxBtn','btnRideT'])for(const type of ['pointerdown','click'])document.getElementById(id).addEventListener(type,e=>{if(probeEnabled)probe.push({id,type,detail:e.detail,jump:i.consumeJump(),interact:i.consumeInteract(),auto:i.isAutoRun()});});});
  const cdp=await game.ctx.newCDPSession(p);
  let touchTheme;
  async function twoFinger(id,throttle=false,fullRun=false){
   const b=await p.locator('#'+id).boundingBox();assert.ok(b,id);
   let first={id:1,x:88,y:708};
   // Riding throttle and steering now share the joystick. Keep the same held
   // movement and immediate edge assertions for the second finger.
   await p.evaluate(()=>{probe.length=0;});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first]});
   first={...first,y:first.y-(fullRun?60:throttle?45:30)};await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[first]});
   if(fullRun)await p.waitForTimeout(1100);
   const second={id:2,x:b.x+b.width/2,y:b.y+b.height/2};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first,second]});
   const immediate=await p.evaluate(()=>({events:[...probe],forward:__hp.input.forward,auto:probe.at(-1)?.auto}));
   await p.screenshot({path:`${out}/two-fingers-${touchTheme}-${id}.png`});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[first]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await p.waitForTimeout(150);
   const events=await p.evaluate(()=>probe);assert.equal(events.filter(e=>e.type==='pointerdown').length,1,id);row.checks.push({id,theme:touchTheme,immediate,events});save();return immediate;
  }
  // Check the actual hero interaction in both themes before the vehicle/run
  // probes move the player away and replace it with the nearby vehicle slot.
  for(touchTheme of ['day','night']){
   await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');document.dispatchEvent(new Event('hp:hud-wake'));},touchTheme);
   await p.waitForTimeout(800);
   const context=await twoFinger('ctxBtn');assert.equal(context.events[0].interact,true);assert.ok(context.forward>0,'joystick remains held while the hero interaction is pressed');
  }
  for(touchTheme of ['day','night']){
  await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');document.dispatchEvent(new Event('hp:hud-wake'));},touchTheme);
  await p.waitForTimeout(800);
  if(await p.evaluate(async()=>(await import('/js/input.js')).isAutoRun()))await p.evaluate(async()=>(await import('/js/input.js')).setAutoRun(false));
  const jump=await twoFinger('btnJumpT');assert.equal(jump.events[0].jump,true);assert.ok(jump.forward>0,'joystick remains held while jump pressed');
  const run=await twoFinger('btnJumpT',false,true);assert.equal(run.auto,true,'full stick replaces the removed Run button');assert.equal(run.events[0].jump,true);assert.ok(run.forward>0);
  // End the completed Run probe before preparing the next real vehicle action.
  // Otherwise auto-run continues during screenshots and can leave a parked bike behind.
  await p.evaluate(async()=>{(await import('/js/input.js')).setAutoRun(false);document.getElementById('btnMoto').click();});
  await p.waitForSelector('#btnRideT[data-vehicle-state="enter"]');
  await twoFinger('btnRideT');
  // The enter edge is consumed by the probe, just like the dismount below.
  // Held movement can cross the 12m vehicle range during the screenshot. A
  // Call tap then parks a vehicle; follow its real Enter state before mounting.
  if(!await p.evaluate(()=>!!__hp.pState.mounted)){
   await p.evaluate(()=>{probeEnabled=false;});
   if(await p.locator('#btnRideT').getAttribute('data-vehicle-state')==='call'){
    await p.locator('#btnRideT').tap();
    await p.waitForFunction(()=>document.getElementById('btnRideT').dataset.vehicleState==='enter');
   }
   await p.locator('#btnRideT').tap();
  }
  await p.waitForFunction(()=>!!__hp.pState.mounted);
  await p.evaluate(()=>{probeEnabled=true;});
  const horn=await twoFinger('btnHorn',true);assert.equal(horn.events[0].jump,true);assert.ok(horn.forward>0,'throttle remains held while horn pressed');
  assert.equal((await twoFinger('btnRideT',true)).events[0].interact,true);
  // Probe consumes interaction; dispatch it through the real context action again.
  await p.evaluate(()=>{probeEnabled=false;});await p.locator('#btnRideT').tap();await p.waitForFunction(()=>!__hp.pState.mounted);await p.evaluate(()=>{probeEnabled=true;});
  // Near the parked vehicle the same slot uses the original interaction edge.
  assert.equal((await twoFinger('btnRideT')).events[0].interact,true);
  await p.evaluate(()=>{probeEnabled=false;});await p.locator('#btnRideT').tap();await p.waitForFunction(()=>!!__hp.pState.mounted);await p.locator('#btnRideT').tap();await p.waitForFunction(()=>!__hp.pState.mounted);await p.evaluate(()=>{probeEnabled=true;});
  }
  for(const key of ['Enter','Space']){
   await p.evaluate(()=>{probe.length=0;});await p.locator('#btnJumpT').focus();await p.keyboard.press(key);
   const events=await p.evaluate(()=>probe);assert.equal(events.length,1);assert.equal(events[0].type,'click');row.checks.push({keyboard:key,events});
  }
  await cdp.detach();
 }else{
  // Startup opens the story asynchronously; wait until it has mounted before
  // testing quest-menu Escape ownership, otherwise that open can hide our menu.
  await p.waitForSelector('#story3-panel',{state:'attached',timeout:60000});
  await p.waitForSelector('#dot3q-host:not([hidden])',{state:'attached'});
  await p.evaluate(()=>document.getElementById('btnQuest3').click());await p.waitForSelector('.dot3q-menu:not([hidden])');await p.keyboard.press('Escape');assert.equal(await p.locator('.dot3q-menu:not([hidden])').count(),0);assert.equal(await p.locator('#hud-pc-menu').evaluate(n=>n.open),false);
  await p.evaluate(()=>document.getElementById('btnQuest3').click());await p.locator('.dot3q-menu button').filter({hasText:/Sổ nhiệm vụ|Quest book/}).click();await p.waitForSelector('.dot3q-book:not([hidden])');await p.keyboard.press('Escape');assert.equal(await p.locator('.dot3q-book:not([hidden])').count(),0);
  await p.keyboard.down('w');await p.keyboard.press('Escape');await p.waitForSelector('#hud-pc-menu[open]');assert.equal(await p.evaluate(()=>__hp.input.forward),0);await p.keyboard.up('w');await p.screenshot({path:out+'/pc-menu.png'});
  const before=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));await p.keyboard.down('w');await p.waitForTimeout(300);await p.keyboard.up('w');const after=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));assert.deepEqual(after,before);
  await p.locator('#hud-pc-menu button').first().focus();await p.keyboard.press('Space');assert.equal(await p.locator('#hud-pc-menu').evaluate(n=>n.open),false);
  await p.keyboard.press('Escape');await p.locator('#hud-pc-menu button').first().focus();await p.keyboard.press('Enter');assert.equal(await p.locator('#hud-pc-menu').evaluate(n=>n.open),false);row.checks.push({id:3,result:'quest menu/book Escape then city menu works'},{id:11,before,after,nativeSpaceEnter:'passed'});
  await p.evaluate(async()=>{const m=await import('/js/map2/index.js');await m.setDestination({x:15,z:250,label:'QA route'});window.turnMutations=0;const t=document.getElementById('map2Turn');window.turnWatch=new MutationObserver(rs=>turnMutations+=rs.length);turnWatch.observe(t,{childList:true});});await p.waitForTimeout(1200);
  const turn=await p.evaluate(()=>{turnMutations=0;window.turnIcon=document.querySelector('#map2Turn .u3-icon');if(!turnIcon)throw Error('missing guidance icon');return document.getElementById('map2Turn').textContent;});await p.waitForTimeout(1500);const churn=await p.evaluate(()=>({mutations:turnMutations,same:turnIcon===document.querySelector('#map2Turn .u3-icon'),text:document.getElementById('map2Turn').textContent}));assert.equal(churn.mutations,0);assert.equal(churn.same,true);row.checks.push({id:16,turn,churn});
 }
 for(const theme of ['day','night']){await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');document.dispatchEvent(new Event('hp:hud-wake'));},theme);await p.waitForTimeout(800);await p.screenshot({path:`${out}/${mobile?'touch':'pc'}-${theme}.png`});}
 row.errors=game.errors;row.failedResponses=game.failedResponses;save();assert.deepEqual(game.errors,[]);assert.deepEqual(game.failedResponses,[]);await game.close();game=null;
}
// Real online guest / HTTP wallet. Forward the landing status probe to its
// actual API because this source-only HTTP server has no API routes.
const {bootTestServer}=await import('../../server/test/helpers/client.mjs');const {guest}=await import('../../server/test/core_util.mjs');
fixture=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:port+2,admin:port+3}});
const auth=await guest(fixture,'InputReview'),economy=[];
game=await openGame({port,quality:'lite',viewport:{width:1280,height:720},initialStorage:{'hp3d.mp.v1':JSON.stringify({[fixture.game]:{refreshToken:auth.refreshToken,account:auth.account}})},extra:'&qaTier=1&time=12&timefreeze=1&server='+encodeURIComponent(fixture.game),blockServiceWorkers:true,beforeNavigate:async p=>{p.on('request',r=>{if(new URL(r.url()).pathname==='/v1/economy')economy.push(Date.now());});await p.route('**/v1/status',async r=>r.fulfill({response:await r.fetch({url:fixture.game+'/v1/status'})}));}});
const p=game.pg;await p.waitForFunction(()=>__hp.net?.status().mode==='online');await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('[data-coach="resident.skip"]')?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
await p.waitForTimeout(1000);await p.evaluate(()=>document.getElementById('btnChat').click());await p.waitForFunction(()=>!!document.querySelector('#chatBox.open'));await p.keyboard.press('Escape');await p.waitForTimeout(150);assert.equal(await p.locator('#hud-pc-menu').evaluate(n=>n.open),false);await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('#chatBox.open'));assert.equal(await p.locator('#hud-pc-menu').evaluate(n=>n.open),false);
await p.keyboard.press('t');await p.waitForSelector('#chatBox.open');await p.keyboard.press('Escape');await p.keyboard.press('Escape');
while(economy.length<2&&Date.now()-(economy[0]||game.t0)<67000)await p.waitForTimeout(500);
assert.equal(economy.length,2);assert.ok(economy[1]-economy[0]>=59000);
report.runs.push({online:true,tier:game.tier,gpu:game.gpu,checks:[{id:3,guestChatEscape:'passed'},{id:5,economyElapsedMs:economy.map(t=>t-economy[0])}],errors:game.errors,failedResponses:game.failedResponses});save();assert.deepEqual(game.errors,[]);assert.deepEqual(game.failedResponses,[]);await game.close();game=null;await fixture.app.stop();fixture=null;
const diag=await promisify(execFile)(process.execPath,['tools/diag.mjs','--port',String(port),'--quality','lite'],{maxBuffer:4*1024*1024,windowsHide:true});fs.writeFileSync(out+'/diag-lite.log',diag.stdout+diag.stderr);report.diag='passed';
report.status='passed';
}catch(e){report.failure=e.stack;await game?.pg.screenshot({path:out+'/failure.png'}).catch(()=>{});throw e;}
finally{save();await game?.close();await fixture?.app.stop();await new Promise(r=>server.close(r));}

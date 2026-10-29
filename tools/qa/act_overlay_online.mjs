import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setFlagsFromString} from 'node:v8';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
import {LIFE_POINTS} from '../../js/shared/life.js';
import {S2C} from '../../js/shared/protocol.js';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
const {bootTestServer}=await import('../../server/test/helpers/client.mjs');
const {guest,connectPlayer,post,clk}=await import('../../server/test/core_util.mjs');
const port=Number(process.env.ACT_ONLINE_PORT||16901);
const out=process.env.ACT_ONLINE_OUT||'C:/Users/Admin/hp-world-work/phaseD/ui3/act-overlay';
fs.mkdirSync(out,{recursive:true});
const report={method:'Real rendered WebGL client + real HTTP/WS/PGlite peer and late spectator. Only starting character position/onboarding fixtures; no invented board, receipt or move result. Rejection uses an actual stale poll followed by a real concurrent move, with 300ms request latency.',checks:[]};
const save=()=>fs.writeFileSync(out+'/online.json',JSON.stringify(report,null,2));
const host=await serveActivities({port});let backend,g;const timers=[],peers=[];
try{
 backend=await bootTestServer({INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000'},{ports:{game:port+1,admin:port+2}});
 const point=LIFE_POINTS.find(p=>p.id==='chess-opera');
 const account=async name=>{const a=await guest(backend,name);await backend.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[point.x,point.z,a.account.id]);await backend.app.db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true) ON CONFLICT(account_id) DO UPDATE SET step=13,finished=true',[a.account.id]);return a;};
 const a=await account('BanCoMot'),b=await account('BanCoHai'),c=await account('NguoiXem');
 const peer=async auth=>{const p=await connectPlayer(backend,auth.account.nickname,{auth});peers.push(p);await p.c.op(S2C.SNAPSHOT);const send=()=>p.c.state({x:p.welcome.spawn.x,z:p.welcome.spawn.z,clientMs:clk()});send();timers.push(setInterval(send,300));return p;};
 await peer(b);await peer(c);
 const call=(auth,action,extra={})=>post(backend,'/v1/life',{point:point.id,action,requestId:crypto.randomUUID(),...extra},{authorization:'Bearer '+auth.accessToken});
 const launch=async auth=>{
  console.log('Opening online rendered player');
  g=await openGame({port,quality:'lite',qa:false,publicEntry:true,viewport:{width:1280,height:720},blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=12&timefreeze=1&server='+encodeURIComponent(backend.game),initialStorage:{'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:auth.refreshToken,account:auth.account}}),'hp3d.coach.enabled':'false'},beforeNavigate:async page=>page.on('pageerror',error=>console.error(error.message))});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));await g.pg.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:45000});
  await g.cleanUI();await g.pg.evaluate(()=>{document.querySelector('[data-coach="resident.later"]')?.click();__hp.life.open('chess-opera');});await g.pg.locator('#activityOverlay[open]').waitFor();
  report.tier=g.tier;report.gpu=g.gpu;
 };
 await launch(a);const p=g.pg;console.log('Online player connected');
 await p.locator('[data-coach="life.chess.join"]').click();await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.you===0);
 assert.equal((await call(b,'join')).status,200);
 await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.players===2);
 const move=async(from,to)=>{await p.locator(`.xq-piece:not([data-dying])[data-square="${from}"]`).click();await p.locator(`.xq-piece:not([data-dying])[data-square="${to}"]:visible,.xq-spot[data-square="${to}"]:visible`).click();};
 await move(54,45);await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply===1);
 assert.equal((await call(b,'move',{from:27,to:36})).status,200);
 await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply===2);
 await p.screenshot({path:out+'/online-two-players-last.png'});
 assert.deepEqual((await call(c,'poll')).body.game.last,{from:27,to:36});
 report.checks.push('Two real online players alternate legal moves; late HTTP/WS spectator sees last and moveLog');save();
 // Hold one genuine poll response before a concurrent red move. Its contents
 // are fetched from the real server, not mocked; the next user action is stale.
 let enter,release,held=false,hold=true;const entered=new Promise(r=>enter=r),gate=new Promise(r=>release=r);
 await p.route(backend.game+'/v1/life',async route=>{
  const body=route.request().postDataJSON();
  if(body.action==='poll'&&hold&&!held){held=true;const response=await route.fetch();enter();await gate;await route.fulfill({response});}
  else {if(body.action==='move')await new Promise(r=>setTimeout(r,300));await route.continue();}
 });
 await entered;assert.equal((await call(a,'move',{from:56,to:47})).status,200);hold=false;release();
 await p.waitForTimeout(80);
 await p.locator('.xq-piece[data-square="58"]').evaluate(e=>globalThis.__rollbackPiece=e);
 await move(58,49);
 assert.equal(await p.evaluate(()=>__rollbackPiece.dataset.square),'49','optimistic movement occurs before server receipt');
 await p.waitForFunction(()=>globalThis.__rollbackPiece?.dataset.square==='58');
 assert.ok(await p.evaluate(()=>__rollbackPiece.isConnected),'rollback preserves original piece DOM');
 assert.match(await p.locator('.life-notice').innerText(),/Chờ đến lượt/);
 await p.screenshot({path:out+'/online-rejected-rollback.png'});
 await p.waitForFunction(()=>__hp.life.states.get('chess-opera').game.ply===3);
 report.checks.push('Actual wait_turn rejection restores same piece DOM after an observable optimistic move, with Vietnamese error');
 assert.equal((await call(b,'move',{from:29,to:38})).status,200);
 await p.waitForFunction(()=>__hp.life.states.get('chess-opera').game.ply===4);
 await p.keyboard.press('Escape');assert.equal(await p.locator('#activityOverlay').count(),0);
 assert.equal((await call(a,'poll')).body.game.winner,null);
 await p.evaluate(()=>__hp.life.open('chess-opera'));await p.locator('#activityOverlay[open]').waitFor();
 assert.equal(await p.evaluate(()=>__hp.life.states.get('chess-opera').game.ply),4);
 report.checks.push('Escape and reopen retain the authoritative two-player game');
 report.primaryErrors=g.errors;report.expectedRejections=g.failedResponses;
 assert.deepEqual(g.errors.filter(e=>!/^console: Failed to load resource: the server responded with a status of 409/.test(e)),[]);
 assert.ok(g.failedResponses.every(e=>e.status===409&&e.path==='/v1/life'&&e.code==='wait_turn'));
 // Keep the first account alive while its rendered browser closes.
 await g.close();g=null;await peer(a);await launch(c);
 await g.pg.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply===4);
 await g.pg.waitForFunction(()=>document.querySelector('.xq-last-text')?.textContent.includes('Đen vừa đi'));
 assert.equal(await g.pg.locator('.xq-origin').isVisible(),true);
 assert.equal(await g.pg.locator('.xq-log li').count(),4);
 await g.pg.screenshot({path:out+'/online-late-spectator.png'});
 report.checks.push('Late rendered spectator sees authoritative last marker, arrow, notation and four move rows');
 report.spectatorErrors=g.errors;assert.deepEqual(g.errors,[]);
 assert.equal((await call(a,'resign')).status,200);
 assert.equal((await call(a,'leave')).status,200);assert.equal((await call(b,'leave')).status,200);
 const settings=g.pg.locator('.xq-settings');await g.pg.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();
 await settings.locator('select').first().selectOption('true');await g.pg.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();await g.pg.locator('[data-coach="life.chess.join"]').click();
 await g.pg.waitForFunction(()=>__hp.life.states.get('chess-opera')?.npc===true);
 await g.pg.locator('.xq-piece[data-square="54"]').click();await g.pg.locator('.xq-spot[data-square="45"]').click();
 await g.pg.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply===2);
 await g.pg.screenshot({path:out+'/online-npc.png'});
 report.checks.push('Rendered NPC opponent selection and real online server NPC response');
 // Keyboard, browser reduced motion and explicit in-game reduction setting.
 await g.pg.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();await g.pg.getByRole('button',{name:'Việt',exact:true}).focus();await g.pg.keyboard.press('Enter');
 assert.equal(await g.pg.evaluate(()=>localStorage.getItem('hp3d.chess.labels.v1')),'viet');
 await g.pg.emulateMedia({reducedMotion:'reduce'});
 const duration=await g.pg.locator('.xq-piece').first().evaluate(e=>getComputedStyle(e).transitionDuration);
 assert.ok(duration.split(',').every(v=>parseFloat(v)<=.15));
 await g.pg.evaluate(()=>document.documentElement.dataset.pcMotion='reduce');
 report.checks.push('Keyboard label toggle and browser reduced-motion transitions <=150ms');
 assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);report.ok=true;
}catch(error){report.error=error.stack;throw error;}
finally{save();for(const timer of timers)clearInterval(timer);for(const peer of peers)peer.c.ws.close();await g?.close();await backend?.app.stop();await new Promise(r=>host.close(r));}

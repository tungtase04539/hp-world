import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
import {reference} from './act_overlay_reference.mjs';

const port=Number(process.env.ACT_PORT||16900),out=path.resolve(process.env.ACT_OUT||'C:/Users/Admin/hp-world-work/phaseD/ui3/act-overlay');
fs.mkdirSync(out,{recursive:true});
const host=await serveActivities({port});
const report={method:'Real WebGL game, rendered activity controls, explicit local accepted-position fixture only. No activity result/board fixture.',runs:[],checks:[]};
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2));let g;
try{
 for(const mobile of process.argv.includes('--pc-only')?[false]:[false,true]){
  console.log('Starting',mobile?'phone':'pc');
  g=await openGame({port,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},seed:314159,software:process.env.ACT_SOFTWARE==='1',blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=12&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'false'},beforeNavigate:async page=>{page.on('pageerror',e=>console.error('Game error:',e.message));page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,180));});}});
  assert.ok(g.hpReadyMs&&g.startReadyMs,JSON.stringify(g.errors));await g.cleanUI();const p=g.pg;
  report.runs.push({mobile,tier:g.tier,gpu:g.gpu,errors:g.errors,failedResponses:g.failedResponses});save();
  await p.evaluate(()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
  const open=async id=>{
    await p.evaluate(async id=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();const point=__hp.life.points.find(p=>p.id===id);__hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,350));__hp.life.open(id);},id);
    await p.locator('#activityOverlay[open]').waitFor();assert.equal(await p.locator('#phone:visible').count(),0);await p.waitForTimeout(400);
  };
  for(const theme of ['day','night']){
   await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');},theme);await open('chess-opera');
   if(await p.locator('[data-coach="life.chess.join"]').isVisible())await p.locator('[data-coach="life.chess.join"]').click();
   const previous=await p.evaluate(()=>__hp.life.states.get('chess-opera')?.game);
   if(previous?.ply){if(!previous.winner)await p.getByRole('button',{name:'Xin thua',exact:true}).click();await p.locator('.xq-result').getByRole('button',{name:'Ván mới',exact:true}).click();}
   await p.locator('.xq-piece').first().waitFor();await p.waitForTimeout(400);
   const name=`${mobile?'phone':'pc'}-${theme}`;
   await p.screenshot({path:path.join(out,`${name}-board.png`)});
   // Select on pointerdown; holding the pointer must already expose legal dots.
   const pawn=p.getByRole('button',{name:/Đỏ Tốt, cột 9, hàng 7/});
   if(await pawn.count()){
    const r=await pawn.boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
    assert.equal(await pawn.getAttribute('aria-pressed'),'true');assert.ok(await p.locator('.xq-spot:visible').count());await p.mouse.up();
    await p.screenshot({path:path.join(out,`${name}-selected.png`)});
    // The compact board keeps authored legal destinations; choose the first
    // visible dot exposed by the selected piece instead of pinning a square
    // label that changed with the screen-reader file-number direction.
    await p.locator('.xq-spot:visible').first().click();
    await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game?.ply>=2);await p.waitForTimeout(500);
   }
   await p.screenshot({path:path.join(out,`${name}-last.png`)});
   assert.equal(await p.locator('.xq-arrow').evaluate(e=>getComputedStyle(e).display!=='none'),true,'last move includes the arrow');
   const bounds=await p.locator('.xq-piece:not([data-dying])').evaluateAll(list=>list.map(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};}));
   fs.writeFileSync(path.join(out,`${name}-bounds.json`),JSON.stringify(bounds,null,2));
   const pitch=(await p.locator('.xq-board').boundingBox()).width/9.44;
   assert.ok(bounds.every(r=>r.x>=0&&r.x+r.w<=(mobile?390:1280)+.5&&r.w>=Math.min(44,pitch-1)&&r.h>=Math.min(44,pitch-1)),'pieces remain inside viewport and have 44px targets: '+JSON.stringify(bounds));
   await p.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();await p.getByRole('button',{name:'Việt',exact:true}).click();assert.equal(await p.evaluate(()=>localStorage.getItem('hp3d.chess.labels.v1')),'viet');
   await p.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();
   const ply=await p.evaluate(()=>__hp.life.states.get('chess-opera').game.ply);await p.keyboard.press('Escape');assert.equal(await p.locator('#activityOverlay').count(),0);
   await open('chess-opera');await p.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();assert.equal(await p.getByRole('button',{name:'Việt',exact:true}).getAttribute('aria-pressed'),'true');assert.equal(await p.evaluate(()=>__hp.life.states.get('chess-opera').game.ply),ply);
   await p.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();
   // A real cannon capture from the current opening, then legal human moves
   // against the real NPC until check. No board state is injected for pictures.
   const move=async(from,to,mid)=>{
    const before=await p.evaluate(()=>__hp.life.states.get('chess-opera').game.ply);
    await p.locator(`.xq-piece:not([data-dying])[data-square="${from}"]`).click();
    await p.locator(`.xq-piece:not([data-dying])[data-square="${to}"]:visible,.xq-spot[data-square="${to}"]:visible`).click();
    if(mid){await p.waitForTimeout(290);await p.screenshot({path:path.join(out,`${name}-capture.png`)});}
    await p.waitForFunction(before=>__hp.life.states.get('chess-opera').game.ply>before,before);await p.waitForTimeout(650);
   };
   await move(70,7,true);
   let checked=false;
   for(let i=0;i<35;i++){
    const next=await p.evaluate(async()=>{const {chooseMove,inCheck}=await import('/js/shared/xiangqi.js'),g=__hp.life.states.get('chess-opera').game;return{checked:inCheck(g.board,g.turn),winner:g.winner,move:chooseMove(g,1)};});
    if(next.checked){checked=true;await p.screenshot({path:path.join(out,`${name}-check.png`)});break;}
    if(next.winner)break;await move(...next.move);
   }
   assert.ok(checked,'legal NPC game reached check');
   report.checks.push(name+': pointerdown, legal destinations, real NPC move, persistent labels, Esc and reopen retain game');save();
  }
  for(const id of ['opera-tea','exercise-lake','shuttle-opera']){await open(id);await p.screenshot({path:path.join(out,`${mobile?'phone':'pc'}-${id}.png`)});}
  for(const leisure of ['fish','kite','photo']){
   await p.evaluate(async leisure=>{(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure});},leisure);await p.waitForTimeout(500);await p.screenshot({path:path.join(out,`${mobile?'phone':'pc'}-${leisure}.png`)});
  }
  await p.keyboard.press('Escape');
  await p.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('activities'));await p.waitForTimeout(350);
  assert.equal(await p.locator('#phone .xq-board').count(),0);await p.locator('[data-coach="life.cafe.view"]').first().click();await p.locator('#activityOverlay[open]').waitFor();assert.equal(await p.locator('#phone:visible').count(),0);
  report.checks.push(`${mobile?'phone':'pc'}: all LIFE1/LIFE2 activities open outside phone; phone directory launches overlay`);
  const ref=await g.ctx.newPage();
  for(const theme of ['day','night'])await reference(ref,{name:mobile?(theme==='day'?'PhoneDay':'PhoneNight'):(theme==='day'?'PcDay':'Main'),base:`http://127.0.0.1:${port}`,out:path.join(out,`${mobile?'phone':'pc'}-${theme}-reference.png`),width:mobile?390:1440,height:mobile?844:900});
  await ref.close();
  assert.deepEqual(g.errors,[]);save();await g.close();g=null;
 }
 report.ok=true;
}catch(error){report.error=error.stack;throw error;}
finally{save();await g?.close();await new Promise(r=>host.close(r));}

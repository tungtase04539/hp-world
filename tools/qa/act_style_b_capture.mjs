import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
import {reference} from './act_style_b_reference.mjs';

const out=process.env.ACT_B_OUT||'C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-b';
fs.mkdirSync(out,{recursive:true});
const port=Number(process.env.ACT_B_PORT||16962),host=await serveActivities({port});
let g;const report={runs:[],method:'Real Chrome/WebGL; only starting location and game clock fixtures. Purchases, casts, catches and stamps use live controls and original rules.'};
try{
 for(const mobile of process.argv.includes('--pc-only')?[false]:[false,true]){
  console.log('Opening',mobile?'phone':'PC');
  g=await openGame({port,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=16&timefreeze=1&weather=cold',initialStorage:{'hp3d.coach.enabled':'false'},beforeNavigate:async p=>{p.on('pageerror',e=>console.log('pageerror',e.message));p.on('console',m=>{if(m.type()==='error')console.log('console',m.text());});}});
  report.runs.push({mobile,tier:g.tier,gpu:g.gpu,hpReadyMs:g.hpReadyMs,errors:g.errors,failedResponses:g.failedResponses});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));await g.cleanUI();const p=g.pg;
  await p.evaluate(()=>document.getElementById('rotateDismiss')?.click());
  const open=async(leisure,x,z)=>{await p.evaluate(async({leisure,x,z})=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();__hp.teleport(x,z,.28,.5,12);await new Promise(r=>setTimeout(r,200));(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure});},{leisure,x,z});await p.locator('#activityOverlay[open]').waitFor();await p.waitForTimeout(200);};
  const shot=async name=>{const file=`${mobile?'phone':'pc'}-${name}.png`;await p.locator('#activityOverlay').evaluate(e=>{e.scrollTop=0;});await p.screenshot({path:path.join(out,file),scale:'css'});report.runs.at(-1).shots??=[];report.runs.at(-1).shots.push(file);console.log('Captured',file);};
  await open('fish',-1056,210);
  if(!await p.locator('.hobby-gear').evaluate(e=>e.open))await p.locator('.hobby-gear summary').click();
  await p.getByRole('button',{name:/Mua cần/}).click();await p.getByRole('button',{name:/Mua 5 mồi/}).click();
  await open('kite',-1056,210);await p.locator('.hobby-shop summary').click();await p.locator('.hobby-kite-card button').first().click();
  for(const theme of ['day','night']){
   await p.evaluate(theme=>{__hp.setTime(theme==='day'?16/24:22/24);hp3dTheme.setMode('auto');},theme);
   await open('fish',-450,-52);await shot(`${theme}-fish-idle`);
   await p.locator('[data-coach="life.fish.cast"]').click();await p.locator('.hobby-fishing-field[data-phase="waiting"]').waitFor();await shot(`${theme}-fish-waiting`);
   await p.locator('.hobby-fishing-field[data-phase="bite"]').waitFor();await shot(`${theme}-fish-bite`);
   await p.locator('[data-coach="life.fish.cast"]').click();await p.locator('.hobby-reel').waitFor();await shot(`${theme}-fish-reeling`);
   const reel=p.locator('[data-coach="life.fish.cast"]'),r=await reel.boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.locator('.hobby-caught').waitFor();await p.mouse.up();await shot(`${theme}-fish-caught`);
   assert.match(await p.locator('.hobby-caught').innerText(),/Cá/);assert.ok(await p.locator('.hobby-list li').count());
   await open('kite',60,80);
   if(theme==='day'){
    await p.locator('[data-coach="life.kite.fly"]').click();await p.getByRole('button',{name:'Giữ để nhả dây',exact:true}).waitFor();
    const b=await p.getByRole('button',{name:'Giữ để nhả dây',exact:true}).boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.waitForTimeout(1300);await p.mouse.up();
    const props=await p.evaluate(()=>__hp.scene.getObjectByName('life2_kites')?.children.length);assert.ok(props>=2,'real kite must be visible');
   }
   await shot(`${theme}-kite`);
   if(theme==='day')await p.getByRole('button',{name:'Thu diều',exact:true}).click();
   else assert.equal(await p.locator('[data-coach="life.kite.fly"]').isDisabled(),true,'night respects original afternoon flight rule');
   await open('photo',40,45);await shot(`${theme}-checkin`);
   if(await p.locator('[data-coach="life.checkin"]').count()){await p.locator('[data-coach="life.checkin"]').click();await p.waitForTimeout(100);}
   await shot(`${theme}-checkin-stamped`);
   const overflow=await p.locator('#activityOverlay').evaluate(e=>e.scrollWidth>e.clientWidth+1);assert.equal(overflow,false,'no horizontal clipping');
  }
  const ref=await g.ctx.newPage();
  for(const name of ['Fishing','Kite','Checkin'])await reference(ref,{name:mobile&&name==='Fishing'?'PhoneFishing':name,base:`http://127.0.0.1:${port}`,out:path.join(out,`${mobile?'phone':'pc'}-${name.toLowerCase()}-reference.png`),width:mobile&&name==='Fishing'?390:1440,height:mobile&&name==='Fishing'?844:900});
  for(const [suffix,scenario]of [['idle','idle'],['waiting','wait'],['bite','bite'],['reeling','reel'],['caught','caught']])await reference(ref,{name:mobile?'PhoneFishing':'Fishing',scenario,base:`http://127.0.0.1:${port}`,out:path.join(out,`${mobile?'phone':'pc'}-fish-${suffix}-reference.png`),width:mobile?390:1440,height:mobile?844:900});
  await ref.close();assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);
  console.log('Booted',JSON.stringify(report.runs.at(-1)));await g.close();g=null;
 }
 report.ok=true;
}catch(e){report.error=e.stack;throw e;}finally{fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2));await g?.close();await new Promise(r=>host.close(r));}

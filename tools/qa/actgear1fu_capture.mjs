// Owner art review on the real game; loopback only, ephemeral port, one GPU lease.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
const out=path.resolve(process.argv[2]),before=process.argv.includes('--before'),base='b249d32f9a39ce084eb869e27f59741d93951887';
const target=before?path.join(out,'before'):out;fs.mkdirSync(target,{recursive:true});fs.mkdirSync(path.join(out,'tmp'),{recursive:true});
const report={before,base,method:'Real game/Apple GPU under gpulock; immutable base source for before; same pinned assets; seeded solo inventory and fixed QA camera/time only. No purchases or network services.',runs:[],errors:[],httpErrors:[],blockedExternal:[]};
const save=()=>fs.writeFileSync(path.join(target,'frames.json'),JSON.stringify(report,null,2)+'\n');
const server=await serveActivities({port:0,revision:before?base:null}),port=server.address().port;let game;
function layout(){
 const panel=document.querySelector('.gear-panel'),box=panel.getBoundingClientRect(),dialog=document.getElementById('activityOverlay'),tabs=document.querySelector('.hobby-tabs');
 const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
 let clipTop=box.top,clipBottom=box.bottom;for(let parent=panel.parentElement;parent;parent=parent.parentElement){const css=getComputedStyle(parent),r=parent.getBoundingClientRect();if(/auto|hidden|clip|scroll/.test(css.overflowY)){clipTop=Math.max(clipTop,r.top);clipBottom=Math.min(clipBottom,r.bottom);}}
 const rows=[...panel.querySelectorAll('.gear-row')].map(e=>({id:e.dataset.item,...rect(e),font:parseFloat(getComputedStyle(e).fontSize)}));
 const buttons=[...dialog.querySelectorAll('button')].filter(e=>e.checkVisibility()).map(e=>({text:e.textContent,...rect(e)}));
 const notes=[...panel.querySelectorAll('.gear-row>.gear-muted')].map(e=>{const range=document.createRange();range.selectNodeContents(e);return {box:rect(e),ink:rect(range),actions:rect(e.parentElement.querySelector('.gear-actions'))};});
 return {panel:rect(panel),dialog:rect(dialog),tabs:rect(tabs),scroll:panel.scrollTop,visibleCards:rows.filter(r=>r.y>=clipTop-.1&&r.y+r.h<=clipBottom+.1).length,rows,buttons,notes,shopTabs:[...panel.querySelectorAll('.gear-tabs button')].map(e=>({active:e.getAttribute('aria-pressed'),fill:getComputedStyle(e).backgroundColor,outline:getComputedStyle(e).outlineWidth,focusVisible:e.matches(':focus-visible')}))};
}
async function boot(mobile){
 console.log('BOOT '+(before?'before':'after')+' '+(mobile?'phone':'PC'));
 game=await openGame({port,quality:mobile?'lite':'full',viewport:mobile?{width:390,height:844}:{width:1280,height:720},mobile,deviceScaleFactor:mobile?3:1,seed:314159,blockServiceWorkers:true,extra:'&assetsrc=pages&gearstall=1&time=12&timefreeze=1&nq2011=0&schools2011=0',initialStorage:{'hp3d.coach.enabled':'off','hp3d.life2.solo.v1':JSON.stringify({gearV:2,coinsMerged:true,coins:0,items:{life2_rod_son:1,...(!before?{life2_bait:7,life2_bait_thinh:7,life2_bait_tom:7,life2_bait_ngo:7}:{})},stamps:[],daily:{day:'',earned:0}})},beforeLaunch:()=>{process.env.TMPDIR=path.join(out,'tmp');},beforeNavigate:async p=>{
  await p.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1'&&url.port===String(port))return route.continue();if(['data:','blob:'].includes(url.protocol))return route.continue();report.blockedExternal.push(url.origin+url.pathname);return route.abort();});
 }});
 assert.ok(game.hpReadyMs,JSON.stringify(game.errors));assert.match(game.gpu,/Apple|Metal/i);assert.doesNotMatch(game.gpu,/SwiftShader|llvmpipe|software/i);
 await game.pg.evaluate(async()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();(await import('/js/ui.js')).closeDialogue();__hp.coach?.clear();});
 await game.pg.evaluate(()=>document.fonts.ready);
}
async function close(){report.errors.push(...game.errors);report.httpErrors.push(...game.failedResponses);await game.close();game=null;save();}
try{
 await boot(true);const p=game.pg;
 for(const mode of ['bag','shop']){
  await p.evaluate(async mode=>{const {closeActivity}=await import('/js/ui3/activity-overlay.js');closeActivity();__hp.teleport(0,100,Math.PI,.25,6);(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:mode,shop:'gs_song_tam_bac'});},mode);
  await p.locator('.gear-panel[data-mode="'+mode+'"]').waitFor();await p.waitForTimeout(400);await p.evaluate(()=>document.fonts.ready);
  if(mode==='shop'){await p.locator('.gear-tabs button').nth(1).hover();await p.locator('.gear-tabs button').nth(1).focus();}
  const data=await p.evaluate(layout),name=mode+'_phone.jpg';report.runs.push({name,tier:game.tier,gpu:game.gpu,dpr:3,...data});
  await p.screenshot({path:path.join(target,name),quality:94});console.log('FRAME '+name+' cards='+data.visibleCards+' rows='+data.rows.slice(0,5).map(r=>r.h).join(','));
  if(!before){assert.ok(data.visibleCards>=3,mode+' shows three complete cards');assert.ok(data.rows.every(r=>r.h<=88.1),mode+' row height <=88');assert.ok(data.buttons.every(b=>b.w>=43.9&&b.h>=43.9),'44px controls');assert.ok(data.rows.every(r=>r.font>=16),'16px body');if(mode==='shop'){const active=data.shopTabs.find(t=>t.active==='true');assert.equal(data.shopTabs.filter(t=>t.fill===active.fill).length,1,'one active tab fill');}}
 }
 if(!before){
  report.audit=[];
  for(const language of ['vi','en'])for(const theme of ['day','night'])for(const mode of ['bag','shop']){
   await p.evaluate(async({language,theme,mode})=>{(await import('/js/i18n.js')).setLang(language);hp3dTheme.setMode(theme);(await import('/js/ui3/activity-overlay.js')).closeActivity();(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:mode,shop:'gs_song_tam_bac',justBought:'life2_bait_thinh'});},{language,theme,mode});
   for(let category=0;category<(mode==='shop'?3:1);category++){
    if(mode==='shop')await p.locator('.gear-tabs button').nth(category).click();
    await p.waitForTimeout(160);const data=await p.evaluate(layout);report.audit.push({language,theme,mode,category,...data});save();
    assert.ok(data.visibleCards>=3,[language,theme,mode,category,'three cards'].join(' '));assert.ok(data.rows.every(r=>r.h<=88.1),[language,theme,mode,category,'88px rows'].join(' '));assert.ok(data.buttons.every(b=>b.w>=43.9&&b.h>=43.9),'44px controls');
    assert.ok(data.notes.every(n=>n.ink.x+n.ink.w<=n.box.x+n.box.w+.5&&n.box.x+n.box.w<=n.actions.x+.5),'bait effects wrap before the action buttons');
    if(language==='en'&&theme==='day'&&mode==='shop'&&category===1)await p.screenshot({path:path.join(target,'owned_bait_phone.jpg'),quality:94});
   }
  }
  console.log('AUDIT '+report.audit.length+' phone states');
 }
 await close();await boot(false);
 const pc=game.pg;
 for(const [theme,hour]of [['day',12],['night',21]]){
  const data=await pc.evaluate(async({theme,hour})=>{
   const {GEAR_STALLS}=await import('/js/shared/gear_shops.js'),stall=GEAR_STALLS.find(s=>s.id==='gs_song_tam_bac');
   __hp.setTime(hour/24);hp3dTheme.setMode(theme);__hp.teleport(stall.door.x,stall.door.z,stall.yaw,.2,6);
   const ground=__hp.pState.pos.y;__hp._aerialCam=__hp.camera;__hp.camera.position.set(stall.x+Math.sin(stall.yaw)*6,ground+3.2,stall.z+Math.cos(stall.yaw)*6);__hp.camera.lookAt(stall.x,ground+1.25,stall.z);__hp.camera.updateMatrixWorld();
   return {stall,camera:{height:3.2,distance:6},tier:__hp.tier,gpu:__hp.gpu};
  },{theme,hour});
  await game.cleanUI();await pc.waitForTimeout(1200);
  const evidence=await pc.evaluate(()=>{
   const batch=__hp.scene.getObjectByName('gear_stall_labels'),body=__hp.scene.getObjectByName('gear_stall_body');
   const snapshots=globalThis.__hpProps?.lists||{},props=Object.fromEntries(Object.entries(snapshots).filter(([,rows])=>Array.isArray(rows)).map(([kind,rows])=>[kind,rows.map(({x,z,heading,len,hw})=>({x,z,heading,len,hw}))]));
   batch.geometry.computeBoundingBox();const {min,max}=batch.geometry.boundingBox;
   const corners=[min,max].map(point=>{const v=point.clone(),m=new __hp.THREE.Matrix4();batch.getMatrixAt(0,m);v.applyMatrix4(m).project(__hp.camera);return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2};});
   return {signProjectedPixels:Math.abs(corners[1].x-corners[0].x),batches:__hp.scene.children.filter(m=>m.name.startsWith('gear_stall_')).map(m=>({name:m.name,count:m.count})),bodyEmissive:body?.material.emissiveIntensity,props,labels:batch?.count};
  });
  fs.writeFileSync(path.join(target,'stall_'+theme+'_props.json'),JSON.stringify(evidence,null,2));
  const name='stall_'+theme+'_pc.jpg';report.runs.push({name,hour,...data,batches:evidence.batches,bodyEmissive:evidence.bodyEmissive,signProjectedPixels:evidence.signProjectedPixels});await pc.screenshot({path:path.join(target,name),quality:94});console.log('FRAME '+name);
 }
 await close();assert.equal(report.errors.length+report.httpErrors.length+report.blockedExternal.length,0,'clean local capture');report.ok=true;
}catch(error){report.failure=error.stack;if(game)await game.pg.screenshot({path:path.join(target,'failure.jpg'),quality:90}).catch(()=>{});process.exitCode=1;console.error(error.stack);}
finally{if(game)await close();save();await new Promise(r=>server.close(r));}

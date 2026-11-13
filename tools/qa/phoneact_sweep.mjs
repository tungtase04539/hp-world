// PHONEACT: real world providers, signs and keyboard/touch prompts on native GPU.
// node tools/qa/gpulock.mjs run -- node tools/qa/phoneact_sweep.mjs --tier 2 --out <file> [--touch] [--online]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {openGame,args} from './launch.mjs';
import {gpuChromeArgs} from './gpulock.mjs';

const A=args(),tier=Number(A.get('tier','2')),touch=A.has('touch'),online=A.has('online');
if(![1,2,3].includes(tier)||!A.get('out'))throw Error('Use --tier 1|2|3 --out F [--touch] [--online]');
const out=path.resolve(A.get('out')),root=process.cwd(),shots=path.join(path.dirname(out),'shots');
fs.mkdirSync(path.dirname(out),{recursive:true});fs.mkdirSync(shots,{recursive:true});
const report={toolSha256:createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex'),tierRequested:tier,touch,online,started:new Date().toISOString(),records:[],shots:[],errors:[],resets:[],gaps:[]};
const save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{
 try{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 }catch{res.writeHead(404).end();}
});
let game;
async function attach(){
 await game.pg.evaluate(async()=>{
  const hooks=await import('/js/gamehooks.js');
  await new Promise(resolve=>{const off=hooks.on('frame',(_dt,_time,ctx)=>{if(!ctx)return;window.__phoneactCtx=ctx;off();resolve();});});
  window.__phoneactInteractions=hooks.interactions;
  window.__phoneactMapInfo=(await import('/js/map2/index.js')).getMapInfo;
  const ctx=window.__phoneactCtx,toast=ctx.ui.toast;
  window.__phoneactToasts=[];
  ctx.ui.toast=function(message,...rest){window.__phoneactToasts.push(String(message));return toast.call(this,message,...rest);};
 });
}
async function ready(){
 await game.pg.waitForFunction(()=>window.__hp?.teleport,null,{timeout:120000});
 await game.pg.evaluate(()=>{
  for(const d of document.querySelectorAll('dialog.demo-dialog[open]'))d.close();
  document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();
  document.getElementById('rotateDismiss')?.click();
 });
 await attach();
 await game.pg.addStyleTag({content:'.v2-origin-layer { display:none!important }'});
}
async function reset(point,attempt=0){
 const clean=await game.pg.evaluate(async point=>{
  const ctx=window.__phoneactCtx;
  const {closePhone}=await import('/js/phone/registry.js');closePhone();
  const {closeActivity}=await import('/js/ui3/activity-overlay.js');closeActivity();
  ctx.life?.board3d?.end?.('leave');ctx.kite?.stop?.('teleport');
  document.querySelector('#hobbyHud .fish-exit')?.click();
  for(const p of ctx.life?.points||[])if(ctx.life.states.get(p.id)?.you>=0)await ctx.life.command(p,'leave');
  ctx.life?.focus?.(null);ctx.pState.sit=false;ctx.player.sit?.(false);
  document.querySelector('.d4-photo:not([hidden]) [aria-label="Thoát máy ảnh"],.d4-photo:not([hidden]) [aria-label="Close camera"]')?.click();
  if(ctx.interior?.active)await ctx.interior.leave?.();
  for(const el of document.querySelectorAll('.dot3q-menu,.dot3q-book,.v2-story-book,#story3-panel,#v2-story-scene'))el.hidden=true;
  for(const d of document.querySelectorAll('dialog[open]'))d.close();
  ctx.coach?.clear?.();ctx.releaseKeys?.();
  ctx.hudObjectiveTarget=null;
  window.__cine?.stop?.();
  const {clearDestination}=await import('/js/map2/index.js');clearDestination();
  for(const id of ['experienceHelp','experienceApproach']){const help=document.getElementById(id);if(help)help.hidden=true;}
  const yaw=Number.isFinite(point.lookX)?Math.atan2(point.x-point.lookX,point.z-point.lookZ):point.yaw??0;
  window.__hp.teleport(point.x,point.z,yaw,.25,10);ctx.pState.yaw=point.yaw??0;
  window.__hp.setTime(.45);window.__hp.weather?.force('clear',true);
  document.activeElement?.blur?.();window.__phoneactPhone=[];window.__phoneactToasts=[];
  return !window.__phoneactPending&&!ctx.interior?.active&&!ctx.photoMode&&!document.querySelector('dialog.act-overlay[open],#hobbyHud');
 },point);
 if(!clean){if(attempt>=2)throw Error('surface reset did not settle');report.resets.push({point,reload:true});save();await game.pg.reload({waitUntil:'domcontentloaded',timeout:120000});await ready();return reset(point,attempt+1);}
 await game.pg.waitForTimeout(650);
 const moved=await game.pg.evaluate(point=>Math.hypot(window.__hp.pState.pos.x-point.x,window.__hp.pState.pos.z-point.z)<=2.5,point);
 if(!moved){if(attempt>=2)throw Error('player pose did not reset');report.resets.push({point,reload:true,reason:'pose still owns position'});save();await game.pg.reload({waitUntil:'domcontentloaded',timeout:120000});await ready();return reset(point,attempt+1);}
 await game.pg.evaluate(()=>{window.__phoneactPhone=[];window.__phoneactToasts=[];});
}
async function record(spot,pathName,entry={},extra={}){
 await game.pg.waitForTimeout(900);
 const state=await game.pg.evaluate(()=>{
  const visible=selector=>[...document.querySelectorAll(selector)].find(el=>!el.hidden&&el.getClientRects().length&&getComputedStyle(el).display!=='none');
  const overlay=visible('dialog.act-overlay[open]'),photo=visible('.d4-photo'),interior=visible('.interiorRoom');
  const surfaces=[];
  if(overlay)surfaces.push('overlay:'+overlay.textContent.trim().slice(0,150));
  if(photo)surfaces.push('photo4');if(interior)surfaces.push('interior');
  if(document.body.classList.contains('kite-active'))surfaces.push('kite');
  if(visible('#hobbyHud[data-hobby="fish"]'))surfaces.push('fish');
  if(document.body.classList.contains('board3d-seated'))surfaces.push('board3d');
  if(visible('.dot3q-book,.v2-story-book'))surfaces.push('quest-book');
  if(visible('.dot3q-menu'))surfaces.push('quest-menu');
  if(visible('#phone'))surfaces.push('phone');
  const approach=visible('#experienceApproach');
  return {phoneApps:[...new Set((window.__phoneactPhone||[]).map(e=>e.app).filter(Boolean))],phoneEvents:window.__phoneactPhone||[],surface:surfaces,toast:[...(window.__phoneactToasts||[]),...(approach?[approach.textContent]:[])],position:{x:window.__hp.pState.pos.x,z:window.__hp.pState.pos.z},destination:window.__phoneactMapInfo().destination};
 });
 const row={spot:spot.id,path:pathName,entryKind:entry.kind??null,label:entry.label??spot.name.vi,tagged:!!entry.experienceKind,...state,...extra};
 report.records.push(row);save();return row;
}
async function sign(spot,point,pathName){
 await reset({...point,lookX:spot.x,lookZ:spot.z});
 const button=game.pg.locator('#experienceSigns > .experienceSign:not(.trackedWaypoint)').nth(spot.index);
 const visibility=await button.evaluate(el=>({shown:!el.hidden&&el.getClientRects().length>0,hidden:el.hidden,label:el.textContent,objective:window.__phoneactCtx.hudObjectiveTarget,phoneOpen:document.getElementById('phone')?.hidden===false,home:!!window.__phoneactCtx.home?.active,interior:!!window.__phoneactCtx.interior?.active,options:window.__phoneactCtx.experience?.options}));
 if(!visibility.shown){await record(spot,pathName,{}, {applicable:false,reason:'sign not shown at this position',visibility});return;}
 await button.click({timeout:5000});
 const row=await record(spot,pathName,{}, {applicable:true});
 if(pathName==='sign-near'&&['shuttle-opera','photo-job-opera'].includes(spot.id)){
  const file=path.join(shots,`${path.basename(out,'.json')}_${spot.id}.png`);await game.pg.screenshot({path:file});report.shots.push(file);save();
 }
 return row;
}
async function fixRound(spots){
 const shuttle=spots.find(s=>s.id==='shuttle-opera');
 await reset(shuttle.anchor);
 if(touch)await game.pg.locator('#ctxBtn').tap({timeout:5000});else await game.pg.keyboard.press('KeyE');
 const near=await record(shuttle,'near-E',{}, {applicable:true});
 if(!near.surface.some(s=>s.startsWith('overlay:')&&s.includes('Đá cầu'))||near.phoneApps.includes('quests'))throw Error('shuttle E did not own the activity');
 if(touch&&!A.has('retake-approach')&&!A.has('no-shots')){const file=path.join(shots,'shuttle-near-E-t1.png');await game.pg.screenshot({path:file});report.shots.push(file);}
 const photo=spots.find(s=>s.id==='photo-job-opera');
 const frame=await sign(photo,photo.anchor,'photo-frame');
 if(!frame?.surface.includes('photo4'))throw Error('Photo4 camera did not open');
 report.photoNameplates=await game.pg.evaluate(()=>({active:document.body.classList.contains('d4-photograph'),
  plates:window.__phoneactCtx.npcs.map(n=>({visible:n.sprite.visible,inkVisible:n.sprite.material.visible,guarded:!!Object.getOwnPropertyDescriptor(n.sprite.material,'visible')?.get}))}));
 if(!report.photoNameplates.active||!report.photoNameplates.plates.length||report.photoNameplates.plates.some(p=>!p.guarded||p.inkVisible))throw Error('world nameplate ink remained in Photo4');
 if(touch&&!A.has('retake-approach')&&!A.has('no-shots')){const file=path.join(shots,'photo-job-opera-t1.png');await game.pg.screenshot({path:file});report.shots.push(file);}
 if(touch){
  await reset({x:shuttle.anchor.x+9.5,z:shuttle.anchor.z,lookX:shuttle.x,lookZ:shuttle.z});
  const button=game.pg.locator('#experienceSigns > .experienceSign:not(.trackedWaypoint)').nth(shuttle.index);
  await button.tap({timeout:5000});await game.pg.locator('#experienceApproach').waitFor({state:'visible',timeout:5000});
  report.approach=await game.pg.evaluate(()=>{
   const notice=document.getElementById('experienceApproach'),style=getComputedStyle(notice),r=notice.getBoundingClientRect();
   const luminance=c=>{const rgb=c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
   const a=luminance(style.color),b=luminance(style.backgroundColor),controls=[];
   for(const el of document.querySelectorAll('#joystick,#joy,#btnMoto,#motoBtn,#ctxBtn,#btnRideT,[data-coach="hud.moto"],.joystick,#touchButtons button')){
    if(el.hidden||!el.getClientRects().length)continue;const q=el.getBoundingClientRect();controls.push({id:el.id,class:el.className,rect:q.toJSON(),overlap:r.left<q.right&&r.right>q.left&&r.top<q.bottom&&r.bottom>q.top});
   }
   return {text:notice.textContent,rect:r.toJSON(),color:style.color,background:style.backgroundColor,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),theme:document.documentElement.dataset.theme,controls};
  });
  if(!A.has('no-shots')){const file=path.join(shots,'approach-notice-t1.png');await game.pg.screenshot({path:file});report.shots.push(file);}save();
  if(report.approach.contrast<4.5||report.approach.controls.some(c=>c.overlap))throw Error('approach notice contrast/overlap gate failed');
 }
}
try{
 // openGame owns the GPU lease, including when this command runs under gpulock.
 save();
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const extra=`&qaTier=${tier}&time=10:48&timefreeze=1${online?'':'&solo=1'}`;
 // --online uses an explicitly supplied disposable local server, never live auth.
 const origin=A.get('server');
 if(online&&(!origin||!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))){report.gaps.push('online browser UNMEASURED: --online requires --server http://127.0.0.1:<ephemeral port>');save();process.exitCode=0;}
 else{
  game=await openGame({port:server.address().port,quality:'full',viewport:touch?{width:390,height:844}:{width:1280,height:720},mobile:touch,extra:extra+(origin?'&server='+encodeURIComponent(origin):''),chromeArgs:[...gpuChromeArgs(),'--use-angle=metal'],blockServiceWorkers:true,
   initialStorage:{'hp3d.quest3.hints':'off','hp3d.life2.solo.v1':JSON.stringify({coins:40000,items:{life2_kite_phuong:1,life2_rod:1,life2_bait:20},stamps:[],daily:{day:'',earned:0}})},
   beforeNavigate:async pg=>{
    await pg.route('**/*',route=>{const url=new URL(route.request().url());return url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)?route.continue():route.abort();});
    await pg.addInitScript(()=>{window.__phoneactPhone=[];for(const type of ['hp3d:phone-open','hp3d:phone-app'])document.addEventListener(type,e=>window.__phoneactPhone.push({type,app:e.detail?.appId??e.detail?.id??null}));});
   }
  });
  report.port=server.address().port;
  report.tier=game.tier;report.gpu=game.gpu;report.hpReadyMs=game.hpReadyMs;report.startReadyMs=game.startReadyMs;save();
  if(!game.hpReadyMs)throw Error('world did not boot');
  if(game.tier!==tier||/swiftshader|llvmpipe|software/i.test(game.gpu||''))throw Error('requested native tier/GPU was not measured');
  await ready();
  const spots=await game.pg.evaluate(async()=>{
   const spots=await (await fetch('/content/discover/spots.json')).json();
   const {LIFE_POINTS}=await import('/js/shared/life.js'),{FISHING_SPOTS,CHECKINS}=await import('/js/shared/life2.js'),{KITE_SPOTS}=await import('/js/shared/kite_spots.js'),{interiorPlaces}=await import('/js/shared/interior.js');
   const providers=[...LIFE_POINTS,...FISHING_SPOTS,...CHECKINS,...KITE_SPOTS,...interiorPlaces()];
   return spots.map((s,index)=>{const anchor=providers.find(p=>p.id===s.source)||s;return {...s,index,anchor:{x:anchor.x,z:anchor.z,yaw:anchor.yaw??0}};});
  });
  if(A.has('fix-round'))await fixRound(spots);
  else for(const spot of spots){
   console.log('PHONEACT_SPOT',spot.id);save();
   await reset(spot.anchor);
   const entries=await game.pg.evaluate(()=>window.__phoneactInteractions(window.__hp.pState.pos,window.__phoneactCtx).map(e=>({kind:e.kind,label:e.label,experienceSource:e.experienceSource,experienceKind:e.experienceKind})));
   for(const [index,entry] of entries.entries()){
    await reset(spot.anchor);
    console.log('PHONEACT_ENTRY',spot.id,index,entry.kind);
    await game.pg.evaluate(async index=>{
     const ctx=window.__phoneactCtx;window.__phoneactPending=true;
     const action=Promise.resolve().then(()=>window.__phoneactInteractions(ctx.pState.pos,ctx)[index]?.run(ctx));
     action.then(()=>window.__phoneactPending=false,error=>{window.__phoneactToasts.push('ENTRY ERROR: '+error.message);window.__phoneactPending=false;});
     let timer;await Promise.race([action,new Promise(resolve=>timer=setTimeout(resolve,10000))]);clearTimeout(timer);
    },index);
    await record(spot,'entry',entry,{entryIndex:index,applicable:true});
   }
   await sign(spot,spot.anchor,'sign-near');
   await sign(spot,{x:spot.x,z:spot.z,yaw:spot.anchor.yaw},'sign-spot');
   // The sign is displayed only within 20m. A far position is provider range+6.
   if(spot.kind==='kite')await record(spot,'sign-far',{}, {applicable:false,reason:'kite legacy range 85m exceeds the 20m sign range'});
   else{const range=spot.kind==='checkin'?12:spot.kind==='fish'?4.5:['cafe','chess','exercise','shuttle'].includes(spot.kind)?3.5:4;await sign(spot,{x:spot.anchor.x+range+6,z:spot.anchor.z,yaw:Math.PI/2},'sign-far');}
   await reset(spot.anchor);
   const prompt=await game.pg.evaluate(()=>({label:document.getElementById('prompt')?.textContent??'',touchLabel:document.getElementById('ctxBtn')?.getAttribute('aria-label')??''}));
   if(touch){const btn=game.pg.locator('#ctxBtn');if(await btn.isVisible())await btn.tap({timeout:5000});else{await record(spot,'E',{}, {applicable:false,reason:'touch context button not shown',prompt});continue;}}
   else await game.pg.keyboard.press('KeyE');
   await record(spot,'E',{kind:'prompt',label:touch?prompt.touchLabel:prompt.label},{applicable:true});
  }
  report.jobs4=await game.pg.evaluate(async()=>{
   const {pilotPlugin}=await import('/js/shared/v2/jobs/port/pilot.js'),{mountPilot}=await import('/js/jobs4/port/pilot.js');
   const {createV2Kit}=await import('/js/ui/v2kit.js'),{createPortKit}=await import('/js/jobs4/port/index.js');
   const table=await (await fetch('/content/v2/jobs.json')).json();
   const ctx=window.__phoneactCtx,task=pilotPlugin.makeTask('phoneact','tho',{jobsTable:table.rows,gameHour:12});
   if(!task||task.ok===false)return {applicable:false,reason:'pilot task unavailable'};
   const root=document.createElement('main');document.body.append(root);let stage;
   try{
    stage=mountPilot({enabled:true,root,task,profile:'T1',clock:{nowMs:()=>0},kit:createPortKit(createV2Kit({doc:document,tier:window.__hp.tier})),input:{target:window},host:{event(){}}});
    window.__phoneactPhone=[];const event=new KeyboardEvent('keydown',{code:'KeyM',key:'m',bubbles:true,cancelable:true});document.body.dispatchEvent(event);
    return {applicable:true,phoneApps:window.__phoneactPhone.map(e=>e.app),prevented:event.defaultPrevented};
   }catch(error){return {applicable:false,reason:error.message};}finally{stage?.dispose();root.remove();}
  });
  if(!report.jobs4.applicable)report.gaps.push('jobs4 browser run UNMEASURED: '+report.jobs4.reason);
  if(A.has('fix-round')&&(!report.jobs4.applicable||report.jobs4.phoneApps.some(app=>app==='maps'||app==='map')||report.jobs4.prevented))throw Error('jobs4 M-key gate failed');
  report.errors=game.errors;report.failedResponses=game.failedResponses;
  report.summary={records:report.records.length,mapRecords:report.records.filter(r=>r.phoneApps.some(a=>a==='maps'||a==='map')).length,taggedMapRecords:report.records.filter(r=>r.tagged&&r.phoneApps.includes('maps')).length};
 }
}catch(error){report.error=error.stack;process.exitCode=1;}
finally{report.finished=new Date().toISOString();save();await game?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
console.log('PHONEACT_SWEEP',JSON.stringify({out,tier:report.tier,gpu:report.gpu,...report.summary,error:report.error?.split('\n')[0]}));

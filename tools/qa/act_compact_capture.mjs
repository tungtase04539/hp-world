// Real game, pinned assets, one Chrome at a time through openGame/gpulock.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';

const out=path.resolve(process.env.ACT_COMPACT_OUT||'C:/Users/Admin/hp-world-work/act-compact-out/capture');
const port=Number(process.env.ACT_COMPACT_PORT||17760);
fs.mkdirSync(out,{recursive:true});
const smoke=process.argv.includes('--smoke');
const extraChess=process.argv.includes('--chess-extra');
const probe=process.argv.includes('--probe');
const viewports=probe?[[390,844]]:extraChess?[[1536,864],[1024,768],[390,664],[360,640],[667,375],[844,340]]:smoke?[[1280,720],[390,844],[844,390]]:[[1280,720],[1920,1080],[1366,768],[390,844],[844,390],[768,1024]];
const views=process.env.ACT_COMPACT_VIEWS?.split(',')||(probe?['photo']:extraChess?['chess']:smoke?['chess','cafe','fish']:['chess','cafe','shuttle','exercise-lake','exercise-opera','fish','kite','photo']);
const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),fixtureScope:'Actual solo reducers and original game/render loop. Position, saved gear and fixed VN morning are labelled QA setup; no results, scores, stamps, money receipts or clocks are fabricated. Both UI themes use hp3dTheme. Screenshots show the live city.',runs:[],failures:[]};
const save=()=>fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify(report,null,2));
const host=await serveActivities({port});let g;
async function open(page,view){
 await page.evaluate(async view=>{
  const {closeActivity}=await import('/js/ui3/activity-overlay.js');closeActivity();__hp.coach?.clear();
  if(view==='fish'||view==='kite'||view==='photo'){
   const data=await import('/js/shared/life2.js'),point=view==='fish'?data.FISHING_SPOTS[0]:view==='kite'?data.KITE_FIELDS[0]:data.CHECKINS.find(p=>p.id==='opera')||data.CHECKINS[0];
   __hp.teleport(point.x,point.z,0,0,6);await new Promise(r=>setTimeout(r,180));
   (await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:view});
  }else{
   const id=view==='chess'?'chess-opera':view==='cafe'?'opera-tea':view==='shuttle'?'shuttle-opera':view;
   const point=__hp.life.points.find(p=>p.id===id);__hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,180));__hp.life.open(id);
  }
 },view);
 await page.locator('#activityOverlay[open]').waitFor();
 await page.waitForTimeout(220);
 if(view==='chess'){
  if(await page.locator('[data-coach="life.chess.join"]').isVisible())await page.locator('[data-coach="life.chess.join"]').click();
  await page.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game);
 }else if(view==='cafe'){
  if(await page.locator('[data-action=join]').count())await page.locator('[data-action=join]').click();
  await page.waitForFunction(()=>__hp.life.states.get('opera-tea')?.you>=0);
  await page.locator('.act-life-drink:not(:disabled)').first().click();
 }
 await page.waitForTimeout(180);
}
function measure(){
 const dialog=document.getElementById('activityOverlay'),r=dialog.getBoundingClientRect(),vw=innerWidth,vh=innerHeight;
 const visible=e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true})&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
 const cs=getComputedStyle(dialog),descendants=[dialog,...dialog.querySelectorAll('*')];
 const blurs=descendants.filter(e=>getComputedStyle(e).backdropFilter!=='none').map(e=>e.className);
 const hud=[...document.body.children].filter(e=>!['scene','activityOverlay','coach-overlay','mpOver','mpGone'].includes(e.id)&&!['SCRIPT','STYLE','LINK'].includes(e.tagName));
 const visibleHUD=hud.flatMap(e=>[e,...e.querySelectorAll('*')]).filter(visible).map(e=>({id:e.id,cls:e.className}));
 const focusableHUD=hud.flatMap(e=>[...e.querySelectorAll('button,a,input,select,[tabindex]')]).filter(e=>{e.focus({preventScroll:true});return document.activeElement===e;}).map(e=>e.id||e.className);
 const clipped=[...dialog.querySelectorAll('.hobby-stamp-name,.xq-last-text,.act-header h1')].filter(visible).filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).map(e=>({cls:e.className,text:e.textContent,w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight}));
 for(const e of [...dialog.querySelectorAll('.act-life-details summary,.act-header button,.xq-actions>button,.hobby-shell>.hobby-primary')].filter(visible)){
  const target=e.getBoundingClientRect();
  for(let parent=e.parentElement;parent;parent=parent.parentElement){const css=getComputedStyle(parent),box=parent.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(css.overflowY)&&(target.top<box.top-.5||target.bottom>box.bottom+.5)||/auto|scroll|hidden|clip/.test(css.overflowX)&&(target.left<box.left-.5||target.right>box.right+.5)){clipped.push({cls:e.className,text:e.textContent,reason:'pinned control clipped by '+parent.className});break;}if(parent===dialog)break;}
 }
 const occludedPieces=[...dialog.querySelectorAll('.xq-piece:not([data-dying])')].filter(visible).filter(e=>{const r=e.getBoundingClientRect();return !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}).map(e=>e.dataset.square);
 const targets=[...dialog.querySelectorAll('button,summary,select')].filter(visible).filter(e=>!e.matches('.xq-piece,.xq-spot')).map(e=>{const r=e.getBoundingClientRect();return {text:e.textContent,cls:e.className,w:r.width,h:r.height};});
 const colour=s=>{const n=s.match(/[\d.]+/g)?.map(Number)||[0,0,0,0];return [n[0]/255,n[1]/255,n[2]/255,n[3]??1];};
 const over=(fg,bg)=>[fg[0]*fg[3]+bg[0]*(1-fg[3]),fg[1]*fg[3]+bg[1]*(1-fg[3]),fg[2]*fg[3]+bg[2]*(1-fg[3]),1];
 const panel=colour(cs.backgroundColor),bg=e=>{if(!e||e===dialog)return panel;return over(colour(getComputedStyle(e).backgroundColor),bg(e.parentElement));};
 const lum=c=>c.slice(0,3).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const contrast=[];
 for(const e of descendants){
  if(!visible(e)||e.closest('svg,:disabled,.act-sr')||!Array.from(e.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()))continue;
  if(e.closest('.xq-disc'))continue; // The licensed board glyph/cream pair has its own regression.
  const s=getComputedStyle(e),size=parseFloat(s.fontSize),large=size>=24||size>=18.66&&Number(s.fontWeight)>=700;
  const back=bg(e),fore=over(colour(s.color),back),a=lum(back),b=lum(fore),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  contrast.push({text:e.textContent.slice(0,90),cls:e.className,ratio,required:large?3:4.5});
 }
 const b=dialog.querySelector('.xq-board')?.getBoundingClientRect();
 return {viewport:{w:vw,h:vh},rect:{x:r.x,y:r.y,w:r.width,h:r.height},coverage:100*r.width*r.height/(vw*vh),widthPercent:100*r.width/vw,bands:{left:r.left,right:vw-r.right,top:r.top,bottom:vh-r.bottom},dialogScroll:{client:dialog.clientHeight,scroll:dialog.scrollHeight},background:cs.backgroundColor,backdrop:getComputedStyle(dialog,'::backdrop').backgroundColor,blurs,visibleHUD,focusableHUD,clipped,occludedPieces,targets,contrast,board:b?{w:b.width,h:b.height}:null};
}
function expectedFrame(w,h,view){
 const chess=view==='chess',hobby=['fish','kite','photo'].includes(view),cap=Math.min(.76*h,h-160,760);
 if(h<=500){
  const frameHeight=h-(h<370?8:16),board=Math.min((h-(h<370?18:34))*944/1044,w-(h<370?338:346));
  return {w:chess?board+(h<370?242:250):Math.min(760,w-2*Math.max(48,.14*w)),h:frameHeight};
 }
 if(w<=700){const b=Math.max(16,Math.min(88,.5*h-334));return {w:w-24,h:chess?h-2*b:Math.min(560,h-2*b)};}
 if(w<h)return {w:Math.min(chess?640:760,w-2*Math.max(32,.1*w)),h:Math.min(chess?Infinity:hobby?580:540,cap)};
 if(chess&&h<800){const board=Math.min((Math.min(700,cap)-34)*944/1044,Math.min(800,w-2*Math.max(32,.1*w))-314);return {w:board+314,h:Math.min(700,cap)};}
 return {w:chess?Math.min(800,w-2*Math.max(32,.1*w)):Math.min(760,w*760/1440,w-2*Math.max(32,.1*w)),h:Math.min(chess?700:hobby?580:540,cap)};
}
try{
 for(const [width,height]of viewports){
  g=await openGame({port,quality:'lite',viewport:{width,height},mobile:width<701||height<=500,seed:314159,blockServiceWorkers:true,extra:'&assetsrc=pages&time=16&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'off','hp3d.life2.solo.v1':JSON.stringify({coins:40000,items:{life2_rod:1,life2_bait:17,life2_kite_phuong:1},stamps:[],daily:{day:'',earned:0}})},beforeNavigate:async p=>{
   await p.addInitScript(()=>{const NativeDate=Date,offset=NativeDate.parse('2026-10-25T06:00:00+07:00')-NativeDate.now();globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}};});
  }});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));const p=g.pg;
  await p.evaluate(async()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();(await import('/js/ui.js')).closeDialogue();});
  for(const theme of ['day','night'])for(const view of views){
   console.log(`${width}x${height} ${theme} ${view}`);
   await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode(theme);},theme);
   await open(p,view);
   await p.evaluate(()=>document.fonts.ready);
   const name=`${view}-${width}x${height}-${theme}`,data=await p.evaluate(measure);
   const row={view,theme,tier:g.tier,gpu:g.gpu,screenshot:name+'.jpg',...data};report.runs.push(row);
   if(probe)row.layout=await p.locator('.act-body,.pc-life,.hobby-shell,.hobby-checkin-grid,.hobby-current,.hobby-stamps').evaluateAll(list=>list.map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {cls:e.className,parent:e.parentElement.className,w:r.width,h:r.height,client:e.clientHeight,scroll:e.scrollHeight,display:s.display,flex:s.flex,minHeight:s.minHeight,overflow:s.overflow};}));
   await p.screenshot({path:path.join(out,name+'.jpg'),quality:95,scale:'css'});
   const check=(condition,label)=>{if(!condition)report.failures.push({name,label});};
   row.expected=expectedFrame(width,height,view);
   check(Math.abs(data.rect.w-row.expected.w)<1&&Math.abs(data.rect.h-row.expected.h)<1,'frame equals viewport formula');
   check(data.bands.left>=10&&data.bands.right>=10&&data.bands.top>=3&&data.bands.bottom>=3,'city bands');
   check(data.visibleHUD.length===0&&data.focusableHUD.length===0,'all outside HUD hidden and unfocusable');
   check(data.blurs.length===0,'no backdrop filter');check(!/rgba\(/.test(data.background),'opaque surface');
   check(data.dialogScroll.scroll<=data.dialogScroll.client+1,'dialog never scrolls');
   check(data.clipped.length===0,'no clipped essential text');
   check(data.occludedPieces.length===0,'every chess piece centre receives pointer input');
   check(data.targets.every(t=>t.w>=43.9&&t.h>=43.9),'44px targets');
   check(data.contrast.every(t=>t.ratio+.01>=t.required),'text AA');
   if(view==='cafe'){
    const before=await p.evaluate(()=>__hp.life.states.get('opera-tea').balance);
    const price=await p.evaluate(async()=>{const id=document.querySelector('.act-life-drink[aria-pressed=true]').dataset.action.slice(6);return (await import('/js/shared/life.js')).DRINKS.find(d=>d.id===id).price;});
    await p.locator('[data-action=order]').click();await p.waitForFunction(({before,price})=>__hp.life.states.get('opera-tea').balance===before-price,{before,price});
    await p.locator('.act-exit').click();await p.waitForFunction(()=>!document.querySelector('#activityOverlay[open]'));
   }else await p.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();});
   save();
  }
  report.errors??=[];report.errors.push(...g.errors);report.httpErrors??=[];report.httpErrors.push(...g.failedResponses);
  await g.close();g=null;save();
 }
 report.ok=report.failures.length===0&&report.errors.length===0&&report.httpErrors.length===0;
 if(!report.ok)process.exitCode=1;
}catch(error){report.error=error.stack;if(g){await g.pg.screenshot({path:path.join(out,'failure.png'),scale:'css'}).catch(()=>{});report.errors=g.errors;report.httpErrors=g.failedResponses;}throw error;}
finally{save();await g?.close();await new Promise(r=>host.close(r));}

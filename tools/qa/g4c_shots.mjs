import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {assertFoodBoxes} from './g4b_shots.mjs';

const arg=(args,key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const need=(v,message)=>{if(!v)throw Error(message);};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const hash=s=>createHash('sha256').update(s).digest('hex');
async function freePort(){const server=net.createServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port;}

function stageHTML(prefix){return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Phụ bếp và trà đá</title><link rel="icon" href="data:,"><link rel="stylesheet" href="${prefix}/css/ui3/fonts.css"><link rel="stylesheet" href="${prefix}/css/ui3/tokens.css"><link rel="stylesheet" href="${prefix}/css/ui3/components.css"><link rel="stylesheet" href="${prefix}/css/v2/kit.css" data-v2kit><link rel="stylesheet" href="${prefix}/css/v2/food.css" data-food-css><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#f7f0e2}#app,#render,#hud{position:absolute;inset:0;width:100%;height:100%}#hud{pointer-events:none}#app[data-grey="true"]{filter:grayscale(1)}</style><script type="importmap">{"imports":{"three":"${prefix}/lib/three.module.js","three/addons/":"${prefix}/lib/jsm/"}}</script></head><body><main id="app"><canvas id="render"></canvas><div id="hud"></div></main><script type="module">
import * as THREE from 'three';
import {createV2Kit} from '${prefix}/js/ui/v2kit.js';
import {createFoodPresentation} from '${prefix}/js/jobs4/food/presentation.js';
import {foodLayout} from '${prefix}/js/jobs4/food/hud.js';
import {createFoodCatalog} from '${prefix}/js/shared/v2/jobs/food/catalog.js';
import {createPhuBepPlugin} from '${prefix}/js/shared/v2/jobs/food/phu_bep.js';
import {createTraDaPlugin} from '${prefix}/js/shared/v2/jobs/food/tra_da.js';
import {mountPhuBep} from '${prefix}/js/jobs4/food/phu_bep.js';
import {mountTraDa,createTraDaPresentation} from '${prefix}/js/jobs4/food/tra_da.js';
import {scoreLog} from '${prefix}/js/shared/v2/jobs_api.js';
const read=async name=>{const r=await fetch('${prefix}/content/v2/'+name+'.json');if(!r.ok)throw Error('table '+name+' '+r.status);return r.json();};
const tables=Object.fromEntries(await Promise.all(['economy','jobs','foods','recipes','shops'].map(async k=>[k,await read(k)])));
const tuning=await read('jobs_food');tuning.talk=await read('jobs_food_talk');const look=await read('jobs_food_look');
const catalog=createFoodCatalog({...tables,details:tuning,soFood:await read('so/am_thuc')});if(!catalog.byFood)throw Error(catalog.code);
const factories={phu_bep:createPhuBepPlugin,tra_da:createTraDaPlugin},mounts={phu_bep:mountPhuBep,tra_da:mountTraDa},plugins=Object.fromEntries(Object.entries(factories).map(([k,v])=>[k,v({tables,catalog,tuning})]));
const fixtures=Object.fromEntries(await Promise.all(Object.keys(factories).map(async id=>[id,await fetch('${prefix}/tests/v2/fixtures/g4c_'+id+'.json').then(r=>r.json())])));
const root=document.querySelector('#hud'),app=document.querySelector('#app'),canvas=document.querySelector('#render');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.setClearColor('#f7f0e2');renderer.outputColorSpace=THREE.SRGBColorSpace;
const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info'),gpu=String(debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
window.__hp={tier:/SwiftShader|llvmpipe|software/i.test(gpu)?0:null,gpu,renderer,isolatedStage:'G4c',weather:'clear',time:21};
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(40,1,.01,100);scene.add(new THREE.HemisphereLight(0xffffff,0x826643,2));const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(2,5,4);scene.add(sun);
let now=0,presentation=null,mount=null,task=null,reference=null,events=[],cursor=0,profile='T1',jobId=null,before=null,prefs={},feedback=[],keysHeld=new Set();
const tier={T3:3,T2:2,T2M:2,T1:1,T0:0};
function draw(){renderer.setSize(innerWidth,innerHeight,false);renderer.setViewport(0,0,innerWidth,innerHeight);renderer.setScissorTest(false);renderer.render(scene,camera);}
function key(code,type='keydown'){root.dispatchEvent(new KeyboardEvent(type,{code,key:code==='Space'?' ':code,repeat:false,bubbles:true,cancelable:true}));}
function press(code){key(code);key(code,'keyup');}
function pointer(type,x=.5,y=.5){const work=root.querySelector('.food-work'),b=work.getBoundingClientRect();work.dispatchEvent(new PointerEvent(type,{pointerId:1,button:0,isPrimary:true,bubbles:true,cancelable:true,clientX:b.left+x*b.width,clientY:b.top+y*b.height}));}
function chooseOrder(id){const ticket=root.querySelector('[data-order-id="'+id+'"]');if(ticket)ticket.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));}
function apply(e){
 now=e.atMs;mount.update(now);chooseOrder(e.payload.orderId);
 const s=task.params.plan.find(s=>s.cueId===e.payload.cueId),previous=events.length;
 if(e.kind==='hold'){key('Space');keysHeld.add('Space');}
 else if(e.kind==='release'){key('Space','keyup');keysHeld.delete('Space');}
 else if(e.kind==='stroke')press(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'][e.payload.value]);
 else if(e.kind==='leaf'){pointer('pointerdown',.5,.5);pointer('pointerup',.5,e.payload.value==='keep'?.25:.75);}
 else if(e.kind==='plate'){const logical=(e.payload.value.slot-.5)/task.params.slotCount,x=prefs.leftHanded?1-logical:logical;pointer('pointerdown',x,.5);pointer('pointerup',x,.5);}
 else if(e.kind==='reply'){const b=root.querySelector('[data-food-reply="'+e.payload.value+'"]');if(!b)throw Error('reply cards missing');b.click();}
 else if(e.kind==='ice')press('Space');
 else if(e.kind==='ice_done'||e.kind==='lift')press('Enter');
 else if(e.kind==='heat'||e.kind===s.turn||e.kind==='cut'||e.kind==='recut')press('Space');
 else if(e.kind==='collect'){const b=root.querySelector('[data-food-control="R2"]');if(b)b.click();else press('Enter');}
 else press('Enter');
 if(events.length!==previous+1||JSON.stringify(events.at(-1))!==JSON.stringify(e))throw Error('UI event mismatch '+jobId+' '+cursor+' '+e.kind+' expected '+JSON.stringify(e)+' got '+JSON.stringify(events.at(-1)));
 cursor++;
}
function cleanup(){mount?.dispose();mount?.dispose();mount=null;presentation=null;keysHeld.clear();draw();return {children:root.children.length,owned:scene.children.filter(o=>o.name==='food-presentation').length,memory:{...renderer.info.memory},programs:renderer.info.programs.length};}
function begin(id,requestedProfile,options={}){
 cleanup();now=0;jobId=id;profile=requestedProfile;prefs={leftHanded:!!options.leftHanded,tapToHold:false,reducedMotion:!!options.reducedMotion};events=[];cursor=0;feedback=[];
 const f=fixtures[id].cases.find(c=>c.name==='perfect');task=f.task;reference=f.events;before=JSON.stringify(task);
 if(JSON.stringify(plugins[id].makeTask(task.seed,task.rank,f.ctx))!==before)throw Error('fixture task drift');
 renderer.info.reset();camera.clearViewOffset();camera.position.set(5,6,7);camera.lookAt(0,.85,0);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 const clock={now:()=>now},kit=createV2Kit({doc:document,tables:{economy:tables.economy},lang:'vi',tier:tier[profile]});
 presentation=(id==='tra_da'?createTraDaPresentation:createFoodPresentation)({root,scene,camera,renderer,look,profile,kit,clock,onAction:intent=>root.dispatchEvent(new CustomEvent('food-action',{detail:intent})),feedback:value=>feedback.push(value)});
 if(!presentation.ok)throw Error(presentation.code);presentation.setState({accessibility:prefs});
 mount=mounts[id]({root,task,catalog,presentation,clock,emit:e=>events.push(e),onExit:()=>{}});if(mount.ok===false)throw Error(mount.code);
 app.dataset.grey=String(!!options.greyscale);document.documentElement.dataset.theme='night';
}
function preview(id,requestedProfile,options={}){
 begin(id,requestedProfile,options);
 let stop;
 if(id==='phu_bep')stop=reference.map((e,i)=>({e,i})).filter(x=>x.e.kind==='heat')[1].i+1;
 else stop=reference.findIndex(e=>e.kind==='reply');
 while(cursor<stop)apply(reference[cursor]);
 const next=reference[cursor],currentCue=task.cues.find(c=>c.id===next.payload.cueId);
 now=id==='tra_da'?Math.max(now,currentCue.visibleAtMs+task.params.reactionFloorMs+1):Math.max(now,next.atMs-task.params.leadMs/2);
 mount.update(now);draw();return snapshot();
}
function finish(){
 while(cursor<reference.length)apply(reference[cursor]);mount.update(now);draw();
 const a=scoreLog(tables.jobs,plugins[jobId],events,task),b=scoreLog(tables.jobs,plugins[jobId],structuredClone(events),structuredClone(task)),orders=plugins[jobId].score(events,task).orders;
 if(!a.valid||a.quality<1.22||JSON.stringify(a)!==JSON.stringify(b)||JSON.stringify(task)!==before||JSON.stringify(events)!==JSON.stringify(reference))throw Error('canonical UI score failed '+JSON.stringify(a));
 return {jobId,profile,task,events,score:a,orders,replayEqual:JSON.stringify(a)===JSON.stringify(b),inputUnchanged:JSON.stringify(task)===before,feedback};
}
function boxes(){
 const selectors=['.food-work','.food-control','.food-tab','.food-leave','.food-rail','.food-gauges','.food-quality','.food-timer','.food-job','.food-hint','.food-tabs'];
 const colour=s=>(s.match(/[0-9.]+/g)||[]).map(Number),lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 return selectors.flatMap(selector=>[...root.querySelectorAll(selector)].filter(e=>!e.hidden&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0).map(e=>{const b=e.getBoundingClientRect(),style=getComputedStyle(e),ink=colour(style.color),paper=colour(style.backgroundColor),a=lum(ink),c=lum(paper);return {selector,id:e.dataset.foodControl||e.dataset.stationId||null,x:b.x,y:b.y,w:b.width,h:b.height,text:e.textContent,disabled:e.disabled===true,opacity:Number(style.opacity),scrollW:e.scrollWidth,scrollH:e.scrollHeight,clientW:e.clientWidth,clientH:e.clientHeight,ink:style.color,paper:style.backgroundColor,opaque:(paper[3]??1)>=.99,contrast:(Math.max(a,c)+.05)/(Math.min(a,c)+.05)};}));
}
function snapshot(){
 const projectedWork=[],station=(presentation?.look||look).stations[presentation?.state.stationId];if(station)for(const x of [-1,1])for(const z of [-1,1]){const point=new THREE.Vector3(x*station.workRect[0]/2,station.surfaceH,z*station.workRect[1]/2).project(camera);projectedWork.push({x:(point.x+1)*innerWidth/2,y:(1-point.y)*innerHeight/2});}
 const replyBoxes=[...root.querySelectorAll('.food-reply')].map(e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,text:e.textContent,scrollH:e.scrollHeight,clientH:e.clientHeight};});
 const region=presentation.layout.work,probe=document.createElement('canvas');probe.width=96;probe.height=96;const ctx=probe.getContext('2d');ctx.drawImage(canvas,region.x,region.y,region.w,region.h,0,0,96,96);
 const pixels=ctx.getImageData(0,0,96,96).data;let sum=0,sum2=0,background=0;for(let i=0;i<pixels.length;i+=4){const y=.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2];sum+=y;sum2+=y*y;if(Math.abs(pixels[i]-247)<4&&Math.abs(pixels[i+1]-240)<4&&Math.abs(pixels[i+2]-226)<4)background++;}const samples=pixels.length/4;
 return {jobId,profile,width:innerWidth,height:innerHeight,diagnostics:{tier:__hp.tier,gpu:__hp.gpu,profile,weather:'clear',time:21,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,memory:{...renderer.info.memory},webgl2:gl instanceof WebGL2RenderingContext},
 boxes:boxes(),replyBoxes,projectedWork,projectedDishes:[],budget:presentation?.budget,state:presentation?.state,expectedLayout:foodLayout({width:innerWidth,height:innerHeight,leftHanded:prefs.leftHanded,look,jobId}),cursor,eventsSoFar:events.length,
 greyscale:getComputedStyle(app).filter,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,heatLabel:root.querySelector('.food-heat-label')?.textContent||null,
 workPixels:{std:Math.sqrt(Math.max(0,sum2/samples-(sum/samples)**2)),backgroundFraction:background/samples}};
}
// r186 keeps a renderer-owned DFG texture after its first standard material.
// Warm that host cache before recording the resources a mount must preserve.
const warm=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial());scene.add(warm);camera.position.set(0,0,5);draw();warm.removeFromParent();warm.geometry.dispose();warm.material.dispose();draw();
const baseline={memory:{...renderer.info.memory},programs:renderer.info.programs.length};
window.g4cStage={preview,finish,snapshot,cleanup,baseline,publish(){__hp.teleport=()=>{};},refresh(){mount.update(now);draw();},draw,look};
</script></body></html>`;}

function checkLayout(snapshot,d5){
 const job=d5.jobs.find(j=>j.id===snapshot.jobId),layout=d5.frame.layouts['T-WORK'];need(job&&layout,'D5 layout missing');
 const mode=snapshot.expectedLayout.mode,refs=d5.frame.hud.ref[mode],scale={x:snapshot.width/refs[0],y:snapshot.height/refs[1]};
 const resolve=v=>{const w=v[2],h=v[3],x=v[0]==='center'?(refs[0]-w)/2:v[0],y=v[1];return {x:x*scale.x,y:y*scale.y,w:w*scale.x,h:h*scale.y};};
 for(const [selector,field] of [['.food-rail','stepFood'],['.food-gauges','gaugeSide']]){
  const expected=mode==='pc'?snapshot.expectedLayout[field==='stepFood'?'rail':'gauges']:resolve(layout.hud[field][mode]),actual=snapshot.boxes.find(b=>b.selector===selector);
  if(mode!=='pc'&&field!=='stepFood'&&snapshot.state.accessibility.leftHanded)expected.x=snapshot.width-expected.x-expected.w;
  for(const key of ['x','y','w','h'])need(Math.abs(actual[key]-expected[key])<.2,'D5 '+selector+' '+key);
 }
 const panel=snapshot.boxes.find(b=>b.selector==='.food-gauges');for(const b of snapshot.replyBoxes){need(b.w>=44&&b.h>=44,'reply target too small');need(b.x>=panel.x-.1&&b.y>=panel.y-.1&&b.x+b.w<=panel.x+panel.w+.1&&b.y+b.h<=panel.y+panel.h+.1,'reply outside gauge region');need(b.scrollH<=b.clientH+1,'clipped reply copy');}
 if(snapshot.jobId==='phu_bep'&&snapshot.state.stageId==='cook'){
  const control=id=>snapshot.boxes.find(b=>b.id===id),low=control('R3'),high=control('R2'),lift=control('R1');
  need(low&&high&&lift&&low.x<high.x&&Math.abs(low.y-high.y)<.2&&Math.abs(lift.x-low.x)<.2&&lift.y>low.y,'heat cluster must retain low/high/lift order in a fixed 2x2');
  need(/^Lửa (nhỏ|vừa|to)$/.test(snapshot.heatLabel),'flame text missing');
 }
 if(snapshot.jobId==='tra_da'){
  for(const b of snapshot.boxes.filter(b=>['.food-control','.food-leave'].includes(b.selector)&&!b.disabled))need(b.contrast>=14&&b.opacity===1,'active tea control contrast');
  const reply=snapshot.boxes.find(b=>b.id==='R1');need(reply&&!reply.disabled,'reply affordance must be active');
  if(mode==='pc')need(Math.abs(reply.y-panel.y)<.2&&Math.min(Math.abs(reply.x+reply.w-panel.x),Math.abs(panel.x+panel.w-reply.x))<=9,'reply button must sit beside the reply rail');
 }
 return true;
}
async function main(){
 const args=process.argv.slice(2),out=path.resolve(arg(args,'--out','/work/evidence/g4c')),helper=path.resolve(arg(args,'--helper','/opt/box/game-shot.mjs')),input=path.resolve(arg(args,'--input','/work/attach/G4c-in')),resume=arg(args,'--resume',null);
 const reviewFile=arg(args,'--review-file',null);
 fs.mkdirSync(path.join(out,'shots'),{recursive:true});const root=process.cwd(),common=path.dirname(root),relative=path.relative(common,out);need(!relative.startsWith('..'),'evidence output must share the repository parent');
 const helperSource=fs.readFileSync(helper,'utf8');need(helperSource.includes('--chrome-arg')&&helperSource.includes('--start on|off'),'installed helper CLI contract missing');
 const stage=path.join(out,'stage.html'),prefix='/'+path.basename(root);fs.writeFileSync(stage,stageHTML(prefix));
 const saved=resume?JSON.parse(fs.readFileSync(resume)):null,port=saved?null:await freePort(),cdpURL=saved?.cdpURL||'http://127.0.0.1:'+port;
 const helperViewport={width:960,height:540};
 const helperArgs=[helper,'--root',common,'--out',path.join(out,'helper'),'--name','g4c','--path','/'+path.relative(common,stage).split(path.sep).join('/'),'--start','off','--title-shot','off','--shots','1','--frames','0','--settle-s','0','--w',String(helperViewport.width),'--h',String(helperViewport.height),'--ready-timeout-s','3600','--timeout-s','5400','--chrome-arg','--remote-debugging-port='+port];
 let child=null,helperExit=null,done=null;
 if(!saved){const log=fs.createWriteStream(path.join(out,'helper-command.log'));log.write('COMMAND '+JSON.stringify([process.execPath,...helperArgs])+'\n');child=spawn(process.execPath,helperArgs,{stdio:['ignore','pipe','pipe'],env:process.env});child.stdout.pipe(log,{end:false});child.stderr.pipe(log,{end:false});done=new Promise(resolve=>child.once('exit',(code,signal)=>{helperExit={code,signal};log.end('\nEXIT '+JSON.stringify(helperExit)+'\n');resolve(helperExit);}));fs.writeFileSync(path.join(out,'browser-session.json'),JSON.stringify({cdpURL,helperPid:child.pid,helperCommand:[process.execPath,...helperArgs]},null,2)+'\n');}
 const d5=JSON.parse(fs.readFileSync(path.join(input,'D5/data/minigames.json'))),budgets=JSON.parse(fs.readFileSync(path.join(input,'D5/data/budgets.json')));
 const references={};for(const id of ['phu_bep','tra_da']){const s=fs.readFileSync(path.join(input,'D5/assets/layouts/'+id+'.svg'),'utf8');references[id]={sha256:hash(s),rectangles:[...s.matchAll(/<rect\b[^>]*>/g)].map(m=>Object.fromEntries([...m[0].matchAll(/\b(x|y|width|height)="([0-9.]+)"/g)].map(v=>[v[1],Number(v[2])])))};}
 const result={browserSessions:1,resumed:!!saved,helperHash:hash(helperSource),references,captures:[],runs:[],profiles:[],cleanups:[],errors:[],httpErrors:[],failedRequests:[],pass:false,note:'CPU SwiftShader: functional/layout and geometry budgets only; no frame timing or real GPU certification.'};
 const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2)+'\n');save();let browser,page;
 try{
  for(let i=0;i<240;i++){need(!helperExit,'helper exited before CDP');try{const response=await fetch(cdpURL+'/json/version');if(response.ok)break;}catch{}if(i===239)throw Error('CDP timeout');await sleep(500);}
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');browser=await chromium.connectOverCDP(cdpURL,{timeout:120000});result.chromium=browser.version();
  const context=browser.contexts()[0];for(let i=0;i<120;i++){page=context.pages().find(p=>p.url().includes('/stage.html'));if(page)break;await sleep(250);}need(page,'helper page missing');
  page.on('pageerror',e=>{result.errors.push(String(e));save();});page.on('console',m=>{if(m.type()==='error'){result.errors.push(m.text());save();}});page.on('response',r=>{if(r.status()>=400){result.httpErrors.push({status:r.status(),url:r.url()});save();}});page.on('requestfailed',r=>{result.failedRequests.push({url:r.url(),failure:r.failure()});save();});
  if(saved)await page.reload({waitUntil:'domcontentloaded',timeout:180000});await page.waitForFunction(()=>!!window.g4cStage,null,{timeout:300000});await page.evaluate(()=>document.fonts.ready);
  async function settleHud(){
   await page.waitForFunction(()=>[...document.querySelectorAll('link[rel="stylesheet"]')].every(link=>link.sheet));
   // UI3 blends day/night colours for 600ms. Check the completed visual state,
   // including the leave button, without disabling normal-motion rendering.
   await page.waitForFunction(()=>!document.querySelector('#hud').getAnimations({subtree:true}).some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)));
  }
  async function run(jobId,profile,size,options={},capture=true){
   await page.setViewportSize(size);await page.emulateMedia({reducedMotion:options.reducedMotion?'reduce':'no-preference'});
   await page.evaluate(({jobId,profile,options})=>g4cStage.preview(jobId,profile,options),{jobId,profile,options});await page.evaluate(()=>document.fonts.ready);
   await settleHud();
   const snapshot=await page.evaluate(()=>{g4cStage.draw();return g4cStage.snapshot();});
   assertFoodBoxes(snapshot,size.width,size.height);checkLayout(snapshot,d5);
   need(snapshot.workPixels.std>=4,'blank 3D work rectangle');
   if(jobId==='tra_da'){
    await page.locator('[data-food-control="R1"]').click();
    snapshot.replyFocus=await page.evaluate(()=>{g4cStage.refresh();return {replyId:document.activeElement?.dataset.foodReply||null,events:g4cStage.snapshot().eventsSoFar};});
    need(snapshot.replyFocus.replyId&&snapshot.replyFocus.events===snapshot.eventsSoFar,'reply button must focus choices without submitting');
   }
   need(!options.greyscale||snapshot.greyscale==='grayscale(1)','greyscale capture not enabled');need(!options.reducedMotion||snapshot.reducedMotion&&snapshot.state.accessibility.reducedMotion,'reduced motion not enabled');
   const budget=budgets.jobs[jobId];need(snapshot.diagnostics.calls<=budget.limitCalls[profile]&&snapshot.diagnostics.triangles<=budget.limitTris[profile],'D5 renderer counters exceeded');
   const name=jobId+'-'+profile+'-'+size.width+'x'+size.height+(options.greyscale?'-grey':'')+(options.leftHanded?'-left':'')+(options.reducedMotion?'-reduced':'');
   fs.writeFileSync(path.join(out,'shots',name+'.json'),JSON.stringify(snapshot,null,2)+'\n');
   if(capture){await page.screenshot({path:path.join(out,'shots',name+'.png'),timeout:180000});result.captures.push({name,width:size.width,height:size.height,jobId,profile,options,layoutPass:true});}
   result.profiles.push({name,diagnostics:snapshot.diagnostics,budget:snapshot.budget});save();
   const performance=await page.evaluate(()=>g4cStage.finish());need(performance.score.valid,'UI replay invalid');const filename='log-'+name+'.json';fs.writeFileSync(path.join(out,filename),JSON.stringify(performance)+'\n');result.runs.push({name,file:filename,score:performance.score,replayEqual:performance.replayEqual,inputUnchanged:performance.inputUnchanged,events:performance.events.length});save();console.log('PASS '+name+' '+JSON.stringify(performance.score));
   // Capture the live stage above, then verify disposal for this exact run.
   result.baseline=await page.evaluate(()=>g4cStage.baseline);const cleanup=await page.evaluate(()=>g4cStage.cleanup());
   need(cleanup.children===0&&cleanup.owned===0&&JSON.stringify(cleanup.memory)===JSON.stringify(result.baseline.memory)&&cleanup.programs===result.baseline.programs,'owned resources leaked');result.cleanups.push({name,...cleanup});save();
  }
  for(const jobId of ['phu_bep','tra_da']){
   for(const size of [{width:1280,height:720},{width:390,height:844},{width:844,height:390}])await run(jobId,'T1',size);
   await run(jobId,'T0',{width:390,height:844},{greyscale:true,reducedMotion:true});
   await run(jobId,'T1',{width:844,height:390},{leftHanded:true,reducedMotion:true});
   for(const profile of ['T3','T2','T2M','T0'])await run(jobId,profile,{width:960,height:540},{reducedMotion:true},false);
  }
  for(const jobId of ['phu_bep','tra_da']){
   const tiles=result.captures.filter(c=>c.jobId===jobId).map(c=>({name:c.name,data:'data:image/png;base64,'+fs.readFileSync(path.join(out,'shots',c.name+'.png')).toString('base64')}));
   const sheet=await page.evaluate(async tiles=>{const canvas=document.createElement('canvas');canvas.width=960;canvas.height=900;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff8ee';ctx.fillRect(0,0,960,900);ctx.font='12px sans-serif';for(const [i,tile] of tiles.entries()){const img=new Image();img.src=tile.data;await img.decode();const x=(i%3)*320,y=Math.floor(i/3)*450,scale=Math.min(312/img.width,420/img.height);ctx.drawImage(img,x+4+(312-img.width*scale)/2,y+4,img.width*scale,img.height*scale);ctx.fillStyle='#2a1b17';ctx.fillText(tile.name,x+4,y+440,312);}return canvas.toDataURL('image/png').split(',')[1];},tiles);
   fs.writeFileSync(path.join(out,'shots','contact-'+jobId+'.png'),Buffer.from(sheet,'base64'));
  }
  need(!result.errors.length&&!result.httpErrors.length&&!result.failedRequests.length,'browser errors');save();
  // Optional operator inspection within this same Chromium session. The normal
  // CLI proceeds immediately; a QA driver writes "pass" after inspecting PNGs,
  // or "retry" to retain the session for the existing --resume path.
  if(reviewFile){fs.writeFileSync(reviewFile+'.ready','captures ready\n');console.log('CAPTURES READY '+reviewFile);while(!fs.existsSync(reviewFile)){need(!helperExit,'helper exited during capture review');await sleep(500);}need(fs.readFileSync(reviewFile,'utf8').trim()==='pass','capture review requested same-session retry');}
  // Keep a real scene mounted for the helper's final nonblank screenshot.
  // Do not clean up this final mount: the helper must capture it before closing
  // its browser. All 18 preceding mounts already proved idempotent disposal.
  // The launching Playwright client retains its own viewport cache. Match it
  // before handing capture back, so its screenshot cannot stretch the canvas.
  await page.setViewportSize(helperViewport);
  await page.evaluate(()=>g4cStage.preview('tra_da','T0',{reducedMotion:true}));
  await settleHud();
  result.helperFinal=await page.evaluate(()=>{g4cStage.draw();return g4cStage.snapshot();});
  assertFoodBoxes(result.helperFinal,helperViewport.width,helperViewport.height);checkLayout(result.helperFinal,d5);need(result.helperFinal.workPixels.std>=4,'blank helper work rectangle');save();
  await page.evaluate(()=>g4cStage.publish());
  if(done)result.helperExit=await done;else{for(let i=0;i<180;i++){const f=path.join(out,'helper/g4c/summary.json');if(fs.existsSync(f)){const s=JSON.parse(fs.readFileSync(f));if(s.phase==='done'||s.fatal){result.helperExit={code:s.pass?0:1};break;}}await sleep(1000);}}
  need(result.helperExit?.code===0,'helper failed');result.pass=true;save();console.log('PASS G4c one-session browser QA');
 }catch(e){result.pass=false;result.failure=String(e.stack||e);save();console.error(result.failure);console.error('Session retained: --resume '+path.join(out,'browser-session.json'));process.exitCode=1;if(child&&helperExit===null)await done;
 }finally{if(browser)await browser.close().catch(()=>{});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await main();

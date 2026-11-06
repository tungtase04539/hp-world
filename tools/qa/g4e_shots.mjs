import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadTables,runTask,replayLog} from '../../tests/v2/harness.mjs';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createNemCuaBePlugin} from '../../js/shared/v2/jobs/food/nem_cua_be.js';
import {createCaPhePlugin} from '../../js/shared/v2/jobs/food/ca_phe.js';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {assertFoodBoxes} from './g4b_shots.mjs';

const get=(args,key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const need=(value,message)=>{if(!value)throw Error(message);};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const digest=s=>createHash('sha256').update(s).digest('hex');
async function port(){const s=net.createServer();await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});const p=s.address().port;await new Promise(r=>s.close(r));return p;}

// Evidence-only HTML: no game entrypoint, world, remote URL or own animation loop.
function stage(data){return `<!doctype html><html lang="vi"><meta charset="utf-8"><title>G4e kiểm chứng</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/components.css"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}#stage,#canvas,#hud{position:absolute;inset:0;width:100%;height:100%}#hud{pointer-events:none}#stage[data-grey="true"]{filter:grayscale(1)}</style>
<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>
<div id="stage"><canvas id="canvas"></canvas><main id="hud"></main></div><script type="module">
import * as THREE from 'three';
import {createV2Kit} from '/js/ui/v2kit.js';
import {createFoodCatalog} from '/js/shared/v2/jobs/food/catalog.js';
import {createNemCuaBePlugin} from '/js/shared/v2/jobs/food/nem_cua_be.js';
import {createCaPhePlugin} from '/js/shared/v2/jobs/food/ca_phe.js';
import {mountNemCuaBe} from '/js/jobs4/food/nem_cua_be.js';
import {mountCaPhe} from '/js/jobs4/food/ca_phe.js';
import {createFoodPresentation} from '/js/jobs4/food/presentation.js';
import {scoreLog} from '/js/shared/v2/jobs_api.js';
const data=${JSON.stringify(data).replaceAll('<','\\u003c')};
const tables=data.tables,look=data.look,catalog=createFoodCatalog({foods:tables.foods,recipes:tables.recipes,shops:tables.shops,details:tables.jobs_food,soFood:data.soFood});
const root=document.getElementById('hud'),stage=document.getElementById('stage'),canvas=document.getElementById('canvas');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.setClearColor('#f7f0e2');renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(40,1,.01,100);scene.add(new THREE.HemisphereLight(0xffffff,0x826643,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(2,5,4);scene.add(light);
const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info'),gpu=String(debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
window.__hp={tier:/SwiftShader|llvmpipe|software/i.test(gpu)?0:null,gpu,renderer,time:21,weather:'clear',isolatedStage:'G4e'};
let mount,presentation,plugin,task,now=0,events=[],feedback=[],profile='T1',options={};
const clock={now:()=>now},original={position:camera.position.toArray(),quaternion:camera.quaternion.toArray()};
function draw(){renderer.setSize(innerWidth,innerHeight,false);renderer.render(scene,camera);}
function tick(t){now=t;mount.update(t);}
function load(job,view={}){
  mount?.dispose();profile=view.profile||'T1';options=view;root.replaceChildren();events=[];feedback=[];now=0;
  root.dataset.foodLeftHanded=String(!!view.leftHanded);root.dataset.foodTapToHold=String(!!view.tapToHold);root.dataset.foodReducedMotion=String(!!view.reducedMotion);
  const opts={tables,catalog,tuning:tables.jobs_food};plugin=(job==='ca_phe'?createCaPhePlugin:createNemCuaBePlugin)(opts);
  task=plugin.makeTask('browser:'+job,'tho_ca',job==='nem_cua_be'?{coOrder:40}:{});if(!task.jobId)throw Error(JSON.stringify(task));
  const kit=createV2Kit({doc:document,tables:{economy:tables.economy},lang:'vi',tier:profile==='T3'?3:profile==='T2'||profile==='T2M'?2:profile==='T1'?1:0});
  presentation=createFoodPresentation({root,scene,camera,renderer,look,profile,kit,clock,onAction:intent=>root.dispatchEvent(new CustomEvent('food-action',{detail:intent})),feedback:f=>feedback.push(f)});
  if(!presentation.ok)throw Error(JSON.stringify(presentation));
  mount=(job==='ca_phe'?mountCaPhe:mountNemCuaBe)({root,task,catalog,presentation,clock,emit:e=>events.push(e),onExit(){}});if(!mount.ok)throw Error(JSON.stringify(mount));
  stage.dataset.grey=String(!!view.greyscale);document.documentElement.dataset.theme='day';return {task,plan:nominal()};
}
function nominal(){
  const list=[];for(const op of task.params.operations){const c=task.cues.find(c=>c.id===op.cueId);if(op.mode==='hold'||op.mode==='fire'){list.push({op,kind:op.kind+'_start',at:op.startAtMs});if(op.flipAtMs!==undefined)list.push({op,kind:op.kind+'_flip',at:op.flipAtMs});list.push({op,kind:op.kind+'_end',at:c.targetAtMs});}else list.push({op,kind:op.kind,at:c.targetAtMs});}
  return list.sort((a,b)=>a.at-b.at);
}
function key(type,code){root.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));}
function pointer(type,x=.5,y=.5){const work=root.querySelector('.food-work'),r=work.getBoundingClientRect();work.dispatchEvent(new PointerEvent(type,{pointerId:1,clientX:r.x+r.width*x,clientY:r.y+r.height*y,bubbles:true,cancelable:true,button:0,isPrimary:true,pointerType:'touch'}));}
function select(op,at){
  const meta=task.params.orderMeta[op.orderId];if(presentation.state.cueId!==op.cueId){if(task.jobId==='ca_phe')root.dispatchEvent(new CustomEvent('food-action',{detail:{kind:'tabs',value:meta.phin}}));else root.dispatchEvent(new CustomEvent('food-action',{detail:{kind:'tabs',value:op.stationId}}));}
  tick(at);if(presentation.state.cueId!==op.cueId)throw Error('UI selected '+presentation.state.cueId+' expected '+op.cueId+' '+op.kind+' at '+at);
}
function act(row){
  const {op,kind,at}=row;select(op,at);
  const isHold=op.mode==='hold',isStart=kind.endsWith('_start'),isEnd=kind.endsWith('_end');
  const touch=Number(op.orderId.slice(1))%2===0;
  if(isHold){
    if(touch){
      if(isStart)pointer('pointerdown');else{
        let x=.5,y=.5;if(op.metric==='gesture'){const r=presentation.layout.work,px=task.params.limits.minSwipePx;const dx=op.target==='left'?-px:op.target==='right'?px:0,dy=op.target==='up'?-px:op.target==='down'?px:0;x+=dx/r.w*(options.leftHanded?-1:1);y+=dy/r.h;}
        pointer('pointerup',x,y);
      }
    }else{
      const dirs={up:'ArrowUp',left:'ArrowLeft',right:'ArrowRight',down:'ArrowDown'},code=op.metric==='gesture'?dirs[op.target]:'Space';key(isStart?'keydown':'keyup',code);
    }
  }else if(op.mode==='fire'){
    const code=isStart?(op.kind==='low'?'KeyQ':'KeyE'):'Space';key('keydown',code);key('keyup',code);
  }else{
    let x=op.metric==='ratio'?op.target:op.kind==='crab'?(op.target+.5)/3:op.kind==='cut'?1:op.kind==='drip'?(op.target-task.params.limits.dripIntervalMs[0]/2)/(task.params.limits.dripIntervalMs[1]*2-task.params.limits.dripIntervalMs[0]/2):.5;
    if(options.leftHanded)x=1-x;pointer('pointerdown',x);pointer('pointerup',x);
  }
  const e=events.at(-1);if(!e||e.kind!==kind||e.payload.cueId!==op.cueId||e.atMs!==at)throw Error('UI action mismatch '+JSON.stringify({expected:{kind,cueId:op.cueId,at},actual:e}));
}
function exercise(){const plan=nominal();for(const row of plan)act(row);const score=scoreLog(tables.jobs,plugin,events,task),details=plugin.score(events,task);if(!score.valid||score.quality<1.22)throw Error('UI score '+JSON.stringify(score));return {task,events,score,orders:details.orders,feedback,limits:{events:events.length,maxEventBytes:Math.max(...events.map(e=>new TextEncoder().encode(JSON.stringify(e)).length)),bodyBytes:new TextEncoder().encode(JSON.stringify({taskId:'\\u0000'.repeat(160),reqId:'\\u0000'.repeat(160),events})).length}};}
function preview(kind){const row=nominal().find(r=>r.op.kind===kind&&(!r.kind.endsWith('_end')));if(!row)throw Error('missing preview '+kind);for(const r of nominal()){if(r.op.cueId===row.op.cueId&&r.kind===row.kind)break;act(r);}select(row.op,row.at);draw();return snapshot();}
function diagnostics(){return {tier:__hp.tier,gpu:__hp.gpu,profile,time:21,weather:'clear',calls:renderer.info.render.calls,tris:renderer.info.render.triangles,memory:{...renderer.info.memory},webgl2:gl instanceof WebGL2RenderingContext};}
function boxes(){
  const selectors=['.food-work','.food-control','.food-tab','.food-leave','.food-rail','.food-gauges','.food-quality','.food-timer','.food-job','.food-hint','.food-tabs'];
  const colour=s=>(s.match(/[\\d.]+/g)||[]).map(Number),lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  return selectors.flatMap(selector=>[...root.querySelectorAll(selector)].filter(e=>!e.hidden&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e),ink=colour(s.color),paper=colour(s.backgroundColor),a=lum(ink),b=lum(paper);return {selector,id:e.dataset.foodControl||e.dataset.stationId||null,x:r.x,y:r.y,w:r.width,h:r.height,text:e.textContent,scrollW:e.scrollWidth,scrollH:e.scrollHeight,clientW:e.clientWidth,clientH:e.clientHeight,opaque:(paper[3]??1)>=.99,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};}));
}
function snapshot(){return {diagnostics:diagnostics(),boxes:boxes(),budget:presentation.budget,state:presentation.state,layout:presentation.layout,activeTask:{jobId:task.jobId,rank:task.rank,mode:task.mode,limits:task.params.limits},feedback};}
function cleanup(){mount.dispose();mount.dispose();draw();return {children:root.childElementCount,memory:{...renderer.info.memory},cameraRestored:JSON.stringify(camera.position.toArray())===JSON.stringify(original.position)&&JSON.stringify(camera.quaternion.toArray())===JSON.stringify(original.quaternion)};}
window.g4eQA={load,exercise,preview,diagnostics,snapshot,cleanup,tick,publish(){__hp.teleport=()=>{};}};
</script></html>`;}

async function main(){
  const args=process.argv.slice(2),out=path.resolve(get(args,'--out','/work/evidence/g4e')),helper=path.resolve(get(args,'--helper','/opt/box/game-shot.mjs')),resume=get(args,'--resume',null);
  fs.mkdirSync(path.join(out,'shots'),{recursive:true});
  const helperSource=fs.readFileSync(helper,'utf8');need(helperSource.includes('--chrome-arg')&&helperSource.includes('--start on|off'),'unsupported installed helper CLI');
  const read=name=>JSON.parse(fs.readFileSync('content/v2/'+name+'.json','utf8'));
  const data={tables:Object.fromEntries(['economy','ranks','jobs','shops','foods','recipes','jobs_food'].map(n=>[n,read(n)])),look:read('jobs_food_look'),soFood:read('so/am_thuc')};
  const html=stage(data),htmlFile=path.join(out,'stage.html');fs.writeFileSync(htmlFile,html);
  const sessionFile=path.join(out,'browser-session.json'),saved=resume?JSON.parse(fs.readFileSync(resume,'utf8')):null,cdpPort=saved?null:await port(),cdpURL=saved?.cdpURL||'http://127.0.0.1:'+cdpPort;
  const helperArgs=[helper,'--root',process.cwd(),'--out',path.join(out,'helper'),'--name','g4e','--path','/tools/qa/g4b_stage.html','--start','off','--title-shot','off','--shots','1','--frames','0','--settle-s','0','--w','960','--h','540','--ready-timeout-s','7200','--timeout-s','9000','--chrome-arg','--remote-debugging-port='+cdpPort];
  let child=null,done=null;
  if(!saved){const fd=fs.openSync(path.join(out,'helper-command.log'),'a');fs.writeSync(fd,JSON.stringify([process.execPath,...helperArgs])+'\n');child=spawn(process.execPath,helperArgs,{stdio:['ignore',fd,fd]});fs.closeSync(fd);done=new Promise(r=>child.once('exit',(code,signal)=>r({code,signal})));fs.writeFileSync(sessionFile,JSON.stringify({cdpURL,helperPid:child.pid,helperCommand:[process.execPath,...helperArgs]},null,2));}
  const result={startedAt:new Date().toISOString(),browserSessions:1,helperHash:digest(helperSource),stageHash:digest(html),resumed:!!saved,captures:[],runs:[],budgets:[],errors:[],requests:[],pass:false};
  const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2)+'\n');let browser,page;
  try{
    for(let i=0;i<240;i++){try{const r=await fetch(cdpURL+'/json/version');if(r.ok)break;}catch{}if(i===239)throw Error('CDP timeout');await sleep(500);}
    const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');browser=await chromium.connectOverCDP(cdpURL,{timeout:120000});result.chromium=browser.version();
    const context=browser.contexts()[0];for(let i=0;i<120;i++){page=context.pages().find(p=>p.url().includes('/tools/qa/g4b_stage.html')||p.url().includes('g4e-evidence-stage.html'));if(page)break;await sleep(250);}need(page,'helper page unavailable');
    page.on('pageerror',e=>{result.errors.push(String(e));save();});page.on('console',m=>{if(m.type()==='error'){result.errors.push(m.text());save();}});page.on('response',r=>{if(r.status()>=400){result.requests.push({status:r.status(),url:r.url()});save();}});page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||'')){result.requests.push({url:r.url(),failure:r.failure()});save();}});
    await page.waitForFunction(()=>!!window.g4bStage||!!window.g4eQA,null,{timeout:300000});
    const origin=new URL(page.url()).origin;await context.route('**/g4e-evidence-stage.html',route=>route.fulfill({status:200,contentType:'text/html',body:html}));await page.goto(origin+'/g4e-evidence-stage.html',{waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>!!window.g4eQA,null,{timeout:120000});
    const nodeCatalog=createFoodCatalog({foods:data.tables.foods,recipes:data.tables.recipes,shops:data.tables.shops,details:data.tables.jobs_food,soFood:data.soFood});
    await page.evaluate(()=>document.fonts.ready);result.diagnostics=await page.evaluate(()=>g4eQA.diagnostics());save();
    const capture=async(job,width,height,options={},suffix='')=>{
      await page.setViewportSize({width,height});const name=job+'-'+width+'x'+height+suffix;
      let snapshot=await page.evaluate(({job,options})=>{g4eQA.load(job,options);return g4eQA.preview(job==='ca_phe'?'collect':'fold');},{job,options});
      await page.waitForFunction(()=>[...document.querySelectorAll('link[rel=stylesheet]')].every(l=>!!l.sheet),null,{timeout:30000});snapshot=await page.evaluate(()=>g4eQA.snapshot());
      assertFoodBoxes(snapshot,width,height);
      const mode=width>=1000?'pc':width>height?'land':'port';if(mode!=='pc'){
        const work=snapshot.boxes.find(b=>b.selector==='.food-work'),expected=data.tables.jobs_food.jobs[job].controls.touch.elements.work[mode];
        need([work.x,work.y,work.w,work.h].every((n,i)=>Math.abs(n-(options.leftHanded&&i===0?width-expected[0]-expected[2]:expected[i]))<.2),'D5 work rectangle drift');
      }
      fs.writeFileSync(path.join(out,'shots',name+'.json'),JSON.stringify(snapshot,null,2));await page.screenshot({path:path.join(out,'shots',name+'.png'),timeout:180000});result.captures.push({name,width,height,options,layout:'PASS'});save();console.log('PASS capture '+name);
    };
    for(const job of ['nem_cua_be','ca_phe']){
      for(const [width,height]of [[1280,720],[390,844],[844,390]]){
        await page.setViewportSize({width,height});await page.evaluate(job=>g4eQA.load(job,{profile:'T1',reducedMotion:true}),job);
        const run=await page.evaluate(()=>g4eQA.exercise());
        const before=structuredClone(run),p=(job==='ca_phe'?createCaPhePlugin:createNemCuaBePlugin)({tables:data.tables,catalog:nodeCatalog,tuning:data.tables.jobs_food});
        const replay=replayLog(data.tables,p,run.task,run.events),recreated=runTask(data.tables,p,{seed:run.task.seed,rank:run.task.rank,ctx:job==='nem_cua_be'?{coOrder:40}:{},makeEvents:()=>structuredClone(run.events)});
        assert.deepEqual(replay,run.score);assert.deepEqual(recreated.task,run.task);assert.deepEqual(recreated.score,run.score);assert.deepEqual(run,before);run.harness={replayEqual:true,runTaskEqual:true,inputUnchanged:true};
        need(run.limits.events<=2000&&run.limits.maxEventBytes<=256&&run.limits.bodyBytes<=262144,'finish request exceeds limits');
        fs.writeFileSync(path.join(out,job+'-'+width+'-ui.json'),JSON.stringify(run));result.runs.push({job,width,height,score:run.score,limits:run.limits,harness:run.harness});save();
        await capture(job,width,height,{profile:'T1',reducedMotion:true});
      }
      await capture(job,390,844,{profile:'T0',reducedMotion:true,leftHanded:true,greyscale:true},'-grey-left');
      for(const profile of ['T3','T2','T2M','T1','T0']){
        const s=await page.evaluate(({job,profile})=>{g4eQA.load(job,{profile,reducedMotion:true});return g4eQA.preview(job==='ca_phe'?'collect':'high');},{job,profile});
        need(s.budget.ok,'profile budget '+job+'/'+profile);result.budgets.push({job,profile,diagnostics:s.diagnostics,budget:s.budget});save();
      }
      const cleanup=await page.evaluate(()=>g4eQA.cleanup());need(cleanup.children===0&&cleanup.cameraRestored,'mount cleanup');result[job+'Cleanup']=cleanup;save();
    }
    const svgRoot='/work/attach/G4e-in/D5/assets/layouts';result.references={};for(const job of ['nem_cua_be','ca_phe']){const svg=fs.readFileSync(path.join(svgRoot,job+'.svg'),'utf8');need(svg.includes('x="12" y="254" width="366" height="410"'),'D5 SVG portrait rectangle');result.references[job]={sha256:digest(svg),workPort:[12,254,366,410],workLand:[150,84,544,238]};}
    for(let first=0;first<result.captures.length;first+=4){const captures=result.captures.slice(first,first+4).map(c=>({name:c.name,data:fs.readFileSync(path.join(out,'shots',c.name+'.png')).toString('base64')}));
      const url=await page.evaluate(async list=>{const c=document.createElement('canvas');c.width=640;c.height=420;const g=c.getContext('2d');g.fillStyle='#fff6e6';g.fillRect(0,0,640,420);for(const [i,x]of list.entries()){const image=new Image();image.src='data:image/png;base64,'+x.data;await image.decode();const ox=i%2*320,oy=Math.floor(i/2)*210;g.fillStyle='#2a1b17';g.font='12px sans-serif';g.fillText(x.name,ox+4,oy+14);const scale=Math.min(320/image.width,190/image.height);g.drawImage(image,ox+(320-image.width*scale)/2,oy+18,image.width*scale,image.height*scale);}return c.toDataURL('image/png');},captures);fs.writeFileSync(path.join(out,'contact-'+(first/4+1)+'.png'),Buffer.from(url.split(',')[1],'base64'));}
    need(!result.errors.length&&!result.requests.length,'browser errors/requests');await page.evaluate(()=>{g4eQA.load('ca_phe',{profile:'T0',reducedMotion:true});g4eQA.preview('collect');g4eQA.publish();});
    if(done){const exit=await done;result.helperExit=exit;need(exit.code===0,'helper exit '+JSON.stringify(exit));}else{for(let i=0;i<120;i++){const summary=JSON.parse(fs.readFileSync(path.join(out,'helper/g4e/summary.json'),'utf8'));if(summary.phase==='done'){need(summary.pass,'helper gate');break;}await sleep(1000);}}
    result.helperSummary=JSON.parse(fs.readFileSync(path.join(out,'helper/g4e/summary.json'),'utf8'));need(result.helperSummary.pass,'helper gate rejected');result.pass=true;result.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({pass:true,out,browserSessions:1,captures:result.captures.length}));
  }catch(error){result.errors.push(String(error.stack||error));save();fs.writeFileSync(path.join(out,'browser-failed-'+Date.now()+'.json'),JSON.stringify(result,null,2));console.error(error);console.error('Reuse retained browser: --resume '+sessionFile);process.exitCode=1;
    // Keep this exec and its helper alive: the box reaps the process group when
    // the parent command exits. A resume CLI can reload this same browser.
    if(done)await done;else if(browser?.isConnected())await new Promise(resolve=>browser.once('disconnected',resolve));}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await main();

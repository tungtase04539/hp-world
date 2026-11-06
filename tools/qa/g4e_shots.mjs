import fs from 'node:fs';
import assert from 'node:assert/strict';
import {runTask,replayLog} from '../../tests/v2/harness.mjs';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createNemCuaBePlugin} from '../../js/shared/v2/jobs/food/nem_cua_be.js';
import {createCaPhePlugin} from '../../js/shared/v2/jobs/food/ca_phe.js';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import os from 'node:os';
import {gzipSync} from 'node:zlib';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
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
scene.userData.foodRoomBudget={base:{calls:0,triangles:0},actors:{calls:0,triangles:0}};
let mount,presentation,plugin,task,now=0,events=[],feedback=[],profile='T1',options={};
const clock={now:()=>now},original={position:camera.position.toArray(),quaternion:camera.quaternion.toArray()};
function draw(){renderer.setSize(innerWidth,innerHeight,false);renderer.render(scene,camera);}
function tick(t){now=t;mount.update(t);}
function load(job,view={}){
  mount?.dispose();profile=view.profile||'T1';options=view;root.replaceChildren();events=[];feedback=[];now=0;
  root.dataset.foodLeftHanded=String(!!view.leftHanded);root.dataset.foodTapToHold=String(!!view.tapToHold);root.dataset.foodReducedMotion=String(!!view.reducedMotion);
  const opts={tables,catalog,tuning:tables.jobs_food};plugin=(job==='ca_phe'?createCaPhePlugin:createNemCuaBePlugin)(opts);
  task=plugin.makeTask('browser:'+job,view.rank||'tho_ca',job==='nem_cua_be'?{coOrder:40}:view.rank==='chu'?{mode:'counter',foodIds:['ca_phe_muoi']}:{});if(!task.jobId)throw Error(JSON.stringify(task));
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
  tick(at);const meta=task.params.orderMeta[op.orderId];
  if(presentation.state.cueId!==op.cueId){
    if(task.jobId==='ca_phe'&&options.input==='keyboard'){
      for(let i=0;presentation.state.detail.pha_phin.activePhin!==meta.phin&&i<task.params.limits.phins;i++)key('keydown','KeyQ');
    }else if(task.jobId==='ca_phe'){
      // The HUD has four direct tabs. Reach 5/6 through its actual R1 button.
      root.querySelectorAll('.food-tab')[Math.min(meta.phin,3)].click();
      for(let i=3;i<meta.phin;i++)root.querySelector('[data-food-control="R1"]').click();
    }else if(options.input==='keyboard'){
      const ids=[...new Set(task.params.operations.map(o=>o.stationId))];key('keydown','Digit'+(ids.indexOf(op.stationId)+1));
    }else [...root.querySelectorAll('.food-tab')].find(e=>e.dataset.stationId===op.stationId).click();
  }
  tick(at);if(presentation.state.cueId!==op.cueId)throw Error('UI selected '+presentation.state.cueId+' expected '+op.cueId+' '+op.kind+' at '+at);
}
function act(row){
  const {op,kind,at}=row;select(op,at);
  const isHold=op.mode==='hold',isStart=kind.endsWith('_start');
  const touch=options.input==='touch'||options.input!=='keyboard'&&Number(op.orderId.slice(1))%2===0;
  if(isHold){
    if(touch){
      const startY=op.metric==='gesture'&&op.target==='up'?.75:.5;
      if(isStart)pointer('pointerdown',.5,startY);else{
        let x=.5,y=startY;if(op.metric==='gesture'){const r=presentation.layout.work,px=task.params.limits.minSwipePx;const dx=op.target==='left'?-px:op.target==='right'?px:0,dy=op.target==='up'?-px:op.target==='down'?px:0;x+=dx/r.w*(options.leftHanded?-1:1);y+=dy/r.h;}
        pointer('pointerup',x,y);
      }
    }else{
      const dirs={up:'ArrowUp',left:'ArrowLeft',right:'ArrowRight',down:'ArrowDown'},code=op.metric==='gesture'?dirs[op.target]:'Space';key(isStart?'keydown':'keyup',code);
    }
  }else if(op.mode==='fire'){
    if(touch){pointer('pointerdown');pointer('pointerup');}
    else{const code=isStart?(op.kind==='low'?'KeyQ':'KeyE'):'Space';key('keydown',code);key('keyup',code);}
  }else{
    let x=op.metric==='ratio'?op.target:op.kind==='crab'?(op.target+.5)/3:op.kind==='cut'?1:op.kind==='drip'?(op.target-task.params.limits.dripIntervalMs[0]/2)/(task.params.limits.dripIntervalMs[1]*2-task.params.limits.dripIntervalMs[0]/2):.5;
    if(touch){if(options.leftHanded)x=1-x;pointer('pointerdown',x);pointer('pointerup',x);}
    else{if(op.metric==='ratio'||op.kind==='crab'){const count=op.kind==='crab'?op.target:Math.round(op.target*100);for(let i=0;i<count;i++){key('keydown','BracketRight');key('keyup','BracketRight');}}key('keydown','Space');key('keyup','Space');}
  }
  const e=events.at(-1);if(!e||e.kind!==kind||e.payload.cueId!==op.cueId||e.atMs!==at)throw Error('UI action mismatch '+JSON.stringify({expected:{kind,cueId:op.cueId,at},actual:e}));
}
function exercise(){const plan=nominal();for(const row of plan)act(row);const score=scoreLog(tables.jobs,plugin,events,task),details=plugin.score(events,task);if(!score.valid||score.quality<1.22)throw Error('UI score '+JSON.stringify(score));return {task,events,score,orders:details.orders,feedback,limits:{events:events.length,maxEventBytes:Math.max(...events.map(e=>new TextEncoder().encode(JSON.stringify(e)).length)),bodyBytes:new TextEncoder().encode(JSON.stringify({taskId:'\\u0000'.repeat(160),reqId:'\\u0000'.repeat(160),events})).length}};}
function preview(kind){const row=nominal().find(r=>r.op.kind===kind&&(!r.kind.endsWith('_end')));if(!row)throw Error('missing preview '+kind);for(const r of nominal()){if(r.op.cueId===row.op.cueId&&r.kind===row.kind)break;act(r);}select(row.op,row.at);if(options.maxGauge)for(let i=0;i<100;i++){key('keydown','BracketRight');key('keyup','BracketRight');}draw();return snapshot();}
function jobResources(){
  const object=scene.getObjectByName('food-presentation'),textures=new Set();let particles=0,lights=0;
  object?.traverse(o=>{if(o.isPoints)particles+=o.geometry.attributes.position.count;if(o.isLight)lights++;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)for(const v of Object.values(m))if(v?.isTexture)textures.add(v);});
  return {textureBytes:[...textures].reduce((n,t)=>n+(t.image?.width||0)*(t.image?.height||0)*4,0),particles,lights,hostLights:scene.children.filter(o=>o.isLight).length};
}
function diagnostics(){return {tier:__hp.tier,gpu:__hp.gpu,profile,jobResources:jobResources(),time:21,weather:'clear',calls:renderer.info.render.calls,tris:renderer.info.render.triangles,memory:{...renderer.info.memory},webgl2:gl instanceof WebGL2RenderingContext};}
function boxes(){
  const selectors=['.food-work','.food-control','.food-tab','.food-leave','.food-rail','.food-gauges','.food-quality','.food-timer','.food-job','.food-hint','.food-tabs'];
  const colour=s=>(s.match(/[\\d.]+/g)||[]).map(Number),lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  return selectors.flatMap(selector=>[...root.querySelectorAll(selector)].filter(e=>!e.hidden&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e),ink=colour(s.color),paper=colour(s.backgroundColor),a=lum(ink),b=lum(paper);return {selector,id:e.dataset.foodControl||e.dataset.stationId||null,x:r.x,y:r.y,w:r.width,h:r.height,text:e.textContent,scrollW:e.scrollWidth,scrollH:e.scrollHeight,clientW:e.clientWidth,clientH:e.clientHeight,opaque:(paper[3]??1)>=.99,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};}));
}
function gaugeDetails(){
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,text:e.textContent};};
  const panel=root.querySelector('.food-gauges');return {panel:rect(panel),rows:[...panel.querySelectorAll('.food-gauge,.food-stage')].map(e=>({...rect(e),id:e.dataset.gaugeId||e.dataset.stageId,word:rect(e.querySelector('.food-gauge-word,.food-stage-word'))})),strips:[...panel.querySelectorAll('.food-stage-strip')].map(rect)};
}
function snapshot(){return {gauges:gaugeDetails(),accessibility:{motion:root.querySelector('.food-frame').dataset.motion,filter:getComputedStyle(stage).filter},diagnostics:diagnostics(),boxes:boxes(),budget:presentation.budget,state:presentation.state,layout:presentation.layout,activeTask:{jobId:task.jobId,rank:task.rank,mode:task.mode,limits:task.params.limits},feedback};}
function cleanup(){mount.dispose();mount.dispose();draw();return {children:root.childElementCount,memory:{...renderer.info.memory},cameraRestored:JSON.stringify(camera.position.toArray())===JSON.stringify(original.position)&&JSON.stringify(camera.quaternion.toArray())===JSON.stringify(original.quaternion)};}
window.g4eQA={load,exercise,preview,diagnostics,snapshot,cleanup,tick};
</script></html>`;}
// Pinned extracts of the two D5 SVGs; --d5-root verifies the originals when
// supplied. The portable CLI needs neither /opt/box/game-shot.mjs nor a helper
// that keeps a previous browser alive. It owns and closes exactly one CDP session.
const referenceHashes={nem_cua_be:'58586c57363a84500c739a46bfc90aabeadf4ea591ef7195495a310fab3ba368',ca_phe:'6cc4c49bc6b357b0dc499d4917f8353b300d97f4473be4ca463d971b87113ac5'};
function d5References(directory){
  return Object.fromEntries(Object.entries(referenceHashes).map(([job,sha256])=>{
    const source=directory&&path.join(directory,job+'.svg');
    if(source){
      const svg=fs.readFileSync(source,'utf8');need(digest(svg)===sha256,'D5 SVG hash drift: '+job);
      for(const rect of ['x="12" y="254" width="366" height="410"','x="150" y="84" width="544" height="238"'])need(svg.includes(rect),'D5 SVG rectangle: '+job);
    }
    return [job,{sha256,source:source||'pinned D5 SVG extract',port:[12,254,366,410],land:[150,84,544,238],pc:[220,130,800,450],pcSource:'G4b foodLayout PC input rectangle; SVG shows the projected G3 area'}];
  }));
}
export function assertG4eLayout(snapshot,width,height,reference){
  assertFoodBoxes(snapshot,width,height);
  const mode=width>=1000?'pc':width>height?'land':'port',work=snapshot.boxes.find(b=>b.selector==='.food-work'),expected=reference[mode];
  need([work.x,work.y,work.w,work.h].every((n,i)=>Math.abs(n-(snapshot.state.accessibility.leftHanded&&i===0?width-expected[0]-expected[2]:expected[i]))<.2),'D5 work rectangle drift');
  const {panel,rows,strips}=snapshot.gauges;
  const contains=(a,b)=>b.x>=a.x-.1&&b.y>=a.y-.1&&b.x+b.w<=a.x+a.w+.1&&b.y+b.h<=a.y+a.h+.1;
  for(const row of [panel,...strips,...rows,...rows.map(r=>r.word)]){
    need(row.scrollWidth<=row.clientWidth,'gauge horizontal clipping: '+(row.id||row.text));
    // Phin droplets and target needles may extend below a row. Check vertical
    // clipping on the text, strip and panel; every label must also fit its row.
    if(!rows.includes(row))need(row.scrollHeight<=row.clientHeight,'gauge vertical clipping: '+(row.id||row.text));
    need(contains(panel,row),'gauge outside panel: '+(row.id||row.text));
  }
  for(const row of rows){need(contains(row,row.word),'gauge word outside row: '+row.id);need(!/\b(?:up|down|left|right)\b/.test(row.word.text),'untranslated direction');}
  return true;
}
async function playwrightModule(requested){
  if(requested)return import(path.isAbsolute(requested)?pathToFileURL(requested).href:requested);
  for(const name of ['playwright-core','playwright','/usr/local/lib/node_modules/playwright-core/index.mjs']){
    try{return await import(name);}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
  }
  throw Error('Playwright unavailable: pass --playwright /absolute/path/to/playwright-core/index.mjs or set PW_PATH');
}
function staticServer(root,html){
  const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'};
  return http.createServer((req,res)=>{
    try{
      const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      if(pathname==='/g4e-evidence-stage.html'){res.writeHead(200,{'content-type':'text/html'});res.end(html);return;}
      const file=path.resolve(root,'.'+pathname);
      if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
      res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(file).pipe(res);
    }catch{res.writeHead(404);res.end();}
  });
}
async function main(){
  const args=process.argv.slice(2);
  if(args.includes('--help')){console.log('node tools/qa/g4e_shots.mjs --out <directory> [--root <repo>] [--chrome <Chromium executable>] [--playwright <module>] [--d5-root <D5/assets/layouts>]');return;}
  const root=path.resolve(get(args,'--root',fileURLToPath(new URL('../../',import.meta.url)))),out=path.resolve(get(args,'--out',path.join(os.tmpdir(),'g4e-evidence')));
  const chrome=get(args,'--chrome',process.env.CHROME_PATH||['/usr/bin/chromium','/usr/bin/chromium-browser','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>fs.existsSync(p)));
  need(chrome,'Chromium unavailable: pass --chrome or set CHROME_PATH');
  fs.mkdirSync(path.join(out,'shots'),{recursive:true});
  const read=name=>JSON.parse(fs.readFileSync(path.join(root,'content/v2',name+'.json'),'utf8'));
  const data={tables:Object.fromEntries(['economy','ranks','jobs','shops','foods','recipes','jobs_food'].map(n=>[n,read(n)])),look:read('jobs_food_look'),soFood:read('so/am_thuc')};
  const html=stage(data);fs.writeFileSync(path.join(out,'stage.html'),html);
  const defaultRefs='/work/attach/G4e-in/D5/assets/layouts';
  const result={startedAt:new Date().toISOString(),browserSessions:0,stageHash:digest(html),references:d5References(get(args,'--d5-root',fs.existsSync(defaultRefs)?defaultRefs:null)),captures:[],runs:[],budgets:[],errors:[],requests:[],pass:false};
  const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2)+'\n');save();
  const {chromium}=await playwrightModule(get(args,'--playwright',process.env.PW_PATH));
  const server=staticServer(root,html),profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'g4e-chrome-'));
  let browser,child,childDone,page;
  try{
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const cdpPort=await port(),cdpURL='http://127.0.0.1:'+cdpPort;
    const chromeArgs=['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--no-default-browser-check','--disable-background-networking','--user-data-dir='+profileDir,'--remote-debugging-port='+cdpPort,'about:blank'];
    const fd=fs.openSync(path.join(out,'chromium.log'),'w');child=spawn(chrome,chromeArgs,{stdio:['ignore',fd,fd]});fs.closeSync(fd);
    let spawnError=null;child.on('error',e=>spawnError=e);childDone=new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal})));
    result.browserSessions=1;result.command=[chrome,...chromeArgs];save();
    for(let i=0;i<120;i++){
      if(spawnError)throw spawnError;if(child.exitCode!==null)throw Error('Chromium exited '+child.exitCode);
      try{const response=await fetch(cdpURL+'/json/version',{signal:AbortSignal.timeout(2000)});if(response.ok)break;}catch{}
      need(i<119,'CDP timeout');await sleep(250);
    }
    browser=await chromium.connectOverCDP(cdpURL,{timeout:30000});result.chromium=browser.version();
    const context=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block',hasTouch:true,reducedMotion:'reduce'});
    page=await context.newPage();page.setDefaultTimeout(120000);
    page.on('pageerror',e=>{result.errors.push(String(e));save();});
    page.on('console',m=>{if(m.type()==='error'){result.errors.push(m.text());save();}});
    page.on('response',r=>{if(r.status()>=400){result.requests.push({status:r.status(),url:r.url()});save();}});
    page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||'')){result.requests.push({url:r.url(),failure:r.failure()});save();}});
    await page.goto('http://127.0.0.1:'+server.address().port+'/g4e-evidence-stage.html',{waitUntil:'load'});
    await page.waitForFunction(()=>!!window.g4eQA);await page.evaluate(()=>document.fonts.ready);
    result.diagnostics=await page.evaluate(()=>g4eQA.diagnostics());save();
    const nodeCatalog=createFoodCatalog({foods:data.tables.foods,recipes:data.tables.recipes,shops:data.tables.shops,details:data.tables.jobs_food,soFood:data.soFood});
    const ready=async()=>{
      await page.waitForFunction(()=>[...document.querySelectorAll('link[rel=stylesheet]')].every(l=>!!l.sheet));
      // With motion enabled, a freshly inserted kit button may still be fading
      // from transparent. Measure its settled colours without disabling motion.
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(document.getAnimations().filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished));});
    };
    const capture=async(job,width,height,options={},suffix='')=>{
      const name=job+'-'+width+'x'+height+suffix;
      await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:options.reducedMotion?'reduce':'no-preference'});
      await page.evaluate(({job,options})=>{g4eQA.load(job,options);g4eQA.preview(options.previewKind||(job==='ca_phe'?'collect':'fold'));},{job,options});
      await ready();await page.evaluate(()=>document.fonts.ready);
      const snapshot=await page.evaluate(()=>g4eQA.snapshot());
      fs.writeFileSync(path.join(out,'shots',name+'.json'),JSON.stringify(snapshot,null,2));
      await page.screenshot({path:path.join(out,'shots',name+'.png'),timeout:180000});
      assertG4eLayout(snapshot,width,height,result.references[job]);
      need(snapshot.accessibility.motion===(options.reducedMotion?'reduced':'full'),'reduced motion setting');
      if(options.greyscale)need(snapshot.accessibility.filter==='grayscale(1)','greyscale filter');
      result.captures.push({name,width,height,options,layout:'PASS',work:snapshot.layout.work,gauges:snapshot.gauges});save();console.log('PASS capture '+name);
    };
    const exercise=async(job,width,height,input,rank='tho_ca')=>{
      await page.setViewportSize({width,height});await page.evaluate(({job,input,rank})=>g4eQA.load(job,{profile:'T1',input,rank,reducedMotion:true}),{job,input,rank});await ready();
      const run=await page.evaluate(()=>g4eQA.exercise()),p=(job==='ca_phe'?createCaPhePlugin:createNemCuaBePlugin)({tables:data.tables,catalog:nodeCatalog,tuning:data.tables.jobs_food});
      const ctx=job==='nem_cua_be'?{coOrder:40}:rank==='chu'?{mode:'counter',foodIds:['ca_phe_muoi']}:{};
      const replay=replayLog(data.tables,p,run.task,run.events),recreated=runTask(data.tables,p,{seed:run.task.seed,rank:run.task.rank,ctx,makeEvents:()=>structuredClone(run.events)});
      assert.deepEqual(replay,run.score);assert.deepEqual(recreated.task,run.task);assert.deepEqual(recreated.score,run.score);
      need(run.orders.every(o=>o.completeRecipe&&o.served),'incomplete recipe');
      need(run.limits.events<=2000&&run.limits.maxEventBytes<=256&&run.limits.bodyBytes<=262144,'finish request exceeds limits');
      need(run.events.at(-1).kind==='serve'&&run.events.at(-1).atMs>=p.minDurationS(run.task)*1000,'meaningful duration');
      const file=job+'-'+rank+'-'+width+'x'+height+'-'+input+'.json.gz';run.harness={replayEqual:true,runTaskEqual:true};
      fs.writeFileSync(path.join(out,file),gzipSync(JSON.stringify(run)));
      result.runs.push({job,rank,width,height,input,file,score:run.score,limits:run.limits,orders:run.orders.length,lastAtMs:run.events.at(-1).atMs,minDurationS:p.minDurationS(run.task),harness:run.harness});save();console.log('PASS mount '+job+'/'+rank+'/'+input+'/'+width+' '+run.score.quality);
    };
    for(const job of ['ca_phe','nem_cua_be']){
      for(const [width,height]of [[1280,720],[390,844],[844,390]]){
        await capture(job,width,height,{profile:'T1',input:'touch',reducedMotion:true});
      }
      await capture(job,390,844,{profile:'T0',input:'touch',leftHanded:true,greyscale:true,reducedMotion:true},'-grey-left');
      await capture(job,844,390,{profile:'T1',input:'keyboard',reducedMotion:false},'-motion');
      for(const [width,height]of [[390,844],[844,390]])await capture(job,width,height,{profile:'T1',input:'keyboard',reducedMotion:true,previewKind:job==='ca_phe'?'drip':'ratio',maxGauge:true},'-max-gauges');
    }
    for(const job of ['ca_phe','nem_cua_be']){
      for(const [width,height]of [[1280,720],[390,844],[844,390]])for(const input of ['keyboard','touch'])await exercise(job,width,height,input);
      for(const profile of ['T3','T2','T2M','T1','T0']){
        const snapshot=await page.evaluate(({job,profile})=>{g4eQA.load(job,{profile,reducedMotion:true});return g4eQA.preview(job==='ca_phe'?'collect':'high');},{job,profile});
        const d=snapshot.diagnostics,actual={calls:d.calls,triangles:d.tris,textureBytes:d.jobResources.textureBytes,particles:d.jobResources.particles,lights:d.jobResources.lights};
        need(snapshot.budget.ok&&actual.calls>0&&actual.triangles>0,'profile did not render '+job+'/'+profile);
        for(const key of Object.keys(actual))need(actual[key]<=snapshot.budget.limit[key],'actual profile budget '+job+'/'+profile+'/'+key);
        result.budgets.push({job,profile,diagnostics:d,actual,budget:snapshot.budget});save();console.log('PASS budget '+job+'/'+profile);
      }
      const cleanup=await page.evaluate(()=>g4eQA.cleanup());need(cleanup.children===0&&cleanup.cameraRestored,'mount cleanup');result[job+'Cleanup']=cleanup;save();
    }
    for(const input of ['keyboard','touch'])await exercise('ca_phe',1280,720,input,'chu');
    await page.evaluate(()=>g4eQA.cleanup());
    for(let first=0;first<result.captures.length;first+=4){
      const list=result.captures.slice(first,first+4).map(c=>({name:c.name,data:fs.readFileSync(path.join(out,'shots',c.name+'.png')).toString('base64')}));
      const url=await page.evaluate(async list=>{const c=document.createElement('canvas');c.width=800;c.height=540;const g=c.getContext('2d');g.fillStyle='#fff6e6';g.fillRect(0,0,800,540);for(const [i,x]of list.entries()){const img=new Image();img.src='data:image/png;base64,'+x.data;await img.decode();const ox=i%2*400,oy=Math.floor(i/2)*270;g.fillStyle='#2a1b17';g.font='12px sans-serif';g.fillText(x.name,ox+4,oy+14);const scale=Math.min(400/img.width,250/img.height);g.drawImage(img,ox+(400-img.width*scale)/2,oy+18,img.width*scale,img.height*scale);}return c.toDataURL('image/png');},list);
      fs.writeFileSync(path.join(out,'contact-'+(first/4+1)+'.png'),Buffer.from(url.split(',')[1],'base64'));
    }
    need(!result.errors.length&&!result.requests.length,'browser errors or failed requests');result.pass=true;
  }catch(error){result.errors.push(String(error.stack||error));console.error(error);process.exitCode=1;
  }finally{
    if(browser)await browser.close().catch(()=>{});
    if(child&&child.exitCode===null){child.kill('SIGTERM');await Promise.race([childDone,sleep(5000)]);if(child.exitCode===null)child.kill('SIGKILL');}
    if(server.listening)await new Promise(resolve=>server.close(resolve));
    fs.rmSync(profileDir,{recursive:true,force:true});result.finishedAt=new Date().toISOString();save();
  }
  console.log(JSON.stringify({pass:result.pass,out,browserSessions:result.browserSessions,captures:result.captures.length,runs:result.runs.length,budgets:result.budgets.length}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await main();

#!/usr/bin/env node
// /opt/box/game-shot.mjs owns the only Chromium. Its documented PW_PATH seam
// extends the first screenshot with jobs checks and the unchanged diag/tour CDP adapter.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {inputs} from '../../tests/v2/g3h_acceptance.test.mjs';
import {solution} from '../../tests/v2/g4f_fixtures.test.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const save=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2));
async function child(args,file,timeout=900000,env={}){
  const fd=fs.openSync(file,'w'),p=spawn(process.execPath,args,{cwd:root,env:{...process.env,...env},stdio:['ignore',fd,fd],detached:true});
  let escalation,stopping=false;
  const kill=signal=>{try{process.kill(-p.pid,signal);}catch{}};
  const stop=()=>{stopping=true;kill('SIGTERM');escalation??=setTimeout(()=>kill('SIGKILL'),5000);};
  // The helper may handle SIGTERM while CDP is still awaiting a screenshot.
  // Keep cleanup bounded and propagate the outer timeout to its whole group.
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
  const timer=setTimeout(stop,timeout);
  try{const result=await new Promise((resolve,reject)=>{p.once('error',reject);p.once('exit',(code,signal)=>resolve({code,signal}));});
    if(stopping)throw Error('i1f_qa_child_stopped');return result;}
  finally{clearTimeout(timer);clearTimeout(escalation);process.off('SIGTERM',stop);process.off('SIGINT',stop);fs.closeSync(fd);kill('SIGKILL');}
}
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/tokens.css">
<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#e8e3d5}#canvas,#stage{position:absolute;inset:0;width:100%;height:100%}#stage>.pc-port{height:100%}</style>
<canvas id="canvas"></canvas><main id="stage"></main></html>`;

async function stageJobs(browser,origin,out){
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
  const result={families:[],errors:[],note:'Deterministic elapsed/UTC fixtures; real mounts, G14, G2, SoloStore and G20 bridge. No GPU performance claim.'};
  page.on('pageerror',e=>result.errors.push(e.message));
  try{
    await page.route('**/__i1f_stage',route=>route.fulfill({contentType:'text/html',body:html}));
    await page.goto(origin+'/__i1f_stage');
    await page.evaluate(async()=>{
      const THREE=await import('three');
      const {createI1ClientJobs}=await import('/js/v2/integration/jobs.js');
      const {createI1Content}=await import('/js/v2/integration/ports.js');
      const {createLocalSoloStore}=await import('/js/v2/solo/store.js');
      const {createSoloWallet}=await import('/js/v2/solo/wallet.js');
      const {createLegacyBridge}=await import('/js/v2/solo/migrate.js');
      const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import('/js/shared/v2/clock.js');
      await (await import('/js/game_time.js')).loadGameClock('?v2=1');
      const content=createI1Content(),tables={};
      for(const name of ['economy','ranks','jobs','shops','foods','recipes','fleet','fleet_running','events','transit_geo','world_v2'])tables[name]=await content.json('content/v2/'+name+'.json');
      tables.running=tables.fleet_running;
      let utc=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000*10/24),elapsed=0,start=utc;
      const now=()=>utc,store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now});
      const bridge=createLegacyBridge({store,wallet,now,storage:{getItem:()=>null,setItem(){},removeItem(){}}});
      const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,640/360,.1,5000);
      scene.add(new THREE.HemisphereLight(0xffffff,0x667777,2));camera.position.set(40,60,80);camera.lookAt(0,0,0);
      const renderer=new THREE.WebGLRenderer({canvas:document.querySelector('#canvas'),antialias:false});renderer.setSize(640,360,false);renderer.setClearColor('#d5e1de');
      scene.userData.foodRoomBudget={base:{calls:0,triangles:0},actors:{calls:0,triangles:0}};
      const game={net:{online:false},pState:{pos:{x:0,z:0}},tier:0,dayNight:{mode:'pho'},scene,camera,renderer};
      const jobs=await createI1ClientJobs(game,{tables,content,solo:{store,wallet,bridge,current:()=>true},now,clock:()=>elapsed,rng:()=>.071,
        context:()=>({accountCreatedAt:start-96*3600000,playedMinutesToday:0})});
      const root=document.querySelector('#stage');let run,offer;
      window.__i1f={jobs,game,root,async mount(id){run?.dispose();root.replaceChildren();elapsed=0;start=utc;
        offer=(await jobs.transport.offers()).jobs.find(row=>row.jobId===id);if(!offer?.available)throw Error(id+':'+offer?.reason);
        run=await jobs.mount(root,offer);renderer.render(scene,camera);return offer;},
        tick(ms){elapsed=ms;utc=start+Math.ceil(ms);jobs.sample();},get run(){return run;},get offer(){return offer;},
        draw(){renderer.render(scene,camera);},
        async finish(){const answer=await run.finish();return {answer,runner:run.snapshot(),earned:jobs.state().earnedToday,receipts:wallet.history(1000).map(r=>({kind:r.kind,amount:r.amount}))};},
        dispose(){run?.dispose();jobs.dispose();renderer.dispose();return {nodes:root.childElementCount,foodRoots:scene.children.filter(o=>o.name==='food-presentation').length};}};
    });
    for(const [family,job] of [['port','hoa_tieu'],['food','phu_bep'],['service','nghe_si']]){
      const row={family,job,ok:false};result.families.push(row);save(path.join(out,'mounts.json'),result);
      try{
        const offer=await page.evaluate(id=>__i1f.mount(id),job);row.taskId=offer.taskId;
        await page.screenshot({path:path.join(out,job+'.png'),timeout:180000});
        if(family==='port'){
          const events=inputs(offer.task);
          row.controls=await page.evaluate(events=>{
            const q=__i1f;let clicks=0;
            for(const e of events){q.tick(e.atMs);for(let i=0;i<500&&!q.run.mount.snapshot().caughtUp;i++)q.jobs.sample();
              const p=e.payload,selector=`[data-pilot-action="${p.c}"]`+(['radio','buoy'].includes(p.c)?`[data-choice="${p.id}"]`:'');
              const button=q.root.querySelector(selector);if(!button||button.disabled)throw Error('control_unavailable:'+selector);
              button.click();clicks++;q.jobs.sample();}
            const end=events.at(-1).atMs+1;q.tick(end);for(let i=0;i<500&&!q.run.snapshot().submitted;i++)q.jobs.sample();
            return {clicks,runner:q.run.snapshot()};
          },events);
        }else if(family==='food'){
          const events=solution(offer.task);
          row.controls=await page.evaluate(events=>{
            const q=__i1f;
            for(const e of events){q.tick(e.atMs);q.root.dispatchEvent(new CustomEvent('food-action',{detail:{kind:e.kind,...e.payload}}));}
            q.tick(Math.max(events.at(-1).atMs,q.offer.minDurationS*1000));
            return {publicFoodIntents:events.length,runner:q.run.snapshot()};
          },events);
        }else row.controls=await page.evaluate(()=>{
          const q=__i1f,t=q.offer.task;let clicks=0;
          for(const b of t.stimuli){q.tick(b.targetAtMs);q.root.querySelector(`[data-service-action="lane-${b.lane}"]`).click();clicks++;}
          q.tick(t.completion.targetAtMs);q.root.querySelector('[data-service-action="complete"]').click();return {clicks:clicks+1,runner:q.run.snapshot()};
        });
        row.settlement=await page.evaluate(()=>__i1f.finish());row.ok=row.settlement.answer.valid===true&&row.settlement.answer.money>0;
      }catch(error){row.error=error.message;}
      save(path.join(out,'mounts.json'),result);
    }
    result.families.push({family:'transport',job:'xe_om',ok:false,gap:'Production host has no scene.acquire/control lease or geometry/crane ports. No fixture scene substituted for this acceptance.'});
    result.cleanup=await page.evaluate(()=>__i1f.dispose());
  }catch(error){result.errors.push(error.stack);}
  finally{await context.close();save(path.join(out,'mounts.json'),result);}
  return result;
}

// Keyboard activation uses the existing G18 controls even when its compact
// layout puts the footer below the pointer viewport. Retain the layout failure
// in screenshots; never hide the picker or invoke the origin authority here.
export async function dismissI1Origin(page,out){
  const picker=page.locator('.v2-origin-layer .v2-origin');
  if(!await picker.count())return;
  await page.screenshot({path:path.join(out,'origin-keyboard-before.png'),timeout:180000});
  const start=picker.locator('.v2-origin-footer > button');
  await start.focus();await start.press('Enter');
  await page.waitForFunction(()=>!document.querySelector('.v2-origin-layer'),null,{timeout:180000});
  const story=page.locator('#v2-story-scene');await story.waitFor({state:'visible',timeout:180000});
  await page.screenshot({path:path.join(out,'origin-keyboard-story.png'),timeout:180000});
  const close=story.getByRole('button',{name:/^(Đóng|Close)$/});await close.focus();await close.press('Enter');
  await story.waitFor({state:'hidden',timeout:180000});
  save(path.join(out,'origin-keyboard.json'),{method:'focus and Enter on existing G18 Start/Close controls',layoutCertified:false});
}

export async function inspectI1Jobs(browser,page,out,endpoint){
  const summary={oneBrowser:true,boot:null,errors:[],pass:false};save(path.join(out,'summary.json'),summary);
  try{
    await page.evaluate(async()=>{
      const {on}=await import('/js/gamehooks.js');
      await new Promise(resolve=>{const off=on('frame',(_dt,_time,game)=>{window.__i1QAGame=game;off();resolve();});});
    });
    summary.boot=await page.evaluate(async()=>{
      const game=__i1QAGame;
      try{const client=await game.v2.whenV2Ready(game);return {ok:client.enabled,sameJobs:game.jobs4===client.jobs,
        sameStore:client.jobs.store===client.solo.store,sameWallet:client.jobs.wallet===client.solo.wallet,
        pluginCount:client.jobs.plugins.length,registry:!!game.v2.solo('jobs4'),tier:__hp.tier,gpu:__hp.gpu,
        offers:(await client.jobs.transport.offers()).jobs.map(o=>({jobId:o.jobId,available:o.available,reason:o.reason}))};}
      catch(error){return {ok:false,error:error.message};}
    });
    save(path.join(out,'summary.json'),summary);
    await dismissI1Origin(page,out);
    const url=new URL(page.url()),configuration={root,endpoint,baseURL:url.origin+'/',out,viewport:{width:960,height:540},snapshotDir:path.join(out,'viewpoints')};
    const preload=path.join(out,'register-loader.mjs');
    fs.writeFileSync(preload,"import {register} from 'node:module';\nregister("+JSON.stringify(pathToFileURL(path.join(root,'tools/qa/i1_cdp_loader.mjs')).href)+",{data:"+JSON.stringify(configuration)+"});\n");
    summary.diag=await child(['--import',preload,'tools/diag.mjs','--port',url.port,'--quality','lite'],path.join(out,'diag.log'),240000,{PW_PATH:'/usr/local/lib/node_modules/playwright-core/index.mjs'});
    save(path.join(out,'summary.json'),summary);
    summary.tour=await child(['--import',preload,'tools/tour.mjs','--port',url.port,'--quality','lite','--out',path.join(out,'tour')],path.join(out,'tour.log'),900000,{PW_PATH:'/usr/local/lib/node_modules/playwright-core/index.mjs'});
    save(path.join(out,'summary.json'),summary);
    summary.mounts=await stageJobs(browser,url.origin,out);
    summary.cleanup=await page.evaluate(()=>{const game=__i1QAGame;game.i1Client?.dispose();return {jobsRemoved:!game.jobs4,clientRemoved:!game.i1Client};});
    summary.pass=summary.boot?.ok&&summary.diag.code===0&&summary.tour.code===0&&!summary.mounts.errors.length&&summary.mounts.families.every(r=>r.ok);
  }catch(error){summary.errors.push(error.stack);}
  finally{save(path.join(out,'summary.json'),summary);}
}
async function main(){
  const args=process.argv.slice(2),i=args.indexOf('--out'),out=path.resolve(i<0?'/work/evidence/i1f/browser':args[i+1]);fs.mkdirSync(out,{recursive:true});
  const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
  const bridge=path.join(out,'game-shot-bridge.mjs'),installed='/opt/box/game-shot.mjs';
  fs.writeFileSync(bridge,`import {chromium as real} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
import {inspectI1Jobs} from ${JSON.stringify(import.meta.url)};
export const chromium={...real,launch:async options=>{
 const browser=await real.launch({...options,args:[...options.args,'--remote-debugging-port=${port}']}),newContext=browser.newContext.bind(browser);let first=true;
 browser.newContext=async options=>{const context=await newContext(options);if(!first)return context;first=false;
 const newPage=context.newPage.bind(context);let firstPage=true;context.newPage=async()=>{const page=await newPage();if(!firstPage)return page;firstPage=false;
 const shot=page.screenshot.bind(page);let inspected=false;page.screenshot=async options=>{const image=await shot(options);
 if(!inspected&&options.path?.endsWith('/world/01.png')){inspected=true;page.screenshot=shot;
 await inspectI1Jobs(browser,page,${JSON.stringify(out)},'http://127.0.0.1:${port}');}return image;};return page;};return context;};return browser;}};
`);
  save(path.join(out,'provenance.json'),{helper:installed,sha256:createHash('sha256').update(fs.readFileSync(installed)).digest('hex'),extension:'PW_PATH screenshot hook; one browser; unchanged diag/tour via I1c CDP loader',performance:'CPU functional only'});
  const shot=await child([installed,'--root',root,'--out',out,'--name','world','--path','/index.html?quality=lite&v2=1&aq=0',
    '--w','960','--h','540','--shots','1','--frames','0','--settle-s','20','--title-shot','off','--ready-timeout-s','900','--timeout-s','3400'],
    path.join(out,'game-shot.log'),3500000,{PW_PATH:bridge});
  const summary=fs.existsSync(path.join(out,'summary.json'))?JSON.parse(fs.readFileSync(path.join(out,'summary.json'))):{};
  console.log(JSON.stringify({shot,pass:summary.pass??false,out}));process.exitCode=shot.code===0&&summary.pass?0:1;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();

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
function processes(group,all=false){
  return fs.readdirSync('/proc').filter(p=>/^\d+$/.test(p)).flatMap(pid=>{
    try{
      const stat=fs.readFileSync(`/proc/${pid}/stat`,'utf8'),fields=stat.slice(stat.lastIndexOf(')')+2).split(' ');
      if(fields[0]==='Z')return [];
      const command=fs.readFileSync(`/proc/${pid}/comm`,'utf8').trim();
      return (all|| (group===undefined?/^(?:chromium|chrome)$/.test(command):Number(fields[2])===group))?
        [{pid:Number(pid),parent:Number(fields[1]),group:Number(fields[2]),main:Number(pid)===Number(fields[2])}]:[];
    }catch{return [];}
  });
}
export function logI1Lifecycle(out,event,extra={}){
  fs.appendFileSync(path.join(out,'lifecycle.jsonl'),JSON.stringify({at:new Date().toISOString(),event,
    chromium:processes(),...extra})+'\n');
}
export function assertNoI1Chromium(out){
  const running=processes();logI1Lifecycle(out,'before-browser-launch');
  if(running.length)throw Error('i1f_previous_chromium_alive:'+running.map(p=>p.pid).join(','));
}
async function child(args,file,timeout=900000,env={}){
  const fd=fs.openSync(file,'w'),p=spawn(process.execPath,args,{cwd:root,env:{...process.env,...env},stdio:['ignore',fd,fd],detached:true});
  const out=path.dirname(file);logI1Lifecycle(out,'child-start',{pid:p.pid,args});
  let escalation,stopping=false;
  const owned=new Map();
  const collect=()=>{
    const snapshot=processes(undefined,true),parents=new Set([p.pid]);let changed=true;
    while(changed){changed=false;for(const row of snapshot)if(parents.has(row.parent)&&!parents.has(row.pid)){
      parents.add(row.pid);owned.set(row.pid,row);changed=true;
    }}
    return snapshot.filter(row=>owned.has(row.pid));
  };
  // Playwright starts Chromium in its own process group. Remember descendant
  // groups while the helper is alive, so an orphan cannot survive its exit.
  const census=setInterval(collect,250);
  const kill=signal=>{collect();for(const group of new Set([p.pid,...[...owned.values()].map(row=>row.group)])){
    if(group===process.pid)continue;try{process.kill(-group,signal);}catch{}
  }};
  const stop=()=>{stopping=true;logI1Lifecycle(out,'child-signal',{pid:p.pid});kill('SIGTERM');escalation??=setTimeout(()=>kill('SIGKILL'),5000);};
  // The helper may handle SIGTERM while CDP is still awaiting a screenshot.
  // Keep cleanup bounded and propagate the outer timeout to its whole group.
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
  const timer=setTimeout(stop,timeout);
  try{const result=await new Promise((resolve,reject)=>{p.once('error',reject);p.once('exit',(code,signal)=>resolve({code,signal}));});
    logI1Lifecycle(out,'child-exit',{pid:p.pid,...result});
    if(stopping)throw Error('i1f_qa_child_stopped');return result;}
  finally{clearTimeout(timer);clearTimeout(escalation);clearInterval(census);process.off('SIGTERM',stop);process.off('SIGINT',stop);fs.closeSync(fd);kill('SIGKILL');
    const live=()=>collect().filter(row=>row.pid!==p.pid);
    const until=Date.now()+5000;while(live().length&&Date.now()<until)await new Promise(r=>setTimeout(r,25));
    const remaining=live();logI1Lifecycle(out,'child-group-clean',{pid:p.pid,remaining,ownedGroups:[...new Set([...owned.values()].map(row=>row.group))]});
    if(remaining.length)throw Error('i1f_qa_child_group_alive');}
}
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/tokens.css">
<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#e8e3d5}#canvas,#stage{position:absolute;inset:0;width:100%;height:100%}#stage>.pc-port{height:100%}</style>
<canvas id="canvas"></canvas><main id="stage"></main></html>`;

export async function stageJobs(browser,origin,out,phone=false){
  logI1Lifecycle(out,'mount-stage-start');
  const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
  const result={families:[],errors:[],note:'Deterministic elapsed/UTC fixtures; real mounts, G14, G2, SoloStore and G20 bridge. No GPU performance claim.'};
  page.on('pageerror',e=>result.errors.push(e.message));
  try{
    await page.route('**/__i1f_stage',route=>route.fulfill({contentType:'text/html',body:html}));
    await page.goto(origin+'/__i1f_stage');
    await page.evaluate(async phone=>{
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
      if(phone)store.set('v2.jobs4.account.solo',{tasks:[],xp:{phu_bep:10500},serial:0});
      const bridge=createLegacyBridge({store,wallet,now,storage:{getItem:()=>null,setItem(){},removeItem(){}}});
      const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,640/360,.1,5000);
      scene.add(new THREE.HemisphereLight(0xffffff,0x667777,2));camera.position.set(40,60,80);camera.lookAt(0,0,0);
      const renderer=new THREE.WebGLRenderer({canvas:document.querySelector('#canvas'),antialias:false});renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setClearColor('#d5e1de');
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
    },phone);
    for(const [family,job] of phone?[['food','phu_bep']]:[['port','hoa_tieu'],['food','phu_bep'],['service','nghe_si']]){
      const row={family,job,ok:false};result.families.push(row);save(path.join(out,'mounts.json'),result);
      try{
        const offer=await page.evaluate(id=>__i1f.mount(id),job);row.taskId=offer.taskId;
        await page.waitForFunction(()=>[...document.querySelectorAll('link[rel="stylesheet"]')].every(link=>link.sheet),null,{timeout:60000});
        await page.screenshot({path:path.join(out,job+'.png'),timeout:180000});
        if(phone){
          result.geometry=[await inspectI1Buttons(page,'prep')];result.ticketSelection=[];
          for(const ticket of result.geometry[0].rows.filter(row=>row.classes==='food-ticket')){
            await page.locator('.food-leave').focus();
            await page.evaluate(()=>{__i1f.clickedOrder=null;__i1f.root.addEventListener('click',event=>{
              __i1f.clickedOrder=event.target.closest?.('[data-order-id]')?.dataset.orderId??null;
            },{once:true,capture:true});});
            // Hit the transparent extension above the visible chip.
            await page.mouse.click(ticket.x+ticket.w/2,ticket.y+1);
            const selection=await page.evaluate(()=>({orderId:__i1f.clickedOrder,focused:document.activeElement===__i1f.root}));
            result.ticketSelection.push(selection);
            if(selection.orderId!==ticket.orderId||!selection.focused)throw Error('ticket_pointer_selection_failed');
          }
          await page.locator('[data-order-id]').first().focus();await page.keyboard.press('Enter');
          result.ticketKeyboard=await page.evaluate(()=>document.activeElement===__i1f.root);
          if(!result.ticketKeyboard)throw Error('ticket_keyboard_selection_failed');
        }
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
          if(phone){
            const firstCook=offer.task.params.plan.find(s=>s.op==='cook');
            const index=firstCook?events.findIndex(e=>e.payload.cueId===firstCook.cueId):-1;
            if(index>=0){
              await page.evaluate(events=>{const q=__i1f;for(const e of events){q.tick(e.atMs);q.root.dispatchEvent(new CustomEvent('food-action',{detail:{kind:e.kind,...e.payload}}));}},events.slice(0,index));
              await page.screenshot({path:path.join(out,'phu_bep-cook.png'),timeout:180000});
              result.geometry.push(await inspectI1Buttons(page,'cook'));
              events.splice(0,index);
            }
          }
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
    result.cleanup=await page.evaluate(()=>__i1f.dispose());
  }catch(error){result.errors.push(error.stack);}
  finally{await context.close();result.pass=!result.errors.length&&result.families.every(r=>r.ok)&&
    (!phone||result.geometry?.every(g=>g.pass));save(path.join(out,'mounts.json'),result);logI1Lifecycle(out,'mount-stage-end');}
  return result;
}

async function inspectI1Buttons(page,phase){
  return page.evaluate(phase=>{
    const visible=el=>el.getBoundingClientRect().width&&el.getBoundingClientRect().height&&getComputedStyle(el).visibility!=='hidden';
    const buttons=[...document.querySelectorAll('.food-frame button,.food-ticket')].filter(visible);
    // phu_bep.js adds role/tabindex and delegated selection to HUD tickets.
    // Measure the transparent hit area too, including its clip and ancestors.
    const rows=buttons.map(el=>{
      const box=el.getBoundingClientRect(),r={x:box.x,y:box.y,w:box.width,h:box.height},before=getComputedStyle(el,'::before');
      let hitArea='element';
      if(el.matches('.food-ticket')&&before.content!=='none'&&before.pointerEvents==='auto'){
        hitArea='::before';r.x+=el.clientLeft+parseFloat(before.left);r.y+=el.clientTop+parseFloat(before.top);
        r.w=parseFloat(before.width);r.h=parseFloat(before.height);
        const inset=/^inset\(([^)]+)\)$/.exec(before.clipPath)?.[1].split(/\s+/).map(parseFloat);
        if(inset){const [t,rr=t,b=t,l=rr]=inset;r.x+=l;r.y+=t;r.w-=l+rr;r.h-=t+b;}
        for(let parent=el.parentElement;parent;parent=parent.parentElement){
          const style=getComputedStyle(parent),p=parent.getBoundingClientRect();
          if(/hidden|clip|auto|scroll/.test(style.overflowX)){const x=Math.max(r.x,p.x+parent.clientLeft);r.w=Math.max(0,Math.min(r.x+r.w,p.x+parent.clientLeft+parent.clientWidth)-x);r.x=x;}
          if(/hidden|clip|auto|scroll/.test(style.overflowY)){const y=Math.max(r.y,p.y+parent.clientTop);r.h=Math.max(0,Math.min(r.y+r.h,p.y+parent.clientTop+parent.clientHeight)-y);r.y=y;}
        }
      }
      const hit=[[.5,.5],[.5,.02],[.5,.98],[.02,.5],[.98,.5]].every(([x,y])=>el.contains(document.elementFromPoint(r.x+r.w*x,r.y+r.h*y)));
      return {tag:el.tagName,classes:el.className,label:el.textContent.trim().slice(0,50),orderId:el.dataset.orderId??null,interactive:el.matches('button,[role="button"],a[href],[tabindex]'),
        ...r,visual:{x:box.x,y:box.y,w:box.width,h:box.height},hitArea,enabled:!el.disabled,hit};
    });
    const small=rows.filter(r=>r.w<43.99||r.h<43.99),overlaps=[];
    for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
      const a=rows[i],b=rows[j];if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.5&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.5)overlaps.push([i,j]);
    }
    return {phase,viewport:{w:innerWidth,h:innerHeight},rows,small,overlaps,pass:rows.length>0&&small.length===0&&overlaps.length===0&&rows.filter(r=>r.interactive&&r.enabled).every(r=>r.hit)};
  },phase);
}
export async function inspectI1Phone(browser,origin,out){
  const dir=path.join(out,'phone-390');fs.mkdirSync(dir,{recursive:true});return stageJobs(browser,origin,dir,true);
}
async function inspectI1Off(browser,origin,out,sharedPage){
  logI1Lifecycle(out,'off-stage-start');
  const context=sharedPage?null:await browser.newContext({viewport:{width:640,height:360},serviceWorkers:'block'}),page=sharedPage??await context.newPage();
  const urls=[],errors=[],result={pass:false};
  const request=r=>{if(/\/(?:v2\/integration|content\/v2)\//.test(r.url()))urls.push(r.url());},error=e=>errors.push(e.message);
  page.on('request',request);page.on('pageerror',error);
  try{
    await page.setViewportSize({width:640,height:360});
    await page.goto(origin+'/index.html?quality=lite&qa=1&aq=0',{waitUntil:'domcontentloaded',timeout:300000});
    await page.waitForFunction(()=>!!window.__hp&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
    await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
      const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');
      if(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none')solo.click();else start?.click();});
    await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:180000});
    await page.waitForTimeout(20000);
    await page.screenshot({path:path.join(out,'flag-off.png'),timeout:180000});
    result.pass=urls.length===0&&errors.length===0;
  }catch(error){result.error=error.message;}
  finally{page.off('request',request);page.off('pageerror',error);await context?.close();Object.assign(result,{urls,count:urls.length,errors});save(path.join(out,'flag-off.json'),result);logI1Lifecycle(out,'off-stage-end');}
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

export async function inspectI1Jobs(browser,page,out,endpoint,{skipDiagTour=false}={}){
  const summary={oneBrowser:true,boot:null,errors:[],pass:false,...(skipDiagTour?{skipDiagTour:true}:{})};save(path.join(out,'summary.json'),summary);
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
    summary.transport=await page.evaluate(async()=>{
      const game=__i1QAGame,jobs=game.jobs4,offer=(await jobs.transport.offers()).jobs.find(o=>o.jobId==='xe_om');
      const result={job:'xe_om',started:false,finished:false,ok:false,offer:{available:offer?.available,reason:offer?.reason},
        sceneAcquire:typeof game.jobs4TransportPorts?.scene?.acquire==='function'};
      if(!offer?.available){result.gap=offer?.reason??'transport_offer_missing';return result;}
      const root=document.createElement('section');document.body.append(root);let run;
      try{
        run=jobs.runner('xe_om');await run.start(offer,{root});result.started=true;
        // Completion is observed through the actual mount/runner. No scripted
        // route, geometry, telemetry or successful score is substituted here.
        const snapshot=run.snapshot();result.finished=snapshot.result?.finished===true&&snapshot.result?.valid===true;
        result.ok=result.started&&result.finished;if(!result.ok)result.gap='transport_live_completion_required';
      }catch(error){result.gap=error.message;}
      finally{run?.dispose();root.remove();}
      return result;
    });
    save(path.join(out,'transport.json'),summary.transport);
    const url=new URL(page.url());
    if(skipDiagTour){
      for(const name of ['diag','tour']){
        summary[name]={code:null,skipped:true,reason:'skip-diag-tour'};
        logI1Lifecycle(out,name+'-skipped',{reason:'skip-diag-tour'});
      }
    }else{
      const configuration={root,endpoint,baseURL:url.origin+'/',out,viewport:{width:960,height:540},snapshotDir:path.join(out,'viewpoints')};
      const preload=path.join(out,'register-loader.mjs');
      fs.writeFileSync(preload,"import {register} from 'node:module';\nregister("+JSON.stringify(pathToFileURL(path.join(root,'tools/qa/i1_cdp_loader.mjs')).href)+",{data:"+JSON.stringify(configuration)+"});\n");
      const diagnostic=async(name,args,timeout)=>{
        logI1Lifecycle(out,name+'-start');
        try{return await child(['--import',preload,...args],path.join(out,name+'.log'),timeout,{PW_PATH:'/usr/local/lib/node_modules/playwright-core/index.mjs'});}
        catch(error){return {code:null,error:error.message};}
        finally{logI1Lifecycle(out,name+'-end');}
      };
      summary.diag=await diagnostic('diag',['tools/diag.mjs','--port',url.port,'--quality','lite'],240000);
      save(path.join(out,'summary.json'),summary);
      summary.tour=await diagnostic('tour',['tools/tour.mjs','--port',url.port,'--quality','lite','--out',path.join(out,'tour')],900000);
    }
    save(path.join(out,'summary.json'),summary);
    summary.cleanup=await page.evaluate(()=>{const game=__i1QAGame;game.i1Client?.dispose();return {jobsRemoved:!game.jobs4,clientRemoved:!game.i1Client};});
    summary.enabledAssets=await page.evaluate(()=>{
      const log=window.__hp.assetFetchLog?.()??[],last=new Map(log.map(row=>[row.url,row]));
      return {entries:log.length,failed:[...last.values()].filter(row=>row.error)};
    });
    // Release the first real world before another world uses SwiftShader.
    // The helper keeps its original enabled screenshot/error listeners; its
    // final asset audit observes the flag-off world on this same page.
    logI1Lifecycle(out,'enabled-world-unload-start');
    await page.goto('about:blank');
    logI1Lifecycle(out,'enabled-world-unload-end');
    summary.mounts=await stageJobs(browser,url.origin,out);
    summary.phone=await inspectI1Phone(browser,url.origin,out);
    summary.off=await inspectI1Off(browser,url.origin,out,page);
    save(path.join(out,'summary.json'),summary);
    summary.pass=summary.boot?.ok&&summary.transport.ok&&summary.phone.pass&&summary.off.pass&&summary.diag.code===0&&summary.tour.code===0&&!summary.mounts.errors.length&&summary.mounts.families.every(r=>r.ok);
  }catch(error){summary.errors.push(error.stack);}
  finally{save(path.join(out,'summary.json'),summary);}
}
async function main(){
  const args=process.argv.slice(2),i=args.indexOf('--out'),out=path.resolve(i<0?'/work/evidence/i1f/browser':args[i+1]),skipDiagTour=args.includes('--skip-diag-tour');fs.mkdirSync(out,{recursive:true});
  const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
  const bridge=path.join(out,'game-shot-bridge.mjs'),installed='/opt/box/game-shot.mjs';
  fs.writeFileSync(bridge,`import {chromium as real} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
import {inspectI1Jobs,assertNoI1Chromium,logI1Lifecycle} from ${JSON.stringify(import.meta.url)};
export const chromium={...real,launch:async options=>{
 assertNoI1Chromium(${JSON.stringify(out)});
 const browser=await real.launch({...options,args:[...options.args,'--remote-debugging-port=${port}']}),newContext=browser.newContext.bind(browser);let first=true;
 logI1Lifecycle(${JSON.stringify(out)},'browser-launched');
 const close=browser.close.bind(browser);browser.close=async()=>{logI1Lifecycle(${JSON.stringify(out)},'browser-close-start');await close();logI1Lifecycle(${JSON.stringify(out)},'browser-close-end');};
 browser.newContext=async options=>{const context=await newContext(options);if(!first)return context;first=false;
 const newPage=context.newPage.bind(context);let firstPage=true;context.newPage=async()=>{const page=await newPage();if(!firstPage)return page;firstPage=false;
 const shot=page.screenshot.bind(page);let inspected=false;page.screenshot=async options=>{const image=await shot(options);
 if(!inspected&&options.path?.endsWith('/world/01.png')){inspected=true;page.screenshot=shot;
 await inspectI1Jobs(browser,page,${JSON.stringify(out)},'http://127.0.0.1:${port}',{skipDiagTour:${skipDiagTour}});}return image;};return page;};return context;};return browser;}};
`);
  save(path.join(out,'provenance.json'),{qaSha256:createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'),helper:installed,sha256:createHash('sha256').update(fs.readFileSync(installed)).digest('hex'),extension:'PW_PATH screenshot hook; one browser; unchanged diag/tour via I1c CDP loader',...(skipDiagTour?{skipDiagTour:true}:{}),performance:'CPU functional only'});
  const shot=await child([installed,'--root',root,'--out',out,'--name','world','--path','/index.html?quality=lite&v2=1&aq=0',
    '--w','960','--h','540','--shots','1','--frames','0','--settle-s','20','--title-shot','off','--ready-timeout-s','900','--timeout-s','3400'],
    path.join(out,'game-shot.log'),3500000,{PW_PATH:bridge});
  const summary=fs.existsSync(path.join(out,'summary.json'))?JSON.parse(fs.readFileSync(path.join(out,'summary.json'))):{};
  console.log(JSON.stringify({shot,pass:summary.pass??false,out}));process.exitCode=shot.code===0&&summary.pass?0:1;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();

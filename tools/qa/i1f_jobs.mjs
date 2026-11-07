#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {openGame} from './i1_cdp_loader.mjs';

const save=(out,name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2));
async function command(root,out,preload,name,args,timeoutMs){
  const fd=fs.openSync(path.join(out,name+'.log'),'w');
  const child=spawn(process.execPath,['--import',preload,...args],{cwd:root,stdio:['ignore',fd,fd],detached:true});
  const timer=setTimeout(()=>{try{process.kill(-child.pid,'SIGTERM');}catch{}},timeoutMs);
  try{return await new Promise(resolve=>{
    child.once('error',error=>resolve({code:null,error:String(error)}));
    child.once('exit',(code,signal)=>resolve({code,signal}));
  });}finally{clearTimeout(timer);fs.closeSync(fd);}
}

/** Called at the installed game-shot's first in-game screenshot.  Its browser,
 * server, character selection, asset/error checks and shutdown remain owned by
 * game-shot.  Diag/tour attach to that same browser, never another launch. */
export async function inspectI1Jobs(browser,page,{root,out,endpoint}){
  const result={pass:false,browserOwner:'/opt/box/game-shot.mjs',sameBrowser:true,
    errors:[],mounts:[],diag:null,tour:null,note:'CPU SwiftShader; functional checks only.'};
  const flush=()=>save(out,'jobs-summary.json',result);flush();
  const baseURL=new URL('/',page.url()).href,port=new URL(baseURL).port;
  const error=event=>{result.errors.push(event.message);flush();};page.on('pageerror',error);
  try{
    await page.evaluate(async()=>{
      const hooks=await import('/js/gamehooks.js');
      await new Promise(resolve=>{const off=hooks.on('frame',(_dt,_time,game)=>{window.__i1QAGame=game;off();resolve();});});
    });
    result.readiness=await page.evaluate(async()=>{
      const game=window.__i1QAGame;
      try{
        const installed=await game.v2.whenV2Ready(game),jobs=game.jobs4;
        return {ok:installed.enabled,hasJobs:!!jobs,solo:!!installed.solo,
          sameStore:!!jobs&&jobs.store===installed.solo?.store&&jobs.store===game.soOptions?.store,
          sameWallet:!!jobs&&jobs.wallet===installed.solo?.wallet,tier:game.tier,gpu:window.__hp.gpu};
      }catch(error){return {ok:false,error:error.message};}
    });flush();
    // The small-viewport phone shell can place the real Start footer outside
    // the viewport without a scroll container. Record that layout and use its
    // keyboard control, never hide the dialog or call the origin authority.
    const startOrigin=page.locator('.v2-origin-layer .v2-origin-footer > button');
    if(await startOrigin.count()){
      result.originEntry={layout:await startOrigin.evaluate(button=>({
        viewport:{width:innerWidth,height:innerHeight},button:button.getBoundingClientRect().toJSON(),
      })),input:'focus real Start button, Enter'};flush();
      await page.screenshot({path:path.join(out,'origin-keyboard-before.png'),timeout:180000});
      await startOrigin.focus();await page.keyboard.press('Enter');
      await page.waitForFunction(()=>!document.querySelector('.v2-origin-layer'),null,{timeout:180000});
      const story=page.locator('#v2-story-scene');await story.waitFor({state:'visible',timeout:180000});
      await page.screenshot({path:path.join(out,'origin-keyboard-story.png'),timeout:180000});
      await story.getByRole('button',{name:/^(Đóng|Close)$/}).focus();await page.keyboard.press('Enter');
      await story.waitFor({state:'hidden',timeout:180000});
    }
    // Attach the unchanged launcher adapter after real UI entry is complete.
    const inspection=await openGame({quality:'lite'},{root,endpoint,baseURL,out,viewport:{width:640,height:360}});
    await inspection.close();
    await page.screenshot({path:path.join(out,'world-v2-solo.png'),timeout:180000});
    if(result.readiness.ok&&result.readiness.hasJobs){
      result.offers=await page.evaluate(async()=>{
        const jobs=window.__i1QAGame.jobs4,response=await jobs.transport.offers();
        return response.jobs.map(row=>({jobId:row.jobId,available:row.available,reason:row.reason}));
      });flush();
      // Use the persisted task's physical plan and the producer's own pure
      // simulation to schedule QA inputs. Only real controls record evidence;
      // authority time still elapses normally before any finish request.
      for(const [family,jobId] of [['port','hoa_tieu'],['food','banh_mi_que'],['service','nghe_si']]){
        const mounted=await page.evaluate(async({family,jobId})=>{
          const jobs=window.__i1QAGame.jobs4,offer=(await jobs.transport.offers()).jobs.find(row=>row.jobId===jobId);
          if(!offer?.available)return {ok:false,error:'offer_unavailable',offer};
          if(!Number.isFinite(offer.minDurationS)||offer.minDurationS<=0)return {ok:false,error:'authority_duration_missing'};
          const root=document.createElement('section');root.setAttribute('aria-label','Việc làm QA');
          Object.assign(root.style,{position:'fixed',inset:'0',zIndex:'1000'});document.body.append(root);
          let elapsed=0,run;
          try{
            run=jobs.runner(jobId,{clock:{nowMs:()=>elapsed}});await run.start(offer,{root,ctx:{lang:'vi'}});
            window.__i1fQA={run,root,offer,set:ms=>{
              elapsed=ms;run.update();
              if(family==='port')for(let n=0;n<10000;n++){
                const s=run.mount.snapshot().simulation;if(s.caughtUp&&s.queued===0)break;run.update();
              }
            }};
            let plan;
            if(family==='service')plan=run.mount.qaPlan({input:'touch'});
            if(family==='food'){
              plan=[];
              for(const cue of offer.task.cues){
                const action=offer.task.params.actions[cue.id];
                if(action.input==='stroke'){
                  plan.push({atMs:cue.targetAtMs-action.gestureMs,key:'Space',op:'down'},
                    {atMs:cue.targetAtMs-action.gestureMs/2,key:'End',op:'press'},
                    {atMs:cue.targetAtMs,key:'Space',op:'up'});
                }else if(action.input==='tap')plan.push({atMs:cue.targetAtMs,key:'Space',op:'press'});
                else throw Error('food_input_plan_not_supported:'+action.input);
              }
              plan.sort((a,b)=>a.atMs-b.atMs);
            }
            if(family==='port'){
              const task=offer.task;
              const {createPilotRuntime,pilotCueProvider}=await import('/js/shared/v2/jobs/port/pilot.js');
              const {createRecorder}=await import('/js/shared/v2/jobs/port/common.js');
              const recorder=createRecorder({task,cueProvider:pilotCueProvider(task)});
              plan=[];
              const action=(atMs,c,id)=>{
                const recorded=recorder.record({atMs,kind:'tap',payload:{c,id}});
                if(!recorded.ok)throw Error('port_input_plan:'+recorded.code);
                plan.push({atMs,selector:'[data-pilot-action="'+c+'"]'+
                  (['radio','buoy'].includes(c)?'[data-choice="'+id+'"]':'')});
              };
              // Constructive apprentice input fixture from G3h acceptance;
              // these offsets are QA gestures, never runtime rule thresholds.
              const board=task.ladder.firstPeakAtMs,bridge=board+317;
              action(board,'board','ladder');action(bridge,'bridge','handover');
              task.radio.forEach((r,i)=>action(bridge+337*(i+1),'radio',r.correct));
              task.buoys.forEach(b=>action(bridge+b.cueOffsetMs+251,'buoy',b.id));
              const sim=createPilotRuntime(task);sim.enqueue(recorder.snapshot().events);
              let end=Math.max(plan.at(-1).atMs+1000,task.minimumDurationS*1000+337),snapshot;
              for(;end<task.durationMs-500;end+=1000){
                snapshot=sim.drainTo(end);while(!snapshot.caughtUp)snapshot=sim.advance(0);
                if(snapshot.state.phase==='complete')break;
              }
              if(snapshot?.state.phase!=='complete')throw Error('port_input_plan_incomplete');
              action(end+173,'finish','shift');
            }
            return {ok:true,taskId:offer.taskId,minDurationS:offer.minDurationS,plan,
              kitFrames:root.querySelectorAll('.v2k-mini-game-frame').length};
          }catch(error){
            if(!window.__i1fQA){run?.dispose();root.remove();}
            return {ok:false,error:error.message,taskId:offer.taskId,minDurationS:offer.minDurationS};
          }
        },{family,jobId});
        const row={family,jobId,...mounted};result.mounts.push(row);flush();
        // Even a refused UI plan must honestly finish/cancel its accepted task
        // before another family can be attempted on the same shared engine.
        if(!mounted.taskId)continue;
        try{
          await page.screenshot({path:path.join(out,family+'-mount.png'),timeout:180000});
          let remaining=mounted.minDurationS*1000;
          while(remaining>0){const part=Math.min(30000,remaining);await page.waitForTimeout(part);remaining-=part;}
          if(!mounted.ok)throw Error(mounted.error);
          await page.locator('[aria-label="Việc làm QA"]').focus();
          for(const action of mounted.plan){
            await page.evaluate(ms=>window.__i1fQA.set(ms),action.atMs);
            if(action.key){
              if(action.op==='down')await page.keyboard.down(action.key);
              else if(action.op==='up')await page.keyboard.up(action.key);
              else await page.keyboard.press(action.key);
            }else await page.locator('[aria-label="Việc làm QA"] '+action.selector).click({timeout:180000});
          }
          row.finished=await page.evaluate(()=>window.__i1fQA.run.finish());
        }catch(error){
          row.error=error.stack??String(error);
          // A failed control sequence remains a failed QA row; settle its real
          // log (normally invalid, no wages) without clearing or replacing it.
          row.cleanupFinish=await page.evaluate(()=>window.__i1fQA?.run.finish()).catch(e=>({error:e.message}));
        }
        finally{
          await page.evaluate(()=>{const qa=window.__i1fQA;qa?.run.dispose();qa?.root.remove();delete window.__i1fQA;});flush();
        }
      }
      result.mounts.push({family:'transport',jobId:'xe_om',ok:false,
        observation:await page.evaluate(async()=>({
          offer:(await window.__i1QAGame.jobs4.transport.offers()).jobs.find(row=>row.jobId==='xe_om'),
          ports:Object.keys(window.__i1QAGame.jobs4Ports?.transport??{}),
        })),error:'G5 requires real observation/geometry/loading/camera ports; no fixture injected into the running world.'});flush();
      try{
        result.station=await page.evaluate(async()=>{
          const special=window.__i1QAGame.i1Client.special;
          const {stationPoints}=await import('/js/interior/special/layout.js');
          if(!await special.enter('nha_hat_stage'))return {ok:false,error:'station_enter_refused'};
          await special.setCell('nhahat_khan_phong');
          const point=stationPoints('nghe_si')[0];
          if(!special.setPosition(point))return {ok:false,error:'station_position_refused'};
          const actions=special.actions();await special.act(point.markId);
          return {ok:true,point,actions,snapshot:special.snapshot};
        });
        if(result.station.ok){
          await page.waitForFunction(()=>!!document.querySelector('.g6-service-frame'),null,{timeout:60000});
          result.station.launched=await page.evaluate(()=>({active:window.__i1QAGame.jobs4.state().active?.jobId,
            frames:document.querySelectorAll('.g6-service-frame').length}));
          await page.screenshot({path:path.join(out,'station-service.png'),timeout:180000});
          await page.locator('.g6-service-frame [data-service-action="cancel"]').click();
        }
      }catch(error){result.station={...result.station,error:error.stack??String(error)};}
      finally{await page.evaluate(()=>window.__i1QAGame.i1Client.special.leave()).catch(()=>{});flush();}
    }
    // Keep all producers alive through unchanged world diagnostics.
    const preload=path.join(out,'register-cdp.mjs');
    fs.writeFileSync(preload,"import {register} from 'node:module';\nregister("+
      JSON.stringify(pathToFileURL(path.join(root,'tools/qa/i1_cdp_loader.mjs')).href)+",{data:"+
      JSON.stringify({root,endpoint,baseURL,out,snapshotDir:path.join(out,'viewpoints'),viewport:{width:640,height:360}})+"});\n");
    result.diag=await command(root,out,preload,'diag',['tools/diag.mjs','--port',port,'--quality','lite'],300000);flush();
    result.tour=await command(root,out,preload,'tour',['tools/tour.mjs','--port',port,'--quality','lite','--out',path.join(out,'tour')],900000);flush();
    result.assets=await page.evaluate(()=>window.__hp.assetFetchLog?.());
    result.pass=result.errors.length===0&&result.readiness.ok&&result.diag?.code===0&&result.tour?.code===0&&
      ['port','food','transport','service'].every(family=>result.mounts.some(row=>row.family===family&&row.finished?.valid===true));
  }catch(error){result.fatal=error.stack??String(error);}
  finally{
    await page.evaluate(()=>{const qa=window.__i1fQA;qa?.run.dispose();qa?.root.remove();delete window.__i1fQA;}).catch(()=>{});
    page.off('pageerror',error);flush();
  }
  return result;
}

async function main(){
  const argv=process.argv.slice(2),arg=(key,fallback)=>{const i=argv.indexOf('--'+key);return i<0?fallback:argv[i+1];};
  const root=path.resolve(arg('root',fileURLToPath(new URL('../../',import.meta.url)))),out=path.resolve(arg('out','/work/evidence/i1f/browser'));
  fs.mkdirSync(out,{recursive:true});
  const listener=net.createServer();await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve));
  const port=listener.address().port;await new Promise(resolve=>listener.close(resolve));
  const endpoint='http://127.0.0.1:'+port,bridge=path.join(out,'game-shot-bridge.mjs'),installed='/opt/box/game-shot.mjs';
  // This bridge is evidence, not shipped game code.  Preserve the installed
  // utility and extend only its documented Playwright import seam.
  fs.writeFileSync(bridge,`import {chromium as real} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
import {inspectI1Jobs} from ${JSON.stringify(import.meta.url)};
export const chromium={...real,connectOverCDP:real.connectOverCDP.bind(real),launch:async options=>{
 const browser=await real.launch(options),newContext=browser.newContext.bind(browser);
 browser.newContext=async options=>{
  const context=await newContext(options),newPage=context.newPage.bind(context);
  context.newPage=async()=>{
   const page=await newPage(),shot=page.screenshot.bind(page);let inspected=false;
   page.screenshot=async options=>{
    const png=await shot(options);
    if(!inspected&&String(options?.path).endsWith('/01.png')){
     inspected=true;await inspectI1Jobs(browser,page,${JSON.stringify({root,out,endpoint})});
    }
    return png;
   };return page;
  };return context;
 };return browser;
}};
`);
  save(out,'provenance.json',{installed,sha256:createHash('sha256').update(fs.readFileSync(installed)).digest('hex'),
    browserLaunches:1,extension:'PW_PATH first in-game screenshot hook; source unchanged',viewport:{width:640,height:360}});
  const fd=fs.openSync(path.join(out,'game-shot.log'),'w');
  const helper=spawn(process.execPath,[installed,'--root',root,'--out',out,'--name','world',
    '--path','/index.html?quality=lite&qa=1&aq=0&labels=0&time=10:00&timefreeze=1&weather=clear&v2=1',
    '--w','640','--h','360','--shots','1','--frames','0','--settle-s','20','--title-shot','off',
    '--ready-timeout-s','900','--timeout-s','3500','--chrome-arg','--remote-debugging-port='+port],
    {cwd:root,env:{...process.env,PW_PATH:bridge},stdio:['ignore',fd,fd],detached:true});
  const timer=setTimeout(()=>{try{process.kill(-helper.pid,'SIGTERM');}catch{}},3550000);
  let code;
  try{code=await new Promise(resolve=>{helper.once('error',()=>resolve(1));helper.once('exit',resolve);});}
  finally{clearTimeout(timer);fs.closeSync(fd);}
  const result=fs.existsSync(path.join(out,'jobs-summary.json'))?JSON.parse(fs.readFileSync(path.join(out,'jobs-summary.json'),'utf8')):null;
  save(out,'summary.json',{pass:code===0&&result?.pass===true,gameShotExit:code,result});
  console.log(JSON.stringify({gameShotExit:code,jobsPass:result?.pass??false,diag:result?.diag,tour:result?.tour,out}));
  process.exitCode=code===0&&result?.pass===true?0:1;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();

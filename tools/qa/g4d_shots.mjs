import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const arg=(args,key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const need=(ok,message)=>{if(!ok)throw Error(message);};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const overlap=(a,b)=>a.x<b.x+b.w-.1&&b.x<a.x+a.w-.1&&a.y<b.y+b.h-.1&&b.y<a.y+a.h-.1;
export function assertG4dLayout(snapshot,width,height){
  const work=snapshot.boxes.find(b=>b.selector==='.food-work');need(work,'missing work rectangle');
  const controls=snapshot.boxes.filter(b=>['.food-control','.food-tab','.food-leave'].includes(b.selector));
  for(const b of snapshot.boxes){
    need(b.x>=-.1&&b.y>=-.1&&b.x+b.w<=width+.1&&b.y+b.h<=height+.1,'clipped '+b.selector);
    if(b!==work)need(!overlap(b,work),'work overlap '+b.selector);
    if(!['.food-work','.food-tabs'].includes(b.selector))need(b.opaque&&b.contrast>=4.5,'contrast '+b.selector);
  }
  for(const [i,b]of controls.entries()){
    need(b.w>=43.9&&b.h>=43.9,'small target '+b.selector);
    for(const a of controls.slice(i+1))need(!overlap(a,b),'control overlap '+a.id+'/'+b.id);
  }
  const overlays=snapshot.boxes.filter(b=>b!==work&&b.selector!=='.food-tabs');
  for(const [i,b]of overlays.entries())for(const a of overlays.slice(i+1))need(!overlap(a,b),'HUD overlap '+a.selector+'/'+b.selector);
  if(snapshot.model?.jobId==='banh_mi_que'){
    const strip=snapshot.boxes.find(b=>b.selector==='.food-gauges'),gauges=snapshot.gauges;
    const inside=(a,b)=>a.x>=b.x-.1&&a.y>=b.y-.1&&a.x+a.w<=b.x+b.w+.1&&a.y+a.h<=b.y+b.h+.1;
    need(strip&&strip.scrollW<=strip.clientW&&strip.scrollH<=strip.clientH,'gauge strip requires scrolling');
    need(gauges?.length===3&&['pips','zones','coverage'].every(id=>gauges.some(g=>g.id===id)),'missing bread gauge');
    for(const [i,g]of gauges.entries()){
      need(inside(g,strip)&&g.w>0&&g.h>0,'clipped gauge '+g.id);
      need(inside(g.word,g)&&g.word.scrollW<=g.word.clientW+1&&g.word.scrollH<=g.word.clientH+1,'clipped gauge word '+g.id);
      for(const other of gauges.slice(i+1))need(!overlap(g,other),'gauge overlap '+g.id+'/'+other.id);
    }
  }
  need(snapshot.budget?.ok,'food budget exceeded');return true;
}
async function portNumber(){const s=net.createServer();await new Promise((r,j)=>{s.once('error',j);s.listen(0,'127.0.0.1',r);});const p=s.address().port;await new Promise(r=>s.close(r));return p;}

// Runs inside the unmodified G4b stage. Its existing scene/camera/renderer are
// captured from the stage module's lexical scope; no second WebGL scene or
// browser is launched. Production ports use only injected original tasks.
async function installStage(){
  const need=(ok,message)=>{if(!ok)throw Error(message);};
  const [da,mi,daUI,miUI,api,catalogModule]=await Promise.all([
    import('/js/shared/v2/jobs/food/banh_da_cua.js'),import('/js/shared/v2/jobs/food/banh_mi_que.js'),
    import('/js/jobs4/food/banh_da_cua.js'),import('/js/jobs4/food/banh_mi_que.js'),
    import('/js/shared/v2/jobs_api.js'),import('/js/shared/v2/jobs/food/catalog.js')]);
  const tables=Object.fromEntries(await Promise.all(['economy','ranks','jobs','shops','foods','recipes'].map(async n=>[n,await fetch('/content/v2/'+n+'.json').then(r=>r.json())])));
  const tuning=await fetch('/content/v2/jobs_food.json').then(r=>r.json()),soFood=await fetch('/content/v2/so/am_thuc.json').then(r=>r.json());
  const catalog=catalogModule.createFoodCatalog({...tables,details:tuning,soFood});
  const plugins={banh_da_cua:da.createBanhDaCuaPlugin({tables,catalog,tuning}),banh_mi_que:mi.createBanhMiQuePlugin({tables,catalog,tuning})};
  const mounts={banh_da_cua:daUI.mountBanhDaCua,banh_mi_que:miUI.mountBanhMiQue};
  let mounted=null,original=null,log=[],task=null,current=null,now=0,keyboardCount=0,pointerCount=0;
  const root=document.getElementById('hud'),body=document.getElementById('app');
  const f=window.g4dPorts;
  function init(job,profile,options={}){
    mounted?.dispose();f.reset(profile);now=0;task=plugins[job].makeTask(options.seed??'mount-clock',options.rank??'tho',{mode:options.mode??'lesson'});original=JSON.stringify(task);log=[];
    root.dataset.leftHanded=String(!!options.leftHanded);root.dataset.tapToHold=String(!!options.tapToHold);root.dataset.reducedMotion=String(!!options.reducedMotion);
    current=f.presentation(profile,()=>now);
    mounted=mounts[job]({root,task,catalog,presentation:current,clock:{now:()=>now},emit:e=>log.push(e),onExit:()=>{}});
    need(mounted?.update,'mount unavailable');body.dataset.grey=String(!!options.greyscale);mounted.update(now);f.draw();
    return {task,model:current.state};
  }
  function setNow(value,render=true){now=value;mounted.update(now);if(render)f.draw();return current.state;}
  const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const gaugeDetails=()=>[...root.querySelectorAll('.food-gauge')].map(el=>{
    const word=el.querySelector('.food-gauge-word');
    return {id:el.dataset.gaugeId,...rect(el),word:{...rect(word),text:word.textContent,scrollW:word.scrollWidth,scrollH:word.scrollHeight,clientW:word.clientWidth,clientH:word.clientHeight}};
  });
  const snapshot=()=>({task,events:log,score:api.scoreLog(tables.jobs,plugins[task.jobId],log,task),details:plugins[task.jobId].score(log,task),originalIntact:JSON.stringify(task)===original,model:current.state,boxes:f.boxes(),gauges:gaugeDetails(),budget:current.budget,diagnostics:f.diagnostics(),keyboardCount,pointerCount});
  const send=event=>{root.dispatchEvent(new CustomEvent('food-action',{detail:event}));};
  const key=(code,type='keydown')=>{keyboardCount++;root.dispatchEvent(new KeyboardEvent(type,{bubbles:true,code}));};
  const work=(phase,x=.5,y=.5)=>{pointerCount++;send({kind:'work',cueId:current.state.cueId,orderId:current.state.orderId,stationId:current.state.stationId,value:{phase,x,y}});};
  function canonicalSolution(){
    const events=[];
    const put=(c,atMs,kind,value)=>events.push({atMs,kind,payload:{cueId:c.id,orderId:c.orderId,stationId:c.stationId,...(value===undefined?{}:{value})}});
    for(const c of task.cues){const a=task.params.actions[c.id],at=c.targetAtMs;
      if(a.input==='circle')[[.85,.85],[.15,.85],[.15,.15],[.85,.15],[.85,.85]].forEach(([x,y],i)=>put(c,at-a.gestureMs+i*a.gestureMs/4,a.kind,{phase:i===0?'start':i===4?'end':'sample',x,y}));
      else if(a.input==='stroke'){put(c,at-a.gestureMs,a.kind,{phase:'start',x:.02,y:.5});put(c,at,a.kind,{phase:'end',x:.98,y:.5});}
      else if(a.input==='hold'){put(c,at-a.holdMs,'pour_start');put(c,at,'pour_release');}
      else put(c,at,a.kind,a.value);
    }return events.sort((a,b)=>a.atMs-b.atMs);
  }
  function runCanonical(){
    const plan=canonicalSolution(),maximum={calls:0,triangles:0,textureBytes:0,particles:0,lights:0},actual={calls:0,triangles:0};let live=0;
    for(const e of plan){setNow(e.atMs,false);send({kind:e.kind,...e.payload});
      const delta=current.budget.delta;let draw=false;
      for(const k of Object.keys(maximum))if((delta[k]??0)>maximum[k]){maximum[k]=delta[k];draw=true;}
      live=Math.max(live,current.liveCount);
      if(draw){f.draw();const d=f.diagnostics();actual.calls=Math.max(actual.calls,d.calls);actual.triangles=Math.max(actual.triangles,d.triangles);}
    }
    mounted.update(now);f.draw();const s={...snapshot(),workload:{maximum,actual,maxLive:live}};need(s.score.valid&&s.score.quality>=1.22,'canonical UI replay failed '+JSON.stringify(s.score));need(s.originalIntact,'task mutation');return s;
  }
  function runKeyboard(){
    const plan=canonicalSolution();for(const e of plan){
      const a=task.params.actions[e.payload.cueId];
      if((a.input==='circle'||a.input==='stroke')&&e.payload.value.phase==='end'){
        setNow(e.atMs-task.params.minReactionMs,false);key(a.input==='circle'?'ArrowRight':'End');setNow(e.atMs,false);key('Space','keyup');
      }else{
        setNow(e.atMs,false);
        if(a.input==='circle')key(e.payload.value.phase==='start'?'Space':'ArrowRight');
        else if(a.input==='stroke')key('Space');
        else if(a.input==='hold')key('Space',e.kind==='pour_start'?'keydown':'keyup');
        else {key('Space');key('Space','keyup');}
      }
    }
    f.draw();return snapshot();
  }
  window.g4dStage={init,setNow,snapshot,runCanonical,runKeyboard,solution:canonicalSolution,send,work,key,
    dispose(){mounted?.dispose();mounted=null;f.draw();},publish(){g4bStage.publish();},profiles:f.profiles};
}

async function main(){
  const args=process.argv.slice(2),out=path.resolve(arg(args,'--out','/work/evidence/g4d')),helper=path.resolve(arg(args,'--helper','/opt/box/game-shot.mjs'));
  const resume=arg(args,'--resume',null),sessionFile=path.join(out,'browser-session.json');
  fs.mkdirSync(path.join(out,'shots'),{recursive:true});
  const sourceHash=()=>{
    const hashes={};
    function visit(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
      const file=path.posix.join(dir,entry.name);if(entry.isDirectory())visit(file);else if(entry.isFile())hashes[file]=createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    }}
    for(const dir of ['js/jobs4/food','js/shared/v2','content/v2','css/v2','tests/v2','lib'])visit(dir);
    for(const file of ['tools/qa/g4d_shots.mjs','tools/qa/g4b_stage.html','js/ui/v2kit.js'])hashes[file]=createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    return hashes;
  };
  const sourceHashes=sourceHash();fs.writeFileSync(path.join(out,'browser_source_hashes.json'),JSON.stringify(sourceHashes,null,2)+'\n');
  const helperSource=fs.readFileSync(helper,'utf8');need(helperSource.includes('--chrome-arg')&&helperSource.includes('--start on|off'),'installed helper CLI contract changed');
  const stage=fs.readFileSync('tools/qa/g4b_stage.html','utf8');
  const extra=`\nwindow.g4dPorts={reset,draw,boxes,diagnostics,profiles,presentation(profile,clock){presentation=createFoodPresentation({root,scene,camera,renderer,look,profile,kit:kitFor(profile),clock:{now:clock},onAction:intent=>root.dispatchEvent(new CustomEvent('food-action',{detail:intent}))});if(!presentation.ok)throw Error(presentation.code);return presentation;}};\n`;
  const evidenceHtml=stage.replace('</script></body>',extra+'</script></body>');
  need(evidenceHtml!==stage,'stage module boundary missing');fs.writeFileSync(path.join(out,'stage.html'),evidenceHtml);
  const saved=resume?JSON.parse(fs.readFileSync(resume,'utf8')):null;
  const port=saved?null:await portNumber(),cdpURL=saved?.cdpURL??`http://127.0.0.1:${port}`;
  const helperArgs=[helper,'--root',process.cwd(),'--out',path.join(out,'helper'),'--name','g4d','--path','/tools/qa/g4b_stage.html',
    '--start','off','--title-shot','off','--shots','1','--frames','0','--settle-s','0','--w','960','--h','540',
    '--ready-timeout-s','3600','--timeout-s','7200','--chrome-arg',`--remote-debugging-port=${port}`];
  let child=null,helperExit=null,done;
  if(!saved){
    const fd=fs.openSync(path.join(out,'helper-command.log'),'w');
    fs.writeSync(fd,'COMMAND: '+JSON.stringify([process.execPath,...helperArgs])+'\n');
    child=spawn(process.execPath,helperArgs,{stdio:['ignore',fd,fd],env:process.env,detached:true});fs.closeSync(fd);
    done=new Promise(resolve=>child.once('exit',(code,signal)=>{helperExit={code,signal};fs.appendFileSync(path.join(out,'helper-command.log'),'\nEXIT_CODE='+code+' SIGNAL='+signal+'\n');resolve(helperExit);}));
    fs.writeFileSync(sessionFile,JSON.stringify({cdpURL,helperPid:child.pid,helperCommand:[process.execPath,...helperArgs],startedAt:new Date().toISOString()},null,2)+'\n');
  }else done=(async()=>{
    for(let i=0;i<7200;i++){
      const file=path.join(out,'helper','g4d','summary.json');if(fs.existsSync(file)){const s=JSON.parse(fs.readFileSync(file,'utf8'));if(s.phase==='done'||s.fatal)return {code:s.pass?0:1,signal:null};}await pause(1000);
    }throw Error('helper timeout');
  })();
  const results={startedAt:new Date().toISOString(),browserSessions:1,resumed:!!saved,helperHash:createHash('sha256').update(helperSource).digest('hex'),
    sourceHash:createHash('sha256').update(JSON.stringify(sourceHashes)).digest('hex'),
    stageBaseHash:createHash('sha256').update(stage).digest('hex'),stageEvidenceHash:createHash('sha256').update(evidenceHtml).digest('hex'),captures:[],runs:[],budgets:[],errors:[],httpErrors:[],failedRequests:[],pass:false,
    note:'Software WebGL functional evidence only; no GPU timing or performance claim. Original G4b stage and live game are unchanged.'};
  const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2)+'\n');
  let browser,page;
  try{
    for(let i=0;i<240;i++){
      if(helperExit)throw Error('helper exited before CDP '+JSON.stringify(helperExit));
      try{const r=await fetch(cdpURL+'/json/version');if(r.ok)break;}catch{}
      if(i===239)throw Error('CDP unavailable');await pause(500);
    }
    const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser=await chromium.connectOverCDP(cdpURL,{timeout:120000});results.chromium=browser.version();
    const context=browser.contexts()[0];
    page=context.pages()[0];need(page,'helper page absent');
    page.on('pageerror',e=>{results.errors.push(String(e));save();});
    page.on('console',m=>{if(m.type()==='error'){results.errors.push(m.text());save();}});
    page.on('response',r=>{if(r.status()>=400){results.httpErrors.push({status:r.status(),url:r.url()});save();}});
    page.on('requestfailed',r=>{results.failedRequests.push({url:r.url(),failure:r.failure()});save();});
    await page.waitForFunction(()=>!!window.g4bStage,null,{timeout:300000});
    const origin=new URL(page.url()).origin;
    await page.route('**/g4d-evidence-stage.html',route=>route.fulfill({contentType:'text/html',body:evidenceHtml}));
    await page.goto(origin+'/g4d-evidence-stage.html',{waitUntil:'domcontentloaded',timeout:180000});
    await page.waitForFunction(()=>!!window.g4dPorts,null,{timeout:300000});
    await page.evaluate(installStage);await page.evaluate(()=>document.fonts.ready);results.diagnostics=await page.evaluate(()=>g4bStage.diagnostics());save();
    const sizes=[[1280,720],[390,844],[844,390]];
    for(const job of ['banh_da_cua','banh_mi_que'])for(const [width,height]of sizes){
      await page.setViewportSize({width,height});
      await page.evaluate(({job})=>g4dStage.init(job,'T1'),{job});
      const init=await page.evaluate(()=>g4dStage.snapshot());
      const cue=init.task.cues.find(c=>c.kind===(job==='banh_da_cua'?'heat_low':'flip'));
      // Advance by player actions to the representative pot/grill state.
      await page.evaluate(at=>{
        for(const e of g4dStage.solution().filter(e=>e.atMs<at)){g4dStage.setNow(e.atMs,false);g4dStage.send({kind:e.kind,...e.payload});}
        g4dStage.setNow(at);
      },cue.targetAtMs);
      let snapshot=await page.evaluate(()=>g4dStage.snapshot());assertG4dLayout(snapshot,width,height);
      const name=job+'-'+width+'x'+height,file=path.join(out,'shots',name+'.png'),json=path.join(out,'shots',name+'.json');
      await page.screenshot({path:file,timeout:180000});fs.writeFileSync(json,JSON.stringify(snapshot,null,2)+'\n');
      results.captures.push({job,width,height,file,json,layout:'PASS',sourceHash:results.sourceHash});save();console.log('PASS capture '+name);
      await page.evaluate(({job})=>g4dStage.init(job,'T1'),{job});
      const run=await page.evaluate(()=>g4dStage.runCanonical());need(run.originalIntact&&run.score.valid&&run.score.quality>=1.22,'canonical task-actions-score');
      const runFile=path.join(out,'shots',name+'-log.json');fs.writeFileSync(runFile,JSON.stringify(run,null,2)+'\n');results.runs.push({job,width,height,file:runFile,score:run.score});save();
    }
    for(const job of ['banh_da_cua','banh_mi_que']){
      await page.setViewportSize({width:390,height:844});
      await page.evaluate(({job})=>g4dStage.init(job,'T0',{leftHanded:true,reducedMotion:true,greyscale:true}),{job});
      const run=await page.evaluate(()=>g4dStage.runKeyboard());
      fs.writeFileSync(path.join(out,'shots',job+'-keyboard.json'),JSON.stringify(run,null,2)+'\n');
      need(run.score.valid,'keyboard replay failed '+JSON.stringify(run.score));need(run.originalIntact,'keyboard mutated task');
      assertG4dLayout(run,390,844);
      const file=path.join(out,'shots',job+'-grey-left-reduced.png');await page.screenshot({path:file,timeout:180000});results.captures.push({job,file,greyscale:true,leftHanded:true,reducedMotion:true});save();
    }
    for(const profile of ['T3','T2','T2M','T1','T0'])for(const job of ['banh_da_cua','banh_mi_que']){
      await page.setViewportSize({width:844,height:390});
      const stats=await page.evaluate(({job,profile})=>{
        g4dStage.init(job,profile,{rank:'tho_ca',mode:'shift'});const s=g4dStage.runCanonical();return {job,profile,diagnostics:s.diagnostics,budget:s.budget,workload:s.workload,events:s.events.length,maxEventBytes:Math.max(...s.events.map(e=>new TextEncoder().encode(JSON.stringify(e)).length)),bodyBytes:new TextEncoder().encode(JSON.stringify({taskId:'x'.repeat(160),reqId:'y'.repeat(160),events:s.events})).length,score:s.score};
      },{job,profile});
      need(stats.budget.ok,'profile budget '+job+'/'+profile);results.budgets.push(stats);save();
    }
    need(!results.errors.length&&!results.httpErrors.length&&!results.failedRequests.length,'browser error/request gate');
    // The helper must capture the live scene before any dispose/cleanup. Its
    // nonblank gate reads this PNG after the driver has verified cleanup.
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>{
      g4dStage.init('banh_da_cua','T0',{reducedMotion:true});
      const target=g4dStage.snapshot().task.cues.find(c=>c.kind==='heat_low').targetAtMs;
      for(const e of g4dStage.solution().filter(e=>e.atMs<target)){g4dStage.setNow(e.atMs,false);g4dStage.send({kind:e.kind,...e.payload});}
      g4dStage.setNow(target);
    });
    results.hardwareProof=false;results.phase='review';save();
    if(args.includes('--hold-review')){
      const reviewFile=path.join(out,'visual-review.json');console.log('WAIT visual review '+reviewFile);
      let reviewed=false;
      for(let i=0;i<3600;i++){
        if(fs.existsSync(reviewFile)){
          const review=JSON.parse(fs.readFileSync(reviewFile,'utf8'));
          if(review.startedAt===results.startedAt){need(review.pass,'visual review failed');results.visualReview=review;reviewed=true;break;}
        }await pause(1000);
      }need(reviewed,'visual review timed out');
    }
    const helperSummary=path.join(out,'helper','g4d','summary.json');
    // game-shot opens a separate stats page only AFTER writing its screenshot.
    // Await cleanup at that page's PNG decode boundary, so it cannot close the
    // browser mid-cleanup. Decode and pixelStats still read the original PNG;
    // neither the helper source nor its nonblank/error gates are changed.
    await context.exposeBinding('__g4dAfterHelperShot',async({page:statsPage})=>{
      need(statsPage!==page,'helper stats page required');
      if(results.cleanup)return;
      const s=JSON.parse(fs.readFileSync(helperSummary,'utf8'));
      need(s.shots?.length===1&&!s.shots[0].error&&fs.existsSync(s.shots[0].file),'helper PNG must exist before cleanup');
      results.helperCapture={...s.shots[0],sha256:createHash('sha256').update(fs.readFileSync(s.shots[0].file)).digest('hex'),beforeCleanup:true};save();
      results.cleanup=await page.evaluate(()=>{
        g4dStage.dispose();return {...g4bStage.cleanupProof(),mountStyles:document.querySelectorAll('[data-g4d-mi-gauges]').length};
      });need(results.cleanup.ok&&results.cleanup.mountStyles===0,'owned presentation resources leaked');save();
    });
    await context.addInitScript(()=>{
      const decode=HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode=async function(...args){
        const value=await decode.apply(this,args);
        if(this.src.startsWith('data:image/png;base64,'))await window.__g4dAfterHelperShot();
        return value;
      };
    });
    await page.evaluate(()=>g4dStage.publish());
    const exit=await done;need(exit.code===0,'helper failed '+JSON.stringify(exit));
    need(results.cleanup?.ok&&results.helperCapture?.beforeCleanup,'helper capture/cleanup ordering unverified');
    need(!results.errors.length&&!results.httpErrors.length&&!results.failedRequests.length,'browser error/request gate');
    const finalSourceHashes=sourceHash();fs.writeFileSync(path.join(out,'source_hashes.json'),JSON.stringify(finalSourceHashes,null,2)+'\n');
    results.sourceHashesMatch=JSON.stringify(sourceHashes)===JSON.stringify(finalSourceHashes);need(results.sourceHashesMatch,'source changed during browser QA');
    results.helperExit=exit;results.pass=true;results.phase='done';save();console.log('PASS G4d one-browser QA '+out);
    process.exitCode=0;
  }catch(error){
    results.errors.push(String(error.stack||error));results.phase='failed';save();
    console.error(String(error.stack||error));console.error('The same browser remains available for --resume '+sessionFile);
    // Keep the helper alive for a corrective run. It is the only Chromium;
    // its watchdog closes it even if this driver is interrupted.
    child?.unref();process.exit(1);
  }
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main().catch(e=>{console.error(e.stack||e);process.exitCode=1;});

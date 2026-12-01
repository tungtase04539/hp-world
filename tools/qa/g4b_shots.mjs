import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const arg=(args,key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const need=(ok,message)=>{if(!ok)throw Error(message);};
const overlaps=(a,b)=>a.x<b.x+b.w-0.1&&b.x<a.x+a.w-0.1&&a.y<b.y+b.h-0.1&&b.y<a.y+a.h-0.1;

export function assertFoodBoxes(snapshot,width,height){
  const work=snapshot.boxes.find(b=>b.selector==='.food-work');need(work,'missing gesture rectangle');
  const controls=snapshot.boxes.filter(b=>['.food-control','.food-tab','.food-leave'].includes(b.selector));
  for(const b of snapshot.boxes){
    need(b.x>=-0.1&&b.y>=-0.1&&b.x+b.w<=width+0.1&&b.y+b.h<=height+0.1,'clipped '+b.selector);
    if(b!==work)need(!overlaps(b,work),'work overlap '+b.selector);
    if(!['.food-work','.food-tabs'].includes(b.selector))need(b.opaque&&b.contrast>=4.5,'text contrast '+b.selector);
  }
  for(const p of snapshot.projectedWork||[])need(p.x>=work.x-0.1&&p.x<=work.x+work.w+0.1&&p.y>=work.y-0.1&&p.y<=work.y+work.h+0.1,'camera work escaped gesture rectangle');
  for(const dish of snapshot.projectedDishes||[])for(const p of dish.points)need(p.x>=work.x-0.1&&p.x<=work.x+work.w+0.1&&p.y>=work.y-0.1&&p.y<=work.y+work.h+0.1,'dish escaped gesture rectangle '+dish.name);
  for(const dish of snapshot.projectedDishes||[])need(dish.visible,'serving occluded by '+dish.firstMesh);
  for(const [i,b] of controls.entries()){
    need(b.w>=43.9&&b.h>=43.9,'small target '+b.selector);
    for(const a of controls.slice(i+1))need(!overlaps(a,b),'control overlap '+b.id+'/'+a.id);
  }
  const overlays=snapshot.boxes.filter(b=>b!==work&&b.selector!=='.food-tabs');
  for(const [i,b] of overlays.entries())for(const a of overlays.slice(i+1))need(!overlaps(a,b),'overlay overlap '+b.selector+'/'+a.selector);
  if(snapshot.hudDetails){
    const {quality,gaugeRows,gaugePanel,mode,stageStrip}=snapshot.hudDetails;
    const contains=(outer,inner)=>inner.x>=outer.x-0.1&&inner.y>=outer.y-0.1&&inner.x+inner.w<=outer.x+outer.w+0.1&&inner.y+inner.h<=outer.y+outer.h+0.1;
    need(quality.box.h<=(mode==='land'?38:44)+0.1,'quality not content-height');
    for(const p of quality.parts)need(contains(quality.box,p),'quality child clipped '+p.name);
    for(const [i,p] of quality.parts.entries())for(const other of quality.parts.slice(i+1))need(!overlaps(p,other),'quality child overlap '+p.name+'/'+other.name);
    const bar=quality.parts.find(p=>p.name==='bar');
    if(bar)need(bar.w>bar.h*4&&bar.h<=10,'quality gauge must be horizontal');
    if(mode==='port'&&!stageStrip){
      for(const row of gaugeRows){
        need(Math.abs(row.word.y-gaugeRows[0].word.y)<0.1&&Math.abs(row.track.y-gaugeRows[0].track.y)<0.1,'gauge baseline '+row.id);
        for(const p of [row.word,row.track,...row.icons])need(contains(gaugePanel,p),'gauge child clipped '+row.id);
      }
    }
  }
  need(snapshot.budget.ok,'food budget rejected');return true;
}

function measureFoodHud(){
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const frame=document.querySelector('.food-frame'),quality=frame.querySelector('.food-quality');
  return {mode:frame.dataset.layout,stageStrip:!!frame.querySelector('.food-stage-strip'),
    quality:{box:rect(quality),parts:[['title','.v2k-title'],['word','.v2k-state'],['shape','.food-shape'],['bar','.v2k-bar']].flatMap(([name,selector])=>{
      const e=quality.querySelector(selector);return e&&getComputedStyle(e).display!=='none'?[{name,...rect(e)}]:[];
    })},
    gaugePanel:rect(frame.querySelector('.food-gauges')),
    gaugeRows:[...frame.querySelectorAll('.food-gauge')].map(e=>({id:e.dataset.gaugeId,word:rect(e.querySelector('.food-gauge-word')),track:rect(e.querySelector('.food-gauge-track')),icons:[...e.querySelectorAll('.food-gauge-icons')].map(rect)}))};
}

async function availablePort(){const s=net.createServer();await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});const port=s.address().port;await new Promise(resolve=>s.close(resolve));return port;}

async function main(){
  const args=process.argv.slice(2),out=path.resolve(arg(args,'--out','/work/evidence/g4b')),helper=path.resolve(arg(args,'--helper','/opt/box/game-shot.mjs'));
  const resume=arg(args,'--resume',null),sessionFile=path.join(out,'browser-session.json');
  fs.mkdirSync(out,{recursive:true});fs.mkdirSync(path.join(out,'shots'),{recursive:true});
  // The installed helper has a CLI and no reusable browser export. Use the
  // documented --chrome-arg port, then connect with the public CDP interface.
  const helperSource=fs.readFileSync(helper,'utf8');need(helperSource.includes('--chrome-arg')&&helperSource.includes('--start on|off'),'helper documented CLI unavailable');
  const savedSession=resume?JSON.parse(fs.readFileSync(resume,'utf8')):null;
  const port=savedSession?null:await availablePort(),cdpURL=savedSession?.cdpURL||`http://127.0.0.1:${port}`;
  const helperArgs=[helper,'--root',process.cwd(),'--out',path.join(out,'helper'),'--name','g4b','--path','/tools/qa/g4b_stage.html',
    '--start','off','--title-shot','off','--shots','1','--frames','0','--settle-s','0','--w','960','--h','540',
    '--ready-timeout-s','3600','--timeout-s','5400','--chrome-arg',`--remote-debugging-port=${port}`];
  let child=null,helperExit=null,done;
  if(!savedSession){
    const helperLog=fs.createWriteStream(path.join(out,'helper-command.log'));
    helperLog.write('COMMAND: '+JSON.stringify([process.execPath,...helperArgs])+'\n');
    child=spawn(process.execPath,helperArgs,{stdio:['ignore','pipe','pipe'],env:process.env});child.stdout.pipe(helperLog,{end:false});child.stderr.pipe(helperLog,{end:false});
    done=new Promise(resolve=>child.once('exit',(code,signal)=>{helperExit={code,signal};helperLog.end('\nEXIT: '+JSON.stringify(helperExit)+'\n');resolve(helperExit);}));
    fs.writeFileSync(sessionFile,JSON.stringify({cdpURL,helperCommand:[process.execPath,...helperArgs],helperPid:child.pid,startedAt:new Date().toISOString()},null,2)+'\n');
  }else done=(async()=>{for(let i=0;i<5400;i++){
    const file=path.join(out,'helper','g4b','summary.json');if(fs.existsSync(file)){const s=JSON.parse(fs.readFileSync(file,'utf8'));if(s.phase==='done'||s.fatal)return {code:s.pass?0:1,signal:null};}await sleep(1000);
  }throw Error('helper completion timeout');})();
  const results={startedAt:new Date().toISOString(),helperHash:createHash('sha256').update(helperSource).digest('hex'),helperCommand:savedSession?.helperCommand||[process.execPath,...helperArgs],resumed:!!savedSession,
    browserSessions:1,captures:[],workloads:[],errors:[],httpErrors:[],failedRequests:[],bridge:null,cleanup:null,pass:false,
    note:'Isolated presentation stage; SwiftShader counters/texture estimates only. No GPU/FPS certification or live-world claim.'};
  const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2)+'\n');
  let browser,page;
  try{
    for(let i=0;i<240;i++){
      if(helperExit)throw Error('helper exited before CDP '+JSON.stringify(helperExit));
      try{const r=await fetch(cdpURL+'/json/version');if(r.ok)break;}catch{}
      if(i===239)throw Error('CDP unavailable');await sleep(500);
    }
    const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser=await chromium.connectOverCDP(cdpURL,{timeout:120000});results.chromium=browser.version();
    const context=browser.contexts()[0];
    for(let i=0;i<120;i++){
      page=context.pages().find(p=>p.url().includes('/tools/qa/g4b_stage.html'));
      if(page)break;await sleep(250);
    }
    need(page,'helper stage page missing');
    page.on('pageerror',e=>{results.errors.push(String(e));save();});
    page.on('console',m=>{if(m.type()==='error'){results.errors.push(m.text());save();}});
    page.on('response',r=>{if(r.status()>=400){results.httpErrors.push({status:r.status(),url:r.url()});save();}});
    page.on('requestfailed',r=>{results.failedRequests.push({url:r.url(),failure:r.failure()});save();});
    if(savedSession)await page.reload({waitUntil:'domcontentloaded',timeout:180000});
    await page.waitForFunction(()=>!!window.g4bStage,null,{timeout:300000});
    await page.evaluate(()=>document.fonts.ready);results.diagnostics=await page.evaluate(()=>g4bStage.diagnostics());save();
    async function capture(name,fn,{width=960,height=540,boxes=false}={}){
      await page.setViewportSize({width,height});const snapshot=await page.evaluate(typeof fn==='string'?'('+fn+')()':fn);
      if(boxes)snapshot.hudDetails=await page.evaluate(measureFoodHud);
      const json=path.join(out,'shots',name+'.json');fs.writeFileSync(json,JSON.stringify(snapshot,null,2)+'\n');
      if(boxes)assertFoodBoxes(snapshot,width,height);
      const image=path.join(out,'shots',name+'.png');await page.screenshot({path:image,timeout:180000});
      results.captures.push({name,image,json,width,height,boxes:boxes?'PASS':null});save();
      console.log('PASS capture '+name);return snapshot;
    }
    results.galleries={};
    for(const profile of ['T3','T1']){
      const mappings=[];
      for(let p=0;p<10;p++){
        const s=await capture(`foods-${profile}-${p+1}`,`()=>g4bStage.gallery('${profile}',${p})`);
        need(s.independentServings===120&&s.shown.length===12,'gallery page size');
        for(const [i,cell] of s.shown.entries()){
          mappings.push(cell.foodId+'/'+cell.look);need(cell.calls===1,'serving batch count');
          for(const other of s.shown.slice(i+1))need(!overlaps(cell.box,other.box),'gallery cells overlap');
        }
      }
      need(mappings.length===120&&new Set(mappings).size===120,'gallery canonical coverage');
      results.galleries[profile]={mappings,unique:120,pages:10,pass:true};save();
    }
    for(const profile of ['T3','T1']){
      await capture('kitchen-'+profile,`()=>g4bStage.kitchen('${profile}')`);
      await capture('rieu-'+profile,`()=>g4bStage.stages('${profile}','rieu')`);
      await capture('phin-'+profile,`()=>g4bStage.stages('${profile}','phin')`);
      for(const ramp of ['FRY','GRILL'])await capture(ramp.toLowerCase()+'-'+profile,`()=>g4bStage.ramps('${profile}','${ramp}')`);
    }
    const jobs=['phu_bep','banh_da_cua','nem_cua_be','banh_mi_que','tra_da','ca_phe'];
    for(const [size,width,height,profile] of [['pc',1280,720,'T3'],['port',390,844,'T1'],['land',844,390,'T1']])for(const job of jobs)
      await capture(`hud-${job}-${size}`,`()=>g4bStage.hud('${profile}','${job}')`,{width,height,boxes:true});
    for(const [size,width,height,profile] of [['pc',1280,720,'T3'],['port',390,844,'T1'],['land',844,390,'T1']])for(const quality of [0.8,1.25])
      await capture(`quality-${quality}-${size}`,`()=>g4bStage.hud('${profile}','ca_phe',{quality:${quality},reducedMotion:true})`,{width,height,boxes:true});
    await page.emulateMedia({reducedMotion:'reduce'});
    for(const job of jobs)await capture(`grey-reduced-left-${job}`,`()=>g4bStage.hud('T0','${job}',{greyscale:true,reducedMotion:true,leftHanded:true,tapToHold:true})`,{width:390,height:844,boxes:true});
    for(const [size,width,height,profile] of [['pc',1280,720,'T3'],['land',844,390,'T1']])await capture(`grey-reduced-rieu-${size}`,`()=>g4bStage.hud('${profile}','banh_da_cua',{greyscale:true,reducedMotion:true,leftHanded:true})`,{width,height,boxes:true});
    await page.emulateMedia({reducedMotion:'no-preference'});
    for(const profile of ['T2','T2M'])await capture('hud-'+profile,`()=>g4bStage.hud('${profile}','phu_bep',{reducedMotion:true})`,{width:844,height:390,boxes:true});
    await capture('hud-night',()=>g4bStage.hud('T1','ca_phe',{theme:'night',reducedMotion:true}),{width:390,height:844,boxes:true});
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>g4bStage.hud('T1','banh_da_cua',{reducedMotion:true}));
    await page.locator('[data-food-control="R1"]').click();
    const work=await page.locator('.food-work').boundingBox();need(work,'work unavailable');
    await page.mouse.move(work.x+work.width/2,work.y+work.height/2);await page.mouse.down();await page.mouse.up();
    const ordinary=await page.evaluate(()=>g4bStage.snapshot().intents);
    need(ordinary.length===3&&ordinary[0].kind==='btn'&&ordinary[1].value.phase==='start'&&ordinary[2].value.phase==='end','duplicate ordinary bridge');
    await page.evaluate(()=>g4bStage.hud('T1','banh_da_cua',{tapToHold:true,leftHanded:true,reducedMotion:true}));
    await page.mouse.click(work.x+work.width/2,work.y+work.height/2);await page.mouse.click(work.x+work.width/2,work.y+work.height/2);
    const tap=await page.evaluate(()=>g4bStage.snapshot().intents);
    need(tap.length===2&&tap[0].value.phase==='start'&&tap[1].value.phase==='end','tap hold bridge');
    for(const intent of [...ordinary,...tap])need(JSON.stringify(Object.keys(intent).sort())===JSON.stringify(['cueId','kind','orderId','stationId','value']),'intent extra fields');
    results.bridge={ordinary,tap,pass:true};save();
    await page.setViewportSize({width:960,height:540});
    for(const profile of ['T3','T2','T2M','T1','T0']){
      const workload=await page.evaluate(p=>g4bStage.workload(p),profile);
      for(const s of workload.samples){
        need(s.budget.ok&&s.live===s.maxLive,'incomplete maximum live load');
        need(s.actual.calls<=s.budget.limit.calls&&s.actual.triangles<=s.budget.limit.triangles,'actual D5 delta');
        need(s.reservedTotal.calls<=s.budget.room.calls&&s.reservedTotal.triangles<=s.budget.room.triangles,'room plus actor headroom');
      }
      results.workloads.push(workload);save();console.log('PASS live workload '+profile+' '+JSON.stringify(workload.maximum));
    }
    results.cleanup=await page.evaluate(()=>g4bStage.cleanupProof());need(results.cleanup.ok,'renderer resources did not return to baseline');save();
    await capture('final-T0',()=>g4bStage.hud('T0','ca_phe',{reducedMotion:true}),{width:390,height:844,boxes:true});
    if(args.includes('--hold-review')){
      // Agent QA checkpoint: retain this one browser while inspecting saved
      // images. This is independent of any permission or production flow.
      const reviewFile=path.join(out,'visual-review.json');results.phase='visual-review';save();console.log('WAIT visual review '+reviewFile);
      let reviewed=false;
      for(let i=0;i<1800;i++){
        if(fs.existsSync(reviewFile)){
          const review=JSON.parse(fs.readFileSync(reviewFile,'utf8'));
          if(review.startedAt===results.startedAt){need(review.pass&&review.captures===results.captures.length,'visual review rejected');results.visualReview=review;reviewed=true;break;}
        }
        await sleep(1000);
      }
      need(reviewed,'visual review timeout');
    }
    await page.evaluate(()=>g4bStage.publish());
    const exit=await done;need(exit.code===0,'helper gate failed '+JSON.stringify(exit));
    const summary=JSON.parse(fs.readFileSync(path.join(out,'helper','g4b','summary.json'),'utf8'));
    results.helperSummary=summary;need(summary.pass,'helper summary rejected');
    need(!results.errors.length&&!results.httpErrors.length&&!results.failedRequests.length,'browser errors');
    results.pass=true;results.phase='done';results.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({pass:true,captures:results.captures.length,browserSessions:1,out}));
  }catch(error){results.errors.push(String(error.stack||error));save();console.error(error);process.exitCode=1;
    const attempt=fs.readdirSync(out).filter(p=>/^browser-failed-\d+\.json$/.test(p)).length+1;fs.writeFileSync(path.join(out,`browser-failed-${attempt}.json`),JSON.stringify(results,null,2)+'\n');
    // Retain the same helper/browser for code corrections. A subsequent CLI
    // with --resume reloads only this QA page; it never launches another Chrome.
    console.error('Session retained: --resume '+sessionFile);
    if(child&&helperExit===null)await done;
  }finally{if(browser)await browser.close().catch(()=>{});}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await main();

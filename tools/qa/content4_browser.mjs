// Real browser journey. No completion writes, teleport or clock acceleration.
// Example: node tools/qa/content4_browser.mjs solo C:/.../D4_shots
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { openGame } from './launch.mjs';
import { navigation } from './content4_navigation.mjs';
import { calendarEligible } from '../../js/shared/content4.js';
const mode=process.argv[2]??'solo',out=path.resolve(process.argv[3]??'C:/Users/Admin/hp-world-work/phaseD/D4_shots');
const root=fileURLToPath(new URL('../../',import.meta.url));
const port=mode==='online'?9714:9710;
const report={mode,method:'Real UI, collider navigation, 180 words/min on novel panel text, 2 seconds/decision. No teleport, completion writes or clock acceleration.',scenes:[],status:'running'};
const read=n=>JSON.parse(fs.readFileSync(path.join(root,'content/dot3q',n+'.json'),'utf8'));
const save=()=>fs.writeFileSync(path.join(out,`${mode}-journey.json`),JSON.stringify(report,null,2));
const http=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',path.join(out,'site')],{windowsHide:true,stdio:'ignore'});
let g,nav,feedbackTimer;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(fixture){
  const who=fixture?.adult;
  try{
    await sleep(1000);if(http.exitCode!==null)throw Error('HTTP server exited');
    const resumePath=process.env.D4_REPLAY_FROM??path.join(out,'solo-save.json');
    const saved=(process.env.D4_RESUME==='1'||process.env.D4_REPLAY_FROM)&&fs.existsSync(resumePath)?fs.readFileSync(resumePath,'utf8'):null;
    const storage=fixture?{'hp3d.server':fixture.origin,'hp3d.mp.v1':JSON.stringify({[fixture.origin]:{refreshToken:who.refreshToken,account:who.account}})}:saved?{'hp3d.quest3.v1':saved}:null;
    report.phase='waiting_for_gpu_or_memory';save();
    for(;;){
      try{
        g=await openGame({port,quality:'lite',initialStorage:storage,captureNetwork:true,extra:'&assetsrc=pages&quest3=1&quest3Staging=1'+(fixture?'&server='+encodeURIComponent(fixture.origin):''),viewport:{width:1366,height:900},beforeLaunch(){
          const freeKiB=process.platform==='win32'?Number(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory'],{encoding:'utf8',windowsHide:true}).trim()):os.freemem()/1024;
          report.startupFreeKiB=freeKiB;
          if(!Number.isFinite(freeKiB)||freeKiB<10*1024*1024)throw Object.assign(Error('D4 waits for RAM headroom'),{code:'D4_MEMORY_WAIT'});
        }});break;
      }catch(error){if(error.code!=='D4_MEMORY_WAIT')throw error;report.waitingForMemoryAt=new Date().toISOString();save();console.log('WAIT_RAM',mode,report.startupFreeKiB);await sleep(30000);}
    }
    report.tier=g.tier;report.gpu=g.gpu;report.errors=g.errors;save();
    report.phase='playing';save();
    await g.pg.addLocatorHandler(g.pg.locator('#demoFeedbackDialog[open]'),async()=>{
      await g.pg.locator('#demoFeedbackDialog').getByRole('button',{name:/^(Đóng|Close|Bỏ qua|Skip)$/}).first().click();
    });
    // A scheduled survey may appear during evaluate-driven walking. Dismiss its
    // visible UI as a player can, before it turns navigation into a false stall.
    feedbackTimer=setInterval(async()=>{try{const dialog=g.pg.locator('#demoFeedbackDialog[open]');if(await dialog.isVisible()){await dialog.getByRole('button',{name:/^(Đóng|Close|Bỏ qua|Skip)$/}).first().click({timeout:1000});report.feedbackDismissed=(report.feedbackDismissed??0)+1;save();}}catch{}},1000);feedbackTimer.unref();
    if(g.errors.some(e=>e.startsWith('pageerror')))throw Error('Boot failed');
    nav=navigation(g,{movementMs:0});
    if(fixture)await g.pg.waitForFunction(()=>__hp.net?.status()?.conn==='live',null,{timeout:45000});
    await g.pg.locator('#btnQuest3').click();await g.pg.locator('[data-story-open]').click();
    report.ui=await g.pg.locator('#story3-panel').evaluate(e=>({background:getComputedStyle(e).backgroundColor,color:getComputedStyle(e).color,fontSize:getComputedStyle(e).fontSize,iconWidth:e.querySelector('svg')?.getBoundingClientRect().width,buttonHeight:e.querySelector('button')?.getBoundingClientRect().height,styles:[...document.querySelectorAll('link[data-game-css]')].map(l=>({href:l.getAttribute('href'),disabled:l.disabled}))}));
    if(report.ui.background!=='rgb(22, 72, 76)'||report.ui.iconWidth!==24||report.ui.buttonHeight<44)throw Error('Shared UI kit did not load into the game');
    await g.pg.screenshot({path:path.join(out,`${mode}-story-ui.png`)});save();
    const points=await g.pg.evaluate(async()=>{const{LANDMARKS}=await import('./js/landmarks.js');const npcs=(await(await fetch('./content/dot3q/npcs.json')).json()).npcs;const landmarks=Object.fromEntries(LANDMARKS.map(p=>[p.id,p]));return{landmarks,npcs:(await import('./js/quest_mapbridge.js')).questNpcPublicPoints(npcs,landmarks)};});
    const progress=async()=>fixture?(await fixture.app.db.query('SELECT quest_id,step_id,status,choices,counters FROM quest_progress WHERE account_id=$1',[who.account.id])).rows.map(p=>({...p,questId:p.quest_id,stepId:p.step_id})):g.pg.evaluate(()=>Object.values(JSON.parse(JSON.parse(localStorage.getItem('hp3d.quest3.v1')).payload).quests));
    const reach=async t=>{const p=t?.npcId?points.npcs[t.npcId]:points.landmarks[t?.landmarkId];if(!p)throw Error('Missing point '+JSON.stringify(t));const from=await nav.pos(),goal={...p,stopAt:3.9};if(Math.hypot(from.x-p.x,from.z-p.z)<80)await nav.move(goal);else await nav.roadMove(goal);};
    const panel=g.pg.locator('#story3-panel');
    const click=async(locator,scene)=>{
      const telemetry=await panel.locator('[data-story-target]').allTextContents();
      // A native select renders one selected option. Its hidden option catalog
      // is not text a player reads before every action.
      const lines=(await panel.locator('h2,h3,h4,p,button').allTextContents()).map(s=>s.trim()).filter(s=>s&&!telemetry.includes(s));
      scene.seen??=[];const novel=lines.filter(s=>!scene.seen.includes(s));scene.seen.push(...novel);
      const words=novel.join(' ').split(/\s+/).filter(Boolean).length,ms=Math.ceil(words/180*60000);
      scene.readingMs=(scene.readingMs??0)+ms;save();
      await g.pg.waitForTimeout(ms+2000);
      await locator.click({timeout:10000});await g.pg.waitForTimeout(700);
    };
    const main=read('main').quests.filter(q=>(process.env.D4_PLAN!=='main3'||Number(q.id.split('.')[1])<=3)&&Number(q.id.split('.')[1])>=Number(process.env.D4_CHAPTER_MIN??1)&&Number(q.id.split('.')[1])<=Number(process.env.D4_CHAPTER_MAX??6));
    const requested=process.env.D4_ONLY_QUESTS?.split(',');
    const quests=[...main,...(process.env.D4_PLAN==='main3'?[]:[...read('side').quests.filter(q=>q.id.startsWith('side.d4.')).slice(0,5),...read('daily').quests.slice(0,10),...read('season').quests]),...read('collections').quests.filter(q=>q.id==='achievement.d4.1'||q.id.startsWith('checkin.d4.')&&calendarEligible(q.calendar,Date.now()))].filter(q=>!requested||requested.includes(q.id));
    report.plan=process.env.D4_PLAN??'all';report.versions=Object.fromEntries(quests.map(q=>[q.id,q.version]));save();
    for(const q of quests){
      const existing=(await progress()).find(p=>p.questId===q.id);if(existing?.status==='claimed')continue;
      if(mode==='solo'&&!existing){const raw=await g.pg.evaluate(()=>localStorage.getItem('hp3d.quest3.v1'));if(raw)fs.writeFileSync(path.join(out,`solo-before-${q.id}.json`),raw);}
      const scene={questId:q.id,kind:q.kind,startedAt:new Date().toISOString(),status:'running',actions:[],...(existing?{resumed:true,durationNote:'Resumed active scene; functional result only, excluded from continuous pacing acceptance.'}:{})};report.scenes.push(scene);save();console.log('START',mode,q.id,scene.startedAt);
      await reach(q.giver);
      // Refresh the catalog at the public point, and select the actual UI option.
      if(!await panel.isVisible()){await g.pg.locator('#btnQuest3').click();await g.pg.locator('[data-story-open]').click();}
      await panel.locator('.u3-story-picker').evaluate(e=>e.open=true);await panel.locator(`[data-story-select="quest"][data-quest-id="${q.id}"]`).click();
      for(let guard=0;guard<100;guard++){
        const p=(await progress()).find(p=>p.questId===q.id);
        if(p?.status==='claimed'){scene.status='passed';break;}
        if(!p){await click(panel.locator('[data-story-action="start"]'),scene);scene.actions.push({kind:'start',at:Date.now()});continue;}
        if(p.status==='done'){await g.pg.screenshot({path:path.join(out,`${mode}-${q.id}.png`)});await click(panel.locator('[data-story-action="claim"]'),scene);continue;}
        const step=p.choices.definition.steps.find(s=>s.id===p.stepId),dialogue=p.choices.dialogue;
        const inDialogue=dialogue?.stepId===step.id&&dialogue.nodeId;
        let branch=step;
        if(q.kind==='daily')branch=step.anyOf.find(s=>s.kind===(Number(q.id.split('.').at(-1))%2===0?'talk':'goto'));
        await reach(inDialogue?dialogue.target:branch.target??q.giver);await g.pg.waitForTimeout(1200);
        const current=(await progress()).find(p=>p.questId===q.id);if(current.stepId!==p.stepId||current.status!==p.status)continue;
        const kind=inDialogue?'choice':branch.kind;
        let selector=`[data-story-action="${kind}"]`;
        if(kind==='photo')selector+='[data-option-id="read_board"]';
        if(kind==='wait')selector+='[data-option-id="skip_wait"]';
        if(branch!==step&&!inDialogue)selector+=`[data-option-id="branch.${branch.id}"]`;
        await click(panel.locator(selector).first(),scene);scene.actions.push({kind,step:step.id,node:dialogue?.nodeId,at:Date.now()});save();
      }
      if(scene.status!=='passed')throw Error('Scene did not finish '+q.id);
      scene.completedAt=new Date().toISOString();scene.seconds=(Date.parse(scene.completedAt)-Date.parse(scene.startedAt))/1000;const accepted=scene.actions.find(a=>a.kind==='start')?.at;scene.secondsAfterAccept=accepted?(Date.parse(scene.completedAt)-accepted)/1000:null;scene.within5to10=!scene.resumed&&scene.seconds>=300&&scene.seconds<=600;save();console.log('PASS',mode,q.id,scene.seconds);
    }
    // Photo mode uses the same running world and downloads actual scene pixels.
    await g.pg.locator('#btnQuest3').click();await g.pg.getByRole('button',{name:'Chụp ảnh Phố Cảng',exact:true}).click();
    const photo=g.pg.locator('.d4-photo');await photo.locator('[data-coach="photo.settings"]').click();await photo.locator('input').first().focus();await g.pg.keyboard.press('ArrowRight');
    const frames=await photo.locator('select').nth(1).locator('option').evaluateAll(rows=>rows.map(o=>o.value));
    const titles=await photo.locator('select').nth(2).locator('option').evaluateAll(rows=>rows.map(o=>({value:o.value,label:o.textContent})));
    report.photoOptions={frames,titles};
    if(titles.some(t=>t.value&&t.label===t.value))throw Error('Owned title is missing its player-facing label');
    if(quests.some(q=>q.id==='season.autumn.6')&&(!frames.includes('d4_frame_window')||!frames.includes('d4_frame_leaf')||!titles.some(t=>t.value==='d4_title_lamplighter')))throw Error('Earned event cosmetics did not reach the photo UI');
    await photo.locator('select').nth(0).selectOption('warm');
    if(frames.includes('d4_frame_window'))await photo.locator('select').nth(1).selectOption('d4_frame_window');
    if(titles.some(t=>t.value==='d4_title_lamplighter'))await photo.locator('select').nth(2).selectOption('d4_title_lamplighter');
    await g.pg.screenshot({path:path.join(out,`${mode}-photo-ui.png`)});
    const download=g.pg.waitForEvent('download');await photo.locator('[data-coach="photo.camera"]').click();await(await download).saveAs(path.join(out,`${mode}-photo-signed.png`));
    await g.pg.keyboard.press('Escape');report.photo={downloaded:true,restored:!await photo.isVisible()};
    report.status='passed';
  }catch(e){report.status='failed';report.error=e.stack;console.error(e.stack);if(g)await g.pg.screenshot({path:path.join(out,`${mode}-failure.png`)}).catch(()=>{});}
  finally{clearInterval(feedbackTimer);if(g){report.errors=g.errors;report.isolation=mode==='solo'?{requests:g.networkRequests.filter(u=>/\/js\/net\/|\/v1\//.test(u)),sockets:g.webSockets}:null;try{if(mode==='solo'){const raw=await g.pg.evaluate(()=>localStorage.getItem('hp3d.quest3.v1'));if(raw)fs.writeFileSync(path.join(out,'solo-save.json'),raw);}else{const rows=await fixture.app.db.query('SELECT quest_id,step_id,status,choices,counters FROM quest_progress WHERE account_id=$1',[who.account.id]);fs.writeFileSync(path.join(out,'online-progress.json'),JSON.stringify(rows.rows,null,2));}}catch{}await nav?.input(0,0).catch(()=>{});await g.close();}save();}
}
try{if(mode==='online'){const{withOnlineFixture}=await import('./content4_online.mjs');await withOnlineFixture(run);}else await run();}
finally{http.kill();await new Promise(resolve=>{if(http.exitCode!==null)resolve();else http.once('exit',resolve);});}
if(report.status!=='passed'||report.errors?.length)process.exitCode=1;

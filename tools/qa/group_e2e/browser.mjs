import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PW_URL} from '../pw.mjs';
import {acquireGpu, gpuChromeArgs} from '../gpulock.mjs';

const fixture=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const out=path.resolve(fixture.out),control=path.join(out,'movement-control.json'), results=[], pages=[];
fs.mkdirSync(out,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({started:fixture.started,results},null,2));
// The production command always uses gpulock. A CPU-only smoke escape hatch is
// retained for diagnosing the Compose/API path when another owner holds both
// GPU slots; it is explicitly marked in browser.json and never used by run.sh.
// browser.html is an authenticated HTTP fixture, without a renderer or WebGL.
// Its explicit CPU mode can run beside a real-game GPU capture; all production
// commands, movement authority, role, timing and settlement checks stay intact.
const staticCpu=process.env.GROUP_E2E_STATIC_CPU==='1';
const gpu=staticCpu||process.env.GROUP_E2E_SKIP_GPU==='1'?()=>{}:await acquireGpu('GROUP production E2E: four real browser clients');
let browser;
function safeName(v){return String(v).replace(/[^a-z0-9_-]/gi,'_').slice(0,80);}
async function api(page,token,method,route,body){
  return page.evaluate(async ({base,token,method,route,body})=>{
    const r=await fetch(base+route,{method,headers:{authorization:`Bearer ${token}`,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
    let data;try{data=await r.json();}catch{data=await r.text();}return {status:r.status,body:data};
  },{base:fixture.game,token,method,route,body});
}
const waitMs=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function command(i,kind,extra){
  const reqId=crypto.randomUUID(); let body,response;
  // The production limiter is shared by loopback clients. Retry only a server
  // 429, refreshing the authoritative revision each time; no result/evidence
  // is fabricated and a committed command is never replayed.
  for(let attempt=0;attempt<12;attempt++){
    const state=await api(pages[i].page,fixture.tokens[i].accessToken,'GET','/v1/talents');
    if(state.status===429){await waitMs(Math.max(550,Number(state.body?.retryAfterMs)||0));continue;}
    if(state.status!==200){response=state;break;}
    body={apiVersion:1,reqId,expectedRevision:state.body.revision,kind,...extra};
    response=await api(pages[i].page,fixture.tokens[i].accessToken,'POST','/v1/talents/command',body);
    if(response.status!==429)break;
    await waitMs(Math.max(550,Number(response.body?.retryAfterMs)||0));
  }
  results[i].commands??=[];results[i].commands.push({kind,request:body,response});save();return response;
}
function record(stage,value){fixture.checks??={};fixture.checks[stage]=value;save();console.log('GROUP stage',stage);fs.writeFileSync(path.join(out,'progress.json'),JSON.stringify({stage,checks:fixture.checks},null,2));}
async function moveAll(targets){
  fs.writeFileSync(control,JSON.stringify({targets}));
  // The dinner mission's kitchen is ~1.7 km from the station.  At the
  // authoritative road speed this can exceed six minutes; keep the movement
  // wait longer than the mission's 12-minute minimum instead of reporting a
  // false not_eligible/browser failure while the clients are still travelling.
  const deadline=Date.now()+900000;
  while(Date.now()<deadline){
    await waitMs(500);let state;try{state=JSON.parse(fs.readFileSync(control,'utf8'));}catch{continue;}
    if(state.corrections?.length)throw Error('gateway correction: '+JSON.stringify(state.corrections));
    const p=state.positions;if(Array.isArray(p)&&p.length===4&&targets.every((t,i)=>Math.hypot(Number(p[i].x)-t.x,Number(p[i].z)-t.z)<3))return;
  }
  throw Error('movement timeout');
}
const stay=(x,z,mode=0)=>({x,z,mode});
try{
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:[...(staticCpu?['--disable-gpu','--disable-webgl']:['--use-angle=d3d11',...(process.env.GROUP_E2E_SKIP_GPU==='1'?['--disable-gpu']:['--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader=false',...gpuChromeArgs()])]),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  for(let i=0;i<4;i++){
    const mobile=i>=2,auth=fixture.tokens[i],ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:768},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
    const page=await ctx.newPage(),row={client:i+1,accountId:auth.account.id,mobile,errors:[],screenshots:[]};pages.push({ctx,page,row});results.push(row);
    page.on('pageerror',e=>row.errors.push(e.message));
    await page.goto(`${fixture.page}/tools/qa/group_e2e/browser.html`,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.querySelector('#state').textContent='logged in');
    const state=await api(page,auth.accessToken,'GET','/v1/talents');row.login={status:state.status,revision:state.body?.revision};
    const shot=path.join(out,`client-${i+1}-login.png`);await page.screenshot({path:shot});row.screenshots.push(shot);save();
  }
  record('fourBrowsers',{count:pages.length,realChrome:true,viewports:pages.map(x=>x.row.mobile?'mobile':'desktop')});

  // Friendship is exercised through the authenticated HTTP contract, then the existing party invite/accept API.
  const friendship=[];
  for(const target of [1,2,3]){
    const code=await api(pages[0].page,fixture.tokens[0].accessToken,'POST','/v1/friends/code',{});
    const redeem=code.body?.code?await api(pages[target].page,fixture.tokens[target].accessToken,'POST','/v1/friends/redeem',{code:code.body.code}):{status:code.status,body:code.body};
    friendship.push({maker:0,target,code:{status:code.status,body:code.body},redeem});
  }
  record('friendship',friendship);
  const party=[];
  for(const target of [1,2,3]){
    const invite=await api(pages[0].page,fixture.tokens[0].accessToken,'POST','/v1/platform/party/invite',{to:fixture.tokens[target].account.id});
    const invites=await api(pages[target].page,fixture.tokens[target].accessToken,'GET','/v1/platform/party/invites');
    const inviteId=invites.body?.[0]?.id||invites.body?.invites?.[0]?.id;
    const accept=inviteId?await api(pages[target].page,fixture.tokens[target].accessToken,'POST','/v1/platform/party/accept',{inviteId}):{status:invites.status,body:invites.body};
    party.push({target,invite,invites,accept});
  }
  record('party',party);

  const create=await command(0,'group_create',{missionId:'dinner',ranked:false});
  record('groupCreate',{status:create.status,body:create.body});
  const instanceId=create.body?.result?.instanceId||create.body?.result?.id||create.body?.result?.instance?.id;
  if(!instanceId){
    record('blocker',{stage:'group_create',status:create.status,code:create.body?.code||'unknown',message:'Production did not return a group instance; later role/action/reward stages were attempted only as blocked.'});
  }else{
    const roleIds=['trade','drive','craft','social'];
    const joins=[];
    for(const i of [1,2,3])joins.push({client:i,response:await command(i,'group_join',{instanceId,roleId:roleIds[i]})});
    record('roleJoin',joins);
    const assignments=[];
    for(const i of [0,1,2,3])assignments.push({member:i,response:await command(0,'group_action',{instanceId,actionId:'assign',payload:{memberId:fixture.tokens[i].account.id,optionId:roleIds[i]}})});
    record('roleAssignment',assignments);
    const ready=[];
    ready.push({client:0,response:await command(0,'group_action',{instanceId,actionId:'ready',payload:{optionId:'full'}})});
    for(const i of [1,2,3])ready.push({client:i,response:await command(i,'group_action',{instanceId,actionId:'ready',payload:{}})});
    record('ready',ready);
    const station={x:635,z:172},kitchen={x:-1060,z:210};
    const stepResults=[];
    async function act(i,actionId,payload){const response=await command(i,'group_action',{instanceId,actionId,payload});stepResults.push({client:i,actionId,payload,response});record('fourSteps',stepResults);assert.equal(response.status,200,JSON.stringify(response));return response.body.result;}
    let group=await act(0,'perform',{stepId:'mission.dinner.step.1',optionId:'supplies'});
    assert.equal(group.nextStepId,'mission.dinner.step.2');
    await moveAll(Array.from({length:4},()=>stay(station.x,station.z,4)));
    group=await act(1,'checkpoint',{stepId:'mission.dinner.step.2',targetId:'station'});
    await moveAll(Array.from({length:4},()=>stay(kitchen.x,kitchen.z,4)));
    await waitMs(700);
    group=await act(1,'checkpoint',{stepId:'mission.dinner.step.2',targetId:'kitchen'});
    assert.equal(group.nextStepId,'mission.dinner.step.3');
    await moveAll(Array.from({length:4},()=>stay(kitchen.x,kitchen.z,0)));
    await waitMs(1200);
    for(const [client,step] of [[2,3],[3,4]]){
      group=await act(client,'perform',{stepId:`mission.dinner.step.${step}`,optionId:'begin'});
      for(let n=0;n<4;n++){
        const progress=group.stepProgress;assert.ok(progress?.targetAt&&progress.nextOptionId,'server timing ticket required');
        await waitMs(Math.max(0,progress.targetAt-Date.now()-30));
        group=await act(client,'perform',{stepId:`mission.dinner.step.${step}`,optionId:progress.nextOptionId});
      }
      assert.equal(group.nextStepId,step===3?'mission.dinner.step.4':null);
    }
    // Wait real wall time. Move a short walk within the mission anchor so every
    // account stays active; no clock acceleration or injected completion rows.
    const finishAt=group.startedAt+12*60000+1000;
    record('durationWait',{startedAt:group.startedAt,finishAt,realClock:true});
    let turn=0;
    while(Date.now()<finishAt){await moveAll(Array.from({length:4},()=>stay(kitchen.x+(turn++%2?.8:0),kitchen.z,0)));await waitMs(Math.min(5000,Math.max(0,finishAt-Date.now())));}
    group=await act(0,'finish',{});assert.equal(group.state,'completed');record('finishAttempt',{status:200,body:group});
    const finalCommand=results[0].commands.at(-1);
    const replay=await api(pages[0].page,fixture.tokens[0].accessToken,'POST','/v1/talents/command',finalCommand.request);
    assert.equal(replay.status,200);assert.deepEqual(replay.body,finalCommand.response.body);record('finishReplay',replay);
    let retry;for(let n=0;n<12;n++){retry=await api(pages[0].page,fixture.tokens[0].accessToken,'GET','/v1/talents/groups');if(retry.status!==429)break;await waitMs(Math.max(550,Number(retry.body?.retryAfterMs)||0));}record('resumeRead',retry);
    for(const x of pages){await x.page.reload({waitUntil:'domcontentloaded'});await x.page.evaluate(data=>document.querySelector('#state').textContent=JSON.stringify(data,null,2),{client:x.row.client,group:fixture.checks.finishAttempt?.body,replayStatus:fixture.checks.finishReplay?.status});const shot=path.join(out,`client-${x.row.client}-reload.png`);await x.page.screenshot({path:shot});x.row.screenshots.push(shot);}
  }
  for(const x of pages){x.row.finalText=await x.page.locator('body').innerText();save();}
  fixture.checks=fixture.checks||{};fixture.checks.jsErrors=results.map(x=>x.errors.length);fixture.checks.gpuLock=!staticCpu&&process.env.GROUP_E2E_SKIP_GPU!=='1';fixture.checks.staticCpu=staticCpu;
  const statuses=Object.values(fixture.checks).flatMap(v=>Array.isArray(v)?v:[]).flatMap(v=>v?.response?[v.response.status]:[]);
  fixture.checks.acceptance={groupCreate200:fixture.checks.groupCreate?.status===200,allRecordedCommands200:statuses.length>0&&statuses.every(s=>s===200),restartRead4:fixture.checks.resumeRead?.status===200};
  fixture.status=fixture.checks.acceptance.groupCreate200&&fixture.checks.acceptance.allRecordedCommands200&&fixture.checks.finishAttempt?.body?.state==='completed'&&fixture.checks.finishReplay?.status===200&&results.every(r=>r.errors.length===0)?'PASS':'BLOCKED';
  fs.writeFileSync(path.join(out,'browser-summary.json'),JSON.stringify({...fixture,results,tokens:undefined},null,2));
}catch(e){fixture.status='BROWSER_ERROR';fixture.error=e.stack;fs.writeFileSync(path.join(out,'browser-summary.json'),JSON.stringify({...fixture,results,tokens:undefined},null,2));throw e;}
finally{save();await browser?.close();gpu();}

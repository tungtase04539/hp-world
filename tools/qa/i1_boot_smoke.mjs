import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';

import {startI1InternalServe} from '../v2/internal_serve.mjs';
import {startI1Internal} from '../../server/scripts/i1_internal.mjs';
import {I1_PHONE_KIT_APPS} from '../../js/v2/phone/kit.js';
import {installI1Census,captureI1Network,captureI1Projection,compareI1Off} from './i1_offparity.mjs';
import {offGraph,checkOffIsolation,OFF_GRAPH_ALLOWED_EDITS} from './i1_offgraph.mjs';
import {openGame} from './i1_cdp_loader.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const sha256=value=>createHash('sha256').update(value).digest('hex');
const readJson=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const save=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');};
const requiredActions=['port-shift','food-shift','transport-shift','service-shift','rental-fuel','shared-tills',
  'needs-home-cost','npc-origin','fish-food-to-so','boards-cups-talent','retained-solo','reconnect'];

const actionBlockers={
  'port-shift':'I1f/G3: no committed port shift receipt captured by this browser run',
  'food-shift':'I1f/G4: full food learning proofs and unpaid-order handoff remain upstream',
  'transport-shift':'I1f/G5: host transport geometry, scene leases and ride observations unavailable',
  'service-shift':'I1f/G6: no committed ordinary service shift captured by this browser run',
  'rental-fuel':'I1b/G9/G15: no committed rental plus authoritative vehicle fuel receipt captured',
  'shared-tills':'I1a/G8/G9/G11: no two-source shared passive collect receipt captured',
  'needs-home-cost':'I1a/G7/G10: no committed home-cost/needs settlement captured',
  'npc-origin':'G12/G18: origin selection alone does not prove an NPC relationship commit',
  'fish-food-to-so':'I1f/G4/G6/G16: full food proofs and ordinary catch/confirmed collection handoffs open',
  'boards-cups-talent':'I1f/G6/G17/G19: fishing cup authority and solo talent work-slot seam open',
  'retained-solo':'I1e: no reload comparison of committed solo receipts captured',
  'reconnect':'I1e: no post-disconnect committed online receipt replay captured',
};
const completionMatrix=()=>requiredActions.map(name=>({name,pass:false,reason:actionBlockers[name]}));

function args(argv=process.argv.slice(2)){
  const get=(name,fallback)=>{const i=argv.indexOf('--'+name);return i<0?fallback:argv[i+1];};
  return {base:get('base',root),internal:get('internal'),out:get('out'),i1Files:get('i1-files'),
    inputs:get('inputs'),sourceDiagnostics:argv.includes('--source-diagnostics')};
}

export function aggregateState(i1Files=null,inputs=null){
  const state={ready:false,i1Files,inputs,reason:null,filesSha256:null,manifest:null,checksums:[],provenance:[]};
  state.preI1={ok:false,file:typeof inputs==='string'?path.join(inputs,'I1_PRE_FILES.json'):null,reason:'T4 NO-GO: pre-I1 producer hashes not supplied'};
  if(typeof i1Files!=='string'||!i1Files||typeof inputs!=='string'||!inputs){
    state.reason='aggregate input unavailable: I1_FILES.txt and inputs directory not supplied';return state;
  }
  try{
    state.filesSha256=sha256(fs.readFileSync(i1Files));
    const text=fs.readFileSync(i1Files,'utf8');
    if(text.includes('PENDING'))state.reason='host cumulative I1_FILES.txt is pending';
    const json=readJson(path.join(inputs,'I1_FILES.json'));state.manifest={status:json.status,i1Pre:json.i1Pre??null,tags:json.tags??[]};
    if(json.status!=='READY'||!/^[a-f0-9]{40}$/.test(json.i1Pre??'')||!Array.isArray(json.tags)||!['I1a','I1b','I1c','I1d','I1f'].every(tag=>json.tags.includes(tag)))
      state.reason??='host cumulative I1_FILES.json has no complete merge provenance';
    for(const line of fs.readFileSync(path.join(inputs,'SHA256SUMS'),'utf8').trim().split('\n').filter(Boolean)){
      const [expected,file]=line.split('  ');const actual=sha256(fs.readFileSync(path.join(inputs,file)));
      state.checksums.push({file,expected,actual,ok:expected===actual});
    }
    if(state.checksums.some(row=>!row.ok))state.reason??='attachment SHA256 mismatch';
    for(const file of ['DISPATCH.md','check.mjs','CONTRACTS.json','I1_FILES.json','SHA256SUMS'])state.provenance.push({file,sha256:sha256(fs.readFileSync(path.join(inputs,file)))});
    if(!text.includes('PENDING')){
      const files=text.trim().split(/\r?\n/).filter(Boolean);
      if(files.some(file=>file.includes('..')||path.isAbsolute(file)||file.includes('\\')))throw Error('invalid cumulative path');
      const graph=offGraph(root);state.offGraph=checkOffIsolation(graph,files);state.allowed=[...OFF_GRAPH_ALLOWED_EDITS];
      state.intersection=files.filter(file=>graph.files.includes(file)).sort();
      if(!state.offGraph.ok)state.reason='cumulative off graph failed';
    }
    // Explicit optional host file. I1_FILES.json contains merge metadata only.
    if(fs.existsSync(state.preI1.file)){
      const producerPins=readJson(state.preI1.file);
      if(!producerPins||Array.isArray(producerPins)||typeof producerPins!=='object'||
        Object.entries(producerPins).some(([file,value])=>file.includes('..')||file.includes('\\')||path.isAbsolute(file)||typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value)))
        throw Error('T4 NO-GO: invalid I1_PRE_FILES.json schema');
      state.provenance.push({file:'I1_PRE_FILES.json',sha256:sha256(fs.readFileSync(state.preI1.file))});
      state.producers=['js/npcs.js','js/main.js'].map(file=>({file,expected:producerPins[file]??null,
        actual:sha256(fs.readFileSync(path.join(root,file)))}));
      state.preI1.ok=state.producers.every(row=>row.expected===row.actual);
      state.preI1.reason=state.preI1.ok?null:'T4 NO-GO: pre-I1 producer hashes missing or mismatched';
    }
    if(!state.preI1.ok)state.reason??=state.preI1.reason;
    state.ready=!state.reason&&text.includes('js/v2/registry.js');
  }catch(error){state.reason=`aggregate input unavailable: ${error.message}`;}
  return state;
}

function internalArtifact(internal){
  const result={ok:false,root:internal,receipt:null,missing:[],hashMismatches:[],reason:null};
  try{
    if(typeof internal!=='string'||!internal)throw Error('internal output not supplied');
    const stat=fs.statSync(internal);if(!stat.isDirectory())throw Error('internal output is not a directory');
    const receiptFile=internal+'.build.json';result.receipt=readJson(receiptFile);
    if(result.receipt.internalOnly!==true)throw Error('internal build receipt is not internal-only');
    if(!Array.isArray(result.receipt.files)||result.receipt.files.length===0)throw Error('internal build receipt has no file inventory');
    const seen=new Set();
    for(const row of result.receipt.files){
      if(typeof row.path!=='string'||path.isAbsolute(row.path)||row.path.includes('\\')||row.path.split('/').includes('..')||seen.has(row.path))throw Error('invalid internal build inventory path');
      seen.add(row.path);
      const file=path.join(internal,row.path);if(!fs.existsSync(file)){result.missing.push(row.path);continue;}
      if(!fs.lstatSync(file).isFile()||!fs.realpathSync(file).startsWith(fs.realpathSync(internal)+path.sep))throw Error('internal build contains nonregular file');
      const bytes=fs.readFileSync(file);if(bytes.length!==row.bytes||sha256(bytes)!==row.sha256)result.hashMismatches.push(row.path);
    }
    if(!fs.existsSync(path.join(internal,'index.html')))result.missing.push('index.html');
    if(result.missing.length)throw Error('internal artifact has missing files');
    if(result.hashMismatches.length)throw Error('internal artifact hash mismatch');
    result.ok=true;
  }catch(error){result.reason=error.message;}
  return result;
}

function safeNetwork(snapshot){
  if(!snapshot)return null;
  return {...snapshot,
    requests:snapshot.requests?.map(row=>({...row,body:row.body?{bytes:Buffer.from(row.body,'base64').length,sha256:sha256(Buffer.from(row.body,'base64'))}:null})),
    frames:snapshot.frames?.map(row=>({direction:row.direction,bytes:Buffer.from(row.bytes,'base64').length,sha256:sha256(Buffer.from(row.bytes,'base64'))}))};
}

async function dismissI1Consent(page,out){
  const dialog=page.locator('dialog[open]').filter({hasText:/Dữ liệu chi tiết: bạn quyết định|Detailed data: your choice/});
  if(!await dialog.count())return null;
  await page.screenshot({path:path.join(out,'before-data-choice.png'),timeout:180000});
  const close=dialog.getByRole('button',{name:/^(Đóng|Close)$/}),bounds=await close.boundingBox();
  await close.focus();await page.keyboard.press('Enter');
  await dialog.waitFor({state:'hidden',timeout:60000});
  const receipt={action:'Close data-choice dialog',preferencesChanged:false,bounds,activation:'native keyboard Enter'};
  save(path.join(out,'data-choice.json'),receipt);return receipt;
}

async function captureI1Apps(page,modeOut,row){
  for(const app of I1_PHONE_KIT_APPS){
    try{
    const action=await page.evaluate(async id=>{
      const game=window.__i1QAGame,opened=game?.phone?.openPhone?.(id);
      if(!opened){const {openPhone}=await import('/js/phone/registry.js');return {opened:openPhone(id),via:'registry'};}
      return {opened:true,via:'game.phone'};
    },app.id);
    await page.waitForTimeout(250);
    if(action.opened)await page.waitForFunction(id=>{
      const p=document.querySelector(`.i1-phone[data-app="${id}"]`);return p&&!p.querySelector('[data-component="SkeletonRows"]');
    },app.id,{timeout:30000});
    const state=await page.evaluate(id=>{
      const phone=document.querySelector(`.i1-phone[data-app="${id}"]`),error=phone?.querySelector('[data-error]')?.dataset.error;
      const button=phone?.querySelector('button[data-i1-key="refresh"]:not([disabled]),button[data-i1-key="Tải lại"]:not([disabled]),button[data-i1-key="Refresh"]:not([disabled]),button[role="tab"]:not([disabled])');
      if(button){button.click();return {mounted:!!phone,action:button.dataset.i1Key||button.textContent,error};}
      return {mounted:!!phone,action:null,error};
    },app.id);
    row.actions.push({app:app.id,...action,...state});
    await page.screenshot({path:path.join(modeOut,'app-'+app.id+'.png'),timeout:180000});
    }catch(error){row.actions.push({app:app.id,mounted:false,error:error.message});
      await page.screenshot({path:path.join(modeOut,'app-'+app.id+'.png'),timeout:180000}).catch(()=>{});
    }finally{await page.evaluate(async()=>{const {closePhone}=await import('/js/phone/registry.js');closePhone();}).catch(()=>{});}
    save(path.join(modeOut,'result.json'),row);
  }
  return row.actions;
}

/** Extra evidence in a separate serial segment on the already owned browser.
 * It cannot turn the full smoke into PASS or launch/close a second Chromium. */
export async function captureI1OnlineGallery({endpoint,baseURL,out}){
  fs.mkdirSync(out,{recursive:true});
  const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
  const browser=await chromium.connectOverCDP(endpoint);
  const page=browser.contexts().flatMap(context=>context.pages()).find(page=>page.url().startsWith(baseURL));
  if(!page)throw Error('i1_gallery_owned_page_missing');
  const row={name:'online-gallery',actions:[],errors:[],requestErrors:[],httpErrors:[],pass:false};
  const onError=error=>row.errors.push(error.message),onConsole=message=>{if(message.type()==='error')row.errors.push(message.text());};
  const onFailed=request=>row.requestErrors.push({url:request.url(),error:request.failure()?.errorText});
  const onResponse=response=>{if(response.status()>=400)row.httpErrors.push({url:response.url(),status:response.status()});};
  page.on('pageerror',onError);page.on('console',onConsole);page.on('requestfailed',onFailed);page.on('response',onResponse);
  try{
    row.profile=await page.evaluate(()=>({tier:window.__hp?.tier,gpu:window.__hp?.gpu,online:window.__i1QAGame?.net?.online===true}));
    row.consent=await dismissI1Consent(page,out);
    await captureI1Apps(page,out,row);
    row.pass=row.actions.length===I1_PHONE_KIT_APPS.length&&row.actions.every(action=>action.mounted&&!action.error)&&!row.errors.length&&!row.httpErrors.length&&!row.requestErrors.length;
  }catch(error){row.fatal=error.message;}
  finally{page.off('pageerror',onError);page.off('console',onConsole);page.off('requestfailed',onFailed);page.off('response',onResponse);save(path.join(out,'result.json'),row);}
  return row;
}

async function runMode({mode,sourceRoot,serveRoot,server,endpoint,browser,out,online=false,v2=false,publicLike=false,session=null,retain=false}){
  const row={name:mode,root:sourceRoot,v2,online,publicLike,errors:[],requestErrors:[],httpErrors:[],uiIssues:[],actions:[],committedActions:[],pass:false};
  const modeOut=path.join(out,mode);fs.mkdirSync(modeOut,{recursive:true});
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
  await installI1Census(context,{initialStorage:session?.storage??{}});
  const page=await context.newPage();page.setDefaultTimeout(180000);page.setDefaultNavigationTimeout(300000);
  page.on('pageerror',error=>row.errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')row.errors.push(message.text().slice(0,350));});
  page.on('requestfailed',request=>row.requestErrors.push({url:request.url().slice(0,240),error:request.failure()?.errorText??'failed'}));
  page.on('response',response=>{if(response.status()>=400)row.httpErrors.push({url:response.url(),status:response.status()});});
  const network=captureI1Network(page,serveRoot.url+'/');
  let game;
  try{
    const query=new URLSearchParams({quality:'lite',qa:'1',aq:'0',labels:'0',time:'10:00',timefreeze:'1',weather:'clear',v2:v2?'1':'0'});
    query.set('server',online&&server?server.ws+'/play':'off');
    await page.goto(serveRoot.url+'/index.html?'+query,{waitUntil:'domcontentloaded',timeout:300000});
    await page.waitForFunction(()=>!!window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
    await page.evaluate(online=>{
      document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
      const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');
      if(!online&&solo&&!solo.disabled&&getComputedStyle(solo).display!=='none')solo.click();else start?.click();
    },online);
    await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:600000});
    const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
    // Entry and origin are exercised explicitly so a clipped picker is retained
    // as a UI failure while keyboard activation can continue functional QA.
    game=await openGame({quality:'lite',start:false,pin:true,viewport:{width:640,height:360},extra:'&v2='+(query.get('v2')??'0')},{chromium,endpoint,baseURL:serveRoot.url+'/',out:modeOut,viewport:{width:640,height:360}});
    await page.evaluate(async()=>{const hooks=await import('/js/gamehooks.js');await new Promise(resolve=>{const off=hooks.on('frame',(_dt,_time,game)=>{window.__i1QAGame=game;off();resolve();});});});
    row.readiness=await page.evaluate(async()=>{
      const game=window.__i1QAGame??window.__hp?.game;
      if(!game)return {ok:false,reason:'game context unavailable'};
      if(typeof game.v2?.whenV2Ready!=='function')return {ok:true,enabled:false,online:game.net?.online===true};
      try{const ready=await game.v2.whenV2Ready(game);return {ok:true,enabled:ready.enabled,online:game.net?.online===true,features:game.v2.init(game).features()};}
      catch(error){return {ok:false,error:error.message,online:game.net?.online===true};}
    });
    row.readiness??=await page.evaluate(()=>({ok:!!window.__i1QAGame}));
    await page.waitForTimeout(3000);
    if(v2&&!publicLike&&row.readiness?.enabled){
      const picker=page.locator('.v2-origin-layer .v2-origin');
      if(await picker.count()&&await picker.isVisible()){
        await page.screenshot({path:path.join(modeOut,'before-origin.png'),timeout:180000});
        const choice=await picker.locator('.v2-origin-card[aria-checked="true"]').getAttribute('data-origin');
        const button=picker.locator('.v2-origin-footer > button');
        const bounds=await button.boundingBox(),view=page.viewportSize();
        const clipped=bounds&&(bounds.y<0||bounds.x<0||bounds.y+bounds.height>view.height||bounds.x+bounds.width>view.width);
        if(clipped){row.uiIssues.push({kind:'origin-start-clipped',bounds,viewport:view,owner:'G18/I1d origin picker layout'});
          await button.focus();await page.keyboard.press('Enter');
        }else await button.click({timeout:60000});
        await page.waitForFunction(()=>!document.querySelector('.v2-origin-layer'),null,{timeout:60000});
        const story=page.locator('#v2-story-scene');await story.waitFor({state:'visible',timeout:60000});
        await page.screenshot({path:path.join(modeOut,'after-origin-story.png'),timeout:180000});
        const close=story.getByRole('button',{name:/^(Đóng|Close)$/});await close.focus();await page.keyboard.press('Enter');
        await story.waitFor({state:'hidden',timeout:60000});
        const origin=await page.evaluate(()=>window.__i1QAGame?.v2Origin?.state?.()?.origin??null);
        const receipt={choice,origin,committed:origin===choice,activation:clipped?'focus + native Enter; pointer control clipped':'pointer click',clipped,bounds};
        save(path.join(modeOut,'origin-ui.json'),receipt);
        if(receipt.committed)row.committedActions.push({kind:'origin-choice',origin,evidence:'origin-ui.json'});
      }
    }
    if(online)row.dataChoice=await dismissI1Consent(page,modeOut);
    row.snapshot=await captureI1Projection(page);
    row.tier=row.snapshot.projection.tier;row.gpu=row.snapshot.projection.gpu;
    await page.screenshot({path:path.join(modeOut,'world.png'),timeout:180000});
    fs.mkdirSync(path.join(out,'owner'),{recursive:true});fs.copyFileSync(path.join(modeOut,'world.png'),path.join(out,'owner',mode+'.png'));
    if(v2&&!publicLike&&row.readiness?.ok){
      await captureI1Apps(page,modeOut,row);
      row.service=await page.evaluate(()=>({jobs:!!window.__i1QAGame?.jobs4,offers:!!window.__i1QAGame?.jobs4?.transport,runner:typeof window.__i1QAGame?.jobs4?.runner==='function'}));
      row.cups=await page.evaluate(()=>({cups:!!window.__i1QAGame?.v2?.init?.(window.__i1QAGame)?.features?.().includes?.('cups')}));
      row.actions.push({kind:'service/cups',service:row.service,cups:row.cups});
      await page.screenshot({path:path.join(modeOut,'before-later.png'),timeout:180000});
      row.later=await page.evaluate(()=>{const later=document.querySelector('[data-coach="resident.later"]');if(later){later.click();return true;}return false;});
      if(row.later)await page.screenshot({path:path.join(modeOut,'after-later.png'),timeout:180000});
    }
    row.network=safeNetwork(await network.snapshot());
    row.assetFetch=await page.evaluate(()=>{const log=window.__hp.assetFetchLog?.()??[];return [...new Map(log.map(row=>[row.url,row])).values()].filter(row=>row.error).map(row=>({url:row.url,error:row.error}));});
    row.pass=!row.uiIssues.length&&row.actions.filter(action=>action.app).every(action=>action.mounted&&!action.error)&&!row.errors.length&&!row.requestErrors.length&&!row.httpErrors.length&&!row.assetFetch.length&&
      (publicLike||row.readiness?.ok===true)&&(!v2||publicLike||row.readiness.enabled===true)&&row.readiness?.online===online;
  }catch(error){row.fatal=error.stack??String(error);}
  finally{
    row.network=safeNetwork(await network.snapshot());
    if(row.fatal)await page.screenshot({path:path.join(modeOut,'failure.png'),timeout:180000}).catch(()=>{});
    await game?.close();save(path.join(modeOut,'result.json'),row);if(!retain)await context.close().catch(()=>{});
  }
  return {row,context,page};
}

async function runUnchangedDiagnostics({root:modeRoot,endpoint,baseURL,out,port}){
  const config={root:modeRoot,endpoint,baseURL,out,viewport:{width:640,height:360},snapshotDir:path.join(out,'viewpoints')};
  const loader=pathToFileURL(path.join(root,'tools/qa/i1_cdp_loader.mjs')).href;
  const evidenceLoader=path.join(out,'i1c-live-loader.mjs');
  // Configuration only. Resolution and openGame remain the exact I1c exports.
  fs.writeFileSync(evidenceLoader,"import {initialize} from "+JSON.stringify(loader)+";\nexport {resolve} from "+JSON.stringify(loader)+";\ninitialize("+JSON.stringify(config)+");\n");
  const run=(name,argv,seconds)=>runI1SmokeChild('timeout',[String(seconds),process.execPath,'--loader',evidenceLoader,...argv],{
    cwd:root,log:path.join(out,name+'.log'),timeoutMs:(seconds+15)*1000,env:{PW_PATH:'/usr/local/lib/node_modules/playwright-core/index.mjs'}});
  const diag=await run('diag',['tools/diag.mjs','--port',String(port),'--quality','lite','--software'],900);
  save(path.join(out,'diagnostics-progress.json'),{diag,tour:null});
  const tour=await run('tour',['tools/tour.mjs','--port',String(port),'--quality','lite','--out',path.join(out,'tour')],1800);
  save(path.join(out,'diagnostics-progress.json'),{diag,tour});
  const images=fs.existsSync(path.join(out,'tour'))?fs.readdirSync(path.join(out,'tour')).filter(file=>file.endsWith('.png')).sort():[];
  return {diag,tour,evidenceLoader,images:images.map(file=>({file,sha256:sha256(fs.readFileSync(path.join(out,'tour',file))),reviewed:false})),
    visualReview:'Inspect every retained tour PNG; file creation alone is not visual approval.'};
}

function processRows(){
  return fs.readdirSync('/proc').filter(pid=>/^\d+$/.test(pid)).flatMap(pid=>{
    try{const stat=fs.readFileSync('/proc/'+pid+'/stat','utf8'),fields=stat.slice(stat.lastIndexOf(')')+2).split(' ');
      return fields[0]==='Z'?[]:[{pid:Number(pid),parent:Number(fields[1]),group:Number(fields[2]),
        command:fs.readFileSync('/proc/'+pid+'/comm','utf8').trim()}];}catch{return [];}
  });
}

/** Own the full descendant tree, including Playwright's separate Chromium
 * process group. A timeout/signal aborts the next stage and cannot leave an
 * orphan renderer or local server after the helper exits. */
export async function runI1SmokeChild(command,argv,{cwd=root,log,timeoutMs=3500000,env={},signal}={}){
  if(signal?.aborted)throw Error('i1_smoke_child_aborted');
  const fd=fs.openSync(log,'w'),child=spawn(command,argv,{cwd,env:{...process.env,...env},stdio:['ignore',fd,fd],detached:true});
  const owned=new Map(),chromiumSamples=[];let hard,stopped=false,maxChromiumGroups=0,lastChromiumGroups='';
  const collect=()=>{
    const rows=processRows(),parents=new Set([child.pid]);let changed=true;
    while(changed){changed=false;for(const row of rows)if(parents.has(row.parent)&&!parents.has(row.pid)){
      parents.add(row.pid);owned.set(row.pid,row);changed=true;
    }}
    const active=rows.filter(row=>owned.has(row.pid));
    const groups=[...new Set(active.filter(row=>/^(?:chromium|chrome)$/.test(row.command)).map(row=>row.group))].sort();
    maxChromiumGroups=Math.max(maxChromiumGroups,groups.length);
    if(JSON.stringify(groups)!==lastChromiumGroups){lastChromiumGroups=JSON.stringify(groups);chromiumSamples.push({at:new Date().toISOString(),groups});}
    return active;
  };
  const kill=how=>{collect();for(const group of new Set([child.pid,...[...owned.values()].map(row=>row.group)])){
    if(group===process.pid)continue;try{process.kill(-group,how);}catch{}
  }};
  const stop=()=>{stopped=true;kill('SIGTERM');hard??=setTimeout(()=>kill('SIGKILL'),5000);};
  const census=setInterval(collect,100),timer=setTimeout(stop,timeoutMs);
  signal?.addEventListener('abort',stop,{once:true});process.once('SIGTERM',stop);process.once('SIGINT',stop);
  try{
    const result=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}));});
    if(stopped)throw Error('i1_smoke_child_stopped');return result;
  }finally{
    clearTimeout(timer);clearTimeout(hard);clearInterval(census);signal?.removeEventListener('abort',stop);
    process.off('SIGTERM',stop);process.off('SIGINT',stop);kill('SIGKILL');fs.closeSync(fd);
    const until=Date.now()+5000;while(collect().length&&Date.now()<until)await new Promise(resolve=>setTimeout(resolve,25));
    const remaining=collect();save(log+'.lifecycle.json',{ownedGroups:[...new Set([...owned.values()].map(row=>row.group))],remaining,stopped,maxChromiumGroups,chromiumSamples});
    if(remaining.length)throw Error('i1_smoke_child_descendants_alive');
  }
}

/** Invoked only by the installed game-shot helper's screenshot extension.
 * The helper owns Chromium. Every game here uses the existing CDP openGame;
 * no second browser, source loader, fake stage or producer is constructed. */
export async function runI1BrowserProtocol(browser,ownerPage,endpoint,options){
  const {base,internal,out}=options,summary=readJson(path.join(out,'summary.json'));
  summary.chromiumLaunches=1;summary.chromium=browser.version();
  let serve,offServer,onServer,retained;
  const flush=()=>save(path.join(out,'summary.json'),summary);
  try{
    // Release the helper's boot world before the first protocol context.
    await ownerPage.goto('about:blank');
    const mode=async spec=>{
      summary.activeMode=spec.mode;flush();console.log('I1e browser start '+spec.mode);
      const result=await runMode({...spec,serveRoot:serve,browser,out,endpoint});summary.modes.push(result.row);flush();return result;
    };
    serve=await startI1InternalServe({root:base,port:0,defaultV2:false,publicLike:true});
    await mode({mode:'public-off',sourceRoot:base,v2:false});
    await serve.close();serve=null;
    offServer=await startI1Internal({v2:false,timeoutMs:180000});
    serve=await startI1InternalServe({root:internal,port:0,defaultV2:false});
    await mode({mode:'internal-off',sourceRoot:internal,server:offServer,v2:false});
    await offServer.close();offServer=null;
    onServer=await startI1Internal({v2:true,timeoutMs:180000});
    summary.features=onServer.features;
    await mode({mode:'internal-v2-solo',sourceRoot:internal,v2:true});
    const storageKey=onServer.game;
    const session={storage:{'hp3d.mp.v1':JSON.stringify({[storageKey]:{refreshToken:onServer.session.refreshToken,account:onServer.session.account}})}};
    retained=await mode({mode:'internal-v2-online',sourceRoot:internal,server:onServer,v2:true,online:true,session,retain:true});
    const off=summary.modes.find(row=>row.name==='public-off'),on=summary.modes.find(row=>row.name==='internal-off');
    if(off?.network&&on?.network&&off.snapshot&&on.snapshot)summary.off=compareI1Off(off,on,{allowedResponseChanges:[]});
    if(retained.row.readiness?.enabled)summary.diagnostics=await runUnchangedDiagnostics({root:root,endpoint,baseURL:serve.url+'/',out:path.join(out,'internal-v2-online'),port:new URL(serve.url).port});
    // These are completion gates, never inferred from an opened app, an offer,
    // a refused command or a clean JavaScript console. Live completion evidence
    // is still required for the producer handoffs listed in I1_CLIENT.md.
    summary.coverage=completionMatrix();
    summary.pass=summary.blockers.length===0&&summary.modes.every(row=>row.pass)&&summary.off?.ok===true&&summary.coverage.every(row=>row.pass)&&
      summary.diagnostics?.diag.code===0&&summary.diagnostics?.tour.code===0&&summary.diagnostics.images.length>0&&summary.diagnostics.images.every(row=>row.reviewed);
  }catch(error){summary.fatal=error.stack??String(error);}
  finally{
    await retained?.context.close().catch(()=>{});await offServer?.close().catch(()=>{});await onServer?.close().catch(()=>{});await serve?.close().catch(()=>{});flush();
  }
  return summary;
}

/** A refused artifact or pending host provenance stops before Chromium. A
 * clean view/diagnostic run alone can never certify the full gameplay smoke. */
export async function runI1Smoke(options={}){
  const base=path.resolve(options.base??root),internal=options.internal?path.resolve(options.internal):null;
  if(typeof options.out!=='string'||!path.isAbsolute(options.out))throw Error('i1_smoke_evidence_output_required');
  const out=path.resolve(options.out),inputs=options.inputs??null,i1Files=options.i1Files??(inputs?path.join(inputs,'I1_FILES.txt'):null);
  for(const source of [root,base,internal].filter(Boolean)){
    const rel=path.relative(source,out);if(rel===''||(!rel.startsWith('..')&&!path.isAbsolute(rel)))throw Error('i1_smoke_evidence_output_required');
  }
  fs.mkdirSync(out,{recursive:true});
  const sourceDiagnostics=options.sourceDiagnostics===true;
  const summary={startedAt:new Date().toISOString(),base,internal,out,chromiumLaunches:0,aggregate:aggregateState(i1Files,inputs),artifact:internalArtifact(internal),modes:[],diagnostics:null,pass:false,
    sourceDiagnostics,coverage:completionMatrix(),
    requiredActions,performance:'CPU SwiftShader functional evidence only; no performance conclusion.'};
  summary.blockers=[];
  if(!summary.artifact.ok)summary.blockers.push(`internal build unavailable: ${summary.artifact.reason}`);
  if(!summary.aggregate.ready)summary.blockers.push(`aggregate provenance unavailable: ${summary.aggregate.reason}`);
  if(!summary.aggregate.preI1.ok)summary.blockers.push(summary.aggregate.preI1.reason);
  if(summary.blockers.length&&!sourceDiagnostics){summary.fatal=summary.blockers[0];save(path.join(out,'summary.json'),summary);return summary;}
  if(sourceDiagnostics)summary.diagnosticLimitation='Runs source tree with locally supplied assets; does not certify refused artifact, asset provenance, aggregate or pre-I1 parity.';
  save(path.join(out,'summary.json'),summary);
  const helper='/opt/box/game-shot.mjs';if(!fs.existsSync(helper)){summary.fatal='installed game-shot helper unavailable';save(path.join(out,'summary.json'),summary);return summary;}
  const existing=processRows().filter(row=>/^(?:chromium|chrome)$/.test(row.command));
  if(existing.length){summary.fatal='i1_smoke_previous_chromium_alive';summary.remainingChromium=existing;save(path.join(out,'summary.json'),summary);return summary;}
  const reserve=net.createServer();await new Promise(resolve=>reserve.listen(0,'127.0.0.1',resolve));const port=reserve.address().port;await new Promise(resolve=>reserve.close(resolve));
  const bridge=path.join(out,'game-shot-extension.mjs');
  fs.writeFileSync(bridge,`import {chromium as real} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
import {runI1BrowserProtocol} from ${JSON.stringify(import.meta.url)};
export const chromium={...real,launch:async options=>{
 const browser=await real.launch({...options,args:[...options.args,'--remote-debugging-port=${port}']});
 const fs=await import('node:fs');const file=${JSON.stringify(path.join(out,'summary.json'))};
 const status=JSON.parse(fs.readFileSync(file,'utf8'));status.chromiumLaunches=1;status.chromium=browser.version();fs.writeFileSync(file,JSON.stringify(status,null,2)+'\\n');
 const newContext=browser.newContext.bind(browser);let first=true;
 browser.newContext=async options=>{const context=await newContext(options);if(!first)return context;first=false;
 const newPage=context.newPage.bind(context);context.newPage=async()=>{const page=await newPage();const screenshot=page.screenshot.bind(page);let observed=false;
 page.screenshot=async options=>{const result=await screenshot(options);if(!observed&&options.path?.endsWith('/owner/01.png')){observed=true;page.screenshot=screenshot;
 await runI1BrowserProtocol(browser,page,'http://127.0.0.1:${port}',${JSON.stringify({base,internal:sourceDiagnostics?base:internal,out,sourceDiagnostics})});}return result;};return page;};return context;};return browser;
}};
`);
  save(path.join(out,'helper-provenance.json'),{path:helper,sha256:sha256(fs.readFileSync(helper)),runnerSha256:sha256(fs.readFileSync(fileURLToPath(import.meta.url))),i1cLoaderSha256:sha256(fs.readFileSync(new URL('./i1_cdp_loader.mjs',import.meta.url)))});
  let childResult;
  try{
    childResult=await runI1SmokeChild(process.execPath,[helper,'--root',base,'--out',out,'--name','owner','--path','/index.html?quality=lite&v2=0&aq=0&labels=0&time=10:00&timefreeze=1',
      '--w','640','--h','360','--shots','1','--frames','0','--title-shot','off','--settle-s','20','--timeout-s','3500'],
      {log:path.join(out,'game-shot.log'),timeoutMs:3550000,env:{PW_PATH:bridge},signal:options.signal});
  }catch(error){childResult={code:null,error:error.message};}
  const result=readJson(path.join(out,'summary.json'));result.helper=childResult;result.pass&&=childResult.code===0;save(path.join(out,'summary.json'),result);return result;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const a=args();const summary=await runI1Smoke(a);console.log(JSON.stringify({pass:summary.pass,chromiumLaunches:summary.chromiumLaunches,fatal:summary.fatal??null,out:summary.out},null,2));process.exitCode=summary.pass?0:1;
}

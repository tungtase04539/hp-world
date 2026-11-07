/** Local I1 evidence runner. Failed gates remain failures; no source fallback
 * can stand in for a refused internal artifact or absent host merge history. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {assertI1EvidenceOut} from '../v2/internal_build.mjs';
import {startI1InternalServe} from '../v2/internal_serve.mjs';
import {startI1Internal} from '../../server/scripts/i1_internal.mjs';
import {offGraph,checkOffIsolation,OFF_GRAPH_ALLOWED_EDITS} from './i1_offgraph.mjs';
import {installI1Census,captureI1Network,captureI1Projection,captureI1CDP,
  compareI1Off,compareI1OffNoise,corroborateI1Gates} from './i1_offparity.mjs';
import {openGame} from './i1_cdp_loader.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const hash=value=>createHash('sha256').update(value).digest('hex');
const save=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2));
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',timeout:30000,maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']}).trim();
const safePath=file=>typeof file==='string'&&!/[\\\0\r\n]/.test(file)&&!path.isAbsolute(file)&&file.split('/').every(p=>p&&p!=='.'&&p!=='..');
const apps=['jobs4','shop4','fleet','house','so','album','rep','origin','npc-contacts'];

export function inspectI1FileProvenance(file){
  try{
    const text=fs.readFileSync(file,'utf8'),metadata=JSON.parse(fs.readFileSync(path.join(path.dirname(file),'I1_FILES.json'),'utf8'));
    const files=text.trim().split(/\r?\n/).filter(Boolean);
    const ok=metadata.status==='READY'&&/^[a-f0-9]{40}$/.test(metadata.i1Pre??'')&&
      ['I1a','I1b','I1c','I1d','I1f'].every(tag=>metadata.tags?.includes(tag))&&
      !text.includes('PENDING')&&files.includes('js/v2/registry.js')&&files.every(safePath)&&new Set(files).size===files.length;
    return {ok,files,i1Pre:metadata.i1Pre??null,metadata,textSha256:hash(text)};
  }catch{return {ok:false,files:[],i1Pre:null};}
}

export function inspectI1InternalOutput(internal){
  try{
    const receipt=JSON.parse(fs.readFileSync(internal+'.build.json','utf8')),errors=[];
    if(receipt.ok!==true||receipt.internalOnly!==true||path.resolve(receipt.out)!==path.resolve(internal)||
      !/^[a-f0-9]{40}$/.test(receipt.sha??'')||receipt.errors?.length||!Array.isArray(receipt.files))throw Error('invalid_receipt');
    const actual=[];
    const walk=(dir,prefix='')=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const file=prefix+entry.name;if(entry.isDirectory())walk(path.join(dir,entry.name),file+'/');
      else if(entry.isFile())actual.push(file);else errors.push('not_regular:'+file);
    }};walk(internal);
    const expected=new Set();
    for(const row of receipt.files){
      if(!safePath(row.path)||expected.has(row.path)){errors.push('path:'+row.path);continue;}expected.add(row.path);
      const bytes=fs.readFileSync(path.join(internal,row.path));
      if(bytes.length!==row.bytes||hash(bytes)!==row.sha256)errors.push('bytes:'+row.path);
    }
    for(const file of actual)if(!expected.has(file))errors.push('extra:'+file);
    if(!expected.has('index.html'))errors.push('entry_missing');
    return {ok:errors.length===0,receipt,errors};
  }catch(error){return {ok:false,errors:[error.code??error.message]};}
}

async function command(args,{out,cwd=root,timeoutMs=900000,children}){
  const fd=fs.openSync(out,'wx'),child=spawn(process.execPath,args,{cwd,stdio:['ignore',fd,fd],detached:true});
  children.add(child);let escalation;
  const kill=signal=>{try{process.kill(-child.pid,signal);}catch{}};
  const timer=setTimeout(()=>{kill('SIGTERM');escalation=setTimeout(()=>kill('SIGKILL'),5000);},timeoutMs);
  try{return await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>resolve({code,signal}));});}
  finally{clearTimeout(timer);clearTimeout(escalation);children.delete(child);fs.closeSync(fd);kill('SIGKILL');}
}

async function gameContext(page,v2){
  await page.evaluate(async()=>{
    const {on}=await import('/js/gamehooks.js');
    await new Promise(resolve=>{const off=on('frame',(_dt,_time,game)=>{window.__i1QAGame=game;off();resolve();});});
  });
  if(v2){
    await page.waitForFunction(()=>typeof window.__i1QAGame?.v2?.whenV2Ready==='function',null,{timeout:180000});
    return page.evaluate(async()=>{
      const game=window.__i1QAGame;
      try{
        const client=await game.v2.whenV2Ready(game);
        return {ok:client.enabled,online:game.net.online,sameJobs:client.jobs===game.jobs4,
          sameStore:!client.solo||client.solo.store===game.npc80Options.store&&client.solo.store===game.soOptions.store,
          features:game.v2.init(game).features(),current:client.current()};
      }catch(error){return {ok:false,error:error.message};}
    });
  }
  return {ok:true};
}

async function inspectApps(page,dir){
  const results=[];
  for(const id of apps){
    const row={id,ok:false};results.push(row);
    try{
      await page.evaluate(async id=>(await import('/js/phone/registry.js')).openPhone(id),id);
      const view=page.locator('.i1-phone[data-app="'+id+'"]');await view.waitFor({state:'visible',timeout:60000});
      await page.waitForFunction(id=>{
        const root=document.querySelector('.i1-phone[data-app="'+id+'"]');
        return root&&!root.querySelector('[data-component="SkeletonRows"]');
      },id,{timeout:90000});
      // Exercise existing refresh/filter/detail controls only. A screen or a
      // refused click is never counted as an economic settlement below.
      const refresh=view.getByRole('button',{name:/^(Tải lại|Reload|Refresh)$/}).first();
      const detail=view.locator('.so16-entry,.so16-album-tile').first();
      if(await refresh.count()&&await refresh.isEnabled()){await refresh.click();row.action='refresh';}
      else if(await detail.count()){await detail.click();row.action='open-detail';}
      else if(id==='origin')row.action='inspect-chosen-origin';
      else row.action='no-action-available';
      row.errors=await view.locator('[data-error]').evaluateAll(nodes=>nodes.map(node=>node.dataset.error));
      row.ok=row.errors.length===0&&row.action!=='no-action-available';
    }catch(error){row.error=error.message;}
    await page.screenshot({path:path.join(dir,'app-'+id+'.png'),timeout:180000});
    await page.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
    save(path.join(dir,'apps.json'),results);
  }
  return results;
}

/** One browser owner, fresh sequential contexts. The I1c loader alone supplies
 * openGame and redirects unchanged diag/tour; no alternative parity engine. */
async function liveSmoke(summary,{base,internal,out},flush){
  let chrome,browser,gameServer,profile;const servers=[],children=new Set();let stopping=false;
  const kill=()=>{stopping=true;for(const p of [...children,...(chrome?[chrome]:[])])try{process.kill(-p.pid,'SIGTERM');}catch{}};
  process.once('SIGTERM',kill);process.once('SIGINT',kill);
  try{
    for(const dir of [base,root,internal])servers.push(await startI1InternalServe({root:dir}));
    profile=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-chrome-'));
    const fd=fs.openSync(path.join(out,'chromium.log'),'wx');
    chrome=spawn(process.env.CHROME_PATH??'/usr/bin/chromium',['--headless','--no-sandbox','--disable-dev-shm-usage',
      '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update',
      '--no-first-run','--disable-sync','--mute-audio','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],
    {stdio:['ignore',fd,fd],detached:true});fs.closeSync(fd);summary.chromiumLaunches++;flush();
    let endpoint;
    for(let n=0;n<200&&!endpoint&&!stopping;n++){
      try{const [port,suffix]=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').trim().split('\n');endpoint='ws://127.0.0.1:'+port+suffix;}
      catch{await new Promise(resolve=>setTimeout(resolve,100));}
    }
    if(!endpoint)throw Error('i1_chromium_unavailable');
    const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser=await chromium.connectOverCDP(endpoint);summary.chromium=browser.version();
    const modes=[{name:'base-off',server:0},{name:'base-off-repeat',server:0},{name:'public-off',server:1},
      {name:'internal-explicit-off',server:2},{name:'internal-v2-solo',server:2,v2:true},
      {name:'internal-v2-solo-retained',server:2,v2:true,retained:true},{name:'internal-v2-online',server:2,v2:true,online:true}];
    let savedSolo={};
    for(const mode of modes){
      if(stopping)throw Error('i1_smoke_interrupted');
      const dir=path.join(out,mode.name);fs.mkdirSync(dir);
      const row={name:mode.name,errors:[],requestsFailed:[],httpErrors:[],apps:[],pass:false};summary.stages.push(row);flush();
      const baseURL=servers[mode.server].url+'/',context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
      let page,adapter,network,cdp;
      try{
        const storage=mode.retained?savedSolo:{};
        if(mode.online){
          gameServer=await startI1Internal({v2:1});summary.server=gameServer.info;
          const credentials=await gameServer.credentials();
          storage['hp3d.mp.v1']=JSON.stringify({[gameServer.info.game]:{refreshToken:credentials.refreshToken,account:credentials.account}});
        }
        await installI1Census(context,{initialStorage:storage});page=await context.newPage();
        // The existing helpers retain raw WS payloads. Online credentials and
        // ticket frames stay in RAM; only off-mode raw wire evidence is saved.
        if(!mode.online){network=captureI1Network(page,baseURL);cdp=await captureI1CDP(page,baseURL);}
        page.on('pageerror',error=>row.errors.push(error.message));
        page.on('requestfailed',request=>row.requestsFailed.push({path:new URL(request.url()).pathname,error:request.failure()?.errorText}));
        page.on('response',response=>{if(response.status()>=400)row.httpErrors.push({path:new URL(response.url()).pathname,status:response.status()});});
        const query=new URLSearchParams({quality:'lite',qa:'1',aq:'0',labels:'0',time:'10:00',timefreeze:'1',weather:'clear',v2:mode.v2?'1':'0'});
        if(mode.online)query.set('server',gameServer.info.ws);
        await page.goto(baseURL+'index.html?'+query,{waitUntil:'domcontentloaded',timeout:300000});
        if(mode.online){
          await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
          await page.locator('#appearanceChoice button[data-gender="male"]').click();await page.locator('#startBtn').click();
          await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
        }
        adapter=await openGame({quality:'lite',start:!mode.online},{root,endpoint,baseURL,out:dir,viewport:{width:640,height:360}});
        row.readiness=await gameContext(page,mode.v2);if(!row.readiness.ok)throw Error(row.readiness.error??'i1_client_not_ready');
        await page.evaluate(()=>{window.__hp.pinQuality(true);window.__hp.weather?.force?.('clear',true);});
        await page.screenshot({path:path.join(dir,'before-later.png'),timeout:180000});
        const later=page.locator('[data-coach="resident.later"]');
        row.later=await later.count()>0&&await later.isVisible();if(row.later)await later.click();
        await page.screenshot({path:path.join(dir,'after-later.png'),timeout:180000});
        row.snapshot=await captureI1Projection(page);row.projectionSha256=hash(JSON.stringify(row.snapshot.projection));
        row.producers=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,npc80:__i1QAGame.npc80?.snapshot?.().stats,
          buses:__hp.v2transit?.buses?.(),glb:__hp.assetFetchLog?.(),roots:__hp.scene.children.filter(o=>/v2|transit/i.test(o.name)).map(o=>o.name)}));
        if(mode.v2){
          row.apps=await inspectApps(page,dir);
          row.authority=await page.evaluate(async()=>{
            const client=__i1QAGame.i1Client;
            if(client.solo)return {mode:'solo',jobs:client.jobs.state(),ledger:client.solo.wallet.history(1000)};
            const state={mode:'online'};
            for(const resource of ['jobs4','fleet','shop4','services','cups','talents'])state[resource]=await client.ports.request({path:'/v1/'+resource});
            return state;
          });
          // Report actual completed rows; refreshes and empty ledgers cannot
          // satisfy the four-family, service, cost or collection acceptance.
          const tasks=row.authority.jobs?.tasks??row.authority.jobs4?.data?.tasks??[];
          row.completedShifts=tasks.filter(task=>task.status==='done'&&task.result?.valid===true&&task.result.money>0).map(task=>({jobId:task.jobId,taskId:task.taskId,result:task.result}));
          if(!mode.online)savedSolo=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>key!=='hp3d.mp.v1')));
        }
        if(mode.online){
          const loader=path.join(dir,'cdp-loader.mjs');
          const configuration={root,endpoint,baseURL,out:dir,snapshotDir:path.join(dir,'viewpoints'),viewport:{width:640,height:360}};
          // This file only configures I1c's exact resolve/initialize exports.
          fs.writeFileSync(loader,'import {initialize,resolve} from '+JSON.stringify(new URL('./i1_cdp_loader.mjs',import.meta.url).href)+';\ninitialize('+JSON.stringify(configuration)+');\nexport {resolve};\n');
          row.diag=await command(['--loader',loader,'tools/diag.mjs','--quality','lite','--software'],{out:path.join(dir,'diag.log'),timeoutMs:900000,children});flush();
          row.tour=await command(['--loader',loader,'tools/tour.mjs','--quality','lite','--out',path.join(out,'tour')],{out:path.join(dir,'tour.log'),timeoutMs:1800000,children});
        }
        row.pass=!row.errors.length&&!row.requestsFailed.length&&!row.httpErrors.length&&(!mode.v2||row.apps.length===apps.length&&row.apps.every(app=>app.ok));
      }catch(error){row.fatal=error.message;}
      finally{
        if(network){row.network=await network.snapshot();row.protocolSha256=hash(JSON.stringify({requests:row.network.requests,frames:row.network.frames}));row.gates=corroborateI1Gates(row.network.fetched);}
        if(cdp){save(path.join(dir,'cdp.json'),cdp.snapshot());await cdp.cdp.detach().catch(()=>{});}
        await adapter?.close();save(path.join(dir,'result.json'),row);flush();await context.close();
      }
    }
    const [first,repeat,candidate]=summary.stages;
    if([first,repeat,candidate].every(row=>row.network&&row.snapshot)){
      summary.off=compareI1Off(first,candidate,{allowedResponseChanges:[]});summary.offNoise=compareI1OffNoise(first,repeat,candidate);
    }
    // A partial live probe must never certify the complete I1e action matrix.
    summary.remaining=['four honest family settlements','rental and fuel receipts','shared till collection',
      'needs and home cost receipt','NPC relationship action','fish and food confirmation in Sổ',
      'boards/cups/talent action','online reconnect','R3 pre-I1 public missing-content behaviour',
      'per-tier inventory and tour comparison','human inspection of every tour image'];
  }finally{
    await gameServer?.close();await browser?.close().catch(()=>{});kill();
    for(const p of [...children,...(chrome?[chrome]:[])])try{process.kill(-p.pid,'SIGKILL');}catch{}
    for(const server of servers)await server.close();if(profile)fs.rmSync(profile,{recursive:true,force:true});
    process.off('SIGTERM',kill);process.off('SIGINT',kill);flush();
  }
}

export async function runI1Smoke(options={}){
  const out=assertI1EvidenceOut(options.out);fs.mkdirSync(out,{recursive:true});
  const {base='/work/base-I1e',internal,i1Files='/work/attach/I1e-in/I1_FILES.txt'}=options;
  const summary={status:'BLOCKED',pass:false,base,internal:internal??null,startedAt:new Date().toISOString(),chromiumLaunches:0,
    blockers:[],stages:[],note:'CPU SwiftShader is functional evidence only. Raw heap bytes are informational.'};
  const flush=()=>save(path.join(out,'summary.json'),summary),block=(code,detail)=>summary.blockers.push({code,detail});flush();
  try{
    const provenance=inspectI1FileProvenance(i1Files);summary.provenance=provenance;
    if(!provenance.ok)block('i1_host_provenance_required','Host must refresh I1_FILES.txt/json from actual I1a/b/c/d/f merges and I1_PRE.');
    const inputDir=path.dirname(i1Files),copied=[];fs.mkdirSync(path.join(out,'inputs'));
    for(const name of ['DISPATCH.md','SHA256SUMS','CONTRACTS.json','allowlist.json','check.mjs','I1_FILES.txt','I1_FILES.json']){
      const file=path.join(inputDir,name);if(fs.existsSync(file)){const bytes=fs.readFileSync(file);fs.writeFileSync(path.join(out,'inputs',name),bytes);copied.push({name,sha256:hash(bytes)});}
    }
    summary.inputHashes=copied;
    const checker=path.join(inputDir,'check.mjs');
    if(fs.existsSync(checker)){
      try{fs.writeFileSync(path.join(out,'inputs.log'),execFileSync(process.execPath,[checker,'inputs',root],{timeout:120000}));}
      catch(error){fs.writeFileSync(path.join(out,'inputs.log'),error.stdout??Buffer.from(error.message));block('i1_inputs_failed','See inputs.log.');}
    }else block('i1_input_checker_required','Missing attached check.mjs.');
    summary.build=internal?inspectI1InternalOutput(internal):{ok:false};
    if(!summary.build.ok)block('i1_internal_build_required','A validated fresh internal artifact and matching .build.json receipt are required.');
    if(!fs.existsSync(path.join(base,'index.html')))block('i1_base_required',base);
    if(provenance.ok){
      try{git('cat-file','-e',provenance.i1Pre+'^{commit}');}catch{block('i1_pre_history_missing',provenance.i1Pre);}
      const graph=offGraph(root),proof=checkOffIsolation(graph,provenance.files);
      summary.aggregate={...proof,allowed:OFF_GRAPH_ALLOWED_EDITS,intersection:graph.changedIntersection(provenance.files),missing:graph.missing};
      save(path.join(out,'offgraph.json'),graph);
      if(!proof.ok||proof.unknown.length||proof.unverifiedGuards.length||graph.missing.length)block('i1_offgraph_failed','See offgraph.json.');
    }
    if(summary.blockers.length)return summary;
    summary.status='RUNNING';flush();await liveSmoke(summary,{base,internal,out},flush);
    summary.status='PARTIAL';return summary;
  }catch(error){block('i1_smoke_error',error.message);summary.status='FAILED';return summary;}
  finally{flush();}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const {values}=parseArgs({options:{base:{type:'string'},internal:{type:'string'},out:{type:'string'},'i1-files':{type:'string'}},strict:true});
    const result=await runI1Smoke({base:values.base,internal:values.internal,out:values.out,i1Files:values['i1-files']});
    console.log(JSON.stringify({status:result.status,pass:result.pass,blockers:result.blockers,out:values.out}));process.exitCode=result.pass?0:1;
  }catch(error){console.error(error.message);process.exitCode=1;}
}

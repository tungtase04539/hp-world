import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {installI1Census,captureI1Network,captureI1Projection,compareI1Off,corroborateI1Gates,
  captureI1CDP,compareI1OffNoise,compareI1ProjectionNoise} from './i1_offparity.mjs';
import {offGraph,checkOffIsolation} from './i1_offgraph.mjs';
import {BUDGET,SHARES} from '../../js/gfx/budget.js';
import {openGame} from './i1_cdp_loader.mjs';

const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const get=(argv,key,fallback)=>{const i=argv.indexOf('--'+key);return i<0?fallback:argv[i+1];};
const save=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2));};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css',
  '.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm',
  '.woff2':'font/woff2','.woff':'font/woff','.ogg':'audio/ogg','.mp3':'audio/mpeg','.bin':'application/octet-stream'};

async function child(command,args,{cwd,out,timeoutMs=900000,env={}}){
  const fd=fs.openSync(out,'w'),start=Date.now();
  const processChild=spawn(command,args,{cwd,env:{...process.env,...env},stdio:['ignore',fd,fd],detached:true});
  const kill=()=>{try{process.kill(-processChild.pid,'SIGTERM');}catch{}};
  const timer=setTimeout(kill,timeoutMs);
  try{return await new Promise((resolve,reject)=>{
    processChild.once('error',reject);processChild.once('exit',(code,signal)=>resolve({code,signal,ms:Date.now()-start}));
  });}finally{clearTimeout(timer);fs.closeSync(fd);}
}

/** One CPU Chromium owner, fresh sequential contexts; unchanged diag/tour attach
 * through the exact launcher adapter. Suites must finish before invoking this. */
export async function runI1Boot(argv=process.argv.slice(2)){
  const base=path.resolve(get(argv,'base','/work/base-I1c')),out=path.resolve(get(argv,'out','/work/evidence/i1c/browser'));
  const attachedEndpoint=get(argv,'attach',null),attachedPid=Number(get(argv,'chrome-pid','0'));
  if(attachedEndpoint&&(!Number.isSafeInteger(attachedPid)||attachedPid<=0))throw Error('i1_attach_requires_owned_chrome_pid');
  const resume=argv.includes('--resume'),previous=resume?JSON.parse(fs.readFileSync(path.join(out,'summary.json'),'utf8')):null;
  if(resume&&(!attachedEndpoint||previous.base!==base||previous.root!==root||previous.chromiumPid!==attachedPid))throw Error('i1_resume_requires_same_browser_and_sources');
  fs.mkdirSync(out,{recursive:true});
  const summary={base,root,started:new Date().toISOString(),chromium:null,modes:[],off:null,gates:null,
    graph:null,pass:false,chromiumLaunches:attachedEndpoint?0:1,reusedOwnedBrowser:!!attachedEndpoint,
    note:'CPU SwiftShader: functional evidence only; no frame-time or GPU performance claim.'};
  if(previous){
    save(path.join(out,'summary-before-resume-'+Date.now()+'.json'),previous);
    summary.modes=previous.modes.filter(mode=>mode.network&&mode.snapshot);
    summary.started=previous.started;summary.resumes=[...(previous.resumes??[]),new Date().toISOString()];
    summary.priorAttempts=[...(previous.priorAttempts??[])];
    for(const mode of previous.modes.filter(mode=>!mode.network||!mode.snapshot)){
      const folder=path.join(out,mode.name),retained=mode.name+'-partial-'+Date.now();
      if(fs.existsSync(folder))fs.renameSync(folder,path.join(out,retained));
      summary.priorAttempts.push({...mode,retained});
    }
  }
  let activeRoot=base,publicLike=false,browser,chrome,server,watchdog;
  const profile=fs.mkdtempSync('/work/i1c-chrome-');
  const flush=()=>save(path.join(out,'summary.json'),summary);
  const finish=async()=>{
    clearTimeout(watchdog);await browser?.close().catch(()=>{});
    if(chrome){try{process.kill(-chrome.pid,'SIGTERM');}catch{}}
    await new Promise(resolve=>server?server.close(resolve):resolve());
    fs.rmSync(profile,{recursive:true,force:true});flush();
  };
  try{
    server=http.createServer((req,res)=>{
      let relative;try{relative=decodeURIComponent(new URL(req.url,'http://qa').pathname).replace(/^\/+/, '');}catch{res.writeHead(400).end();return;}
      if(publicLike&&relative.startsWith('content/v2/')){res.writeHead(404).end('404');return;}
      if(relative.includes('\0')||relative.split('/').includes('..')){res.writeHead(403).end();return;}
      const file=path.resolve(activeRoot,relative||'index.html');
      if(!file.startsWith(activeRoot+path.sep)){res.writeHead(403).end();return;}
      fs.stat(file,(error,stat)=>{
        if(error||!stat.isFile()){res.writeHead(404).end('404');return;}
        res.writeHead(200,{'content-type':mime[path.extname(file)]??'application/octet-stream','content-length':stat.size,'cache-control':'no-store'});
        if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
      });
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const port=server.address().port,baseURL='http://127.0.0.1:'+port+'/';
    let endpoint=attachedEndpoint;
    if(attachedEndpoint)chrome={pid:attachedPid};
    else {
      const chromeLog=fs.openSync(path.join(out,'chromium.log'),'w');
      chrome=spawn(process.env.CHROME_PATH??'/usr/bin/chromium',[
        '--headless','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',
        '--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--mute-audio',
        '--disable-features=Translate,MediaRouter,OptimizationHints','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank',
      ],{stdio:['ignore',chromeLog,chromeLog],detached:true});fs.closeSync(chromeLog);
    }
    summary.chromiumPid=chrome.pid;
    watchdog=setTimeout(()=>{try{process.kill(-chrome.pid,'SIGTERM');}catch{}},Number(get(argv,'timeout-ms','7000000')));
    for(let attempt=0;!endpoint&&attempt<200;attempt++){
      try{const [devPort,devPath]=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').trim().split('\n');endpoint='ws://127.0.0.1:'+devPort+devPath;break;}catch{}
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(!endpoint)throw Error('i1_chromium_cdp_unavailable');
    const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser=await chromium.connectOverCDP(endpoint);summary.chromium=browser.version();
    if(attachedEndpoint)for(const context of browser.contexts())if(context.pages().some(page=>page.url().includes('quality=lite')))await context.close();
    const modes=[
      {name:'base-off',root:base,v2:false,tour:true},
      {name:'final-off',root,v2:false,tour:true},
      {name:'final-v2-solo',root,v2:true,tour:true},
      {name:'base-off-control',root:base,v2:false,tour:true},
      {name:'base-public-v2',root:base,v2:true,publicLike:true},
      {name:'final-public-v2',root,v2:true,publicLike:true},
      ...[0,2,3].flatMap(tier=>[
        {name:'final-off-tier'+tier,root,v2:false,tier},
        {name:'final-v2-tier'+tier,root,v2:true,tier},
      ]),
    ];
    const modeFile=get(argv,'modes',null);
    if(modeFile)modes.splice(0,modes.length,...JSON.parse(fs.readFileSync(modeFile,'utf8')).map(mode=>({...mode,root:mode.base?base:root})));
    if(previous){
      // Retry requests are retained as evidence when consumed. Recover a
      // pending request across an ownership handoff, before optional tiers;
      // otherwise a completed primary attempt could hide its queued rerun.
      const known=new Set(modes.map(mode=>mode.name)),pendingRetries=[];
      for(const file of fs.readdirSync(out).filter(file=>/^retry-modes-\d+\.json$/.test(file))){
        for(const request of JSON.parse(fs.readFileSync(path.join(out,file),'utf8'))){
          if(!/^[a-z0-9-]+$/.test(request.name))throw Error('i1_invalid_retry_name');
          if(known.has(request.name))continue;
          known.add(request.name);pendingRetries.push({...request,root:request.base?base:root});
        }
      }
      modes.splice(3,0,...pendingRetries);
    }
    for(const mode of modes){
      if(previous&&summary.modes.some(row=>row.name===mode.name))continue;
      activeRoot=mode.root;publicLike=!!mode.publicLike;
      const modeOut=path.join(out,mode.name);fs.mkdirSync(modeOut,{recursive:true});
      const row={...mode,errors:[],warnings:[],httpErrors:[],readiness:null,diagnostics:null,tourResult:null};
      summary.modes.push(row);console.log('I1c browser start '+mode.name);flush();
      const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
      await installI1Census(context);
      const page=await context.newPage(),network=captureI1Network(page,baseURL),cdpNetwork=await captureI1CDP(page,baseURL);
      page.setDefaultTimeout(180000);
      page.on('pageerror',error=>row.errors.push(error.message));
      page.on('console',message=>{if(message.type()==='error')row.errors.push(message.text().slice(0,350));if(message.type()==='warning')row.warnings.push(message.text().slice(0,350));});
      page.on('response',response=>{if(response.status()>=400)row.httpErrors.push({path:new URL(response.url()).pathname,status:response.status()});});
      try{
        const query='index.html?quality=lite&qa=1&aq=0&labels=0&time=10:00&timefreeze=1&weather=clear'+
          (mode.v2?'&v2=1':'&v2=0')+(mode.tier===undefined?'':'&qaTier='+mode.tier)+(mode.static?'&perfstatic=1':'');
        await page.goto(baseURL+query,{waitUntil:'domcontentloaded',timeout:300000});
        await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:600000});
        await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
        row.entry=await page.evaluate(()=>{
          document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
          const ok=e=>e&&!e.disabled&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none';
          const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');
          if(ok(solo)){solo.click();return 'mpSolo';}if(ok(start)){start.click();return 'startBtn';}return 'unavailable';
        });
        await page.waitForFunction(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden'),null,{timeout:300000});
        await page.evaluate(async()=>{
          window.__hp.pinQuality(true);window.__hp.weather?.force?.('clear',true);
          const hooks=await import('/js/gamehooks.js');
          await new Promise(resolve=>{const off=hooks.on('frame',(_dt,_time,game)=>{window.__i1QAGame=game;off();resolve();});});
        });
        if(mode.v2){
          if(mode.root===root)await page.waitForFunction(()=>typeof window.__i1QAGame?.v2?.whenV2Ready==='function',null,{timeout:180000});
          row.readiness=await page.evaluate(async()=>{
            const game=window.__i1QAGame;
            if(!game.v2?.whenV2Ready)return {supported:false};
            try{
              const result=await game.v2.whenV2Ready(game);
              return {supported:true,ok:result.enabled,features:game.v2.init(game).features(),
                sameStore:result.solo?.store===game.npc80Options?.store&&result.solo?.store===game.soOptions?.store};
            }catch(error){return {supported:true,ok:false,error:error.message};}
          });
        }
        await page.waitForTimeout(20000);
        // Equal readiness for off/on: world workers and queued texture reveals
        // continue well after Start on SwiftShader. Retain that transient sample
        // too; do not compare a half-uploaded off world with a settled on world.
        row.beforeSettle=await page.evaluate(()=>({programs:window.__hp.renderer.info.programs.length,
          frame:window.__hp.renderer.info.render.frame,lmComplete:!!window.__hp.world.lmProc?.complete}));
        await page.evaluate(async()=>{const assets=await import('/js/assets.js');window.__i1QAAssetsBusy=assets.assetsBusy;});
        await page.waitForFunction(()=>window.__hp.world.lmProc?.complete&&!window.__i1QAAssetsBusy(),null,{timeout:600000});
        row.producers=await page.evaluate(()=>{
          const game=window.__i1QAGame,hp=window.__hp;
          return {tier:hp.tier,gpu:hp.gpu,npc80:game.npc80?.snapshot?.().stats,npcStatus:game.npc80?.snapshot?.().status,
            buses:hp.v2transit?.buses?.(),worldRoots:hp.scene.children.filter(o=>/v2|transit/i.test(o.name)).map(o=>({name:o.name,type:o.type})),
            soloFeatures:game.v2?.init?.(game)?.features?.(),glb:hp.assetFetchLog?.()};
        });
        if(mode.v2&&!mode.publicLike){
          const tables=row.producers.buses??[];
          row.producerChecks={busCount:tables.filter(row=>row.rendered).length,expectedBuses:row.producers.tier<=1?9:17,
            npcRows:row.producers.npc80?.data,expectedNpcRows:80};
        }
        await page.screenshot({path:path.join(modeOut,'before-later.png'),timeout:180000});
        row.later=await page.evaluate(()=>{
          const later=document.querySelector('[data-coach="resident.later"]');
          if(later){later.click();return true;}return false;
        });
        if(row.later)await page.screenshot({path:path.join(modeOut,'after-later.png'),timeout:180000});
        row.snapshot=await captureI1Projection(page);
        row.rafSources=await page.evaluate(()=>window.__i1QARafSources?.());
        row.programOwners=await page.evaluate(()=>{
          const hp=window.__hp,programs=new Map();
          hp.scene.traverse(object=>{
            for(const material of [object.material].flat().filter(Boolean)){
              const state=hp.renderer.properties.get(material);
              for(const program of state.programs?.values?.()??[]){
                if(!programs.has(program.id))programs.set(program.id,{id:program.id,key:program.cacheKey,materials:new Set(),objects:new Set()});
                const row=programs.get(program.id);row.materials.add(material.name||material.type);row.objects.add(object.name||object.type);
              }
            }
          });
          return [...programs.values()].map(row=>({...row,materials:[...row.materials],objects:[...row.objects]}));
        });
        if(mode.inspect){
          const inspection=await openGame({quality:'lite'},{root:mode.root,endpoint,baseURL,out:modeOut,viewport:{width:640,height:360}});
          await page.waitForTimeout(3000);
          row.hudCheck=await page.evaluate(()=>{
            const rect=selector=>{const node=document.querySelector(selector),r=node?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height,text:node.textContent}:null;};
            const needs=rect('.v2-needs'),objective=rect('#hud-objective');
            const overlap=!!needs&&!!objective&&needs.x<objective.x+objective.width&&needs.x+needs.width>objective.x&&
              needs.y<objective.y+objective.height&&needs.y+needs.height>objective.y;
            const g=window.__i1QAGame;
            return {needs,objective,overlap,position:{x:g.pState.pos.x,z:g.pState.pos.z},
              bikes:(g.world?.vehicleSpawns??[]).filter(v=>v.type==='bike'),geometryProvider:!!g.shop4Geometry};
          });
          await page.screenshot({path:path.join(modeOut,'hud-final.png'),timeout:180000});
          await inspection.close();
        }
        save(path.join(modeOut,'result.json'),row);flush();
        if(mode.tour){
          const configuration={root:mode.root,endpoint,baseURL,out:modeOut,snapshotDir:path.join(modeOut,'viewpoints'),viewport:{width:640,height:360}};
          const loader=pathToFileURL(path.join(root,'tools/qa/i1_cdp_loader.mjs')).href;
          const preload=path.join(modeOut,'register-loader.mjs');
          fs.writeFileSync(preload,"import {register} from 'node:module';\nregister("+JSON.stringify(loader)+",{data:"+JSON.stringify(configuration)+"});\n");
          row.diagnostics=await child(process.execPath,['--import',preload,'tools/diag.mjs','--port',String(port),'--quality','lite'],{
            cwd:mode.root,out:path.join(modeOut,'diag.log'),timeoutMs:180000});
          console.log('I1c diag '+mode.name+' '+row.diagnostics.code);flush();
          row.tourResult=await child(process.execPath,['--import',preload,'tools/tour.mjs','--port',String(port),'--quality','lite','--out',path.join(modeOut,'tour')],{
            cwd:mode.root,out:path.join(modeOut,'tour.log'),timeoutMs:900000});
          console.log('I1c tour '+mode.name+' '+row.tourResult.code);flush();
        }
        row.network=await network.snapshot();row.gates=corroborateI1Gates(row.network.fetched);
        row.cdpNetwork=cdpNetwork.snapshot();row.cdpGates=corroborateI1Gates(row.cdpNetwork.fetched);
        row.tableFetches=Object.fromEntries(row.network.requests.filter(request=>request.url.startsWith('/content/v2/')&&request.url.endsWith('.json'))
          .reduce((map,request)=>map.set(request.url,(map.get(request.url)??0)+1),new Map()));
        const profileName=({0:'T0',1:'T1',2:'T2',3:'T3'})[row.producers.tier];
        row.budget={profile:profileName,limits:BUDGET[profileName],shares:SHARES[profileName]??null,
          programs:row.snapshot.projection.programs,memory:row.snapshot.projection.memory,render:row.snapshot.projection.render,
          note:'Inventory only: software renderer calls/triangles are not GPU performance evidence.'};
        if(mode.name==='final-v2-solo'){
          await page.evaluate(()=>window.__i1QAGame.i1Client?.dispose());
          row.afterDispose=await captureI1Projection(page);
          row.afterDispose.readiness=await page.evaluate(async()=>{
            const game=window.__i1QAGame;
            try{await game.v2.whenV2Ready(game);return {rejected:false};}catch(error){return {rejected:true,error:error.message};}
          });
        }
      }catch(error){row.fatal=error.stack??String(error);console.log('I1c browser failure '+mode.name+': '+error.message);}
      finally{
        save(path.join(modeOut,'result.json'),row);await context.close();flush();
        // A failed candidate can be fixed while this same browser continues
        // the remaining modes. A QA request appends fresh contexts, retaining
        // every original result; it never starts a second Chromium session.
        const retries=path.join(out,'retry-modes.json');
        if(fs.existsSync(retries)){
          const requests=JSON.parse(fs.readFileSync(retries,'utf8'));
          fs.renameSync(retries,path.join(out,'retry-modes-'+summary.modes.length+'.json'));
          for(const request of requests){
            if(!/^[a-z0-9-]+$/.test(request.name)||modes.some(mode=>mode.name===request.name))throw Error('i1_invalid_retry_name');
            modes.push({...request,root:request.base?base:root});
          }
        }
      }
    }
    const baseOff=summary.modes.find(mode=>mode.name==='base-off'),finalOff=summary.modes.find(mode=>mode.name==='final-off');
    if(baseOff?.network&&finalOff?.network)summary.off=compareI1Off(baseOff,finalOff);
    const control=summary.modes.find(mode=>mode.name==='base-off-control');
    if(baseOff?.network&&control?.network)summary.baseControl=compareI1Off(baseOff,control);
    if(baseOff?.network&&control?.network&&finalOff?.network)summary.offNoise=compareI1OffNoise(baseOff,control,finalOff);
    const publicBase=summary.modes.find(mode=>mode.name==='base-public-v2'),publicFinal=summary.modes.find(mode=>mode.name==='final-public-v2');
    if(publicBase?.network&&publicFinal?.network)summary.publicMissingContent=compareI1Off(publicBase,publicFinal);
    const viewpoints=mode=>Object.fromEntries(fs.existsSync(path.join(out,mode,'viewpoints'))?fs.readdirSync(path.join(out,mode,'viewpoints')).map(file=>[file,JSON.parse(fs.readFileSync(path.join(out,mode,'viewpoints',file)))]):[]);
    const baseViews=viewpoints('base-off'),finalViews=viewpoints('final-off');
    summary.viewpoints=Object.keys(baseViews).map(name=>({name,ok:JSON.stringify(baseViews[name]?.projection)===JSON.stringify(finalViews[name]?.projection)}));
    const controlViews=viewpoints('base-off-control');
    summary.viewpointNoise=Object.keys(baseViews).map(name=>({name,...compareI1ProjectionNoise(baseViews[name]?.projection,
      controlViews[name]?.projection,finalViews[name]?.projection)}));
    summary.baseViewControl=Object.keys(baseViews).map(name=>({name,ok:JSON.stringify(baseViews[name]?.projection)===JSON.stringify(controlViews[name]?.projection)}));
    summary.gates=finalOff?.cdpGates;
    const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:20000});
    const baseline=git('rev-list','--max-parents=0','HEAD').trim();
    const changed=[...new Set((git('diff','--name-only',baseline)+'\n'+git('ls-files','--others','--exclude-standard')).trim().split('\n').filter(Boolean))];
    const graph=offGraph(root);summary.graph=checkOffIsolation(graph,changed);
    summary.tiers=[0,1,2,3].map(tier=>{
      const before=summary.modes.find(mode=>mode.name===(tier===1?'final-off':'final-off-tier'+tier));
      const after=summary.modes.find(mode=>mode.name===(tier===1?'final-v2-solo':'final-v2-tier'+tier));
      const a=before?.snapshot?.projection,b=after?.snapshot?.projection,profile=({0:'T0',1:'T1',2:'T2',3:'T3'})[tier];
      return {tier,profile,available:!!a&&!!b,delta:a&&b?{calls:b.render.calls-a.render.calls,triangles:b.render.triangles-a.render.triangles,
        programs:b.programs-a.programs,geometries:b.memory.geometries-a.memory.geometries,textures:b.memory.textures-a.memory.textures}:null,
        programLimit:BUDGET[profile].programsOverBase,
        programsOK:!!a&&!!b&&b.programs-a.programs<=BUDGET[profile].programsOverBase,
        overBudget:b?{calls:b.render.calls>BUDGET[profile].callsTotal,triangles:b.render.triangles>BUDGET[profile].trisTotal}:null,
        producerChecks:after?.producerChecks};
    });
    summary.pass=summary.off?.ok===true&&summary.viewpoints.length>0&&summary.viewpoints.every(v=>v.ok)&&summary.gates?.every(v=>v.ok)&&
      summary.graph.ok&&!summary.graph.unknown.length&&!summary.graph.unverifiedGuards.length&&summary.tiers.every(row=>row.programsOK)&&summary.modes.every(mode=>
        !mode.fatal&&!mode.errors.length&&(!mode.v2||mode.publicLike||mode.readiness?.ok===true)&&
        (!mode.producerChecks||mode.producerChecks.busCount===mode.producerChecks.expectedBuses&&mode.producerChecks.npcRows===mode.producerChecks.expectedNpcRows)&&
        (!mode.tableFetches||Object.values(mode.tableFetches).every(count=>count===1))&&
        (!mode.tour||mode.diagnostics?.code===0&&mode.tourResult?.code===0));
  }catch(error){summary.fatal=error.stack??String(error);}
  finally{await finish();}
  console.log(JSON.stringify({pass:summary.pass,modes:summary.modes.map(m=>({name:m.name,fatal:m.fatal,ready:m.readiness,errors:m.errors.length})),out}));
  return summary;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const summary=await runI1Boot();process.exitCode=summary.pass?0:1;
}

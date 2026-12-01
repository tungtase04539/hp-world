#!/usr/bin/env node
/** Real-clock, functional program evidence. One browser; sequential contexts.
 * Boot/drive copied from xb10_probe; that probe is neither imported nor edited. */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {programSourcesInit} from './xb10_programs.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
export function lateVerdict(input={}) {
  const {events,samples,windowMs}=input??{};
  const reasons=[];
  if(!Array.isArray(events))reasons.push('missing events');
  else if(events.length)reasons.push(`${events.length} program events`);
  if(!Number.isFinite(windowMs)||windowMs<60000)reasons.push('window shorter than 60000 ms');
  const valid=Array.isArray(samples)&&samples.length>=60&&samples.every(s=>s&&Number.isFinite(s.at)&&Number.isInteger(s.count)&&s.count>=0);
  if(!valid)reasons.push('missing/invalid samples or fewer than 60');
  else {
    if(samples.some((s,i)=>i&&s.at<=samples[i-1].at))reasons.push('samples are not strictly increasing');
    if(samples.at(-1).at-samples[0].at<60000)reasons.push('sample coverage shorter than 60000 ms');
    if(samples.some(s=>s.count!==samples[0].count))reasons.push('program count changed');
  }
  return {status:reasons.length?'FAIL':'PASS',pass:reasons.length===0,reasons};
}

/** Compare only completed, settled OFF captures; an absent capture is a failure. */
export function compareOff(base,final) {
  return ['T3','T1'].flatMap(profile=>[null,'0'].map(flag=>{
    const find=result=>result?.sessions?.find(s=>s.profile===profile&&s.flag===flag);
    const a=find(base),b=find(final),reasons=[];
    for(const [label,session] of [['base',a],['final',b]]){
      if(!session?.closed||session.error||session.pageerrors?.length||session.consoleErrors?.length||session.settle?.pass!==true||!session.rows?.off?.sourceSet?.length||session.rows.off.inert!==true)reasons.push(`${label} missing/error/unsettled/non-inert capture`);
    }
    const old=new Set(a?.rows?.off?.sourceSet??[]),next=new Set(b?.rows?.off?.sourceSet??[]);
    const baseOnly=[...old].filter(s=>!next.has(s)),finalOnly=[...next].filter(s=>!old.has(s));
    if(baseOnly.length||finalOnly.length)reasons.push('linked GLSL SHA sets differ');
    return {profile,flag,baseCount:old.size,finalCount:next.size,baseOnly,finalOnly,pass:reasons.length===0,reasons};
  }));
}

// Runs before game modules. WebGL is authoritative even if a program is both
// created and destroyed before the renderer becomes publicly available.
export function creationInit() {
  const state=window.__gbfxa={events:[],records:[],frames:0,marks:{},samples:[],errors:[]};
  const byGL=new WeakMap();let renderer,known=new Set();
  const frame=()=>renderer?.info.render.frame??window.__hp?.renderer?.info.render.frame??null;
  const identity=(record,p)=>{
    if(!record||!p)return;record.sources??=window.__xb10LinkedSources?.get(p.program)??null;
    Object.assign(record,{id:p.id,name:p.name??'',cacheKey:p.cacheKey??''});record.count??=renderer.info.programs.length;
  };
  const p=WebGL2RenderingContext.prototype,create=p.createProgram,link=p.linkProgram,remove=p.deleteProgram;
  p.createProgram=function(...args){
    const value=create.apply(this,args);if(!value)return value;
    const row={at:performance.now(),frame:frame(),id:null,name:null,cacheKey:null,phase:'create',count:null,owners:[]};
    byGL.set(value,row);state.events.push(row);state.records.push(row);return value;
  };
  p.linkProgram=function(program){
    const value=link.call(this,program),row=byGL.get(program);
    if(row)row.sources=window.__xb10LinkedSources?.get(program)??null;
    return value;
  };
  p.deleteProgram=function(program){
    const row=program&&byGL.get(program);
    if(row){const event={...row,at:performance.now(),frame:frame(),phase:'release',count:renderer?.info.programs.length??null};delete event.sources;state.events.push(event);}
    return remove.call(this,program);
  };
  state.observe=()=>{
    const r=window.__hp?.renderer;if(!r||renderer)return;
    renderer=r;const list=r.info.programs,push=list.push,pop=list.pop;
    known=new Set(list);for(const program of list)identity(byGL.get(program.program),program);
    list.push=function(...values){const result=push.apply(this,values);for(const program of values){identity(byGL.get(program.program),program);known.add(program);}return result;};
    list.pop=function(){const result=pop.call(this),current=new Set(this);for(const program of known)if(!current.has(program))identity(byGL.get(program.program),program);known=current;return result;};
    const draw=r.renderBufferDirect;
    r.renderBufferDirect=function(camera,scene,geometry,material,object,...rest){
      const value=draw.call(this,camera,scene,geometry,material,object,...rest);
      const program=r.properties.get(material).currentProgram,row=program&&byGL.get(program.program);
      if(row&&row.owners.length<24){identity(row,program);const owner={object:object.name,type:object.type,parent:object.parent?.name??null,path:[],material:material.name,materialType:material.type,side:material.side,transparent:material.transparent,instanced:!!object.isInstancedMesh,key:material.customProgramCacheKey()};for(let parent=object;parent&&owner.path.length<8;parent=parent.parent)owner.path.push(parent.name||parent.type);if(!row.owners.some(o=>o.object===owner.object&&o.material===owner.material&&o.type===owner.type))row.owners.push(owner);}
      return value;
    };
    state.off=__hp.hooks.on('rendered',()=>state.frames++);
  };
  state.inspect=()=>{
    state.observe();if(!renderer)return null;
    const list=renderer.info.programs,gl=renderer.getContext();
    for(const program of list){const row=byGL.get(program.program);identity(row,program);if(row&&!row.sources)row.sources=window.__xb10LinkedSources?.get(program.program)??{vertex:[gl.getShaderSource(program.vertexShader)],fragment:[gl.getShaderSource(program.fragmentShader)]};}
    return {at:performance.now(),count:list.length,frames:state.frames,renderFrame:frame(),eventIndex:state.events.length};
  };
  state.begin=name=>{const sample=state.inspect();if(!sample)throw Error('Renderer unavailable');state.marks[name]={at:sample.at,index:state.events.length};state.samples=[sample];state.timer=setInterval(()=>state.samples.push(state.inspect()),1000);return sample;};
  // Timer samples are real observations. A stalled main thread must earn the
  // missing samples later, never synthesize one for every elapsed second.
  state.coverage=()=>({samples:state.samples.length,coverageMs:state.samples.length?state.samples.at(-1).at-state.samples[0].at:0});
  state.finish=name=>{
    clearInterval(state.timer);state.samples.push(state.inspect());const mark=state.marks[name];
    const events=state.events.slice(mark.index),sources=events.filter(e=>e.phase==='create');
    return {startCount:state.samples[0].count,endCount:state.samples.at(-1).count,events,sources,samples:state.samples,windowMs:state.samples.at(-1).at-mark.at,frames:state.samples.at(-1).frames-state.samples[0].frames,
      runtimeEvents:__hp.gfx?.warmup?.journal?.events({sinceMs:mark.at})??null};
  };
}

// Source capture from parityProgramSources in xb10_probe.mjs: no exclusions,
// clocks or draw changes. programSourcesInit preserves detached linked shaders.
async function parityProgramSources(page) {
  const programs=await page.evaluate(()=>__hp.renderer.info.programs.map(p=>window.__xb10LinkedSources?.get(p.program)));
  if(!programs.length||programs.some(p=>!p?.vertex?.length||!p.fragment?.length||[...p.vertex,...p.fragment].some(s=>typeof s!=='string'||!s.length)))throw Error('Actual linked program GLSL unavailable');
  return [...new Map(programs.map(p=>{const source={vertex:p.vertex.slice().sort(),fragment:p.fragment.slice().sort()},sha256=hash(JSON.stringify(source));return [sha256,{sha256,...source}];})).values()].sort((a,b)=>a.sha256.localeCompare(b.sha256));
}
function summarizeEvent({sources,...event}) {
  return {...event,cacheKeySha256:typeof event.cacheKey==='string'?hash(event.cacheKey):null,
    sourceSha256:sources?hash(JSON.stringify({vertex:sources.vertex.slice().sort(),fragment:sources.fragment.slice().sort()})):null,
    type:event.owners?.map(o=>o.materialType).filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i)??[]};
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.css':'text/css','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav'};
async function staticServer(tree) {
  const aliases=[],missing=[];
  const server=http.createServer((req,res)=>{
    let rel;try{rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html';}catch{res.writeHead(400).end();return;}
    if(rel.includes('\0')||rel.includes('\\')||rel.split('/').includes('..')){res.writeHead(403).end();return;}
    let file=path.resolve(tree,rel);
    if(!file.startsWith(tree+path.sep)){res.writeHead(403).end();return;}
    if(!fs.existsSync(file)&&rel.startsWith('assets/')){const lite=path.join(tree,'assets_lite',rel.slice(7));if(fs.existsSync(lite)){file=lite;if(!aliases.includes(rel))aliases.push(rel);}}
    let stat;try{stat=fs.statSync(file);if(!stat.isFile()||!fs.realpathSync(file).startsWith(tree+path.sep))throw Error('outside');}catch{if(!missing.includes(rel))missing.push(rel);res.writeHead(404,{'Content-Type':'text/plain'}).end('404');return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-store'});
    if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
  return {port:server.address().port,aliases,missing,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
async function settle(page,enabled,checkpoint,timeoutMs) {
  const start=Date.now(),samples=[];let previous=null,stable;
  while(Date.now()-start<timeoutMs){
    const state=await page.evaluate(()=>({sample:__gbfxa.inspect(),warm:!!__hp.gfx?.warmup,
      horizon:__hp.horizonCity?.stats()??null,horizonReady:!__hp.horizonCity||!!__hp.horizonCity.ready}));
    const sample=state.sample;if(sample)samples.push(sample);
    if(sample&&(!enabled||state.warm)&&state.horizonReady&&!state.horizon?.pending){
      if(sample.eventIndex!==previous){stable=sample;previous=sample.eventIndex;}
      if(sample.at-stable.at>=10000&&sample.frames-stable.frames>=60)return {pass:true,stableFrom:stable,settled:sample,elapsedMs:Date.now()-start,samples};
    }else {stable=null;previous=null;}
    checkpoint(state);await page.waitForTimeout(1000);
  }
  return {pass:false,error:'warm-up never settled',settled:samples.at(-1)??null,elapsedMs:Date.now()-start,samples};
}
async function boot(browser,server,profile,flag,session,save,settleMs) {
  const enabled=flag==='1',context=await browser.newContext({viewport:{width:320,height:180},deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(240000);
  page.on('crash',()=>{session.crashed=true;save();page.close().catch(()=>{});});
  page.on('pageerror',e=>{session.pageerrors.push(e.message);save();});
  page.on('console',m=>{if(m.type()==='error'){session.consoleErrors.push(m.text().slice(0,1000));save();}});
  page.on('response',r=>{const file=new URL(r.url()).pathname;if(r.status()>=400)session.httpErrors.push({path:file,status:r.status()});if(file.endsWith('.js')&&!session.moduleLoads.includes(file))session.moduleLoads.push(file);});
  page.on('requestfailed',r=>session.requestFailures.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText}));
  await context.addInitScript(seed=>{let state=seed>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};try{localStorage.setItem('hp3d.coach.enabled','false');}catch{}},314159);
  await context.addInitScript({content:`(${programSourcesInit.toString()})();(${creationInit.toString()})();`});
  const params=new URLSearchParams({qa:'1',server:'off',aq:'0',qaTier:String({T3:3,T2M:1,T1:1}[profile]),qaProfile:profile,time:'17:20',timefreeze:'1',weather:'clear',cityx:'1',assetsrc:'local'});
  if(flag!==null)params.set('gfx2',flag);
  session.url=`http://127.0.0.1:${server.port}/index.html?${params}`;session.flag=flag;save();
  try {
    console.log(`Boot ${profile} gfx2=${flag??'absent'}`);
    await page.goto(session.url,{waitUntil:'domcontentloaded',timeout:300000});
    session.phase='await-hp';save();
    await page.waitForFunction(()=>window.__hp?.teleport,null,{timeout:900000});
    session.phase='await-start';save();
    await page.evaluate(()=>__gbfxa.observe());
    await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000});
    await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const b=document.getElementById('mpSolo');if(b&&!b.disabled&&!b.classList.contains('hidden')&&getComputedStyle(b).display!=='none')b.click();else document.getElementById('startBtn')?.click();});
    await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:600000});
    session.phase='enter';save();
    await page.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/ui3/activity-overlay.js')).closeActivity();(await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();document.querySelector('[data-coach="resident.later"]')?.click();for(const id of ['hud','dialogue','prompt','toast','banner','touchControls','gpuWarn','minimap','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}const rt=__hp.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}__hp.pinQuality(true);if(__hp.gfx?.stats)__hp.gfx.stats.start();__hp.traffic?.setEnabled?.(true);});
    await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important} #minimap{display:none!important}'});
    session.device=await page.evaluate(async profile=>({tier:__hp.tier,gpu:__hp.gpu,profile:__hp.gfx?.profile??null,budget:(await import('/js/gfx/budget.js')).budgetFor(profile),inert:__hp.gfx?.warmup?.journal===undefined}),profile);
    if(!enabled&&!session.device.inert)throw Error('gfx2 off unexpectedly exposes program journal');
    session.phase='settle';save();session.settle=await settle(page,enabled,state=>{session.latest=state;save();},settleMs);session.phase='ready';save();
    return {page,context};
  } catch(error){await context.close().catch(()=>{});throw error;}
}
async function measure(page,name,views,checkpoint,windowMs) {
  const start=await page.evaluate(name=>__gbfxa.begin(name),name);let error,driveStart,stages=[];
  try {
    if(name==='drive'){
      // Mark is above: mount and teleport must be inside the measured window.
      await page.evaluate(()=>{window.__xb10CellRelease?.();__hp.aerialOff();const v=__hp.vehicles.find(v=>v.land);if(!v)throw Error('No land vehicle for combined drive');__hp.teleport(v.pos.x,v.pos.z,0,.25,12);__hp.mount(v);if(!__hp.pState.mounted)throw Error('Drive mount rejected');window.__gbfxaDriveFrames=0;window.__gbfxaDriveOff=__hp.hooks.on('rendered',()=>window.__gbfxaDriveFrames++);});
      await page.keyboard.down('ArrowUp');driveStart=Date.now();
      while(Date.now()-driveStart<windowMs){
        await page.waitForTimeout(1000);checkpoint(await page.evaluate(()=>__gbfxa.inspect()));
        const coverage=await page.evaluate(()=>__gbfxa.coverage());if(coverage.samples>=61&&coverage.coverageMs>=60000)break;
      }
    } else {
      for(let i=0;i<8;i++){
        const v=views[i*3%views.length],hour=[10,17+20/60,21,5.75][i%4],state=['clear','showers','thunderstorm','fog'][i%4];stages.push({view:v.id,hour,state});
        await page.evaluate(({v,hour,state})=>{const h=__hp;h.setTime(hour/24);h.weather.force(state,true);h.aerialOff();if(v.kind==='aerial')h.aerial(v.x,v.z,v.half||400,v.alt||1200);else if(v.kind==='pano')h.teleport(v.X,v.Z,-v.h*Math.PI/180,v.pitch??.02,.1);else h.teleport(v.x,v.z,v.yaw??0,v.pitch??.1,v.dist??8);},{v,hour,state});
        await page.waitForTimeout(7500);checkpoint(await page.evaluate(()=>__gbfxa.inspect()));
      }
      const began=Date.now();
      while(Date.now()-began<windowMs){
        const coverage=await page.evaluate(()=>__gbfxa.coverage());if(coverage.samples>=61&&coverage.coverageMs>=60000)break;
        await page.waitForTimeout(1000);checkpoint(await page.evaluate(()=>__gbfxa.inspect()));
      }
    }
  } catch(e){error=String(e.stack||e);}
  finally {if(name==='drive'){await page.keyboard.up('ArrowUp').catch(()=>{});await page.evaluate(()=>window.__gbfxaDriveOff?.()).catch(()=>{});}}
  const raw=await page.evaluate(name=>__gbfxa.finish(name),name),{sources,...row}=raw;
  row.events=raw.events.map(summarizeEvent);row.verdict=lateVerdict(row);row.start=start;row.stages=stages;
  if(error){row.error=error;row.verdict={status:'FAIL',pass:false,reasons:[...row.verdict.reasons,error]};}
  if(name==='drive'){row.driveElapsedMs=Date.now()-driveStart;row.driveFrames=await page.evaluate(()=>window.__gbfxaDriveFrames);}
  return {row,sources};
}
export async function runLate({tree='.',profiles='T3,T2M,T1',scenarios='drive,weather',out,settleMs=1800000,windowMs=900000,compareBase}={}) {
  tree=fs.realpathSync(path.resolve(tree));if(!out)throw Error('--out required');out=path.resolve(out);fs.mkdirSync(out,{recursive:true});
  profiles=profiles.split(',');scenarios=scenarios.split(',');
  if(profiles.some(p=>!['T3','T2M','T1'].includes(p))||scenarios.some(s=>!['drive','weather','off'].includes(s)))throw Error('Invalid profiles/scenarios');
  settleMs=Number(settleMs);windowMs=Number(windowMs);if(!Number.isFinite(settleMs)||settleMs<10000||!Number.isFinite(windowMs)||windowMs<60000)throw Error('Invalid settleMs/windowMs');
  const result={schema:'hp-gbfxa-late/2',tree,profiles,scenarios,settleMs,windowMs,startedAt:new Date().toISOString(),software:true,browserProcesses:0,sessions:[],closed:false};
  const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(result,null,2)+'\n');save();
  const views=JSON.parse(fs.readFileSync(path.join(tree,'tools/qa/views_std.json'))),server=await staticServer(tree);let browser;
  try {
    const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--disable-sync','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    result.browserProcesses=1;result.chromium=browser.version();save();
    for(const profile of profiles)for(const flag of [...(scenarios.some(s=>s!=='off')?['1']:[]),...(scenarios.includes('off')&&['T1','T3'].includes(profile)?[null,'0']:[])]){
      const session={profile,flag,pageerrors:[],consoleErrors:[],httpErrors:[],requestFailures:[],moduleLoads:[],rows:{},closed:false,phase:'boot'};result.sessions.push(session);save();
      let game;
      try {
        game=await boot(browser,server,profile,flag,session,save,settleMs);
        session.warmEntries=await game.page.evaluate(()=>__hp.gfx?.warmup?.list().map(e=>({id:e.id,targets:e.targets,profiles:e.profiles,name:e.material?.name,type:e.material?.type,key:e.material?.customProgramCacheKey?.()}))??null);
        if(flag==='1'){
          const startSources=await parityProgramSources(game.page);fs.writeFileSync(path.join(out,`${profile}-start.sources.json.gz`),gzipSync(JSON.stringify(startSources)));
          for(const name of scenarios.filter(s=>s!=='off')){
            session.phase=name;save();const {row,sources}=await measure(game.page,name,views,state=>{session.latest=state;save();},windowMs);session.rows[name]=row;
            if(!session.settle.pass){row.verdict={status:'FAIL',pass:false,reasons:[...row.verdict.reasons,session.settle.error]};row.diagnostic=true;}
            fs.writeFileSync(path.join(out,`${profile}-${name}.sources.json.gz`),gzipSync(JSON.stringify(sources)));
            fs.writeFileSync(path.join(out,`${profile}-${name}.json`),JSON.stringify(row,null,2)+'\n');
            console.log(JSON.stringify({profile,scenario:name,start:row.startCount,end:row.endCount,events:row.events.length,samples:row.samples.length,windowMs:row.windowMs,verdict:row.verdict}));save();
          }
          const endSources=await parityProgramSources(game.page);fs.writeFileSync(path.join(out,`${profile}-end.sources.json.gz`),gzipSync(JSON.stringify(endSources)));
        } else {
          const sources=await parityProgramSources(game.page),sourceSet=sources.map(p=>p.sha256);
          session.rows.off={startCount:session.settle.settled.count,endCount:session.settle.settled.count,events:[],samples:[],sourceSet,inert:session.device.inert,verdict:{status:'CAPTURED',pass:null,reasons:['compare final source SHA set with base']}};
          const label=`${profile}-off-${flag??'absent'}`;
          fs.writeFileSync(path.join(out,`${label}.sources.json.gz`),gzipSync(JSON.stringify(sources)));
          fs.writeFileSync(path.join(out,`${label}.json`),JSON.stringify(session.rows.off,null,2)+'\n');
        }
        const all=await game.page.evaluate(()=>__gbfxa.records);fs.writeFileSync(path.join(out,`${profile}-${flag??'off'}-all.sources.json.gz`),gzipSync(JSON.stringify(all)));
        session.bootEvents=await game.page.evaluate(()=>__gbfxa.events.map(({sources,...e})=>e));session.bootEvents=session.bootEvents.map(summarizeEvent);
        session.assetFetchLog=await game.page.evaluate(()=>__hp.assetFetchLog?.()??null);
      } catch(error){session.error=String(error.stack||error);console.error(session.error);}
      finally {if(game)await game.context.close();session.closed=true;save();}
    }
  }catch(error){result.fatal=String(error.stack||error);}
  finally {if(browser)await browser.close();await server.close();Object.assign(result,{aliases:server.aliases,missing:server.missing,closed:true,endedAt:new Date().toISOString()});save();}
  if(compareBase){result.offComparison=compareOff(JSON.parse(fs.readFileSync(path.join(compareBase,'summary.json'))),result);fs.writeFileSync(path.join(out,'off-comparison.json'),JSON.stringify(result.offComparison,null,2)+'\n');}
  result.pass=!result.fatal&&result.sessions.every(s=>!s.error&&s.pageerrors.length===0&&s.consoleErrors.length===0&&s.settle?.pass===true&&Object.values(s.rows).every(r=>r.verdict.status==='CAPTURED'||r.verdict.pass))&&(!result.offComparison||result.offComparison.every(r=>r.pass));save();return result;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const options={};for(let i=2;i<process.argv.length;i+=2){const key=process.argv[i].replace(/^--/,'');if(!['tree','profiles','scenarios','out','settleMs','windowMs','compareBase'].includes(key)||!process.argv[i+1])throw Error('Invalid option '+process.argv[i]);options[key]=process.argv[i+1];}
  runLate(options).then(result=>{console.log(JSON.stringify({pass:result.pass,fatal:result.fatal,closed:result.closed}));if(!result.pass)process.exitCode=1;}).catch(error=>{console.error(error);process.exitCode=1;});
}

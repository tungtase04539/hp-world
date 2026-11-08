import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {runI1SmokeChild} from './i1_boot_smoke.mjs';
import {openGame} from './i1_cdp_loader.mjs';
import {startI1InternalServe} from '../v2/internal_serve.mjs';
import {BUDGET,SHARES,evaluate} from '../../js/gfx/budget.js';

const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const save=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');};
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const note='CPU SwiftShader: not a GPU certificate. Times and draw counts are diagnostic observations, not a performance claim.';
const verdict=values=>values.some(value=>value===false)?'FAIL':values.some(value=>value==null)?'PARTIAL':'PASS';
function chromiumOwners(){
  return fs.readdirSync('/proc').filter(pid=>/^\d+$/.test(pid)).flatMap(pid=>{
    try{
      const comm=fs.readFileSync('/proc/'+pid+'/comm','utf8').trim();
      const fields=fs.readFileSync('/proc/'+pid+'/stat','utf8').split(') ')[1].split(' ');
      const command=fs.readFileSync('/proc/'+pid+'/cmdline','utf8');
      return /^(chromium|chrome)$/.test(comm)&&fields[0]!=='Z'&&!command.includes('--type=')?[{pid:Number(pid),parent:Number(fields[1])}]:[];
    }catch{return [];}
  });
}

/** Observe existing resources only: no material(), acquire(), prepare(), warm(),
 * producer constructor or shader patch is called by this probe. */
export async function captureI1hPage(page){
  return page.evaluate(async()=>{
    const hp=window.__hp,game=window.__i1QAGame,handle=game?.i1Materials;
    // Off captures must not introduce the otherwise gated integration graph.
    const {I1_MATERIAL_COVERAGE=[],installI1Materials}=handle?await import('/js/v2/integration/materials.js'):{};
    const {isActorMaterial}=await import('/js/gfx/actors/look.js');
    const snapshot=handle?.snapshot?.()??null,library=handle?.library??null;
    let sharedIdentity=null,samePromise=null,sharedError=null;
    // Only consult the singleton once a live handle already holds it. This
    // cannot create a library in off mode or conceal a failed installation.
    if(library)try{
      const {sharedMaterialLibrary}=await import('/js/gfx/materials/shared.js');
      const a=sharedMaterialLibrary({profile:snapshot.profile,renderer:hp.renderer});
      const b=sharedMaterialLibrary({profile:snapshot.profile,renderer:hp.renderer});
      samePromise=a===b;sharedIdentity=await a===library;
    }catch(error){sharedError=error.message;}
    const materials=new Map(),roots=[],meshes=[];
    hp.scene.traverse(object=>{
      if(['g15-street','v2transit'].includes(object.name))roots.push({id:object.id,uuid:object.uuid,name:object.name});
      if(!object.material)return;
      const ancestry=[];for(let parent=object;parent;parent=parent.parent)if(parent.name)ancestry.push(parent.name);
      const ids=[];
      for(const material of [object.material].flat().filter(Boolean)){
        ids.push(material.id);
        if(!materials.has(material.id))materials.set(material.id,{id:material.id,uuid:material.uuid,name:material.name,type:material.type,
          actorMaterial:isActorMaterial(material),cacheKey:material.customProgramCacheKey?.()??null,
          textures:Object.entries(material).filter(([,v])=>v?.isTexture).map(([slot,t])=>({slot,id:t.id,uuid:t.uuid,name:t.name})),objects:[]});
        materials.get(material.id).objects.push({id:object.id,name:object.name,ancestry});
      }
      meshes.push({id:object.id,name:object.name,ancestry,materialIds:ids,kind:object.geometry?.userData?.kind??null,
        borrowedBodyIdentity:object.geometry?.userData?.resources?.material?object.material===object.geometry.userData.resources.material:null});
    });
    const routes={installTransportVehicles:meshes.filter(row=>['ba_gac','small_truck','small_truck_thung_bat','small_truck_thung_lung','container_tractor','skeletal_trailer_40'].includes(row.kind)),
      createTransitMeshes:meshes.filter(row=>row.ancestry.includes('v2transit')),startWorldMeshes:meshes.filter(row=>row.ancestry.includes('g15-street'))};
    const constructorMaterials=I1_MATERIAL_COVERAGE.map(row=>({constructor:row.constructor,path:row.path,owner:row.owner,status:row.status,
      material:row.material??null,gap:row.gap,next:row.next,
      snapshotStatus:snapshot?.coverage.find(live=>live.constructor===row.constructor)?.status??null,
      observed:routes[row.constructor]??[],observationNote:routes[row.constructor]?.length?'live scene identities':'no published per-constructor live handle; no constructor invoked by QA'}));
    const programs=hp.renderer.info.programs.map(p=>({id:p.id,name:p.name,cacheKey:p.cacheKey}));
    const live=game?.i1Client,transit=hp.v2transit?.buses?.()??null;
    const assetLog=hp.assetFetchLog?.()??[];
    const stats=hp.gfx?.stats?.window?.(60000)??null;
    return {url:location.href,tier:hp.tier,gpu:hp.gpu,profile:hp.gfx?.profile??null,
      coverage:I1_MATERIAL_COVERAGE,snapshot,constructorMaterials,
      library:library?{identity:'page-session XB9 sharedMaterialLibrary',samePromise,sharedIdentity,
        diagnosticIdentity:hp.gfx?.mat?.stats===library.stats,profile:library.profile,info:library.info(),stats:library.stats()}:null,sharedError,
      materialIdentities:[...materials.values()],roots,
      instances:{sameHandle:handle&&snapshot?.availability!=='unavailable'?await installI1Materials(game)===handle:null,
        sameClientPromise:game?.v2?.whenV2Ready?game.v2.whenV2Ready(game)===game.v2.whenV2Ready(game):null,
        sameJobs:live?live.jobs===game.jobs4:null,
        sameSoloStore:live?.solo?live.solo.store===game.npc80Options?.store&&live.solo.store===game.soOptions?.store:null,
        npc:game?.npc80?.snapshot?.().stats??null,buses:transit?transit.filter(row=>row.rendered).length:null},
      renderer:{programs:programs.length,textures:hp.renderer.info.memory.textures,geometries:hp.renderer.info.memory.geometries,
        calls:hp.renderer.info.render.calls,triangles:hp.renderer.info.render.triangles,frame:hp.renderer.info.render.frame},
      programs,stats,completeFrame:hp.gfx?.stats?.sample?.()??null,warm:hp.gfx?.warmup?.snapshot?.()??null,
      census:window.__i1QACensus?.()??null,rafSources:window.__i1QARafSources?.()??[],
      heap:performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize,totalJSHeapSize:performance.memory.totalJSHeapSize}:null,
      assetErrors:[...new Map(assetLog.map(row=>[row.url,row])).values()].filter(row=>row.error).map(row=>({url:row.url,error:row.error}))};
  });
}

/** Counts are real, but software rendering cannot certify GPU/CPU budgets.
 * A missing sample/identity is explicitly incomplete, never a green zero. */
export function evaluateI1hGates(on,off,before){
  const profile=typeof on?.profile==='string'?on.profile:on?.profile?.id;
  if(!BUDGET[profile])return {status:'PARTIAL',reason:'installed GFX profile unavailable',note};
  const sample={...on.stats,programs:on.renderer.programs,programsBase:off?.renderer?.programs,
    gfx2TexMiB:on.library?.stats?.MiB,frameP95:null,cpuFrameP95:null,cpuRenderP95:null,gpuP95:null};
  // X0b's initial memory fields are zero until a scan finishes. Those are not
  // measured zero allocations and must not make a budget row pass.
  if(on.stats?.measuredAt==null||on.stats?.pending)for(const key of ['texMiB','geoMiB','rtMiB'])sample[key]=null;
  const budget=evaluate(profile,sample);
  const coverage=on.coverage??[],live=on.snapshot?.coverage??[];
  const count=name=>on.roots.filter(row=>row.name===name).length;
  const duplicates={singleHandle:on.instances.sameHandle,sameClientPromise:on.instances.sameClientPromise,
    sameJobs:on.instances.sameJobs,sameSoloStore:on.instances.sameSoloStore,
    streetRoot:count('g15-street')===1,transitRoot:count('v2transit')===1,
    sharedLibrary:on.library?on.library.sharedIdentity&&on.library.samePromise&&on.library.diagnosticIdentity:null,
    coverageIdentity:coverage.length===14&&live.length===14&&coverage.every(row=>live.some(r=>r.constructor===row.constructor&&r.status===row.status)),
    buses:on.instances.buses==null?null:on.instances.buses===(on.tier<=1?9:17),
    npcRows:on.instances.npc?.data==null?null:on.instances.npc.data===80};
  const old=new Set(before?.programs?.map(p=>p.cacheKey)??[]);
  const newPrograms=before?on.programs.filter(p=>!old.has(p.cacheKey)):null;
  const warmup={limit:BUDGET[profile].programsOverBase,newPrograms,
    reference:'snapshot after game entry; six observed frames, not exhaustive asset warm-up',
    pass:newPrograms?newPrograms.length<=BUDGET[profile].programsOverBase:null};
  const delta=off?Object.fromEntries(['programs','textures','geometries'].map(key=>[key,on.renderer[key]-off.renderer[key]])):null;
  if(delta)for(const [key,source]of [['callsP95','callsP95'],['trianglesP95','trisP95']]){
    const a=on.stats?.[source]?.total,b=off.stats?.[source]?.total;delta[key]=Number.isFinite(a)&&Number.isFinite(b)?a-b:null;
  }
  const resourceRows=budget.rows.filter(row=>!['frameMs','cpuFrameMs','cpuRenderMs','gpuMs'].includes(row.key)&&row.skipped!=='not-applicable');
  return {status:verdict([...Object.values(duplicates),warmup.pass,...resourceRows.map(row=>row.ok),on.stats?.n>0?true:null,off?true:null]),
    integrationStatus:verdict([...Object.values(duplicates),warmup.pass]),
    budgetObservationStatus:verdict(resourceRows.map(row=>row.ok)),
    profile,tier:on.tier,gpu:on.gpu,budget:BUDGET[profile],shares:SHARES[profile]??null,budgetEvaluation:budget,
    overShare:budget.shares.filter(row=>row.ok===false),duplicates,duplicateStatus:verdict(Object.values(duplicates)),warmup,delta,note,
    counterNote:'renderer.calls/triangles are the last renderer pass (often the compositor); stats/completeFrame contain full-frame split counters.',
    timings:{status:'PARTIAL',reason:'not a GPU certificate',raw:on.stats?{frameP95:on.stats.frameP95,cpuFrameP95:on.stats.cpuFrameP95,cpuRenderP95:on.stats.cpuRenderP95,gpuP95:on.stats.gpuP95}:null}};
}

/** Reapply the current evaluator to saved observations without a new browser. */
export function summarizeI1hCaptures(summary){
  const modes=summary.modes??[],primary=modes.find(row=>row.owner);
  summary.tiers=[0,1,2,3].map(tier=>{
    const on=modes.find(row=>row.tier===tier&&row.on),off=modes.find(row=>row.tier===tier&&!row.on);
    return on?.after?evaluateI1hGates(on.after,off?.after,on.before):{tier,status:'PARTIAL',reason:on?.fatal??'on capture unavailable',note};
  });
  summary.tourWarmup=primary?.afterTour?evaluateI1hGates(primary.afterTour,null,primary.before).warmup:null;
  summary.integrationStatus=verdict([...summary.tiers.map(row=>row.integrationStatus==='PASS'?true:row.integrationStatus==='FAIL'?false:null),summary.tourWarmup?.pass??null]);
  summary.coverage=primary?.after?.coverage??summary.coverage??[];
  summary.captureComplete=modes.length===8&&new Set(modes.map(row=>`${row.tier}:${row.on}`)).size===8&&modes.every(row=>row.after)&&summary.images?.length>0;
  summary.runtimeStatus=verdict(modes.map(row=>{
    const criticalRequests=(row.requestErrors??[]).some(r=>/\.(?:m?js|glb)(?:[?#]|$)/i.test(r.url)&&r.error!=='net::ERR_ABORTED');
    return row.fatal||row.readiness?.ok===false||row.readiness?.enabled!==row.on||(row.on&&!row.readiness?.current)||
      row.pageErrors?.length||row.consoleErrors?.length||row.httpErrors?.length||criticalRequests||row.after?.assetErrors?.length?false:row.after?true:null;
  }));
  summary.diagnosticsStatus=primary?.diagnostics?verdict([primary.diagnostics.diag.code===0,primary.diagnostics.tour.code===0]):'PARTIAL';
  summary.status='PARTIAL'; // The twelve unsupported seams remain open.
  summary.honesty='0 converted, 12 gaps, 2 on the XB7 kitMaterial route';
  return summary;
}

export function i1hExitCode(result){
  return result.captureComplete&&result.runtimeStatus==='PASS'&&result.diagnosticsStatus==='PASS'&&
    result.tourWarmup?.pass===true&&(!result.helper||result.helper.code===0)&&result.tiers.every(row=>row.status==='PASS')?0:1;
}

async function diagnostics({out,endpoint,baseURL}){
  const dir=path.join(out,'diagnostics');fs.mkdirSync(dir,{recursive:true});
  const config={root,endpoint,baseURL,out:dir,viewport:{width:640,height:360}};
  const launcher=path.join(dir,'launcher.mjs'),loader=path.join(dir,'loader.mjs');
  // Only the launcher is replaced. I1c owns entry/cleanUI; diag/tour assertions,
  // candidate selection, camera positions and waits remain byte-identical.
  fs.writeFileSync(launcher,`import fs from 'node:fs';
import {openGame as attach,args,defaultOut} from ${JSON.stringify(new URL('./i1_cdp_loader.mjs',import.meta.url).href)};
import {captureI1hPage} from ${JSON.stringify(import.meta.url)};
export {args,defaultOut};
export async function openGame(options){
 const g=await attach(options,${JSON.stringify(config)}),shot=g.pg.screenshot.bind(g.pg);
 g.pg.screenshot=async options=>{const result=await shot(options);fs.writeFileSync(options.path+'.materials.json',JSON.stringify(await captureI1hPage(g.pg)));return result;};
 return g;
}
`);
  fs.writeFileSync(loader,`export async function resolve(specifier,context,next){const r=await next(specifier,context);return r.url===${JSON.stringify(pathToFileURL(path.join(root,'tools/qa/launch.mjs')).href)}?{...r,url:${JSON.stringify(pathToFileURL(launcher).href)},shortCircuit:true}:r;}\n`);
  const run=(name,args,seconds)=>runI1SmokeChild('timeout',[String(seconds),process.execPath,'--loader',loader,...args],{
    cwd:root,log:path.join(dir,name+'.log'),timeoutMs:(seconds+10)*1000,env:{PW_PATH:'/usr/local/lib/node_modules/playwright-core/index.mjs'}});
  const diag=await run('diag',['tools/diag.mjs','--port',new URL(baseURL).port,'--quality','lite','--software'],180);
  save(path.join(dir,'diag-result.json'),diag);
  const tour=await run('tour',['tools/tour.mjs','--port',new URL(baseURL).port,'--quality','lite','--out',path.join(dir,'tour')],900);
  save(path.join(dir,'tour-result.json'),tour);
  return {diag,tour,sourceHashes:{diag:hash(path.join(root,'tools/diag.mjs')),tour:hash(path.join(root,'tools/tour.mjs'))}};
}

export async function runI1hBrowser(browser,page,endpoint,{out,resume=false,baseURL=new URL('/',page.url()).href}){
  const summary=read(path.join(out,'summary.json'));
  summary.modes??=[];summary.images??=[];summary.coverage??=[];summary.gaps??=[];
  summary.chromiumLaunches=1;summary.chromium=browser.version();
  const flush=()=>save(path.join(out,'summary.json'),summary);
  let current;
  const listeners={pageerror:e=>current?.pageErrors.push(e.message),console:m=>{if(m.type()==='error')current?.consoleErrors.push(m.text().slice(0,500));},
    requestfailed:r=>current?.requestErrors.push({url:r.url(),error:r.failure()?.errorText}),response:r=>{if(r.status()>=400)current?.httpErrors.push({url:r.url(),status:r.status()});}};
  for(const [event,fn]of Object.entries(listeners))page.on(event,fn);
  const modes=[{tier:1,on:true,owner:true},{tier:1,on:false},...[0,2,3].flatMap(tier=>[{tier,on:false},{tier,on:true}])];
  if(resume){
    summary.priorAttempts=[...(summary.priorAttempts??[]),...summary.modes.filter(row=>!row.after)];
    summary.modes=summary.modes.filter(row=>row.after);
  }
  try{
    for(const spec of modes){
      if(summary.modes.some(row=>row.tier===spec.tier&&row.on===spec.on))continue;
      current={...spec,name:`T${spec.tier}-${spec.on?'on':'off'}`,pageErrors:[],consoleErrors:[],requestErrors:[],httpErrors:[],samples:[]};
      const dir=path.join(out,current.name);fs.mkdirSync(dir,{recursive:true});summary.modes.push(current);flush();
      console.log('I1h browser '+current.name);
      let game;
      try{
        if(!spec.owner||resume){
          const query=new URLSearchParams({quality:'lite',qa:'1',qaTier:String(spec.tier),qaProfile:'T'+spec.tier,aq:'0',labels:'0',
            time:'10:00',timefreeze:'1',weather:'clear',v2:spec.on?'1':'0',gfx2:'materials,actors'});
          await page.goto(baseURL+'index.html?'+query,{waitUntil:'domcontentloaded',timeout:300000});
        }
        // The existing I1 picker can overflow a small box viewport without a
        // scroll container. Exercise its real DOM buttons before the adapter's
        // pointer-based flow; retain the layout limitation as evidence.
        await page.waitForFunction(()=>!!window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
        await page.evaluate(()=>{
          if(document.getElementById('titleScreen')?.classList.contains('hidden'))return;
          document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
          const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');
          if(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none')solo.click();else start?.click();
        });
        await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
        if(spec.on){
          await page.waitForFunction(()=>document.querySelector('.v2-origin-footer button')||document.querySelector('#v2-story-scene'),null,{timeout:30000})
            .catch(()=>{});
          current.originEntry=await page.evaluate(()=>{
            const button=document.querySelector('.v2-origin-footer button');if(!button)return {present:false};
            const rect=button.getBoundingClientRect().toJSON();button.click();return {present:true,rect,method:'existing DOM button.click()',overflow:rect.bottom>innerHeight};
          });
          await page.waitForFunction(()=>!document.querySelector('.v2-origin-layer'),null,{timeout:180000});
          await page.evaluate(()=>{const b=[...document.querySelectorAll('#v2-story-scene button')].find(b=>/^(Đóng|Close)$/.test(b.textContent.trim()));b?.click();});
        }
        game=await openGame({quality:'lite',extra:'&v2='+(spec.on?'1':'0')},{endpoint,baseURL,out:dir,
          chromium:{connectOverCDP:async()=>browser},viewport:{width:640,height:360}});
        await page.evaluate(async()=>{
          const hooks=await import('/js/gamehooks.js');await new Promise(resolve=>{const off=hooks.on('frame',(_dt,_time,game)=>{window.__i1QAGame=game;off();resolve();});});
        });
        current.readiness=await page.evaluate(async()=>{
          const game=window.__i1QAGame;
          if(!game.v2?.whenV2Ready)return {enabled:false,ok:true};
          try{const client=await game.v2.whenV2Ready(game);return {ok:true,enabled:client.enabled,current:client.current?.()??false};}
          catch(error){return {ok:false,error:error.message};}
        });
        await page.evaluate(()=>{window.__hp.pinQuality(true);window.__hp.weather?.force?.('clear',true);
          document.querySelector('[data-coach="resident.later"]')?.click();
          window.__hp.teleport(0,32,0,.16,20);window.__hp.gfx?.stats?.start?.({capacity:128});window.__hp.gfx?.stats?.split?.(true);});
        current.before=await captureI1hPage(page);save(path.join(dir,'before.json'),current.before);
        await page.waitForFunction(()=>window.__hp?.gfx?.stats?.window?.(60000)?.n>=6,null,{timeout:180000})
          .catch(error=>{current.statsGap=error.message;});
        current.after=await captureI1hPage(page);save(path.join(dir,'after.json'),current.after);
        const image=path.join(dir,'world.png');await page.screenshot({path:image,timeout:180000});
        summary.images.push({file:path.relative(out,image),sha256:hash(image),reviewed:false});flush();
        if(spec.owner){
          current.diagnostics=await diagnostics({out,endpoint,baseURL});
          const tour=path.join(out,'diagnostics/tour');
          if(fs.existsSync(tour))for(const file of fs.readdirSync(tour).filter(file=>file.endsWith('.png')).sort()){
            summary.images.push({file:path.relative(out,path.join(tour,file)),sha256:hash(path.join(tour,file)),reviewed:false});
          }
          current.afterTour=await captureI1hPage(page);save(path.join(dir,'after-tour.json'),current.afterTour);
        }
      }catch(error){current.fatal=error.stack??String(error);}
      finally{await game?.close();flush();}
    }
    summarizeI1hCaptures(summary);
  }catch(error){summary.fatal=error.stack??String(error);}
  finally{for(const [event,fn]of Object.entries(listeners))page.off(event,fn);summary.finishedAt=new Date().toISOString();flush();}
  return summary;
}

export async function runI1hMaterials({out='/work/evidence/i1h/browser'}={}){
  out=path.resolve(out);if(out===root||out.startsWith(root+path.sep))throw Error('i1h_evidence_must_be_outside_repo');
  if(fs.existsSync(path.join(out,'summary.json')))throw Error('i1h_evidence_exists: use a fresh directory or attach to the owned browser');
  fs.mkdirSync(out,{recursive:true});
  const summary={startedAt:new Date().toISOString(),root,out,chromiumLaunches:0,modes:[],images:[],tiers:[],note,status:'PARTIAL',
    honesty:'0 converted, 12 gaps, 2 on the XB7 kitMaterial route',coverage:[],gaps:[],captureComplete:false};
  // Read the exported inventory with the existing Node import map, not a
  // duplicated handwritten catalogue. This process never launches a browser.
  const data=execFileSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',
    "import {I1_MATERIAL_COVERAGE as rows} from './js/v2/integration/materials.js';process.stdout.write(JSON.stringify(rows));"],{cwd:root,encoding:'utf8',timeout:30000});
  summary.coverage=JSON.parse(data);summary.gaps=summary.coverage.filter(row=>row.status==='gap');
  save(path.join(out,'summary.json'),summary);
  const existing=chromiumOwners();
  if(existing.length){summary.gaps.push({owner:'I1h QA',gap:'i1h_previous_chromium_alive',processes:existing});save(path.join(out,'summary.json'),summary);return summary;}
  const helper='/opt/box/game-shot.mjs';
  save(path.join(out,'source-hashes.json'),Object.fromEntries([helper,path.join(root,'js/v2/integration/materials.js'),path.join(root,'js/v2/integration/boot.js'),
    path.join(root,'tools/diag.mjs'),path.join(root,'tools/tour.mjs'),path.join(root,'tools/qa/i1_cdp_loader.mjs')].map(file=>[file,fs.existsSync(file)?hash(file):null])));
  const reserve=net.createServer();await new Promise(resolve=>reserve.listen(0,'127.0.0.1',resolve));
  const port=reserve.address().port;await new Promise(resolve=>reserve.close(resolve));
  const bridge=path.join(out,'game-shot-extension.mjs');
  fs.writeFileSync(bridge,`import fs from 'node:fs';
import {chromium as real} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
import {runI1hBrowser} from ${JSON.stringify(import.meta.url)};
import {installI1Census} from ${JSON.stringify(new URL('./i1_offparity.mjs',import.meta.url).href)};
export const chromium={...real,launch:async options=>{
 const browser=await real.launch({...options,args:[...options.args,'--remote-debugging-port=${port}']});
 const file=${JSON.stringify(path.join(out,'summary.json'))},summary=JSON.parse(fs.readFileSync(file,'utf8'));
 summary.chromiumLaunches++;summary.chromium=browser.version();fs.writeFileSync(file,JSON.stringify(summary,null,2));
 const newContext=browser.newContext.bind(browser);let first=true;
 browser.newContext=async options=>{const context=await newContext(options);if(!first)return context;first=false;await installI1Census(context);
 const newPage=context.newPage.bind(context);let firstPage=true;context.newPage=async()=>{const page=await newPage();if(!firstPage)return page;firstPage=false;
 const shot=page.screenshot.bind(page);let invoked=false;
 page.screenshot=async options=>{const result=await shot(options);if(!invoked&&options.path?.endsWith('/owner/01.png')){invoked=true;page.screenshot=shot;
 await runI1hBrowser(browser,page,'http://127.0.0.1:${port}',${JSON.stringify({out})});}return result;};return page;};return context;};return browser;
}};
`);
  let result;
  try{
    result=await runI1SmokeChild(process.execPath,[helper,'--root',root,'--out',out,'--name','owner',
      '--path','/index.html?quality=lite&v2=1&gfx2=materials,actors&qaTier=1&qaProfile=T1&aq=0&labels=0&time=10:00&timefreeze=1&weather=clear',
      '--w','640','--h','360','--shots','1','--frames','0','--title-shot','off','--settle-s','20','--timeout-s','3500'],
      {cwd:root,log:path.join(out,'game-shot.log'),timeoutMs:3550000,env:{PW_PATH:bridge}});
  }catch(error){result={code:null,error:error.stack??String(error)};}
  const final=read(path.join(out,'summary.json'));final.helper=result;
  final.helperSummary=fs.existsSync(path.join(out,'owner/summary.json'))?read(path.join(out,'owner/summary.json')):null;
  if(!final.captureComplete)final.gaps.push({owner:'I1h QA',gap:final.helperSummary?.fatal??result.error??'browser protocol incomplete'});
  save(path.join(out,'summary.json'),final);return final;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const index=process.argv.indexOf('--out'),out=index>=0?process.argv[index+1]:'/work/evidence/i1h/browser';
  const attach=process.argv.indexOf('--attach');let result;
  if(attach>=0){
    const endpoint=process.argv[attach+1],{chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
    const browser=await chromium.connectOverCDP(endpoint,{timeout:120000}),page=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('/index.html?'));
    if(!page)throw Error('i1h_resume_owned_game_missing');
    const serve=await startI1InternalServe({root,defaultV2:false});
    try{result=await runI1hBrowser(browser,page,endpoint,{out,resume:true,baseURL:serve.url+'/'});}
    finally{await serve.close();}
  }else result=await runI1hMaterials({out});
  console.log(JSON.stringify({status:result.status,captureComplete:result.captureComplete,chromiumLaunches:result.chromiumLaunches,note,out:result.out}));
  process.exitCode=i1hExitCode(result);
  if(attach>=0)process.exit(process.exitCode); // CDP disconnect only; owner closes Chromium.
}

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {PW_URL} from '../../../../tools/qa/pw.mjs';
import {gpuChromeArgs} from '../../../../tools/qa/gpulock.mjs';
import {analyze} from './analyze.mjs';

const root=path.resolve(fileURLToPath(new URL('../../../../',import.meta.url)));
const argv=process.argv.slice(2),arg=(name,otherwise)=>{const i=argv.indexOf('--'+name);return i<0?otherwise:argv[i+1];};
const out=path.resolve(arg('out')),base=arg('base'),smoke=argv.includes('--smoke'),only=arg('only',null),finish=argv.includes('--finish'),baseRoot=path.join(out,'base'),input=path.join(out,'input/NXMb-in');
const outdoor=argv.includes('--outdoor'),owner=argv.includes('--owner');
if(!/^[a-f0-9]{40}$/.test(base)||fs.readFileSync(path.join(out,'BASE_SHA'),'utf8').trim()!==base)throw Error('immutable BASE_SHA mismatch');
fs.mkdirSync(path.join(out,'gpu'),{recursive:true});
const previous=argv.includes('--resume')?JSON.parse(fs.readFileSync(path.join(out,'gpu/results.json'),'utf8')):null;
if(previous&&previous.base!==base)throw Error('resume BASE mismatch');
const result=previous??{base,started:new Date().toISOString(),smoke,rows:[],comparisons:[],diag:[],problems:[],pass:false};
if(previous){(result.resumed??=[]).push({at:new Date().toISOString(),only,finish});result.problems=[];result.pass=false;delete result.finished;delete result.teardown;}
if(!outdoor)delete result.outdoorComparisons;
const batchFailures=[];
const output=path.join(out,smoke?'gpu/smoke.json':'gpu/results.json'),save=()=>fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
async function bounded(promise,label,ms=120000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' exceeded '+ms+' ms')),ms);})]);}finally{clearTimeout(timer);}}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.wasm':'application/wasm'};
async function serve(dir){
  const requests=[];
  const server=http.createServer((request,response)=>{
    const u=new URL(request.url,'http://localhost'),rel=decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname);
    response.once('finish',()=>requests.push({path:u.pathname,status:response.statusCode}));
    const file=rel.startsWith('/tests/v2/fixtures/nx55/')?path.join(root,rel.slice(1)):path.resolve(dir,'.'+rel);
    if(!file.startsWith(dir+path.sep)&&!file.startsWith(path.join(root,'tests/v2/fixtures/nx55')+path.sep))return response.writeHead(403).end();
    fs.stat(file,(error,stat)=>{if(error||!stat.isFile())return response.writeHead(404).end();response.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store','Content-Length':stat.size});if(request.method==='HEAD')response.end();else fs.createReadStream(file).pipe(response);});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {server,port:server.address().port,requests,close:async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}};
}
function putCapture(name,capture){
  for(const part of ['image','mask']){
    const data=capture[part];if(!data)continue;
    const stem=path.join(out,'gpu',name+'-'+part);
    const rgba=Buffer.from(data.rgba,'base64');fs.writeFileSync(stem+'.rgba',rgba);fs.writeFileSync(stem+'.png',Buffer.from(data.png,'base64'));
    capture[part]={width:data.width,height:data.height,rgba:name+'-'+part+'.rgba',png:name+'-'+part+'.png',sha256:hash(rgba)};
  }
  return capture;
}
async function diag(server,dir,label){
  const firstRequest=server.requests.length;
  const args=[path.join(input,'deadline.mjs'),'600',process.execPath,'tools/diag.mjs','--quality','lite','--port',String(server.port)],log=path.join(out,'gpu',label+'-diag.log'),fd=fs.openSync(log,'w');
  const child=spawn(process.execPath,args,{cwd:dir,env:{...process.env,TMPDIR:path.join(out,'tmp'),...(label==='base'?{GIT_DIR:path.join(out,'base-meta'),GIT_WORK_TREE:baseRoot,GIT_INDEX_FILE:path.join(out,'base-meta/index'),GIT_CONFIG_GLOBAL:'/dev/null'}:{})},stdio:['ignore',fd,fd]});
  const exit=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}));});fs.closeSync(fd);
  const text=fs.readFileSync(log,'utf8'),markerText='VẤN ĐỀ:\n',marker=text.indexOf(markerText),problems=marker>=0?text.slice(marker+markerText.length).trim().split('\n'):exit.code===0?[]:[text.slice(-2000)];
  result.diag.push({label,command:[process.execPath,...args],cwd:dir,...exit,problems,log,networkErrors:server.requests.slice(firstRequest).filter(r=>r.status>=400)});save();return problems;
}
// Run under gpulock.mjs run. The runner owns the sole parent lease; acquiring
// another child here would block launch.mjs's unchanged diagnostic re-entry.
let candidate,baseline,browser;
try{
  candidate=await serve(root);baseline=await serve(baseRoot);result.ports={candidate:candidate.port,base:baseline.port};save();
  const {chromium}=await import(PW_URL),variants=smoke?[{tier:1,flags:'materials',enabled:true,tree:'candidate'}]:[1,3].flatMap(tier=>['materials','1'].flatMap(flags=>[
    {tier,flags,enabled:true,tree:'candidate'},{tier,flags,enabled:false,tree:'candidate'},{tier,flags,enabled:true,tree:'base'},{tier,flags,enabled:false,tree:'base'}]));
  for(const variant of variants){
    const {tier,flags,enabled,tree}=variant,name=`${tree}-T${tier}-${flags}-${enabled?'shared':'local'}`;
    if(only&&!only.split(',').includes(name))continue;
    const prior=result.rows.findIndex(r=>r.name===name);if(argv.includes('--resume')&&!argv.includes('--rerun')&&prior>=0&&result.rows[prior].pass)continue;
    const old=prior>=0?result.rows[prior]:null,row={name,...variant,errors:[],httpErrors:[],captures:[],pass:false,
      ...(old?{previousAttempts:[...(old.previousAttempts??[]),{pass:old.pass,fatal:old.fatal??'unfinished before outer command ended',captures:old.captures.length}]}:{})};
    if(prior>=0)result.rows[prior]=row;else result.rows.push(row);save();console.log('NX55_PROBE '+name);
    try{
      browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
      const cdp=await browser.newBrowserCDPSession();row.processIds=(await cdp.send('SystemInfo.getProcessInfo')).processInfo.map(p=>p.id);await cdp.detach();
      const device=owner?(tier===1?{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}:{viewport:{width:1280,height:720},deviceScaleFactor:1}):{viewport:{width:800,height:600},deviceScaleFactor:1};
      row.browser=browser.version();row.device=device;const ctx=await browser.newContext({...device,serviceWorkers:'block'}),page=await ctx.newPage();page.setDefaultTimeout(120000);
      page.on('pageerror',e=>row.errors.push({type:'pageerror',message:e.message}));page.on('console',m=>{if(m.type()==='error')row.errors.push({type:'console',message:m.text().slice(0,600)});});page.on('response',r=>{if(r.status()>=400)row.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
      await page.addInitScript(()=>{
        let state=19937;Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
        window.__nx55Now=Date.UTC(2026,10,1,17)+7175000/2;Date.now=()=>window.__nx55Now;
        localStorage.clear();sessionStorage.clear();localStorage.setItem('hp3d.v2.solo.v1',JSON.stringify({v:1,data:{'v2home:solo:state':{homes:[{houseId:'townhouse',hold:'buy',pricePaid:0,acquiredAt:window.__nx55Now,layout:[],revision:0}],active:'townhouse',revision:0,legacyItems:[],migratedLegacy:false}}}));
        const raf=requestAnimationFrame.bind(window),held=[];let paused=false;
        window.requestAnimationFrame=fn=>raf(ts=>{if(paused)held.push(fn);else fn(ts);});
        window.__nx55Pause=()=>{paused=true;};
        window.__nx55Step=async n=>{for(let i=0;i<n;i++){await new Promise(resolve=>raf(resolve));for(const fn of held.splice(0))fn(performance.now());}};
      });
      const names=['core','grade','kits','light','sky','weather','street','veg','water','surfaces','actors','lod','diet'];
      const gfx=enabled?flags:flags==='materials'?'core':names.join(',');
      const params=new URLSearchParams({v2:'1',gfx2:gfx,qa:'1',quality:tier===1?'lite':'full',qaTier:String(tier),qaProfile:'T'+tier,time:'12',timefreeze:'1',weather:'clear',perfstatic:'1'});
      const port=tree==='base'?baseline.port:candidate.port;row.url=`http://127.0.0.1:${port}/index.html?${params}`;
      await page.goto(row.url,{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__hp?.home&&typeof window.__hp.teleport==='function',null,{timeout:120000});
      await page.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();});
      await page.waitForFunction(()=>!document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:120000});
      row.phase='real I1 readiness';save();row.initial=await bounded(page.evaluate(async()=>{const module=await import('/tests/v2/fixtures/nx55/browser.mjs');return module.install();}),'real I1 readiness');
      await page.evaluate(()=>{window.__hp.pinQuality(true);window.__nx55Pause();});await page.waitForTimeout(100);
      for(const state of [{id:'day',hour:12,weather:'clear'},{id:'night',hour:23,weather:'clear'},{id:'rain',hour:12,weather:'showers'}]){
        row.phase=state.id;save();const capture=await bounded(page.evaluate(state=>window.__nx55.phase(state),{...state,outdoor}),'real home '+state.id);capture.id=state.id;
        if(capture.outdoor)putCapture(name+'-outdoor-'+state.id,capture.outdoor);
        row.captures.push(putCapture(name+'-'+state.id,capture));save();
      }
      row.phase='real controls and re-entry';save();row.actions=await bounded(page.evaluate(()=>window.__nx55.actions()),'real home controls');
      for(const record of row.actions.records)if(record.image)putCapture(name+'-'+record.action,record);
      if(owner&&tree==='candidate'&&enabled){
        const hour=flags==='materials'?10:21,indoor=tier===1?hour===10:hour===21;
        row.phase='owner frame';save();
        await bounded(page.evaluate(async({hour,indoor})=>{if(indoor)await window.__nx55.phase({hour,weather:'clear'});else await window.__nx55.outside({hour,weather:'clear'});},{hour,indoor}),'owner frame');
        const file=`${tier===1?'phone':'pc'}-${hour}00-${indoor?'indoor':'outdoor'}.png`;
        fs.mkdirSync(path.join(out,'owner'),{recursive:true});await page.screenshot({path:path.join(out,'owner',file),timeout:30000});
        row.owner={file,hour,indoor,device,state:await page.evaluate(()=>window.__nx55.snapshot())};save();
      }
      row.final=await page.evaluate(()=>window.__nx55.close());
      row.pass=true;
      for(const c of row.captures){if(c.state.glErrors.length)throw Error('WebGL errors');if(enabled&&tree==='candidate'&&(!c.state.materials?.converted||!c.state.meshes.filter(m=>m.converted).every(m=>m.preparedByPublishedLibrary&&m.borrowedWet&&m.sourceDistinct)))throw Error('published library identity/conversion missing');}
      const cycles=row.actions.cycles;
      if(cycles.some(c=>c.after.library?.liveLeases!==c.before.library?.liveLeases))throw Error('home lease refs grew');
      if(cycles.some(c=>c.after.programs.length!==cycles[0].after.programs.length||JSON.stringify(c.after.memory)!==JSON.stringify(cycles[0].after.memory)))throw Error('resources/programs grew after warm-up');
      if(row.final.library?.events.some(e=>e.kind==='LIBRARY_DISPOSE'))throw Error('page library disposed');
    }catch(error){row.pass=false;row.fatal={message:error.message,stack:error.stack};result.problems.push(name+': '+error.message);batchFailures.push(name+': '+error.message);}
    finally{
      try{await bounded(browser?.close(),'owned Chromium close',30000);}
      catch(error){row.pass=false;result.problems.push(name+': '+error.message);batchFailures.push(name+': '+error.message);for(const pid of row.processIds??[])try{process.kill(pid,'SIGKILL');}catch{};}
      browser=null;save();
    }
  }
  if(!smoke&&(!only||finish)){
    result.phase='analyzing saved captures';save();console.log('NX55_PROBE analyzing saved captures');
    result.comparisons=[];
    for(const row of result.rows)if(!row.pass)result.problems.push(row.name+': '+(row.fatal?.message??'incomplete actions/captures'));
    if(result.rows.length!==16)result.problems.push('incomplete T1/T3/flag/control matrix');
    for(const tier of [1,3])for(const flags of ['materials','1']){
      const shared=result.rows.find(r=>r.tree==='candidate'&&r.tier===tier&&r.flags===flags&&r.enabled),local=result.rows.find(r=>r.tree==='candidate'&&r.tier===tier&&r.flags===flags&&!r.enabled),b=result.rows.find(r=>r.tree==='base'&&r.tier===tier&&r.flags===flags&&!r.enabled),baseShared=result.rows.find(r=>r.tree==='base'&&r.tier===tier&&r.flags===flags&&r.enabled);
      const normalize=error=>error.type+': '+error.message.replace(/http:\/\/127\.0\.0\.1:\d+/g,'');
      for(const row of [shared,local]){
        const control=row.enabled?baseShared:b,known=new Set(control.errors.map(normalize));
        row.newErrors=row.errors.filter(error=>!known.has(normalize(error)));if(row.newErrors.length)result.problems.push(row.name+': new JS/GLSL errors '+JSON.stringify(row.newErrors));
      }
    }
    result.visualAnalysis=analyze(path.join(out,'gpu'),result);
    result.comparisons=result.visualAnalysis.comparisons;
    result.problems.push(...result.visualAnalysis.problems);
    if(outdoor){
      result.outdoorComparisons=[];
      for(const row of result.rows.filter(r=>r.tree==='candidate'))for(const capture of row.captures){
        const control=result.rows.find(r=>r.tree==='base'&&r.tier===row.tier&&r.flags===row.flags&&r.enabled===row.enabled)?.captures.find(c=>c.id===capture.id);
        const a=capture.outdoor,b=control?.outdoor;
        if(!a||!b){result.problems.push(row.name+' '+capture.id+': missing outdoor capture');continue;}
        const {compareCapture}=await import('./analyze.mjs');
        const diff=compareCapture(path.join(out,'gpu'),{...a,mask:a.image},b,{masked:false,name:row.name+'-outdoor-'+capture.id+'-base-diff'});
        const cameraEqual=JSON.stringify(a.state.camera)===JSON.stringify(b.state.camera);
        result.outdoorComparisons.push({name:row.name,state:capture.id,diff,cameraEqual});
        if(diff.meanAbs!==0||!cameraEqual)result.problems.push(row.name+' '+capture.id+': outdoor BASE frame/camera differs');
      }
    }
    // Every probe browser is closed before unchanged diagnostics re-enter this lease.
    result.phase='candidate diagnostic';save();console.log('NX55_PROBE candidate diagnostic');
    const candidateProblems=await diag(candidate,root,'candidate');
    if(candidateProblems.length){result.phase='base diagnostic';save();console.log('NX55_PROBE base diagnostic');const baseProblems=await diag(baseline,baseRoot,'base'),counts=new Map();for(const p of baseProblems)counts.set(p,(counts.get(p)??0)+1);
      result.newDiag=candidateProblems.filter(p=>{const n=counts.get(p)??0;if(n){counts.set(p,n-1);return false;}return true;});if(result.newDiag.length)result.problems.push('new diag problems: '+JSON.stringify(result.newDiag));}
  }
  result.pass=(!only||finish)&&result.problems.length===0;
}catch(error){result.problems.push(error.message);result.fatal=error.stack;}
finally{await browser?.close();await candidate?.close();await baseline?.close();result.finished=new Date().toISOString();result.teardown={browsersClosed:browser===null,serversClosed:!candidate?.server.listening&&!baseline?.server.listening};save();}
console.log(JSON.stringify({pass:result.pass,batchPass:batchFailures.length===0,rows:result.rows.length,problems:result.problems,out:output}));process.exitCode=only&&!finish?(batchFailures.length?1:0):result.pass?0:1;

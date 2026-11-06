/** One software browser, local synthetic scene. No GPU timing or colour claim. */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import os from 'node:os';
const args=process.argv.slice(2),value=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const root=fileURLToPath(new URL('../../../',import.meta.url)),out=path.resolve(value('--out','/work/evidence/xb4b')),smoke=args.includes('--smoke');
await fs.mkdir(out,{recursive:true});
// A separate Node process per case keeps profile/JIT state independent. This
// mode never opens Chromium; every timed invocation, including outliers, is
// retained with its actual refresh/commit/follow phase from stats().
if(args.includes('--contact-cpu')){
 const profiles=args.includes('--profile')?[value('--profile')]:['T3','T2','T2M','T1','T0'],cases=[];let cpuPass=true;
 const harnessHash=createHash('sha256').update(await fs.readFile(fileURLToPath(import.meta.url))).digest('hex');
 if(!args.includes('--cpu-case')){
  for(const profile of profiles)for(const kind of ['props','actors','empty']){
   const childArgs=['--expose-gc','--max-semi-space-size=64','--import',path.join(root,'tests/net/register.mjs'),fileURLToPath(import.meta.url),'--contact-cpu','--cpu-case',kind,'--profile',profile,'--out',out];
   for(const key of ['--cpu-source','--samples','--warm'])if(args.includes(key))childArgs.push(key,value(key));
   const code=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,childArgs,{stdio:'inherit'});child.on('error',reject);child.on('exit',resolve);});
   if(code!==0)throw Error('contact CPU child failed: '+profile+'/'+kind);
   cases.push(JSON.parse(await fs.readFile(path.join(out,profile+'_'+kind+'_summary.json'),'utf8')));
  }
  cpuPass=cases.filter(c=>c.kind!=='empty').every(c=>c.cpu.p99Pass&&c.cpu.coveragePass);
  await fs.writeFile(path.join(out,'contact_cpu.json'),JSON.stringify({cases,controlsPass:cases.filter(c=>c.kind==='empty').every(c=>c.cpu.p99Pass&&c.cpu.coveragePass),pass:cpuPass},null,2)+'\n');
 }else{
  const {WASI}=await import('node:wasi'),wasi=new WASI({version:'preview1'});
  // Minimal memory-only WASM module; WASI supplies the native thread CPU clock.
  const instance=new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array([0,97,115,109,1,0,0,0,5,3,1,0,1,7,10,1,6,109,101,109,111,114,121,2,0])));
  wasi.initialize(instance);const ns=new DataView(instance.exports.memory.buffer);
  // Numeric u32 halves avoid allocating four BigInt timestamps per sample.
  function clockNow(id){if(wasi.wasiImport.clock_time_get(id,1n,0)!==0)throw Error('WASI clock unavailable: '+id);return ns.getUint32(0,true)+ns.getUint32(4,true)*4294967296;}
  const {performance,PerformanceObserver}=await import('node:perf_hooks'),gc=[];
  const observer=new PerformanceObserver(list=>{for(const entry of list.getEntries())gc.push({start:entry.startTime,duration:entry.duration,kind:entry.detail.kind});});observer.observe({entryTypes:['gc']});
  const T=await import(path.join(root,'lib/three.module.js')),sourcePath=value('--cpu-source',path.join(root,'js/gfx/shadow/contact.js'));
  const source=await fs.readFile(sourcePath,'utf8'),resolved=source.replace(/from '([^']+)'/g,(_match,spec)=>"from '"+(spec==='three'?new URL('lib/three.module.js',new URL('../../../',import.meta.url)).href:new URL(spec,new URL('../../../js/gfx/shadow/contact.js',import.meta.url)).href)+"'");
  const {collectContactCasters,createContactShadows}=await import('data:text/javascript;base64,'+Buffer.from(resolved).toString('base64'));
  const profile=profiles[0],kind=value('--cpu-case'),count=kind==='props'?10000:kind==='actors'?1000:0,spread=kind==='actors'?.6:1,rows=[];
  // Dense actor input fills even the T1/T2M caps, so the follow phase does
  // not get an artificially cheap case with fewer contacts than capacity.
  for(let i=0;i<count;i++)rows.push({x:((i*73%1800)/10-90)*spread,y:0,z:((i*137%1800)/10-90)*spread,heading:i*.13});
  let casters;
  if(kind==='actors'){
   const scene=new T.Scene(),group=new T.Group(),geometry=new T.BoxGeometry(.6,1.7,.8),material=new T.MeshBasicMaterial();group.userData.gfxSys='actors';scene.add(group);
   for(const row of rows){const mesh=new T.Mesh(geometry,material);mesh.position.set(row.x,.85,row.z);mesh.rotation.y=row.heading;group.add(mesh);}scene.updateMatrixWorld();casters=collectContactCasters({scene});
  }else casters=collectContactCasters({propsLists:{cars:rows}});
  const api=createContactShadows({profile,casters}),frame={camera:{position:{x:0,y:8,z:0}}},noop=()=>{},invoke=kind==='empty'?noop:api.update;
  const samples=Number(value('--samples',32768)),warm=Number(value('--warm',65536));
  if(!Number.isInteger(samples)||samples<10000||!Number.isInteger(warm)||warm<0)throw Error('CPU sample/warm count');
  const cpu=new Float64Array(samples),wall=new Float64Array(samples),phases=new Uint8Array(samples),scanned=new Uint16Array(samples),active=new Uint16Array(samples),starts=new Uint8Array(samples);
  let previous=api.stats(),checksum=0;
  function recordCalls(calls){for(let i=0;i<calls;i++){
   // 512 calls at a fixed origin allow even 10,000 / 32 slices to converge.
   frame.camera.position.x=(Math.floor(i/512)%2)*6;
   const w0=clockNow(1),c0=clockNow(3);
   for(let j=0;j<1;j++)invoke(frame); // identical empty-loop control
   const c1=clockNow(3),w1=clockNow(1),after=api.stats(),n=after.visited-previous.visited;
   const at=i%samples;cpu[at]=(c1-c0)/1e6;wall[at]=(w1-w0)/1e6;scanned[at]=n;active[at]=after.instances??0;starts[at]=after.refreshes>previous.refreshes?1:0;phases[at]=kind==='empty'?0:!api.mesh?1:n?after.pending?2:3:4;
   checksum+=after.instances??0;previous=after;
  }}
  // Train every timestamp/metadata store and phase branch during warm-up too.
  // A negative-index warm loop that skipped stores left a cold JIT path at
  // the measurement boundary. Warm and measured runs use the identical body.
  const warmPass=Math.min(warm,samples);
  globalThis.gc?.();recordCalls(warmPass);recordCalls(warm-warmPass);globalThis.gc?.();const measuredStart=performance.now();recordCalls(samples);
  const measuredEnd=performance.now();await new Promise(resolve=>setImmediate(()=>setImmediate(resolve)));observer.disconnect();
  const phaseNames=['empty','noop','scan+follow','commit+follow','follow'];
  function summarize(values){const sorted=Array.from(values).sort((a,b)=>a-b),n=sorted.length;if(!n)return {calls:0,mean:null,p99:null,max:null,overLimit:0,withinLimitPercent:null,p99Pass:true,coveragePass:true,strictMaxPass:true};const overLimit=sorted.filter(v=>v>.3).length,p99=sorted[Math.ceil(n*.99)-1],max=sorted[n-1];return {calls:n,mean:sorted.reduce((a,b)=>a+b,0)/n,p99,max,overLimit,withinLimitPercent:100*(n-overLimit)/n,p99Pass:p99<=.3,coveragePass:overLimit/n<=.0001,strictMaxPass:max<=.3};}
  const groups={refresh:[],nonRefresh:[]},phaseGroups=Object.fromEntries(phaseNames.map(n=>[n,[]]));
  for(let i=0;i<samples;i++){groups[scanned[i]?'refresh':'nonRefresh'].push(cpu[i]);phaseGroups[phaseNames[phases[i]]].push(cpu[i]);}
  const summary={profile,kind,count,samples,warm,harnessHash,capacity:api.info().capacity,activeMin:active.reduce((a,b)=>Math.min(a,b),Infinity),activeMax:active.reduce((a,b)=>Math.max(a,b),0),cpu:summarize(cpu),wall:summarize(wall),groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,summarize(v)])),phases:Object.fromEntries(Object.entries(phaseGroups).map(([k,v])=>[k,summarize(v)])),maxScanned:scanned.reduce((a,b)=>Math.max(a,b),0),sourceHash:createHash('sha256').update(source).digest('hex'),checksum,gcDuringMeasurement:gc.filter(e=>e.start>=measuredStart&&e.start<=measuredEnd),environment:{harness:'v3-identical-warm-and-measured-recording-loop',node:process.version,cpu:os.cpus()[0]?.model,clock:'WASI clock_time_get THREAD_CPUTIME_ID=3, includes clock overhead',wallClock:'WASI MONOTONIC_ID=1',execArgv:process.execArgv,gcBeforeMeasure:typeof globalThis.gc==='function',timerReads:'numeric u32 halves; no BigInt timestamps',rowExtentM:90*spread,worldSurfaceQuery:false}};
  const raw={columns:['call','cpuMs','wallMs','refreshSlice','phase','scanned','active','refreshStarted'],samples:Array.from({length:samples},(_,i)=>[i,cpu[i],wall[i],scanned[i]>0,phaseNames[phases[i]],scanned[i],active[i],!!starts[i]])};
  await fs.writeFile(path.join(out,profile+'_'+kind+'_raw.json.gz'),gzipSync(JSON.stringify(raw)));
  await fs.writeFile(path.join(out,profile+'_'+kind+'_summary.json'),JSON.stringify(summary,null,2)+'\n');
  console.log(JSON.stringify({profile,kind,cpu:summary.cpu,groups:summary.groups}));api?.dispose();
 }
 process.exit(cpuPass?0:1);
}
const sourceFiles=['js/gfx/shadow/csm.js','js/gfx/shadow/cache.js','js/gfx/shadow/contact.js','js/gfx/shadow/index.js','js/gfx/budget.js','tools/qa/gfx/xb4b_probe.html','tools/qa/gfx/xb4b_probe.mjs','lib/three.module.js','lib/three.core.js'];
async function hashSources(){return Object.fromEntries(await Promise.all(sourceFiles.map(async name=>[name,createHash('sha256').update(await fs.readFile(path.join(root,name))).digest('hex')])));}
const sourceHashes=await hashSources();
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root))throw Error('path');const data=await fs.readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'})[path.extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
let browser;const log=[],pageErrors=[],requests=[],httpErrors=[];
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}}),page=await context.newPage();
 page.on('response',r=>{if(r.status()>=400)httpErrors.push({url:r.url(),status:r.status()});});
 page.on('console',m=>{log.push({type:m.type(),text:m.text()});if(m.text().startsWith('XB4b profile '))console.log(m.text());});page.on('pageerror',e=>pageErrors.push(e.stack));page.on('requestfailed',r=>requests.push({url:r.url(),error:r.failure()?.errorText}));
 const suffix=args.includes('--profile')?'&profile='+encodeURIComponent(value('--profile')):'';
 await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/gfx/xb4b_probe.html?${smoke?'smoke':'probe'}=1${suffix}`,{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>window.xb4bRun!==undefined,null,{timeout:120000});
 const result=await page.evaluate(()=>window.xb4bRun);Object.assign(result,{pageErrors,requests,httpErrors,environment:{renderer:await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return {webgl2:!!gl,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),antialias:gl.getContextAttributes().antialias};}),width:512,height:512},sourceHashes});
 result.sourceUnchanged=JSON.stringify(sourceHashes)===JSON.stringify(await hashSources());
 result.pass&&=pageErrors.length===0&&requests.length===0&&httpErrors.length===0&&result.sourceUnchanged;
 for(const p of result.profiles??[])if(p.image){await fs.writeFile(path.join(out,p.profile+'_contact.png'),Buffer.from(p.image.split(',')[1],'base64'));delete p.image;}
 await fs.writeFile(path.join(out,smoke?'smoke.json':'probe.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({pass:result.pass,error:result.error,pageErrors:pageErrors.length,shaderErrors:result.shaderErrors?.length,profiles:result.profiles?.map(p=>({profile:p.profile,programs:p.programsAfterWarm,samplers:p.samplers,pass:p.pass,steps:p.steps}))}));process.exitCode=result.pass?0:1;
}finally{await fs.writeFile(path.join(out,smoke?'smoke_console.json':'console.json'),JSON.stringify(log,null,2)+'\n');await browser?.close();await new Promise(resolve=>server.close(resolve));}

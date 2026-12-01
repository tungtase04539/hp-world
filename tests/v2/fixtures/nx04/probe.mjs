// One Chromium session, SwiftShader, real scene/library/adapter composition.
// Uses the launch, small viewport and service-worker conventions of game-shot.mjs.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const root=path.resolve(new URL('../../../../',import.meta.url).pathname),out=process.env.NX04_OUT??'/work/evidence/nx04/probe';
const baseRoot=process.env.NX04_BASE_ROOT??'/work/nx04-base';
fs.mkdirSync(out,{recursive:true});
if(!fs.existsSync(baseRoot+'/index.html')){
 const base=spawnSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim();
 const r=spawnSync('git',['worktree','add','--detach',baseRoot,base],{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const summary={started:new Date().toISOString(),chromium:null,renderer:null,base:spawnSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim(),rows:[],errors:[],httpErrors:[],failedRequests:[],pass:false,notes:['CPU SwiftShader: functional/resource/program counters only; no GPU performance claim.']};
const save=()=>fs.writeFileSync(out+'/summary.json',JSON.stringify(summary,null,2)+'\n');save();
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),isBase=u.pathname.startsWith('/__base/'),rel=decodeURIComponent(u.pathname).replace(isBase?'/__base/':'/',''),dir=isBase?baseRoot:root,file=path.resolve(dir,rel);
 if(!file.startsWith(dir+'/'))return res.writeHead(403).end();
 fs.stat(file,(err,st)=>{if(err||!st.isFile())return res.writeHead(404).end('missing');res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');let browser;
try{
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--mute-audio']});summary.chromium=browser.version();
 const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
 const page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>{summary.errors.push({type:'pageerror',text:e.message});save();});page.on('console',m=>{if(m.type()==='error'){summary.errors.push({type:'console',text:m.text()});save();}});
 page.on('response',r=>{if(r.status()>=400)summary.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});page.on('requestfailed',r=>summary.failedRequests.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText}));
 const cases=[];
 for(const tier of [1,3])for(const cell of ['chosat_1A','chosat_1C','nhahat_sanh','nhahat_khan_phong'])for(const state of ['day','night']){
   cases.push({tier,cell,state,hour:state==='day'?8:23,show:cell==='nhahat_khan_phong'&&state==='night'?'show':'idle'});
 }
 // Capture BASE production first, one small page/scene at a time. Pixel arrays
 // stay in Node and are only passed back for an explicit fixed-camera comparison.
 const references=new Map();
 await page.goto(origin+'/tests/v2/fixtures/nx04/scene.html?base=1');await page.waitForFunction(()=>window.nx04Ready);
 for(const c of cases){
   const name=`T${c.tier}-${c.cell}-${c.state}`;const result=await page.evaluate(c=>nx04.configure({...c,mode:'base'}),c);
   summary.renderer=result.renderer;assert.deepEqual(result.glErrors,[]);await page.screenshot({path:out+'/base-'+name+'.png',timeout:120000});
   references.set(name,await page.evaluate(()=>nx04.pixels()));summary.rows.push({name,variant:'base',...result});save();
 }
 summary.baseClear=await page.evaluate(()=>nx04.clear());
 await page.goto(origin+'/tests/v2/fixtures/nx04/scene.html');await page.waitForFunction(()=>window.nx04Ready);
 for(const c of cases){
   const name=`T${c.tier}-${c.cell}-${c.state}`;
   for(const mode of ['legacy','port']){
     const result=await page.evaluate(c=>nx04.configure(c),{...c,mode});assert.deepEqual(result.glErrors,[]);
     const baseline=summary.rows.find(r=>r.variant==='base'&&r.name===name);
     assert.equal(result.draw.calls,baseline.draw.calls,'submitted calls differ from BASE '+mode+' '+name);
     assert.equal(result.draw.triangles,baseline.draw.triangles,'submitted triangles differ from BASE '+mode+' '+name);
     const comparison=await page.evaluate(reference=>nx04.compare(reference),references.get(name));
     if(mode==='legacy')assert.equal(comparison.meanAbs,0,'no-port pixels differ from actual BASE '+name);
     else {assert.ok(result.stats.materialRoutes.converted>0);assert.ok(result.stats.materialRoutes.local>0);assert.equal(result.port.bindings,result.stats.liveBindings);assert.ok(result.attributes.filter(a=>a.converted).every(a=>!a.instanceColor));}
     await page.screenshot({path:out+'/'+mode+'-'+name+'.png',timeout:120000});summary.rows.push({name,variant:mode,comparison,...result});save();
   }
 }
 // Warm all special cells at T3 once; repeat identical swaps and prove stable
 // live program/resource counts after release, rather than asserting absolute 0
 // for renderer-internal DFG LUT/skeleton caches.
 const warm=[];
 for(let round=0;round<2;round++){
   const r=[];for(const cell of ['chosat_1A','chosat_1C','nhahat_sanh','nhahat_khan_phong'])r.push(await page.evaluate(c=>nx04.configure(c),{tier:3,cell,mode:'port',hour:8,show:'show'}));
   warm.push(r);summary.swaps=warm;save();
 }
 for(let i=0;i<4;i++){assert.equal(warm[1][i].programs.length,warm[0][i].programs.length);assert.deepEqual(warm[1][i].resources,warm[0][i].resources);assert.equal(warm[1][i].port.bindings,warm[0][i].port.bindings);}
 summary.candidateClear=await page.evaluate(()=>nx04.clear());assert.equal(summary.candidateClear.port.bindings,0);assert.equal(summary.candidateClear.port.leaseReleased,true);assert.deepEqual(summary.candidateClear.glErrors,[]);
 assert.deepEqual(summary.errors,[]);assert.deepEqual(summary.failedRequests,[]);assert.deepEqual(summary.httpErrors,[]);summary.pass=true;
}catch(error){summary.fatal={message:error.message,stack:error.stack};process.exitCode=1;}
finally{summary.finished=new Date().toISOString();save();await browser?.close();server.close();}
console.log(JSON.stringify({pass:summary.pass,rows:summary.rows.length,errors:summary.errors.length,http:summary.httpErrors.length,fatal:summary.fatal?.message,out}));

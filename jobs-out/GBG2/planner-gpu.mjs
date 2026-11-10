import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const [profile,mode]=process.argv.slice(2),out=process.env.GBG2_DIAG_OUT;
assert.ok(['T3','T1'].includes(profile)&&['uncapped','vsync'].includes(mode)&&out);
assert.ok(process.env.HPWORLD_GPU_LOCK_DGPU,'gpulock CLI required');
const p=JSON.parse(fs.readFileSync('jobs-out/GBG2/provenance.json'));
process.env.PW_PATH=pathToFileURL(p.pw).href;process.env.HPW_GPU_SLOTS='1';
const {acquireGpu,gpuChromeArgs}=await import('../../tools/qa/gpulock.mjs');
const release=await acquireGpu('GBG2 native planner diagnostic',120000);
const {acceptancePlan,gbg2Serve,gbg2Boot,createBrowserAudit}=await import('../../tools/qa/gfx/xb5b_accept.mjs');
const {PW_URL}=await import('../../tools/qa/pw.mjs'),pw=await import(PW_URL);
const result={schema:'hp.gbg2.planner-diagnostic/1',diagnosticOnly:true,profile,mode,startedAt:new Date().toISOString(),
 hardLimitMs:300,source:p.head,traceEvents:[],error:null};
const save=()=>fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2)+'\n');
let browser,audit,server,game,browserCdp;
try{
 server=await gbg2Serve(process.cwd(),p.assets);
 process.env.HPW_CHROME_AUDIT=path.join(out,'chrome-processes.jsonl');audit=createBrowserAudit(pw);
 const flags=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),
  ...(mode==='uncapped'?['--disable-gpu-vsync','--disable-frame-rate-limit']:[]),
  '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'];
 result.flags=flags;save();browser=await pw.chromium.launch({executablePath:p.chrome,headless:true,timeout:60000,args:flags});
 result.browserVersion=browser.version();browserCdp=await browser.newBrowserCDPSession();
 await browserCdp.send('Tracing.start',{categories:'devtools.timeline,v8,disabled-by-default-v8.gc,disabled-by-default-v8.cpu_profiler',transferMode:'ReturnAsStream'});
 const plan=await acceptancePlan(),spec={...plan.on.find(r=>r.profile===profile),hardware:true,frames:60};
 game=await gbg2Boot(browser,spec,server,plan.source,out);result.boot=game.record;save();
 if(game.error)throw game.error;
 result.renderer=await game.page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,nativeClock:!globalThis.__goldenClock}));
 assert.ok(result.renderer.nativeClock&&!/swiftshader|software|unknown/i.test(result.renderer.gpu));
 const readiness=await game.page.evaluate(async()=>{
  const start=performance.now();let error=null;
  try{await __hp.gfx.street.ready;}catch(e){error=String(e);}
  return {waitMs:performance.now()-start,error,trace:globalThis.__gbg2Planner??[],
   hasPlan:!!__hp.gfx.street.plan,frame:__hp.gfx.street.frameStats()};
 });
 Object.assign(result,{readiness,traceEvents:readiness.trace});save();
 const {profile:cpu}=await globalThis.__gbg2Profiler.send('Profiler.stop');
 fs.writeFileSync(path.join(out,'planner.cpuprofile.json.gz'),gzipSync(JSON.stringify(cpu)));
 result.cpuProfile={nodes:cpu.nodes.length,samples:cpu.samples?.length??0,startTime:cpu.startTime,endTime:cpu.endTime};
 const png=await game.page.screenshot();fs.writeFileSync(path.join(out,'fallback.png'),png);
 result.status=readiness.error||!readiness.hasPlan?'FAIL':'PASS';
}catch(error){result.error=String(error.stack??error);result.status='FAIL';}
finally{
 if(browserCdp){
  try{
   const complete=new Promise(resolve=>browserCdp.once('Tracing.tracingComplete',resolve));await browserCdp.send('Tracing.end');
   const {stream}=await complete,chunks=[];
   for(;;){const row=await browserCdp.send('IO.read',{handle:stream});chunks.push(row.base64Encoded?Buffer.from(row.data,'base64'):Buffer.from(row.data));if(row.eof)break;}
   await browserCdp.send('IO.close',{handle:stream});fs.writeFileSync(path.join(out,'planner.trace.json.gz'),gzipSync(Buffer.concat(chunks)));
  }catch(error){result.traceError=String(error);}
 }
 await browser?.close();if(audit)result.browserAudit=audit.finish();
 if(server){result.assets={missing:[...server.missing],substitutions:[...server.substitutions]};await server.close();}
 release();result.finishedAt=new Date().toISOString();save();
}
console.log(JSON.stringify({profile,mode,status:result.status,error:result.error,renderer:result.renderer,
 rejection:result.readiness?.error,slices:result.traceEvents.filter(r=>r.type==='slice').length}));
if(result.status!=='PASS'||result.browserAudit?.status!=='PASS')process.exitCode=1;

// Native LTSTADFP evidence runner. No network assets, pose/frustum edits, or shared servers.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {staticServer} from './static.mjs';
import {openClient,walk,groundRoute,routes,facePitch,sampleView,settle,performanceSamples} from './browser.mjs';
const option=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i<0?fallback:process.argv[i+1];};
const phase=option('phase','base'),repo=path.resolve(option('repo','.')),out=path.resolve(option('out','/Users/macstudio/hp-world-work/jobs-out/LTSTADFP')),base=option('base','e99c8591380d7189bd0194a4ba980ae08b517677');
if(process.platform!=='darwin'||process.arch!=='arm64')throw Error('darwin/arm64 required');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(out+'/tmp',{recursive:true});process.env.TMPDIR=out+'/tmp';process.env.HPW_DEBUG_DIR=out;
const sampler={"grid":[64,36],"samples":2304,"ndc":"cell centres","far":1000,"pitchY":2,"way":242712123,"pitchRule":"0<s<1000, inside game_xz, no effective hit before s-.001","selfFilter":"only local-avatar visibility/layers; all stadium blockers retained","threshold":461};
const report={phase,repo,out,base,sampler,samplerSha256:'a7a27cae76833d3fdbcbe3aa1d1b9119d52c8653877c919b524c38ab10d7fcb9',dt:1/30,seed:0x5a17,started:new Date().toISOString(),platform:process.platform,arch:process.arch,runs:[],ok:false};
const save=()=>fs.writeFileSync(out+'/'+phase+'.json',JSON.stringify(report,null,2)+'\n');
if(phase==='compare'){
 const b=JSON.parse(fs.readFileSync(out+'/base.json')),h=JSON.parse(fs.readFileSync(out+'/head.json'));
 const gates=[];for(const r of h.runs)for(const v of r.views.filter(v=>['W-top-centre','W-top-column'].includes(v.label)))gates.push({tier:r.tier,profile:r.profile,label:v.label,pitchHits:v.pitchHits,ok:v.pitchHits>=461});
 report.baseOk=b.ok;report.headOk=h.ok;report.pitchGates=gates;report.ok=b.ok&&h.ok&&gates.length===8&&gates.every(x=>x.ok);save();console.log(JSON.stringify({ok:report.ok,pitchGates:gates}));process.exit(report.ok?0:1);
}
const {acquireGpu,gpuChromeArgs,leaseEnv}=await import(pathToFileURL(repo+'/tools/qa/gpulock.mjs'));
const {PW_URL}=await import(pathToFileURL(repo+'/tools/qa/pw.mjs'));
const {chromium}=await import(PW_URL);
const {bootTestServer}=await import(pathToFileURL(repo+'/server/test/helpers/client.mjs'));
let release,browser,web,game;
const logger={child(){return this;},isLevel(){return false;}};for(const l of ['debug','info','warn','error'])logger[l]=()=>{};
function processProof(){
 const lines=execFileSync('/bin/ps',['-axo','pid=,ppid=,lstart='],{encoding:'utf8',timeout:5000}).trim().split('\n').map(s=>{const m=s.trim().match(/^(\d+)\s+(\d+)\s+(.+)$/);return m?{pid:+m[1],ppid:+m[2],start:m[3]}:null;}).filter(Boolean),own=new Set([process.pid]);
 for(let change=true;change;){change=false;for(const p of lines)if(own.has(p.ppid)&&!own.has(p.pid)){own.add(p.pid);change=true;}}
 const proof=lines.filter(p=>own.has(p.pid));for(const p of proof){try{p.cwd=execFileSync('/usr/sbin/lsof',['-a','-p',String(p.pid),'-d','cwd','-Fn'],{encoding:'utf8',timeout:3000}).split('\n').find(s=>s[0]==='n')?.slice(1);}catch{}}
 fs.appendFileSync(out+'/owned-processes.jsonl',JSON.stringify({phase,at:new Date().toISOString(),root:process.pid,proof})+'\n');
}
async function command(args,label,env={}){const log=fs.openSync(out+'/'+label+'.log','w');const p=spawn(process.execPath,[out+'/deadline.mjs','300',process.execPath,...args],{cwd:repo,env:{...process.env,...env},stdio:['ignore',log,log]});const code=await new Promise((resolve,reject)=>{p.on('error',reject);p.on('exit',resolve);});fs.closeSync(log);return code;}
try{
 save();release=await acquireGpu('LTSTADFP '+phase+' native Metal',Math.min(1200000,Number(process.env.JOB_END_MS||Date.now()+1200000)-Date.now()));report.admission='acquired';save();
 game=await bootTestServer({INVITE_REQUIRED:'false',DATA_DIR:out+'/'+phase+'-game-data'},{log:logger});
 web=await staticServer(repo,out);
 if(phase==='diag'){
  report.commands=[];
  for(const quality of ['full','lite']){const args=['tools/diag.mjs','--port',String(web.port),'--quality',quality,'--server',game.game];const code=await command(args,'diag-'+quality,{HPW_QA_EXTRA:'&assetsrc=pages',...(typeof leaseEnv==='function'?leaseEnv(release):{HPWORLD_GPU_LOCK:String(process.pid),HPWORLD_GPU_LOCK_TOKEN:release.generation,HPWORLD_GPU_LOCK_DIR:release.lockDir})});report.commands.push({args,code});save();}
  report.ok=report.commands.every(x=>x.code===0);
 }else{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});processProof();
  for(const tier of [3,1])for(const profile of ['pc','phone']){
   const row={phase,tier,profile,views:[],performance:[],log:[],ok:false};report.runs.push(row);save();let A;
   try{
    A=await openClient({browser,web,game,tier,profile});row.info=A.info;save();
    await settle(A);await sampleView(A,row,'street-gate',out);save();
    const r=await routes(A);row.routes=r;assert.ok(r.near.slot.columnDistance<=3);save();
    await walk(A,await groundRoute(A,[727.33,627.805],row),row,'gate-to-pitch');await walk(A,r.W.up,row,'W-climb-top');
    for(const[label,points]of [['W-top-centre',null],['W-top-column',r.near.fromCentre]]){
     if(points)await walk(A,points,row,label);
     await A.page.evaluate(()=>{window.__ltstadb.input.releaseKeys();window.__ltstadb.input.pressInteract();});await A.page.waitForFunction(()=>window.__hp.pState.sit,null,{timeout:10000});
     if(phase==='base')await facePitch(A);await settle(A);
     await sampleView(A,row,label,out);save();
     if(option('perf','0')==='1')for(let repeat=0;repeat<3;repeat++){const samples=await performanceSamples(A);const file=`${phase}/T${tier}-${profile}-${label}-perf${repeat}.json`;fs.writeFileSync(out+'/'+file,JSON.stringify(samples));row.performance.push({label,repeat,file});save();}
     if(phase==='head'){
      await A.page.keyboard.press('c');await settle(A,3);await sampleView(A,row,label+'-TP',out);if(profile==='phone')await A.page.locator('#standFirstPerson').tap();else await A.page.locator('#standFirstPerson').click();await settle(A,3);await sampleView(A,row,label+'-FP-again',out);save();
     }
     await A.page.evaluate(()=>window.__ltstadb.input.pressInteract());await A.page.waitForFunction(()=>!window.__hp.pState.sit,null,{timeout:10000});await settle(A,3);
    }
    await walk(A,[...r.near.toCentre,...r.mid.fromCentre],row,'W-mid-standing');await facePitch(A);await settle(A);await sampleView(A,row,'W-mid-standing',out);save();
    row.errors=A.errors;assert.equal(A.errors.length,0);row.ok=true;
   }catch(error){row.error=error.stack;console.log('LTSTADFP_ROW_FAIL '+tier+' '+profile+' '+error.message);}
   finally{await A?.context.close();save();}
  }
  report.ok=report.runs.length===4&&report.runs.every(x=>x.ok);
  if(phase==='head'){const initial=report.runs.flatMap(r=>r.views.filter(v=>['W-top-centre','W-top-column'].includes(v.label)));report.accepted=report.ok&&initial.length===8&&initial.every(v=>v.pitchHits>=461);}
 }
}catch(error){report.error=error.stack;console.log('LTSTADFP_FAIL '+error.message);}
finally{processProof();await browser?.close();await web?.close();await game?.app.stop();release?.();report.finished=new Date().toISOString();save();}
process.exitCode=report.ok?0:1;

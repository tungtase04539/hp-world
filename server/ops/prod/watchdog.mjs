import fs from 'node:fs';
import { createOutageRecorder, healthProbe } from '../alert-watchdog.mjs';
import { assertFixtureMode, loadConfig, createRunner, readJson, atomicJson, stateFile, journal, fresh, withOperation, cliArgs, isMain, main } from './lib.mjs';
const required=['game','auth-worker','storage-worker','cloudflared'];
export function createDedupe(file,{now=Date.now,cooldownMs=1800000,hourlyCap=4}={}){
 const state=readJson(file,{kinds:{}});
 return {state,observe(kind,active,emit){
  const at=now(),s=state.kinds[kind]||{active:false,lastEmitted:null,windowStart:at,count:0};
  if(at-s.windowStart>=3600000||at<s.windowStart){s.windowStart=at;s.count=0;}
  if(active&&(!s.active||s.lastEmitted==null||at-s.lastEmitted>=cooldownMs)&&s.count<hourlyCap){emit();s.lastEmitted=at;s.count++;}
  s.active=active;state.kinds[kind]=s;atomicJson(file,state);
 }};
}
export async function collectContainers(run){
 const r=await run('docker',['ps','-a','--filter','label=com.docker.compose.project=phocang-prod','--format','{{json .}}'],{timeoutMs:10000});
 const rows=r.stdout.split(/\r?\n/).filter(Boolean).map(s=>JSON.parse(s)),out=[];
 for(const row of rows){
  const name=row.Names;if(!/^phocang-prod-(?:game|auth-worker|storage-worker|cloudflared)-1$/.test(name))throw new Error('Unexpected production container name');
  const raw=await run('docker',['inspect','--format','{{json .}}',name],{timeoutMs:10000}),v=JSON.parse(raw.stdout);
  if(v.Config?.Labels?.['com.docker.compose.project']!=='phocang-prod')throw new Error('Unexpected Compose project');
  const service=v.Config?.Labels?.['com.docker.compose.service'];if(!required.includes(service))throw new Error('Unexpected Compose service');
  out.push({service,name,state:v.State?.Status,health:v.State?.Health?.Status||null,restartCount:v.RestartCount||0});
 }return out;
}
export function diskFinding(p,statfs=fs.statfsSync){try{const d=statfs(p),free=Number(d.bavail)*Number(d.bsize),ratio=Number(d.bavail)/Number(d.blocks);return {low:free<5*1024**3||ratio<0.2,freeBytes:free,freeRatio:ratio};}catch{return {low:true,unreadable:true};}}
export async function watchdogOnce(c,{run=createRunner(),dryRun=run.dryRun,now=Date.now(),fetchFn=fetch,statfs=fs.statfsSync,locked}={}){
 return withOperation(c,'watchdog',async()=>{
  const desired=fs.existsSync(c.serving)?'serving':'intentionally_off';
  if(dryRun){await run('docker',['version','--format','{{.Server.Version}}'],{timeoutMs:10000});await run('docker',['ps','-a','--filter','label=com.docker.compose.project=phocang-prod','--format','{{json .}}'],{timeoutMs:10000});for(const s of required)await run('docker',['inspect','--format','{{json .}}',`phocang-prod-${s}-1`],{timeoutMs:10000});console.log(JSON.stringify({action:'observe-only',desired,healthProbe:desired==='serving'?'health URL file':'suppressed',backupMaxHours:26,drillMaxDays:8,heartbeatEverySeconds:c.loopSeconds}));return {desired,state:'planned'};}
  const before=readJson(stateFile(c,'watchdog-state'),{}),findings={},containers=[];
  let dockerUp=true;try{await run('docker',['version','--format','{{.Server.Version}}'],{timeoutMs:10000});containers.push(...await collectContainers(run));}catch{dockerUp=false;}
  findings.docker_down=!dockerUp;
  const healthy=required.every(s=>containers.filter(r=>r.service===s).length===1&&containers.some(r=>r.service===s&&r.state==='running'&&(s==='game'?r.health==='healthy':r.health!=='unhealthy')));
  let publicHealthy=null;if(desired==='serving')try{publicHealthy=await healthProbe(fs.readFileSync(c.healthUrlFile,'utf8').trim(),fetchFn);}catch{publicHealthy=false;}
  const b=readJson(stateFile(c,'backup-status'),{}),d=readJson(stateFile(c,'restore-drill-status'),{}),r=readJson(stateFile(c,'rollback-status'),{}),release=readJson(c.releaseState,{});
  findings.backup=!!b.lastError||!!b.retentionError||!!b.retentionPending||!fresh(b.lastSuccessUtc,26*3600000,now)||!c.targets.length||!c.targets.every(t=>b.targets?.[t.id]?.sets?.some(s=>s.id===b.set&&s.verified));
  findings.restore_drill=!!d.lastError||!!d.degraded||!fresh(d.lastSuccessUtc,8*86400000,now);
  findings.rollback_missing=!r.exported||r.verdict!=='compatible'||!fresh(r.verifiedUtc,7*86400000,now)||!release.previousImage||r.image!==release.previousImage||r.revision!==release.previousBuild;
  const disks=[c.prodRoot,...c.targets.filter(t=>t.kind==='dir').map(t=>t.path)].map(p=>diskFinding(p,statfs));findings.disk=disks.some(d=>d.low);
  findings.crash=desired==='serving'&&containers.some(v=>before.containers?.some(p=>p.service===v.service&&v.restartCount>p.restartCount));
  const dedupe=createDedupe(stateFile(c,'watchdog-dedupe'),{now:()=>now,cooldownMs:c.cooldownSeconds*1000,hourlyCap:c.hourlyCap});
  for(const [kind,active]of Object.entries(findings))dedupe.observe(kind,active,()=>journal(c,kind,now));
  const recorder=createOutageRecorder(c.journal,{now:()=>now});
  // Do not close a real outage merely because an operator intentionally stopped serving.
  if(desired==='serving'){
   dedupe.observe('health_down',!healthy,()=>recorder.observe('health',false));if(healthy)recorder.observe('health',true);
   dedupe.observe('tunnel_down',!publicHealthy,()=>recorder.observe('tunnel',false));if(publicHealthy)recorder.observe('tunnel',true);
  }
  const status={at:new Date(now).toISOString(),desired,containers,health:desired==='serving'?{containers:healthy,public:publicHealthy}:{state:'intentionally_off'},findings,disks};
  atomicJson(stateFile(c,'watchdog-state'),status);atomicJson(stateFile(c,'watchdog-heartbeat'),{at:new Date(now).toISOString(),desired});return status;
 },{dryRun,locked,lockKey:'watchdog'});
}
export async function checkHeartbeat(c,{now=Date.now(),dryRun=false,locked}={}){
 return withOperation(c,'heartbeat',async()=>{
  let beat;try{beat=readJson(stateFile(c,'watchdog-heartbeat'),{});}catch{beat={};}const stale=!fresh(beat.at,c.loopSeconds*3000,now);
  if(!dryRun){const dedupe=createDedupe(stateFile(c,'heartbeat-dedupe'),{now:()=>now,cooldownMs:c.cooldownSeconds*1000,hourlyCap:c.hourlyCap});dedupe.observe('watchdog_stale',stale,()=>journal(c,'watchdog_stale',now));atomicJson(stateFile(c,'heartbeat-check'),{at:new Date(now).toISOString(),stale});}
  return {stale,missedLoops:3};
 },{dryRun,locked,lockKey:'heartbeat'});
}
export async function watch(c,{signal,run=createRunner(),wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){while(!signal?.aborted){await watchdogOnce(c,{run});await wait(c.loopSeconds*1000);}}
if(isMain(import.meta.url))main(async()=>{const o=cliArgs();const c=loadConfig(o.config,{fixture:!!o.fixture}),dryRun=!!o['dry-run'];assertFixtureMode(o,dryRun);if(o.action==='watch'){if(dryRun)throw new Error('Use once for dry-run');await watch(c);}else if(o.action==='once')console.log(JSON.stringify(await watchdogOnce(c,{run:createRunner({dryRun}),dryRun})));else if(o.action==='check-heartbeat')console.log(JSON.stringify(await checkHeartbeat(c,{dryRun})));else throw new Error('Use once|watch|check-heartbeat');});

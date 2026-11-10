import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {remote,checked,quote} from './mig_common.mjs';
import {sync} from './mig_sync.mjs';
import {scan,sameIdentity} from './mig_processes.mjs';
import {syncRepo} from './mig_repo_sync.mjs';

export function runningRecords(work){
 const result=[];
 if(fs.existsSync(path.join(work,'ci/running')))result.push('ci/running');
 for(const rel of ['phaseD/jobs/queue','phaseD/box/queue','phaseD/box/queue2','phaseD/box/queue-vps','phaseD/box/queue-vps2']){
  const dir=path.join(work,rel);if(!fs.existsSync(dir))continue;
  for(const name of fs.readdirSync(dir))if(/\.(?:running|sent)$/.test(name)){
   const stem=name.replace(/\.(?:running|sent)$/,'');
   // Sent records often remain as history after a remote completion.
   if(name.endsWith('.sent')&&(fs.existsSync(path.join(dir,stem+'.done'))||fs.existsSync(path.join(dir,stem+'.rc'))))continue;
   result.push(`${rel}/${name}`);
  }
 }
 const adv=path.join(work,'advreview/state');
 if(fs.existsSync(adv))for(const name of fs.readdirSync(adv)){
  if(name.endsWith('.running')){result.push(`advreview/state/${name}`);continue;}
  if(!name.endsWith('.json'))continue;
  let row;try{row=JSON.parse(fs.readFileSync(path.join(adv,name)));}catch{continue;}
  if(/^(?:running|reviewing|in.progress)$/i.test(row.status??row.state??''))result.push(`advreview/state/${name}`);
 }
 return result.sort();
}
export function assertReady(readiness){
 if(!readiness||readiness.go!==true||!Array.isArray(readiness.blockers)||readiness.blockers.length)throw Error('Cutover readiness is NO-GO; resolve recorded blockers first');
 for(const check of ['thinBundle','runtimeInstalled','imagesNativeOrApproved','daemonDryRuns','claudeCanary','codexCanary','selectedTests','ciHostVps2','restartPlanReviewed','restartSourcesFenced'])if(readiness.checks?.[check]!==true)throw Error(`Readiness check missing: ${check}`);
 const age=Date.now()-Date.parse(readiness.created);if(!Number.isFinite(age)||age<0||age>3600000)throw Error('Readiness must be refreshed within one hour of cutover');
}
export function validateRestartPlan(snapshot){
 const roots=snapshot.processes.filter(p=>!snapshot.processes.some(a=>a.pid===p.parentPid));
 if(!roots.length)throw Error('No laptop daemons were observed; refusing empty stop plan');
 if(!Array.isArray(snapshot.restartPlan)||!snapshot.restartPlan.length)throw Error('Review and supply restartPlan before handoff');
 const names=new Set(roots.map(p=>p.name));
 for(const root of roots)if(!snapshot.restartPlan.some(p=>p.name===root.name&&p.sourcePid===root.pid))throw Error(`Missing reviewed restart for root PID ${root.pid}: ${root.name}`);
 if(new Set(snapshot.restartPlan.map(p=>p.sourcePid)).size!==snapshot.restartPlan.length)throw Error('Duplicate restart source PID');
 for(const p of snapshot.restartPlan){
  if(!names.has(p.name)||!p.command||!Array.isArray(p.args)||!p.cwd)throw Error('Invalid restart entry');
  if(!p.args.some(a=>String(a).replaceAll('\\','/').endsWith('/'+p.name)))throw Error('Restart must name its exact observed script');
 }
 return roots;
}
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const save=(file,data)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');};
async function macIdentity(host){return (await remote(host,`node --input-type=module <<'MIG2_ID'\nimport os from 'node:os';import crypto from 'node:crypto';console.log(crypto.createHash('sha256').update(os.hostname()+'\\0'+os.userInfo().username+'\\0'+os.homedir()).digest('hex'));\nMIG2_ID\n`)).trim();}
async function stopExact(processes){
 // No /T and no image-name matching. Keep worker jobs and Windows/GPU tools alive.
 const ordered=[...processes];const depth=p=>{let n=0;while(ordered.some(a=>a.pid===p.parentPid)&&n<100){p=ordered.find(a=>a.pid===p.parentPid);n++;}return n;};
 ordered.sort((a,b)=>depth(a)-depth(b));
 const encoded=JSON.stringify(ordered).replaceAll("'","''");
 const ps=`$ErrorActionPreference='Stop'; $items=ConvertFrom-Json '${encoded}'; foreach($item in $items){$proc=Get-CimInstance Win32_Process -Filter ("ProcessId="+$item.pid) -OperationTimeoutSec 10; if(-not $proc){continue};$sha=[System.Security.Cryptography.SHA256]::Create();$hash=([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($proc.CommandLine)))).Replace('-','').ToLowerInvariant();$epoch=([DateTimeOffset]$proc.CreationDate.ToUniversalTime()).ToUnixTimeMilliseconds();$started='/Date('+$epoch+')/';if($hash -ne $item.identity -or $started -ne $item.started){throw ('PID identity changed: '+$item.pid)}; Stop-Process -Id $item.pid -Force;Write-Output ('STOPPED '+$item.pid+' '+$item.name)}`;
 return checked('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(ps,'utf16le').toString('base64')],{timeoutMs:300000});
}
const macEnv=`export CI_HOST=vps2 MAC_SLOTS=8 MAC_GPU_SLOTS=3 MAX_JOBS=8 HPW_MAC_GPU_SLOTS=3 HPW_LOCAL_MAC=1\nsource "$HOME/hp-world-work/phaseD/env.sh"\n`;
async function heartbeat(host,started){
 return remote(host,`set -euo pipefail\n${macEnv}node --input-type=module <<'MIG2_HB'\nimport fs from 'node:fs';import {daemonPlan,sameProcess} from '${'/Users/macstudio/hp-world-work/phaseD/daemonctl.mjs'}';import {procs} from '${'/Users/macstudio/hp-world-work/phaseD/sys.mjs'}';
const rows=procs(),plan=daemonPlan();let bad=[];
for(const d of plan){const f=process.env.HPW_PD+'/run/'+d.name+'.pid.json';if(!fs.existsSync(f)){bad.push(d.name+':missing');continue;}const owner=JSON.parse(fs.readFileSync(f));if(!rows.some(p=>sameProcess(owner,p)))bad.push(d.name+':dead-or-reused');}
const now=Date.now();for(const f of ['phaseD/util.log','advreview/twinpick.alive.json']){const p=process.env.HPW_WORK+'/'+f;if(!fs.existsSync(p)||now-fs.statSync(p).mtimeMs>180000||fs.statSync(p).mtimeMs<${Number(started)})bad.push(f+':not-advanced-after-start');}
if(bad.length){console.error('MIG_HEARTBEAT_FAILED '+bad.join(','));process.exit(1);}console.log('MIG_HEARTBEAT_OK workers='+plan.length);
MIG2_HB\n`,{timeoutMs:60000});
}
export async function main(args=process.argv.slice(2)){
 const get=(flag,fallback)=>{const i=args.indexOf(flag);return i>=0?args[i+1]:fallback;};
 const work=path.resolve(get('--work','C:/Users/Admin/hp-world-work')),host=get('--host','hp-mac');
 const out=path.resolve(get('--out',path.join(work,'jobs-out/MIG2')));
 const snapshotFile=get('--inventory',path.join(out,'cutover-processes.json'));
 if(args.includes('--scan')){const snapshot={created:new Date().toISOString(),processes:await scan(work),restartPlan:[]};save(snapshotFile,snapshot);console.log(`MIG_CUTOVER_SCAN pids=${snapshot.processes.length} file=${snapshotFile}`);return;}
 if(!args.includes('--execute')&&!args.includes('--rollback')){
  const records=runningRecords(work),pids=await scan(work);
  console.log(JSON.stringify({mode:'plan',host,pids:pids.map(p=>({pid:p.pid,parentPid:p.parentPid,name:p.name,started:p.started,identity:p.identity})),unreconciled:records,
   stages:['Require fresh GO readiness and reviewed exact restart plan','Refuse inherited running/sent/reviewing jobs','Stop exact observed laptop PID identities, keeping GPU/Windows tools and active job children','Final incremental sync and immutable checkpoint','Install final state and materialize paths on Mac while paused','Start via MIG1 start_all_mac.sh with CI_HOST=vps2 MAX_JOBS=8 HPW_MAC_GPU_SLOTS=3','Verify owned workers and fresh heartbeat files; release only holds introduced by MIG2','Rollback: stop and verify Mac workers, preserve state, compare queue/log effects, then restart reviewed laptop plan'],
   command:`bash phaseD/mig_cutover.sh --execute --inventory ${snapshotFile} --readiness ${out}/readiness.json`},null,2));return;
 }
 const lock=path.join(out,'cutover.lock');fs.mkdirSync(out,{recursive:true});fs.mkdirSync(lock);
 let macStartAttempted=false;
 try{
  const checkpointFile=path.join(out,'cutover-checkpoint.json');
  if(args.includes('--rollback')){
   const checkpoint=JSON.parse(fs.readFileSync(checkpointFile));
   if(checkpoint.host!==host||checkpoint.work!==work)throw Error('Rollback host/work differs from recorded cutover');
   if(await macIdentity(host)!==checkpoint.macIdentity)throw Error('Rollback remote machine identity differs from checkpoint');
   await remote(host,`set -euo pipefail\n${macEnv}bash "$HPW_PD/stop_all_mac.sh"\n`);
   // Stop must be proved before any laptop restart. State effects require review.
   const active=await remote(host,`node --input-type=module <<'MIG2_STOP'\nimport fs from 'node:fs';import {procs} from '/Users/macstudio/hp-world-work/phaseD/sys.mjs';import {daemonPlan} from '/Users/macstudio/hp-world-work/phaseD/daemonctl.mjs';const root='/Users/macstudio/hp-world-work/phaseD/run';const all=procs();for(const f of fs.readdirSync(root).filter(n=>n.endsWith('.pid.json'))){const p=JSON.parse(fs.readFileSync(root+'/'+f));if(all.some(x=>x.pid===p.pid))throw Error('Mac worker remains');}for(const d of daemonPlan())if(/\\.(?:mjs|sh)$/.test(d.args[0]??'')&&all.some(p=>p.command.includes(d.args[0])))throw Error('Unmanaged Mac daemon remains: '+d.name);console.log('MAC_STOPPED');\nMIG2_STOP\n`);
   if(!active.includes('MAC_STOPPED'))throw Error('Mac stop verification failed');
   const reconciliationFile=get('--reconciliation',null);
   if(!reconciliationFile)throw Error('Mac stopped. Review any claimed/completed jobs and supply --reconciliation JSON before restarting laptop');
   const reconciliation=JSON.parse(fs.readFileSync(reconciliationFile));
   if(reconciliation.reconciled!==true||reconciliation.checkpoint!==checkpoint.id)throw Error('Rollback reconciliation must identify this checkpoint and confirm queue/log effects were reconciled');
   validateRestartPlan(checkpoint.snapshot);
   const present=await scan(work);checkpoint.restarted??=[];
   if(present.some(p=>!checkpoint.snapshot.processes.some(old=>sameIdentity(old,p))&&!checkpoint.restarted.some(old=>sameIdentity(old,p))))throw Error('Unowned laptop daemon present; duplicate restart refused');
   const surviving=checkpoint.snapshot.processes.filter(old=>present.some(p=>sameIdentity(old,p)));if(surviving.length)await stopExact(surviving);
   for(const item of checkpoint.snapshot.restartPlan){
    const seen=await scan(work);if(checkpoint.restarted.some(old=>old.sourcePid===item.sourcePid&&seen.some(p=>sameIdentity(old,p))))continue;
    const fd=fs.openSync(path.join(out,`rollback-${item.sourcePid}-${item.name}.log`),'a');const p=spawn(item.command,item.args,{cwd:item.cwd,env:{...process.env,...item.env},detached:true,stdio:['ignore',fd,fd]});await new Promise((r,j)=>{p.once('spawn',r);p.once('error',j);});p.unref();fs.closeSync(fd);
    const identity=(await scan(work)).find(row=>row.pid===p.pid);if(!identity)throw Error('Restarted PID identity could not be observed');checkpoint.restarted.push({...identity,sourcePid:item.sourcePid});save(checkpointFile,checkpoint);
   }
   const observed=await scan(work);for(const p of checkpoint.snapshot.restartPlan)if(!observed.some(o=>o.name===p.name))throw Error(`Laptop restart not observed: ${p.name}`);
   console.log('MIG_ROLLBACK_OK laptop orchestration restarted; checkpoint preserved');return;
  }
  const readinessFile=get('--readiness',path.join(out,'readiness.json'));
  const readiness=JSON.parse(fs.readFileSync(readinessFile));assertReady(readiness);
  const snapshot=JSON.parse(fs.readFileSync(snapshotFile));validateRestartPlan(snapshot);
  const inventoryAge=Date.now()-Date.parse(snapshot.created);if(!Number.isFinite(inventoryAge)||inventoryAge<0||inventoryAge>300000)throw Error('Refresh PID inventory within five minutes');
  const current=await scan(work);
  if(current.length!==snapshot.processes.length||snapshot.processes.some(p=>!current.some(c=>sameIdentity(p,c))))throw Error('Laptop process inventory changed; refresh and review');
  const pending=runningRecords(work);if(pending.length||(await scan(work,{workers:true})).length)throw Error(`Reconcile/drain running/sent/reviewing records and active review children before any stop (${pending.length} markers)`);
  // Check remote readiness before the laptop is touched.
  await remote(host,`set -euo pipefail\n${macEnv}test -f "$HPW_PD/start_all_mac.sh"\ntest -f "$HPW_PD/mig_install_mac.mjs"\ndocker image inspect hp-box:1 hp-box:2 >/dev/null\nbash "$HPW_PD/start_all_mac.sh" --dry\n`);
  const checkpoint={id:crypto.randomUUID(),at:new Date().toISOString(),host,work,macIdentity:await macIdentity(host),readinessSha256:digest(readinessFile),snapshot,phase:'laptop-stopping'};
  save(checkpointFile,checkpoint);
  console.log(await stopExact(snapshot.processes));checkpoint.phase='laptop-stopped';save(checkpointFile,checkpoint);
  if((await scan(work)).length)throw Error('An orchestration process respawned; Mac start refused');
  if(runningRecords(work).length)throw Error('A running record appeared during stop; Mac start refused');
  checkpoint.git=await syncRepo({repo:path.resolve(work,'../hp-world'),host});save(checkpointFile,checkpoint);
  const result=await sync({source:work,host,evidence:path.join(out,'sync-final.json')});
  if(result.raced)throw Error('Final snapshot changed while copying');
  if((await scan(work)).length||runningRecords(work).length||(await scan(work,{workers:true})).length)throw Error('Laptop consumer/work respawned during final synchronization');
  checkpoint.sync=result;checkpoint.phase='final-synced';save(checkpointFile,checkpoint);
  checkpoint.phase='mac-starting';save(checkpointFile,checkpoint);
  macStartAttempted=true;
  const macStarted=Date.now();
  await remote(host,`set -euo pipefail\n${macEnv}stage="$HPW_WORK/.migration/MIG2/laptop"\ncheckpoint="$HPW_WORK/.migration/MIG2/checkpoint-${checkpoint.id}"\nprepared="$HPW_WORK/.migration/MIG2/prepared-${checkpoint.id}"\n/bin/cp -cR "$stage" "$checkpoint"\n/bin/cp -cR "$checkpoint" "$prepared"\nnode "$HPW_PD/migrate_paths.mjs" --copy-root "$prepared" --dry\nnode "$HPW_PD/migrate_paths.mjs" --copy-root "$prepared"\nnode "$HPW_PD/mig_install_mac.mjs" --stage "$prepared" --final\nbash "$HPW_PD/start_all_mac.sh"\n`,{timeoutMs:900000});
  checkpoint.phase='mac-started-paused';save(checkpointFile,checkpoint);
  await new Promise(r=>setTimeout(r,15000));console.log(await heartbeat(host,macStarted));
  if((await scan(work)).length||(await scan(work,{workers:true})).length)throw Error('Laptop consumer/work respawned before Mac hold release');
  // Release only MIG2-created holds, preserving pre-existing laptop pauses.
  await remote(host,`node --input-type=module <<'MIG2_RELEASE'\nimport fs from 'node:fs';const root='/Users/macstudio/hp-world-work';const file=root+'/.migration/MIG2/holds.json';for(const rel of JSON.parse(fs.readFileSync(file))){const p=root+'/'+rel;if(fs.existsSync(p)&&fs.readFileSync(p,'utf8')==='MIG2 preparation\\n')fs.unlinkSync(p);}fs.writeFileSync(file,'[]');console.log('MIG2_HOLDS_RELEASED');\nMIG2_RELEASE\n`);
  checkpoint.phase='mac-active';save(checkpointFile,checkpoint);console.log(`MIG_CUTOVER_OK checkpoint=${checkpoint.id}`);
 }catch(e){
  const saved=path.join(out,'cutover-checkpoint.json');
  if(macStartAttempted&&fs.existsSync(saved)){
   const checkpoint=JSON.parse(fs.readFileSync(saved));
   if(['mac-starting','mac-started-paused','mac-active'].includes(checkpoint.phase)){
    try{await remote(host,`set -euo pipefail\n${macEnv}bash "$HPW_PD/stop_all_mac.sh"\n`);checkpoint.phase='mac-stopped-on-error';checkpoint.error=e.message;save(saved,checkpoint);}
    catch(stopError){console.error('MAC_STOP_FAILED '+stopError.message);}
   }
  }
  console.error('MIG_CUTOVER_STOPPED '+e.message);console.error('Inspect cutover-checkpoint.json; if laptop was stopped, use --rollback after reconciliation.');throw e;
 }
 finally{fs.rmdirSync(lock);}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});

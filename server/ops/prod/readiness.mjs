import { verifySet, hashFile } from './archive.mjs';
import { TASKS } from './schedule.mjs';
import path from 'node:path';
import { readJson, loadConfig, stateFile, fresh, createRunner, cliArgs, isMain, main, validateLocations } from './lib.mjs';
export const MISSING_REASONS = Object.freeze({
 offsiteBackup:'No verified complete backup on an off-machine target; same-disk release backups do not qualify.',
 schedule:'No receipt proving all four OPS1 scheduled tasks are installed.',
 restoreDrill:'No successful restore drill fetched from an off-machine target.',
 watchdog:'No watchdog heartbeat and durable probe state.',
 rollbackImage:'No pinned previousImage/previousBuild with a verified exported rollback image.',
 authSnapshot:'No authenticated snapshot of auth.users and auth.identities.',
});
export const AUTH_PRIVILEGE_SQL = "BEGIN READ ONLY; SELECT has_table_privilege(current_user, 'auth.users', 'SELECT') AS users_select, has_table_privilege(current_user, 'auth.identities', 'SELECT') AS identities_select; ROLLBACK;";
export async function audit(c, { now=Date.now(), docker=false, run=createRunner() }={}) {
 const out=Object.fromEntries(Object.entries(MISSING_REASONS).map(([k,v])=>[k,{status:'missing',reasons:[v]}]));
 const set=(k,ok,reasons=[])=>out[k]={status:ok?'ready':'stale',reasons};
 const backup=readJson(stateFile(c,'backup-status'),{}),drill=readJson(stateFile(c,'restore-drill-status'),{}),rollback=readJson(stateFile(c,'rollback-status'),{});
 const release=readJson(c.releaseState,{}), schedule=readJson(stateFile(c,'schedule-status'),{}),beat=readJson(stateFile(c,'watchdog-heartbeat'),{}),watch=readJson(stateFile(c,'watchdog-state'),{});
 const complete=backup.targets && c.targets.length && c.targets.every(t=>backup.targets[t.id]?.sets?.some(s=>s.id===backup.set && s.verified));
 let accessible=!!complete;
 if(complete)try{validateLocations(c);}catch{accessible=false;}
 if(complete) for(const t of c.targets.filter(t=>t.kind==='dir')) {
  try { await verifySet(path.join(t.path,'set-'+backup.set),backup.manifestSha256); }
  catch{accessible=false;}
 }
 if(complete) set('offsiteBackup',accessible&&!backup.lastError&&!backup.retentionError&&!backup.retentionPending&&fresh(backup.lastSuccessUtc,26*3600000,now),[...(!accessible?['Target manifest missing or changed.']:[]),...(backup.lastError?['Latest backup attempt failed.']:[]),...(backup.retentionError||backup.retentionPending?['Backup verified; retention maintenance needs inspection.']:[]),...(!fresh(backup.lastSuccessUtc,26*3600000,now)?['Backup is older than 26 hours.']:[]),...c.targets.filter(t=>t.offMachine==='onedrive').map(()=> 'OneDrive counts as off-machine only while sync is on; verify cloud completion on the host.'),...c.targets.filter(t=>t.kind==='ssh').map(()=> 'SSH receipt is from the last verified transfer; readiness does not contact the host.')]);
 if(schedule.installed===true&&Array.isArray(schedule.tasks)&&schedule.tasks.length===4&&new Set(schedule.tasks).size===4&&TASKS.every(t=>schedule.tasks.includes(t.name)))set('schedule',schedule.opsExport===c.opsExport,schedule.opsExport===c.opsExport?[]:['Installed tasks point to another ops export.']);
 if(drill.lastSuccessUtc&&drill.from&&drill.set) set('restoreDrill',!drill.degraded&&!drill.lastError&&fresh(drill.lastSuccessUtc,8*86400000,now),drill.degraded?['Auth stub used; full Auth restore still required.']:drill.lastError?['Latest drill failed.']:fresh(drill.lastSuccessUtc,8*86400000,now)?[]:['Restore drill is older than 8 days.']);
 if(beat.at&&watch.at) set('watchdog',fresh(beat.at,c.loopSeconds*3000,now),fresh(beat.at,c.loopSeconds*3000,now)?[watch.desired==='intentionally_off'?'Serving flag absent: game intentionally off.':'Serving flag present.']:['Watchdog missed three loops.']);
 if(release.previousImage&&release.previousBuild&&rollback.exported&&rollback.verdict==='compatible'){
  let exportPresent=/^rollback-[a-f0-9]{12}-\d{8}T\d{9}Z\.tar\.gz$/.test(rollback.artifact||'')&&/^[a-f0-9]{64}$/.test(rollback.sha256||'')&&c.targets.length>0;
  if(exportPresent)for(const target of c.targets.filter(t=>t.kind==='dir'))try{const file=path.join(target.path,rollback.artifact),m=readJson(file+'.json');if(m.sha256!==rollback.sha256||await hashFile(file)!==rollback.sha256)exportPresent=false;}catch{exportPresent=false;}
  const compatible=exportPresent&&rollback.image===release.previousImage&&rollback.revision===release.previousBuild&&fresh(rollback.verifiedUtc,7*86400000,now);
  set('rollbackImage',compatible,compatible?[]:['Rollback export missing/changed, verification older than 7 days, or pin mismatch.']);
 }
 if(backup.authVerified&&complete)set('authSnapshot',accessible&&fresh(backup.lastSuccessUtc,26*3600000,now),accessible&&fresh(backup.lastSuccessUtc,26*3600000,now)?[]:['Auth snapshot unavailable or older than 26 hours.']);
 if(docker)await run('docker',['image','inspect',release.image]);
 return out;
}
if(isMain(import.meta.url))main(async()=>{
 const args=process.argv.slice(2);if(args[0]?.startsWith('--'))args.unshift('audit');const o=cliArgs(args);
 const c=loadConfig(o.config,{fixture:!!o.fixture});const r=await audit(c,{docker:!!o.docker,now:o.at?Date.parse(o.at):Date.now()});
 if(o.json)console.log(JSON.stringify(r,null,2));else for(const [k,v]of Object.entries(r))console.log(`${k}: ${v.status} — ${v.reasons.join(' ')}`);
});

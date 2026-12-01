import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { assertOperationAvailable, assertFixtureMode, createRunner, loadConfig, readJson, atomicJson, stateFile, stamp, fresh, validateLocations, withOperation, TAG_RE, cliArgs, isMain, main } from './lib.mjs';
import { hashFile } from './archive.mjs';
import { putFilePair, remote, remoteQuote } from './targets.mjs';
import { validateMigrations } from './drill-db.mjs';
export const MIGRATIONS_CODE="import('./src/db/migrate.js').then(({listMigrations})=>console.log(JSON.stringify(listMigrations().map(({version,checksum})=>({version,checksum}))))).catch(()=>process.exit(1))";
const imageId=/^(?:sha256:)?[a-f0-9]{12,64}$/;
const artifactRE=/^rollback-[a-f0-9]{12}-(\d{8}T\d{9}Z)\.tar\.gz$/;
export function subsetVerdict(image,db){
 const known=validateMigrations(db),required=validateMigrations(image);const missing=required.filter(m=>!known.some(r=>r.version===m.version&&r.checksum===m.checksum)).map(m=>m.version);
 return {verdict:missing.length?'incompatible':'compatible',missing};
}
export async function selectCandidate(c,run,{image,dryRun=run.dryRun}={}){
 const release=readJson(c.releaseState);if(!/^[a-f0-9]{40}$/.test(release.releaseSha))throw new Error('Invalid release revision');
 const listing=await run('docker',['image','ls','--no-trunc','--format','{{json .}}','hpworld-game']);
 let ids=dryRun?[image||'a'.repeat(64)]:image?[image]:[...new Set(listing.stdout.split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line)).filter(v=>/^prod-[a-f0-9]{40}$/.test(v.Tag)).map(v=>v.ID))];
 if(ids.some(id=>!imageId.test(id)))throw new Error('Use an immutable image id');
 const candidates=[];
 for(const id of ids){
  const inspected=await run('docker',['image','inspect','--format','{{json .}}',id]);
  const v=dryRun?{Id:id,RepoTags:['hpworld-game:prod-'+'a'.repeat(40)],Created:'2026-10-28T00:00:00Z',Config:{Labels:{'org.opencontainers.image.revision':'a'.repeat(40)}}}:JSON.parse(inspected.stdout);
  const revision=v.Config?.Labels?.['org.opencontainers.image.revision'];if(!/^[a-f0-9]{40}$/.test(revision||'')||!imageId.test(v.Id||''))continue;
  if(!image&&(revision===release.releaseSha||v.RepoTags?.includes(release.image)))continue;
  try{const r=await run('git',['-C',c.repo,'merge-base','--is-ancestor',revision,release.releaseSha]);if(r.code!=null&&r.code!==0)continue;}catch{continue;}
  candidates.push({id:v.Id,revision,image:'hpworld-game:rollback-known-good-'+revision.slice(0,12),createdUtc:v.Created});
 }
 candidates.sort((a,b)=>Date.parse(b.createdUtc)-Date.parse(a.createdUtc));if(!candidates.length)throw new Error('No ancestor production image with full revision label');return candidates[0];
}
async function trimRollback(run,t){
 let names;
 if(t.kind==='dir')names=fs.readdirSync(t.path).filter(n=>artifactRE.test(n));
 else names=(await remote(run,t,`find ${remoteQuote(t.path)} -mindepth 1 -maxdepth 1 -type f -name 'rollback-*.tar.gz' -printf '%f\\n'`)).stdout.split(/\r?\n/).filter(n=>artifactRE.test(n));
 const complete=[];
 for(const name of names){try{
  let m,digest;
  if(t.kind==='dir'){const f=path.join(t.path,name);if(fs.lstatSync(f).isSymbolicLink())continue;m=readJson(f+'.json');digest=await hashFile(f);}
  else{m=JSON.parse((await remote(run,t,`cat -- ${remoteQuote(t.path+'/'+name+'.json')}`)).stdout);digest=(await remote(run,t,`sha256sum -- ${remoteQuote(t.path+'/'+name)}`)).stdout.trim().split(/\s+/)[0];}
  if(m.name===name&&m.sha256===digest)complete.push(name);
 }catch{/* incomplete export is retained */}}
 complete.sort((a,b)=>artifactRE.exec(b)[1].localeCompare(artifactRE.exec(a)[1]));
 for(const name of complete.slice(2)){
  assertOperationAvailable();
  if(t.kind==='dir'){fs.rmSync(path.join(t.path,name));fs.rmSync(path.join(t.path,name+'.json'));}
  else await remote(run,t,`rm -- ${remoteQuote(t.path+'/'+name)} ${remoteQuote(t.path+'/'+name+'.json')}`);
 }
}
export async function rollback(c,action,{run=createRunner(),dryRun=run.dryRun,image,apply=false,replace=false,now=Date.now(),locked}={}){
 if(!['plan','capture','verify','pin'].includes(action))throw new Error('Use plan|capture|verify|pin');
 return withOperation(c,'rollback',async()=>{
  const previous=readJson(stateFile(c,'rollback-status'),{});
  if(action==='pin'){
   const release=readJson(c.releaseState);
   if(!dryRun&&(!apply||previous.verdict!=='compatible'||!previous.exported||!fresh(previous.verifiedUtc,7*86400000,now)||!TAG_RE.test(previous.image||'')||!/^[a-f0-9]{40}$/.test(previous.revision||'')))throw new Error('Pin requires --apply and fresh compatible exported image');
   if(!replace&&(release.previousImage!=null||release.previousBuild!=null))throw new Error('Existing pin requires --replace');
   if(!dryRun){const drill=readJson(stateFile(c,'restore-drill-status'),{});if(previous.drillSet!==drill.set||previous.drillManifestSha256!==drill.manifestSha256||drill.lastError||drill.degraded)throw new Error('Re-verify rollback against current successful drill');}
   const tag=previous.image||(dryRun?'hpworld-game:rollback-known-good-aaaaaaaaaaaa':null),revision=previous.revision||(dryRun?'a'.repeat(40):null);
   // Re-check immutable identity before changing release-state.
   const inspect=await run('docker',['image','inspect','--format','{{json .}}',tag]);
   if(!dryRun){const v=JSON.parse(inspect.stdout);if(v.Id!==previous.id||v.Config?.Labels?.['org.opencontainers.image.revision']!==revision)throw new Error('Pinned tag changed since verification');}
   if(dryRun){console.log(JSON.stringify({action:'atomic-pin-after-compatible-verification',fields:{previousImage:tag,previousBuild:revision},backup:c.releaseState+'.bak-'+stamp(now),preserveBom:true}));return {state:'planned'};}
   assertOperationAvailable();const bytes=fs.readFileSync(c.releaseState),bak=c.releaseState+'.bak-'+stamp(now);fs.writeFileSync(bak,bytes,{flag:'wx',mode:0o600});const fd=fs.openSync(bak,'r+');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
   atomicJson(c.releaseState,{...release,previousImage:tag,previousBuild:revision},{bom:bytes.subarray(0,3).equals(Buffer.from([0xef,0xbb,0xbf]))});return {state:'pinned',image:tag,revision};
  }
  let candidate;
  if(action==='verify'&&previous.image&&!image)candidate=previous;else candidate=await selectCandidate(c,run,{image,dryRun});
  if(action==='plan')return candidate;
  if(action==='capture'){
   validateLocations(c);const file=path.join(c.stagingDir,`rollback-${candidate.revision.slice(0,12)}-${stamp(now)}.tar.gz`);
   if(!dryRun)fs.mkdirSync(c.stagingDir,{recursive:true,mode:0o700});
   // Never overwrite an existing tag that resolves to a different immutable image.
   if(!dryRun){let existing;try{existing=await run('docker',['image','inspect','--format','{{json .}}',candidate.image]);}catch{/* a new tag */}if(existing&&JSON.parse(existing.stdout).Id!==candidate.id)throw new Error('Rollback tag collision');}
   await run('docker',['image','tag',candidate.id,candidate.image]);
   await run('docker',['save',candidate.image],{gzipFile:file,timeoutMs:900000});
   let digest;if(!dryRun){digest=await hashFile(file);atomicJson(file+'.json',{version:1,name:path.basename(file),sha256:digest,bytes:fs.statSync(file).size,revision:candidate.revision,image:candidate.image,id:candidate.id,createdUtc:new Date(now).toISOString()});}
   for(const t of c.targets)await putFilePair(run,t,file,file+'.json',{dryRun});
   if(!dryRun){const status={...candidate,exported:true,exportedUtc:new Date(now).toISOString(),artifact:path.basename(file),sha256:digest,targets:c.targets.map(t=>t.id),verdict:null,retentionPending:true};atomicJson(stateFile(c,'rollback-status'),status);for(const t of c.targets)try{await trimRollback(run,t);}catch{status.retentionError=true;}status.retentionPending=false;try{atomicJson(stateFile(c,'rollback-status'),status);}catch{status.retentionError=true;}return status;}
   console.log(JSON.stringify({action:'rollback-retention-after-verified-copy',keep:2}));return {state:'planned',...candidate};
  }
  const drill=readJson(stateFile(c,'restore-drill-status'),{});
  if(!dryRun&&(!drill.lastSuccessUtc||drill.degraded||drill.lastError||!fresh(drill.lastSuccessUtc,8*86400000,now)))throw new Error('Successful full restore drill required');
  if(!dryRun)atomicJson(stateFile(c,'rollback-status'),{...candidate,verdict:'verification_pending',verifiedUtc:null});
  const inspected=await run('docker',['image','inspect','--format','{{json .}}',candidate.image]);
  if(!dryRun){const v=JSON.parse(inspected.stdout);if(v.Id!==candidate.id||v.Config?.Labels?.['org.opencontainers.image.revision']!==candidate.revision)throw new Error('Rollback image identity mismatch');}
  const r=await run('docker',['run','--rm','--name','hp-ops1-verify-'+(dryRun?'plan':crypto.randomBytes(6).toString('hex')),'--label','hp.ops1=verify','--network','none','--read-only','--pull','never','--entrypoint','node',candidate.image,'-e',MIGRATIONS_CODE]);
  if(dryRun){console.log(JSON.stringify({action:'compare-image-migrations-subset-of-last-drill',maxPinAgeDays:7}));return {state:'planned'};}
  const verdict=subsetVerdict(JSON.parse(r.stdout),drill.migrations);const status={...candidate,...verdict,lastError:null,verifiedUtc:new Date(now).toISOString(),drillSet:drill.set,drillManifestSha256:drill.manifestSha256};atomicJson(stateFile(c,'rollback-status'),status);return status;
 },{dryRun,locked});
}
if(isMain(import.meta.url))main(async()=>{const o=cliArgs(),dryRun=!!o['dry-run'];assertFixtureMode(o,dryRun);const result=await rollback(loadConfig(o.config,{fixture:!!o.fixture}),o.action,{run:createRunner({dryRun}),dryRun,image:o.image,apply:!!o.apply,replace:!!o.replace});console.log(JSON.stringify(result));if(result.verdict==='incompatible')process.exitCode=1;});

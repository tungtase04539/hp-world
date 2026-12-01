import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { assertOperationAvailable, assertFixtureMode, loadConfig, createRunner, atomicJson, readJson, stateFile, journal, withOperation, validateLocations, SET_RE, cliArgs, isMain, main } from './lib.mjs';
import { fetchSet, completeSets } from './targets.mjs';
import { verifySet, readKey, authenticateSet, openBytes } from './archive.mjs';
import { gameClient, storageClient } from './clients.mjs';
import { openLocal, INIT_SQL, checkRestored } from './drill-db.mjs';
export function parsePort(stdout){const lines=stdout.trim().split(/\r?\n/);if(lines.length!==1||!/^127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(lines[0]))throw new Error('Drill port must bind only loopback');const n=Number(lines[0].split(':')[1]);if(n>65535)throw new Error('Invalid drill port');return n;}
export function extractAccountIds(sql){
 const block=/^COPY game\.accounts \(([^)]+)\) FROM stdin;\r?\n([\s\S]*?)^\\\.$/m.exec(sql);if(!block)throw new Error('Cannot extract account UUIDs from archive');
 const columns=block[1].split(/,\s*/).map(s=>s.replaceAll('"','')),i=columns.indexOf('id');if(i<0)throw new Error('No account UUID column');
 const ids=block[2].trim().split(/\r?\n/).filter(Boolean).map(line=>line.split('\t')[i]);if(!ids.length||ids.some(id=>!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)))throw new Error('Invalid account UUIDs');return [...new Set(ids)];
}
export async function archiveSql(run,c,tail,stdin,{dryRun=run.dryRun,platform=process.platform}={}) {
 // pg_restore parses custom-format bytes without connecting to ANY database.
 // SQL stays in memory, then pg sends it to the validated loopback connection.
 let cmd='docker',args=['run','--rm','--name','hp-ops1-client-'+(dryRun?'plan':crypto.randomBytes(6).toString('hex')),'--label','hp.ops1=client','--pull','never','--network','none','-i','postgres:17','pg_restore','--file=-',...tail];
 if(c.pgBinDir){cmd=path.join(c.pgBinDir,'pg_restore'+(platform==='win32'?'.exe':''));const v=await run(cmd,['--version']);if(!dryRun&&!/\(PostgreSQL\) 17\./.test(v.stdout))throw new Error('PG17 native client required');args=['--file=-',...tail];}
 return run(cmd,args,{stdin,timeoutMs:900000,maxBytes:256*1024*1024});
}
export function stripPsqlMeta(sql){
 // PG17.6+ emits \restrict/\unrestrict; they are psql guards, not SQL.
 const lines=sql.split(/\r?\n/);return lines.filter(line=>!/^\\(?:un)?restrict [A-Za-z0-9]+$/.test(line)).join('\n');
}
async function restoreAuth(run,c,file,port,key,db,opts){
 const clear=opts.dryRun?undefined:openBytes(fs.readFileSync(file),key);
 // Schema DDL through pg has no COPY protocol. Use pg_restore for DDL and
 // a second data-only SQL stream parsed into parameterized inserts below.
 const schema=await archiveSql(run,c,['--no-owner','--no-privileges','--schema=auth','--table=users','--table=identities','--section=pre-data'],clear,opts);
 if(!opts.dryRun)await db.query(stripPsqlMeta(schema.stdout));
 const data=await archiveSql(run,c,['--no-owner','--no-privileges','--schema=auth','--table=users','--table=identities','--data-only'],clear,opts);
 if(!opts.dryRun)await insertCopies(db,data.stdout,'auth',new Set(['users','identities']));
}
export function copyBlocks(sql,schema){
 const blocks=[];const re=/^COPY ([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*) \(([^)]+)\) FROM stdin;\r?\n([\s\S]*?)^\\\.$/gm;let m;
 while((m=re.exec(sql)))if(m[1]===schema)blocks.push({table:m[2],columns:m[3].split(/,\s*/).map(c=>c.replaceAll('"','')),rows:m[4].replace(/\r?\n$/,'').split(/\r?\n/).filter(Boolean).map(r=>r.split('\t'))});return blocks;
}
export function unescapeCopy(v){if(v==='\\N')return null;return v.replace(/\\([0-7]{1,3}|x[0-9a-fA-F]{1,2}|.)/g,(_,x)=>/^[0-7]/.test(x)?String.fromCharCode(parseInt(x,8)):x[0]==='x'?String.fromCharCode(parseInt(x.slice(1),16)):({b:'\b',f:'\f',n:'\n',r:'\r',t:'\t',v:'\v','\\':'\\'}[x]??x));}
export async function insertCopies(db,sql,schema,allowed){
 const blocks=copyBlocks(sql,schema);if(!blocks.length)throw new Error('No selected Auth COPY data');
 for(const b of blocks){if(!allowed.has(b.table)||b.columns.some(c=>!/^[a-z_][a-z0-9_]*$/.test(c)))throw new Error('Unexpected Auth table');
  // Generated columns are excluded by pg_dump's COPY column list.
  for(const row of b.rows){if(row.length!==b.columns.length)throw new Error('Invalid COPY row');await db.query(`INSERT INTO ${schema}."${b.table}" (${b.columns.map(c=>'"'+c+'"').join(',')}) VALUES (${row.map((_,i)=>'$'+(i+1)).join(',')})`,row.map(unescapeCopy));}
 }
}
export async function compareArchiveTables(db,blocks,tables){
 const observed={};
 for(const [name,expected]of Object.entries(tables)){
  const b=blocks.find(b=>b.table===name);
  if(!b||b.rows.length!==expected.count||!/^[a-z_][a-z0-9_]*$/.test(name)||b.columns.some(c=>!/^[a-z_][a-z0-9_]*$/.test(c)))throw new Error('Archive table count mismatch');
  // Rehydrate COPY values with PostgreSQL's real types and generated columns.
  // No production query, no FK/trigger replay, no cleartext intermediate file.
  await db.query(`CREATE TEMP TABLE hp_ops1_expected (LIKE game."${name}" INCLUDING GENERATED)`);
  try{
   for(const row of b.rows){if(row.length!==b.columns.length)throw new Error('Invalid archive row');await db.query(`INSERT INTO pg_temp.hp_ops1_expected (${b.columns.map(c=>'"'+c+'"').join(',')}) VALUES (${row.map((_,i)=>'$'+(i+1)).join(',')})`,row.map(unescapeCopy));}
   const rows=(await db.query('SELECT row_to_json(t)::text AS row FROM pg_temp.hp_ops1_expected t')).rows.map(r=>r.row).sort();
   const digest=crypto.createHash('sha256').update(rows.join('\n')).digest('hex');if(rows.length!==expected.count||digest!==expected.sha256)throw new Error('Archive table hash mismatch');observed[name]={count:rows.length,sha256:digest};
  }finally{await db.query('DROP TABLE pg_temp.hp_ops1_expected');}
 }
 if(blocks.some(b=>!Object.hasOwn(tables,b.table)))throw new Error('Archive contains an unrestored game table');
 return observed;
}
export async function cleanupDrill(run,name,{dryRun=run.dryRun}={}){
 const r=await run('docker',['inspect','--format','{{json .}}',name]);
 if(!dryRun){const v=JSON.parse(r.stdout);if(v.Name!=='/'+name||v.Config?.Labels?.['hp.ops1']!=='drill')throw new Error('Cleanup label/name mismatch; no removal attempted');}
 await run('docker',['rm','-f','-v',name],{cleanupName:name});
}
export async function restoreDrill(c,{run=createRunner(),dryRun=run.dryRun,now=Date.now(),set='latest',from,locked,connect=openLocal,wait=ms=>new Promise(r=>setTimeout(r,ms)),platform=process.platform}={}){
 return withOperation(c,'restore-drill',async()=>{
  validateLocations(c);const target=from?c.targets.find(t=>t.id===from):c.targets[0];if(!target)throw new Error('Unknown off-machine target');
  const backup=readJson(stateFile(c,'backup-status'),{});
  let id=set;if(id==='latest'){const sets=dryRun?backup.targets?.[target.id]?.sets?.map(s=>s.id)||[]:await completeSets(run,target);id=sets.sort().at(-1)|| (dryRun?'20261104T110000000Z':null);}
  if(!SET_RE.test(id||''))throw new Error('No complete off-machine backup set');
  const suffix=dryRun?'plan':crypto.randomBytes(8).toString('hex'),name='hp-ops1-drill-'+suffix;
  const scratch=path.join(c.scratchDir,'hp-ops1-'+suffix),dir=path.join(scratch,'set-'+id);let attempted=false,db,failed=false,result,cleanupError=false;
  const started=Date.now(),old=readJson(stateFile(c,'restore-drill-status'),{});
  try{
   if(!dryRun)fs.mkdirSync(scratch,{recursive:true,mode:0o700});
   await fetchSet(run,target,id,dir,{dryRun});let verified,key,degraded=false;
   if(!dryRun){
    const expected=fs.readFileSync(path.join(dir,'manifest.sha256'),'utf8').trim();if(!/^[a-f0-9]{64}$/.test(expected))throw new Error('Invalid manifest digest');
    if(backup.set===id&&backup.manifestSha256!==expected)throw new Error('Off-machine manifest differs from backup receipt');
    verified=await verifySet(dir,expected,{allowMissingAuth:true});
    if(verified.manifest.files.filter(f=>!f.name.startsWith('storage-')).some(f=>f.bytes>128*1024*1024))throw new Error('DB archive exceeds bounded in-memory drill limit');
    key=readKey(c.keyFile);await authenticateSet(dir,verified.manifest,key);
    degraded=!verified.manifest.files.some(f=>f.name===`auth-${id}.dump.enc`);
   }else console.log(JSON.stringify({action:'verify-manifest-and-all-GCM',source:target.id,set:id}));
   attempted=true;
   await run('docker',['run','-d','--pull','never','--name',name,'--label','hp.ops1=drill','-p','127.0.0.1::5432','--memory','512m','--cpus','1','--tmpfs','/var/lib/postgresql/data:rw,noexec,nosuid,size=384m','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);
   const portResult=await run('docker',['port',name,'5432/tcp']);const port=dryRun?15432:parsePort(portResult.stdout);
   if(!dryRun){for(let attempt=0;attempt<40;attempt++){try{db=await connect(port);break;}catch{if(attempt===39)throw new Error('Local PostgreSQL not ready');await wait(500);}}assertOperationAvailable();await db.query(INIT_SQL);}
   else console.log(JSON.stringify({action:'local-sql',host:'127.0.0.1',port,sql:INIT_SQL}));
   if(!degraded){await restoreAuth(run,c,path.join(dir,`auth-${id}.dump.enc`),port,key,db,{dryRun,platform});if(!dryRun)await db.query('ALTER TABLE auth.users ADD PRIMARY KEY (id)');}
   else{
    const clear=openBytes(fs.readFileSync(path.join(dir,`game-${id}.dump.enc`)),key);
    const r=await archiveSql(run,c,['--data-only','--table=accounts','--schema=game'],clear,{platform});
    const ids=extractAccountIds(r.stdout);await db.query('CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE TABLE auth.identities(id text PRIMARY KEY, user_id uuid REFERENCES auth.users(id))');
    for(const id of ids)await db.query('INSERT INTO auth.users(id) VALUES ($1)',[id]);
   }
   const urlFile=path.join(scratch,'local-url.txt');
   if(!dryRun)fs.writeFileSync(urlFile,`postgres://postgres@127.0.0.1:${port}/postgres`,{mode:0o600,flag:'wx'});
   await gameClient(run,c,'restore',path.join(dir,`game-${id}.dump.enc`),{urlFile,native:!!c.pgBinDir,platform});
   let checks={};if(!dryRun){
    checks=await checkRestored(db);
    const source=await archiveSql(run,c,['--data-only','--schema=game'],openBytes(fs.readFileSync(path.join(dir,`game-${id}.dump.enc`)),key),{platform});
    const blocks=copyBlocks(source.stdout,'game'),block=blocks.find(b=>b.table==='schema_migrations');if(!block)throw new Error('Migration data absent in archive');
    const versions=block.rows.map(r=>({version:Number(r[block.columns.indexOf('version')]),checksum:r[block.columns.indexOf('checksum')]})).sort((a,b)=>a.version-b.version);
    if(JSON.stringify(versions)!==JSON.stringify(checks.migrations))throw new Error('Restored migrations differ from archive');
    checks.archiveComparison=await compareArchiveTables(db,blocks,checks.tables);
   }else console.log(JSON.stringify({action:'check-local-db',checks:['schema_migrations versions+checksums','per-table count+sha256 compared to archive COPY with PostgreSQL types','FORCE RLS on every game table','game.accounts non-empty']}));
   await storageClient(run,c,'verify',path.join(dir,'storage-'+id));
   result={lastSuccessUtc:degraded?(old.lastSuccessUtc||null):new Date(now).toISOString(),lastSuccessfulSet:degraded?(old.lastSuccessfulSet||(!old.degraded?old.set:null)||null):id,set:id,from:target.id,manifestSha256:verified?.manifestSha256,degraded,rtoMs:Date.now()-started,...checks,lastError:null};
  }catch{failed=true;result={...old,lastAttemptUtc:new Date(now).toISOString(),lastError:'Restore drill failed; inspect local prerequisites and backup integrity.'};}
  finally{
   try{await db?.end();}catch{failed=true;}
   if(attempted)try{await cleanupDrill(run,name,{dryRun});}catch{failed=true;cleanupError=true;}
   if(!dryRun){try{fs.rmSync(scratch,{recursive:true,force:true});}catch{failed=true;cleanupError=true;}
    result={...result,cleanup:cleanupError?'failed_label_checked_cleanup':'complete'};
    if(failed)result={...old,lastAttemptUtc:new Date(now).toISOString(),lastError:'Restore drill failed'+(cleanupError?'; cleanup requires inspection of exact hp-ops1 container.':'.'),cleanup:result.cleanup};
    atomicJson(stateFile(c,'restore-drill-status'),result);journal(c,failed||result.degraded?'restore_drill':'restore_drill_ok',now);
   }
  }
  if(failed)throw new Error('Restore drill failed (details suppressed)');return dryRun?{state:'planned',set:id,from:target.id}:result;
 },{dryRun,locked});
}
if(isMain(import.meta.url))main(async()=>{const o=cliArgs();if(!['plan','run'].includes(o.action))throw new Error('Use plan|run');const dryRun=o.action==='plan'||!!o['dry-run'];assertFixtureMode(o,dryRun);const result=await restoreDrill(loadConfig(o.config,{fixture:!!o.fixture}),{run:createRunner({dryRun}),dryRun,set:o.set||'latest',from:o.from});console.log(JSON.stringify(result));if(result.degraded)process.exitCode=2;});

// Explicitly invoked, isolated process-crash experiment. Importing is inert.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash, createHmac, randomBytes, randomUUID} from 'node:crypto';
import {fork, execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const FILE = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(FILE), '../..');
const MAX_ROWS = 50000, MAX_BYTES = 32 * 1024 * 1024;
const fail = code => { throw new Error('nx115_' + code); };
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const canonical = v => JSON.stringify(sortValue(v));
function sortValue(v) {
  if (Array.isArray(v)) return v.map(sortValue);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k,sortValue(v[k])]));
  return v;
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function codeOf(e) { return /^nx115_[a-z0-9_]{1,90}$/.test(e?.message) ? e.message : 'nx115_internal'; }
async function bounded(promise, ms, code) {
  let timer;
  try { return await Promise.race([promise, new Promise((_,reject) => { timer=setTimeout(() => reject(new Error('nx115_'+code)),ms); })]); }
  finally { clearTimeout(timer); }
}
function integer(n, min, max) { return Number.isSafeInteger(n) && n >= min && n <= max; }
function noLinks(p) {
  for (let current=path.resolve(p);;) {
    try { if (fs.lstatSync(current).isSymbolicLink()) fail('symlink'); }
    catch(e) { if(e.code!=='ENOENT') throw e; }
    const parent=path.dirname(current); if(parent===current) break; current=parent;
  }
}
function ownDirectory(value) {
  if (typeof value!=='string' || !path.isAbsolute(value) || value.includes('://') || value.includes('\0')) fail('argument_out_dir');
  const dir=path.resolve(value); noLinks(dir);
  if (fs.existsSync(dir)) fail('run_exists');
  if(dir===ROOT || dir.startsWith(ROOT+path.sep)) fail('argument_out_inside_repo');
  if (!fs.statSync(path.dirname(dir)).isDirectory()) fail('argument_out_parent');
  fs.mkdirSync(dir,{mode:0o700});
  fs.writeFileSync(path.join(dir,'ownership.json'),canonical({schema:'nx115_owned_v1',createdAt:new Date().toISOString()})+'\n',{flag:'wx',mode:0o600});
  return dir;
}
function jsonFile(dir, name, value) {
  const bytes=canonical(value)+'\n'; if(Buffer.byteLength(bytes)>4*1024*1024) fail('summary_byte_limit');
  fs.writeFileSync(path.join(dir,name),bytes,{flag:'wx',mode:0o600});
}
function fingerprint(dir) {
  const db=path.join(dir,'db'); noLinks(db);
  const stat=fs.statSync(db),version=fs.readFileSync(path.join(db,'PG_VERSION'));
  return sha(canonical({path:sha(db),dev:stat.dev,ino:stat.ino,version:sha(version)}));
}
function sourceIdentity() {
  const git=(...args)=>execFileSync('git',args,{cwd:ROOT,encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});
  const baseHash=git('rev-parse','HEAD').trim(); if(!/^[a-f0-9]{40}$/.test(baseHash)) fail('source_identity');
  const digest=createHash('sha256');
  for(const name of git('ls-files','-z','--','server/src','js/shared','content').split('\0').filter(Boolean).sort()) {
    const bytes=fs.readFileSync(path.join(ROOT,name)); digest.update(name+'\0'+bytes.length+'\0'); digest.update(bytes);
  }
  return {baseHash,sourceHash:digest.digest('hex'),controllerHash:sha(fs.readFileSync(FILE)),captureHarnessHash:sha(fs.readFileSync(path.join(ROOT,'server/bots/v2_scenarios.mjs'))),sourceScheme:'nxz_source_v1',configScheme:'nxz_config_v1'};
}
function configProjection(v, dir) {
  if(Array.isArray(v)) return v.map(x=>configProjection(x,dir));
  if(v && typeof v==='object') return Object.fromEntries(Object.keys(v).sort()
    .filter(k=>!/(?:secret|password|token|private|credential|^port$|^ports$)/i.test(k))
    .map(k=>[k,configProjection(v[k],dir)]));
  if(typeof v==='string') return v.split(path.join(dir,'db')).join('<run>/db').split(dir).join('<run>').split(ROOT).join('<repo>');
  return v;
}
function preloadArgs() {
  const out=[];
  for(let i=0;i<process.execArgv.length;i++) {
    const a=process.execArgv[i];
    if(/^(--import|--require|-r|--loader|--experimental-loader)$/.test(a)) out.push(a,process.execArgv[++i]);
    else if(/^--(import|require|loader|experimental-loader)=/.test(a)) out.push(a);
  }
  return out;
}
function createWorker() {
  const child=fork(FILE,['--nx115-private-worker'],{execArgv:preloadArgs(),stdio:['ignore','ignore','pipe','ipc'],serialization:'advanced'});
  let sequence=0,ended=false,exitResult,stderrBytes=0;
  const pending=new Map(),stderrDigest=createHash('sha256');
  child.stderr.on('data',b=>{stderrBytes+=b.length;stderrDigest.update(b);});
  const exited=new Promise(resolve=>child.once('exit',(code,signal)=>{
    ended=true; exitResult={code,signal,at:new Date().toISOString()};
    for(const p of pending.values()) {clearTimeout(p.timer);p.reject(new Error('nx115_worker_exit'));} pending.clear();resolve(exitResult);
  }));
  child.on('error',()=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(new Error('nx115_worker_spawn'));}pending.clear();});
  child.on('message',m=>{
    const p=pending.get(m?.id); if(!p) return; pending.delete(m.id);clearTimeout(p.timer);
    m.error?p.reject(new Error(m.error)):p.resolve(m.value);
  });
  return {child,exited,
    call(command,data,ms=60000) {
      if(ended||!child.connected) return Promise.reject(new Error('nx115_worker_exit'));
      if(pending.size>=4) return Promise.reject(new Error('nx115_ipc_backpressure'));
      return new Promise((resolve,reject)=>{
        const id=sequence++,timer=setTimeout(()=>{pending.delete(id);reject(new Error('nx115_ipc_timeout'));},ms);
        pending.set(id,{resolve,reject,timer});
        child.send({id,command,data},e=>{if(e){clearTimeout(timer);pending.delete(id);reject(new Error('nx115_ipc_write'));}});
      });
    },
    async kill() {
      if(ended || !child.pid || child.exitCode!==null || child.signalCode!==null) fail('kill_not_owned_live_child');
      const sentAt=new Date().toISOString(),at=performance.now();
      if(!child.kill('SIGKILL')) fail('kill_failed');
      const result=await bounded(exited,10000,'kill_exit_timeout');
      if(result.signal!=='SIGKILL') fail('kill_exit_signal');
      return {pid:child.pid,sentAt,exitAt:result.at,exitCode:result.code,signal:result.signal,exitMs:performance.now()-at};
    },
    async cleanup() {
      if(!ended) {
        if(child.connected) child.disconnect();
        await bounded(exited,10000,'cleanup_timeout').catch(()=>{});
        if(!ended){child.kill('SIGTERM');await bounded(exited,5000,'cleanup_timeout').catch(()=>{});}
        if(!ended){child.kill('SIGKILL');await bounded(exited,5000,'cleanup_kill_timeout');}
      }
      return {...exitResult,stderrBytes,stderrHash:stderrDigest.digest('hex')};
    },
  };
}

async function snapshot(db) {
  const queries={
    accounts:'SELECT id FROM accounts ORDER BY id',
    ledger:'SELECT id,account_id,idempotency_key,source,amount,balance,balance_version,created_at FROM wallet_ledger ORDER BY id',
    jobs:'SELECT account_id,task_id,job_id,status,wage,valid,result,finish_req_id,accepted_at,finished_at,min_duration_s,active_seconds,task,events_hash FROM v2_jobs4_task ORDER BY account_id,task_id',
    homes:'SELECT account_id,request_id,intent,result FROM game.v2_home_receipts ORDER BY account_id,(result->>\'revision\')::bigint',
    furniture:'SELECT account_id,item_id,qty FROM game.v2_home_furniture ORDER BY account_id,item_id',
    passive:'SELECT * FROM v2_passive_credit ORDER BY created_at,key',
    till:'SELECT * FROM v2_till ORDER BY account_id,bucket',
    days:'SELECT account_id,vn_day::text AS vn_day,earned FROM v2_passive_day ORDER BY account_id,vn_day',
    costs:'SELECT account_id,vn_day::text AS vn_day,result FROM v2_needs_cost_days ORDER BY account_id,vn_day',
    services:'SELECT order_id,buyer_id,seller_id,kind,buyer_paid,seller_got,into_till FROM v2_service_log ORDER BY order_id',
  };
  const result=await db.tx(async q=>{
    const out={};let count=0;
    for(const [name,sql] of Object.entries(queries)) {
      out[name]=(await q.query(sql+' LIMIT '+(MAX_ROWS+1))).rows;count+=out[name].length;
      if(count>MAX_ROWS) fail('audit_row_limit');
    }
    return out;
  });
  if(Buffer.byteLength(JSON.stringify(result))>MAX_BYTES) fail('audit_byte_limit');
  return result;
}

// The capture hook registers before every normal feature, so reverse stop order
// drains producers, closes capture, then closes the database in main.js.
async function serverWorker() {
  if(!process.send || !process.connected) fail('private_worker_requires_ipc');
  let app,capture,options,finalFailure,finalSnapshot,stopping,stage='boot',serverErrors=0,stopDetail={aborted:true};
  const safeLog={level:'silent',debug(){},info(){},warn(){},error(){serverErrors++;},child(){return this;},isLevel(){return false;}};
  const send=m=>new Promise((resolve,reject)=>process.send(m,e=>e?reject(e):resolve()));
  const stop=()=>stopping??=(async()=>{if(app){app.timers.clearAll();await app.stop('nx115_owned_stop');}if(finalFailure) throw finalFailure;})();
  let queue=Promise.resolve();
  process.on('message',message=>{
    queue=queue.then(async()=>{
      const {id,command,data}=message;stage=command;
      try {
        let value;
        if(command==='boot') {
          if(app) fail('worker_duplicate_boot');options=data;
          const dbPath=path.join(options.dir,'db');noLinks(dbPath);
          if(options.reopen) {if(!fs.existsSync(dbPath)||fingerprint(options.dir)!==options.dbFingerprint) fail('db_fingerprint');}
          else if(fs.existsSync(dbPath)) fail('db_exists');
          const {bootTestServer,testConfig}=await import('../test/helpers/client.mjs');
          const {FEATURES}=await import('../src/main.js');
          const lifetime={register(a){a.onStop(async()=>{
            if(!capture) return;
            try {await capture.close({...stopDetail,serverErrors});finalSnapshot=await snapshot(a.db);}
            catch(e){finalFailure=e;throw e;}
          });}};
          try {
            const config={...testConfig({PGLITE_DIR:dbPath,INVITE_REQUIRED:'false',TRANSPORT:'ws'}),v2:{enabled:true},secrets:options.config.secrets};
            const local=await bootTestServer({}, {config,features:[['nx115_capture_lifetime',lifetime],...FEATURES],log:safeLog});
            app=local.app;
            const {whenI1Ready,I1_FEATURES}=await import('../src/game/v2/integration/server.js');
            await whenI1Ready(app);
            for(const row of I1_FEATURES)for(const name of row.provides)if(!app.has(name)) fail('i1_feature_missing');
            value={game:local.game,ws:local.ws,dbFingerprint:fingerprint(options.dir),features:I1_FEATURES.map(r=>({name:r.name,provides:[...r.provides]}))};
          } catch(e) {
            if(options.reopen) fail('environment_pglite_reopen');
            throw e;
          }
        } else if(command==='seed') {
          if(options.reopen || capture) fail('seed_after_baseline');
          const {ledger}=await import('../src/game/quest3_store.js');
          for(const account of data.accounts) await app.db.tx(async q=>{
            await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[account]);
            // WELCOME does not imply that onboarding has requested its initial
            // grant. Establish that existing idempotent grant before baseline.
            await ledger(q,account,'start:'+account,'start_money',150000);
            await ledger(q,account,'nx115:opening:'+account,'start_money',1500000);
            await q.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level,seeded_from_legacy) VALUES($1,'nghe_si',0,1,false) ON CONFLICT DO NOTHING",[account]);
          });
          value={accounts:data.accounts.length,creditPerActor:1500000,xp:0,rank:'hoc_viec'};
        } else if(command==='begin') {
          if(capture) fail('capture_duplicate');
          const {createV2BotCapture}=await import('../bots/v2_scenarios.mjs');
          capture=await createV2BotCapture({enabled:true,db:app.db,out:path.join(options.dir,data.file),actors:data.actors,
            run:{...options.identity,runId:data.runId,seed:options.seed},
            detail:{actors:data.actors.length,v2:1,node:process.version,captureEnabled:true,serverSeedsControlled:false,warmupExcluded:true}});
          for(const row of data.features) await capture.recordFeature(row.name,row.provides);
          const baseline=await app.db.one('SELECT count(*)::int AS rows,COALESCE(sum(amount),0)::bigint AS net FROM wallet_ledger');
          value={ok:true,ccu:app.ws.connections,baseline:{walletRows:Number(baseline.rows),walletNet:Number(baseline.net)}};
        } else if(command==='actions') {
          for(const row of data) await capture.recordAction(row.accountId,row);
          value={ok:true};
        } else if(command==='scan') {
          await capture?.scan();value={stats:capture?.stats(),ccu:app.ws.connections,serverErrors};
        } else if(command==='snapshot') value=await snapshot(app.db);
        else if(command==='fixture_barrier') {
          if(options.fixture!==true || !['healthy','orphan','amount','duplicate','missing','negative','journal_corrupt','journal_truncated','incomplete_crashes'].includes(data.kind)) fail('fixture_guard');
          const {ledger}=await import('../src/game/quest3_store.js');
          if(data.kind==='orphan') await app.db.tx(async q=>{
            await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[data.account]);
            await ledger(q,data.account,data.key,'furniture_buy',-data.price,'none','expense');
          });
          if(data.kind==='amount') await app.db.query('UPDATE wallet_ledger SET amount=amount-1,balance=balance-1 WHERE idempotency_key=$1',[data.key]);
          if(data.kind==='missing') await app.db.query('DELETE FROM wallet_ledger WHERE idempotency_key=$1',[data.key]);
          if(data.kind==='duplicate') {
            await app.db.exec('ALTER TABLE wallet_ledger DROP CONSTRAINT wallet_ledger_idempotency_key_key');
            await app.db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version)
              SELECT account_id,idempotency_key,source,amount,balance+amount,balance_version+1 FROM wallet_ledger WHERE idempotency_key=$1`,[data.key]);
          }
          if(data.kind==='negative') {
            await app.db.exec('ALTER TABLE wallet_ledger DROP CONSTRAINT wallet_ledger_balance_check');
            await app.db.query('UPDATE wallet_ledger SET balance=-1 WHERE idempotency_key=$1',[data.key]);
          }
          // Commit has returned. Stay alive at this explicit fixture-only barrier
          // until the owning parent sends SIGKILL. No production function changes.
          await send({id,value:{barrier:true}});await new Promise(()=>{});return;
        } else if(command==='stop') {stopDetail={aborted:false};await stop();value={serverErrors,snapshot:finalSnapshot};}
        else fail('ipc_command');
        await send({id,value});
        if(command==='stop') process.disconnect();
      } catch(e) {
        let code=codeOf(e);
        if(/^i1g_/.test(e?.message)) code='nx115_'+e.message;
        if(code==='nx115_internal') code='nx115_worker_'+stage;
        await send({id,error:code});
      }
    }).catch(()=>{process.exitCode=1;if(process.connected)process.disconnect();});
  });
  const cleanup=()=>bounded(stop(),10000,'worker_cleanup').catch(()=>{process.exitCode=1;});
  process.on('disconnect',()=>{cleanup().finally(()=>process.exit());});
  process.on('SIGTERM',()=>{cleanup().finally(()=>process.exit(1));});
}

function createJournal(dir, key) {
  const file=path.join(dir,'parent_journal.jsonl'),fd=fs.openSync(file,'wx',0o600);
  let sequence=0,previous='0'.repeat(64),bytes=0,closed=false;
  const pseudonym=(prefix,value)=>prefix+createHmac('sha256',key).update(value).digest('hex').slice(0,32);
  return {file,pseudonym,
    write(kind,data={}) {
      if(closed || sequence>=MAX_ROWS) fail('journal_row_limit');
      const row={version:1,sequence:sequence++,previous,kind,...data};row.hash=sha(canonical(row));previous=row.hash;
      const line=canonical(row)+'\n';bytes+=Buffer.byteLength(line);if(bytes>16*1024*1024) fail('journal_byte_limit');
      fs.writeSync(fd,line);
    },
    sync(){if(!closed)fs.fsyncSync(fd);},
    close(){if(!closed){fs.fsyncSync(fd);fs.closeSync(fd);closed=true;}},
    identity(){const b=fs.readFileSync(file);return {file:path.basename(file),rows:sequence,bytes:b.length,sha256:sha(b)};},
  };
}
function normalizedOutcome(action, value) {
  if(action==='finish') {const {replay,...rest}=value;return rest;}
  return value;
}
function checkJournal(file, expected, add) {
  const stat=fs.statSync(file);if(!stat.isFile()||stat.size>16*1024*1024) {add('journal_corrupt');return;}
  const bytes=fs.readFileSync(file),text=bytes.toString('utf8');
  if(!text.endsWith('\n')) add('journal_truncated');
  if(sha(bytes)!==expected.sha256 || bytes.length!==expected.bytes) add('journal_corrupt');
  let previous='0'.repeat(64),sequence=0;
  for(const line of text.split('\n').filter(Boolean)) {
    try {
      if(Buffer.byteLength(line)>4096) throw Error();
      const row=JSON.parse(line),{hash,...content}=row;
      if(row.version!==1 || row.sequence!==sequence || row.previous!==previous || hash!==sha(canonical(content)) ||
        !['request','ack','kill','restart','baseline'].includes(row.kind)) throw Error();
      previous=hash;sequence++;
    } catch {add('journal_corrupt');}
  }
  if(sequence!==expected.rows) add('journal_corrupt');
}

/** Read committed history from an owned worker and reconcile it with RAM-only
 * parent requests/openings. `db.snapshot()` is read-only IPC, never a DB URL.
 * Both independent receipts and the parent's acknowledgment map are mandatory.
 * Returned evidence contains only parent-HMAC pseudonyms, counts and amounts.
 */
export async function verifyCrashLedger(options={}) {
  const {db,parent,journal,kills,expectedActors,expectedCrashes}=options;
  if(typeof db?.snapshot!=='function' || !(parent?.requests instanceof Map) || !(parent?.opening instanceof Map) ||
    !Array.isArray(parent?.accounts) || !journal?.file || !journal?.identity || !Array.isArray(kills) ||
    !integer(expectedActors,1,300) || !integer(expectedCrashes,1,10) || path.dirname(journal.file)!==parent.runDir) fail('audit_context');
  if(options.capturedWalletRows!==undefined&&!integer(options.capturedWalletRows,0,MAX_ROWS))fail('audit_context');
  noLinks(journal.file);
  const failures=new Set(),add=c=>failures.add(c);
  const counts={actors:0,walletRows:0,jobs:0,homes:0,acknowledgments:0,replays:0,orphan:0,duplicate:0,missing:0,lostAcknowledgments:0,negative:0,unloggedCommits:0};
  checkJournal(journal.file,journal.identity,add);
  const s=await db.snapshot();
  if(!s || Object.values(s).some(v=>!Array.isArray(v)) || Object.values(s).reduce((n,v)=>n+v.length,0)>MAX_ROWS || Buffer.byteLength(JSON.stringify(s))>MAX_BYTES) fail('audit_snapshot_limit');
  const accounts=new Set(parent.accounts),byKey=new Map(),balances=new Map(),versions=new Map(),effects=new Map(),outcomes=new Map();
  counts.actors=s.accounts.length;counts.walletRows=s.ledger.length;
  Object.assign(counts,{passiveRows:s.passive.length,tillRows:s.till.length,passiveDays:s.days.length,costDays:s.costs.length,serviceTransfers:s.services.length});
  if(counts.actors!==expectedActors || accounts.size!==expectedActors || s.accounts.some(a=>!accounts.has(a.id))) add('actor_count');
  const expect=(key,account,source,amount)=>{
    if(!Number.isSafeInteger(amount) || amount===0) {add('amount_mismatch');return;}
    if(effects.has(key)) add('duplicate_receipt');effects.set(key,{account,source,amount});
  };
  for(const [key,row] of parent.opening) {
    if(!accounts.has(row.account_id) || row.source!=='start_money' ||
      !(key==='start:'+row.account_id && Number(row.amount)===150000 || key==='nx115:opening:'+row.account_id && Number(row.amount)===1500000)) add('opening_unexpected');
    expect(key,row.account_id,row.source,Number(row.amount));
  }
  for(const account of accounts) if(!parent.opening.has('nx115:opening:'+account) || !parent.opening.has('start:'+account)) add('opening_missing');
  for(const row of s.ledger) {
    const n=Number(row.amount),b=Number(row.balance),v=Number(row.balance_version),old=balances.get(row.account_id)??0;
    if(!accounts.has(row.account_id)) add('unknown_account');
    if(!Number.isSafeInteger(n)||n===0||!Number.isSafeInteger(b)||b>2000000000) add('wallet_amount');
    if(b<0) {counts.negative++;add('negative_balance');}
    if(b!==old+n || v!==(versions.get(row.account_id)??0)+1) add('balance_chain');
    balances.set(row.account_id,b);versions.set(row.account_id,v);
    const rows=byKey.get(row.idempotency_key)??[];rows.push(row);byKey.set(row.idempotency_key,rows);
  }
  const prices=new Map(parent.furniturePrices),lastHome=new Map();
  for(const row of s.homes) {
    const {intent,result}=row,prior=lastHome.get(row.account_id);
    if(!result?.furniture || !Number.isSafeInteger(result.revision) || (prior && result.revision!==prior.revision+1)) add('home_outcome');
    lastHome.set(row.account_id,result);
    if(intent.action==='buy_furniture') {
      counts.homes++;
      const quantity=Number(result.furniture?.[intent.item]??0)-Number(prior?.furniture?.[intent.item]??0);
      const amount=quantity*prices.get(intent.item),key=`v2home:buyf:${row.account_id}:${row.request_id}`;
      if(quantity!==intent.qty || quantity<=0 || !Number.isSafeInteger(amount) || amount<=0) add('home_outcome');
      if(prior && Object.keys({...prior.furniture,...result.furniture}).some(item=>item!==intent.item && Number(prior.furniture[item]??0)!==Number(result.furniture[item]??0))) add('home_inventory');
      expect(key,row.account_id,'furniture_buy',-amount);
      outcomes.set(key,{account:row.account_id,action:'buy_furniture',body:intent,result,amount:-amount});
      if(!parent.requests.has(key)) add('unrequested_receipt');
      const ledger=byKey.get(key)?.[0];if(ledger && Number(result.balance)!==Number(ledger.balance)) add('home_balance');
    } else if(!parent.setupReceipts.has(row.request_id) || intent.action!=='rent' || intent.houseId!=='room') add('unexpected_home_receipt');
  }
  const inventory=new Map(s.furniture.map(r=>[r.account_id+'\0'+r.item_id,Number(r.qty)]));
  for(const [account,state] of lastHome) for(const [item,qty] of Object.entries(state.furniture)) {
    if(inventory.get(account+'\0'+item)!==qty) add('home_inventory');inventory.delete(account+'\0'+item);
  }
  if(inventory.size) add('home_inventory');
  for(const row of s.jobs) {
    const key='job4:'+row.task_id;
    if(row.status!=='done') {if(byKey.has(key)) add('unfinished_grant');continue;}
    counts.jobs++;
    const r=row.result,amount=Number(r?.money);
    if(!r?.finished || r.taskId!==row.task_id || r.jobId!==row.job_id || amount!==Number(row.wage) || !integer(amount,0,1500000) ||
      amount>0 && (row.valid!==true || r.valid!==true) || !row.finished_at || !row.accepted_at ||
      new Date(row.finished_at)-new Date(row.accepted_at)<Number(row.min_duration_s)*1000) add('job_outcome');
    if(amount>0) expect(key,row.account_id,'job4_wage',amount);
    else if(byKey.has(key)) add('unfinished_grant');
    outcomes.set(key,{account:row.account_id,action:'finish',body:{taskId:row.task_id,reqId:row.finish_req_id},result:r,amount});
    if(!parent.requests.has(key)) add('unrequested_receipt');
  }
  // Transfers never count as new passive income. No passive producer or collect
  // is installed by this workload; still check the persisted till/day equations.
  const credits=new Map(),daily=new Map(),transfers=new Map();
  for(const row of s.passive) {
    if(row.source==='v2_till') {
      const amount=Number(row.accrual?.amount);
      if(!integer(amount,0,2000000000)||amount!==Number(row.requested)||Number(row.applied)!==0) add('passive_transfer');
      transfers.set(row.account_id,(transfers.get(row.account_id)??0)+amount);
      if(amount) expect(row.key,row.account_id,'v2_till',amount);
      if(!parent.requests.has(row.key)) add('unrequested_receipt');
    } else {
      const amount=Number(row.applied),day=row.account_id+'\0'+row.vn_day;
      if(!integer(amount,0,350000)||amount>Number(row.requested)) add('passive_amount');
      credits.set(row.account_id,(credits.get(row.account_id)??0)+amount);
      daily.set(day,(daily.get(day)??0)+amount);
      // An unexpected committed producer cannot silently enter a clean drill.
      if(amount) add('unexpected_passive_producer');
    }
  }
  const tills=new Map();for(const row of s.till) {if(Number(row.amount)<0)add('passive_till');tills.set(row.account_id,(tills.get(row.account_id)??0)+Number(row.amount));}
  for(const account of accounts) if((credits.get(account)??0)-(transfers.get(account)??0)!==(tills.get(account)??0)) add('passive_transfer');
  for(const row of s.days) {const key=row.account_id+'\0'+row.vn_day;if(Number(row.earned)!==(daily.get(key)??0)||Number(row.earned)>350000)add('passive_day');daily.delete(key);}
  if([...daily.values()].some(n=>n!==0)) add('passive_day');
  if(s.services.length) add('unexpected_service_transfer');
  const {costKey}=await import('../../js/shared/v2/needs/daily_costs.js');
  for(const row of s.costs) for(const charge of row.result?.charge??[]) if(charge.amount>0) expect(costKey(charge,row.vn_day),row.account_id,charge.ledgerKind,-charge.amount);
  for(const [key,expected] of effects) {
    const rows=byKey.get(key)??[];
    if(!rows.length){counts.missing++;add('missing_effect');}
    if(rows.length>1){counts.duplicate+=rows.length-1;add('duplicate_effect');}
    for(const row of rows) if(row.account_id!==expected.account || row.source!==expected.source || Number(row.amount)!==expected.amount) add('amount_mismatch');
  }
  for(const [key,rows] of byKey) if(!effects.has(key)){counts.orphan+=rows.length;add('orphan_effect');}
  const operations=[];
  for(const [key,op] of parent.requests) {
    const outcome=outcomes.get(key);
    if(!outcome) {if(op.acks.length){counts.lostAcknowledgments++;add('acknowledgment_lost');}if(!options.recovering)add('unresolved_request');}
    if(outcome) {
      if(outcome.account!==op.account || outcome.action!==op.action || (op.action==='buy_furniture' && canonical(outcome.body)!==canonical(op.body)) ||
        op.action==='finish' && (outcome.body.taskId!==op.body.taskId || outcome.body.reqId!==op.body.reqId)) add('request_mismatch');
      const digest=sha(canonical(normalizedOutcome(op.action,outcome.result)));
      for(const ack of op.acks) {counts.acknowledgments++;if(ack.hash!==digest || ack.amount!==outcome.amount){counts.lostAcknowledgments++;add('acknowledgment_changed');}}
    }
    counts.replays+=Math.max(0,op.attempts-1);
    operations.push({actor:journal.pseudonym('a_',op.account),operation:journal.pseudonym('o_',key),action:op.action,
      amount:outcome?.amount??null,attempts:op.attempts,acknowledgments:op.acks.length,committed:!!outcome});
  }
  // This explicitly checks opening + committed deltas, in addition to the full
  // per-row wallet chain. Neither equation substitutes for receipt reconciliation.
  for(const account of accounts) {
    const opening=[...parent.opening.values()].filter(r=>r.account_id===account).reduce((n,r)=>n+Number(r.amount),0);
    const delta=[...effects.values()].filter(r=>r.account===account && r.source!=='start_money').reduce((n,r)=>n+r.amount,0);
    if(opening+delta!==(balances.get(account)??0)) add('opening_delta_balance');
  }
  if(!options.recovering && (kills.length!==expectedCrashes || kills.some(k=>k.signal!=='SIGKILL'||k.sameDb!==true||!options.fixture&&(!k.completedBefore||!k.completedAfter||!k.replayed)))) add('incomplete_crashes');
  if(parent.accountsConnectedBeforeFirstKill!==expectedActors) add('first_kill_admission');
  if(counts.jobs+counts.homes===0 || parent.requests.size===0) add('zero_workload');
  if(!options.fixture && (counts.jobs===0||counts.homes===0||counts.acknowledgments===0)) add('zero_workload');
  if(!options.fixture && !options.recovering && expectedCrashes>=3 && !['transaction','reply','replay'].every(p=>kills.some(k=>k.phase===p))) add('kill_phase_coverage');
  const capturedWalletRows=options.capturedWalletRows??null;
  counts.unloggedCommits=capturedWalletRows===null?null:Math.max(0,s.ledger.length-parent.opening.size-capturedWalletRows);
  if(capturedWalletRows!==null&&capturedWalletRows>s.ledger.length-parent.opening.size)add('capture_history_overlap');
  return {status:failures.size?'NO-GO':'GO',phase:options.recovering?'before_replay':'complete',failures:[...failures].sort(),counts,operations,
    equations:{receiptEffects:effects.size,ledgerKeys:byKey.size,openingRows:parent.opening.size,capturedWalletRows},
    limits:{maxRows:MAX_ROWS,maxSnapshotBytes:MAX_BYTES,maxSummaryBytes:4*1024*1024}};
}

async function parallelFour(values, fn, workers=4) {
  let index=0;const out=new Array(values.length),errors=[];
  await Promise.all(Array.from({length:Math.min(workers,values.length)},async()=>{
    while(index<values.length) {const i=index++;try{out[i]=await fn(values[i],i);}catch(e){errors.push(e);break;}}
  }));
  if(errors.length) throw errors[0];return out;
}
function seeded(seed) {let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state;};}

async function controller(dir,o,{fixture=false}={}) {
  const {testConfig}=await import('../test/helpers/client.mjs');
  const {publicConfig}=await import('../src/config.js');
  const {guest,connectPlayer}=await import('../test/core_util.mjs');
  const config={...testConfig({PGLITE_DIR:path.join(dir,'db'),INVITE_REQUIRED:'false',TRANSPORT:'ws'}),v2:{enabled:true}};
  const identity={...sourceIdentity(),configHash:sha(canonical(configProjection(publicConfig(config),dir)))};
  const key=randomBytes(32),journal=createJournal(dir,key),actors=[],actions=[],inFlight=new Set();
  const furniture=JSON.parse(fs.readFileSync(path.join(ROOT,'content/v2/furniture.json'))).rows;
  const item=furniture.filter(r=>r.minHome==='room'&&r.price>0).sort((a,b)=>a.price-b.price||a.id.localeCompare(b.id))[0];
  if(!item) fail('furniture_contract');
  const parent={runDir:dir,accounts:[],requests:new Map(),opening:new Map(),setupReceipts:new Set(),furniturePrices:furniture.map(r=>[r.id,r.price]),accountsConnectedBeforeFirstKill:0};
  let worker,local,stateTimer,stateFailure,capturing=false,requestSequence=0,completed=0,httpRequests=0,authRefreshes=0,stateMessages=0,minStateGapMs=Infinity;
  const segments=[],workerExits=[];
  const check=()=>{if(o.signal?.aborted)fail('aborted');if(stateFailure)throw stateFailure;};
  const rawHttp=async(actor,route,body,{auth=true}={})=>{
    const abort=new AbortController();inFlight.add(abort);
    const timer=setTimeout(()=>abort.abort(),15000);
    const signal=o.signal?AbortSignal.any([abort.signal,o.signal]):abort.signal;
    try {
      const response=await fetch(local.game+route,{method:body?'POST':'GET',headers:{...(auth?{authorization:'Bearer '+actor.tokens.accessToken}:{}),...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal});
      const text=await response.text();httpRequests++;if(Buffer.byteLength(text)>1024*1024)fail('http_byte_limit');
      let result;try{result=JSON.parse(text);}catch{fail('http_json');}
      if(response.status!==200)fail('http_status_'+response.status);
      return result;
    } finally {clearTimeout(timer);inFlight.delete(abort);}
  };
  const ensureAccess=async(actor,withinMs=0)=>{
    if(Date.now()+withinMs<actor.expiresAt)return;
    // Concurrent replay must share ONE refresh; refresh tokens rotate. Finish
    // expiring authentication work before entering any planned kill window.
    actor.refreshing??=(async()=>{
      const tokens=await rawHttp(actor,'/v1/auth/refresh',{refreshToken:actor.tokens.refreshToken},{auth:false});
      actor.tokens={account:actor.tokens.account,accessToken:tokens.accessToken,refreshToken:tokens.refreshToken};
      actor.expiresAt=Date.now()+(tokens.accessExpiresIn??900)*1000-30000;authRefreshes++;
    })().finally(()=>{actor.refreshing=null;});
    await actor.refreshing;
  };
  const http=async(actor,route,body)=>{check();await ensureAccess(actor);return rawHttp(actor,route,body);};
  const flush=async()=>{if(capturing && actions.length)await worker.call('actions',actions.splice(0));};
  const sample=async()=>{await flush();const result=await worker.call('scan');if(result.serverErrors)fail('server_errors');return result;};
  const startStates=()=>{
    clearInterval(stateTimer);stateFailure=null;
    stateTimer=setInterval(()=>{
      const now=performance.now();
      for(const actor of actors) {
        const c=actor.c;if(!c)continue;
        if(c.closed){stateFailure??=new Error('nx115_actor_disconnected');continue;}
        if(now-(actor.lastState??-Infinity)>=1000) {
          if(actor.lastState!==undefined)minStateGapMs=Math.min(minStateGapMs,now-actor.lastState);
          actor.lastState=now;
          try {c.state({clientMs:Math.floor(now)&0xffff,x:actor.position.x,z:actor.position.z,y:2,vx:0,vz:0});stateMessages++;if((actor.pings=(actor.pings??0)+1)%5===0)c.ping(Math.floor(now)>>>0);}
          catch {stateFailure??=new Error('nx115_state_send');}
        }
        c.q.length=0;c.all.length=0;
      }
    },100);
  };
  const closeSockets=async()=>{
    clearInterval(stateTimer);stateTimer=null;
    await parallelFour(actors,async actor=>{
      if(!actor.c)return;
      for(const waiter of actor.c.waiters){clearTimeout(waiter.t);waiter.resolve({});}actor.c.waiters.length=0;
      await bounded(actor.c.terminate(),3000,'socket_cleanup');actor.c=null;
    },o.workers);
  };
  const boot=async(reopen=false)=>{
    worker=createWorker();const startedAt=new Date().toISOString(),at=performance.now();
    local=await worker.call('boot',{dir,config,identity,seed:o.seed,fixture,reopen,dbFingerprint:identity.dbFingerprint},90000);
    if(identity.dbFingerprint && local.dbFingerprint!==identity.dbFingerprint)fail('db_fingerprint');identity.dbFingerprint??=local.dbFingerprint;
    return {startedAt,readyAt:new Date().toISOString(),startupMs:performance.now()-at,dbFingerprint:local.dbFingerprint};
  };
  const connect=async()=>{
    await parallelFour(actors,async actor=>{
      await ensureAccess(actor);
      const connected=await bounded(connectPlayer(local,'Khach',{auth:actor.tokens}),10000,'connect_timeout');
      actor.c=connected.c;actor.position=connected.welcome.spawn??{x:connected.welcome.x??0,z:connected.welcome.z??0};actor.lastState=undefined;
    },o.workers);
    startStates();await delay(100);check();
  };
  const begin=async()=>{
    const number=segments.length,file='segment_'+String(number).padStart(2,'0')+'.jsonl',runId='nx115_'+o.seed+'_'+number+'_'+randomBytes(6).toString('hex');
    const r=await worker.call('begin',{file,runId,actors:actors.map(a=>({accountId:a.id,cohort:'crash',u18:false})),features:local.features});
    if(r.ccu!==o.actors)fail('actors_not_connected');
    capturing=true;segments.push({file,runId,seed:o.seed,status:'ACTIVE',startedAt:new Date().toISOString(),baseline:r.baseline});
    journal.write('baseline',{segment:number,actors:o.actors});
  };
  const addOperation=(actor,action,body)=>{
    const ledgerKey=action==='finish'?'job4:'+body.taskId:`v2home:buyf:${actor.id}:${body.requestId}`;
    if(parent.requests.has(ledgerKey))return parent.requests.get(ledgerKey);
    const op={actor,account:actor.id,key:ledgerKey,action,body,attempts:0,active:0,acks:[]};parent.requests.set(ledgerKey,op);return op;
  };
  const purchase=actor=>addOperation(actor,'buy_furniture',{action:'buy_furniture',requestId:randomUUID(),item:item.id,qty:1});
  const perform=async(op,{ambiguous=false}={})=>{
    let active=false;
    try {
      check();await ensureAccess(op.actor);op.attempts++;op.active++;active=true;
      const operation=journal.pseudonym('o_',op.key),actor=journal.pseudonym('a_',op.account);
      journal.write('request',{operation,actor,action:op.action,attempt:op.attempts});
      const result=await rawHttp(op.actor,op.action==='finish'?'/v1/jobs4/finish':'/v1/homes/v2/act',op.body);
      const amount=op.action==='finish'?Number(result.money):-op.body.qty*item.price;
      const hash=sha(canonical(normalizedOutcome(op.action,result)));
      if(op.acks.some(a=>a.hash!==hash||a.amount!==amount)) fail('replay_outcome_changed');
      op.acks.push({hash,amount});completed++;
      journal.write('ack',{operation,actor,amount,outcomeHash:hash,replay:op.attempts>1});
      if(capturing)actions.push({accountId:op.account,action:op.action==='finish'?'finish':'buy_furniture',job:op.action==='finish'?'nghe_si':null,status:200,replay:op.attempts>1,valid:result.valid,flags:result.flags});
      return result;
    } catch(e) {if(!ambiguous)throw e;return {ambiguous:true,error:codeOf(e)};}
    finally {if(active)op.active--;}
  };
  const admit=async()=>{
    await boot();
    const inputs=await parallelFour(Array.from({length:o.actors},(_,i)=>i),async index=>{
      // The normal nickname filter treats some letter/three-digit suffixes as
      // personal addresses. Its supported discriminator handles repeated names.
      let tokens;
      try {tokens=await bounded(guest(local,'Khach'),15000,'guest_timeout');}
      catch(e) {const status=/^guest ([0-9]{3})\b/.exec(e?.message??'');fail(status?'guest_http_'+status[1]:'guest_request');}
      const id=tokens.account?.id??tokens.account;if(typeof id!=='string')fail('guest_contract');
      return {index,id,tokens:{account:tokens.account,accessToken:tokens.accessToken,refreshToken:tokens.refreshToken},expiresAt:Date.now()+(tokens.accessExpiresIn??900)*1000-30000};
    },o.workers);actors.push(...inputs);parent.accounts=actors.map(a=>a.id);
    await connect();await worker.call('seed',{accounts:parent.accounts});
    await parallelFour(actors,async actor=>{
      const requestId=randomUUID();parent.setupReceipts.add(requestId);
      await http(actor,'/v1/homes/v2/act',{action:'rent',houseId:'room',requestId});
    },o.workers);
    const opening=await worker.call('snapshot');for(const row of opening.ledger)parent.opening.set(row.idempotency_key,row);
    if(parent.opening.size!==o.actors*2)fail('opening_row_count');
    parent.accountsConnectedBeforeFirstKill=actors.length;
    return {creditPerActor:1500000,initialGrantPerActor:150000,xp:0,rank:'hoc_viec',home:'room',homeHold:'rent',setupBeforeCapture:true};
  };
  const prepareMusic=async actor=>{
    const catalog=await http(actor,'/v1/jobs4');
    const offer=catalog.jobs?.find(r=>r.jobId==='nghe_si'&&r.available&&r.status!=='accepted');
    if(!offer?.task?.stimuli?.length || !offer.task.completion)fail('musician_offer');
    const accepted=await http(actor,'/v1/jobs4/accept',{taskId:offer.taskId,reqId:(requestSequence++)&65535});
    // Own the small public-task planner. Event time is sampled when the real
    // controller acts, rather than copied from target timestamps into a proof.
    const plan=offer.task.stimuli.map(b=>({target:b.targetAtMs,cue:b.scheduledMs,kind:'tap',payload:{beatId:b.id,lane:b.lane}}));
    plan.push({target:offer.task.completion.targetAtMs,cue:offer.task.completion.scheduledMs,kind:'complete',payload:{}});
    return {actor,offer,acceptedAt:accepted.acceptedAt,plan,index:0,events:[]};
  };
  const playMusic=async(tasks,random)=>{
    const {musicianPlugin}=await import('../../js/shared/v2/jobs/service/musician.js');
    const until=performance.now()+600000,purchaseOffset=random()%actors.length;
    let nextPurchase=performance.now(),nextSample=performance.now(),poll=0;
    while(tasks.some(t=>t.index<t.plan.length)) {
      check();if(performance.now()>until)fail('music_cycle_timeout');
      for(const t of tasks) {
        const intent=t.plan[t.index],elapsed=Date.now()-t.acceptedAt;
        if(intent && elapsed>=intent.target) {
          const atMs=Date.now()-t.acceptedAt;
          t.events.push({atMs,reactionMs:atMs-intent.cue,kind:intent.kind,payload:intent.payload});t.index++;
        }
      }
      if(performance.now()>=nextPurchase) {
        // Rotate fairly: adding a counter to the low bits of an LCG can pin
        // every request to one account. This keeps setup funds bounded.
        await perform(purchase(actors[(poll++ + purchaseOffset)%actors.length]));
        nextPurchase=performance.now()+Math.max(1000,5000/actors.length);
      }
      if(performance.now()>=nextSample) {await sample();nextSample=performance.now()+1000;}
      await delay(5);
    }
    return tasks.map(t=>{
      const scored=musicianPlugin.score(t.events,t.offer.task);
      if(scored.valid!==true || !(scored.quality>0))fail('musician_score');
      return addOperation(t.actor,'finish',{taskId:t.offer.taskId,reqId:(requestSequence++)&65535,events:t.events});
    });
  };
  return {dir,o,identity,parent,journal,actors,segments,workerExits,item,admit,boot,connect,begin,prepareMusic,playMusic,purchase,perform,sample,flush,closeSockets,check,
    prepareKill:operations=>parallelFour([...new Set(operations.map(op=>op.actor))],actor=>ensureAccess(actor,30000),o.workers),
    get worker(){return worker;},get completed(){return completed;},get capturing(){return capturing;},
    set capturing(value){capturing=value;},
    abortRequests(){for(const c of inFlight)c.abort();},
    clearActions(){actions.length=0;},
    counters(){return {httpRequests,authRefreshes,stateMessages,minStateGapMs:Number.isFinite(minStateGapMs)?minStateGapMs:null,workers:o.workers};},
    async cleanup(){
      clearInterval(stateTimer);for(const c of inFlight)c.abort();
      await closeSockets().catch(()=>{});
      if(worker)workerExits.push(await worker.cleanup());
      journal.close();key.fill(0);for(const actor of actors)actor.tokens=null;
    },
  };
}

async function parseSegments(dir,segments,identity,actors) {
  const {parseV2BotLine,V2_BOT_LOG_SCHEMA}=await import('../bots/v2_scenarios.mjs');
  for(const segment of segments) {
    const file=path.join(dir,segment.file),stat=fs.statSync(file);
    if(stat.size>MAX_BYTES)fail('capture_byte_limit');
    const bytes=fs.readFileSync(file),lines=bytes.toString('utf8').split('\n');
    let previous=-1,monotonic=-1,stopRows=0,reconciliations=0,walletRows=0,tailBytes=0,runRows=0;
    for(let i=0;i<lines.length;i++) {
      const line=lines[i];if(!line)continue;
      let row;
      try {row=parseV2BotLine(line);} catch(e) {
        if(segment.status==='CRASHED' && i===lines.length-1 && !bytes.toString('utf8').endsWith('\n') && Buffer.byteLength(line)<=V2_BOT_LOG_SCHEMA.maxLineBytes) {tailBytes=Buffer.byteLength(line);continue;}
        fail('capture_schema');
      }
      if(row.sequence!==previous+1 || row.monotonicMs<monotonic || row.runId!==segment.runId || row.seed!==segment.seed || row.harnessHash!==identity.captureHarnessHash ||
        ['baseHash','sourceHash','configHash'].some(k=>row[k]!==identity[k]))fail('capture_identity_sequence');
      previous=row.sequence;monotonic=row.monotonicMs;
      if(row.kind==='run'){runRows++;if(row.sequence!==0)fail('capture_run');}
      if(row.kind==='stop'){stopRows++;if(row.detail?.reconciliationOk!==true || row.detail?.aborted!==false)fail('capture_reconciliation');}
      if(row.kind==='reconciliation'){reconciliations++;if(row.detail?.ok!==true)fail('capture_reconciliation');}
      if(row.kind==='wallet')walletRows++;
    }
    if(runRows!==1 || segment.status==='CRASHED' && stopRows!==0 || segment.status==='COMPLETE' && (stopRows!==1||reconciliations!==actors||tailBytes))fail('capture_lifetime');
    Object.assign(segment,{rows:previous+1,stopRows,reconciliations,walletRows,tailBytes,bytes:bytes.length,sha256:sha(bytes),incomplete:segment.status==='CRASHED'});
  }
  return segments;
}

async function normalDrill(dir,o) {
  const r=await controller(dir,o),kills=[],random=seeded(o.seed),startedAt=new Date().toISOString(),start=performance.now();
  const phaseOffset=random()%3,phases=['transaction','reply','replay'];
  let result,stage='admission',before=0;
  try {
    const setup=await r.admit();await r.begin();
    // Every connected actor also completes a real purchase before the first kill.
    await parallelFour(r.actors,actor=>r.perform(r.purchase(actor)),o.workers);
    for(let cycle=0;cycle<o.crashes;cycle++) {
      r.check();if(performance.now()-start>6900000)fail('run_timeout');stage='cycle_'+cycle+'_music';
      const first=random()%r.actors.length,chosen=[r.actors[first]];
      if(r.actors.length>1)chosen.push(r.actors[(first+1+random()%(r.actors.length-1))%r.actors.length]);
      const tasks=[];for(const actor of chosen)tasks.push(await r.prepareMusic(actor));
      const finishes=await r.playMusic(tasks,random);
      const paid=await r.perform(finishes[0]);if(paid.valid!==true||!(paid.money>0))fail('music_settlement');
      await r.sample();
      const phase=phases[(cycle+phaseOffset)%3],delayMs=random()%3;
      const operations=[finishes.at(-1),r.purchase(r.actors[random()%r.actors.length]),r.purchase(r.actors[random()%r.actors.length])];
      const unique=[...new Set(operations)];
      await r.prepareKill(unique);
      stage='cycle_'+cycle+'_kill';
      let pending=unique.map(op=>r.perform(op,{ambiguous:true}));
      if(phase==='reply') {
        const replied=await pending[0];if(replied.ambiguous)fail('reply_window_missing');
        const extra=r.purchase(r.actors[random()%r.actors.length]);unique.push(extra);
        await r.prepareKill([extra]);pending.push(r.perform(extra,{ambiguous:true}));
      } else if(phase==='replay') pending.push(r.perform(unique[0],{ambiguous:true}));
      await delay(delayMs);
      const completedBefore=r.completed-before;
      const observedInFlight=unique.reduce((n,op)=>n+op.active,0);
      if(!observedInFlight)fail('kill_window_empty');
      r.journal.write('kill',{cycle,phase,completedBefore,observedInFlight});r.journal.sync();
      const killed=await r.worker.kill();r.abortRequests();await Promise.all(pending);
      r.capturing=false;r.clearActions();await r.closeSockets();
      r.workerExits.push(await r.worker.cleanup());
      Object.assign(r.segments.at(-1),{status:'CRASHED',endedAt:killed.exitAt});
      stage='cycle_'+cycle+'_restart';
      const restart=await r.boot(true);
      // Check acknowledged durability BEFORE any retry can recreate a lost
      // effect with the same key. Unacknowledged rollbacks may be absent here.
      r.journal.sync();
      const recovery=await verifyCrashLedger({db:{snapshot:()=>r.worker.call('snapshot')},parent:r.parent,
        journal:{...r.journal,identity:r.journal.identity()},kills,expectedActors:o.actors,expectedCrashes:cycle+1,recovering:true});
      jsonFile(dir,'recovery_'+String(cycle).padStart(2,'0')+'_summary.json',recovery);
      if(recovery.status!=='GO')fail('acknowledgment_recovery');
      r.segments.at(-1).endWalletRows=recovery.counts.walletRows;
      await r.connect();await r.begin();
      const sameDb=restart.dbFingerprint===r.identity.dbFingerprint;
      r.journal.write('restart',{cycle,sameDb,actors:r.actors.length});
      const countAtRestart=r.completed;
      for(const op of unique)await r.perform(op);
      await r.perform(r.purchase(r.actors[random()%r.actors.length]));await r.sample();
      const record={cycle,phase,delayMs,observedInFlight,...killed,...restart,completedBefore,completedAfter:r.completed-countAtRestart,
        sameDb,replayed:unique.length,reconnected:r.actors.length,restartToReplayMs:Date.now()-Date.parse(restart.startedAt)};
      kills.push(record);before=countAtRestart;
      r.journal.sync();stage='cycle_'+cycle+'_audit';
      const audit=await verifyCrashLedger({db:{snapshot:()=>r.worker.call('snapshot')},parent:r.parent,
        journal:{...r.journal,identity:r.journal.identity()},kills,expectedActors:o.actors,expectedCrashes:kills.length});
      jsonFile(dir,'cycle_'+String(cycle).padStart(2,'0')+'_summary.json',{kill:record,audit});
      if(audit.status!=='GO')fail('cycle_reconciliation');
      process.stdout.write(canonical({event:'nx115_cycle',cycle:cycle+1,crashes:o.crashes,actors:o.actors,phase,audit:audit.status,completed:r.completed})+'\n');
    }
    stage='final_stop';await r.closeSockets();await r.flush();
    const stop=await r.worker.call('stop',null,90000);r.capturing=false;
    if(stop.serverErrors)fail('server_errors');
    Object.assign(r.segments.at(-1),{status:'COMPLETE',endedAt:new Date().toISOString()});
    await parseSegments(dir,r.segments,r.identity,o.actors);
    r.segments.at(-1).endWalletRows=stop.snapshot.ledger.length;
    for(const segment of r.segments) {
      segment.unloggedCommits=segment.endWalletRows-segment.baseline.walletRows-segment.walletRows;
      if(segment.unloggedCommits<0 || segment.status==='COMPLETE'&&segment.unloggedCommits!==0)fail('segment_history_reconciliation');
    }
    r.journal.sync();const journal=r.journal.identity();
    stage='final_audit';
    const audit=await verifyCrashLedger({db:{snapshot:async()=>stop.snapshot},parent:r.parent,journal:{...r.journal,identity:journal},
      kills,expectedActors:o.actors,expectedCrashes:o.crashes,capturedWalletRows:r.segments.reduce((n,s)=>n+s.walletRows,0)});
    const failures=[...audit.failures];
    if(o.actors!==300||o.crashes!==10)failures.push('acceptance_scale');
    if((r.counters().minStateGapMs??0)<45)failures.push('state_cadence');
    jsonFile(dir,'nx115_reconciliation_summary.json',audit);
    result={schema:'nx115_crash_drill_v1',status:failures.length?'NO-GO':'GO',synthetic:false,failures,audit,
      identity:r.identity,setup,startedAt,endedAt:new Date().toISOString(),durationMs:performance.now()-start,
      actors:o.actors,crashes:o.crashes,seed:o.seed,actorsConnectedBeforeFirstKill:r.parent.accountsConnectedBeforeFirstKill,
      kills,segments:r.segments,journal,counters:r.counters(),machine:{platform:process.platform,arch:process.arch,node:process.version,cpu:os.cpus()[0]?.model,memoryBytes:os.totalmem()},
      limits:{startupMs:90000,ipcMs:60000,httpMs:15000,cycleMs:600000,runMs:6900000,cleanupMs:20000,maxControllerWorkers:4},
      limitation:'Owned process SIGKILL on local PGlite; no power-loss or remote database claim.'};
  } catch(e) {
    result={schema:'nx115_crash_drill_v1',status:'NO-GO',synthetic:false,failures:[codeOf(e).replace(/^nx115_/,'')],stage,
      identity:r.identity,kills,segments:r.segments,actors:o.actors,crashes:o.crashes,seed:o.seed,
      actorsConnectedBeforeFirstKill:r.parent.accountsConnectedBeforeFirstKill,journal:r.journal.identity(),counters:r.counters(),
      startedAt,endedAt:new Date().toISOString(),durationMs:performance.now()-start};
  } finally {
    try {await r.cleanup();}catch(e){if(result){result.status='NO-GO';result.failures.push(codeOf(e));}else throw e;}
  }
  result.workerExits=r.workerExits;
  jsonFile(dir,'nx115_summary.json',result);return result;
}

async function fixtureCase(dir,kind,o) {
  const r=await controller(dir,{...o,actors:1,crashes:1},{fixture:true});let result;
  try {
    await r.admit();
    const op=r.purchase(r.actors[0]);
    if(kind!=='orphan')await r.perform(op);
    else {op.attempts++;r.journal.write('request',{operation:r.journal.pseudonym('o_',op.key),actor:r.journal.pseudonym('a_',op.account),action:op.action,attempt:op.attempts});}
    await r.worker.call('fixture_barrier',{kind,account:op.account,key:op.key,price:r.item.price});
    r.journal.write('kill',{cycle:0,phase:'fixture'});r.journal.sync();
    const killed=await r.worker.kill();await r.closeSockets();r.workerExits.push(await r.worker.cleanup());
    const restarted=await r.boot(true),sameDb=restarted.dbFingerprint===r.identity.dbFingerprint;
    r.journal.write('restart',{cycle:0,sameDb,actors:1});r.journal.close();
    const identity=r.journal.identity();let journalFile=r.journal.file;
    if(kind==='journal_corrupt'||kind==='journal_truncated') {
      const bytes=fs.readFileSync(journalFile),copy=kind==='journal_corrupt'?Buffer.from(bytes):bytes.subarray(0,bytes.length-40);
      if(kind==='journal_corrupt')copy[0]=91;
      journalFile=path.join(dir,'corrupted_parent_journal.jsonl');fs.writeFileSync(journalFile,copy,{flag:'wx',mode:0o600});
    }
    const audit=await verifyCrashLedger({db:{snapshot:()=>r.worker.call('snapshot')},parent:r.parent,
      journal:{...r.journal,file:journalFile,identity},kills:[{...killed,sameDb}],expectedActors:1,expectedCrashes:kind==='incomplete_crashes'?2:1,fixture:true});
    result={name:kind,expected:kind==='healthy'?'GO':'NO-GO',actual:audit.status,failures:audit.failures,counts:audit.counts,signal:killed.signal,sameDb,
      identity:r.identity,journal:identity,kill:killed,restart:restarted,fixtureBarrier:'committed_before_owned_kill'};
  } catch(e) {result={name:kind,expected:kind==='healthy'?'GO':'NO-GO',actual:'ERROR',failures:[codeOf(e)],signal:null,sameDb:false};}
  finally {await r.cleanup();}
  jsonFile(dir,'fixture_summary.json',result);return result;
}

async function selfTest(dir,o) {
  const cases=[];
  for(const name of ['healthy','orphan','amount','duplicate','missing','journal_corrupt','journal_truncated','negative','incomplete_crashes']) {
    const own=ownDirectory(path.join(dir,name)),result=await fixtureCase(own,name,o);cases.push(result);
    process.stdout.write(canonical({event:'nx115_control',name,actual:result.actual,expected:result.expected})+'\n');
    if(result.actual==='ERROR')break;
  }
  const required={orphan:'orphan_effect',amount:'amount_mismatch',duplicate:'duplicate_effect',missing:'missing_effect',journal_corrupt:'journal_corrupt',journal_truncated:'journal_truncated',negative:'negative_balance',incomplete_crashes:'incomplete_crashes'};
  const ok=cases.length===9&&cases.every(c=>c.actual===c.expected&&c.signal==='SIGKILL'&&c.sameDb&&(c.name==='healthy'||c.failures.includes(required[c.name])));
  const result={schema:'nx115_self_test_v1',status:ok?'GO':'NO-GO',synthetic:true,cases,failures:ok?[]:['negative_controls_incomplete_or_wrong'],
    limitation:'Separate on-disk fixtures, explicit fixture SQL only; measured drill never enables the fixture command.'};
  jsonFile(dir,'nx115_summary.json',result);return result;
}

/** Own a new directory and a single child at a time. Small programmatic runs
 * exercise routes but return NO-GO/acceptance_scale; only 300 actors x 10 kills
 * can certify the measured drill. Self-tests always identify synthetic evidence.
 */
export async function runCrashDrill(options={}) {
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['outDir','actors','crashes','seed','workers','signal','selfTest'].includes(k)))fail('argument_options');
  const o={actors:options.actors??300,crashes:options.crashes??10,seed:options.seed??115,workers:options.workers??4,signal:options.signal};
  if(!integer(o.actors,1,300)||!integer(o.crashes,1,10)||!integer(o.seed,0,0xffffffff)||!integer(o.workers,1,4)||options.selfTest!==undefined&&typeof options.selfTest!=='boolean')fail('argument_range');
  const dir=ownDirectory(options.outDir);
  return options.selfTest?selfTest(dir,o):normalDrill(dir,o);
}

function parseArgs(args) {
  const o={};
  for(let i=0;i<args.length;i++) {
    const a=args[i];if(a==='--self-test'){if(o.selfTest)fail('argument_duplicate');o.selfTest=true;continue;}
    const field={'--actors':'actors','--crashes':'crashes','--seed':'seed','--out-dir':'outDir'}[a];
    if(!field||Object.hasOwn(o,field)||args[i+1]===undefined)fail('argument_cli');
    const value=args[++i];o[field]=field==='outDir'?value:Number(value);
  }
  return o;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url) {
  if(process.argv[2]==='--nx115-private-worker') {
    try{await serverWorker();}catch(e){process.stderr.write(canonical({error:codeOf(e)})+'\n');process.exitCode=1;}
  } else {
    const abort=new AbortController(),stop=()=>abort.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
    try {
      const result=await runCrashDrill({...parseArgs(process.argv.slice(2)),signal:abort.signal});
      process.stdout.write(canonical({status:result.status,synthetic:result.synthetic,failures:result.failures})+'\n');
      process.exitCode=result.status==='GO'?0:1;
    } catch(e){process.stderr.write(canonical({status:'NO-GO',error:codeOf(e)})+'\n');process.exitCode=1;}
    finally{process.off('SIGINT',stop);process.off('SIGTERM',stop);}
  }
}

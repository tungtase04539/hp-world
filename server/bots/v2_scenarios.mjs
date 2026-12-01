#!/usr/bin/env node
// Explicit local harness only. Importing this module loads builtins and installs nothing.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash, createHmac, randomBytes} from 'node:crypto';
import {fork, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {performance} from 'node:perf_hooks';

const freeze=value=>{
  if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}
  return value;
};
const FIELDS=['version','kind','sequence','runId','seed','baseHash','sourceHash','configHash','harnessHash',
  'monotonicMs','timeVn','actor','cohort','job','service','action','quality','rank','group','groupSize','u18',
  'durationS','activeS','afkS','gross','net','passiveCredit','costs','capApplied','replay','refusal',
  'balanceBefore','balanceAfter','receipt','source','bucket','committedAtVn','detail'];
export const V2_BOT_LOG_SCHEMA=freeze({version:1,format:'jsonl',fields:FIELDS,
  kinds:['run','wallet','passive','action','feature','tick','reconciliation','stop'],
  moneyUnit:'integer_game_dong',durationUnit:'real_seconds',monotonicUnit:'milliseconds',
  absent:null,maxLineBytes:32768});
const word=value=>typeof value==='string'&&/^[a-z][a-z0-9_.]{0,79}$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);
const label=(value,fallback=null)=>word(value)?value:fallback;
const hash=(value,length=64)=>typeof value==='string'&&new RegExp('^[a-f0-9]{'+length+'}$').test(value);
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const money=value=>Number.isSafeInteger(value);
const vnTime=value=>new Date(value+7*3600000).toISOString().replace('Z','+07:00');
const sha=value=>createHash('sha256').update(value).digest('hex');
const harnessErrors=new WeakSet();
const error=code=>{const e=new Error('i1g_'+code);harnessErrors.add(e);return e;};
const detailKeys=new Set(['mode','actors','seconds','warmupSeconds','v2','phase','node','scenarioHash','hashes','legacyScenario',
  'serverSrc','shared','content','legacyBots','dependencyLock','clientRules','bootstrap','name','provides','status','catalogCount','expectedRefusal','outcome',
  'walletRows','walletNet','walletGross','walletCost','passiveRows','passiveCredits','walletBalance','ok','openingBalance',
  'tick','count','p50','p99','max','ccu','serverCpuUs','serverRssBytes','captureCpuUs','captureMs','backpressureWrites',
  'pendingPeak','bytes','lines','reconciliationOk','serverErrors','actorsConnected','httpRequests','legacySnapshots',
  'timersAfterStop','aborted','harnessCpuUs','workerCpuUs','measurementMs','captureQueries','covered','unsupported','botErrors','decodeErrors','connectFailures',
  'solver','warmupExcluded','scenarioSeed','serverSeedsControlled','captureEnabled','tickReport','refunds','jobs','job','reason','available','valid','flags','samples','writeWaitMs']);
function validDetail(value,depth=0){
  if(value===null||typeof value==='boolean'||finite(value))return true;
  if(typeof value==='string')return /^[A-Za-z][A-Za-z0-9_.]{0,79}$/.test(value)||hash(value)||/^v\d+\.\d+\.\d+$/.test(value);
  if(depth>5)return false;
  if(Array.isArray(value))return value.length<=512&&value.every(x=>validDetail(x,depth+1));
  return value&&Object.getPrototypeOf(value)===Object.prototype&&Object.entries(value).every(([k,v])=>detailKeys.has(k)&&validDetail(v,depth+1));
}
export function parseV2BotLine(line){
  if(typeof line!=='string'||Buffer.byteLength(line)>V2_BOT_LOG_SCHEMA.maxLineBytes)throw error('schema');
  let row;try{row=JSON.parse(line);}catch{throw error('schema_json');}
  const bad=()=>{throw error('schema');};
  if(!row||Object.keys(row).sort().join('|')!==[...FIELDS].sort().join('|')||row.version!==1||!V2_BOT_LOG_SCHEMA.kinds.includes(row.kind))bad();
  if(!Number.isSafeInteger(row.sequence)||row.sequence<0||!Number.isSafeInteger(row.seed)||!finite(row.monotonicMs)||row.monotonicMs<0)bad();
  if(typeof row.runId!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(row.runId)||!hash(row.baseHash,40)||![row.sourceHash,row.configHash,row.harnessHash].every(v=>hash(v)))bad();
  const timestamp=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}\+07:00$/.test(value)&&Number.isFinite(Date.parse(value));
  if(!timestamp(row.timeVn)||row.committedAtVn!==null&&!timestamp(row.committedAtVn))bad();
  if(row.actor!==null&&(typeof row.actor!=='string'||!/^a_[a-f0-9]{24}$/.test(row.actor)))bad();
  if(row.receipt!==null&&(typeof row.receipt!=='string'||!/^r_[a-f0-9]{32}$/.test(row.receipt)))bad();
  for(const key of ['cohort','job','service','action','rank','group','refusal','source','bucket'])if(row[key]!==null&&!word(row[key]))bad();
  for(const key of ['durationS','activeS','afkS','quality'])if(row[key]!==null&&(!finite(row[key])||row[key]<0))bad();
  for(const key of ['gross','net','passiveCredit','balanceBefore','balanceAfter','groupSize'])if(row[key]!==null&&!money(row[key]))bad();
  for(const key of ['u18','replay'])if(row[key]!==null&&typeof row[key]!=='boolean')bad();
  if(!Array.isArray(row.costs)||row.costs.length>32||row.costs.some(c=>!c||Object.keys(c).sort().join('|')!=='amount|source'||!word(c.source)||!money(c.amount)||c.amount<0))bad();
  if(row.capApplied!==null){const c=row.capApplied;if(!c||Object.keys(c).sort().join('|')!=='applied|limit|reduced|requested'||
    ![c.requested,c.applied,c.limit].every(v=>v===null||money(v)&&v>=0)||c.reduced!==null&&typeof c.reduced!=='boolean')bad();}
  if(!validDetail(row.detail))bad();
  if(['wallet','passive'].includes(row.kind)&&(!row.actor||!row.receipt||!row.committedAtVn||!row.source))bad();
  if(row.kind==='wallet'&&(!money(row.net)||row.net===0||row.gross!==Math.max(0,row.net)||row.passiveCredit!==0||
    !money(row.balanceBefore)||!money(row.balanceAfter)||row.balanceAfter-row.balanceBefore!==row.net||
    row.costs.length!==(row.net<0?1:0)||row.net<0&&(row.costs[0].source!==row.source||row.costs[0].amount!==-row.net)))bad();
  if(row.kind==='passive'&&(!money(row.passiveCredit)||row.passiveCredit<0||row.net!==0||row.gross!==0||
    row.costs.length||row.balanceBefore!==null||row.balanceAfter!==null))bad();
  if(!['wallet','passive'].includes(row.kind)&&([row.net,row.gross,row.passiveCredit,row.balanceBefore,row.balanceAfter].some(v=>v!==null)||row.costs.length))bad();
  return row;
}

/** No subscriber, timer, provider or transaction wrapper is installed. Call scan
 * only OUTSIDE producer transactions. This reads committed rows using its OWN q.
 * A bounded exclusion set (rather than a created_at cursor) also finds late commits.
 */
export async function createV2BotCapture(options={}){
  if(options.enabled!==true)return Object.freeze({enabled:false,scan:async()=>{},recordAction:async()=>{},close:async()=>({enabled:false})});
  const {db,run}=options;
  if(!db?.tx||!db?.query)throw error('database_required');
  const key=randomBytes(32),pseudonym=(prefix,value)=>prefix+createHmac('sha256',key).update(value).digest('hex').slice(0,prefix==='a_'?24:32);
  const positive=(n,fallback,max)=>{if(n===undefined)return fallback;if(!Number.isSafeInteger(n)||n<=0||n>max)throw error('capture_limit');return n;};
  const pageSize=positive(options.pageSize,128,2048),maxPending=positive(options.maxPending,16,256),maxReceipts=positive(options.maxReceipts,200000,1000000);
  const actors=new Map(),seenWallet=new Set(),seenPassive=new Set(),start=performance.now(),initialCpu=process.cpuUsage();
  const stats={walletNet:0,walletGross:0,walletCost:0,passiveCredits:0,walletRows:0,passiveRows:0,
    pendingPeak:0,backpressureWrites:0,writeWaitMs:0,bytes:0,lines:0,captureQueries:0,captureMs:0,captureCpuUs:0};
  let pending=0,tail=Promise.resolve(),failure=null,closing=false,closed,sequence=0,lastMono=0;
  const stream=options.writable??fs.createWriteStream(options.out,{flags:'wx',highWaterMark:16384,mode:0o600});
  const onError=e=>{failure??=e;};stream.on('error',onError);
  const harnessHash=run?.harnessHash??sha(fs.readFileSync(fileURLToPath(import.meta.url)));
  const base={runId:run?.runId,seed:run?.seed,baseHash:run?.baseHash,sourceHash:run?.sourceHash,configHash:run?.configHash,harnessHash};
  function makeRow(kind,values={}){
    lastMono=Math.max(lastMono,performance.now()-start);
    return {version:1,kind,sequence:sequence++,...base,monotonicMs:lastMono,timeVn:vnTime(Date.now()),
      actor:null,cohort:null,job:null,service:null,action:null,quality:null,rank:null,group:null,groupSize:null,u18:null,
      durationS:null,activeS:null,afkS:null,gross:null,net:null,passiveCredit:null,costs:[],capApplied:null,
      replay:null,refusal:null,balanceBefore:null,balanceAfter:null,receipt:null,source:null,bucket:null,committedAtVn:null,detail:null,...values};
  }
  async function write(kind,values){
    if(failure)throw failure;
    const line=JSON.stringify(makeRow(kind,values));parseV2BotLine(line);
    const at=performance.now();await new Promise((resolve,reject)=>{
      let accepted;try{accepted=stream.write(line+'\n',e=>e?reject(e):resolve());}catch(e){reject(e);}
      if(accepted===false)stats.backpressureWrites++;
    });
    stats.writeWaitMs+=performance.now()-at;stats.lines++;stats.bytes+=Buffer.byteLength(line)+1;
  }
  function enqueue(work){
    if(closing)return Promise.reject(error('capture_closed'));
    if(pending>=maxPending)return Promise.reject(error('backpressure'));
    pending++;stats.pendingPeak=Math.max(stats.pendingPeak,pending);
    const next=tail.then(async()=>{
      if(failure)throw failure;const at=performance.now(),cpu=process.cpuUsage();
      try{return await work();}finally{const c=process.cpuUsage(cpu);stats.captureCpuUs+=c.user+c.system;stats.captureMs+=performance.now()-at;}
    }).catch(e=>{failure??=e;throw e;}).finally(()=>pending--);
    tail=next.catch(()=>{});return next;
  }
  const qOne=async(q,sql,args)=>{stats.captureQueries++;return q.one(sql,args);};
  const qRows=async(q,sql,args)=>{stats.captureQueries++;return (await q.query(sql,args)).rows;};
  let hasPassive=false,hasTasks=false,hasServices=false;
  const baselineWallet=new Set(),baselinePassive=new Set();
  const ids=()=>[...actors.keys()];
  const actorView=id=>{const a=actors.get(id);if(!a)throw error('unknown_actor');return {actor:a.actor,cohort:a.cohort,u18:a.u18};};
  const totals=()=>({walletRows:0,walletNet:0,walletGross:0,walletCost:0,passiveRows:0,passiveCredits:0});
  try{
    // Baseline is taken after admission/warmup, while harness actions are quiescent.
    await db.tx(async q=>{
      const tables=await qOne(q,"SELECT to_regclass('v2_passive_credit') AS passive,to_regclass('v2_jobs4_task') AS tasks,to_regclass('v2_service_log') AS services");
      hasPassive=!!tables.passive;hasTasks=!!tables.tasks;hasServices=!!tables.services;
      for(const input of options.actors??[]){
        if(typeof input.accountId!=='string'||actors.has(input.accountId)||actors.size>=2000)throw error('actor_limit');
        const latest=await qOne(q,'SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[input.accountId]);
        actors.set(input.accountId,{actor:pseudonym('a_',input.accountId),cohort:label(input.cohort,'generated'),
          u18:typeof input.u18==='boolean'?input.u18:null,openingBalance:Number(latest?.balance??0),lastBalance:Number(latest?.balance??0),...totals()});
      }
      for(const row of await qRows(q,'SELECT id FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) LIMIT $2',[ids(),maxReceipts+1])){seenWallet.add(row.id);baselineWallet.add(row.id);}
      if(hasPassive)for(const row of await qRows(q,'SELECT key FROM v2_passive_credit WHERE account_id=ANY($1::uuid[]) LIMIT $2',[ids(),maxReceipts+1])){seenPassive.add(row.key);baselinePassive.add(row.key);}
    });
    if(seenPassive.size+seenWallet.size>maxReceipts)throw error('receipt_limit');
    await write('run',{detail:options.detail??{actors:actors.size,captureEnabled:true}});
  }catch(e){stream.destroy();key.fill(0);throw e;}
  function remember(set,value){
    if(seenWallet.size+seenPassive.size>=maxReceipts)throw error('receipt_limit');
    set.add(value);
  }
  async function walletMetadata(q,row){
    const meta={job:null,rank:null,quality:null,group:null,groupSize:null,u18:null,durationS:null,activeS:null,afkS:null,service:null,capApplied:null};
    if(hasTasks&&row.source==='job4_wage'){
      const task=await qOne(q,"SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND 'job4:'||task_id=$2",[row.account_id,row.idempotency_key]);
      if(task){
        const duration=(new Date(task.finished_at)-new Date(task.accepted_at))/1000;
        Object.assign(meta,{job:label(task.job_id),rank:label(task.rank),quality:task.quality==null?null:Number(task.quality),u18:task.u18_active,
          durationS:finite(duration)&&duration>=0?duration:null,activeS:Number(task.active_seconds),groupSize:task.group_id?null:1,
          // Only a persisted measurement may fill AFK. Wall minus active also
          // contains server delays/rounding and is not a measured AFK duration.
          afkS:finite(task.result?.afkMs)?task.result.afkMs/1000:finite(task.evaluation?.afkMs)?task.evaluation.afkMs/1000:null,
          capApplied:task.result?.dailyCap==null?null:{requested:null,applied:Number(row.amount),limit:task.result.dailyCap,reduced:null}});
        if(task.group_id){const count=await qOne(q,'SELECT count(*)::int AS n FROM v2_jobs4_group_member WHERE group_id=$1',[task.group_id]);meta.groupSize=count.n;}
      }
    }else if(hasServices&&['svc_wage','svc_buy'].includes(row.source)){
      const receipt=await qOne(q,"SELECT l.*,o.job_id FROM v2_service_log l JOIN v2_service_order o ON o.id=l.order_id WHERE $1 IN ('svc_wage:'||l.order_id,'svc_buy:'||l.order_id)",[row.idempotency_key]);
      if(receipt)Object.assign(meta,{service:receipt.kind,job:label(receipt.job_id),durationS:Number(receipt.seconds),
        capApplied:receipt.receipt?.dailyCap==null?null:{requested:null,applied:Math.max(0,Number(row.amount)),limit:receipt.receipt.dailyCap,reduced:null}});
    }
    return meta;
  }
  async function scan(){
    for(const table of ['wallet','passive']){
      if(table==='passive'&&!hasPassive)continue;
      while(true){
        const rows=await db.tx(async q=>{
          if(table==='passive'){
            const rows=await qRows(q,'SELECT * FROM v2_passive_credit WHERE account_id=ANY($1::uuid[]) AND NOT(key=ANY($2::text[])) ORDER BY created_at,key LIMIT $3',[ids(),[...seenPassive],pageSize]);
            if(hasServices)for(const row of rows)if(row.source==='service'){
              const receipt=await qOne(q,"SELECT l.kind,o.job_id FROM v2_service_log l JOIN v2_service_order o ON o.id=l.order_id WHERE 'svc:'||l.order_id=$1",[row.key]);
              if(receipt)row.metadata={service:receipt.kind,job:label(receipt.job_id)};
            }
            return rows;
          }
          const wallet=await qRows(q,'SELECT * FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) AND NOT(id=ANY($2::bigint[])) ORDER BY id LIMIT $3',[ids(),[...seenWallet],pageSize]);
          for(const row of wallet)row.metadata=await walletMetadata(q,row);return wallet;
        });
        for(const row of rows){
          if(seenWallet.size+seenPassive.size>=maxReceipts)throw error('receipt_limit');
          const a=actors.get(row.account_id),source=label(row.source);if(!source)throw error('ledger_source');
          if(table==='wallet'){
            const n=Number(row.amount),before=Number(row.balance)-n;
            if(before!==a.lastBalance)throw error('balance_chain');
            const costs=n<0?[{source,amount:-n}]:[];
            await write('wallet',{...actorView(row.account_id),source,receipt:pseudonym('r_','wallet:'+row.id),
              committedAtVn:vnTime(new Date(row.created_at).getTime()),gross:Math.max(0,n),net:n,passiveCredit:0,costs,
              balanceBefore:before,balanceAfter:Number(row.balance),...row.metadata,group:label(options.jobGroups?.[row.metadata.job]),u18:row.metadata.u18??a.u18});
            remember(seenWallet,row.id);a.lastBalance=Number(row.balance);a.walletRows++;a.walletNet+=n;a.walletGross+=Math.max(0,n);a.walletCost+=Math.max(0,-n);
            stats.walletRows++;stats.walletNet+=n;stats.walletGross+=Math.max(0,n);stats.walletCost+=Math.max(0,-n);
          }else{
            const applied=Number(row.applied),requested=Number(row.requested);
            await write('passive',{...actorView(row.account_id),source,bucket:row.bucket,receipt:pseudonym('r_','passive:'+row.key),
              committedAtVn:vnTime(new Date(row.created_at).getTime()),gross:0,net:0,passiveCredit:applied,
              capApplied:source==='v2_till'?null:{requested,applied,limit:null,reduced:applied<requested},...row.metadata});
            remember(seenPassive,row.key);a.passiveRows++;a.passiveCredits+=applied;stats.passiveRows++;stats.passiveCredits+=applied;
          }
        }
        if(rows.length<pageSize)break;
      }
    }
  }
  async function reconcile(){
    let ok=true;
    for(const [id,a] of actors){
      const committed=await db.tx(async q=>{
        const wallet=await qOne(q,`SELECT count(*)::int AS "walletRows",COALESCE(sum(amount),0)::bigint AS "walletNet",
          COALESCE(sum(GREATEST(amount,0)),0)::bigint AS "walletGross",COALESCE(sum(GREATEST(-amount,0)),0)::bigint AS "walletCost"
          FROM wallet_ledger WHERE account_id=$1 AND NOT(id=ANY($2::bigint[]))`,[id,[...baselineWallet]]);
        const balance=await qOne(q,'SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]);
        const passive=hasPassive?await qOne(q,`SELECT count(*)::int AS "passiveRows",COALESCE(sum(applied),0)::bigint AS "passiveCredits"
          FROM v2_passive_credit WHERE account_id=$1 AND NOT(key=ANY($2::text[]))`,[id,[...baselinePassive]]):{passiveRows:0,passiveCredits:0};
        return {...wallet,...passive,walletBalance:Number(balance?.balance??0)};
      });
      const matches=Object.keys(totals()).every(k=>Number(committed[k])===a[k])&&a.openingBalance+a.walletNet===committed.walletBalance;
      ok&&=matches;await write('reconciliation',{...actorView(id),detail:{...committed,openingBalance:a.openingBalance,ok:matches}});
    }
    return {ok};
  }
  const capture={enabled:true,
    scan:()=>enqueue(scan),
    recordAction:(id,input={})=>enqueue(()=>write('action',{...actorView(id),action:label(input.action,'unknown'),
      job:label(input.job),service:label(input.service),replay:typeof input.replay==='boolean'?input.replay:null,
      refusal:label(input.refusal),detail:{...(input.status==null?{}:{status:input.status,expectedRefusal:input.expectedRefusal===true}),
        ...(typeof input.valid==='boolean'?{valid:input.valid}:{}),...(Array.isArray(input.flags)&&input.flags.every(word)?{flags:input.flags}:{}),
        ...(Array.isArray(input.jobs)&&input.jobs.every(row=>word(row.job)&&word(row.reason)&&typeof row.available==='boolean')?{jobs:input.jobs}:{})}})),
    recordFeature:(name,provides)=>enqueue(()=>write('feature',{detail:{name,provides}})),
    recordTick:detail=>enqueue(()=>write('tick',{detail})),
    stats:()=>({...stats}),
    close(detail={}){
      if(closed)return closed;closing=true;
      closed=(async()=>{
        await tail;if(failure)throw failure;
        const at=performance.now(),cpu=process.cpuUsage();await scan();const reconciliation=await reconcile();
        const cost=process.cpuUsage(cpu);stats.captureCpuUs+=cost.user+cost.system;stats.captureMs+=performance.now()-at;
        await write('stop',{detail:{...detail,...stats,reconciliationOk:reconciliation.ok}});
        await new Promise((resolve,reject)=>{stream.once('error',reject);stream.end(resolve);});
        if(!reconciliation.ok)throw error('reconciliation');return {...stats,reconciliation};
      })().catch(e=>{stream.destroy();throw e;}).finally(()=>{key.fill(0);actors.clear();seenWallet.clear();seenPassive.clear();baselineWallet.clear();baselinePassive.clear();});
      return closed;
    },
  };
  const initialCost=process.cpuUsage(initialCpu);stats.captureCpuUs+=initialCost.user+initialCost.system;stats.captureMs+=performance.now()-start;
  return Object.freeze(capture);
}

export function parseV2BotArgs(argv){
  const opts={},flags=new Set(['smoke','soak','tick-report']);
  const values=new Set(['actors','seconds','minutes','out','ccu','server-root','v2','seed','run-id','warmup-seconds','net-workers']);
  for(let i=0;i<argv.length;i++){
    const arg=argv[i],name=arg?.slice(2);if(!arg?.startsWith('--')||Object.hasOwn(opts,name)||!flags.has(name)&&!values.has(name))throw error('argument');
    if(flags.has(name))opts[name]=true;
    else{const next=argv[++i];if(next===undefined||next.startsWith('--'))throw error('argument_value');opts[name]=next;}
  }
  if([opts.smoke,opts.soak,opts.ccu!==undefined].filter(Boolean).length!==1||!opts.out)throw error('argument_mode_out');
  const number=(key,fallback,{integer=true,min=0,max=86400}={})=>{
    const n=opts[key]===undefined?fallback:Number(opts[key]);if(!finite(n)||integer&&!Number.isSafeInteger(n)||n<min||n>max)throw error('argument_'+key);return n;
  };
  if(opts.ccu!==undefined&&!opts['tick-report']||opts.minutes!==undefined&&opts.seconds!==undefined)throw error('argument_duration');
  const mode=opts.smoke?'smoke':opts.soak?'soak':'ccu';
  const actors=number(opts.ccu!==undefined?'ccu':'actors',mode==='smoke'?8:200,{min:1,max:2000});
  if(opts.ccu!==undefined&&opts.actors!==undefined)throw error('argument_actors');
  const seconds=opts.seconds!==undefined?number('seconds',120,{min:1}):60*number('minutes',mode==='soak'?120:mode==='ccu'?2:2,{min:1,max:1440});
  const v2=number('v2',1,{max:1}),seed=number('seed',1107,{max:0xffffffff});
  if(opts['net-workers']!==undefined&&!['0','2'].includes(opts['net-workers']))throw error('argument_net_workers');
  const runId=opts['run-id']??'i1g_'+Date.now();if(!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(runId))throw error('argument_run_id');
  return {mode,actors,seconds,v2,seed,runId,out:path.resolve(opts.out),serverRoot:opts['server-root'],
    ...(opts['net-workers']===undefined?{}:{netWorkers:Number(opts['net-workers'])}),
    warmupSeconds:number('warmup-seconds',0,{max:3600}),tickReport:opts['tick-report']===true};
}

export const V2_WORKER_PROOF_VERSION='net-worker-proof/1';
function workerEndpoint(value){
  let url;try{url=new URL(value);}catch{throw error('worker_endpoint');}
  // Numeric loopback only: no DNS, credentials, alternate paths or URL aliases.
  if(typeof value!=='string'||url.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(url.hostname)||!url.port||
    url.username||url.password||url.pathname!=='/'||url.search||url.hash||![url.origin,url.origin+'/'].includes(value))throw error('worker_endpoint');
  return new URL('/healthz',url).href;
}
function workerHealth(value){
  return {ok:typeof value?.ok==='boolean'?value.ok:null,
    workers:Number.isSafeInteger(value?.workers)&&value.workers>=0?value.workers:null,
    transport:['uws','ws'].includes(value?.transport)?value.transport:null};
}
/** sourceSha is the caller's owned boot identity, not attested by /healthz.
 * The harness supplies both this SHA and the endpoint from the same IPC boot. */
export async function probeV2Workers({serverUrl,expectedWorkers,sourceSha}){
  if(!hash(sourceSha,40))throw error('worker_source');
  if(expectedWorkers!==0&&expectedWorkers!==2)throw error('worker_count');
  const endpoint=workerEndpoint(serverUrl),controller=new AbortController(),limit=8192;
  const timer=setTimeout(()=>controller.abort(),3000);
  let response,reader,observed=null;
  try{
    response=await fetch(endpoint,{method:'GET',redirect:'error',signal:controller.signal,headers:{accept:'application/json'}});
    if(response.status!==200||response.redirected||response.url!==endpoint)throw error('worker_health');
    const length=response.headers.get('content-length');
    if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))throw error('worker_health');
    reader=response.body.getReader();const chunks=[];let bytes=0;
    while(true){
      const {done,value}=await reader.read();if(done)break;
      bytes+=value.byteLength;if(bytes>limit)throw error('worker_health');chunks.push(value);
    }
    const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));observed=workerHealth(value);
    if(value?.ok!==true||value?.transport!=='uws'||value?.workers!==expectedWorkers)throw error('worker_health');
    return {schema:V2_WORKER_PROOF_VERSION,requestedWorkers:expectedWorkers,effectiveWorkers:value.workers,transport:value.transport,sourceSha};
  }catch{
    // Retain only the three bounded health fields, never arbitrary server data.
    throw Object.assign(error('worker_health'),{health:observed});
  }finally{
    clearTimeout(timer);controller.abort();
    if(reader){await reader.cancel().catch(()=>{});reader.releaseLock();}
    else await response?.body?.cancel().catch(()=>{});
  }
}

// Runner implementation follows. All target-tree imports occur after explicit
// invocation; the v2=0 branch uses only the target's unchanged legacy scenarios.
export async function runV2BotHarness(options){
  const started=performance.now(),admission={started:false};
  try{return await runHarness(options,admission);}
  catch(e){
    const failure=harnessFailure(e,{phase:e?.detail?.phase??'boot',origin:'harness',elapsedMs:performance.now()-started});
    if(admission.started&&typeof options?.out==='string'){
      try{fs.writeFileSync(options.out+'.error.json',JSON.stringify(failureEnvelope(failure))+'\n',{flag:'wx',mode:0o600});}
      catch(cleanup){(failure.detail.cleanup??=[]).push(sanitizeV2BotError(cleanup,{phase:'error_sidecar',origin:'harness'}));}
    }
    throw failure;
  }
}

function treeHash(root,filter=()=>true){
  const h=createHash('sha256');
  function walk(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
      const file=path.join(dir,entry.name),relative=path.relative(root,file).split(path.sep).join('/');
      if(entry.name==='node_modules'||entry.name==='.git'||!filter(relative))continue;
      if(entry.isDirectory())walk(file);
      else if(entry.isFile()){h.update(relative+'\0');h.update(fs.readFileSync(file));h.update('\0');}
    }
  }
  walk(root);return h.digest('hex');
}
function sourceIdentity(serverRoot){
  const repo=path.dirname(serverRoot),git=spawnSync('git',['-C',repo,'rev-parse','HEAD'],{encoding:'utf8',timeout:20000});
  const baseHash=git.stdout?.trim();if(!hash(baseHash,40))throw error('source_git_identity');
  const hashes={serverSrc:treeHash(path.join(serverRoot,'src')),shared:treeHash(path.join(repo,'js','shared')),clientRules:treeHash(path.join(repo,'js')),
    content:treeHash(path.join(repo,'content')),legacyBots:treeHash(path.join(serverRoot,'bots'),p=>p!=='v2_scenarios.mjs'),
    dependencyLock:sha(fs.readFileSync(path.join(serverRoot,'package-lock.json'))),bootstrap:sha(fs.readFileSync(path.join(serverRoot,'test','helpers','client.mjs')))};
  return {baseHash,sourceHash:sha(JSON.stringify(hashes)),hashes};
}
const waitMs=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function childExit(child,ms){
  if(child.exitCode!==null||child.signalCode!==null)return;
  await new Promise(resolve=>{
    const done=()=>{clearTimeout(timer);child.off('exit',done);resolve();};
    const timer=setTimeout(done,ms);child.once('exit',done);
  });
}
const safeCode=e=>{
  const message=typeof e?.message==='string'?e.message:'',code=label(message.replace(/^i1g_/,''),'internal_failure');
  // A token-shaped raw exception message is not a diagnostic code. Keep all
  // existing harness codes, including longer ones created by error().
  return !harnessErrors.has(e)&&(/[0-9a-f]{16,}/i.test(code)||/[A-Za-z0-9_-]{20,}/.test(code)||
    code.length>=20&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(code))?'internal_failure':code;
};
const sanitizeMessage=value=>String(value??'')
  .replace(/\bBearer\s+[^\s<>]+/gi,'Bearer <redacted>')
  .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s<>"'`]+/gi,'<redacted>')
  .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,'<redacted>')
  .replace(/[0-9a-f]{16,}/gi,'<redacted>')
  .replace(/\b[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,value=>value.length>=20?'<redacted>':value)
  .replace(/[A-Za-z0-9_-]{20,}(?:\.[A-Za-z0-9_-]+)*/g,'<redacted>')
  .replace(/(?:\[[0-9a-f:]+\]|\b[A-Za-z0-9_.-]+):\d{1,5}\b/gi,'<redacted>')
  .replace(/(?:[A-Za-z]:[\\/]|\\\\)[^\s<>"'`]+|\/[^\s<>"'`)]*/g,'<redacted>')
  .replace(/[\r\n\t\x00-\x1f\x7f]/g,' ').slice(0,160);
const safeRoute=value=>{
  if(typeof value!=='string')return null;
  try{if(!value.startsWith('/'))value=new URL(value).pathname;}catch{return null;}
  value=value.split(/[?#]/,1)[0];
  return value.startsWith('/')?value.split('/').map((part,i)=>i?sanitizeMessage(part):'').join('/').slice(0,160):null;
};
// A separate diagnostic envelope deliberately leaves the JSONL v1 schema and
// parser unchanged. Never spread an exception, response, request or IPC payload.
export function sanitizeV2BotError(e,context={}){
  const source=e?.detail??{},pick=key=>context[key]??source[key]??null;
  const token=value=>value===null||value===undefined?null:sanitizeMessage(value).slice(0,64);
  const number=value=>finite(value)&&value>=0?value:null;
  const status=pick('status');
  const detail={phase:token(pick('phase')??'boot'),origin:source.origin==='server_worker'?'server_worker':context.origin==='server_worker'?'server_worker':'harness',
    name:token(source.name??e?.name??'Error'),code:token(source.code??e?.cause?.code??e?.code),message:sanitizeMessage(source.message??e?.message),
    route:safeRoute(pick('route')),method:pick('method')==='GET'?'GET':pick('method')==='POST'?'POST':null,
    status:Number.isInteger(status)&&status>=100&&status<=599?status:null,requestSeq:number(pick('requestSeq')),
    elapsedMs:number(source.elapsedMs??context.elapsedMs),workerCommand:token(pick('workerCommand'))};
  if(Array.isArray(source.cleanup))detail.cleanup=source.cleanup.map(d=>sanitizeV2BotError({detail:d}));
  return detail;
}
function harnessFailure(e,context){
  const code=safeCode(e),failure=error(code==='internal_failure'?'internal_'+context.phase:code);
  failure.detail=sanitizeV2BotError(e,context);return failure;
}
const failureEnvelope=e=>({ok:false,error:safeCode(e),detail:sanitizeV2BotError(e)});
function resolveServerRoot(value){
  let root=path.resolve(value??fileURLToPath(new URL('../',import.meta.url)));
  if(!fs.existsSync(path.join(root,'src','main.js'))&&fs.existsSync(path.join(root,'server','src','main.js')))root=path.join(root,'server');
  if(!fs.existsSync(path.join(root,'src','main.js')))throw error('server_root');return root;
}
function comparisonConfig(value,serverRoot){
  if(Array.isArray(value))return value.map(v=>comparisonConfig(v,serverRoot));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>k!=='secrets')
    .map(([k,v])=>[k,comparisonConfig(v,serverRoot)]));
  if(typeof value==='string'){
    for(const [from,to] of [[serverRoot,'<server>'],[path.dirname(serverRoot),'<repo>']])value=value.split(from).join(to);
  }
  return value;
}

async function serverWorker(){
  let app,capture,options,serverRoot,identity,features=[],serverErrors=0,beginCpu,beginAt,cleanupPromise;
  let finalResult,finalFailure,stopDetail={aborted:true},tickCount=0;
  const safeLog={level:'silent',debug(){},info(){},warn(){},error(){serverErrors++;},child(){return this;},isLevel(){return false;}};
  const send=message=>new Promise((resolve,reject)=>{if(!process.connected)return reject(error('ipc_closed'));process.send(message,e=>e?reject(e):resolve());});
  const cleanup=()=>cleanupPromise??=(async()=>{
    // A pending Promise alone does not keep Node alive while native uWS threads
    // drain. Hold the loop until app.stop has actually closed the transports/DB.
    const hold=setInterval(()=>{},1000);
    try{app?.timers.clearAll();await app?.stop('i1g_worker_stop');}finally{clearInterval(hold);}
  })();
  let queue=Promise.resolve();
  process.on('message',message=>{
    queue=queue.then(async()=>{
      const {id,command,data}=message;
      const commandStarted=performance.now();
      try{
        let value;
        if(command==='boot'){
          options=data;serverRoot=resolveServerRoot(options.serverRoot);identity=sourceIdentity(serverRoot);
          const target=file=>import(pathToFileURL(path.join(serverRoot,file)).href);
          const {bootTestServer,testConfig}=await target('test/helpers/client.mjs');
          const {FEATURES}=await target('src/main.js');
          const transport=options.netWorkers===undefined?'ws':'uws';
          if(options.netWorkers!==undefined){
            const {loadUws}=await target('src/net/transport.js');
            if(!loadUws())throw error('uws_unavailable');
          }
          const config={...testConfig({INVITE_REQUIRED:'false',TRANSPORT:transport,NET_WORKERS:String(options.netWorkers??0)}),v2:{enabled:options.v2===1}};
          // Register FIRST: main's reverse stop order drains producers before
          // capture's final committed snapshot, and closes the DB afterwards.
          const lifetime={register(a){a.onStop(async()=>{
            if(!capture)return;
            const cpu=process.cpuUsage(beginCpu);
            try{finalResult=await capture.close({...stopDetail,serverErrors,measurementMs:performance.now()-beginAt,
              serverCpuUs:cpu.user+cpu.system,serverRssBytes:process.memoryUsage().rss});}
            catch(e){finalFailure=e;throw e;}
          });}};
          const local=await bootTestServer({}, {config,log:safeLog,features:[['i1g_capture_lifetime',lifetime],...FEATURES]});app=local.app;
          if(options.v2===1){
            const {I1_FEATURES,whenI1Ready,i1Server}=await target('src/game/v2/integration/server.js');
            await whenI1Ready(app);
            for(const row of I1_FEATURES)for(const name of row.provides)if(!app.has(name))throw error('feature_missing');
            features=i1Server(app).inventory.map(row=>({name:row.name,provides:[...row.provides]}));
          }
          const {publicConfig}=await target('src/config.js');
          // Random ephemeral secret values and ports are intentionally excluded.
          const projection=comparisonConfig(publicConfig(config),serverRoot);
          identity.configHash=sha(JSON.stringify(projection));
          value={game:local.game,ws:local.ws,identity,features};
        }else if(command==='begin'){
          if(capture)throw error('begin_duplicate');
          beginCpu=process.cpuUsage();beginAt=performance.now();
          const tick=app.metrics.get('sim_tick_ms');tickCount=tick?.count??0;
          const groups=options.v2===1?JSON.parse(fs.readFileSync(path.join(serverRoot,'..','content','v2','jobs.json'))).rows:[];
          capture=await createV2BotCapture({enabled:true,db:app.db,out:options.out,actors:data.actors,
            run:{runId:options.runId,seed:options.seed,...identity,harnessHash:sha(fs.readFileSync(fileURLToPath(import.meta.url)))},
            jobGroups:Object.fromEntries(groups.map(row=>[row.id,row.group])),detail:{mode:options.mode,actors:options.actors,
              seconds:options.seconds,warmupSeconds:options.warmupSeconds,v2:options.v2,node:process.version,
              warmupExcluded:true,legacyScenario:'smoke',scenarioSeed:options.seed,serverSeedsControlled:false,hashes:identity.hashes,
              captureEnabled:true,tickReport:options.tickReport===true}});
          for(const row of features)await capture.recordFeature(row.name,row.provides);
          value={ok:true};
        }else if(command==='actions'){
          for(const action of data)await capture.recordAction(action.accountId,action);
          value={ok:true};
        }else if(command==='sample'){
          const sim=app.metrics.get('sim_tick_ms'),n=(sim?.count??0)-tickCount;
          if(!sim?.ring||n>sim.ring.length||n<0)throw error('tick_samples_lost');
          const samples=Array.from({length:n},(_,i)=>sim.ring[(sim.rh-n+i+sim.ring.length)%sim.ring.length]);
          tickCount=sim.count;const sorted=[...samples].sort((a,b)=>a-b),quantile=q=>sorted.length?sorted[Math.max(0,Math.ceil(sorted.length*q)-1)]:null;
          await capture.scan();const cpu=process.cpuUsage(beginCpu);
          value={tick:{count:n,p50:quantile(.5),p99:quantile(.99),max:sorted.at(-1)??null,samples},
            ccu:app.ws.connections,serverCpuUs:cpu.user+cpu.system,serverRssBytes:process.memoryUsage().rss,...capture.stats()};
          // Log only measurement data; no metric labels carrying account/session IDs.
          if(options.tickReport)await capture.recordTick({tick:value.tick,ccu:value.ccu,serverCpuUs:value.serverCpuUs,
            serverRssBytes:value.serverRssBytes,captureCpuUs:value.captureCpuUs,captureMs:value.captureMs,captureQueries:value.captureQueries});
        }else if(command==='stop'){
          stopDetail=data;await cleanup();
          if(finalFailure)throw finalFailure;
          value={...finalResult,serverErrors,timersAfterStop:app?.timers.count??0,features:features.map(row=>row.name)};
        }else throw error('ipc_command');
        await send({id,value});
      }catch(e){
        const primary=command==='stop'&&finalFailure?finalFailure:e;
        const detail=sanitizeV2BotError(primary,{phase:command,origin:'server_worker',workerCommand:command,elapsedMs:performance.now()-commandStarted});
        if(primary!==e)(detail.cleanup??=[]).push(sanitizeV2BotError(e,{phase:command,origin:'server_worker',workerCommand:command}));
        await send({id,error:safeCode(primary),detail});
      }
      finally{if(command==='stop'&&process.connected)process.disconnect();}
    }).catch(async()=>{await cleanup().catch(()=>{});process.exitCode=1;if(process.connected)process.disconnect();});
  });
  process.on('disconnect',()=>{queue=queue.then(cleanup).catch(()=>{process.exitCode=1;});});
  process.on('SIGTERM',()=>{queue=queue.then(cleanup).finally(()=>{process.exitCode=1;if(process.connected)process.disconnect();});});
}

function createWorker(){
  // Preserve explicit loader/preload instrumentation, without inheriting a
  // parent --test/--input-type/-e invocation into the actual server worker.
  const execArgv=[];
  for(let i=0;i<process.execArgv.length;i++){
    const arg=process.execArgv[i];
    if(/^(?:--experimental-loader|--loader|--import|--require|-r)$/.test(arg))execArgv.push(arg,process.execArgv[++i]);
    else if(/^--(?:experimental-loader|loader|import|require)=/.test(arg))execArgv.push(arg);
  }
  const child=fork(fileURLToPath(import.meta.url),['--i1g-server-worker'],{stdio:['ignore','ignore','inherit','ipc'],execArgv});
  const workerCwd=fs.realpathSync(process.cwd());
  const signalOwnedWorker=signal=>{
    if(child.exitCode!==null||child.signalCode!==null)return;
    const parent=spawnSync('ps',['-o','ppid=','-p',String(child.pid)],{encoding:'utf8',timeout:5000});
    if(Number(parent.stdout?.trim())!==process.pid)throw error('server_worker_exit');
    let cwd;
    if(process.platform==='darwin'){
      const result=spawnSync('/usr/sbin/lsof',['-a','-p',String(child.pid),'-d','cwd','-Fn'],{encoding:'utf8',timeout:5000});
      cwd=result.stdout?.split('\n').find(s=>s.startsWith('n'))?.slice(1);
    }else cwd=fs.readlinkSync(`/proc/${child.pid}/cwd`);
    if(cwd!==workerCwd)throw error('server_worker_exit');
    child.kill(signal);
  };
  let seq=0,ended=false,exited=false,stopRequested=false,stopFailure;const pending=new Map();
  child.on('message',m=>{const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);
    if(m.error){const e=error(m.error);e.detail=sanitizeV2BotError({detail:m.detail},{origin:'server_worker',workerCommand:p.command});if(p.command==='stop')stopFailure=e;p.reject(e);}else p.resolve(m.value);});
  const workerError=(code,command,started)=>harnessFailure(error(code),{phase:command??'boot',origin:'server_worker',workerCommand:command,elapsedMs:started===undefined?null:performance.now()-started});
  const fail=()=>{ended=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject(workerError('server_worker_exit',p.command,p.started));}pending.clear();};
  child.on('error',fail);child.on('exit',()=>{exited=true;fail();});
  return {child,
    call(command,data){
      if(ended||!child.connected)return Promise.reject(workerError('server_worker_exit',command));
      if(pending.size>=4)return Promise.reject(workerError('worker_backpressure',command));
      if(command==='stop')stopRequested=true;
      return new Promise((resolve,reject)=>{
        const id=seq++,started=performance.now(),timer=setTimeout(()=>{pending.delete(id);reject(workerError('worker_timeout',command,started));},command==='stop'?10000:90000);
        pending.set(id,{resolve,reject,timer,command,started});child.send({id,command,data},e=>{if(e){clearTimeout(timer);pending.delete(id);reject(workerError('ipc_write',command,started));}});
      });
    },
    async stop(detail={aborted:true}){
      if(!ended&&!stopRequested&&child.connected)await this.call('stop',detail).catch(e=>{stopFailure=e;});
      await childExit(child,10000);
      let forced=false;
      if(!exited){forced=true;signalOwnedWorker('SIGTERM');await childExit(child,10000);}
      if(!exited){signalOwnedWorker('SIGKILL');await once(child,'exit');}
      if(forced||child.exitCode!==0||child.signalCode!==null)throw error('server_worker_exit');
      if(stopFailure)throw stopFailure;
    },
  };
}

async function legacyRuntime(serverRoot,boot,o){
  const load=file=>import(pathToFileURL(path.join(serverRoot,'bots',file)).href);
  const [{Bot},{buildPlan},{buildRoadGraph},{rng,LogHist,LinHist}]=await Promise.all([
    load('lib/bot.mjs'),load('scenarios.mjs'),load('lib/roadgraph.mjs'),load('lib/stats.mjs')]);
  const names=['connectOk','connectFail','authGuest','authRefresh','queued','resumeAttempt','resumeOk','resumeFail','rxBytes','txBytes',
    'msgsIn','msgsOut','snaps','keyframes','decodeErrors','corrects','chatSent','chatRecv','chatRejected','names','capViolations','snapOverBudget','badSlot','drops','textFrames'];
  const W={c:Object.fromEntries(names.map(n=>[n,0])),bump(map,k,n=1){map[k]=(map[k]??0)+n;},err(k){this.errors[k]=(this.errors[k]??0)+1;}};
  for(const name of ['rtt','rttNetem','connectMs','authMs','joinMs','httpMs','resumeMs','resumeHsMs'])W[name]=new LogHist();
  for(const name of ['queuePos','snapBytes','snapRecords'])W[name]=new LinHist(name==='queuePos'?100000:8192);
  for(const name of ['opsIn','http','closes','system','correctReasons','chatRejected','decodeErr','errors'])W[name]={};
  const ctx={W,graph:buildRoadGraph(),pool:{},rand:rng(o.seed)},plan=buildPlan('smoke',{n:o.actors,durS:o.seconds,dropPerMin:0});
  const bots=plan.specs.map(spec=>new Bot({...spec,mode:'full',httpUrl:boot.game,wsUrl:boot.ws+'/play',tier:2,
    deviceId:'i1g_'+randomBytes(12).toString('hex')},ctx));
  let timer,secondsTimer,workerCpuUs=0,stopped=false;const started=performance.now();
  const tick=()=>{
    const cpu=process.cpuUsage();
    for(const bot of bots){if(bot.state==='idle'&&performance.now()-started>=bot.s.startAt)bot.start();
      try{bot.tick(performance.now());}catch{W.err('tick_failure');}}
    const c=process.cpuUsage(cpu);workerCpuUs+=c.user+c.system;
  };
  timer=setInterval(tick,20);secondsTimer=setInterval(()=>{for(const bot of bots)bot.second();},1000);tick();
  return {bots,W,plan,workerCpuUs:()=>workerCpuUs,
    async ready(signal){const deadline=performance.now()+120000;
      while(bots.some(b=>b.state!=='live')){if(signal?.aborted)throw error('aborted');if(performance.now()>deadline)throw error('actors_not_connected');await waitMs(50);}
    },
    async stop(){if(stopped)return;stopped=true;clearInterval(timer);clearInterval(secondsTimer);
      for(const bot of bots){const socket=bot.ws;bot.ws=null;bot.stop();socket?.terminate();bot.creds=null;bot.access=null;}
    }};
}

// An intent plan describes controls, not a recorded/replayed input log. Actual
// atMs/reactionMs are sampled only when the real-time controller acts below.
function intentPlan(task){
  if(!task||typeof task!=='object')return null;
  const out=[],add=(target,cue,kind,payload)=>out.push({target,cue,kind,payload});
  if(task.jobId==='nghe_si'){
    for(const b of task.stimuli)add(b.targetAtMs,b.scheduledMs,'tap',{beatId:b.id,lane:b.lane});
    add(task.completion.targetAtMs,task.completion.scheduledMs,'complete',{});
  }else if(task.jobId==='sua_xe'){
    for(const step of task.steps){
      const p={stepId:step.id,partId:step.partId};add(step.targetAtMs,step.scheduledMs,step.action==='torque'?'press':step.action,p);
      if(step.action==='torque')add(step.targetAtMs+step.arcCenterDeg/task.torque.rotationDeg*task.torque.rotationMs,step.scheduledMs,'release',p);
    }
  }else if(['tra_da','phu_bep'].includes(task.jobId)&&Array.isArray(task.params?.plan)){
    const push=(s,kind,at,value)=>{const cue=task.cues.find(c=>c.id===s.cueId);add(at,cue.visibleAtMs,kind,
      {cueId:cue.id,orderId:cue.orderId,stationId:cue.stationId,...(value===undefined?{}:{value})});};
    for(const s of task.params.plan){
      if(['scrub','prepare'].includes(s.op)){
        push(s,'hold',s.startAtMs);
        for(let i=0;i<task.params.zones;i++)push(s,'stroke',s.startAtMs+(i+1)*(s.targetAtMs-s.startAtMs)/(task.params.zones+1),i);
        push(s,'release',s.targetAtMs);
      }else if(s.op==='cook'){
        push(s,'heat',s.startAtMs,task.params.heatLevels[1]);push(s,s.turn,(s.startAtMs+s.targetAtMs)/2);push(s,'lift',s.targetAtMs);
      }else if(['pour','brew'].includes(s.op)){push(s,'hold',s.startAtMs);push(s,'release',s.targetAtMs);}
      else if(s.op==='ice'){for(let i=0;i<s.count;i++)push(s,'ice',s.targetAtMs-(s.count-i)*task.params.leadMs/2);push(s,'ice_done',s.targetAtMs);}
      else push(s,s.op,s.targetAtMs,s.value);
    }
  }else return null;
  return out.sort((a,b)=>a.target-b.target);
}

async function runHarness(input,admission){
  // Validate programmatic invocations with the same CLI contract.
  if(input.netWorkers!==undefined&&input.netWorkers!==0&&input.netWorkers!==2)throw error('argument_net_workers');
  const transport=input.netWorkers===undefined?'ws':'uws';
  if(input.transport!==undefined&&input.transport!==transport)throw error('worker_transport');
  const o=parseV2BotArgs([...(input.mode==='ccu'?['--ccu',String(input.actors),'--tick-report']:['--'+input.mode,'--actors',String(input.actors)]),
    '--seconds',String(input.seconds),'--out',input.out,'--v2',String(input.v2??1),'--seed',String(input.seed??1107),
    '--run-id',input.runId??'i1g_'+Date.now(),'--warmup-seconds',String(input.warmupSeconds??0),...(input.serverRoot?['--server-root',input.serverRoot]:[]),
    ...(input.tickReport&&input.mode!=='ccu'?['--tick-report']:[]),...(input.netWorkers===undefined?[]:['--net-workers',String(input.netWorkers)])]);
  o.serverRoot=resolveServerRoot(o.serverRoot);fs.mkdirSync(path.dirname(o.out),{recursive:true});
  // New run IDs/files after abort; never overwrite an earlier incomplete capture.
  const proofOut=o.out+'.workers.json';
  if(fs.existsSync(o.out)||fs.existsSync(proofOut)||fs.existsSync(o.out+'.error.json'))throw error('output_exists');
  // Refused arguments/output ownership never begin a run or create artifacts.
  // Runtime failures from this point always retain the private error sidecar.
  admission.started=true;
  const worker=createWorker();let runtime,capturing=false,stopResult,requestCount=0,unexpectedHttp=0;
  let workerProof,health=null,proofWritten=false,primary,httpFailure,requestSeq=0;
  const harnessStarted=performance.now(),requestFetch=input.fetch??globalThis.fetch;
  const proofBoot={game:null,sourceSha:null};
  const writeWorkerProof=()=>{
    if(o.netWorkers===undefined||proofWritten)return;proofWritten=true;
    fs.writeFileSync(proofOut,JSON.stringify({runId:o.runId,out:o.out,workerProof:workerProof??null,health,boot:proofBoot})+'\n',{flag:'wx',mode:0o600});
  };
  const signal=input.signal;
  let phase='boot';
  const checkAbort=()=>{if(signal?.aborted)throw error('aborted');};
  const buffered=[],flush=async()=>{if(buffered.length)await worker.call('actions',buffered.splice(0,buffered.length));};
  const call=async(bot,url,body,meta={})=>{
    const started=performance.now(),sequence=++requestSeq,method=body?'POST':'GET';let response;
    const context=()=>({phase,origin:'harness',route:url,method,status:response?.status??null,requestSeq:sequence,elapsedMs:performance.now()-started});
    try{
    checkAbort();const token=await bot._ensureAccess();
    response=await requestFetch(boot.game+url,{method,headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
    requestCount++;let result;
    try{result=await response.json();}
    catch(e){
      // Native JSON parse errors can quote the response body. Retain their
      // class/code without exporting that body through a diagnostic message.
      throw Object.assign(new Error('Invalid JSON response'),{name:e?.name??'Error',cause:{code:e?.cause?.code??e?.code}});
    }
    const code=label(result.error,response.ok?null:'http_refused');
    // A documented absent G11 provider refuses service_unavailable. Unexpected
    // 5xx elsewhere aborts; these statuses are never called successful activity.
    const expectedRefusal=url==='/v1/services'&&code==='service_unavailable';
    if(response.status>=500&&!expectedRefusal){unexpectedHttp++;httpFailure??=harnessFailure(error('unexpected_http'),context());}
    const jobs=Array.isArray(result.jobs)&&meta.action==='catalog'?result.jobs.map(row=>({job:row.jobId,available:row.available===true,reason:label(row.reason??row.code,'available')})):undefined;
    buffered.push({accountId:bot.creds.account,action:meta.action??'state',job:meta.job??null,service:meta.service??null,
      status:response.status,refusal:code,replay:result.replay===true,expectedRefusal,valid:result.valid,flags:result.flags,jobs});
    if(buffered.length>=16)await flush();
    return {status:response.status,body:result};
    }catch(e){throw harnessFailure(e,context());}
  };
  let boot;
  const state=new Map(),requests=new Map(),req=bot=>{const n=((requests.get(bot)??0)+1)&65535;requests.set(bot,n);return n;};
  let sampleCount=0,harnessStartCpu,measurementStart,legacySnapsAtStart=0,workerCpuAtStart=0;
  try{
    boot=await worker.call('boot',o);
    if(o.netWorkers!==undefined){
      phase='worker_probe';
      if(hash(boot.identity?.baseHash,40))proofBoot.sourceSha=boot.identity.baseHash;
      workerEndpoint(boot.game);proofBoot.game=boot.game;
      try{workerProof=await probeV2Workers({serverUrl:boot.game,expectedWorkers:o.netWorkers,sourceSha:boot.identity?.baseHash});}
      catch(e){health=e.health??null;throw e;}
      health={ok:true,workers:workerProof.effectiveWorkers,transport:workerProof.transport};writeWorkerProof();
    }
    phase='admission';runtime=await legacyRuntime(o.serverRoot,boot,o);await runtime.ready(signal);
    const warmUntil=performance.now()+o.warmupSeconds*1000;
    while(performance.now()<warmUntil){checkAbort();await waitMs(Math.max(1,Math.min(1000,warmUntil-performance.now())));}
    checkAbort();
    phase='begin';await worker.call('begin',{actors:runtime.bots.map((bot,i)=>({accountId:bot.creds.account,cohort:i%2?'constructive':'explore',u18:false}))});
    capturing=true;measurementStart=performance.now();harnessStartCpu=process.cpuUsage();legacySnapsAtStart=runtime.W.c.snaps;workerCpuAtStart=runtime.workerCpuUs();
    if(o.v2===1){
      phase='discovery';
      // Exercise registered HTTP surfaces after the real discovery readiness gate.
      const routes=['/v1/fleet','/v1/services','/v1/world/state','/v1/shop4','/v1/so','/v1/rep','/v1/cups','/v1/npc','/v1/jobs4/service/state',
        '/v1/jobs4/port/state','/v1/jobs4/service/tour/state','/v1/rare_items/sync','/v1/kite_feats','/v1/homes/v2','/v1/talents','/v1/quest3/state'];
      for(let i=0;i<routes.length;i++)await call(runtime.bots[i%runtime.bots.length],routes[i],null,{action:'discover_'+routes[i].slice(4).replaceAll('/','_')});
      await call(runtime.bots[0],'/v1/v2/needs',{action:'state'},{action:'discover_needs'});
    }
    let nextSample=performance.now(),nextQuote=performance.now(),pollIndex=0;
    const lastPoll=new Map();
    // Discovery can consume a short smoke's budget. Complete one real control
    // turn before checking the deadline so it still exercises catalog/traffic.
    do{
      checkAbort();
      if(o.v2===1){
        phase='controls';
        for(const bot of runtime.bots){
          const running=state.get(bot);if(!running)continue;
          const elapsed=Date.now()-running.acceptedAt;
          const intent=running.plan[running.index];
          if(intent&&elapsed>=intent.target){
            // One control per iteration; late scheduling stays late and can fail.
            const atMs=Date.now()-running.acceptedAt;
            running.events.push({atMs,reactionMs:Math.max(0,atMs-intent.cue),kind:intent.kind,payload:intent.payload});running.index++;
          }
          if(running.index===running.plan.length&&elapsed>=running.minDurationS*1000){
            const body={taskId:running.taskId,reqId:req(bot),events:running.events};
            await call(bot,'/v1/jobs4/finish',body,{action:'finish',job:running.jobId});
            await call(bot,'/v1/jobs4/finish',body,{action:'finish',job:running.jobId});state.delete(bot);
          }
        }
        // One catalog operation per turn keeps the tick sampler and control
        // scheduler responsive at the host's actor count. No parallel SQL load.
        phase='catalog';const bot=runtime.bots[pollIndex++%runtime.bots.length];
        if(!state.has(bot)&&performance.now()-(lastPoll.get(bot)??-Infinity)>=15000){
            lastPoll.set(bot,performance.now());
            const catalog=await call(bot,'/v1/jobs4',null,{action:'catalog'});
            if(catalog.status===200){
            const available=catalog.body.jobs.filter(offer=>offer.available&&offer.status!=='accepted');
            // Choose from actual issued tasks; never invent provider/geometry ports.
            const supported=available.map(offer=>({offer,plan:intentPlan(offer.task)})).filter(x=>x.plan?.length);
            if(supported.length){
            const chosen=supported[(o.seed+bot.s.idx+sampleCount)%supported.length],offer=chosen.offer;
            const accepted=await call(bot,'/v1/jobs4/accept',{taskId:offer.taskId,reqId:req(bot)},{action:'accept',job:offer.jobId});
            if(accepted.status===200)state.set(bot,{...offer,plan:chosen.plan,acceptedAt:accepted.body.acceptedAt,index:0,events:[]});
            }}
        }
        if(performance.now()>=nextQuote){
          phase='services';
          // Quote each real service kind without substituting a missing provider.
          if(runtime.bots.length>1){const buyer=runtime.bots[sampleCount%runtime.bots.length],seller=runtime.bots[(sampleCount+1)%runtime.bots.length];
            for(const kind of ['eat','ride','repair','photo','tour','fleet_rental']){
              const input={kind,sellerId:seller.creds.account,target:{}},meta={service:kind};
              const quote=await call(buyer,'/v1/services',{action:'quote',...input},{...meta,action:'quote'});
              if(quote.status===200&&quote.body.blocked===null){
                const requestId='i1g_service_'+kind+'_'+sampleCount+'_'+buyer.s.idx;
                const started=await call(buyer,'/v1/services',{action:'start',...input,requestId},{...meta,action:'start'});
                if(started.status===200){
                  await call(buyer,'/v1/services',{action:'start',...input,requestId},{...meta,action:'start'});
                  const orderId=started.body.id;
                  const completed=await call(buyer,'/v1/services',{action:'complete',orderId,requestId},{...meta,action:'complete'});
                  if(completed.status===200)await call(buyer,'/v1/services',{action:'complete',orderId,requestId},{...meta,action:'complete'});
                  else await call(buyer,'/v1/services',{action:'cancel',orderId},{...meta,action:'cancel'});
                }
              }
            }}
          nextQuote=performance.now()+15000;
        }
      }
      if(performance.now()>=nextSample){
        phase='sample';
        await flush();await worker.call('sample');sampleCount++;nextSample=performance.now()+1000;
      }
      if(unexpectedHttp)throw httpFailure;
      await waitMs(10);
    }while(performance.now()-measurementStart<o.seconds*1000);
    phase='stop';await flush();await worker.call('sample');
    const cpu=process.cpuUsage(harnessStartCpu),legacySnapshots=runtime.W.c.snaps-legacySnapsAtStart;
    const botErrors=Object.values(runtime.W.errors).reduce((n,v)=>n+v,0);
    const detail={aborted:false,actorsConnected:runtime.bots.filter(b=>b.state==='live').length,httpRequests:requestCount,legacySnapshots,
      botErrors,decodeErrors:runtime.W.c.decodeErrors,connectFailures:runtime.W.c.connectFail,
      harnessCpuUs:cpu.user+cpu.system,workerCpuUs:runtime.workerCpuUs()-workerCpuAtStart,measurementMs:performance.now()-measurementStart};
    await runtime.stop();stopResult=await worker.call('stop',detail);capturing=false;
    if(stopResult.serverErrors||botErrors||detail.decodeErrors||detail.connectFailures||detail.actorsConnected!==o.actors)throw error('run_errors');
    return {...stopResult,...detail,...(workerProof?{workerProof}:{})};
  }catch(e){
    primary=harnessFailure(e,{phase:e?.detail?.phase??phase,origin:'harness',elapsedMs:performance.now()-harnessStarted});
    throw primary;
  }finally{
    const cleanup=[];let cleanupFailure;
    const finish=async(phase,action)=>{
      try{await action();}catch(e){cleanupFailure??=harnessFailure(e,{phase:'stop',origin:'harness'});cleanup.push(sanitizeV2BotError(e,{phase,origin:'harness'}));}
    };
    await finish('cleanup_runtime',()=>runtime?.stop());
    if(capturing)await finish('cleanup_actions',flush);
    state.clear();buffered.length=0;
    await finish('cleanup_worker',()=>worker.stop({aborted:true,httpRequests:requestCount}));
    await finish('cleanup_proof',writeWorkerProof);
    if(cleanup.length){
      if(primary)(primary.detail.cleanup??=[]).push(...cleanup);
      else{
        primary=cleanupFailure;
        primary.detail.cleanup=cleanup;throw primary;
      }
    }
  }
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  if(process.argv[2]==='--i1g-server-worker')await serverWorker();
  else{
    const controller=new AbortController(),abort=()=>controller.abort();
    process.once('SIGINT',abort);process.once('SIGTERM',abort);
    try{
      const result=await runV2BotHarness({...parseV2BotArgs(process.argv.slice(2)),signal:controller.signal});
      process.stdout.write(JSON.stringify({ok:true,...result})+'\n');
    }catch(e){process.stderr.write(JSON.stringify(failureEnvelope(e))+'\n');process.exitCode=1;}
    finally{process.off('SIGINT',abort);process.off('SIGTERM',abort);}
  }
}

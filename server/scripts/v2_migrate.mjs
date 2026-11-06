/** G21 operator-only runner. No registration, migration invocation, events or timers.
 * A plan is a projection made by executing these same writers and rolling back.
 * Stop the game and take an OPS1 backup before applying or rolling back.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {LEGACY_MAPS} from '../../js/shared/v2/ids.js';
import {vnDay} from '../../js/shared/v2/clock.js';
import {legacyQuanToShop} from '../../js/shared/v2/shop_sim.js';
import {seedLegacyXpSql} from '../src/game/jobs4/index.js';
import {backfillLegacyApartments} from '../src/game/homes.js';
import {loadShop4Tables} from '../src/game/shop4.js';
import {importLegacySo} from '../src/game/so.js';

export const V2_MIGRATE_STEPS = Object.freeze(['jobs_xp','homes','quan_cart','so_legacy','talent_free_respec','origin']);
const SCRIPT_VERSION = 'g21.2';
const BATCH_KEY = 72420233, RUN_KEY = 72420234; // Neither key occurs in server/src on the dispatch base.
const REQUIRED = [220,221,222,223,224,228,232,233];
const DISABLED = Object.freeze({});
const TARGET_NAMES = Object.freeze({
  jobs_xp:['v2_job_xp'],
  homes:['game.v2_home_owned','game.v2_home_layout','game.v2_home_active'],
  quan_cart:['v2_shop4_accounts','v2_shop4_lots','v2_shop4_holders'],
  so_legacy:['v2_so_entry'], talent_free_respec:[], origin:[],
});
const SOURCE_NAMES = Object.freeze({
  jobs_xp:['job_levels'], homes:['game.homes'], quan_cart:['player_quan'],
  so_legacy:['passport_stamps','tour_stamps','life2_stamps','account_entitlements','economy_titles'],
  talent_free_respec:['game.talent_accounts','game.talent_nodes','game.talent_respecs'],
  origin:['v2_account','v2_origin'],
});
const inProcess = new WeakSet();
const ident = s => '"' + s.replaceAll('"','""') + '"';
const sha = s => createHash('sha256').update(s).digest('hex');
const canonical = value => JSON.stringify(value, (_key,v) => v && typeof v==='object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)) : v);
const freeze = value => { if (value && typeof value==='object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const uuid = value => typeof value==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
class Refusal extends Error { constructor(code) { super(code); this.code=code; } }
const refuse = (code,table) => { const error=new Refusal(code); if (table) error.table=table; throw error; };
class Projection extends Error { constructor(value) { super('projection'); this.value=value; } }
const add = (object,key,n=1) => { object[key]=(object[key]??0)+n; };
const total = object => Object.values(object).reduce((a,b)=>a+b,0);
const cartId = account => 'lot.k1.g21_'+account.replaceAll('-','').toLowerCase();

async function catalog(q) {
  const rows=(await q.query(`SELECT p.schemaname,p.tablename,c.oid FROM pg_tables p
    JOIN pg_namespace n ON n.nspname=p.schemaname JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=p.tablename
    WHERE p.schemaname IN ('public','game') ORDER BY 1,2`)).rows;
  const cols=(await q.query(`SELECT a.attrelid AS oid,a.attname,i.indisprimary,coalesce(array_position(i.indkey::smallint[],a.attnum),0) AS pos
    FROM pg_attribute a LEFT JOIN pg_index i ON i.indrelid=a.attrelid AND i.indisprimary AND a.attnum=ANY(i.indkey)
    WHERE a.attnum>0 AND NOT a.attisdropped AND a.attrelid=ANY($1::oid[]) ORDER BY a.attrelid,a.attnum`,[rows.map(r=>r.oid)])).rows;
  return rows.map(r=>({key:`${r.schemaname}.${r.tablename}`,name:r.tablename,schema:r.schemaname,
    sql:`${ident(r.schemaname)}.${ident(r.tablename)}`,columns:cols.filter(c=>c.oid===r.oid).map(c=>c.attname),
    pk:cols.filter(c=>c.oid===r.oid&&c.indisprimary).sort((a,b)=>a.pos-b.pos).map(c=>c.attname)}));
}
async function context(db, suppliedTables) {
  return db.tx(async q=>{
    await q.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const list=await catalog(q), schemas=(await q.one('SELECT current_schemas(false) AS names')).names;
    const resolve=(name, optional=false)=>{
      const [schema,bare]=name.includes('.')?name.split('.'):[null,name];
      const matches=list.filter(t=>t.name===bare&&(!schema||t.schema===schema));
      const result=schema?matches[0]:schemas.map(s=>matches.find(t=>t.schema===s)).find(Boolean);
      if (!result && !optional) refuse('migrations_required');
      return result;
    };
    const accounts=resolve('accounts'), migrations=resolve('schema_migrations');
    const applied=(await q.query(`SELECT version FROM ${migrations.sql}`)).rows.map(r=>r.version);
    if (REQUIRED.some(n=>!applied.includes(n))) refuse('migrations_required');
    const book={run:resolve('v2_migrate_run'),receipt:resolve('v2_migrate_receipt')};
    const targets=Object.fromEntries(V2_MIGRATE_STEPS.map(step=>[step,TARGET_NAMES[step].map(name=>resolve(name))]));
    const sources=Object.fromEntries(V2_MIGRATE_STEPS.map(step=>[step,SOURCE_NAMES[step].map(name=>resolve(name,step==='origin'&&name==='v2_origin')).filter(Boolean)]));
    const respec=resolve('game.v2_talent_free_respec');
    const loaded=suppliedTables??{...loadShop4Tables(),ranks:JSON.parse(fs.readFileSync(new URL('../../content/v2/ranks.json',import.meta.url),'utf8'))};
    const tables=freeze(structuredClone(loaded));
    if (!Number.isSafeInteger(tables.shops?.limits?.cart) || tables.shops.limits.cart<1 || !tables.jobs?.rows || !tables.ranks) refuse('invalid_tables');
    const files=['../src/game/jobs4/index.js','../src/game/jobs4/task.js','../../js/shared/v2/jobs/rank.js','../src/game/homes.js','../../js/shared/home.js','../../js/shared/v2/shop_sim.js','../../js/shared/v2/econ.js','../../js/shared/v2/clock.js','../src/game/so.js'];
    const contractDigest=sha(canonical({tables,legacyMaps:LEGACY_MAPS,files:files.map(file=>sha(fs.readFileSync(new URL(file,import.meta.url))))}));
    const scriptDigest=sha(fs.readFileSync(fileURLToPath(import.meta.url)));
    const counters=!!(await q.one("SELECT to_regclass('pg_catalog.pg_stat_xact_user_tables') IS NOT NULL AND current_setting('track_counts')='on' AS ok")).ok;
    return {list,resolve,accounts,book,targets,sources,respec,tables,contractDigest,scriptDigest,counters,schema:accounts.schema};
  });
}
async function setup(q,c) { await q.exec(`SET LOCAL search_path=${ident(c.schema)},pg_catalog,pg_temp; SET LOCAL statement_timeout='300s'`); }
const critical = t => ['wallet_ledger','job_levels','player_quan'].includes(t.name) || t.key==='game.homes' || t.name.startsWith('economy_');
async function snapshot(q,list) {
  const out={};
  for (const t of list) {
    await q.exec('SAVEPOINT g21_hash_scope');
    try {
      const order=t.pk.length?t.pk.map(ident).join(','):'to_jsonb(r)::text COLLATE "C"';
      await q.exec(`DECLARE g21_hash NO SCROLL CURSOR FOR SELECT to_jsonb(r)::text AS value FROM ${t.sql} r ORDER BY ${order}`);
      const combined=createHash('sha256'); let count=0;
      for (;;) {
        const {rows}=await q.query('FETCH FORWARD 10000 FROM g21_hash');
        const chunk=createHash('sha256');
        for (const {value} of rows) { chunk.update(`${Buffer.byteLength(value)}:`); chunk.update(value); }
        combined.update(chunk.digest()); count+=rows.length;
        if (rows.length<10000) break;
      }
      await q.exec('CLOSE g21_hash; RELEASE SAVEPOINT g21_hash_scope');
      combined.update(`:${count}`); out[t.key]={count,sha256:combined.digest('hex')};
    } catch (error) {
      await q.exec('ROLLBACK TO SAVEPOINT g21_hash_scope; RELEASE SAVEPOINT g21_hash_scope');
      if (error.code!=='57014' || critical(t)) refuse('hash_failed',t.key);
      out[t.key]={count:Number((await q.one(`SELECT count(*) AS n FROM ${t.sql}`)).n),hash_skipped:true};
    }
  }
  return out;
}
async function readSnapshot(db,c) {
  return db.tx(async q=>{ await q.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY'); await setup(q,c); return snapshot(q,await catalog(q)); });
}
function compare(before,after,allowed=[]) {
  return [...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>!allowed.includes(key)&&canonical(before[key])!==canonical(after[key]));
}
async function stats(q) {
  return Object.fromEntries((await q.query('SELECT schemaname,relname,n_tup_ins,n_tup_upd,n_tup_del FROM pg_stat_xact_user_tables')).rows
    .map(r=>[`${r.schemaname}.${r.relname}`,[Number(r.n_tup_ins),Number(r.n_tup_upd),Number(r.n_tup_del)]]));
}
async function guardBefore(q,c,targets) {
  return c.counters?{counters:await stats(q)}:{hashes:await snapshot(q,c.list.filter(t=>!targets.includes(t.key)&&!t.name.startsWith('v2_migrate_')))};
}
async function guardAfter(q,c,before,targets,{deleting=false,expected}={}) {
  if (before.hashes) {
    if (compare(before.hashes,await snapshot(q,c.list.filter(t=>Object.hasOwn(before.hashes,t.key)))).length) refuse('unexpected_write');
    return;
  }
  const after=await stats(q);
  for (const key of new Set([...Object.keys(after),...Object.keys(before.counters)])) {
    const delta=(after[key]??[0,0,0]).map((n,i)=>n-(before.counters[key]?.[i]??0));
    if (!delta.some(Boolean) || [c.book.run.key,c.book.receipt.key].includes(key)) continue;
    if (!targets.includes(key) || delta[1] || delta[deleting?0:2]) refuse('unexpected_write');
    if (expected && delta[deleting?2:0] !== (expected[key]??0)) refuse('unexpected_target_write');
  }
  for (const [key,n] of Object.entries(expected??{})) if ((after[key]?.[deleting?2:0]??0)-(before.counters[key]?.[deleting?2:0]??0)!==n) refuse('verifier_unavailable');
}
async function sourceDigest(q,c,step,account,status) {
  const hash=createHash('sha256'); hash.update(`${step}:${account}:${status}:`);
  const list=step==='talent_free_respec'?[...c.sources[step],c.respec]:c.sources[step];
  for (const t of list) {
    hash.update(t.key+':');
    const order=t.pk.length?t.pk.map(ident).join(','):'to_jsonb(r)::text COLLATE "C"';
    await q.query(`DECLARE g21_source NO SCROLL CURSOR FOR SELECT to_jsonb(r)::text AS value FROM ${t.sql} r WHERE account_id=$1 ORDER BY ${order}`,[account]);
    try {
      for (;;) {
        const {rows}=await q.query('FETCH FORWARD 10000 FROM g21_source');
        for (const {value} of rows) { hash.update(`${Buffer.byteLength(value)}:`); hash.update(value); }
        if (rows.length<10000) break;
      }
    } finally { await q.exec('CLOSE g21_source'); }
  }
  return hash.digest('hex');
}
async function selectAccounts(db,c,steps) {
  return db.tx(async q=>{
    await q.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY'); await setup(q,c);
    const out={};
    for (const step of steps) {
      const where=step==='origin'?'true':c.sources[step].map(t=>`EXISTS(SELECT FROM ${t.sql} s WHERE s.account_id=a.id)`).join(' OR ');
      out[step]=(await q.query(`SELECT a.id,a.status FROM ${c.accounts.sql} a WHERE ${where} ORDER BY a.id`)).rows;
    }
    return out;
  });
}
async function targetKeys(q,c,step,account) {
  const out={};
  for (const t of c.targets[step]) {
    if (!t.pk.length) refuse('target_without_pk');
    const where=t.columns.includes('account_id')?'r.account_id=$1':`r.lot_id IN (SELECT lot_id FROM ${c.resolve('v2_shop4_holders').sql} WHERE account_id=$1) OR r.lot_id=$2`;
    const args=t.columns.includes('account_id')?[account]:[account,cartId(account)];
    const keys=t.pk.flatMap(k=>["'"+k+"'",`r.${ident(k)}`]).join(',');
    out[t.key]=(await q.query(`SELECT jsonb_build_object(${keys}) AS key,md5(to_jsonb(r)::text) AS hash FROM ${t.sql} r WHERE ${where} ORDER BY ${t.pk.map(k=>'r.'+ident(k)).join(',')}`,args)).rows;
  }
  return out;
}
function inserted(before,after) {
  const out={};
  for (const [table,rows] of Object.entries(after)) {
    const old=new Map(before[table].map(r=>[canonical(r.key),r.hash]));
    const current=new Map(rows.map(r=>[canonical(r.key),r.hash]));
    for (const [key,hash] of old) if (current.get(key)!==hash) refuse('existing_target_changed');
    const added=rows.filter(r=>!old.has(canonical(r.key))).map(r=>r.key);
    if (added.length) out[table]=added;
  }
  return out;
}
function newCounts(c,steps) {
  return Object.fromEntries(steps.map(step=>[step,{candidates:0,rows:Object.fromEntries(c.targets[step].map(t=>[t.key,0])),kept:0,skips:{},modes:{},checks:{}}]));
}
function emptyReport(c,steps,mode) {
  return {scriptVersion:SCRIPT_VERSION,scriptDigest:c.scriptDigest,contractDigest:c.contractDigest,mode,steps:[...steps],counts:newCounts(c,steps),sources:[],refusals:[],unmapped:[],unmappedNotChecked:steps.filter(s=>DISABLED[s]),followUps:[],disabled:Object.fromEntries(steps.filter(s=>DISABLED[s]).map(s=>[s,DISABLED[s]])),dataRows:0,receiptsWritten:0};
}
function merge(report,part) {
  for (const step of report.steps) {
    const dest=report.counts[step],src=part.counts[step];
    dest.candidates+=src.candidates; dest.kept+=src.kept;
    for (const field of ['rows','skips','modes','checks']) for (const [k,n] of Object.entries(src[field])) add(dest[field],k,n);
  }
  for (const field of ['sources','refusals','unmapped','followUps']) report[field].push(...part[field]);
  report.receiptsWritten+=part.receiptsWritten;
  report.dataRows=total(Object.fromEntries(report.steps.map(step=>[step,total(report.counts[step].rows)])));
}
async function record(q,c,part,step,account,digest,written,runId) {
  for (const [table,keys] of Object.entries(written)) add(part.counts[step].rows,table,keys.length);
  if (runId && Object.keys(written).length) {
    await q.query(`INSERT INTO ${c.book.receipt.sql}(run_id,step,account_id,source_digest,written) VALUES($1,$2,$3,$4,$5)`,[runId,step,account,digest,written]);
    part.receiptsWritten++;
  }
}
async function importCart(q,c,account,row,part) {
  const count=part.counts.quan_cart;
  add(count.modes,row.mode??'cart');
  const mapped=legacyQuanToShop(row);
  if (mapped.ok===false) refuse('upstream_invalid_quan');
  const noteIngredients=()=>{
    if (mapped.ingredients) {
      add(count.skips,'no_target:ingredients');
      part.followUps.push({pkg:'G8',accountId:account,reason:'no_target:ingredients'});
    }
  };
  const receipt=await q.one(`SELECT 1 FROM ${c.book.receipt.sql} WHERE account_id=$1 AND step='quan_cart'`,[account]);
  if (receipt) { noteIngredients(); add(count.skips,'already_converted'); count.kept++; return; }
  // Deterministic namespace means no existing cart_serial/data row is updated.
  const id=cartId(account),holders=c.resolve('v2_shop4_holders'),lots=c.resolve('v2_shop4_lots'),owners=c.resolve('v2_shop4_accounts');
  if (await q.one(`SELECT 1 FROM ${lots.sql} WHERE lot_id=$1`,[id])) refuse('cart_without_receipt');
  if (Number((await q.one(`SELECT count(*) AS n FROM ${holders.sql} WHERE account_id=$1 AND kind='cart'`,[account])).n)>=c.tables.shops.limits.cart) { add(count.skips,'cart_cap'); return; }
  // G8 represents cooked units as {id,quantity} stock. It has no raw-unit
  // ingredient storage/consumer. Do not invent an item id or exchange rate.
  noteIngredients();
  const day=vnDay(part.at);
  const data={dishId:mapped.dishId,shopType:null,price:0,priceFactor:1,helpers:0,
    hours:{start:6,end:18},decor:[],stock:mapped.stock?[{id:mapped.dishId,quantity:mapped.stock}]:[],
    feeDays:{},accruedAt:part.at,temporaryClosed:false};
  await q.query(`INSERT INTO ${owners.sql}(account_id) VALUES($1) ON CONFLICT DO NOTHING`,[account]);
  await q.query(`INSERT INTO ${lots.sql}(lot_id,kind,zone,claim_serial) VALUES($1,'cart','k1',1)`,[id]);
  await q.query(`INSERT INTO ${holders.sql}(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,open,data)
    VALUES($1,'cart',$2,'buy',0,$3,1,$4,$4,false,$5)`,[id,account,`purchase:${id}:1`,day,data]);
}
async function readStep(q,c,work) {
  await q.exec('SAVEPOINT g21_read_step');
  try {
    const guard=await guardBefore(q,c,[]),result=await work();
    await guardAfter(q,c,guard,[]);
    await q.exec('RELEASE SAVEPOINT g21_read_step'); return result;
  } catch (error) { await q.exec('ROLLBACK TO SAVEPOINT g21_read_step; RELEASE SAVEPOINT g21_read_step'); throw error; }
}
async function accountStep(q,c,part,step,account,status,planned,runId) {
  const count=part.counts[step]; count.candidates++;
  const digest=await sourceDigest(q,c,step,account,status);
  part.sources.push({step,account_id:account,source_digest:digest});
  if (planned && planned.get(`${step}:${account}`)!==digest) { add(count.skips,'changed_since_plan'); part.refusals.push({step,accountId:account,reason:'changed_since_plan'}); return; }
  if (DISABLED[step]) return readStep(q,c,async()=>{ add(count.skips,DISABLED[step]); });
  if (step==='origin') return readStep(q,c,async()=>{
    const rows=[];
    for (const t of c.sources.origin) rows.push(await q.one(`SELECT origin FROM ${t.sql} WHERE account_id=$1`,[account]));
    add(count.checks,rows.some(r=>r?.origin!=null)?'already_chosen':'not_chosen');
  });
  if (step==='talent_free_respec') return readStep(q,c,async()=>{
    add(count.checks,'progress_accounts');
    add(count.checks,await q.one(`SELECT 1 FROM ${c.respec.sql} WHERE account_id=$1`,[account])?'already_used':'free_available');
  });
  await q.exec('SAVEPOINT g21_account');
  const priorCount=structuredClone(count),priorReceipts=part.receiptsWritten,priorFollowUps=part.followUps.length;
  const before=await targetKeys(q,c,step,account),guard=await guardBefore(q,c,c.targets[step].map(t=>t.key));
  try {
    if (step==='jobs_xp') {
      const legacy=(await q.query(`SELECT job_id FROM ${c.sources.jobs_xp[0].sql} WHERE account_id=$1 ORDER BY job_id`,[account])).rows;
      for (const row of legacy) await seedLegacyXpSql(q,account,LEGACY_MAPS.jobs[row.job_id],c.tables,part.at);
      const after=await targetKeys(q,c,step,account),written=inserted(before,after);
      count.kept+=legacy.length-total(Object.fromEntries(Object.entries(written).map(([k,v])=>[k,v.length])));
      await guardAfter(q,c,guard,c.targets[step].map(t=>t.key),{expected:Object.fromEntries(Object.entries(written).map(([k,v])=>[k,v.length]))});
      await record(q,c,part,step,account,digest,written,runId);
    } else if (step==='quan_cart') {
      await importCart(q,c,account,await q.one(`SELECT * FROM ${c.sources.quan_cart[0].sql} WHERE account_id=$1`,[account]),part);
      const written=inserted(before,await targetKeys(q,c,step,account));
      await guardAfter(q,c,guard,c.targets[step].map(t=>t.key),{expected:Object.fromEntries(Object.entries(written).map(([k,v])=>[k,v.length]))});
      await record(q,c,part,step,account,digest,written,runId);
    } else if (step==='so_legacy') {
      const now=()=>part.at;
      const imported=await importLegacySo(q,account,{now,noRewards:true});
      count.kept+=imported.kept.length;
      part.unmapped.push(...imported.unmapped.map(row=>({step,accountId:account,...row})));
      const written=inserted(before,await targetKeys(q,c,step,account));
      await guardAfter(q,c,guard,c.targets[step].map(t=>t.key),{expected:Object.fromEntries(Object.entries(written).map(([k,v])=>[k,v.length]))});
      await record(q,c,part,step,account,digest,written,runId);
    }
    await q.exec('RELEASE SAVEPOINT g21_account');
  } catch (error) {
    await q.exec('ROLLBACK TO SAVEPOINT g21_account; RELEASE SAVEPOINT g21_account');
    if (!['account_unavailable','not_eligible','account_deleted'].includes(error.message)) throw error;
    Object.assign(count,priorCount); part.receiptsWritten=priorReceipts; part.followUps.length=priorFollowUps;
    add(count.skips,'upstream_refused:'+error.message); part.refusals.push({step,accountId:account,reason:'upstream_refused:'+error.message});
  }
}
async function transaction(db,c,work,dry) {
  try { return await db.tx(async q=>{ await setup(q,c); const out=await work(q); if (dry) throw new Projection(out); return out; }); }
  catch (error) { if (error instanceof Projection) return error.value; throw error; }
}
async function execute(db,c,options,report,planned,runId) {
  const selection=await selectAccounts(db,c,options.steps);
  const makePart=()=>({...emptyReport(c,options.steps,report.mode),at:Math.floor(options.now())});
  if (options.steps.includes('homes')) {
    const part=await transaction(db,c,async q=>{
      const part=makePart(),ids=selection.homes.map(r=>r.id);
      const locked=(await q.query(`SELECT id,status FROM ${c.accounts.sql} WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE`,[ids])).rows;
      await q.query('SELECT pg_advisory_xact_lock($1)',[BATCH_KEY]);
      const before={},digests={}; let changed=false;
      for (const a of locked) {
        const digest=await sourceDigest(q,c,'homes',a.id,a.status); digests[a.id]=digest;
        part.sources.push({step:'homes',account_id:a.id,source_digest:digest});
        if (a.status==='deleted') add(part.counts.homes.skips,'tombstone'); else part.counts.homes.candidates++;
        if (planned && planned.get(`homes:${a.id}`)!==digest) { changed=true; add(part.counts.homes.skips,'changed_since_plan'); part.refusals.push({step:'homes',accountId:a.id,reason:'changed_since_plan'}); }
        before[a.id]=await targetKeys(q,c,'homes',a.id);
      }
      if (changed) { add(part.counts.homes.skips,'bulk_source_changed'); return part; }
      const targets=c.targets.homes.map(t=>t.key),guard=await guardBefore(q,c,targets),expected={};
      await backfillLegacyApartments(q); // Exactly one bulk invocation, on the caller's transaction.
      for (const a of locked) {
        const written=inserted(before[a.id],await targetKeys(q,c,'homes',a.id));
        for (const [key,keys] of Object.entries(written)) add(expected,key,keys.length);
        if (!Object.keys(written).length && a.status!=='deleted') part.counts.homes.kept++;
        if (a.status==='deleted' && Object.keys(written).length) { add(part.counts.homes.skips,'tombstone_by_upstream'); part.followUps.push({pkg:'G7',accountId:a.id,reason:'tombstone_by_upstream'}); }
        await record(q,c,part,'homes',a.id,digests[a.id],written,runId);
      }
      await guardAfter(q,c,guard,targets,{expected});
      if (options.onBatch) { const cb=await guardBefore(q,c,[]); await options.onBatch({batch:0,bulk:true,mode:report.mode,runId,accounts:ids}); await guardAfter(q,c,cb,[]); }
      return part;
    },report.mode==='dry_run');
    merge(report,part);
  }
  const rest=options.steps.filter(s=>s!=='homes');
  const ids=[...new Set(rest.flatMap(s=>selection[s].map(r=>r.id)))].sort();
  const candidates=Object.fromEntries(rest.map(s=>[s,new Set(selection[s].map(r=>r.id))]));
  for (let start=0;start<ids.length;start+=options.batchSize) {
    const batch=ids.slice(start,start+options.batchSize),number=Math.floor(start/options.batchSize)+1;
    const part=await transaction(db,c,async q=>{
      const part=makePart();
      const locked=(await q.query(`SELECT id,status FROM ${c.accounts.sql} WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE`,[batch])).rows;
      await q.query('SELECT pg_advisory_xact_lock($1)',[BATCH_KEY]);
      if (rest.includes('quan_cart')) await q.query('SELECT pg_advisory_xact_lock(223001)'); // Same namespace as G8.
      for (const a of locked) for (const step of rest) if (candidates[step].has(a.id)) {
        if (a.status==='deleted') { add(part.counts[step].skips,'tombstone'); continue; }
        await accountStep(q,c,part,step,a.id,a.status,planned,runId);
      }
      if (options.onBatch) { const cb=await guardBefore(q,c,[]); await options.onBatch({batch:number,bulk:false,mode:report.mode,runId,accounts:[...batch]}); await guardAfter(q,c,cb,[]); }
      return part;
    },report.mode==='dry_run');
    merge(report,part);
  }
}
function planDigest(report) {
  return sha(canonical({scriptVersion:report.scriptVersion,scriptDigest:report.scriptDigest,contractDigest:report.contractDigest,
    steps:report.steps,counts:report.counts,sources:report.sources,disabled:report.disabled}));
}
function sealPlan(report) {
  report.sources.sort((a,b)=>`${a.step}:${a.account_id}`.localeCompare(`${b.step}:${b.account_id}`,'en'));
  report.digest=planDigest(report);
}
const partial = report => Object.keys(report.disabled).length||report.followUps.length||report.refusals.length||report.verify.hashSkipped.length;
function verification(c,steps,before,after,{dry=false}={}) {
  const allowed=dry?[]:[...steps.filter(s=>!DISABLED[s]).flatMap(s=>c.targets[s].map(t=>t.key)),c.book.run.key,c.book.receipt.key,c.resolve('schema_migrations').key];
  const changed=compare(before,after,allowed);
  const hashSkipped=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>before[k]?.hash_skipped||after[k]?.hash_skipped);
  return {method:c.counters?'pg_stat_xact_user_tables':'non_target_hashes',before,after,changed,hashSkipped,
    unchanged:Object.keys(before).filter(k=>!allowed.includes(k)&&canonical(before[k])===canonical(after[k])).length};
}
async function dryPlan(db,c,options) {
  const report=emptyReport(c,options.steps,'dry_run'),before=await readSnapshot(db,c);
  await execute(db,c,options,report);
  // Check-only steps were read in rolled-back transactions; this final pass is read-only.
  report.verify=verification(c,options.steps,before,await readSnapshot(db,c),{dry:true});
  if (report.verify.changed.length) refuse('dry_run_changed');
  report.status=partial(report)?'partial':'done';
  sealPlan(report); return report;
}
async function running(db,c) { return db.one(`SELECT id FROM ${c.book.run.sql} WHERE status='running'`); }
async function apply(db,c,options) {
  const active=await running(db,c);
  if (active && options.resumeStale!==active.id) refuse('already_running');
  if (options.resumeStale && (!active || active.id!==options.resumeStale)) refuse('stale_not_running');
  const current=await dryPlan(db,c,{...options,onBatch:undefined});
  if (current.digest!==options.plan.digest || options.plan.scriptVersion!==SCRIPT_VERSION || canonical(options.plan.steps)!==canonical(options.steps)) refuse('stale_plan');
  // No durable write above this point, including stale-run recovery.
  const before=await readSnapshot(db,c);
  const runId=await transaction(db,c,async q=>{
    await q.query('SELECT pg_advisory_xact_lock($1)',[BATCH_KEY]);
    const old=await q.one(`SELECT id FROM ${c.book.run.sql} WHERE status='running' FOR UPDATE`);
    if (old && old.id!==options.resumeStale) refuse('already_running');
    if (old) await q.query(`UPDATE ${c.book.run.sql} SET status='failed',finished_at=now() WHERE id=$1`,[old.id]);
    return (await q.one(`INSERT INTO ${c.book.run.sql}(status,script_version,plan_digest) VALUES('running',$1,$2) RETURNING id`,[SCRIPT_VERSION,current.digest])).id;
  },false);
  const report=emptyReport(c,options.steps,'apply'); report.runId=runId; report.digest=current.digest;
  const planned=new Map(current.sources.map(r=>[`${r.step}:${r.account_id}`,r.source_digest]));
  try {
    await execute(db,c,options,report,planned,runId);
    report.verify=verification(c,options.steps,before,await readSnapshot(db,c));
    if (report.verify.changed.length) refuse('verification_failed');
    report.status=partial(report)?'partial':'done';
  } catch (error) {
    report.status='failed'; report.code=error instanceof Refusal?error.code:'batch_failed';
    try { report.verify=verification(c,options.steps,before,await readSnapshot(db,c)); }
    catch (hashError) {
      report.verify={method:c.counters?'pg_stat_xact_user_tables':'non_target_hashes',before,after:null,changed:[],hashSkipped:[],unchanged:0,error:'hash_failed',hashFailures:hashError.table?[hashError.table]:[]};
    }
  }
  // Counts are numeric summaries only. No source data or arbitrary error text is stored.
  await transaction(db,c,q=>q.query(`UPDATE ${c.book.run.sql} SET status=$2,finished_at=now(),counts=$3 WHERE id=$1`,[runId,report.status==='failed'?'failed':'done',report.counts]),false);
  if (report.verify.after) {
    // The data verification precedes the final bookkeeping UPDATE. Refresh
    // these two hashes so the report describes the finished run, too.
    try {
      const finalBook=await db.tx(async q=>{
        await q.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY'); await setup(q,c);
        return snapshot(q,[c.book.run,c.book.receipt]);
      });
      Object.assign(report.verify.after,finalBook);
      for (const [key,value] of Object.entries(finalBook)) if (value.hash_skipped&&!report.verify.hashSkipped.includes(key)) report.verify.hashSkipped.push(key);
      if (report.status==='done'&&report.verify.hashSkipped.length) report.status='partial';
    } catch (error) {
      report.status='failed'; report.code='hash_failed'; report.verify.after=null; report.verify.error='hash_failed';
      report.verify.hashFailures=error.table?[error.table]:[];
      await transaction(db,c,q=>q.query(`UPDATE ${c.book.run.sql} SET status='failed',finished_at=now() WHERE id=$1`,[runId]),false);
    }
  }
  return report;
}

async function rollback(db,c,options) {
  if (await running(db,c)) refuse('already_running');
  const before=await readSnapshot(db,c);
  const report=await transaction(db,c,async q=>{
    const run=await q.one(`SELECT id,status FROM ${c.book.run.sql} WHERE id=$1`,[options.runId]);
    if (!run || !['done','failed'].includes(run.status)) refuse('rollback_unavailable');
    const receipts=(await q.query(`SELECT step,account_id,written FROM ${c.book.receipt.sql} WHERE run_id=$1 ORDER BY account_id`,[options.runId])).rows;
    const ids=[...new Set(receipts.map(r=>r.account_id))].sort();
    await q.query(`SELECT id FROM ${c.accounts.sql} WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE`,[ids]);
    await q.query('SELECT pg_advisory_xact_lock($1)',[BATCH_KEY]);
    if (await q.one(`SELECT 1 FROM ${c.book.run.sql} WHERE status='running'`)) refuse('already_running');
    await q.query(`SELECT id FROM ${c.book.run.sql} WHERE id=$1 FOR UPDATE`,[options.runId]);
    const expected={},removals=[];
    for (const step of [...V2_MIGRATE_STEPS].reverse()) for (const t of [...c.targets[step]].reverse()) for (const r of receipts.filter(r=>r.step===step)) {
      if (Object.keys(r.written).some(key=>!c.targets[step].some(target=>target.key===key))) refuse('invalid_receipt');
      for (const key of r.written[t.key]??[]) {
        if (canonical(Object.keys(key).sort())!==canonical([...t.pk].sort())) refuse('invalid_receipt');
        const where=t.pk.map((k,i)=>`${ident(k)}=$${i+1}`).join(' AND '),args=t.pk.map(k=>key[k]);
        if (!await q.one(`SELECT 1 FROM ${t.sql} WHERE ${where} FOR UPDATE`,args)) refuse('rollback_key_missing');
        removals.push({t,where,args}); add(expected,t.key);
      }
    }
    const guard=await guardBefore(q,c,Object.keys(expected));
    for (const {t,where,args} of removals) await q.query(`DELETE FROM ${t.sql} WHERE ${where}`,args);
    await guardAfter(q,c,guard,Object.keys(expected),{deleting:true,expected});
    await q.query(`DELETE FROM ${c.book.receipt.sql} WHERE run_id=$1`,[options.runId]);
    await q.query(`UPDATE ${c.book.run.sql} SET status='rolled_back',finished_at=now() WHERE id=$1`,[options.runId]);
    if (options.onBatch) { const cb=await guardBefore(q,c,[]); await options.onBatch({batch:1,mode:'rollback',runId:options.runId,accounts:ids}); await guardAfter(q,c,cb,[]); }
    return {scriptVersion:SCRIPT_VERSION,mode:'rollback',runId:options.runId,applied:options.apply,status:options.apply?'rolled_back':'dry_run',rows:expected,deletedRows:total(expected),receipts:receipts.length};
  },!options.apply);
  report.verify=verification(c,V2_MIGRATE_STEPS,before,await readSnapshot(db,c),{dry:!options.apply});
  if (report.verify.changed.length) refuse('verification_failed');
  return report;
}
async function exclusive(db,c,work) {
  if (inProcess.has(db)) refuse('already_running');
  inProcess.add(db);
  try {
    if (db.driver==='pg') {
      // Reserve one session for the run lock; batches use the remaining pool.
      // The session lock is explicitly released even if validation or a callback throws.
      return await db.tx(async guard=>{
        if (!(await guard.one('SELECT pg_try_advisory_lock($1) AS ok',[RUN_KEY])).ok) refuse('already_running');
        try { return await work(); }
        finally { await guard.query('SELECT pg_advisory_unlock($1)',[RUN_KEY]); }
      });
    }
    // PGlite has one session and serializes db.tx; nesting a guardian transaction
    // would deadlock. A session lock plus the WeakSet covers this same DB object.
    if (!(await db.one('SELECT pg_try_advisory_lock($1) AS ok',[RUN_KEY])).ok) refuse('already_running');
    try { return await work(); }
    finally { await db.query('SELECT pg_advisory_unlock($1)',[RUN_KEY]); }
  } finally { inProcess.delete(db); }
}
export async function runV2Migration(db, {mode='dry_run',plan,runId,steps=V2_MIGRATE_STEPS,batchSize=100,now=Date.now,onBatch,tables,apply:applyRollback=false,resumeStale}={}) {
  if (!['dry_run','apply','rollback'].includes(mode) || !Array.isArray(steps) || !steps.length || new Set(steps).size!==steps.length || steps.some(s=>!V2_MIGRATE_STEPS.includes(s)) || !Number.isInteger(batchSize) || batchSize<1 || batchSize>1000 || typeof now!=='function' || onBatch!==undefined&&typeof onBatch!=='function' || typeof applyRollback!=='boolean') refuse('invalid_options');
  if (mode==='apply' && (!plan || typeof plan.digest!=='string')) refuse('plan_required');
  if (mode==='apply') {
    try {
      plan=freeze(structuredClone(plan));
      if (plan.mode!=='dry_run'||!plan.counts||!Array.isArray(plan.sources)||!Array.isArray(plan.steps)||planDigest(plan)!==plan.digest) refuse('invalid_plan');
    } catch { refuse('invalid_plan'); }
  }
  if (mode==='rollback'&&!uuid(runId) || resumeStale!==undefined&&(!uuid(resumeStale)||mode!=='apply')) refuse('invalid_options');
  if (!db?.tx) refuse('migrations_required');
  const c=await context(db,tables);
  const options={mode,plan,runId,steps:V2_MIGRATE_STEPS.filter(s=>steps.includes(s)),batchSize,now,onBatch,apply:applyRollback,resumeStale};
  if (!Number.isSafeInteger(now()) || now()<0) refuse('invalid_options');
  return freeze(await exclusive(db,c,()=>mode==='rollback'?rollback(db,c,options):mode==='apply'?apply(db,c,options):dryPlan(db,c,options)));
}

const HELP=`G21 — chuyển dữ liệu online sang v2 (mặc định chạy thử)
  node scripts/v2_migrate.mjs [--out plan.json] [--steps a,b] [--batch 100]
  node scripts/v2_migrate.mjs --apply --plan plan.json [--resume-stale <id>]
  node scripts/v2_migrate.mjs --rollback --run <id> [--apply]
  --help   Hiện hướng dẫn; không mở DB.
Trước khi áp dụng: sao lưu OPS1, dừng máy chủ, chạy migration máy chủ trước.
Hoàn tác chỉ trước khi người chơi vào v2. Đọc disabled/followUps trong kết quả.`;
async function main() {
  let db;
  try {
    let values;
    try { ({values}=parseArgs({strict:true,allowPositionals:false,options:{help:{type:'boolean'},apply:{type:'boolean'},rollback:{type:'boolean'},plan:{type:'string'},run:{type:'string'},out:{type:'string'},steps:{type:'string'},batch:{type:'string'},'resume-stale':{type:'string'}}})); }
    catch { refuse('invalid_options'); }
    if (values.help) { console.log(HELP); return; }
    const mode=values.rollback?'rollback':values.apply?'apply':'dry_run';
    if (mode==='apply'&&!values.plan) refuse('plan_required');
    if (mode==='rollback'&&(!uuid(values.run)||values.plan||values.out||values['resume-stale']) || mode!=='rollback'&&values.run || mode==='dry_run'&&(values.plan||values['resume-stale'])) refuse('invalid_options');
    const batchSize=values.batch===undefined?100:/^[1-9]\d*$/.test(values.batch)?Number(values.batch):NaN;
    const steps=values.steps===undefined?V2_MIGRATE_STEPS:values.steps.split(',');
    if (!Number.isInteger(batchSize)||batchSize<1||batchSize>1000||steps.some(s=>!V2_MIGRATE_STEPS.includes(s))||new Set(steps).size!==steps.length) refuse('invalid_options');
    let plan;
    if (values.plan) { try { plan=JSON.parse(fs.readFileSync(values.plan,'utf8')); } catch { refuse('invalid_plan'); } }
    if (!process.env.DB_URL&&!process.env.DB_URL_FILE&&!process.env.PGLITE_DIR) refuse('db_config');
    const {loadConfig}=await import('../src/config.js'),{createDb}=await import('../src/db/db.js');
    const config=loadConfig({envFile:null});
    db=await createDb({...config.db,backgroundOnly:true});
    if (db.driver==='pglite'&&config.db.schema==='game') { await db.exec('SET search_path=game,pg_catalog,pg_temp'); db.schema='game'; }
    const report=await runV2Migration(db,{mode,plan,runId:values.run,steps,batchSize,apply:!!values.apply,resumeStale:values['resume-stale']});
    const output=JSON.stringify(report,null,2)+'\n';
    if (values.out) fs.writeFileSync(values.out,output); else process.stdout.write(output);
    if (report.status==='failed') process.exitCode=1;
  } catch (error) {
    const messages={migrations_required:'Cần chạy migration máy chủ trước.',plan_required:'Cần --apply --plan <tệp kế hoạch>.',stale_plan:'Kế hoạch đã cũ; chạy thử lại trước khi áp dụng.',already_running:'Đang có lượt G21 chạy (already_running).',invalid_options:'Tham số G21 không hợp lệ; xem --help.',invalid_plan:'Không đọc được kế hoạch G21.',db_config:'Cần cấu hình DB qua môi trường.'};
    console.error(error instanceof Refusal?messages[error.code]??'Từ chối G21; kiểm tra kế hoạch, lượt chạy và biên nhận.':'Không hoàn tất G21; kiểm tra cấu hình DB và migration.');
    process.exitCode=1;
  } finally { try { await db?.close(); } catch { console.error('Không đóng được kết nối DB.'); process.exitCode=1; } }
}
if (process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) await main();

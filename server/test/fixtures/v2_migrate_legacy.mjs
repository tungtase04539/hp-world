// Deterministic legacy progress, seeded BEFORE feature migrations, as at deploy.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {createDb} from '../../src/db/db.js';
import {migrate, MIGRATIONS_DIR} from '../../src/db/migrate.js';
import {LEGACY_MAPS} from '../../../js/shared/v2/ids.js';
import {loadShop4Tables} from '../../src/game/shop4.js';

export const FIXTURE_NOW = Date.parse('2026-11-06T03:00:00Z');
export const FIXTURE_NAMES = Object.freeze(['all_jobs','preexisting_xp','cart','indoor','mall','cap','home_before','home_after','collector','talent','chosen','tombstone','banned','empty','used_respec']);
const ident = s => '"' + s.replaceAll('"','""') + '"';
export function fixtureId(name, seed=21) {
  const h = createHash('sha256').update(`${seed}:${name}`).digest('hex');
  return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;
}
export async function openLegacyDb(dir, schema='public') {
  const db = await createDb({driver:'pglite',pgliteDir:dir});
  if (schema === 'game') { await db.exec('SET search_path=game,pg_catalog,pg_temp'); db.schema='game'; }
  return db;
}
export async function buildLegacyDb({schema='public',dir='memory',extraAccounts=0,seed=21}={}) {
  if (!['public','game'].includes(schema) || !Number.isInteger(extraAccounts) || extraAccounts<0) throw Error('fixture_options');
  const db = await createDb({driver:'pglite',pgliteDir:dir});
  const old = fs.mkdtempSync(path.join(os.tmpdir(),'g21-legacy-'));
  const accounts = Object.fromEntries(FIXTURE_NAMES.map(name=>[name,fixtureId(name,seed)]));
  try {
    if (schema==='game') {
      await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');
      db.schema='game';
    }
    for (const file of fs.readdirSync(MIGRATIONS_DIR)) if (/^\d{3}_.*\.sql$/.test(file) && Number(file.slice(0,3))<220) fs.copyFileSync(path.join(MIGRATIONS_DIR,file),path.join(old,file));
    await migrate(db,{dir:old});
    await db.tx(async q=>{
      for (const [name,id] of Object.entries(accounts)) await q.query('INSERT INTO accounts(id,status,age_band,created_at) VALUES($1,$2,$3,$4)',[id,name==='tombstone'?'deleted':name==='banned'?'banned':'active','18+',new Date(FIXTURE_NOW-86400000*60)]);
      const jobs=Object.keys(LEGACY_MAPS.jobs), xps=[0,81,420,1300,2300,9000,17000,68000];
      for (const [i,job] of jobs.entries()) await q.query('INSERT INTO job_levels(account_id,job_id,xp,level,updated_at) VALUES($1,$2,$3,$4,$5)',[accounts.all_jobs,job,xps[i],i===7?10:i+1,new Date(FIXTURE_NOW)]);
      for (const name of ['preexisting_xp','banned','tombstone']) await q.query('INSERT INTO job_levels(account_id,job_id,xp,level,updated_at) VALUES($1,$2,2300,6,$3)',[accounts[name],jobs[0],new Date(FIXTURE_NOW)]);
      for (const [i,name] of ['cart','indoor','mall','cap','banned','tombstone'].entries()) {
        const mode=['cart','indoor','mall'][i%3];
        await q.query(`INSERT INTO player_quan(account_id,name,zone,x,z,open,dish_id,stock,ingredients,mode,facade,updated_at)
          VALUES($1,$2,'cho_sat',$3,$4,$5,$6,$7,$8,$9,NULL,$10)`,[accounts[name],`Quán mẫu G21 ${name}`,-1061.37-i*.01,219.83+i*.01,i%2===0,i%2?'banh_mi_cay':'banh_da_cua',i%2?0:40,i%2?0:80,mode,new Date(FIXTURE_NOW)]);
        await q.query('INSERT INTO player_quan_food(account_id,dish_id,quantity) VALUES($1,$2,3)',[accounts[name],'banh_da_cua']);
      }
      const layout=[{item:'home_chair',x:2,z:3,rotation:0},{item:'home_table',x:3,z:3,rotation:1}];
      await q.query("INSERT INTO game.homes(account_id,access,guest_limit,layout,revision) VALUES($1,'club',3,$2,7)",[accounts.home_before,layout]);
      await q.query("INSERT INTO economy_items(account_id,item_id,acquired_at) VALUES($1,'home_chair',$2),($1,'home_table',$2)",[accounts.home_before,new Date(FIXTURE_NOW)]);
      for (const stamp of Object.keys(LEGACY_MAPS.passport)) await q.query('INSERT INTO passport_stamps VALUES($1,$2,$3)',[accounts.collector,stamp,new Date(FIXTURE_NOW)]);
      for (const stamp of [...Object.keys(LEGACY_MAPS.tour),'stamp.g21_unmapped']) await q.query('INSERT INTO tour_stamps VALUES($1,$2,$3)',[accounts.collector,stamp,new Date(FIXTURE_NOW)]);
      for (const stamp of [...Object.keys(LEGACY_MAPS.checkins),'g21_unmapped']) await q.query('INSERT INTO life2_stamps VALUES($1,$2,$3)',[accounts.collector,stamp,new Date(FIXTURE_NOW)]);
      for (const title of Object.keys(LEGACY_MAPS.titles).filter(id=>id.startsWith('d4_'))) await q.query('INSERT INTO account_entitlements VALUES($1,$2,1,$3)',[accounts.collector,title,new Date(FIXTURE_NOW)]);
      await q.query("INSERT INTO economy_titles VALUES($1,'demo_pioneer',$2)",[accounts.collector,new Date(FIXTURE_NOW)]);
      await q.query("INSERT INTO game.talent_accounts(account_id,xp,level,revision) VALUES($1,600,3,2),($2,100,1,1)",[accounts.talent,accounts.used_respec]);
      await q.query("INSERT INTO game.talent_nodes VALUES($1,'trade.t1',$2)",[accounts.talent,FIXTURE_NOW]);
      await q.query("INSERT INTO game.talent_respecs(id,account_id,req_id,fee,applied_at,old_nodes,new_nodes) VALUES($1,$2,$3,30000,$4,$5,'[]')",[fixtureId('paid_respec',seed),accounts.talent,fixtureId('paid_req',seed),FIXTURE_NOW,['craft.t1']]);
      for (const [i,name] of ['all_jobs','talent','cap'].entries()) {
        const balances=[150000,350000,320000];
        for (let k=0;k<3;k++) await q.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)',[accounts[name],`g21_fixture_${name}_${k}`,k===2&&name==='talent'?'talent_respec':'fixture',k===0?150000:k===1?200000:-30000,balances[k],k+1,new Date(FIXTURE_NOW+k)]);
        await q.query("INSERT INTO economy_vehicles(account_id,vehicle_id,owned,tier) VALUES($1,'motorbike',true,$2),($1,'car',true,3)",[accounts[name],i+1]);
      }
      let random=Number(seed)>>>0;
      for (let i=0;i<extraAccounts;i++) {
        random=(Math.imul(random,1664525)+1013904223)>>>0;
        const id=fixtureId(`extra_${i}`,seed);
        await q.query("INSERT INTO accounts(id,age_band,created_at) VALUES($1,'18+',$2)",[id,new Date(FIXTURE_NOW-86400000)]);
        await q.query('INSERT INTO job_levels(account_id,job_id,xp,level,updated_at) VALUES($1,$2,$3,1,$4)',[id,jobs[random%jobs.length],random%5000,new Date(FIXTURE_NOW)]);
      }
    });
    await migrate(db);
    await db.tx(async q=>{
      await q.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level,seeded_from_legacy,updated_at) VALUES($1,$2,9876,8,false,$3)',[accounts.preexisting_xp,LEGACY_MAPS.jobs.shipper,new Date(FIXTURE_NOW)]);
      await q.query("INSERT INTO game.homes(account_id,access,guest_limit,layout,revision) VALUES($1,'public',2,$2,11)",[accounts.home_after,[{item:'home_table',x:4,z:5,rotation:0}]]);
      await q.query("INSERT INTO v2_account(account_id,origin,v2_started_at) VALUES($1,'tai_xe',$2)",[accounts.chosen,new Date(FIXTURE_NOW)]);
      await q.query("INSERT INTO v2_origin(account_id,origin,chosen_at,legacy_account,base_used_s,items) VALUES($1,'tai_xe',$2,true,0,'[]')",[accounts.chosen,new Date(FIXTURE_NOW)]);
      await q.query("INSERT INTO game.v2_talent_free_respec(account_id,req_id,used_at,old_nodes,new_nodes) VALUES($1,$2,$3,'[]','[]')",[accounts.used_respec,fixtureId('free_req',seed),FIXTURE_NOW]);
      const tables=loadShop4Tables();
      for (const lot of tables.shops.lots) await q.query('INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,$2,$3)',[lot.id,lot.kind,lot.zone]);
      await q.query('INSERT INTO v2_shop4_accounts(account_id,cart_serial) VALUES($1,$2)',[accounts.cap,tables.shops.limits.cart]);
      for (let i=1;i<=tables.shops.limits.cart;i++) {
        const id=`lot.k1.fixture_cap_${i}`;
        await q.query("INSERT INTO v2_shop4_lots VALUES($1,'cart','k1',1)",[id]);
        await q.query("INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,open,data) VALUES($1,'cart',$2,'buy',0,$3,1,'2026-11-06','2026-11-06',false,$4)",[id,accounts.cap,`purchase:${id}:1`,{stock:[],decor:[],accruedAt:FIXTURE_NOW}]);
      }
    });
    return {db,accounts,schema,dir,now:()=>FIXTURE_NOW};
  } catch (error) { await db.close(); throw error; }
  finally { fs.rmSync(old,{recursive:true,force:true}); }
}

async function columns(q) {
  return (await q.query(`SELECT n.nspname AS schema,c.relname AS name,a.attname AS column,
    pg_get_expr(d.adbin,d.adrelid) AS default_expr,a.attidentity AS identity
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
    WHERE n.nspname IN ('public','game') AND c.relkind IN ('r','p') ORDER BY 1,2,a.attnum`)).rows;
}
export async function stableDroppedColumns(db) {
  const out={};
  for (const c of await columns(db)) {
    const key=`${c.schema}.${c.name}`;
    if (c.name.startsWith('v2_migrate_')) { out[key]=['*']; continue; }
    if (c.identity || /gen_random_uuid\(|nextval\(|now\(|CURRENT_TIMESTAMP/i.test(c.default_expr??'')) (out[key]??=[]).push(c.column);
  }
  return out;
}
// Deliberately independent from the runner's SHA256/chunk verifier.
export async function dumpAll(db,{stable=false}={}) {
  return db.tx(async q=>{
    await q.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const dropped=stable?await stableDroppedColumns(q):{};
    const names=(await q.query("SELECT schemaname,tablename FROM pg_tables WHERE schemaname IN ('public','game') ORDER BY 1,2")).rows;
    const result={};
    for (const {schemaname:s,tablename:t} of names) {
      const key=`${s}.${t}`, skip=dropped[key]??[];
      if (skip.includes('*')) continue;
      const hash=createHash('md5'); let count=0;
      await q.exec(`DECLARE fixture_dump NO SCROLL CURSOR FOR SELECT value FROM (SELECT (to_jsonb(r)-ARRAY[${skip.map(c=>"'"+c.replaceAll("'","''")+"'").join(',')}]::text[])::text AS value FROM ${ident(s)}.${ident(t)} r) d ORDER BY value COLLATE "C"`);
      try {
        for (;;) {
          const {rows}=await q.query('FETCH FORWARD 10000 FROM fixture_dump');
          for (const row of rows) { hash.update(`${Buffer.byteLength(row.value)}:`); hash.update(row.value); count++; }
          if (rows.length<10000) break;
        }
      } finally { await q.exec('CLOSE fixture_dump'); }
      result[key]={count,md5:hash.digest('hex')};
    }
    return result;
  });
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  let db;
  try {
    const {values}=parseArgs({options:{out:{type:'string'}},strict:true,allowPositionals:false});
    if (!values.out || fs.existsSync(values.out)) throw Error('fixture_out');
    const fixture=await buildLegacyDb({dir:values.out}); db=fixture.db;
    console.log(JSON.stringify({fixture:'g21',schema:'public',accounts:FIXTURE_NAMES.length}));
  } catch { console.error('Không tạo được bộ dữ liệu mẫu G21; cần --out là thư mục mới.'); process.exitCode=1; }
  finally { await db?.close(); }
}

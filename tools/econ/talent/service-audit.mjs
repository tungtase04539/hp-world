// Runs real CORE SQL/service code with real A/B catalogs in an isolated memory DB.
// Authority fixtures are explicit and bounded. This is not online gameplay acceptance.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
export async function auditServices({coreRoot,aRoot,bRoot}) {
  const digest=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const inputs=[
    [coreRoot,'server/src/game/talent/core.js'],[coreRoot,'server/src/game/talent/store.js'],
    [coreRoot,'js/shared/talent/core.js'],[aRoot,'js/shared/talent/branches-a.js'],[bRoot,'js/shared/talent/branches-b.js']
  ].map(([root,file])=>{file=path.join(root,file);return {file,sha256:digest(file)};});
  const load=(root,file)=>import(pathToFileURL(path.join(root,file)));
  const [{createDb},{migrate},{createTalents},{ledger},a,b]=await Promise.all([
    load(coreRoot,'server/src/db/db.js'),load(coreRoot,'server/src/db/migrate.js'),
    load(coreRoot,'server/src/game/talent/core.js'),load(coreRoot,'server/src/game/quest3_store.js'),
    load(aRoot,'js/shared/talent/branches-a.js'),load(bRoot,'js/shared/talent/branches-b.js')]);
  const db=await createDb({driver:'pglite',pgliteDir:'memory'}), checks=[];
  const check=async(id,fn)=>{try{await fn();checks.push({id,status:'pass'});}catch(e){checks.push({id,status:'fail',reason:e.message});}};
  try {
    await db.exec('CREATE SCHEMA game; SET search_path=game,pg_catalog; CREATE ROLE hp_game; CREATE ROLE anon; CREATE ROLE authenticated;');
    db.schema='game';
    await migrate(db);
    const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const other=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    let time=Date.UTC(2026,9,26,8);
    const facts=new Map();
    const authority={activeSession:async()=>false,trialVerified:async(q,account)=>account===id,
      verifyFact:async(q,f)=>JSON.stringify(facts.get(f.sourceId))===JSON.stringify(f)};
    const modules={nodesA:a.nodesA,nodesB:b.nodesB,applyA:a.applyA,applyB:b.applyB};
    const args={db,modules,authority,ledger,now:()=>time};
    let svc=createTalents(args);
    const body=(kind,expectedRevision,payload={})=>({apiVersion:1,reqId:crypto.randomUUID(),kind,expectedRevision,...payload});
    await svc.state(id);await db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[id]);
    await db.tx(q=>ledger(q,id,'tal_bal:opening','start_money',150000));
    await svc.command(id,body('choose_branch',0,{branchId:'craft'}));
    let winning;
    await check('real_catalog_race_receipt_restart',async()=>{
      const cmds=[body('learn',1,{nodeId:'craft.t1'}),body('learn',1,{nodeId:'craft.t1'})];
      const race=await Promise.allSettled(cmds.map(cmd=>svc.command(id,cmd)));
      assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
      const index=race.findIndex(r=>r.status==='fulfilled');winning=cmds[index];
      const replay=await createTalents({...args,modules:{}}).command(id,winning);
      assert.deepEqual(replay,race[index].value);
      await assert.rejects(svc.command(id,{...winning,nodeId:'trade.t1'}),/req_reused/);
      svc=createTalents(args);assert.equal((await svc.state(id)).spentPoints,1);
    });
    await check('real_respec_168h_single_debit',async()=>{
      const s=await svc.state(id),cmd=body('respec_request',s.revision),response=await svc.command(id,cmd);
      assert.deepEqual(await svc.command(id,cmd),response);
      assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='talent_respec'",[id])).n,1);
      const apply=()=>body('respec_apply',response.snapshot.revision,{nodes:[],primaryRole:null});
      time+=604800000-1;await assert.rejects(svc.command(id,apply()),/respec_waiting/);
      time++;assert.equal((await svc.command(id,apply())).snapshot.spentPoints,0);
    });
    await check('real_observe_overlap_cap_and_rollback',async()=>{
      const record=(key,from,to)=>{
        const f={accountId:other,sourceId:`jobs3:tal_bal_${key}:1`,category:'work',kind:'contract',fromMs:from,toMs:to,
          activeSeconds:(to-from)/1000,evidence:{service:'jobs3',entityId:'tal_bal_'+key}};
        facts.set(f.sourceId,f);return f;
      };
      const f=record('four_hours',time-14400000,time);
      await db.tx(q=>svc.observe(q,f));assert.equal((await svc.state(other)).daily.xp,720);
      assert.equal((await db.tx(q=>svc.observe(q,f))).duplicate,true);
      await db.tx(q=>svc.observe(q,record('overlap',time-60000,time)));
      assert.equal((await svc.state(other)).xp,720);
      const rollback=record('rollback',time-86400000-60000,time-86400000);
      await assert.rejects(db.tx(async q=>{await svc.observe(q,rollback);throw Error('tal_bal_rollback');}),/tal_bal_rollback/);
      assert.equal((await svc.state(other)).xp,720);
      await assert.rejects(db.tx(q=>svc.observe(q,{...f,sourceId:'jobs3:forged:1'})),/not_eligible/);
    });
    await check('real_missing_module_fail_closed',async()=>{
      const s=await svc.state(id);
      await assert.rejects(svc.command(id,body('role_create',s.revision,{roleId:'craft',config:{}})),/service_unavailable/);
    });
    await check('real_719_boundary_and_vn_midnight',async()=>{
      const capId=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
      const midnightId=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
      const record=(account,key,from,to)=>{
        const fact={accountId:account,sourceId:`jobs3:tal_bal_${key}:1`,category:'work',kind:'contract',fromMs:from,toMs:to,
          activeSeconds:(to-from)/1000,evidence:{service:'jobs3',entityId:'tal_bal_'+key}};
        facts.set(fact.sourceId,fact);return fact;
      };
      await db.tx(q=>svc.observe(q,record(capId,'719',time-14340000,time)));
      assert.equal((await svc.state(capId)).daily.xp,719);
      await db.tx(q=>svc.observe(q,record(capId,'720',time-14400000,time-14340000)));
      assert.equal((await svc.state(capId)).daily.xp,720);
      const midnight=Date.UTC(2026,9,25,17);
      await db.tx(q=>svc.observe(q,record(midnightId,'midnight',midnight-60000,midnight+60000)));
      const buckets=(await db.query('SELECT xp FROM game.talent_daily WHERE account_id=$1 ORDER BY vn_day',[midnightId])).rows;
      assert.deepEqual(buckets.map(b=>b.xp),[5,5]);
      assert.equal((await svc.state(midnightId)).xp,10);
    });
    await check('real_rls_metadata_and_erasure',async()=>{
      const tables=(await db.query("SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='game' AND relname LIKE 'talent_%' AND relkind='r'")).rows;
      assert.ok(tables.length>=13);assert.ok(tables.every(t=>t.relrowsecurity&&t.relforcerowsecurity));
      for(const role of ['anon','authenticated'])await assert.rejects(db.tx(async q=>{
        await q.exec('SET LOCAL ROLE '+role);await q.exec('SELECT * FROM game.talent_accounts');
      }),/permission denied/);
      await db.tx(q=>svc.erase(q,id));
      assert.equal((await db.one('SELECT count(*)::int n FROM game.talent_receipts WHERE account_id=$1',[id])).n,0);
      assert.equal((await svc.state(other)).xp,720);
    });
    const provenanceStable=inputs.every(i=>digest(i.file)===i.sha256);
    return {testOnly:true,at:new Date().toISOString(),inputs,provenanceStable,
      scope:'Isolated SQL and services, explicit authority fixtures; WIP imports, no merged HTTP/WS/gameplay.',
      checks,ok:provenanceStable&&checks.every(c=>c.status==='pass')};
  }finally{await db.close();}
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [coreRoot,aRoot,bRoot,out]=process.argv.slice(2);
  if(!out)throw Error('Usage: service-audit.mjs <CORE root> <A root> <B root> <output.json>');
  const result=await auditServices({coreRoot,aRoot,bRoot});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));if(!result.ok)process.exitCode=1;
}

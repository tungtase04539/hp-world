// Offline migration, default rollback rehearsal. Stop the old game server first.
// SOURCE_DB_URL_FILE points ONLY at a local PostgreSQL copy, TARGET_DB_URL_FILE at the admin URL.
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
const sourceUrl=new URL(fs.readFileSync(process.env.SOURCE_DB_URL_FILE,'utf8').trim());
if(!['localhost','127.0.0.1'].includes(sourceUrl.hostname))throw new Error('Source must be a local rehearsal copy');
const source=await createDb({driver:'pg',urlFile:process.env.SOURCE_DB_URL_FILE,poolMax:1});
const target=await createDb({driver:'pg',urlFile:process.env.TARGET_DB_URL_FILE,caFile:process.env.DB_CA_FILE,schema:'game',poolMax:1,backgroundOnly:true,statementTimeoutMs:0});
const id=s=>'"'+s.replaceAll('"','""')+'"';
const summary=[];const rollback=Symbol('rehearsal');
try {
  await source.tx(async s=>{
    await s.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const tables=(await s.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename<>'schema_migrations' ORDER BY tablename")).rows.map(r=>r.tablename);
    const dependencies=(await s.query(`SELECT c.relname AS child,p.relname AS parent FROM pg_constraint f JOIN pg_class c ON c.oid=f.conrelid JOIN pg_class p ON p.oid=f.confrelid WHERE f.contype='f' AND c.relnamespace='public'::regnamespace AND c.oid<>p.oid`)).rows;
    const ordered=[];while(ordered.length<tables.length){const next=tables.find(t=>!ordered.includes(t)&&dependencies.filter(d=>d.child===t).every(d=>ordered.includes(d.parent)));if(!next)throw new Error('Cyclic foreign keys require a dedicated migration');ordered.push(next);}
    await target.tx(async t=>{
      await t.query('SELECT pg_advisory_xact_lock($1)',[72420001]);
      const triggers=(await t.query(`SELECT c.relname AS tablename,g.tgname,g.tgenabled FROM pg_trigger g JOIN pg_class c ON c.oid=g.tgrelid WHERE c.relnamespace='game'::regnamespace AND NOT g.tgisinternal AND g.tgenabled<>'D'`)).rows;
      for(const r of triggers)await t.exec(`ALTER TABLE game.${id(r.tablename)} DISABLE TRIGGER ${id(r.tgname)}`);
      for(const table of ordered){
        const name=id(table);
        const targetCount=Number((await t.one(`SELECT count(*) AS n FROM game.${name}`)).n);
        if(targetCount!==0 && table!=='ops_settings')throw new Error('Target must be empty: '+table);
        const rows=(await s.query(`SELECT to_jsonb(x) AS row FROM public.${name} x`)).rows.map(r=>r.row);
        if(rows.length && targetCount===0)await t.query(`INSERT INTO game.${name} SELECT * FROM jsonb_populate_recordset(NULL::game.${name},$1::jsonb)`,[JSON.stringify(rows)]);
        const digest=schema=>`SELECT count(*) AS n, md5(COALESCE(string_agg(to_jsonb(x)::text, E'\\n' ORDER BY to_jsonb(x)::text),'')) AS hash FROM ${schema}.${name} x`;
        const a=await s.one(digest('public')),b=await t.one(digest('game'));
        if(String(a.n)!==String(b.n)||a.hash!==b.hash)throw new Error('Count/hash mismatch: '+table);
        summary.push({table,count:Number(a.n),verified:true});
      }
      for(const r of triggers){
        const mode=r.tgenabled==='A'?'ENABLE ALWAYS':r.tgenabled==='R'?'ENABLE REPLICA':'ENABLE';
        await t.exec(`ALTER TABLE game.${id(r.tablename)} ${mode} TRIGGER ${id(r.tgname)}`);
      }
      // Check AGAIN after every child row was inserted, catching unexpected projection mutations.
      for(const table of ordered){
        const digest=schema=>`SELECT count(*) AS n,md5(COALESCE(string_agg(to_jsonb(x)::text,E'\\n' ORDER BY to_jsonb(x)::text),'')) AS hash FROM ${schema}.${id(table)} x`;
        const a=await s.one(digest('public')),b=await t.one(digest('game'));
        if(String(a.n)!==String(b.n)||a.hash!==b.hash)throw new Error('Final count/hash mismatch');
      }
      // Sequence changes are intentionally omitted in dry run: setval is not transactional.
      if(process.argv.includes('--commit')){
        const seqs=await t.query(`SELECT table_name,column_name,pg_get_serial_sequence(format('game.%I',table_name),column_name) AS seq FROM information_schema.columns WHERE table_schema='game' AND column_default LIKE 'nextval(%' AND table_name<>'schema_migrations'`);
        for(const r of seqs.rows)await t.query(`SELECT setval($1, GREATEST(COALESCE((SELECT max(${id(r.column_name)}) FROM game.${id(r.table_name)}),0)+1,1), false)`,[r.seq]);
      }else throw rollback;
    });
  });
}catch(e){if(e!==rollback){console.error('Transfer failed:',e.code||e.name);process.exitCode=1;}}
finally{await source.close();await target.close();}
console.log(JSON.stringify({committed:process.argv.includes('--commit')&&!process.exitCode,tables:summary},null,2));

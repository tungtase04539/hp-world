import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';

test('V2 migration replays safely over v30 partial chapters without touching rewards or completed receipts',async()=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});
 try{
  await migrate(db);const a=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  for(const [id,status,version] of [['story.1.1','claimed',30],['story.1.3','claimed',30],['story.2.1','claimed',30],['story.2.2','active',30],['story.3.1','active',32]])
   await db.query(`INSERT INTO quest_progress(account_id,quest_id,quest_version,cycle,status,step_id,counters,choices,event_ids) VALUES($1,$2,$3,'once',$4,'conversation','{}','{}','[]')`,[a,id,version,status]);
  const sql=fs.readFileSync(new URL('../src/db/migrations/195_story2.sql',import.meta.url),'utf8');
  await db.exec(sql);await db.exec(sql);
  assert.deepEqual((await db.query('SELECT quest_id FROM quest_progress WHERE account_id=$1 ORDER BY quest_id',[a])).rows.map(r=>r.quest_id),['story.1.1','story.1.3','story.3.1']);
  for(const table of ['wallet_ledger','account_entitlements'])assert.equal(Number((await db.one(`SELECT COUNT(*) AS n FROM ${table} WHERE account_id=$1`,[a])).n),0);
 }finally{await db.close();}
});

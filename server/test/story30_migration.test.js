import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
test('S30 upgrade restarts unfinished chapters and preserves chapter-end claims and wallet',async()=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  try{
    await migrate(db);const a=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    for(const [id,status] of [['story.1.1','claimed'],['story.1.3','claimed'],['story.2.1','claimed'],['story.2.2','active']])
      await db.query(`INSERT INTO quest_progress(account_id,quest_id,quest_version,cycle,status,step_id,counters,choices,event_ids)
        VALUES($1,$2,3,'once',$3,'opening','{}','{}','[]')`,[a,id,status]);
    const sql=fs.readFileSync(new URL('../src/db/migrations/181_story30.sql',import.meta.url),'utf8');
    await db.exec(sql);await db.exec(sql);
    assert.deepEqual((await db.query('SELECT quest_id FROM quest_progress WHERE account_id=$1 ORDER BY quest_id',[a])).rows.map(r=>r.quest_id),['story.1.1','story.1.3']);
    assert.equal(Number((await db.one('SELECT COUNT(*) AS n FROM wallet_ledger WHERE account_id=$1',[a])).n),0);
    assert.equal(Number((await db.one('SELECT COUNT(*) AS n FROM account_entitlements WHERE account_id=$1 AND quantity=1',[a])).n),4);
    assert.equal((await db.one('SELECT finished,revision FROM onboarding WHERE account_id=$1',[a])).finished,true);
    assert.equal(Number((await db.one('SELECT revision FROM onboarding WHERE account_id=$1',[a])).revision),1);
  }finally{await db.close();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createResidentStore } from '../src/game/resident.js';

test('resident DB resume, consent revocation, concurrent merge, no monetary writes and cascade erasure',async()=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  try {
    await migrate(db);const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const store=createResidentStore(db);assert.equal((await store.read(id)).analyticsConsent,false);
    await store.write(id,{progress:{version:1,done:{phone:'done'}}});
    assert.equal((await db.one('SELECT count(*)::int AS n FROM resident_observations')).n,0);
    await store.write(id,{progress:{version:1,done:{contacts:'done'}},analyticsConsent:true});
    const r=await store.read(id);assert.equal(r.progress.done.phone,'done');assert.equal(r.progress.done.contacts,'done');
    assert.equal((await db.one('SELECT count(*)::int AS n FROM resident_observations')).n,1);
    await Promise.all([store.write(id,{progress:{version:1,done:{map:'done'}}}),store.write(id,{progress:{version:1,done:{camera:'skipped'}}})]);
    const restored=await createResidentStore(db).read(id);assert.equal(restored.progress.done.map,'done');assert.equal(restored.progress.done.camera,'skipped');
    await db.query("UPDATE resident_progress SET active_at=now()-interval '25 hours' WHERE account_id=$1",[id]);assert.equal((await store.metrics())[0].inactive_24h,1);
    await store.write(id,{progress:restored.progress,analyticsConsent:false});assert.deepEqual(await store.metrics(),[]);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM resident_observations')).n,0);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[id])).n,0);
    await assert.rejects(store.write(id,{progress:{version:1,done:{hacked:'done'}}}),/bad_request/);
    await assert.rejects(store.write(id,{progress:{version:1,done:{}},balance:1000000}),/bad_request/);
    await db.query('DELETE FROM accounts WHERE id=$1',[id]);assert.equal((await db.one('SELECT count(*)::int AS n FROM resident_progress')).n,0);
  }finally{await db.close();}
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {capacitySnapshot} from '../src/api/capacity.js';
test('capacity exposes durable receipt sizes and failing outboxes without deleting dedupe',async()=>{
 const db=await createDb({driver:'pglite'});
 try{await migrate(db);await db.query("INSERT INTO auth_deletions(account_id,attempts) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',5)");
 const result=await capacitySnapshot(db);assert.ok(result.receipts.some(r=>r.name==='talent_receipts'));assert.ok(result.receipts.some(r=>r.name==='economy_receipts'));
 assert.equal(Number(result.outbox.auth_pending),1);assert.ok(result.warnings.includes('auth_outbox_retries'));
 assert.equal((await db.one('SELECT count(*)::int AS n FROM auth_deletions')).n,1);
 }finally{await db.close();}
});

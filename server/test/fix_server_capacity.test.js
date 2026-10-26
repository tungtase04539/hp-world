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
import {bootTestServer,getJson} from './helpers/client.mjs';
test('capacity is visible only through protected admin status after sampling',async()=>{
 const s=await bootTestServer();
 try{await s.app.get('capacity').sample();
 const denied=await getJson(s.admin+'/admin/api/status');assert.equal(denied.status,401);
 const r=await getJson(s.admin+'/admin/api/status',{headers:{authorization:'Bearer '+s.config.secrets.adminToken}});
 assert.equal(r.status,200);assert.ok(r.body.capacity.receipts.some(x=>x.name==='economy_receipts'));
 }finally{await s.app.stop();}
});

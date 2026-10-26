import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
test('account cascade preserves anonymous deletion audit and sanction history',async()=>{
 const db=await createDb({driver:'pglite'});
 try{
 await migrate(db);const {id}=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
 await db.query("INSERT INTO deletion_requests(account_id,status,done_at,done_by) VALUES($1,'done',now(),'owner')",[id]);
 await db.query("INSERT INTO sanctions(account_id,kind) VALUES($1,'warn')",[id]);
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);
 const audit=await db.one('SELECT * FROM deletion_requests');
 assert.ok(audit);assert.equal(audit.account_id,null);assert.equal(audit.status,'done');assert.ok(audit.done_at);
 const sanction=await db.one('SELECT * FROM sanctions');assert.ok(sanction);assert.equal(sanction.account_id,null);
 }finally{await db.close();}
});

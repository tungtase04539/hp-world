import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {privateImages} from '../src/api/private_images.js';
test('quota serializes last slot, counts deletion outbox, and releases capacity only after remote removal',async()=>{
 const db=await createDb({driver:'pglite'});let puts=0,fail=true;
 try{await migrate(db);const {id:owner}=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
 await db.exec("INSERT INTO storage_deletions(id,bytes) SELECT lpad(to_hex(i),32,'0')||'.png',0 FROM generate_series(1,9999) i");
 const svc=privateImages({db,timers:{every(){}}},{put:async()=>puts++,remove:async()=>{if(fail)throw Error('offline');}});
 const a='a'.repeat(32)+'.png',b='b'.repeat(32)+'.png';
 const result=await Promise.allSettled([svc.put(owner,a,Buffer.from('x')),svc.put(owner,b,Buffer.from('y'))]);
 assert.equal(result.filter(r=>r.status==='fulfilled').length,1);assert.equal(puts,1);
 assert.equal(result.find(r=>r.status==='rejected').reason.code,'storage_full');
 await db.query('DELETE FROM private_images');
 await assert.rejects(svc.put(owner,'c'.repeat(32)+'.png',Buffer.from('z')),e=>e.code==='storage_full');
 await db.exec('UPDATE storage_deletions SET next_attempt=now()');await svc.sweep();
 assert.equal((await db.one('SELECT count(*)::int AS n FROM storage_deletions')).n,10000);
 fail=false;await db.exec('UPDATE storage_deletions SET next_attempt=now()');await svc.sweep();
 assert.equal((await db.one('SELECT count(*)::int AS n FROM storage_deletions')).n,9980);
 await svc.put(owner,'d'.repeat(32)+'.png',Buffer.from('z'));assert.equal(puts,2);
 }finally{await db.close();}
});
test('overlapping cleanup ticks share one sweep',async()=>{
 let removes=0,release;const wait=new Promise(r=>release=r);
 const db={query:async sql=>sql.startsWith('SELECT')?{rows:[{id:'one'}]}:{rows:[]}};
 const svc=privateImages({db,timers:{every(){}}},{remove:async()=>{removes++;await wait;}});
 const a=svc.sweep(),b=svc.sweep();await new Promise(r=>setImmediate(r));
 const count=removes;release();await Promise.all([a,b]);assert.equal(count,1);
});

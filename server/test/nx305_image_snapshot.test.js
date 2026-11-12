import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {privateImages} from '../src/api/private_images.js';

async function withDatabase(run){
  const db=await createDb({driver:'pglite'});
  try{
    await migrate(db);
    const {id:owner}=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
    await run(db,owner);
  }finally{await db.close();}
}

const deferred=()=>Promise.withResolvers();
const images=(db,storage)=>privateImages({db,timers:{every(){}}},storage);
const fixtureId=character=>character.repeat(32)+'.png';

function holdTransactions(db,count=1){
  const gates=Array.from({length:count},()=>({entered:deferred(),release:deferred()}));
  let calls=0;
  return {
    gates,
    db:{...db,async tx(run){
      const gate=gates[calls++];
      if(gate){gate.entered.resolve();await gate.release.promise;}
      return db.tx(run);
    }},
  };
}

function assertOwned(upload,input,expected){
  assert.deepEqual(Buffer.from(upload),expected,'storage receives the bytes present at put entry');
  assert.ok(Buffer.isBuffer(upload));
  assert.notStrictEqual(upload,input);
  const overlaps=upload.buffer===input.buffer &&
    upload.byteOffset<input.byteOffset+input.byteLength &&
    input.byteOffset<upload.byteOffset+upload.byteLength;
  assert.equal(overlaps,false,'storage bytes do not alias caller memory');
}

async function assertReady(db,id,upload){
  assert.deepEqual(await db.one('SELECT status,bytes FROM private_images WHERE id=$1',[id]),
    {status:'ready',bytes:upload.length});
}

test('put snapshots Buffer bytes before its first quota transaction awaits',async()=>{
  await withDatabase(async(db,owner)=>{
    const held=holdTransactions(db),input=Buffer.from('before'),uploads=[];
    const svc=images(held.db,{put:async(id,bytes)=>uploads.push({id,bytes})});
    const id=fixtureId('a'),pending=svc.put(owner,id,input);
    try{
      await held.gates[0].entered.promise;
      input.write('after!');
      held.gates[0].release.resolve();
      await pending;
      assert.equal(uploads.length,1);
      assert.equal(uploads[0].id,id);
      assertOwned(uploads[0].bytes,input,Buffer.from('before'));
      await assertReady(db,uploads[0].id,uploads[0].bytes);
      input.fill(0);
      assert.deepEqual(uploads[0].bytes,Buffer.from('before'));
    }finally{
      held.gates[0].release.resolve();
      await Promise.allSettled([pending]);
    }
  });
});

test('put copies only the nonzero-offset Uint8Array range',async()=>{
  await withDatabase(async(db,owner)=>{
    const held=holdTransactions(db),backing=Uint8Array.from([91,92,93,...Buffer.from('slice!'),94,95]);
    const input=new Uint8Array(backing.buffer,3,6),uploads=[];
    const svc=images(held.db,{put:async(id,bytes)=>uploads.push({id,bytes})});
    const id=fixtureId('b'),pending=svc.put(owner,id,input);
    try{
      await held.gates[0].entered.promise;
      backing.fill(120);
      held.gates[0].release.resolve();
      await pending;
      assert.equal(uploads.length,1);
      assertOwned(uploads[0].bytes,input,Buffer.from('slice!'));
      assert.equal(uploads[0].bytes.length,6);
      await assertReady(db,uploads[0].id,uploads[0].bytes);
      uploads[0].bytes.fill(0);
      assert.deepEqual([...backing],Array(11).fill(120));
    }finally{
      held.gates[0].release.resolve();
      await Promise.allSettled([pending]);
    }
  });
});

test('interleaved puts own distinct snapshots even when caller views overlap',async()=>{
  await withDatabase(async(db,owner)=>{
    const held=holdTransactions(db,2),backing=Uint8Array.from([91,92,...Buffer.from('before'),93]);
    const firstInput=new Uint8Array(backing.buffer,2,6);
    const secondInput=Buffer.from(backing.buffer,2,6),uploads=new Map(),pending=[];
    const firstId=fixtureId('c'),secondId=fixtureId('d');
    const svc=images(held.db,{put:async(id,bytes)=>uploads.set(id,bytes)});
    try{
      pending.push(svc.put(owner,firstId,firstInput));
      await held.gates[0].entered.promise;
      secondInput.write('middle');
      pending.push(svc.put(owner,secondId,secondInput));
      await held.gates[1].entered.promise;
      secondInput.write('after!');
      held.gates[1].release.resolve();
      await pending[1];
      held.gates[0].release.resolve();
      await pending[0];
      assert.equal(uploads.size,2);
      const first=uploads.get(firstId),second=uploads.get(secondId);
      assertOwned(first,firstInput,Buffer.from('before'));
      assertOwned(second,secondInput,Buffer.from('middle'));
      await assertReady(db,firstId,first);
      await assertReady(db,secondId,second);
      first.fill(0);
      assert.deepEqual(second,Buffer.from('middle'));
      assert.deepEqual(Buffer.from(secondInput),Buffer.from('after!'));
    }finally{
      for(const gate of held.gates)gate.release.resolve();
      await Promise.allSettled(pending);
    }
  });
});

test('unsupported byte containers fail with a sanitized TypeError before DB or storage work',async()=>{
  let dbCalls=0,storageCalls=0;
  const unexpected=async()=>{dbCalls++;throw new Error('unexpected database work');};
  const svc=images({tx:unexpected,query:unexpected,one:unexpected},{put:async()=>storageCalls++});
  const hostile={get length(){throw new Error('caller length must not be read');}};
  const invalid=[undefined,null,'private fixture content',7,{},hostile,[1,2],
    new ArrayBuffer(2),new DataView(new ArrayBuffer(2)),new Uint16Array(2),new Uint8ClampedArray(2)];
  for(const input of invalid){
    await assert.rejects(svc.put('arbitrary owner','arbitrary image',input),error=>{
      assert.equal(error.constructor,TypeError);
      assert.equal(error.message,'Invalid image bytes');
      return true;
    });
  }
  assert.equal(dbCalls,0);
  assert.equal(storageCalls,0);
});

test('legacy arbitrary IDs and empty or non-image Buffer and Uint8Array fixtures remain accepted',async()=>{
  const inserts=[],uploads=[];
  const q={
    one:async sql=>sql.includes('storage_usage')?{n:0,bytes:0}:{id:'arbitrary fixture'},
    query:async(sql,params)=>{
      if(sql.startsWith('INSERT INTO private_images'))inserts.push(params);
      return {rows:[]};
    },
  };
  const svc=images({tx:async run=>run(q)},{put:async(id,bytes)=>uploads.push({id,bytes})});
  const fixtures=[Buffer.from([0,255,1,2]),Buffer.alloc(0),Uint8Array.of(255,0,128),new Uint8Array(0)];
  for(const [index,input] of fixtures.entries()){
    const id=`arbitrary fixture ${index}`,expected=Buffer.from(input);
    await svc.put('not a UUID',id,input);
    assert.deepEqual(inserts[index],[id,'not a UUID',expected.length]);
    assert.equal(uploads[index].id,id);
    assertOwned(uploads[index].bytes,input,expected);
  }
  assert.equal(uploads.length,fixtures.length);
});

async function quotaUsage(db){
  return db.one('SELECT count(*)::int AS n,COALESCE(sum(bytes),0)::bigint AS bytes FROM (SELECT bytes FROM private_images UNION ALL SELECT bytes FROM storage_deletions) held_bytes');
}

for(const failureAt of ['storage','ready update']){
  test(`${failureAt} failure rolls back readiness and retains snapshot bytes in the durable deletion outbox`,async()=>{
    await withDatabase(async(db,owner)=>{
      const id=fixtureId('e'),input=Buffer.from('before'),remote=new Map(),uploads=[],locks=[];
      const storageFailure=new Error('local storage failure');
      let transactions=0,committed,beforeDelete,quotaLocks=0,removeFails=true,removes=0,signedCalls=0;
      const observedDb={...db,
        async query(sql,params){
          if(sql==='DELETE FROM private_images WHERE id=$1'){
            beforeDelete=await db.one('SELECT status,bytes FROM private_images WHERE id=$1',params);
          }
          return db.query(sql,params);
        },
        async tx(run){
          if(++transactions===2)committed=await db.one('SELECT status,bytes FROM private_images WHERE id=$1',[id]);
          return db.tx(q=>run({...q,
            one:async(sql,params)=>{
              if(sql.includes('FOR KEY SHARE'))locks.push('account');
              if(sql.includes('FOR UPDATE'))locks.push('image');
              return q.one(sql,params);
            },
            query:async(sql,params)=>{
              if(sql.includes('pg_advisory_xact_lock(72420009)'))quotaLocks++;
              if(sql.startsWith("UPDATE private_images SET status='ready'")){
                locks.push('ready');
                if(failureAt==='ready update'){
                  // Fail a real SQL update using the existing status constraint.
                  return q.query("UPDATE private_images SET status='fixture_failure' WHERE id=$1",params);
                }
              }
              return q.query(sql,params);
            },
          }));
        },
      };
      const svc=images(observedDb,{
        put:async(key,bytes)=>{
          locks.push('storage');
          uploads.push(bytes);
          remote.set(key,Buffer.from(bytes));
          if(failureAt==='storage')throw storageFailure;
        },
        remove:async key=>{
          removes++;
          if(removeFails)throw new Error('local removal failure');
          remote.delete(key);
        },
        signed:async()=>{signedCalls++;return 'local signed fixture';},
      });
      const pending=svc.put(owner,id,input);
      input.fill(120);
      await assert.rejects(pending,error=>failureAt==='storage'?error===storageFailure:
        error.code==='23514' && error.constraint==='private_images_status_check');
      assert.equal(transactions,2);
      assert.equal(quotaLocks,1);
      assert.deepEqual(committed,{status:'pending',bytes:6},'ownership was committed before upload');
      assert.deepEqual(beforeDelete,{status:'pending',bytes:6},'the failed transaction rolled back before cleanup');
      assert.deepEqual(locks,failureAt==='storage'?['account','image','storage']:['account','image','storage','ready']);
      assert.equal(uploads.length,1);
      assertOwned(uploads[0],input,Buffer.from('before'));
      assert.deepEqual(remote.get(id),Buffer.from('before'));
      assert.equal(await db.one('SELECT id FROM private_images WHERE id=$1',[id]),null);
      assert.deepEqual(await db.one('SELECT bytes,attempts FROM storage_deletions WHERE id=$1',[id]),{bytes:6,attempts:0});
      assert.deepEqual(await quotaUsage(db),{n:1,bytes:uploads[0].length});
      await assert.rejects(svc.signed(id),/Image unavailable/);
      assert.equal(signedCalls,0);

      await db.query('UPDATE storage_deletions SET next_attempt=now() WHERE id=$1',[id]);
      await svc.sweep();
      assert.equal(removes,1);
      assert.equal(remote.has(id),true);
      assert.deepEqual(await db.one('SELECT bytes,attempts FROM storage_deletions WHERE id=$1',[id]),{bytes:6,attempts:1});
      assert.deepEqual(await quotaUsage(db),{n:1,bytes:6});

      removeFails=false;
      await db.query('UPDATE storage_deletions SET next_attempt=now() WHERE id=$1',[id]);
      await svc.sweep();
      assert.equal(removes,2);
      assert.equal(remote.has(id),false);
      assert.deepEqual(await quotaUsage(db),{n:0,bytes:0});
    });
  });
}

test('account deletion after ownership commit refuses upload and preserves deletion accounting',async()=>{
  await withDatabase(async(db,owner)=>{
    const id=fixtureId('f'),input=Buffer.from('before'),removed=[];
    let transactions=0,uploads=0;
    const deletingDb={...db,async tx(run){
      if(++transactions===2)await db.query('DELETE FROM accounts WHERE id=$1',[owner]);
      return db.tx(run);
    }};
    const svc=images(deletingDb,{put:async()=>uploads++,remove:async key=>removed.push(key)});
    await assert.rejects(svc.put(owner,id,input),/Image owner unavailable/);
    assert.equal(uploads,0);
    assert.equal(await db.one('SELECT id FROM accounts WHERE id=$1',[owner]),null);
    assert.equal(await db.one('SELECT id FROM private_images WHERE id=$1',[id]),null);
    assert.deepEqual(await db.one('SELECT bytes,attempts FROM storage_deletions WHERE id=$1',[id]),{bytes:input.length,attempts:0});
    assert.deepEqual(await quotaUsage(db),{n:1,bytes:input.length});
    await db.query('UPDATE storage_deletions SET next_attempt=now() WHERE id=$1',[id]);
    await svc.sweep();
    assert.deepEqual(removed,[id]);
    assert.deepEqual(await quotaUsage(db),{n:0,bytes:0});
  });
});

test('quota uses only the snapshot range and exhausted quota refuses upload without a ready orphan',async()=>{
  await withDatabase(async(db,owner)=>{
    const id=fixtureId('1'),queuedId=fixtureId('2'),rejectedId=fixtureId('3'),capacity=10*1024**3;
    const backing=Uint8Array.from([91,92,...Buffer.from('slice!'),93,94]);
    const input=new Uint8Array(backing.buffer,2,6),uploads=[],alerts=[],timers=[],signed=[];
    await db.query('INSERT INTO storage_deletions(id,bytes) VALUES($1,$2)',[queuedId,capacity-input.length]);
    const svc=privateImages({db,bus:{emit:(...args)=>alerts.push(args)},timers:{every:(...args)=>timers.push(args)}},{
      put:async(key,bytes)=>uploads.push({id:key,bytes}),
      signed:async key=>{signed.push(key);return 'local signed fixture';},
    });
    await svc.put(owner,id,input);
    assert.equal(uploads.length,1);
    assertOwned(uploads[0].bytes,input,Buffer.from('slice!'));
    await assertReady(db,id,uploads[0].bytes);
    assert.deepEqual(await quotaUsage(db),{n:2,bytes:capacity});
    assert.deepEqual(alerts,[['alert',{kind:'storage',text:'Private Storage usage >=80%'}]]);
    assert.equal(await svc.signed(id),'local signed fixture');
    assert.deepEqual(signed,[id]);
    assert.equal(timers.length,1);
    assert.deepEqual(timers[0].slice(0,2),[5000,'private_image_cleanup']);
    assert.equal(typeof timers[0][2],'function');

    await assert.rejects(svc.put(owner,rejectedId,Buffer.from('x')),error=>error.code==='storage_full' && error.status===507);
    assert.equal(uploads.length,1);
    assert.equal(await db.one('SELECT id FROM private_images WHERE id=$1',[rejectedId]),null);
    assert.equal(await db.one('SELECT id FROM storage_deletions WHERE id=$1',[rejectedId]),null);
    assert.deepEqual(await quotaUsage(db),{n:2,bytes:capacity});
    assert.deepEqual(await db.one('SELECT bytes FROM storage_deletions WHERE id=$1',[queuedId]),{bytes:capacity-input.length});
  });
});

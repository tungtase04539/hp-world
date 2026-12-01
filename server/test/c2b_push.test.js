import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {register} from '../src/api/platform_push.js';
test('C2B push cap admits five devices, permits refresh at cap and rejects cross-owner endpoints',async()=>{
  const db=await createDb({driver:'pglite'});let push;
  try {
    await migrate(db);
    const a=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const b=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await register({db,http:{get(){},post(){}},provide:(k,v)=>{push=v;}});
    const sub=i=>({endpoint:'https://fcm.googleapis.com/fcm/send/c2b-'+i,keys:{p256dh:'a'.repeat(80),auth:'b'.repeat(22)}});
    for(let i=0;i<5;i++)await push.subscribe(a,sub(i));
    await push.subscribe(a,sub(0));
    await assert.rejects(push.subscribe(a,sub(5)),/subscription_limit/);
    await assert.rejects(push.subscribe(b,sub(0)),/subscription_owned/);
    await push.unsubscribe(a,sub(0).endpoint);await push.subscribe(a,sub(5));
    assert.equal(Number((await db.one('SELECT count(*) AS n FROM game.push_subscription WHERE account_id=$1',[a])).n),5);
  } finally {await db.close();}
});

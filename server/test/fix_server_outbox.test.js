import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {drainAuthDeletions} from '../src/api/auth_deletions.js';
test('Auth outbox retries network failure without starving later jobs; due time and 404 acknowledgement persist',async()=>{
 const db=await createDb({driver:'pglite'});const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 try{await migrate(db);await db.query('INSERT INTO auth_deletions(account_id) VALUES($1),($2)',[a,b]);
 const first=await drainAuthDeletions(db,{url:'https://example.invalid',key:'fixture',fetcher:async url=>{if(url.includes(a))throw Error('network');return {status:404,ok:false};}});
 assert.deepEqual(first,{done:1,failed:1});
 const row=await db.one('SELECT * FROM auth_deletions');assert.equal(row.account_id,a);assert.equal(row.attempts,1);assert.ok(row.next_attempt>new Date());
 let calls=0;await drainAuthDeletions(db,{url:'https://example.invalid',key:'fixture',fetcher:async()=>{calls++;return {ok:true};}});assert.equal(calls,0);
 await db.query("UPDATE auth_deletions SET next_attempt=now()-interval '1 second'");
 assert.deepEqual(await drainAuthDeletions(db,{url:'https://example.invalid',key:'fixture',fetcher:async()=>({ok:true})}),{done:1,failed:0});
 assert.equal((await db.one('SELECT count(*)::int AS n FROM auth_deletions')).n,0);
 }finally{await db.close();}
});

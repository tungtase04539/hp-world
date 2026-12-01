import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createJobs4 } from '../src/game/jobs4/index.js';
import { portPlugins, portJobContext } from '../../js/shared/v2/jobs/port/index.js';
import { loadTables } from '../../tests/v2/harness.mjs';
import { completeOrdinary, craneFixture } from '../../tests/v2/g3h_acceptance.test.mjs';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';
const tables=loadTables(),epoch=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>{await db?.close();});
// G3b/G3e persisted-task canonicalization is an unresolved upstream blocker.
// Their positive attempt is retained in acceptance-online.log, not counted green.
for(const jobId of ['lai_cau','hoa_tieu'])test('G3h real G2 PGlite '+jobId+' offers/input/finish pays wallet and per-job XP once',async()=>{
 let at=epoch;const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 const ctx=portJobContext(tables,{canPlay:true,age:'18+',dailyLimitReached:false,playedMinutesToday:0,jobIdleMs:0,accountCreatedAt:epoch-96*3600000,...(jobId==='lai_cau'?craneFixture.context:{})});
 const service=createJobs4({db,tables,plugins:portPlugins,now:()=>at,playtime:{usedTodayS:()=>0}});
 const offer=(await service.offers(account,ctx)).find(o=>o.jobId===jobId);assert.equal(offer.available,true);
 const {result}=await completeOrdinary({service,account,ctx,offer,setTime:n=>at=n,epoch,tables});
 const ledger=await db.one('SELECT count(*)::int n, sum(amount)::int total FROM wallet_ledger WHERE account_id=$1',[account]);
 assert.equal(ledger.n,1);assert.equal(ledger.total,result.money);
 assert.equal((await db.one('SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[account,jobId])).xp,result.jobXp);
});

// Modest, headless staging probe. Never logs secrets or user data.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {securityRegression} from '../test/d14b_security.mjs';
import {createQuest3Store} from '../src/game/quest3_store.js';
import {createJobs3} from '../src/game/jobs3.js';
if(!process.argv.includes('--i-stopped-the-game'))throw new Error('Stop the game before staging probe');
const common={driver:'pg',schema:'game',caFile:process.env.DB_CA_FILE,backgroundOnly:true};
const admin=await createDb({...common,urlFile:process.env.DB_ADMIN_URL_FILE,poolMax:1});
const db=await createDb({...common,urlFile:process.env.DB_URL_FILE,poolMax:12});
const result={};const ids=[];let economy;
try{
 await securityRegression(admin,db);result.security='definer temp-table escalation blocked; PUBLIC/hp_game TEMP denied; anon/authenticated SELECT/INSERT/UPDATE/DELETE denied';
 const before=(await admin.query('SELECT * FROM game.economy_daily')).rows;economy=before;
 const rtt=[];for(let i=0;i<12;i++){const start=performance.now();await db.one('SELECT 1');rtt.push(performance.now()-start);}result.rtt=summary(rtt);
 for(const size of [4,12]){
  const pool=await createDb({...common,urlFile:process.env.DB_URL_FILE,poolMax:size});
  try{await pool.one('SELECT 1');const start=performance.now();await Promise.all(Array.from({length:40},()=>pool.one('SELECT 1')));result['pool'+size]={queries:40,elapsedMs:performance.now()-start};}finally{await pool.close();}
 }
 const store=createQuest3Store(db),wallet=[],quest=[],job=[];
 const jobs=createJobs3({db,config:{enabled:true},balance:{version:1,salaries:{shipper:{1:40000}},costs:{shipper:1000}},authority:{planJob:async()=>({route:[{x:0,z:0,reachable:true,public:true}],routeDistanceM:0}),verifyJob:async()=>({verified:true,afkMs:0})}});
 for(let i=0;i<12;i++){
  const id=crypto.randomUUID();ids.push(id);await admin.query('INSERT INTO auth.users(id) VALUES($1)',[id]);await db.query('INSERT INTO accounts(id) VALUES($1)',[id]);
  await measure(wallet,()=>store.walletEntry(id,{key:'d14b:'+id,source:'d14b_probe',amount:100}));
  await db.query("INSERT INTO quest_progress(account_id,quest_id,cycle,quest_version,status,revision) VALUES($1,'d14b','once',1,'done',1)",[id]);
  await measure(quest,()=>store.claimQuest(id,'d14b',{expectedRevision:1,rewards:{money:100}}));
  const offer=(await jobs.offers(id,{canPlay:true})).find(o=>o.jobId==='shipper');await jobs.accept(id,offer.offerId,1,{canPlay:true});
  await db.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE offer_id=$1",[offer.offerId]);
  await measure(job,()=>jobs.finish(id,offer.offerId,2,{canPlay:true}));
 }
 result.wallet=summary(wallet);result.questClaim=summary(quest);result.jobFinish=summary(job);
 result.role=await admin.one("SELECT rolconnlimit FROM pg_roles WHERE rolname='hp_game'");
 result.maxConnections=(await admin.one('SHOW max_connections')).max_connections;
 console.log(JSON.stringify(result,null,2));
 if(process.env.D14_RESULT_FILE)fs.writeFileSync(process.env.D14_RESULT_FILE,JSON.stringify(result,null,2)+'\n');
}finally{
 for(const id of ids)await admin.query('DELETE FROM auth.users WHERE id=$1',[id]);
 if(economy)await admin.tx(async q=>{await q.query('DELETE FROM game.economy_daily');if(economy.length)await q.query('INSERT INTO game.economy_daily SELECT * FROM jsonb_populate_recordset(NULL::game.economy_daily,$1::jsonb)',[JSON.stringify(economy)]);});
 await db.close();await admin.close();
}
function summary(a){a.sort((x,y)=>x-y);return {samples:a.length,p50:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1]};}
async function measure(a,fn){const start=performance.now();await fn();a.push(performance.now()-start);}

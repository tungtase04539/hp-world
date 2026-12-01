import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {lockCommandAccounts} from '../../server/src/game/talent/command-locks.js';

// Concurrency fixture only. Does not attest to a played mission or its rewards.
export async function groupLockProbe(db,ids){
 const instanceId=randomUUID();
 await db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state,revision,config,roster_snapshot,catalog_version) VALUES($1,'group','dinner',$2,'forming',0,'{}','{}','talent-1')",[instanceId,ids[0]]);
 try{
  for(const id of ids)await db.query("INSERT INTO game.talent_members(instance_id,account_id,role_id,consented_at,joined_at) VALUES($1,$2,'pending',0,0)",[instanceId,id]);
  let release,entered,secondEntered=false;
  const held=new Promise(resolve=>release=resolve),ready=new Promise(resolve=>entered=resolve);
  const first=db.tx(async q=>{await q.query("SET LOCAL lock_timeout='2s'");await lockCommandAccounts(q,ids[0],{instanceId});entered();await held;});
  await ready;
  const second=db.tx(async q=>{await q.query("SET LOCAL lock_timeout='2s'");await lockCommandAccounts(q,ids[1],{instanceId:instanceId.toUpperCase()});secondEntered=true;});
  try{await new Promise(resolve=>setTimeout(resolve,100));assert.equal(secondEntered,false);}finally{release();}
  await Promise.all([first,second]);assert.equal(secondEntered,true);
  await Promise.all(ids.map(id=>db.tx(async q=>{await q.query("SET LOCAL lock_timeout='2s'");await lockCommandAccounts(q,id,{instanceId});})));
  return {runtime:'PostgreSQL17',actors:ids.length,blockedUntilCommit:true,caseInsensitiveUuid:true,allTransactionsCommitted:true,fixtureOnly:true};
 }finally{await db.query('DELETE FROM game.talent_instances WHERE id=$1',[instanceId]);}
}

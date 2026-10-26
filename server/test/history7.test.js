import test from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer} from './helpers/client.mjs';
import {guest,post} from './core_util.mjs';
import {createHistoryAuthority} from '../src/game/history7.js';
import {HISTORY_SHOTS} from '../../js/shared/history7.js';

test('historical visit authority: location, timers, epochs, tiers, retries, economy isolation and erasure',async()=>{
 const s=await bootTestServer({INVITE_REQUIRED:'false'}),db=s.app.db;
 try{
  const a=await guest(s,'HistoryA'),b=await guest(s,'HistoryB'),account=a.account.id;
  let time=10000,allowed=true,age=0,p={...HISTORY_SHOTS[0],mode:0,at:time,epoch:1,session:'A'};
  const h=createHistoryAuthority({db,position:()=>({...p,at:time-age}),canPlay:async()=>allowed,now:()=>time});
  const command=(action,id='opera-front',lease)=>h.command(account,{action,id,...(lease?{lease}:{})});
  await assert.rejects(command('begin','opera-side'),{code:'tier_locked'});
  await assert.rejects(h.command(account,{action:'finish',id:'opera-front',lease:'x',xp:999}),{code:'bad_request'});
  p.x=100;await assert.rejects(command('begin'),{code:'come_closer'});p.x=0;
  p.mode=4;await assert.rejects(command('begin'),{code:'come_closer'});p.mode=0;
  age=2001;await assert.rejects(command('begin'),{code:'come_closer'});age=0;
  allowed=false;await assert.rejects(command('begin'),{code:'not_eligible'});allowed=true;
  let l=await command('begin');assert.equal((await command('begin')).lease,l.lease);
  await assert.rejects(command('finish','opera-front',l.lease),{code:'hold_longer'});
  time+=45001;await assert.rejects(command('finish','opera-front',l.lease),{code:'visit_expired'});l=await command('begin');
  time+=1000;p.epoch++;h.sample();await assert.rejects(command('finish','opera-front',l.lease),{code:'visit_expired'});
  l=await command('begin');time+=1001;p.session='B';h.sample();await assert.rejects(command('finish','opera-front',l.lease),{code:'visit_expired'});
  l=await command('begin');p.x=10;h.sample();p.x=0;time+=1001;await assert.rejects(command('finish','opera-front',l.lease),{code:'visit_expired'});
  l=await command('begin');time+=1001;
  const [one,two]=await Promise.all([command('finish','opera-front',l.lease),command('finish','opera-front',l.lease)]);
  assert.deepEqual(one.completed,['opera-front']);assert.deepEqual(two.completed,['opera-front']);
  assert.equal((await command('finish','opera-front',l.lease)).receipt,'opera-front');
  for(const shot of HISTORY_SHOTS.slice(1)){p={...p,...shot};const l=await command('begin',shot.id);time+=shot.holdMs;await command('finish',shot.id,l.lease);}
  assert.equal((await h.read(account)).completed.length,3);assert.deepEqual((await h.read(b.account.id)).completed,[]);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[account])).n,0);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM tour_stamps WHERE account_id=$1',[account])).n,1);
  const headers={authorization:`Bearer ${a.accessToken}`};
  assert.equal((await fetch(s.game+'/v1/tour/history')).status,401);
  assert.equal((await post(s,'/v1/tour/history',{action:'begin',id:'unknown'},headers)).status,400);
  assert.equal((await post(s,'/v1/tour/history',{action:'begin',id:'opera-front'},headers)).status,403); // no live session
  await db.query('DELETE FROM accounts WHERE id=$1',[account]);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM history7_receipts')).n,0);
  h.close();
 }finally{await s.app.stop();}
});

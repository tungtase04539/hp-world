import test from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer} from './helpers/client.mjs';
import {guest,connectPlayer,Client,post,sleep} from './core_util.mjs';
import {S2C,SYS} from '../../js/shared/protocol.js';

test('C1b real socket resume keeps both introductory ride receipts and finishes once',async()=>{
 const s=await bootTestServer({QUEST3_ENABLED:'true',INVITE_REQUIRED:'false'},{ports:{game:9743,admin:9744}});
 try {
  const base=s.app.nowMs();let elapsed=0;s.app.nowMs=()=>base+elapsed;
  const auth=await guest(s,'ThuXe'), id=auth.account.id, headers={authorization:'Bearer '+auth.accessToken};
  for(const step of ['T11','T13']){
   const origin=s.app.get('quest3World').resolveTarget(step==='T11'?{landmarkId:'postoffice'}:{npcId:'yen_tra'});
   await s.app.db.query('UPDATE characters SET pos_x=$2,pos_z=$3 WHERE account_id=$1',[id,origin.x,origin.z]);
   await s.app.db.query('INSERT INTO onboarding(account_id,step,started_at) VALUES($1,$2,now()) ON CONFLICT(account_id) DO UPDATE SET step=$2',[id,Number(step.slice(1))]);
   const a=await connectPlayer(s,'ThuXe',{auth});await a.c.op(S2C.SNAPSHOT);
   const session=s.app.get('sessions').get(id);
   async function heartbeat(c,offset=0){elapsed+=500;c.state({clientMs:elapsed,x:session.x+offset,z:session.z,corrEpoch:session.corrEpoch});await sleep(45);}
   await heartbeat(a.c);
   const ride=await post(s,'/v1/quest3/ride',{action:'start',stepId:step},headers);assert.equal(ride.status,200,JSON.stringify(ride.body));
   for(let i=0;i<15;i++)await heartbeat(a.c);
   await a.c.terminate();await sleep(60);
   let b=await Client.open(s.ws+'/play');b.hello('',a.welcome.resumeToken);const resumed=await b.op(S2C.WELCOME);
   assert.equal((await b.op(S2C.SYSTEM)).code,SYS.RESUMED);
   assert.equal(s.app.get('sessions').get(id),session);
   for(let i=0;i<138;i++)await heartbeat(b);
   // Reproduce the pre-fix scene's hidden collision displacement. Gateway
   // discards these samples, so the finish fails despite successful RESUME.
   const accepted=session.lastAcceptT;
   for(let i=0;i<6;i++)await heartbeat(b,.7);
   assert.equal(session.lastAcceptT,accepted);
   await b.terminate();await sleep(60);
   b=await Client.open(s.ws+'/play');b.hello('',resumed.resumeToken);await b.op(S2C.WELCOME);
   assert.equal((await b.op(S2C.SYSTEM)).code,SYS.RESUMED);
   // Finish immediately after RESUME, before the next accepted heartbeat.
   const rejected=await post(s,'/v1/quest3/ride',{action:'finish',stepId:step,rideId:ride.body.rideId},headers);
   assert.equal(rejected.status,409);assert.equal(rejected.body.error,'ride_state_pending');
   assert.ok(session.tutorial3Ride,'failed finish must leave the receipt recoverable');
   await heartbeat(b);
   const status=await post(s,'/v1/quest3/ride',{action:'status',stepId:step},headers);assert.equal(status.body.rideId,ride.body.rideId);
   const done=await post(s,'/v1/quest3/ride',{action:'finish',stepId:step,rideId:ride.body.rideId},headers);
   assert.equal(done.status,200,JSON.stringify({body:done.body,age:s.app.nowMs()-session.lastAcceptT,pending:session.v.pending,epoch:session.corrEpoch,ride:session.tutorial3Ride}));
   assert.equal(done.body.status,'completed');
   const epoch=session.corrEpoch;
   const replay=await post(s,'/v1/quest3/ride',{action:'finish',stepId:step,rideId:ride.body.rideId},headers);
   assert.deepEqual(replay.body,done.body);assert.equal(session.corrEpoch,epoch);
   await b.terminate();await sleep(60);s.app.get('sessions').end(session,'test');
  }
 }finally{await s.app.stop();}
});

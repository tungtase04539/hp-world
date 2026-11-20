import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseQuest3Spawn, configureSchoolSpawn } from '../src/game/spawn.js';
import { World } from '../src/game/world.js';
import { NQYARD_EVENT } from '../../js/shared/spawns.js';
import { quest3PublicPoints } from '../src/game/quest3_world.js';
import { bootCore, guest, connectPlayer, joinTicket } from './core_util.mjs';

test('D3-13: station onboarding selection preserves returning positions and disabled behavior',()=>{
  const world=new World();configureSchoolSpawn(world,{...NQYARD_EVENT,enabled:false}); // SPAWN1: explicitly exercise the legacy policy.
  const station=quest3PublicPoints().find(p=>p.id==='station');
  const first=chooseQuest3Spawn(world,null,station,true,()=>0,null);
  assert.equal(first.id,'tutorial_station');assert.equal(first.x,station.x);assert.equal(first.z,station.z);
  const returning={x:-10.7,z:75.6,yaw:1};
  assert.deepEqual(chooseQuest3Spawn(world,returning,station,true,()=>0,null),{...returning,id:'saved'});
  assert.notEqual(chooseQuest3Spawn(world,null,station,false,()=>0,null).id,'tutorial_station');
  assert.notEqual(chooseQuest3Spawn(world,null,{...station,reachable:false},true,()=>0,null).id,'tutorial_station');
});

test('D3-13: join hint and HELLO put a fresh guest at opera, keep a saved returning character',async()=>{
  const server=await bootCore({QUEST3_ENABLED:'true',NQYARD_SPAWN_ENABLED:'false'});
  try{
    const station=server.app.get('quest3World').resolveTarget({landmarkId:'station'});
    const fresh=await guest(server,'Newcomer');
    const hint=await joinTicket(server,fresh.accessToken);
    assert.equal(hint.body.spawnHint.id,'tutorial_station');
    const first=await connectPlayer(server,'Newcomer',{auth:fresh});
    assert.ok(Math.hypot(first.welcome.spawn.x-15,first.welcome.spawn.z-80)<=12.1);
    await first.c.close();
    const old=await guest(server,'Returning');
    await server.app.db.query('UPDATE characters SET pos_x=-10.7,pos_z=75.6,yaw=1 WHERE account_id=$1',[old.account.id]);
    const back=await connectPlayer(server,'Returning',{auth:old});
    assert.ok(Math.hypot(back.welcome.spawn.x+10.7,back.welcome.spawn.z-75.6)<0.1);
    await back.c.close();
  }finally{await server.app.stop();}
});

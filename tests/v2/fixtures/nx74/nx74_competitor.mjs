import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {host} from './nx74_host.mjs';
import {content} from './nx74_content.mjs';
import {waitFile,publish} from './nx74_control.mjs';
import {register} from '../../../../server/src/game/v2/registry.js';
import {v2bus} from '../../../../server/src/game/v2/bus.js';
import * as npc80 from '../../../../server/src/game/v2/features/npc80.js';
import {npcStateAt} from '../../../../js/shared/v2/npc_schedule.js';
import {gameTime,gameHourFloat,GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../../../js/shared/v2/clock.js';
import {seededRandom} from '../../harness.mjs';

const dir=process.argv[2],controller=new AbortController(),app=host();
for(const sig of ['SIGTERM','SIGINT'])process.once(sig,()=>controller.abort(Error('nx74_competitor_'+sig)));
try {
 await register(app,{features:[['npc80',npc80],['nx74_busy',{register(app){app.onStop(app.timers.every(1000,'nx74_owned_timer',()=>{}));}}]]});
 assert.ok(app.timersLive.size>0);assert.ok(v2bus.size()>0);
 publish(path.join(dir,'competitor.ready.json'),{pid:process.pid,at:Date.now(),service:'real registration fixture and seeded schedule',seed:12080,plannedCases:80000,listeners:v2bus.size(),snapshot:app.snapshot()});
 await waitFile(path.join(dir,'target.proceed'),{signal:controller.signal});
 const {records,anchors,paths}=content(),random=seededRandom(12080);let cases=0;
 for(let i=0;i<500;i++){
  const ms=V2_CLOCK_EPOCH_MS+random()*3*GAME_DAY_S*1000,t={...gameTime(ms),hourFloat:gameHourFloat(ms)};
  for(const record of records)for(const raining of [false,true]){assert.notEqual(npcStateAt(record,anchors,paths,t,{raining}).ok,false);cases++;}
 }
 assert.equal(cases,80000);
 publish(path.join(dir,'competitor.work.json'),{pid:process.pid,at:Date.now(),seed:12080,cases});
 await waitFile(path.join(dir,'competitor.release'),{signal:controller.signal,timeout:600000});
}finally {await app.stop();assert.equal(app.timersLive.size,0);assert.equal(v2bus.size(),0);}

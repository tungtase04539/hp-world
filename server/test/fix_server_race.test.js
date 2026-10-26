import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RaceGuard} from '../src/api/platform_core.js';
test('same clock stationary samples do not flag; movement cannot accumulate at zero dt',()=>{
 const g=new RaceGuard({checkpoints:[],speedMps:{walk:5},now:()=>100});
 assert.equal(g.sample('a',0,0).ok,true);
 assert.equal(g.sample('a',0,0).ok,true);
 assert.equal(g.sample('a',1,0).ok,false);
});
test('restart clears checkpoint and stale position',()=>{
 let now=0;const g=new RaceGuard({checkpoints:[{x:0,z:0,radius:2}],speedMps:{walk:5},minMs:1000,now:()=>now});
 g.sample('a',0,0);now=1000;assert.equal(g.checkpoint('a',0).finished,true);
 g.start('a');assert.equal(g.sample('a',500,0).ok,true);
 assert.equal(g.state.get('a').checkpoint,0);assert.equal(g.state.get('a').started,1000);
 assert.equal(g.checkpoint('a',0).ok,false);
});
import {register} from '../src/api/platform.js';
test('race rejected STATE coalesces audit and bounds in-flight writes',async()=>{
 let writes=0,release;const held=new Promise(r=>release=r),services=new Map();
 const app={config:{secrets:{recoveryPepper:'test'}},db:{one:async()=>null,query:async()=>{writes++;await held;return {rows:[]};}},http:{get(){},post(){}},has:k=>services.has(k),get:k=>services.get(k),provide:(k,v)=>services.set(k,v)};
 await register(app);writes=0;
 const race=services.get('raceGuardFactory')({checkpoints:[],speedMps:{walk:5},now:()=>0});
 const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';race.start(id);race.sample(id,'race.a',0,0);
 for(let i=0;i<100;i++)race.sample(id,'race.a',100,0);
 await Promise.resolve();assert.equal(writes,1);
 for(let i=0;i<100;i++)race.sample(id,'race.'+i,100,0);
 await Promise.resolve();assert.equal(writes,8);release();
});

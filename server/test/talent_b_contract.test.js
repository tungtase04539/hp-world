import test from 'node:test';
import assert from 'node:assert/strict';
import {createEffectsB} from '../src/game/talent/effects-b.js';
test('TAL B never acknowledges absent trusted services',async()=>{
 const m=createEffectsB(),q={query(){throw Error('unexpected query');}};
 await assert.rejects(m.reel(q,{snapshot:{nodes:['river.t2']},cast:{biteAt:1000,baselineExpiresAt:3800}}),{code:'service_unavailable',status:503});
 await assert.rejects(m.pauseTour(q,{snapshot:{nodes:['heritage.t4']},state:{state:'active',tourDeadline:100000},serverNow:90000}),{code:'service_unavailable'});
 await assert.rejects(m.replay(q,{game:{state:'completed',endedAt:1000}}),{code:'service_unavailable'});
 assert.throws(()=>m.replay(q,{game:{state:'active'}}),{code:'not_eligible'});
});

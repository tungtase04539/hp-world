import test from 'node:test';
import assert from 'node:assert/strict';
import {storyIntent} from '../js/ui/tour_intent.js';

test('activity acknowledgement waits for the post-transaction revision before sending',async()=>{
 const order=[];let release;const synced=new Promise(resolve=>release=resolve);
 const response={ok:true,data:{revision:12}};
 const qnet={async sync(){order.push('sync');await synced;},async intent(value){order.push(value);return response;}};
 const result=storyIntent(qnet,{id:'story.5.2',version:33},'event','receipt');
 await Promise.resolve();assert.deepEqual(order,['sync']);
 release();assert.equal(await result,response);
 assert.deepEqual(order,['sync',{kind:'event',targetId:'story.5.2',optionId:'receipt'}]);
});
test('sync failure cannot submit an acknowledgement against an unknown snapshot',async()=>{
 let intents=0;
 await assert.rejects(storyIntent({sync:async()=>{throw Error('offline');},intent(){intents++;}},{id:'story.1.2',version:33},'event'),/offline/);
 assert.equal(intents,0);
});
test('ordinary dialogue and legacy story requests preserve their original transport behavior',async()=>{
 for(const [version,kind] of [[32,'event'],[33,'talk'],[33,'choice'],[33,'claim']]){
  const requests=[];
  await storyIntent({sync(){assert.fail('unnecessary sync');},intent(request){requests.push(request);}},{id:'story.1.1',version},kind);
  assert.deepEqual(requests,[{kind,targetId:'story.1.1'}]);
 }
});

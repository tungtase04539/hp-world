// Independent base/candidate probe. Uses the real paid adapter with the flag off.
import {withTestDOM,turn} from '../../../../tools/qa/i1d_test_support.mjs';
import {mountJournal} from '../../../../js/v2/so_view.js';
import {setup} from './real.mjs';

await withTestDOM(async({doc,host})=>{
 const f=await setup({doc,flag:false});let stop;
 try{
  const before=f.storage.getItem('hp3d.v2.solo.v1'),writes=f.storage.writes.length;
  stop=mountJournal(host,{game:f.game,lang:'vi'},{page:'am_thuc',entryId:f.food.soId},f.so);
  f.jobs.sample();await turn();
  const view={soEnabled:f.so.enabled,learning:f.jobs.foodLearning??null,text:host.textContent,
   actionCount:host.querySelectorAll('[data-food-learning]').length,
   saveUnchanged:f.storage.getItem('hp3d.v2.solo.v1')===before,writes:f.storage.writes.length-writes};
  const offers=await f.jobs.transport.offers(),offer=offers.jobs.find(row=>row.jobId==='hoa_tieu');
  if(!offer?.available)throw Error('off_probe_real_offer_missing');
  const accepted=await f.jobs.transport.accept({taskId:offer.taskId,reqId:28});
  const state=f.jobs.state(),keys=[...f.storage.data.keys()].sort();
  console.log(JSON.stringify({view,offers,accepted,state,keys,durable:f.storage.getItem('hp3d.v2.solo.v1'),
   proofCalls:f.calls.filter(row=>row.key?.startsWith('v2.food.proofs')||row.key==='v2.i1.food.learning.v1')}));
 }finally{stop?.();f.dispose();}
});

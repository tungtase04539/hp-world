import test from 'node:test';
import assert from 'node:assert/strict';
import {structuralDoc} from './g6a_client.test.mjs';
import {integrated} from './i1f_engine.test.mjs';

// Structural DOM only. The actual G14 kit, G6 mount, G2 runner, shared G20
// wallet/bridge and solo authority all participate; browser pixels are separate.
function documentForMount(){
  const doc=structuralDoc();doc.querySelector=s=>doc.head.querySelector(s)??doc.body.querySelector(s);return doc;
}
test('I1f service mount records actual controls through G2 and settles once in the shared G20 wallet',async t=>{
  const f=await integrated();t.after(f.close);
  const doc=documentForMount(),root=doc.createElement('main');doc.body.append(root);
  const offer=(await f.client.transport.offers()).jobs.find(row=>row.jobId==='nghe_si'),accepted=f.now();
  let elapsed=0,closed=0;
  const run=f.client.runner('nghe_si',{clock:{nowMs:()=>elapsed},onClose:()=>closed++});t.after(run.dispose);
  await run.start(offer,{root,ctx:{lang:'vi'}});
  await assert.rejects(run.start(offer,{root}),/runner_busy/);
  assert.ok(root.querySelector('.v2k-mini-game-frame'));
  assert.equal(root.querySelectorAll('[data-service-action="complete"]').length,1);
  const plan=run.mount.qaPlan({input:'touch'}),balance=f.solo.wallet.balance();
  for(const action of plan){
    elapsed=action.atMs;f.setAt(accepted+Math.ceil(elapsed));run.update();
    root.querySelector(action.selector).dispatchEvent({type:'click'});
  }
  const result=await run.finish();
  assert.equal(result.finished,true);assert.equal(result.valid,true,JSON.stringify(result));assert.ok(result.money>0);
  assert.equal(run.snapshot().eventCount,plan.length);assert.equal(f.solo.wallet.balance(),balance+result.money);
  assert.equal(f.solo.store.get('v2.jobs4.pendingWallet'),0);
  assert.equal(root.children.length,0);assert.deepEqual(await run.finish(),result);
  assert.equal(f.solo.wallet.balance(),balance+result.money);run.dispose();assert.equal(closed,1);
});

test('I1f station rejects stale actions and hobby work before accepting a real service task',async t=>{
  let actions=[],hobby=true;
  const doc=documentForMount(),root=doc.createElement('main');doc.body.append(root);
  const f=await integrated({stationRoot:()=>root,hobbyActive:()=>hobby,
    stationSnapshot:()=>({cell:'nhahat_khan_phong',player:{x:2,z:3}}),stationActions:()=>actions});t.after(f.close);
  const detail={station:'nghe_si',place:'nha_hat_stage',markId:'stage-mark'};
  await assert.rejects(f.client.station(detail),/station_stale/);
  actions=[{id:'stage-mark'}];await assert.rejects((await f.client.station(detail)).ready,/hobby_active/);
  assert.equal(f.client.state().active,null);hobby=false;
  const mounted=await f.client.station(detail);await mounted.ready;t.after(mounted.dispose);
  assert.equal(f.client.state().active.jobId,'nghe_si');assert.ok(root.querySelector('.g6-service-frame'));
  mounted.dispose();assert.equal(root.children.length,0);
});

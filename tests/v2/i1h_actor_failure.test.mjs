import test from 'node:test';
import assert from 'node:assert/strict';
import {installI1Materials} from '../../js/v2/integration/materials.js';
import {setActorLookOverride} from '../../js/gfx/actors/look.js';

test('I1h actor failure is inert, warns once, and can be retried without restoring a stale fallback',async()=>{
  const game={v2:{search:'?v2=1&gfx2=actors'},tier:1,renderer:{}},warnings=[];
  setActorLookOverride({get actors(){throw Error('actor startup unavailable');}});
  let first,second;
  try{
    first=await installI1Materials(game,{warn:(...args)=>{warnings.push(args);throw Error('broken diagnostics');}});
    assert.equal(first.availability,'unavailable');assert.equal(first.library,null);
    assert.equal(game.i1Materials,first);assert.equal(first.snapshot().disposed,false);assert.equal(warnings.length,1);
    setActorLookOverride({actors:true,profile:'T1'});
    second=await installI1Materials(game);
    assert.notEqual(second,first);assert.equal(first.snapshot().disposed,true);assert.equal(second.snapshot().actors,true);
    first.dispose();assert.equal(game.i1Materials,second);
    second.dispose();assert.equal(game.i1Materials,undefined,'retry teardown must not resurrect a failed handle');
  }finally{second?.dispose();first?.dispose();setActorLookOverride(null);}
});

test('I1h actor session abort propagates without an optional warning and clears the rejected session',async()=>{
  const game={v2:{search:'?v2=1&gfx2=actors'},tier:1},warnings=[];
  setActorLookOverride({get actors(){throw Error('i1_session_unavailable');}});
  let handle;
  try{
    await assert.rejects(installI1Materials(game,{warn:(...args)=>warnings.push(args)}),/^Error: i1_session_unavailable$/);
    assert.equal(warnings.length,0);assert.equal(game.i1Materials,undefined);
    setActorLookOverride({actors:true,profile:'T1'});
    handle=await installI1Materials(game);assert.equal(handle.snapshot().disposed,false);assert.equal(game.i1Materials,handle);
  }finally{handle?.dispose();setActorLookOverride(null);}
});

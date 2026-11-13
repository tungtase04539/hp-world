await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {setupView}=await import('../../tools/qa/gfx/diet_lib.mjs');

async function fakeView(t,{aerial=false,settleAfter=3,disabled=false,error=false,absent=false,cap,readyWithPending=false}={}){
  const prior=globalThis.window,events=[],camera={},aerialCamera={},renderer={render(){}},composer={render(){}},render=renderer.render,compose=composer.render;
  let updates=0,nightReads=0,settledAtStep;
  const h={camera,renderer,post:{composer},player:{group:{visible:true}},world:{},weather:{force(){}},setTime(){},camOcclusion(){},traffic:{setEnabled(){}},
    dayNight:{get night(){nightReads++;return .25;}},
    aerial(){h._aerialCam=aerialCamera;},aerialOff(){delete h._aerialCam;},teleport(){events.push('teleport');},
    horizonCity:{get ready(){return readyWithPending||updates>=settleAfter;},update(cam,night,dt){
      events.push('update');updates++;assert.equal(cam,aerial?aerialCamera:camera);assert.equal(night,.25);assert.equal(dt,.5);
    },stats(){return {enabled:!disabled,state:error?'error':updates>=settleAfter?'ready':readyWithPending?'ready-with-errors':'loading',resident:updates>=settleAfter?64:0,pending:updates>=settleAfter?0:2};}},
  };
  if(absent)delete h.horizonCity;
  globalThis.window={__hp:h,__dietQA:{step(){events.push('step');settledAtStep=absent||disabled||error||updates>=settleAfter;
    assert.notEqual(renderer.render,render);assert.notEqual(composer.render,compose);}}};
  t.after(()=>{if(prior===undefined)delete globalThis.window;else globalThis.window=prior;});
  const result=await setupView({evaluate:async(fn,arg)=>{
    if(typeof arg==='number')assert.equal(arg,cap??90000);
    return fn(arg);
  }},{kind:aerial?'aerial':'cam',x:0,z:0},cap===undefined?{}:{horizonTimeoutMs:cap});
  assert.equal(renderer.render,render);assert.equal(composer.render,compose);assert.equal(h.player.group.visible,false);
  assert.equal(events.at(-1),'step');assert.equal(nightReads,absent?0:1);
  return {result,updates,events,settledAtStep};
}

for(const aerial of [false,true])test('V2FIX4 setupView settles horizon on the measured '+(aerial?'aerial':'game')+' camera before stepping',async t=>{
  const {result,updates,settledAtStep}=await fakeView(t,{aerial});
  assert.equal(updates,3);assert.equal(settledAtStep,true);
  assert.deepEqual({...result.horizon,waitMs:0},{settled:true,state:'ready',resident:64,pending:0,waitMs:0});
  assert.ok(result.horizon.waitMs>=40);
});

test('V2FIX4 setupView ready-with-errors still drains pending residency',async t=>{
  const {result,updates}=await fakeView(t,{readyWithPending:true});
  assert.equal(updates,3);assert.equal(result.horizon.settled,true);assert.equal(result.horizon.pending,0);
});

for(const mode of ['disabled','error','absent'])test('V2FIX4 setupView terminates for '+mode,async t=>{
  const {result,updates,settledAtStep}=await fakeView(t,{[mode]:true,settleAfter:100});
  assert.equal(result.horizon.settled,true);assert.equal(updates,mode==='absent'?0:1);assert.equal(settledAtStep,true);
  if(mode==='absent'||mode==='error')assert.equal(result.horizon.state,mode);
});

test('V2FIX4 setupView cap warns and returns unsettled stats without throwing or skipping the step',async t=>{
  const warnings=[];t.mock.method(console,'warn',(...args)=>warnings.push(args));
  const {result,updates,settledAtStep}=await fakeView(t,{settleAfter:100,cap:30});
  assert.equal(result.horizon.settled,false);assert.equal(result.horizon.pending,2);assert.equal(settledAtStep,false);
  assert.ok(updates>=1&&updates<100);assert.ok(result.horizon.waitMs>=30);
  assert.equal(warnings.length,1);assert.match(warnings[0][0],/horizon/i);
});

await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createHost}=await import('../../server/src/game/match4v4/host.js');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<1000&&!fn();i++)await sleep(10);assert.ok(fn(),'worker deadline');}
test('six worker failures in one minute disable the service; restarts have capped exponential backoff',async()=>{
  const pending=[],delays=[];let crashes=0,ready=0;
  const host=createHost({test:true,onBatch(){},onCrash(){crashes++;},onReady(){ready++;},timers:{after(ms,fn){delays.push(ms);pending.push(fn);return ()=>{};}}});
  try{
    for(let i=0;i<6;i++){
      await until(()=>host.live());host.post({type:'crash'});await until(()=>crashes===i+1);
      if(i<5){assert.equal(host.live(),false);pending.shift()();}
    }
    assert.equal(ready,6);assert.equal(host.stats().disabled,true);assert.equal(host.post({type:'input'}),false);
    assert.deepEqual(delays,[1000,2000,4000,8000,8000]);
  }finally{await host.stop();}
});

await import('../net/register.mjs');
if(process.env.SPAWN1_BASE==='1'){const {register}=await import('node:module');register('../../tools/qa/spawn1/base_loader.mjs',import.meta.url);}
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {host}=await import('../../tools/qa/spawn1/arrival_host.mjs');
const {createInstallation}=await import('../../js/nq/glue/install.js');
const NOW=Date.parse('2026-11-20T10:00:00+07:00');
const dialog=h=>h.nodes().find(n=>n.getAttribute?.('aria-labelledby')==='nq-role-title');
for(const role of [null,'guest','alumni'])test('SPAWN1 first campus arrival respects identity '+role,async()=>{
  const h=host({role,at:NOW});let api;
  try{
    api=await createInstallation(h.game,{win:h.win,doc:h.doc,storage:h.storage,now:h.now,THREE:h.THREE,AudioContext:null,search:'?nq2011=1&nq2011sync=0'});await api.ready;
    h.game.place(-228.4,276.4,0);api.tick(NOW);
    assert.equal(!!dialog(h),role===null,'inside arrival opens only an unset identity');
    if(role===null){
      h.click(h.nodes().find(n=>n.getAttribute?.('data-role')==='student'));
      for(const field of ['name','year'])assert.ok(h.nodes().some(n=>n.getAttribute?.('data-field')===field));
      assert.ok(h.nodes().some(n=>n.getAttribute?.('data-outfit')!==null));
      h.click(h.nodes().find(n=>n.getAttribute?.('data-action')==='close'));
      assert.equal(dialog(h),undefined);
      for(let i=0;i<5;i++)api.tick(NOW+i*100);
      h.win.dispatchEvent(new h.win.CustomEvent('hp3d:nq',{detail:{type:'gate_enter'}}));
      assert.equal(dialog(h),undefined,'dismissal does not reopen on a tick or later gate crossing');
    }
  }finally{await api?.dispose();h.restore();}
});
test('SPAWN1 stays silent in the city and still prompts on an ordinary gate entry',async()=>{
  const h=host({role:null,at:NOW});let api;
  try{
    h.game.place(15,80,0);
    api=await createInstallation(h.game,{win:h.win,doc:h.doc,storage:h.storage,now:h.now,THREE:h.THREE,AudioContext:null,search:'?nq2011=1&nq2011sync=0'});await api.ready;
    api.tick(NOW);assert.equal(dialog(h),undefined);
    h.win.dispatchEvent(new h.win.CustomEvent('hp3d:nq',{detail:{type:'gate_enter'}}));assert.ok(dialog(h));
  }finally{await api?.dispose();h.restore();}
});
test('SPAWN1 arrival waits for the real Play screen to finish before opening the dialog',async()=>{
  const h=host({role:null,at:NOW});let api,started=false;
  h.doc.getElementById=id=>id==='titleScreen'?{classList:{contains:key=>key==='hidden'&&started}}:null;
  try{
    h.game.place(-233.2,274,0);
    api=await createInstallation(h.game,{win:h.win,doc:h.doc,storage:h.storage,now:h.now,THREE:h.THREE,AudioContext:null,search:'?nq2011=1&nq2011sync=0'});await api.ready;
    api.tick(NOW);assert.equal(dialog(h),undefined,'the role dialog must not intercept the appearance or Play buttons');
    started=true;api.tick(NOW+100);assert.ok(dialog(h),'the first arrival still prompts after Play');
  }finally{await api?.dispose();h.restore();}
});
test('SPAWN1 arrival waits for another entry dialog without consuming the first-visit prompt',async()=>{
  const {NOTICE_BLOCKERS}=await import('../../js/ui/notice-center.js');
  const h=host({role:null,at:NOW});let api,entryOpen=true;
  const entry={parentNode:h.doc.body,getClientRects:()=>[{}]};
  h.doc.querySelectorAll=selector=>selector===NOTICE_BLOCKERS&&entryOpen?[entry]:[];
  try{
    h.game.place(-233.2,274,0);
    api=await createInstallation(h.game,{win:h.win,doc:h.doc,storage:h.storage,now:h.now,THREE:h.THREE,AudioContext:null,search:'?nq2011=1&nq2011sync=0'});await api.ready;
    api.tick(NOW);assert.equal(dialog(h),undefined,'an existing origin dialog keeps its input and focus');
    entryOpen=false;api.tick(NOW+100);assert.ok(dialog(h),'the role prompt follows the completed entry flow');
  }finally{await api?.dispose();h.restore();}
});
test('SPAWN1 the production campus HUD sampler leaves appearance and Play unobstructed',async()=>{
  const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
  const file=process.env.SPAWN1_BASE==='1'?'../../E/base/js/nq/glue/install.js':'../../js/nq/glue/install.js';
  const source=readFileSync(new URL(file,import.meta.url),'utf8');
  const sample=source.split('\n').find(line=>line.includes('calm?.tick();calmStamp=nowMs;'));assert.ok(sample);
  let calls=0;const ctx={entryReady:false,nowMs:1000,calmStamp:-Infinity,calm:{tick:()=>calls++}};
  runInNewContext(sample,ctx);assert.equal(calls,0,'campus buttons must not cover title-screen appearance controls');
  ctx.entryReady=true;runInNewContext(sample,ctx);assert.equal(calls,1,'campus HUD starts after Play');
  ctx.nowMs+=50;runInNewContext(sample,ctx);assert.equal(calls,1,'the existing 10 Hz budget remains');
});

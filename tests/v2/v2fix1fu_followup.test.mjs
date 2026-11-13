await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFile}=await import('node:fs/promises');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {contentTable}=await import('../../js/shared/ui_text.js');
const {mount}=await import('../../js/phone/origin.js');
const {startFirstHour,onlineOrigin}=await import('../../js/v2/origin.js');
const {v2Binding}=await import('../../js/v2/net_binding.js');
const {scanJsLiterals}=await import('../../tools/check_i18n_js.mjs');

const tables=Object.fromEntries(await Promise.all([
  ['origins','origin/origins'],['economy','economy'],['jobs','jobs'],
].map(async([key,name])=>{
  const path=`content/v2/${name}.json`;
  return [key,contentTable(JSON.parse(await readFile(new URL('../../'+path,import.meta.url),'utf8')),path)];
})));
const unavailable=()=>({origin:null,available:false});
const missing={ok:false,status:404,error:'not_found'};
function gameFor(origin,server=false){
  return {tier:1,v2Origin:origin,v2StoryData:{tables},
    v2:{search:'?v2=1',getV2Enabled:()=>true,solo:()=>null,
      whenV2Ready:async()=>({enabled:true,content:{tables:{}}})},
    net:{online:true,cfg:{v2:server},economyAccountId:()=> 'fixture-account'}};
}

test('V2FIX1FU a server that disables quest3 never probes its unsupported origin route',async t=>{
  const previous=globalThis.fetch;let requests=0;
  globalThis.fetch=async()=>{requests++;throw Error('unsupported_route_was_probed');};
  t.after(()=>{globalThis.fetch=previous;});
  await withTestDOM(async()=>{
    const game=gameFor(null,true);game.net.quest3={enabled:()=>false};
    const origin=await onlineOrigin(game);
    assert.equal(origin.state()?.available,false);
    assert.equal(origin.state()?.reason,'server_origin_unavailable');
    for(let i=0;i<2;i++)assert.deepEqual(await origin.refresh(),{ok:true,data:origin.state()});
    assert.equal((await startFirstHour(game,{v2:true,online:true,origin})).step,'none');
    // An explicit enabled declaration, and older hosts without this capability
    // accessor, must still expose the ordinary origin client.
    for(const quest3 of [{enabled:()=>true},undefined]){
      game.net.quest3=quest3;
      assert.equal(typeof (await onlineOrigin(game)).choose,'function');
    }
  });
  assert.equal(requests,0);
});

test('V2FIX1FU first-hour entry never re-probes a settled unavailable origin',async()=>{
  let reads=0,pickers=0;
  const origin={state:unavailable,async refresh(){reads++;return missing;}};
  for(let i=0;i<2;i++){
    const flow=await startFirstHour({}, {v2:true,online:true,origin,showPicker(){pickers++;}});
    assert.equal(flow.step,'none');flow.destroy();
  }
  assert.equal(reads,0,'a known unavailable route must not issue another GET');
  assert.equal(pickers,0);
});

test('V2FIX1FU an unknown origin is read once, then a 404 settles subsequent first-hour entries',async()=>{
  let state=null,reads=0;
  const origin={state:()=>state,async refresh(){reads++;state=unavailable();return missing;}};
  for(let i=0;i<2;i++)assert.equal((await startFirstHour({}, {v2:true,online:true,origin})).step,'none');
  assert.equal(reads,1);
});

for(const server of [false,true])for(const lang of ['vi','en']){
  test(`V2FIX1FU ${server?'server':'device'} origin stays settled unavailable in ${lang} across phone reopen`,async()=>{
    await withTestDOM(async({host})=>{
      let reads=0;
      const origin={current:()=>true,state:unavailable,async refresh(){reads++;return missing;}};
      const game=gameFor(origin,server);
      assert.equal(v2Binding(game).kind,server?'server':'device');
      for(let i=0;i<2;i++){
        const stop=mount(host,{game,lang});
        try{
          await stop.ready;
          assert.equal(reads,0,'opening an unavailable origin must not probe its route');
          assert.equal(host.querySelector('.i1-phone').dataset.available,'false');
          assert.ok(host.querySelector('[data-component="EmptyState"]'));
          assert.equal(host.querySelector('[data-component="LockedNote"]'),null);
          assert.equal(host.querySelector('[data-component="ErrorChip"]'),null);
          assert.equal(host.querySelector('[data-component="SkeletonRows"]'),null);
          assert.equal(host.querySelector('[data-action="retry"]'),null);
          assert.match(host.textContent,lang==='en'?/Feature unavailable/:/Tính năng chưa mở/);
          assert.match(host.textContent,lang==='en'?/This feature is not available in this session\./:/Tính năng này chưa mở trong phiên chơi này\./);
          assert.doesNotMatch(host.textContent,/\p{Extended_Pictographic}/u);
        }finally{stop();}
      }
    });
  });
}

test('V2FIX1FU an initial phone origin 404 settles to EmptyState and is not fetched on reopen',async()=>{
  await withTestDOM(async({host})=>{
    let state=null,reads=0;
    const origin={current:()=>true,state:()=>state,async refresh(){reads++;state=unavailable();return missing;}};
    const game=gameFor(origin,true);
    for(let i=0;i<2;i++){
      const stop=mount(host,{game,lang:'en'});
      try{await stop.ready;assert.ok(host.querySelector('[data-component="EmptyState"]'));}
      finally{stop();}
    }
    assert.equal(reads,1);
  });
});

test('V2FIX1FU unknown and transient first-hour state still refreshes and retries',async()=>{
  let state=null,reads=0,pickers=0;
  const origin={state:()=>state,async refresh(){reads++;if(reads===1)return {ok:false,status:503};state={origin:null};return {ok:true,data:state};}};
  const deps={v2:true,online:true,origin,showPicker(){pickers++;}};
  await assert.rejects(startFirstHour({},deps),/origin_state_unavailable/);
  const flow=await startFirstHour({},deps);
  assert.equal(flow.step,'picker');assert.equal(reads,2);assert.equal(pickers,1);flow.destroy();
});

test('V2FIX1FU unavailable copy remains recognised as paired text by the shipped scanner',async()=>{
  const file='js/v2/phone/lifecycle.js';
  const source=await readFile(new URL('../../'+file,import.meta.url),'utf8');
  const findings=scanJsLiterals(source,{file});
  assert.deepEqual(findings.filter(row=>/Tính năng (?:chưa mở|này chưa mở)/.test(row.literal)),[]);
});

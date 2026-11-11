// Controlled async/state rows only. Geometry comes from the real UI/kit/cascade.
export async function initializeHarness() {
  const [{createI1Content},{createI1dFixture,memoryStorage},{mount}]=await Promise.all([
    import('/js/v2/integration/ports.js'),import('/tools/qa/i1d_fixtures.mjs'),import('/js/phone/origin.js'),
  ]);
  const prepared=await createI1Content().preflight();
  const fixture=await createI1dFixture({prepared,storage:memoryStorage(),nativeAlbum:true});
  const original=fixture.game.v2.solo,real=original('origin');
  const seed=structuredClone(fixture.solo.store.get('i1d.quest'));
  const host=document.querySelector('.v2-origin-layer');
  const outside=document.createElement('button');outside.id='nxjc-outside';outside.textContent='QA focus return';
  outside.style.cssText='position:fixed;left:0;top:0;z-index:1199;min-width:44px;min-height:44px';
  document.body.prepend(outside);
  let stop,mode='real',pending,resolve,reject;
  const state={calls:[],chosen:[],mode};
  const facade={...real,choose(id){
    state.calls.push(id);
    if(mode==='real')return real.choose(id);
    return pending.then(result=>mode==='hold-success'?real.choose(id):result);
  }};
  fixture.game.v2.solo=name=>name==='origin'?facade:original(name);
  async function open({legacy=false,lang='vi',chooseMode='real',callback=false,stored=null}={}){
    stop?.();host.replaceChildren();fixture.solo.store.set('i1d.quest',structuredClone(seed));
    state.calls=[];state.chosen=[];mode=chooseMode;state.mode=mode;
    pending=new Promise((yes,no)=>{resolve=yes;reject=no;});
    // Deferred promises only acquire rejection handlers when choose is invoked.
    pending.catch(()=>{});
    if(stored)real.choose(stored);
    outside.focus();
    stop=mount(host,{game:fixture.game,solo:true,lang},{legacy,preloaded:true,
      ...(callback?{onChosen:(data,result)=>state.chosen.push({origin:data.origin,conflict:!!result.conflict})}:{})});
    await stop.ready;await document.fonts.ready;
  }
  window.nxjc={state,tier:fixture.game.tier,open,close:()=>stop?.(),resolve:result=>resolve(result),reject:()=>reject(Error('controlled origin rejection')),
    setReal:()=>{mode='real';state.mode=mode;},
    conflict(id){const result=real.choose(id);resolve({...result,conflict:true});},
    snapshot:()=>({calls:[...state.calls],chosen:[...state.chosen],origin:real.state(),active:document.activeElement?.dataset.originFocus||document.activeElement?.id||document.activeElement?.tagName,
      html:host.innerHTML,readyCalls:fixture.readyCalls}),
    dispose(){stop?.();fixture.game.v2.solo=original;fixture.dispose();},
  };
  await open();
}

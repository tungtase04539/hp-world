await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {makeDocument,makeStorage}=await import('../net/dom_stub.mjs');
const {host}=await import('./fixtures/nq01/rooms.test.mjs');
const {createCalmHud,campusText}=await import('../../js/nq/ui/calm.js');
const {installCalmHud}=await import('../../js/nq/ui/install-calm.js');
const {walkingSurfaces}=await import('../../js/nq/ui/calm-state.js');
const {installNoticeBridge}=await import('../../js/nq/ui/notices.js');
const {createNqInterior}=await import('../../js/nq/interior/controller.js');
const {ROOM_LOADERS}=await import('../../js/nq/rooms/registry.js');
const {loadCampusRoom}=await import('../../js/nq/rooms/campus.js');
const {CAMPUS_ENTRIES}=await import('../../js/nq/world/interactions.js');

function environment({pc=false,lang='vi',storage=makeStorage()}={}){
  const h=host(),doc=makeDocument(),win=new EventTarget();
  doc.head=doc.createElement('head');doc.documentElement.lang=lang;doc.body.dataset.hudLayout=pc?'pc':'phone';
  win.CustomEvent=CustomEvent;win.matchMedia=()=>h.media;
  win.KeyboardEvent=class extends Event{constructor(type,props){super(type,{cancelable:true});Object.assign(this,props);}};
  const create=doc.createElement;
  doc.createElement=tag=>{const el=create(tag);el.focus=()=>doc.activeElement=el;el.style.setProperty=(k,v)=>el.style[k]=v;Object.defineProperty(el,'isConnected',{get:()=>doc.body.contains(el)});return el;};
  const one=key=>doc.body.descendants().find(n=>Object.hasOwn(n.dataset,key));
  const game=h.game;game.pState.mounted=false;game.cam={yaw:1.23};
  game.place=(x,z,yaw)=>{Object.assign(game.pState.pos,{x,y:2,z});game.pState.yaw=yaw;};
  return {h,doc,win,game,one,storage,lang:()=>doc.documentElement.lang};
}
function hudFixture(options={}){
  const f=environment(options);let indoor=false,inside=true,leaves=0;
  const hud=createCalmHud({...f,inside:()=>inside,indoor:()=>indoor,leave:options.leave??(()=>{leaves++;indoor=false;return true;}),
    rows:()=>({}),context:()=>[{id:'door',d:0,label:campusText('context',f.lang()),run(){}}],closePeers(){},details:()=>[],roomRows:()=>[]});
  return {...f,hud,get leaves(){return leaves;},set indoor(v){indoor=v;},set inside(v){inside=v;}};
}

test('EXITBTN1 room exit is always labelled for phone/PC and VI/EN, independent of proximity',async()=>{
  for(const pc of [false,true])for(const lang of ['vi','en']){
    const f=hudFixture({pc,lang});f.hud.tick();
    const exit=f.one('nqExit');assert.ok(exit,'a dedicated calm-HUD room exit must exist');assert.equal(exit.hidden,true);
    f.indoor=true;f.hud.tick();assert.equal(exit.hidden,false);
    assert.equal(exit.textContent,(pc?'Esc · ':'')+(lang==='vi'?'Rời phòng':'Leave room'));
    assert.equal(exit.getAttribute('aria-keyshortcuts'),'Escape');assert.equal(exit.children[0].getAttribute('aria-hidden'),'true');
    f.doc.documentElement.lang=lang==='vi'?'en':'vi';f.hud.tick();assert.equal(exit.textContent,(pc?'Esc · ':'')+(lang==='vi'?'Leave room':'Rời phòng'));
    await exit.onclick();assert.equal(f.leaves,1);assert.equal(exit.hidden,true);f.hud.dispose();assert.equal(f.one('nqExit'),undefined);
  }
});

test('EXITBTN1 modal ownership hides exit, blocks stale taps, and restores it after close',async()=>{
  const f=hudFixture();f.indoor=true;f.hud.tick();const exit=f.one('nqExit');assert.ok(exit);
  for(const kind of ['board','class-photo','timeline','drum','teacher','reader','wall','identity','keepsake','classroom-note']){
    const modal=f.doc.createElement('section');modal.dataset.activity=kind;f.doc.body.append(modal);
    f.doc.querySelectorAll=s=>s.includes('[role="dialog"][aria-modal="true"]')?[modal]:[];
    await exit.onclick();assert.equal(f.leaves,0,'a modal opening before the next HUD tick owns the tap');
    f.hud.tick();assert.equal(exit.hidden,true,kind);assert.equal(f.one('nqContext').hidden,true);
    modal.hidden=true;f.hud.tick();assert.equal(exit.hidden,false,kind);modal.remove();
  }
  f.doc.querySelectorAll=()=>[];f.hud.open();f.hud.tick();assert.equal(exit.hidden,true);f.hud.close();f.hud.tick();assert.equal(exit.hidden,false);
  f.inside=false;f.hud.tick();assert.equal(exit.hidden,true);f.hud.dispose();
});

test('EXITBTN1 repeated taps join one transition and release the control afterwards',async()=>{
  let resolve,calls=0;const f=hudFixture({leave:()=>{calls++;return new Promise(r=>resolve=r);}});
  f.indoor=true;f.hud.tick();const exit=f.one('nqExit');assert.ok(exit);
  const first=exit.onclick();assert.equal(exit.disabled,true);assert.equal(await exit.onclick(),false);assert.equal(calls,1);
  resolve(true);await first;assert.equal(exit.disabled,false);f.hud.dispose();
});

test('EXITBTN1 first-entry hint uses the notice bridge once per device, waits for modals, and survives storage denial',()=>{
  for(const pc of [false,true])for(const lang of ['vi','en']){
    const storage=makeStorage(),notices=[];
    for(let visit=0;visit<2;visit++){
      const f=hudFixture({pc,lang,storage}),off=installNoticeBridge({win:f.win,queue:{push:n=>notices.push(n.render())},inside:()=>true,flush(){}});
      const modal=f.doc.createElement('section');f.doc.querySelectorAll=s=>s.includes('[role="dialog"][aria-modal="true"]')?[modal]:[];
      f.hud.tick();f.indoor=true;f.hud.tick();assert.equal(notices.length,visit?1:0);
      modal.hidden=true;f.hud.tick();f.hud.tick();f.indoor=false;f.hud.tick();f.indoor=true;f.hud.tick();
      assert.equal(notices.length,1);off();f.hud.dispose();
    }
    assert.equal(notices[0],lang==='vi'?(pc?'Bấm Esc hoặc Rời phòng để ra ngoài':'Bấm Rời phòng để ra ngoài'):(pc?'Press Esc or Leave room to go outside':'Tap Leave room to go outside'));
  }
  const f=hudFixture({storage:{getItem(){throw Error('denied');},setItem(){throw Error('denied');}}});let hints=0;
  f.win.addEventListener('hp:nq-notice',()=>hints++);f.indoor=true;f.hud.tick();f.hud.tick();assert.equal(hints,1);f.hud.dispose();
});

test('EXITBTN1 budgets count the persistent exit and retain city/blocked budgets',()=>{
  for(const phone of [true,false])for(const first of [true,false])for(const context of [true,false]){
    const room=walkingSurfaces({phone,first,context,notice:true,indoor:true});
    assert.ok(room.targets.includes('exit-room'));assert.ok(room.targets.length<=(phone?7:6));
    assert.equal(walkingSurfaces({phone,first,context,indoor:false}).targets.includes('exit-room'),false);
    assert.deepEqual(walkingSurfaces({phone,indoor:true,blocked:true}),{targets:[],groups:[],text:[]});
  }
});

test('EXITBTN1 live calm wiring leaves every campus entry and legacy cell through the controller, restoring its door and camera',async()=>{
  const f=environment(),live=new Map(),rooms={live,async loadRoom(id){return ROOM_LOADERS[id]();}};
  const controller=createNqInterior(f.game,{...f.h.options,doc:f.doc,win:f.win,loadRoom:(id,entry)=>entry?loadCampusRoom(entry,{rooms,tier:1}):ROOM_LOADERS[id]()});
  const noop={close(){},stop(){},closeTop(){}};
  const hud=installCalmHud({...f,controller,hooks:{on:()=>()=>{}},view:noop,picker:noop,talk:noop,boardUI:noop,wallUI:noop,keepsake:noop,drum:noop,classPhoto:noop,yardActs:{state:()=>({})},ceremonyState:()=>({phase:'gather'})});
  try{
    const entries=[...CAMPUS_ENTRIES,...Object.keys(ROOM_LOADERS).map(cell=>({id:cell,cell,legacy:true}))];
    assert.equal(CAMPUS_ENTRIES.length,47);
    for(const [index,entry] of entries.entries()){
      const exit={x:100+index,z:200+index,y:6.58,yaw:72},yaw=f.game.cam.yaw;
      assert.equal(await controller.enter(entry.cell,{...(!entry.legacy?{room:entry}:{}),exit}),true,entry.id);
      hud.tick();const button=f.one('nqExit');assert.ok(button,'dedicated exit on '+entry.id);assert.equal(button.hidden,false,entry.id);
      assert.equal(await button.onclick(),true,entry.id);assert.equal(controller.active,false);
      assert.deepEqual(f.game.pState.pos,{x:exit.x,y:exit.y,z:exit.z});assert.equal(f.game.cam.yaw,yaw);assert.equal(button.hidden,true);
    }
    // Compare the controller's observable transition/teardown path for real Escape and the wired click.
    const paths=[];
    for(const method of ['click','Escape']){
      assert.equal(await controller.enter('nq_lop_hoc',{exit:{x:123,z:456,y:6.58,yaw:90}}),true);hud.tick();f.h.calls.length=0;
      if(method==='click')await f.one('nqExit').onclick();
      else{f.win.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));await new Promise(resolve=>setImmediate(resolve));assert.equal(controller.active,false,'Escape itself must leave');}
      paths.push({calls:f.h.calls.filter(v=>v!=='release'),pos:{...f.game.pState.pos},yaw:f.game.cam.yaw,active:controller.active});
    }
    assert.deepEqual(paths[0],paths[1]);assert.ok(paths[0].calls.includes('adopt(null)'));
  }finally{hud.dispose();await controller.dispose();}
});

test('EXITBTN1 activity close labels are explicit in both languages',()=>{
  for(const [file,key] of [['board_templates','ui.close'],['classphoto','labels.close'],['timeline','labels.close'],['drum','close'],['teachers','ui.close'],['wall_seed','ui.close'],['roles','picker.close'],['integration','close'],['keepsake','labels.close'],['rooms/lop_hoc','strings.close'],['calm_hud','close']]){
    const content=JSON.parse(readFileSync(new URL('../../content/nq/'+file+'.json',import.meta.url),'utf8'));
    const pair=key.split('.').reduce((v,k)=>v[k],content);assert.equal(pair.vi,'Đóng',file);assert.equal(pair.en,'Close',file);
  }
});

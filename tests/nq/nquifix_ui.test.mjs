await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const {host, descend, fixtureRooms} = await import('./fixtures/nq01/rooms.test.mjs');
const {createInteriorCamera} = await import('../../js/nq/interior/camera.js');
const {createNqInterior} = await import('../../js/nq/interior/controller.js');
const {mountPanel} = await import('../../js/nq/interior/panel.js');
const {createNqView} = await import('../../js/nq/glue/view.js');
const {CELL_IDS, L} = await import('../../js/nq/contract.js');
const {contentTable, contentText} = await import('../../js/shared/ui_text.js');
const uiFit = await import('../../tools/qa/nq/ui_fit.mjs');
const read = file => JSON.parse(fs.readFileSync(new URL('../../'+file, import.meta.url), 'utf8'));
const strings = read('content/nq/interior.json');
const cells = Object.fromEntries(Object.values(CELL_IDS).map(id=>[id,read('content/nq/rooms/'+id.slice(3)+'.json')]));
const find = (root, cls) => descend(root).find(el=>el.className.split(/\s+/).includes(cls));
const box = (rects, height) => new THREE.Box3(new THREE.Vector3(Math.min(...rects.map(r=>r.x)),0,Math.min(...rects.map(r=>r.z))),new THREE.Vector3(Math.max(...rects.map(r=>r.x+r.w)),height,Math.max(...rects.map(r=>r.z+r.d))));
const corners = bounds => Array.from({length:8},(_,i)=>new THREE.Vector3(i&1?bounds.max.x:bounds.min.x,i&2?bounds.max.y:bounds.min.y,i&4?bounds.max.z:bounds.min.z));
function assertFits(camera,bounds,insets) {
  for(const p of corners(bounds)) {
    const q=p.clone().project(camera),x=(q.x+1)*insets.width/2,y=(1-q.y)*insets.height/2;
    assert.ok(q.z>=-1&&q.z<=1, 'depth '+q.z);
    assert.ok(x>=insets.left-1e-6&&x<=insets.width-insets.right+1e-6,`horizontal corner ${x}`);
    assert.ok(y>=insets.top-1e-6&&y<=insets.height-insets.bottom+1e-6,`vertical corner ${y}`);
  }
}
function assertCentred(camera,bounds,insets) {
  const projected=corners(bounds).map(p=>p.project(camera));
  const x=(Math.min(...projected.map(p=>p.x))+Math.max(...projected.map(p=>p.x))+2)*insets.width/4;
  const y=(2-Math.min(...projected.map(p=>p.y))-Math.max(...projected.map(p=>p.y)))*insets.height/4;
  assert.ok(Math.abs(x-(insets.left+insets.width-insets.right)/2)<1e-5,`union centre x ${x}`);
  assert.ok(Math.abs(y-(insets.top+insets.height-insets.bottom)/2)<1e-5,`union centre y ${y}`);
}
function playerUnion(focus,p) {
  return focus.clone().union(new THREE.Box3(new THREE.Vector3(p.x-1.5,p.y??0,p.z-1.5),new THREE.Vector3(p.x+1.5,(p.y??0)+2,p.z+1.5)));
}
const settle=h=>{for(let i=0;i<360;i++){h.advance(1000/60);h.render();}};
for(const [width,height] of [[375,812],[390,844]]) test('NQUIFIXFFUFU rejects caption/touch collisions outside the focus '+width+'x'+height,()=>{
  assert.equal(typeof uiFit.layoutVerdict,'function','ui_fit must check caption against touch buttons');
  const focus={left:12,right:width-12,top:224,bottom:320};
  const caption={selector:'[data-nq-caption]',left:12,right:width-178,top:height-173,bottom:height-100};
  // Native portrait jump-button coordinates, including its leftward offset.
  const button={selector:'#touchControls button#btnJumpT',left:width-170,right:width-122,top:height-120,bottom:height-72};
  const options={requireCaptionTouch:true};
  assert.deepEqual(uiFit.layoutVerdict(focus,[caption,button],options),{overlaps:[],captionTouchOk:true});
  const collision={...caption,right:width-116};
  const failed=uiFit.layoutVerdict(focus,[collision,button],options);
  assert.equal(failed.overlaps.length,1,'a clear focus must not hide a caption/button collision');
  assert.equal(failed.overlaps[0].selector,caption.selector);
  assert.equal(failed.overlaps[0].against,button.selector);
  assert.deepEqual(uiFit.layoutVerdict(focus,[{...caption,right:button.left},button],options).overlaps,[],'touching edges do not overlap');
  assert.equal(uiFit.layoutVerdict(focus,[caption],options).captionTouchOk,false,'missing touch controls must not pass');
  assert.equal(uiFit.layoutVerdict(focus,[button],options).captionTouchOk,false,'missing caption must not pass');
  assert.equal(uiFit.layoutVerdict(focus,[{...button,top:250,bottom:294}]).overlaps.length,1,'retain focus/HUD checks');
});
test('NQUIFIXFFUFU 390px native acceptance requests DPR3 independently of quality tier',()=>{
  const variants=uiFit.VARIANTS.filter(v=>v.viewport.width===390&&v.viewport.height===844);
  assert.deepEqual(variants.map(v=>v.tier),[1,3]);
  assert.ok(variants.every(v=>v.deviceScaleFactor===3),'both 390px tiers need an actual DPR3 frame');
});
test('NQUIFIXFFUFU rejects the sticky submit pill notching the preview card',()=>{
  assert.equal(typeof uiFit.layoutVerdict,'function');
  const focus={left:16,right:374,top:16,bottom:828};
  const preview={left:33,right:357,top:670,bottom:774};
  const submit={left:33,right:162.75,top:767,bottom:811};
  const failed=uiFit.layoutVerdict(focus,[],{board:{preview,submit}});
  assert.equal(failed.overlaps.length,1,'reject the measured 7px preview/pill intersection');
  assert.equal(failed.overlaps[0].selector,'.nqBoardSubmit');
  assert.equal(failed.overlaps[0].against,'.nqBoardPreview');
  assert.deepEqual(uiFit.layoutVerdict(focus,[],{board:{preview,submit:{...submit,top:786,bottom:830}}}).overlaps,[]);
});
test('NQUIFIXFFU threshold walk damps fov monotonically with at most three degrees per frame',()=>{
  const cell=cells.nq_hoi_truong,focus=box(cell.rects.filter(r=>['stage_platform','backdrop'].includes(r.prop)),5);
  const p={x:8.01,z:6,y:0},insets={width:375,height:812,top:98,bottom:64,left:0,right:0};
  const a=createInteriorCamera(),opts={portrait:true,aspect:375/812,insets,dt:1/60};
  try {
    a.follow(p,cell,opts);let previous=a.camera.fov;
    for(let i=0;i<180;i++) {
      // Cross the 4m admission boundary, walk a little farther, then stop.
      p.x=7.99-Math.min(i,14)*.005;opts.focus=focus;a.follow(p,cell,opts);
      const delta=a.camera.fov-previous;
      assert.ok(delta>=-1e-8,'fov reversed at '+i);assert.ok(delta<=3,'fov jumped '+delta+' at '+i);previous=a.camera.fov;
    }
    assert.ok(previous>46,'the walk must exercise an actual fov transition');
  }finally{a.dispose();}
});
test('NQUIFIXFFU camera damping agrees at 10/30/60/120Hz and snaps after sitting or changing rooms',()=>{
  const cell=cells.nq_hoi_truong,p={x:7.9,z:6,y:0},focus=box(cell.rects.filter(r=>['stage_platform','backdrop'].includes(r.prop)),5);
  const opts={portrait:true,aspect:375/812,insets:{width:375,height:812,top:98,bottom:64,left:0,right:0},focus};
  const cameras=[10,30,60,120].map(hz=>{const a=createInteriorCamera();a.follow(p,cell,{...opts,focus:null,dt:1/hz});for(let i=0;i<hz/2;i++)a.follow(p,cell,{...opts,dt:1/hz});return a;});
  try {
    const fitted=createInteriorCamera();try{fitted.follow(p,cell,opts);assert.ok(Math.abs(cameras[0].camera.fov-(43+(fitted.camera.fov-43)*(1-Math.exp(-2))))<1e-9);}finally{fitted.dispose();}
    for(const a of cameras.slice(1)) {assert.ok(Math.abs(a.camera.fov-cameras[0].camera.fov)<1e-9);assert.ok(a.camera.position.distanceTo(cameras[0].camera.position)<1e-9);}
    const a=cameras[0],other=cells.nq_lop_hoc,q={x:3,z:3,y:0,yaw:90},staticFit=createInteriorCamera();
    try {
      a.follow(q,other,{dt:1/60});staticFit.follow(q,other);
      assert.ok(a.camera.position.distanceTo(staticFit.camera.position)<1e-9);assert.equal(a.camera.fov,43);
      a.seated(q);assert.equal(a.camera.fov,55);assert.deepEqual(a.camera.position.toArray(),[3,1.15,3]);
      a.follow(q,other,{dt:1/60});assert.ok(a.camera.position.distanceTo(staticFit.camera.position)<1e-9);assert.equal(a.camera.fov,43);
    }finally{staticFit.dispose();}
  }finally{for(const a of cameras)a.dispose();}
});
test('NQUIFIXFFU controller uses elapsed camera time even when walking steps are capped at 50ms',async()=>{
  const h=host(),{rooms}=fixtureRooms(cells),c=createNqInterior(h.game,{...h.options,rooms,strings});
  h.renderer.getSize=size=>size.set(390,844);
  const cell=cells.nq_hoi_truong,p=cell.pointsOut.find(p=>p.id==='watch_show'),a=createInteriorCamera();
  try {
    assert.equal(await c.enter(cell.id),true);h.render();assert.equal(c.setPosition(p),true);
    for(let i=0;i<5;i++){h.advance(100);h.render();}
    a.follow(p,cell,{portrait:true,aspect:390/844,insets:{width:390,height:844},focus:box(cell.rects.filter(r=>['stage_platform','backdrop'].includes(r.prop)),5)});
    const expected=43+(a.camera.fov-43)*(1-Math.exp(-2));
    assert.ok(Math.abs(h.renders.at(-1).camera.fov-expected)<1e-8);
  }finally{a.dispose();await c.dispose();}
});
for(const [width,height] of [[375,812],[390,844],[430,932]]) for(const [id,point,key,h] of [
  ['nq_lop_hoc','write_board','blackboard',2.6],['nq_truyen_thong','view_01','panel_north',3],['nq_hoi_truong','watch_show','stage',5]
]) test('NQUIFIXFFU portrait union is centred between actual chips '+id+' '+width+'x'+height,()=>{
  const cell=cells[id],p=cell.pointsOut.find(p=>p.id===point),focus=box(cell.rects.filter(r=>key==='stage'?['stage_platform','backdrop'].includes(r.prop):(r.key??r.prop)===key),h);
  const insets={width,height,top:98,bottom:64,left:0,right:0},a=createInteriorCamera();
  try {
    a.follow(p,cell,{portrait:true,aspect:width/height,insets,focus});const union=playerUnion(focus,p);
    assertFits(a.camera,union,insets);assertCentred(a.camera,union,insets);assert.ok(a.camera.fov<65);
    if(id!=='nq_truyen_thong'){
      const direction=a.camera.getWorldDirection(new THREE.Vector3());
      assert.ok(Math.abs(Math.atan2(-direction.x,-direction.z)*180/Math.PI-35)<1e-8,'keep board and stage lettering at the original azimuth');
    }
    const room=new THREE.Box3(new THREE.Vector3(0,0,0),new THREE.Vector3(cell.W,cell.H,cell.D));
    const roomTop=Math.min(...corners(room).map(p=>(1-p.project(a.camera).y)*height/2));
    assert.ok(roomTop-insets.top<.2*(height-insets.top-insets.bottom),'empty band above room '+(roomTop-insets.top));
  }finally{a.dispose();}
});
test('NQUIFIXFFU focus holds while turning in the 120 to 135 degree band and walking in the 4 to 4.6m band',async()=>{
  const h=host(),cell=structuredClone(cells.nq_lop_hoc);cell.rects=cell.rects.filter(r=>r.key==='blackboard');cell.seats=[];
  h.renderer.getSize=size=>size.set(390,844);
  const {rooms}=fixtureRooms({[cell.id]:cell}),c=createNqInterior(h.game,{...h.options,rooms,strings});
  const at=(distance,angle)=>{assert.equal(c.setPosition({x:4.5,z:.25+distance,yaw:180+angle}),true);settle(h);return h.renders.at(-1).camera.view?.enabled??false;};
  try {
    assert.equal(await c.enter(cell.id),true);h.render();
    assert.equal(at(3.99,119),true,'pick inside 4m / 120 degrees');
    for(const angle of [121,119,134,121,119])assert.equal(at(4.2,angle),true,'retain while turning '+angle);
    assert.equal(at(4.59,134),true,'retain just inside drop range');
    assert.equal(at(4.61,134),false,'drop beyond 4.6m');
    assert.equal(at(4.01,0),false,'do not reacquire outside 4m');
    assert.equal(at(4,120),true,'inclusive admission boundaries');
    assert.equal(at(4.2,136),false,'drop beyond 135 degrees');
  }finally{await c.dispose();}
});
for(const id of Object.values(CELL_IDS)) test('NQUIFIX title '+id+' uses the room title on entry and change',async()=>{
  const h=host(),{rooms}=fixtureRooms(cells),c=createNqInterior(h.game,{...h.options,rooms,strings});
  try {
    assert.equal(await c.enter(id),true);
    const title=L(cells[id].label??cells[id].strings.title);
    assert.notEqual(title,L(strings.goTo));assert.equal(find(h.body,'nqTitle').textContent,title);
    await c.changeCell(id===CELL_IDS.HANH_LANG?CELL_IDS.LOP_HOC:CELL_IDS.HANH_LANG);
    assert.equal(await c.changeCell(id),true);assert.equal(find(h.body,'nqTitle').textContent,title);
  }finally{await c.dispose();}
});
for(const [id,point,width,height,key,h] of [
  [CELL_IDS.LOP_HOC,'write_board',390,844,'blackboard',2.6],
  [CELL_IDS.TRUYEN_THONG,'view_01',1280,720,'panel_north',3],
  [CELL_IDS.HOI_TRUONG,'watch_show',932,430,'stage',5]
]) test('NQUIFIX fit '+id+' '+width+'x'+height+' keeps all focus and player corners outside HUD insets',()=>{
  const cell=cells[id],player=cell.pointsOut.find(p=>p.id===point),rects=cell.rects.filter(r=>key==='stage'?['stage_platform','backdrop'].includes(r.prop):(r.key??r.prop)===key);
  const focus=box(rects,h),insets={width,height,top:96,bottom:height>width?210:80,left:height>width?12:180,right:12},a=createInteriorCamera();
  a.follow(player,cell,{portrait:height>width,aspect:width/height,insets,focus});
  assert.equal(a.camera.aspect,width/height);
  assertFits(a.camera,focus,insets);
  assertFits(a.camera,new THREE.Box3(new THREE.Vector3(player.x-1.5,player.y??0,player.z-1.5),new THREE.Vector3(player.x+1.5,(player.y??0)+2,player.z+1.5)),insets);
  assert.ok(a.camera.fov<=65);assert.ok(a.camera.fov>=43);a.dispose();
});
test('NQUIFIX entry preserves BASE target, distance, orbit and 43 degree fov',()=>{
  const cell=cells.nq_lop_hoc,p=cell.pointsOut.find(p=>p.act==='cell_link'),a=createInteriorCamera();
  for(const portrait of [false,true]) {
    a.follow(p,cell,{portrait,aspect:portrait?.46:16/9});
    const target=new THREE.Vector3(Math.max(1.5,Math.min(cell.W-1.5,p.x)),1,Math.max(1.5,Math.min(cell.D-1.5,p.z))),offset=a.camera.position.clone().sub(target);
    assert.ok(Math.abs(offset.length()-1.15*Math.max(cell.W,cell.D)*(portrait?1.2:1))<1e-8);
    assert.ok(Math.abs(Math.asin(offset.y/offset.length())*180/Math.PI-42)<1e-8);assert.equal(a.camera.fov,43);
  }a.dispose();
});
test('NQUIFIX seated eye and orientation stay unchanged and clear the HUD view offset',()=>{
  const a=createInteriorCamera(),p={x:4,z:3,y:.48,yaw:90};
  a.follow(p,cells.nq_lop_hoc,{aspect:.46,insets:{width:390,height:844,top:100,bottom:180,left:0,right:0},focus:box(cells.nq_lop_hoc.rects.filter(r=>r.key==='blackboard'),2.6)});
  a.seated(p);assert.equal(a.camera.fov,55);assert.deepEqual(a.camera.position.toArray(),[4,1.63,3]);assert.ok(!a.camera.view?.enabled);
  assert.ok(a.camera.getWorldDirection(new THREE.Vector3()).distanceTo(new THREE.Vector3(1,0,0))<1e-8);a.dispose();
});
test('NQUIFIX touch text flips live without keyboard prefixes and restores desktop bytes',()=>{
  const h=host(),p=mountPanel({...h.options,strings,title:cells.nq_lop_hoc.label,onKey(){},onAction(){},onLeave(){}});
  try {
    const copy=contentTable(strings,'content/nq/interior.json');
    p.setActions([{id:'a',text:L(strings.sit),uiText:contentText(copy,'sit')},{id:'b',text:L(strings.stand),uiText:contentText(copy,'stand')}]);
    assert.equal(find(p.el,'nqPrimary').textContent,'E · '+L(strings.sit));
    h.win.dispatchEvent({type:'pointerdown',pointerType:'touch'});
    assert.equal(find(p.el,'nqHelp').textContent,strings.helpTouch?.vi);
    assert.equal(find(p.el,'nqPrimary').textContent,L(strings.sit));
    assert.equal(find(p.el,'nqAction').textContent,L(strings.stand));
    h.media.matches=false;h.media.dispatchEvent({type:'change'});
    assert.equal(find(p.el,'nqHelp').textContent,strings.help.vi);assert.equal(find(p.el,'nqPrimary').textContent,'E · '+L(strings.sit));
  }finally{p.dispose();}
});
function viewHost(size) {
  const h=host();Object.assign(h.win,size);let modal=false;
  const query=h.doc.querySelector;h.doc.querySelector=s=>s.includes('aria-modal')?(modal?{}:null):query(s);
  const v=createNqView({doc:h.doc,win:h.win,content:contentTable(read('content/nq/integration.json'),'content/nq/integration.json'),interior:contentTable(strings,'content/nq/interior.json'),captions:{ceremony:{}},lang:()=> 'vi',onRole(){},onTasks(){},onUniform(){}});
  return {...h,v,modal:on=>{modal=on;},controls:()=>descend(h.body).find(el=>el.dataset.nqControls)};
}
test('NQUIFIX chips hide while an interior or modal dialog is active',()=>{
  const h=viewHost({innerWidth:390,innerHeight:844});
  try {
    h.v.showControls(true,true);assert.ok(!h.controls()||h.controls().hidden);
    h.v.showControls(true,false);assert.ok(h.controls()&&!h.controls().hidden);
    h.modal(true);h.v.showControls(true,false);assert.ok(!h.controls()||h.controls().hidden);
  }finally{h.v.dispose();}
});
test('NQUIFIX compact outdoor menu toggles three chips and unknown Node viewport stays expanded',()=>{
  const h=viewHost({innerWidth:390,innerHeight:844});
  try {
    h.v.showControls(true);const menu=find(h.body,'nqControlsMenu');assert.ok(menu);assert.equal(menu.getAttribute('aria-label'),strings.more.vi);
    const chips=descend(h.controls()).filter(el=>el.tagName==='BUTTON'&&el!==menu);assert.equal(chips.length,3);assert.ok(chips.every(el=>el.hidden));
    menu.onclick();assert.ok(chips.every(el=>!el.hidden));menu.onclick();assert.ok(chips.every(el=>el.hidden));
  }finally{h.v.dispose();}
  const unknown=viewHost({});try{unknown.v.showControls(true);assert.equal(descend(unknown.controls()).filter(el=>el.tagName==='BUTTON'&&!el.hidden).length,3);}finally{unknown.v.dispose();}
});
test('NQUIFIXFFU outdoor picks collapse the compact menu and preserve its accessible toggle state',()=>{
  const h=viewHost({innerWidth:390,innerHeight:844});
  try {
    h.v.showControls(true);const menu=find(h.body,'nqControlsMenu');menu.onclick();
    assert.equal(h.controls().dataset.menuOpen,'1');assert.equal(menu.getAttribute('aria-expanded'),'true');
    const uniform=descend(h.controls()).find(el=>el.dataset.nqControl==='uniform');uniform.onclick();
    assert.equal(h.controls().dataset.menuOpen,'0');assert.equal(menu.getAttribute('aria-expanded'),'false');
    assert.ok(descend(h.controls()).filter(el=>el.dataset.nqControl).every(el=>el.hidden));
  }finally{h.v.dispose();}
});
test('NQUIFIXFFU touch landscape also uses the compact menu clear of the centre nametag',()=>{
  const h=viewHost({innerWidth:932,innerHeight:430});h.win.navigator.maxTouchPoints=1;
  try {
    h.v.showControls(true);const menu=find(h.body,'nqControlsMenu');assert.equal(menu.hidden,false);
    assert.equal(h.controls().dataset.compact,'1');menu.onclick();
    assert.equal(descend(h.controls()).filter(el=>el.tagName==='BUTTON'&&!el.hidden).length,4);
    h.win.navigator.maxTouchPoints=0;h.v.showControls(true);assert.equal(h.controls().dataset.compact,'0');assert.equal(menu.hidden,true);
  }finally{h.v.dispose();}
});
test('NQUIFIX both dialog closes have themed accessible 44px targets and a focus ring',()=>{
  const h=viewHost({});try{h.v.reader([]);assert.ok(find(h.body,'nqDialogClose'));}finally{h.v.dispose();}
  const wall=fs.readFileSync(new URL('../../js/nq/wall/ui.js',import.meta.url),'utf8'),css=fs.readFileSync(new URL('../../css/nq.css',import.meta.url),'utf8');
  assert.match(wall,/closeButton\.className\s*=\s*['"][^'"]*nqDialogClose/);
  assert.match(css,/\.nqDialogClose\s*\{[^}]*min-width:\s*44px[^}]*min-height:\s*44px/s);assert.match(css,/\.nqDialogClose:focus-visible/);
});
test('NQUIFIX helpTouch has complete NFC copy without WASD or E instructions',()=>{
  for(const lang of ['vi','en']){const copy=strings.helpTouch?.[lang];assert.ok(copy?.trim());assert.equal(copy,copy.normalize('NFC'));assert.doesNotMatch(copy,/WASD|\bE\b/);}
});
test('NQUIFIX controller selects nearby facing clusters and caches HUD measurements until layout changes',async()=>{
  const h=host(),{rooms}=fixtureRooms(cells),originalCreate=h.doc.createElement;
  let reads=0,caption=false,modal=false,mutation,resize,disconnected=0;
  h.win.getComputedStyle=()=>({visibility:modal?'hidden':'visible'});
  h.win.MutationObserver=class{constructor(callback){mutation=callback;}observe(){}disconnect(){disconnected++;}};
  h.win.ResizeObserver=class{constructor(callback){resize=callback;}observe(){}disconnect(){disconnected++;}};
  const rects={nqTitleChip:{left:12,right:378,top:12,bottom:90,width:366,height:78},nqCommandBar:{left:12,right:378,top:788,bottom:832,width:366,height:44},nqMoveButtons:{left:12,right:168,top:658,bottom:760,width:156,height:102}};
  h.doc.createElement=tag=>{const el=originalCreate(tag);el.querySelector=selector=>find(el,selector.slice(1));el.getBoundingClientRect=()=>{reads++;return rects[el.className]??{width:0,height:0};};return el;};
  const query=h.doc.querySelector;
  h.doc.querySelector=selector=>selector==='[data-nq-caption]'?(caption?{getBoundingClientRect(){reads++;return {left:168,right:351,top:630,bottom:744,width:183,height:114};}}:null):query(selector);
  h.renderer.getSize=size=>size.set(390,844);
  const c=createNqInterior(h.game,{...h.options,rooms,strings,handlers:{write_board(){}}});
  try{
    assert.equal(await c.enter(CELL_IDS.LOP_HOC),true);
    // The new main-door spawn is within board range; face the class to measure the unfocused orbit.
    c.setPosition({...c.snapshot.player,yaw:0});h.render();
    const entry=c.snapshot.player,target=new THREE.Vector3(Math.max(1.5,Math.min(5.9,entry.x)),1,Math.max(1.5,Math.min(6.1,entry.z)));
    assert.ok(Math.abs(h.renders.at(-1).camera.position.distanceTo(target)-10.488)<1e-8);
    const point=cells.nq_lop_hoc.pointsOut.find(p=>p.id==='write_board');assert.equal(c.setPosition(point),true);settle(h);
    const a=h.renders.at(-1).camera,focus=box(cells.nq_lop_hoc.rects.filter(r=>r.key==='blackboard'),2.6),union=playerUnion(focus,point);
    const area={width:390,height:844,left:0,right:0,top:98,bottom:64};assert.ok(a.view?.enabled);
    assertFits(a,union,area);assertCentred(a,union,area);
    const cached=reads;h.render();h.render();assert.equal(reads,cached);
    h.win.dispatchEvent({type:'resize'});h.render();assert.ok(reads>cached);
    modal=true;h.win.dispatchEvent({type:'resize'});settle(h);assertCentred(a,union,{...area,top:0,bottom:0});
    modal=false;mutation();settle(h);assertCentred(a,union,area);
    const restored=reads;resize();h.render();assert.ok(reads>restored);
    caption=true;h.win.dispatchEvent({type:'nq-layout'});settle(h);assertCentred(a,union,{...area,bottom:222});
    c.setPosition({...point,yaw:-90});settle(h);assert.ok(!a.view.enabled);assert.ok(Math.abs(a.fov-43)<1e-7);
  }finally{await c.dispose();}
  assert.equal(disconnected,2);
});

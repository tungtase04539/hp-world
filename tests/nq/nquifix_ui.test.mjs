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
    assert.equal(await c.enter(CELL_IDS.LOP_HOC),true);h.render();
    const entry=c.snapshot.player,target=new THREE.Vector3(Math.max(1.5,Math.min(7.5,entry.x)),1,Math.max(1.5,Math.min(6,entry.z)));
    assert.ok(Math.abs(h.renders.at(-1).camera.position.distanceTo(target)-12.42)<1e-8);
    const point=cells.nq_lop_hoc.pointsOut.find(p=>p.id==='write_board');assert.equal(c.setPosition(point),true);h.render();
    const a=h.renders.at(-1).camera;assert.ok(a.view?.enabled);assert.equal(a.view.offsetY,48);
    assertFits(a,box(cells.nq_lop_hoc.rects.filter(r=>r.key==='blackboard'),2.6),{width:390,height:844,left:0,right:0,top:98,bottom:194});
    const cached=reads;h.render();h.render();assert.equal(reads,cached);
    h.win.dispatchEvent({type:'resize'});h.render();assert.ok(reads>cached);
    modal=true;h.win.dispatchEvent({type:'resize'});h.render();assert.equal(a.view.offsetY,0);
    modal=false;mutation();h.render();assert.equal(a.view.offsetY,48);
    const restored=reads;resize();h.render();assert.ok(reads>restored);
    caption=true;h.win.dispatchEvent({type:'nq-layout'});h.render();assert.equal(a.view.offsetY,62);
    c.setPosition({...point,yaw:0});h.render();assert.ok(!a.view.enabled);assert.equal(a.fov,43);
  }finally{await c.dispose();}
  assert.equal(disconnected,2);
});

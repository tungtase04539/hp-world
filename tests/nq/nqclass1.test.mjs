await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const root=new URL('../../',import.meta.url);
const data=name=>JSON.parse(process.env.NQCLASS1_BASE==='1'?execFileSync('git',['show','ac3306670e2030e52d5383dc571fad8dd8ba0525:content/nq/rooms/'+name+'.json'],{cwd:root,encoding:'utf8'}):readFileSync(new URL('content/nq/rooms/'+name+'.json',root),'utf8'));
const c=data('lop_hoc'),h=data('hanh_lang');
const awaitNamed=await Promise.all(['nq_lop_van_cao','nq_lop_nguyen_van_linh','nq_lop_hoang_ngoc_phach'].map(async id=>(await import('../../js/nq/rooms/named_classroom.js')).namedClassroom(id)));
const {validateCell}=await import('../../js/nq/contract.js');
const {createWalkGrid,entryPoint,validateLinks}=await import('../../js/nq/interior/layout.js');

test('NQCLASS1 owner 16/11: measured shell, board, platform and furniture replace the old room',()=>{
 assert.deepEqual([c.W,c.D,c.H],[7.4,7.6,3.4]);
 const board=c.rects.find(r=>r.key==='blackboard');assert.deepEqual([board.x,board.w],[2.6,3.8]);
 const face=c.parts.blackboard.find(p=>p.m==='matte');assert.deepEqual(face.s.slice(0,2),[3.8,1.25]);assert.equal(face.p[1]-face.s[1]/2,.8);
 const platform=c.rects.find(r=>r.o.kind==='platform');assert.deepEqual([platform.w,platform.d,platform.o.h],[7.4,1,.15]);
 const desks=c.rects.filter(r=>['desk','desk_bow'].includes(r.prop));assert.equal(desks.length,12);assert.equal(desks.filter(r=>r.prop==='desk_bow').length,6);
 assert.equal(c.rects.filter(r=>r.prop==='bench').length,12);assert.equal(c.seats.length,48);
 for(let row=0;row<6;row++){const ds=desks.filter(r=>r.o.row===row);assert.deepEqual(ds.map(r=>r.x),[1.2,3.7]);assert.ok(ds.every(r=>Math.abs(r.z-(1.6+.9*row))<1e-6&&r.w===2.3&&r.d===.45));}
});
test('NQCLASS1 all 48 seats, controls and both gallery ends are reachable through the main door',()=>{
 assert.equal(c.seats.length,48);const grid=createWalkGrid(c),entry=entryPoint(c);assert.ok(entry);
 for(const s of c.seats){assert.ok([.6,6.7].includes(s.approach.x));assert.ok(grid.reachable(entry,s.approach),s.id);}
 for(const p of c.pointsOut)assert.ok(grid.reachable(entry,p),p.id);
 const all=['truyen_thong','hoi_truong','hanh_lang_a2'].map(data),named=(awaitNamed).map(m=>m.cellData());const errors=validateLinks([c,h,...all,...named]);assert.deepEqual(errors.filter(e=>/^nq_(?:lop_hoc|hanh_lang):/.test(e)),[]);
 // The assembly room's pre-existing mc_spot is outside this job; its links still participate.
 assert.ok(errors.every(e=>e==='nq_hoi_truong:mc_spot: unreachable point'));
 for(const cell of [c,h])assert.deepEqual(validateCell(cell),{ok:true,errors:[]});
 assert.equal(c.pointsOut.filter(p=>p.act==='view_exhibit').length,3);
});
test('NQCLASS1 six fans, two arched windows, double door, reused portrait and permitted corridor marker',()=>{
 assert.equal(c.rects.filter(r=>r.prop==='fan').length,6);assert.equal(c.rects.filter(r=>r.prop==='window').length,2);
 assert.ok(c.rects.some(r=>r.id==='main_double_door'));assert.equal(c.portraitSource,'assets/nhahat_portrait.jpg');
 assert.ok(h.rects.some(r=>r.o.permissionScope==='corridor_plaque_room11'));assert.ok(h.rects.some(r=>r.id==='room11_fire_equipment'));
});

const THREE=await import('three');
const classroom=await import('../../js/nq/rooms/lop_hoc.js');
const {contentTable,contentText,userText,uiPlain}=await import('../../js/shared/ui_text.js');
const {createNqInterior}=await import('../../js/nq/interior/controller.js');
const {host,descend}=await import('./fixtures/nq01/rooms.test.mjs');
const memory=()=>{const values=new Map();return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};};

test('NQCLASS1 at most three non-sit prompts overlap on any walkable aisle or platform sample',()=>{
 const grid=createWalkGrid(c);
 for(let z=.3;z<c.D-.3;z+=.025)for(let x=.3;x<c.W-.3;x+=.025)if(grid.canWalk(x,z)){
  const prompts=c.pointsOut.filter(p=>Math.hypot(p.x-x,p.z-z)<=1.2);
  assert.ok(prompts.length<=3,JSON.stringify({x,z,ids:prompts.map(p=>p.id)}));
 }
});

test('NQCLASS1 switches, louvres and outward doors animate only while active; lights never compound',async()=>{
 const h=host(),b=classroom.buildCell({tier:0,storage:null,doc:h.doc,win:h.win});await b.ready;
 const point=id=>c.pointsOut.find(p=>p.id===id),lights=[new THREE.HemisphereLight(0xffffff,0x000000,2),new THREE.DirectionalLight(0xffffff,3)];
 const part=name=>b.group.children.find(g=>g.userData.nqPart===name).children[0];
 try{
  const blades=part('fan_blades'),slats=part('louvre_leaves'),doors=part('door_leaves'),matrix=new THREE.Matrix4();
  for(let i=0;i<doors.count;i++){doors.getMatrixAt(i,matrix);assert.ok(matrix.determinant()>0,'door instances preserve front-face winding');}
  let versions=[blades,slats,doors].map(o=>o.instanceMatrix.version);b.tick(.05,lights);b.tick(.05,lights);
  assert.deepEqual([blades,slats,doors].map(o=>o.instanceMatrix.version),versions);
  b.handleAction(point('fans'));b.handleAction(point('lights'));b.handleAction(point('window_a'));b.handleAction(point('door'));
  for(let i=0;i<40;i++)b.tick(.05,lights);
  assert.ok(b.state().fanAngle>0);assert.equal(b.state().windowAngles[0],1);assert.equal(b.state().windowAngles[1],0);assert.ok(Math.abs(b.state().doorAngle-100*Math.PI/180)<1e-12);
  const centre=doors.geometry.boundingBox.getCenter(new THREE.Vector3());
  for(let i=0;i<doors.count;i++){doors.getMatrixAt(i,matrix);assert.ok(centre.clone().applyMatrix4(matrix).x>c.W,'each leaf opens into the corridor');}
  const lit=lights.map(l=>l.intensity);for(let i=0;i<10;i++)b.tick(.05,lights);assert.deepEqual(lights.map(l=>l.intensity),lit);
  b.handleAction(point('fans'));versions=[blades,slats,doors].map(o=>o.instanceMatrix.version);b.tick(.05,lights);b.tick(.05,lights);assert.deepEqual([blades,slats,doors].map(o=>o.instanceMatrix.version),versions);
  b.handleAction(point('fans'));const angle=b.state().fanAngle;b.group.visible=false;b.tick(.05,lights);assert.equal(b.state().fanAngle,angle);
 }finally{b.dispose();}
});

test('NQCLASS1 memory shelf persists once per Vietnam day and microphone enforces 30 seconds',async()=>{
 const h=host(),canvas=globalThis.document.createElement.bind(globalThis.document),element=h.doc.createElement.bind(h.doc);h.doc.createElement=tag=>tag==='canvas'?canvas(tag):element(tag);let ms=Date.parse('2026-11-20T16:59:55Z');const storage=memory(),p=id=>c.pointsOut.find(p=>p.id===id);
 for(let visit=0;visit<2;visit++){
  const b=classroom.buildCell({storage,now:()=>ms,doc:h.doc,win:h.win});await b.ready;
  try{
   assert.equal(b.handleAction(p('shelf')).collected,visit===0);
   assert.equal(b.handleAction(p('shelf')).collected,false);
   assert.equal(b.handleAction(p('microphone')).bell,true);assert.equal(b.handleAction(p('microphone')).bell,false);
   ms+=30000;assert.equal(b.handleAction(p('microphone')).bell,true);
  }finally{b.dispose();}
  // Keep the second visit on the same Vietnam date.
  ms=Date.parse('2026-11-20T16:59:55Z');
 }
 ms+=5000;const next=classroom.buildCell({storage,now:()=>ms,doc:h.doc,win:h.win});await next.ready;try{assert.equal(next.handleAction(p('shelf')).collected,true);}finally{next.dispose();}
});

test('NQCLASS1 platform uses the room tick hook to face the class, and TV Esc is consumed',async()=>{
 const h=host(),b=classroom.buildCell({doc:h.doc,win:h.win,storage:null});await b.ready;
 try{
  const ink=b.group.children.find(o=>o.userData.nqAtlas),camera=new THREE.PerspectiveCamera();ink.onBeforeRender(null,null,camera);
  b.handleAction(c.pointsOut.find(p=>p.id==='platform'));b.tick(.05,[]);
  assert.equal(camera.position.y,1.8);assert.ok(camera.getWorldDirection(new THREE.Vector3()).z>.8);
  b.handleAction(c.pointsOut.find(p=>p.id==='tv'));assert.equal(b.state().tv,true);
  const event=h.key('Escape');assert.equal(event.stopped,true);assert.equal(b.state().tv,false);
 }finally{b.dispose();}
});

test('NQCLASS1 self-drawn gallery ink is visible in front of the wooden frames',async()=>{
 const b=classroom.buildCell({tier:1});await b.ready;
 try{
  const ray=new THREE.Raycaster(),origin=new THREE.Vector3(),direction=new THREE.Vector3(0,0,1);
  for(const [x,y]of [[.7,1.9],[1.65,1.65],[2.6,2.3],[5.45,1.65]]){
   origin.set(x,y,7.1);ray.set(origin,direction);const hit=ray.intersectObject(b.group,true)[0];assert.equal(hit?.object.userData.nqAtlas,true,`visible ink at ${x},${y}`);
  }
 }finally{b.dispose();}
});

test('NQCLASS1 the high aisle camera exposes furniture while seated eye view retains the tiled ceiling',async()=>{
 const h=host(),b=classroom.buildCell({doc:h.doc,win:h.win,storage:null});await b.ready;
 try{
  const ceiling=b.group.children.find(o=>o.userData.nqCeiling),ink=b.group.children.find(o=>o.userData.nqAtlas),camera=new THREE.PerspectiveCamera();
  // At this aisle, the ray to the player enters below the roof: player-only fade cannot reveal the class.
  camera.position.set(9.6,6.85,9.7);ink.onBeforeRender(null,null,camera);b.tick(.05,[]);assert.equal(ceiling.visible,false);
  camera.position.set(6.7,1.58,4.4);b.tick(.05,[]);assert.equal(ceiling.visible,true);
 }finally{b.dispose();}
});

test('NQCLASS1 a late portrait Image cannot repaint a disposed room or allocate an untracked texture',async()=>{
 const previous=globalThis.Image,pending=[];globalThis.Image=class{constructor(){pending.push(this);}set src(value){this.url=value;}};
 const b=classroom.buildCell({tier:0});await b.ready;
 try{
  assert.equal(pending.length,2);assert.equal(pending.filter(p=>p.url.endsWith('/assets/nhahat_portrait.jpg')).length,1);assert.equal(pending.filter(p=>p.url.includes('/assets/nq/school_photos/')).length,1);
  const atlas=b.group.children.find(o=>o.userData.nqAtlas).material.map,version=atlas.version,late=pending.map(p=>p.onload);b.dispose();for(const callback of late)callback();assert.equal(atlas.version,version);
 }finally{b.dispose();if(previous===undefined)delete globalThis.Image;else globalThis.Image=previous;}
});

test('NQCLASS1 every new action is exposed by the real installation and succeeds without unavailable; assigned-seat roll call is moderated',async()=>{
 const h=host(),saved={document:globalThis.document,window:globalThis.window,CustomEvent:globalThis.CustomEvent};
 const canvas=saved.document.createElement.bind(saved.document);h.doc.createElement=(original=>tag=>tag==='canvas'?canvas(tag):original(tag))(h.doc.createElement);
 h.doc.fonts=saved.document.fonts;h.win.location={hostname:'localhost',search:'?qa=1'};h.win.__hp={};
 Object.assign(globalThis,{document:h.doc,window:h.win,CustomEvent:h.win.CustomEvent});
 let api;const storage=memory();let at=Date.parse('2026-11-20T00:31:00Z');
 storage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'student',name:'Nguyễn Văn An',khoa:'2024–2027',at}));
 Object.assign(h.game,{scene:new THREE.Scene(),hooks:{on:()=>()=>{},addInteraction:()=>()=>{}}});
 try{
  const {createInstallation}=await import('../../js/nq/glue/install.js');api=await createInstallation(h.game,{doc:h.doc,win:h.win,storage,now:()=>at,AudioContext:null,THREE,search:'?qa=1&nq2011=1'});await api.ready;
  assert.equal(await api.qa.enter('nq_hanh_lang'),true);assert.equal(api.qa.walkTo('to_lop_hoc'),true);assert.equal(await api.qa.act('to_lop_hoc'),true);assert.equal(api.state().cell,c.id);
  const heldProp=name=>{h.render();const prop=h.renders.at(-1).scene.getObjectByName(name);assert.equal(prop?.visible,true,name+' visible');let parent=prop.parent;while(parent&&parent.name!=='nq-player')parent=parent.parent;assert.ok(parent,name+' follows the player');};
  const actions=api.state().actions;
  for(const p of c.pointsOut.filter(p=>p.act.startsWith('class_')||p.act==='view_exhibit')){
   assert.ok(actions.some(a=>a.id===p.id),p.id+' exposed');assert.equal(api.qa.walkTo(p.id),true,p.id+' reachable');assert.equal(await api.qa.act(p.id),true,p.id+' handled');
   if(p.act==='class_drink')heldProp('nq-cup');
  }
  assert.equal(api.qa.walkTo('duty_board'),true);assert.equal(await api.qa.act('duty_board'),true);heldProp('nq-duster');
  const seat=api.state().tasks.assignedSeat;assert.ok(seat);assert.equal(api.qa.walkTo('sit:'+seat),true);assert.equal(await api.qa.act('sit:'+seat),true);
  assert.ok(h.body.textContent.includes('Nguyễn Văn An'));assert.ok(h.body.textContent.includes('2024–2027'));assert.equal(await api.qa.act('stand'),true);
  // NQMISC2 items 2/3: the room starts the passport; the seat notice follows 5.2 s later.
  descend(h.body).find(n=>n.className==='u3-button nqDialogClose')?.onclick();
  at+=5200;api.tick(at);at+=5200;api.tick(at);
  assert.deepEqual(h.toasts,['Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương.','Xong một bước: Xem năm kỷ vật. Còn 5 bước nữa là nhận kỷ niệm chương.','Hoàn thành: Vào chỗ trong lớp'],'no unavailable or caught handler errors');
 }finally{await api?.dispose();Object.assign(globalThis,saved);}
});

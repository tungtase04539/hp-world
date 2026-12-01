await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const THREE=await import('three');
const interactions=await import('../../js/nq/world/interactions.js');
const {anchorsFrom}=await import('../../js/nq/world/entrances.js');
const {ROOM_LOADERS}=await import('../../js/nq/rooms/registry.js');
const {createNqInterior}=await import('../../js/nq/interior/controller.js');
const {host}=await import('./fixtures/nq01/rooms.test.mjs');
const {createWalkGrid,entryPoint,seatApproach}=await import('../../js/nq/interior/layout.js');
const strings=JSON.parse(fs.readFileSync(new URL('../../content/nq/world.json',import.meta.url)));
const entries=()=>{assert.ok(interactions.CAMPUS_ENTRIES,'all veranda doors need their own registered entry');return interactions.CAMPUS_ENTRIES;};
const pose=e=>{const r=e.door.yaw*Math.PI/180;return {...e.door,x:e.door.x+Math.sin(r)*.8,z:e.door.z+Math.cos(r)*.8,yaw:r+Math.PI};};
function loader(){const live=new Map();return {live,async loadRoom(id){const module=await ROOM_LOADERS[id]();return {...module,async buildCell(opts){const built=module.buildCell(opts),row={built,cell:module.cellData()};live.set(id,row);return {...built,dispose(){if(live.get(id)===row)live.delete(id);built.dispose();}};}};}};}

test('NQENTER1 every classroom P1-P32 and all public service entries have one loader and spaced doors',()=>{
  const all=entries(),classes=all.filter(r=>/^P\d+$/.test(r.id));assert.equal(all.length,47);
  assert.deepEqual(classes.map(r=>Number(r.number)).sort((a,b)=>a-b),Array.from({length:32},(_,i)=>i+1));
  assert.equal(new Set(all.map(r=>r.id)).size,all.length);
  for(const e of all){assert.equal(typeof ROOM_LOADERS[e.cell],'function',e.id);assert.ok(e.label.vi&&e.label.en);assert.equal(e.floor===0||['D4-4','D4-5','D4-6'].includes(e.id)?e.door.y<3:e.door.y>6,true,e.id); /* NQEND1 A: owner permits reachable ground-loggia anchors for upper offices. */}
  for(const block of ['D6','D7','D8'])for(const floor of [0,1])assert.ok(classes.some(e=>e.block===block&&e.floor===floor));
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const a=all[i].door,b=all[j].door;assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>=1.2,all[i].id+'/'+all[j].id);}
  assert.deepEqual(all.filter(e=>e.type==='namesake classroom').map(e=>[e.number,e.block,e.floor]),[['32','D8',1],['31','D8',1],['30','D8',1]]);
  // Independent shell oracle: arcade() cuts room doors at i % 3 === 1;
  // D7 bays 2/12 and D8 bay 0 are stair passages, not classroom doors.
  for(const block of ['D7','D8'])for(const bay of [1,4,7,10])assert.equal(all.filter(e=>e.block===block&&e.floor===0&&e.bay===bay&&e.placement==='existing-opening').length,1,block+' door bay '+bay);
  // D1's south wall independently cuts five openings at j=2..6 in nine bays.
  assert.deepEqual(all.filter(e=>e.block==='D1').map(e=>[e.floor,e.bay,e.bays,e.placement]),[2,3,4,5,6].map(bay=>[0,bay,9,'existing-opening']));
  assert.equal(all.filter(e=>e.placement==='existing-opening').length,13,'only the thirteen existing shell openings are certified');
});
test('NQENTER1 production provider offers precisely the facing door in 2.15 m, right floor, and passes its exit pose',async()=>{
  const calls=[],controller={enter:(...args)=>calls.push(args)};
  const world=interactions.createNqInteractions({enabled:true,allRooms:true,anchors:anchorsFrom(),strings,controller});
  for(const e of entries()){
    const p=pose(e),ctx={pState:{pos:p,yaw:p.yaw}},offered=world.provider(p,ctx).filter(a=>a.kind==='nq:room');
    assert.equal(offered.length,1,e.id);assert.ok(offered[0].label.includes(e.label.vi),e.id);assert.ok(offered[0].short.includes(e.type==='namesake classroom'?e.number:e.label.vi));
    offered[0].run();const [id,options]=calls.at(-1);assert.equal(id,e.cell);assert.equal(options.room.id,e.id);assert.deepEqual(options.exit,{x:p.x,z:p.z,y:p.y,yaw:e.door.yaw});
    assert.equal(world.provider(p,{pState:{pos:p,yaw:p.yaw+Math.PI}}).filter(a=>a.kind==='nq:room').length,0,e.id+' behind');
    assert.equal(world.provider({...p,y:p.y+2},{pState:{yaw:p.yaw}}).filter(a=>a.kind==='nq:room').length,0,e.id+' wrong floor');
    assert.equal(world.provider(p,{pState:{...ctx.pState,mounted:true}}).length,0);
  }
  world.dispose();assert.deepEqual(world.provider(pose(entries()[0]),{}),[]);
});
test('NQENTER1 touch action names survive the host 20-character limit in both languages',async()=>{
  const {contextHint}=await import('../../js/ui/touchmath.js');
  for(const lang of ['vi','en']){
    const world=interactions.createNqInteractions({enabled:true,allRooms:true,anchors:anchorsFrom(),strings,L:pair=>pair[lang],controller:{enter(){}}});
    for(const e of entries()){const p=pose(e),action=world.provider(p,{pState:{pos:p,yaw:p.yaw}}).find(a=>a.kind==='nq:room');assert.equal(contextHint(action),action.short,e.id+'/'+lang);assert.ok(action.short.length<=20);}
    world.dispose();
  }
});
test('NQENTER1 stable variation keeps all seats and board reachable, reachable layouts on tiers 0, 1 and 3',async()=>{
  const {roomVariation}=await import('../../js/nq/rooms/variation.js'),{loadCampusRoom}=await import('../../js/nq/rooms/campus.js');
  const columns=new Set();
  for(const e of entries()){
    assert.deepEqual(roomVariation(e.id),roomVariation(e.id));columns.add(roomVariation(e.id).columns);
    for(const tier of [0,1,3]){
      const m=await loadCampusRoom(e,{rooms:loader(),tier}),cell=m.cellData(),g=createWalkGrid(cell),start=entryPoint(cell);assert.ok(start,e.id);
      for(const seat of cell.seats)assert.ok(g.reachable(start,seatApproach(seat)),e.id+'/'+seat.id);
      const board=cell.pointsOut.find(p=>p.act==='write_board');if(/^P/.test(e.id)){assert.ok(board,e.id);assert.ok(g.reachable(start,board));}
      assert.ok(cell.pointsOut.some(p=>p.act==='exit'));assert.ok(cell.pointsOut.every(p=>p.act!=='cell_link'));
    }
  }
  assert.deepEqual([...columns].sort(),[2,3]);
});
test('NQENTER1 real controller enters/leaves all doors, releases geometry/textures, and rejects overlapping entry',async()=>{
  const {loadCampusRoom}=await import('../../js/nq/rooms/campus.js');
  for(const tier of [0,1,3])for(const e of entries()){
    const h=host(),rooms=loader(),resources=new Map();h.game.tier=tier;h.game.pState.mounted=false;
    h.game.place=(x,z,yaw)=>{Object.assign(h.game.pState.pos,{x,y:2,z});h.game.pState.yaw=yaw;};
    const c=createNqInterior(h.game,{...h.options,loadRoom:async(id,room)=>{
      const m=await loadCampusRoom(room,{rooms,tier});return {...m,async buildCell(){const b=await m.buildCell();b.group.traverse(o=>{for(const r of [o.geometry,...(o.isSkinnedMesh?[]:Array.isArray(o.material)?o.material:[o.material])])if(r&&!resources.has(r)){resources.set(r,0);r.addEventListener('dispose',()=>resources.set(r,resources.get(r)+1));}const tex=o.material?.map;if(tex&&!resources.has(tex)){resources.set(tex,0);tex.addEventListener('dispose',()=>resources.set(tex,resources.get(tex)+1));}});return b;}};
    }});
    const p=pose(e),exit=interactions.doorExit({anchor:e.door},p);
    assert.equal(await c.enter(e.cell,{room:e,exit}),true,e.id);assert.equal(c.snapshot.entryId,e.id);assert.equal(await c.enter(e.cell,{room:e,exit}),false);
    h.render();await c.leave();assert.equal(c.active,false);assert.equal(rooms.live.size,0);assert.equal(h.game.pState.pos.y,p.y);assert.equal(h.game.pState.pos.x,p.x);assert.ok(Math.abs(h.game.pState.yaw-e.door.yaw*Math.PI/180)<1e-12);
    for(const [resource,n]of resources)assert.ok(n>=1,e.id+' leaked '+resource.type);await c.dispose();
  }
});
test('NQENTER1 generic atlas/chalk emit only registered room number; chalk also accepts moderated user text',async()=>{
  const {genericAtlas,genericChalk}=await import('../../js/nq/rooms/campus_ink.js'),{roomVariation}=await import('../../js/nq/rooms/variation.js'),{createTracker}=await import('../../js/nq/kit.js');
  const {userText}=await import('../../js/shared/ui_text.js'),{checkBoardText}=await import('../../js/nq/board/rules.js');
  const create=document.createElement,drawn=[];
  document.createElement=tag=>{const el=create(tag);if(tag==='canvas'){const ctx=el.getContext('2d');ctx.fillText=s=>drawn.push(s);ctx.strokeText=s=>drawn.push(s);}return el;};
  try{for(const e of entries().filter(e=>e.type==='classroom'&&e.id!=='P11')){
    drawn.length=0;const tracker=createTracker(),v=roomVariation(e.id),a=genericAtlas(e,v,{tracker}),b=genericChalk(e,v);await Promise.all([a.ready,b.ready]);
    assert.ok(drawn.length>0);assert.ok(drawn.every(s=>s===e.number),e.id+JSON.stringify(drawn));
    const raw='Cảm ơn thầy cô';b.update([userText(checkBoardText(raw,{freeSay:true}))]);assert.ok(drawn.some(s=>s.includes(raw)));a.dispose();b.dispose();tracker.dispose();
  }
    for(const e of entries().filter(e=>!/^P\d+$/.test(e.id))){
      drawn.length=0;const tracker=createTracker(),a=genericAtlas(e,roomVariation(e.id),{tracker});await a.ready;
      assert.deepEqual(drawn,[],e.id+' must not paint internal service identifiers');a.dispose();tracker.dispose();
    }
  }finally{document.createElement=create;}
});
test('NQENTER1 lazy entry disposes after leave without eagerly building rooms',async()=>{
  const h=host();let loads=0;const {loadCampusRoom}=await import('../../js/nq/rooms/campus.js'),rooms=loader(),e=entries().find(e=>e.id==='P12');
  const c=createNqInterior(h.game,{...h.options,loadRoom:async(id,row)=>{loads++;return loadCampusRoom(row,{rooms});}});
  assert.equal(loads,0);assert.equal(rooms.live.size,0);await c.enter(e.cell,{room:e,exit:pose(e)});assert.equal(loads,1);assert.equal(rooms.live.size,1);await c.leave();assert.equal(rooms.live.size,0);await c.dispose();
});

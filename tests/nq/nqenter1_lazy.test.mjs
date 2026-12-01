await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {registerHooks}=await import('node:module');
const loaded=[];
const hook=registerHooks({load(url,context,next){loaded.push(url);return next(url,context);}});
const {CAMPUS_ENTRIES}=await import('../../js/nq/world/interactions.js');
await import('../../js/nq/glue/install.js');
hook.deregister();
test('NQENTER1 installer and all door prompts import no interior builders before E',()=>{
  assert.equal(CAMPUS_ENTRIES?.length,47,'the room table is the sole eager room data addition');
  const builders=loaded.filter(u=>/\/nq\/rooms\/.+\.js$/.test(u)&&!u.endsWith('/registry.js'));
  assert.deepEqual(builders,[]);
});
test('NQENTER1 ordinary rooms retain live sitting, writing and day/night lighting',async()=>{
  const {host}=await import('./fixtures/nq01/rooms.test.mjs'),{createNqInterior}=await import('../../js/nq/interior/controller.js'),{loadCampusRoom}=await import('../../js/nq/rooms/campus.js');
  const {seatApproach}=await import('../../js/nq/interior/layout.js');
  const rooms={live:new Map()},h=host(),e=CAMPUS_ENTRIES.find(e=>e.id==='P12');let night=0,writes=0,module;
  const c=createNqInterior(h.game,{...h.options,handlers:{write_board(){writes++;}},loadRoom:async(_id,row)=>(module=await loadCampusRoom(row,{rooms,night:()=>night}))});
  assert.equal(await c.enter(e.cell,{room:e,exit:e.door}),true);const cell=module.cellData();
  const seat=cell.seats[0];assert.ok(c.setPosition(seatApproach(seat)));assert.ok(await c.act('sit:'+seat.id));assert.equal(c.snapshot.seated,seat.id);assert.ok(await c.act('stand'));
  const board=cell.pointsOut.find(p=>p.act==='write_board');assert.ok(c.setPosition(board));assert.ok(await c.act(board.id));assert.equal(writes,1);
  h.render();const lights=h.renders.at(-1).scene.children.filter(o=>o.isLight),day=lights.map(l=>l.intensity);night=1;h.render();assert.notDeepEqual(lights.map(l=>l.intensity),day);assert.ok(lights.every(l=>l.intensity>0));
  await c.leave();assert.equal(rooms.live.size,0);await c.dispose();
});

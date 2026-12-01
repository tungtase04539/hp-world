await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {host,fixtureRooms,descend}=await import('./fixtures/nq01/rooms.test.mjs');
const {createNqInterior}=await import('../../js/nq/interior/controller.js');
const classroom=await import('../../js/nq/rooms/lop_hoc.js');
const read=p=>JSON.parse(readFileSync(new URL('../../content/nq/'+p+'.json',import.meta.url),'utf8'));
const cells=Object.fromEntries(['hanh_lang','lop_hoc'].map(n=>['nq_'+n,read('rooms/'+n)]));

// NQVERIFY2 escape_probe: real room/controller, including capture listener order.
for(const route of ['corridor','direct'])for(const action of ['clock','fans','lights','tv'])
test(`NQFIX3 M1 ${route}: ${action} consumes the first Esc only`,async()=>{
  const h=host();let room;
  h.win.dispatchEvent=function(event){event.target??=this;for(const fn of [...this.listeners.get(event.type)??[]]){fn(event);if(event.stopped)break;}return true;};
  const rooms=fixtureRooms(cells).rooms;
  rooms.nq_lop_hoc={...classroom,buildCell(opts){return room=classroom.buildCell({...opts,doc:h.doc,win:h.win});}};
  const c=createNqInterior(h.game,{...h.options,rooms,strings:read('interior')});
  const note=()=>descend(h.body).some(n=>n.dataset.nqClassroom);
  try{
    if(route==='corridor'){assert.ok(await c.enter('nq_hanh_lang',{via:'nq_lop_hoc'}));assert.ok(await c.changeCell('nq_lop_hoc'));}
    else assert.ok(await c.enter('nq_lop_hoc'));
    await room.ready;
    room.handleAction(room.cell.pointsOut.find(p=>action==='clock'?p.act==='class_clock':action==='tv'?p.act==='class_tv':p.id===action));
    assert.ok(action==='tv'?room.state().tv:note());
    assert.ok(c.setPosition({x:.6,z:5,yaw:0}));const before=c.snapshot.player.z;
    h.key('w');c.step(.05);h.win.dispatchEvent({type:'keyup',key:'w',stopImmediatePropagation(){}});
    assert.notEqual(c.snapshot.player.z,before,'notes do not block walking');
    h.key('Escape');await new Promise(resolve=>setImmediate(resolve));
    assert.equal(c.cell,'nq_lop_hoc','first Esc stays in the classroom');
    assert.equal(note(),false);assert.equal(room.state().tv,false);
    h.key('Escape');await new Promise(resolve=>setImmediate(resolve));
    assert.equal(c.active,false,'second Esc leaves');
  }finally{await c.dispose();assert.equal(h.win.listenerCount(),0);}
});

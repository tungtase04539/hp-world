await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const {createClassPhotoSession}=await import('../../js/nq/classphoto/session.js');
const {createClassPhoto}=await import('../../js/nq/classphoto/ui.js');
const {photoHost,photoView,flush}=await import('./nqfix1f_host.mjs');

for(const countdown of [false,true])for(const lang of ['vi','en'])test(`NQPOLISH2 item 3: guest sees host departure, countdown=${countdown}, ${lang}`,async t=>{
  const h=photoHost(),view={...photoView('departed',countdown?5000:null),self:{slot:1,pose:'wave'}};
  let live=view;
  h.setReply(()=>({ok:true,data:{enabled:true,now:h.now(),session:live,nearby:[]}}));
  const ui=createClassPhoto({...h.options,lang:()=>lang});t.after(()=>{ui.dispose();h.cleanup();});
  ui.show();await ui.session.poll(true);assert.equal(ui.session.snapshot().state,countdown?'countdown':'joined');
  live=null;await ui.session.poll(true);h.frame();
  const panel=h.all(h.doc.body).find(n=>n.dataset.nqClassphoto==='panel'),status=()=>h.all(panel).filter(n=>n.attributes.role==='status').map(n=>n.textContent);
  const expected=lang==='vi'?'Bạn mở ảnh đã rời lượt chụp. Bạn có thể mở lượt mới.':'The photo host has left the session. You can start a new one.';
  assert.ok(status().includes(expected),'departure must be explained next to other notices');assert.equal(panel.hidden,false);
  await ui.session.poll(true);assert.ok(status().includes(expected),'idle polls retain the notice');
  live=photoView('next',null);await ui.action('start');assert.ok(!status().includes(expected),'new session clears it');
});

test('NQPOLISH2 item 3: voluntary leave, host cancellation and a completed shot do not claim host departure',async t=>{
  const h=photoHost();let live={...photoView('guest',null),self:{slot:1,pose:'wave'}};
  h.setReply((method,body)=>{if(body?.op==='leave')live=null;return {ok:true,data:{enabled:true,now:h.now(),session:live,nearby:[]}};});
  const session=createClassPhotoSession(h.options);t.after(()=>{session.dispose();h.cleanup();});
  await session.poll(true);await session.act('leave');assert.ok(!session.snapshot().hostLeft);
  live=photoView('host',null);await session.poll(true);live=null;await session.poll(true);assert.ok(!session.snapshot().hostLeft);
  live={...photoView('finished',5000),self:{slot:1,pose:'wave'}};await session.poll(true);h.setNow(5000);session.tick();await flush();await flush();
  assert.equal(session.snapshot().state,'done');live=null;await session.poll(true);assert.ok(!session.snapshot().hostLeft);
});

test('NQPOLISH2 item 3: cancellation in the final consent read still explains the missing host',async t=>{
  const h=photoHost();let live={...photoView('last-read',5000),self:{slot:1,pose:'wave'}},captures=0;
  h.setReply(()=>({ok:true,data:{enabled:true,now:h.now(),session:live,nearby:[]}}));
  const session=createClassPhotoSession({...h.options,onCapture:()=>{captures++;return true;}});t.after(()=>{session.dispose();h.cleanup();});
  await session.poll(true);live=null;h.setNow(5000);session.tick();await flush();await flush();
  assert.equal(captures,0);assert.equal(session.snapshot().state,'idle');assert.equal(session.snapshot().hostLeft,true);
});

for(const role of ['idle','hosting','joined'])test('NQPOLISH2 item 4: two seconds beyond 8m closes and leaves '+role,async t=>{
  const h=photoHost();let live=role==='idle'?null:{...photoView(role,null),self:{slot:role==='hosting'?0:1,pose:'wave'}};
  h.setReply((method,body)=>{if(body?.op==='leave')live=null;return {ok:true,data:{enabled:true,now:h.now(),session:live,nearby:[]}};});
  const ui=createClassPhoto(h.options);t.after(()=>{ui.dispose();h.cleanup();});ui.show();await ui.session.poll(true);
  const panel=h.all(h.doc.body).find(n=>n.dataset.nqClassphoto==='panel'),origin={...h.game.pState.pos};
  h.game.pState.pos.x=origin.x+9;h.frame();h.advance(1999);h.frame();assert.equal(panel.hidden,false);
  h.game.pState.pos.x=origin.x;h.frame();h.advance(3000);h.frame();assert.equal(panel.hidden,false,'returning resets the grace');
  h.game.pState.pos.x=origin.x+9;h.frame();h.advance(2000);h.frame();await flush();
  assert.equal(panel.hidden,true);assert.equal(ui.session.snapshot().state,'idle');
  assert.equal(h.requests.filter(r=>r.body?.op==='leave').length,role==='idle'?0:1);
  h.advance(3000);h.frame();await flush();assert.equal(h.requests.filter(r=>r.body?.op==='leave').length,role==='idle'?0:1,'no repeated leave');
  Object.assign(h.game.pState.pos,origin);ui.show();assert.equal(panel.hidden,false);
});

test('NQPOLISH2 item 4: closing manually still relinquishes membership when walking away',async t=>{
  const h=photoHost();let live=photoView('host',null);
  h.setReply((method,body)=>{if(body?.op==='leave')live=null;return {ok:true,data:{enabled:true,now:h.now(),session:live,nearby:[]}};});
  const ui=createClassPhoto(h.options);t.after(()=>{ui.dispose();h.cleanup();});ui.show();await ui.session.poll(true);ui.closeTop();
  h.game.pState.pos.x+=9;h.frame();h.advance(2000);h.frame();await flush();
  assert.equal(h.requests.filter(r=>r.body?.op==='leave').length,1);assert.equal(ui.session.snapshot().state,'idle');
});

test('NQPOLISH2 item 4: distance never interrupts countdown or pending capture',async t=>{
  const h=photoHost({online:false}),ui=createClassPhoto(h.options);t.after(()=>{ui.dispose();h.cleanup();});
  ui.show();await ui.action('start');h.game.pState.pos.x+=20;h.frame();h.advance(3000);h.frame();
  assert.equal(ui.session.snapshot().state,'countdown');assert.equal(h.requests.filter(r=>r.body?.op==='leave').length,0);
  h.advance(2000);h.frame();await flush();assert.equal(ui.session.snapshot().state,'capture');
  h.advance(3000);h.frame();assert.equal(ui.session.snapshot().state,'capture');
});

await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {photoHost,photoView,flush}=await import('./nqfix1f_host.mjs');
const {createClassPhotoSession}=await import('../../js/nq/classphoto/session.js');
const {createClassPhoto}=await import('../../js/nq/classphoto/ui.js');

function online(h) {
  let active=photoView('first',5000),serial=1,captures=0;
  h.setReply((method,body)=>{
    if(active&&active.shootAt!==null&&h.now()>=active.shootAt+60000)active=null;
    if(method==='POST'){
      if(body.op==='start')active=photoView('next-'+(++serial),null);
      else if(body.op==='shoot')active={...active,shootAt:h.now()+5000};
      else if(body.op==='leave')active=null;
    }
    return {ok:true,data:{enabled:true,now:h.now(),session:active,nearby:[]}};
  });
  const session=createClassPhotoSession({...h.options,onCapture:()=>{captures++;}});
  return {session,captures:()=>captures};
}
async function shoot(h,session){h.advance(5000);session.tick();await flush();await flush();assert.equal(session.snapshot().state,'done');}

test('NQFIX1F online: leave done at +5s stays idle through stale polls and expiry; Start takes one new photo',async t=>{
  const h=photoHost(),{session,captures}=online(h);t.after(()=>{session.dispose();h.cleanup();});
  await session.poll();await shoot(h,session);assert.equal(captures(),1);
  h.advance(5000);assert.equal(await session.act('leave'),true);assert.equal(session.snapshot().state,'idle');
  assert.equal(session.snapshot().session,null);assert.deepEqual(h.requests.filter(r=>r.method==='POST').map(r=>r.body),[{op:'leave',id:'first'}],'leaving a saved result also frees its server seat');
  for(let i=0;i<61;i++){
    h.advance(1000);await session.poll(true);session.tick();await flush();
    assert.equal(captures(),1,'stale polls must never take a second photo');
    assert.equal(session.snapshot().state,'idle','a completed server session cannot restart the countdown');
    assert.equal(session.snapshot().session,null);
  }
  assert.equal(await session.act('start'),true);assert.equal(session.snapshot().state,'hosting');
  assert.equal(await session.act('shoot'),true);await shoot(h,session);assert.equal(captures(),2);
});

test('NQFIX1F online: done keeps no live session when the poll replays the shot',async t=>{
  const h=photoHost(),{session,captures}=online(h);t.after(()=>{session.dispose();h.cleanup();});
  await session.poll();await shoot(h,session);await session.poll(true);
  assert.equal(session.snapshot().state,'done');assert.equal(session.snapshot().session,null);assert.equal(captures(),1);
});

test('NQFIX1F leaving done invalidates an in-flight read as well as later stale reads',async t=>{
  const h=photoHost(),{session,captures}=online(h);t.after(()=>{session.dispose();h.cleanup();});
  await session.poll();await shoot(h,session);
  let resolve;h.setReply(method=>method==='POST'?{ok:false,error:'offline'}:new Promise(done=>resolve=done));const pending=session.poll(true);
  assert.equal(await session.act('leave'),true);resolve({ok:true,data:{enabled:true,now:h.now(),session:photoView('first',5000),nearby:[]}});await pending;
  h.setReply(()=>({ok:true,data:{enabled:true,now:h.now(),session:photoView('first',5000),nearby:[]}}));
  await session.poll(true);session.tick();await flush();assert.equal(session.snapshot().state,'idle');assert.equal(captures(),1);
});

test('NQFIX1F a new shootAt is distinct even if a transport fixture reuses the session id',async t=>{
  const h=photoHost(),{session,captures}=online(h);t.after(()=>{session.dispose();h.cleanup();});
  await session.poll();await shoot(h,session);await session.act('leave');
  h.setReply(()=>({ok:true,data:{enabled:true,now:h.now(),session:photoView('first',10000),nearby:[]}}));
  await session.poll(true);assert.equal(session.snapshot().state,'countdown');await shoot(h,session);assert.equal(captures(),2);
});

test('NQFIX1F solo: saved result leaves locally and immediately starts another photo',async t=>{
  const h=photoHost({online:false}),session=createClassPhotoSession(h.options);t.after(()=>{session.dispose();h.cleanup();});
  for(let round=0;round<2;round++){
    assert.equal(await session.act('start'),true);await shoot(h,session);
    assert.equal(await session.act('leave'),true);assert.equal(session.snapshot().state,'idle');
  }
  assert.equal(h.requests.length,0);
});

test('NQFIX1F sync defaults ON; dark/missing/offline server starts solo without hiding authority errors',async t=>{
  const replies=[{ok:true,data:{enabled:false}},{ok:false,status:404,error:'not_found'},{ok:false,status:503,error:'nq_classphoto_off'},
    {ok:false,error:'offline'},new Error('connection unavailable')];
  for(const reply of replies){
    const h=photoHost({search:''}),session=createClassPhotoSession(h.options);t.after(()=>{session.dispose();h.cleanup();});
    h.setReply(()=>{if(reply instanceof Error)throw reply;return reply;});
    assert.equal(await session.act('start'),true);assert.equal(session.snapshot().solo,true);assert.equal(session.snapshot().state,'countdown');
    assert.equal(h.requests[0].method,'POST','empty search uses the online path before fallback');
    await shoot(h,session);assert.equal(await session.act('leave'),true);
  }
  for(const status of [403,409,429]){
    const h=photoHost({search:''}),session=createClassPhotoSession(h.options);t.after(()=>{session.dispose();h.cleanup();});
    h.setReply(()=>({ok:false,status,error:status===403?'not_at_spot':'rate_limited'}));
    assert.equal(await session.act('start'),false);assert.equal(session.snapshot().solo,false);
  }
});

test('NQFIX1F disabled poll still permits an explicit solo Start',async t=>{
  const h=photoHost(),session=createClassPhotoSession(h.options);t.after(()=>{session.dispose();h.cleanup();});
  h.setReply(()=>({ok:true,data:{enabled:false}}));await session.poll();
  assert.equal(await session.act('start'),true);assert.equal(session.snapshot().state,'countdown');assert.equal(session.snapshot().solo,true);
});

test('NQFIX1F round-two preview hides the session panel until closed, including frame/show refreshes',async t=>{
  const h=photoHost({online:false}),ui=createClassPhoto(h.options);t.after(()=>{ui.dispose();h.cleanup();});ui.show();
  const panel=()=>h.all(h.doc.body).find(n=>n.dataset.nqClassphoto==='panel');
  for(let round=0;round<2;round++){
    if(round)assert.equal(await ui.action('leave'),true);
    assert.equal(await ui.action('start'),true);h.advance(5000);h.frame();await flush();
    for(let frame=0;frame<30;frame++){h.frame();await flush();}
    assert.equal(ui.session.snapshot().state,'done');assert.equal(h.downloads.length,round+1);
    const preview=h.all(h.doc.body).find(n=>n.className==='nq-classphoto-preview');assert.ok(preview);
    assert.equal(panel().hidden,true,'session text must not show behind the saved photo');ui.show();h.frame();assert.equal(panel().hidden,true);
    h.all(preview).find(n=>n.tagName==='BUTTON').click();h.frame();assert.equal(panel().hidden,false);
    assert.ok(panel().querySelector('[data-classphoto-control="start"]'),'Start remains accessible in done');
  }
  assert.equal(h.revoked.length,2);
});

test('NQFIX1F dispose removes the countdown cancel listener',()=>{
  const h=photoHost({online:false}),ui=createClassPhoto(h.options),dock=h.all(h.doc.body).find(n=>n.dataset.nqClassphoto==='countdown-dock'),button=h.all(dock).find(n=>n.tagName==='BUTTON');
  ui.dispose();assert.equal(button.listeners.get('click')?.size??0,0);assert.equal(h.doc.body.children.length,0);h.cleanup();
});

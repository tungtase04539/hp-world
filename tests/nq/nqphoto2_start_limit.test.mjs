await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {runInNewContext}=await import('node:vm');
const {createRouter}=await import('../../server/src/http/router.js');
const {register}=await import('../../server/src/api/nq_classphoto.js');
const {createClassPhotoSession}=await import('../../js/nq/classphoto/session.js');
const {createClassPhoto}=await import('../../js/nq/classphoto/ui.js');
const {photoHost,flush}=await import('./nqfix1f_host.mjs');
const {SITE}=await import('../../js/nq/site.js');

const NOW=Date.parse('2026-11-20T07:00:00+07:00');
// Keep the real transport's error shape, including status and rate_limited.
const source=readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8');
const start=source.indexOf('    async nqClassPhotoApi('),end=source.indexOf('    photoStage(',start);
assert.ok(start>0&&end>start);
const method=source.slice(start,end);

function harness(t) {
  let at=NOW;
  const sessions={byAccount:new Map()},requests=[],clients=[];
  const services={sessions,auth:{verifyAccess:async token=>({sub:token})},chat:{isBanned:async()=>false}};
  const http=createRouter();
  register({http,config:{nqClassPhoto:{enabled:true}},nowMs:()=>at,has:k=>k in services,get:k=>services[k],
    db:{async one(sql){return sql.includes('social_blocks')?null:{status:'active',age_band:'18+'};}}});
  const account=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
  function connect(i) {
    sessions.byAccount.set(account(i),{accountId:account(i),netId:i,channel:1,state:'active',conn:{},entity:{...SITE.photo}});
    const api=runInNewContext('({'+method+'})',{mode:'online',conn:'live',cfg:{http:'http://classphoto.fixture'},AbortSignal,
      session:{ensureAccess:async()=>({ok:true,token:'fixture-only'})},
      fetch:async(url,options)=>{
        assert.equal(url,'http://classphoto.fixture/v1/nq/classphoto');
        let result;
        await http.handle({path:'/v1/nq/classphoto',method:options.method,query:'',
          headers:{authorization:'Bearer '+account(i),'content-type':'application/json'},body:async()=>Buffer.from(options.body??'')},
        {sent:false,aborted:false,send(status,headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
        return {ok:result.status===200,status:result.status,json:async()=>result.body};
      }});
    return {online:true,conn:'live',social:{myNetId:()=>i},async nqClassPhotoApi(verb='GET',body){
      const entry={i,verb,body};requests.push(entry);entry.reply=await api.nqClassPhotoApi(verb,body);return entry.reply;
    }};
  }
  function client(i,skew=0) {
    const captures=[];
    const session=createClassPhotoSession({net:connect(i),search:'?nq2011sync=1',now:()=>at+skew,
      getPosition:()=>SITE.photo,site:SITE,onCapture:snapshot=>{captures.push(snapshot);return true;}});
    clients.push(session);return {session,captures,act:session.act,snapshot:session.snapshot};
  }
  t.after(()=>{for(const session of clients)session.dispose();});
  const posts=(i,op)=>requests.filter(r=>r.i===i&&r.verb==='POST'&&r.body.op===op);
  return {connect,client,posts,advance:ms=>at+=ms,now:()=>at};
}

async function firstPhoto(h,{skew=0,guest=false}={}) {
  const host=h.client(1,skew),other=guest?h.client(2):null;
  assert.equal(await host.act('start'),true);const id=host.snapshot().session.id;
  if(other)assert.equal(await other.act('join',{id}),true);
  assert.equal(await host.act('shoot'),true);h.advance(5000);
  for(const c of [host,other].filter(Boolean)){await c.session.poll(true);c.session.tick();}
  await flush();await flush();
  for(const c of [host,other].filter(Boolean)){
    assert.equal(c.snapshot().state,'done');assert.equal(c.captures.length,1);
    assert.equal(await c.act('leave'),true);assert.equal(c.snapshot().state,'idle');
  }
  await flush();return {host,guest:other,id};
}

for(const skew of [0,-90000,120000])test('NQPHOTO2 host: +20s reports 40s, never retries; +61s starts (clock skew '+skew+')',async t=>{
  const h=harness(t),{host,id}=await firstPhoto(h,{skew});h.advance(15000);
  assert.equal(await host.act('start'),false);
  const failed=h.posts(1,'start');assert.equal(failed.length,2);
  assert.equal(failed[1].reply.status,429);assert.equal(failed[1].reply.error,'rate_limited');
  assert.equal(host.snapshot().state,'idle');assert.equal(host.snapshot().session,null);
  assert.equal(host.snapshot().solo,false);assert.equal(host.snapshot().busy,false);
  assert.equal(host.snapshot().startWaitSeconds,40,'the server cooldown must reach the UI');
  await host.session.poll(true);host.session.tick();await flush();
  assert.equal(host.snapshot().startWaitSeconds,40,'polls keep the notice without retrying Start');
  assert.equal(h.posts(1,'start').length,2);assert.equal(host.captures.length,1);
  h.advance(1000);assert.equal(await host.act('start'),false);
  assert.equal(host.snapshot().startWaitSeconds,39,'another rejection must not restart the minute');
  h.advance(38999);assert.equal(host.snapshot().startWaitSeconds,1);
  h.advance(1001);assert.equal(host.snapshot().startWaitSeconds,0);
  assert.equal(await host.act('start'),true);assert.equal(host.snapshot().state,'hosting');
  assert.notEqual(host.snapshot().session.id,id);assert.equal(host.snapshot().startWaitSeconds,0);
  assert.equal(h.posts(1,'start').length,4);
});

test('NQPHOTO2 both a guest and a rate-limited host can Join another host immediately after Leave',async t=>{
  const h=harness(t),{host,guest}=await firstPhoto(h,{guest:true});h.advance(15000);
  assert.equal(await host.act('start'),false);assert.equal(host.snapshot().startWaitSeconds,40);
  const next=h.client(3);assert.equal(await next.act('start'),true);const id=next.snapshot().session.id;
  for(const c of [guest,host]){
    assert.equal(await c.act('join',{id}),true);assert.equal(c.snapshot().state,'joined');
    assert.equal(c.snapshot().session.id,id);assert.equal(c.snapshot().startWaitSeconds,0);
  }
  assert.equal(h.now(),NOW+20000);assert.equal(h.posts(1,'start').length,2);
});

for(const skew of [0,-90000,120000])test('NQPHOTO2 a fresh client explains 429 across its first clock sync (skew '+skew+')',async t=>{
  const h=harness(t);await firstPhoto(h);h.advance(15000);
  const restored=h.client(1,skew);assert.equal(await restored.act('start'),false);
  await restored.session.poll(true);
  assert.equal(restored.snapshot().state,'idle');assert.equal(restored.snapshot().solo,false);
  assert.equal(restored.snapshot().startWaitSeconds,60,'unknown history uses a conservative minute');
  assert.equal(h.posts(1,'start').length,2);
  h.advance(41000);assert.equal(await restored.act('start'),true);
  assert.equal(restored.snapshot().startWaitSeconds,0);
});

test('NQPHOTO2 real UI shows a live bilingual wait, retains it on reopen, and re-enables Start',async t=>{
  const h=harness(t),dom=photoHost();let language='vi';
  dom.game.net={...dom.game.net,...h.connect(1)};
  const ui=createClassPhoto({...dom.options,now:h.now,lang:()=>language});
  t.after(()=>{ui.dispose();dom.cleanup();});ui.show();await flush();
  assert.equal(await ui.action('start'),true);assert.equal(await ui.action('shoot'),true);
  h.advance(5000);ui.session.tick();
  for(let frame=0;frame<30;frame++){dom.frame();await flush();}
  assert.equal(ui.session.snapshot().state,'done');assert.equal(dom.downloads.length,1);
  const preview=dom.all(dom.doc.body).find(n=>n.className==='nq-classphoto-preview');
  dom.all(preview).find(n=>n.tagName==='BUTTON').click();
  assert.equal(await ui.action('leave'),true);await flush();h.advance(15000);
  assert.equal(await ui.action('start'),false);
  const panel=dom.all(dom.doc.body).find(n=>n.dataset.nqClassphoto==='panel');
  const status=()=>dom.all(panel).find(n=>n.attributes.role==='status')?.textContent;
  const startButton=()=>panel.querySelector('[data-classphoto-control="start"]');
  assert.equal(status(),'Bạn vừa mở một lượt chụp — chờ 40 giây rồi mở lượt mới nhé.');
  assert.equal(startButton().disabled,true);assert.equal(panel.hidden,false);
  startButton().click();await flush();assert.equal(h.posts(1,'start').length,2,'disabled Start sends nothing');
  panel.querySelector('[data-classphoto-control="close"]').click();ui.show();await flush();
  assert.equal(status(),'Bạn vừa mở một lượt chụp — chờ 40 giây rồi mở lượt mới nhé.');
  h.advance(1000);dom.frame();await flush();
  assert.equal(status(),'Bạn vừa mở một lượt chụp — chờ 39 giây rồi mở lượt mới nhé.');
  language='en';dom.frame();assert.equal(status(),'You recently started a photo session — wait 39 s before starting another.');
  language='vi';h.advance(39000);dom.frame();await flush();
  assert.equal(status(),undefined);assert.equal(startButton().disabled,false);
  assert.equal(h.posts(1,'start').length,2,'expiry never starts a photo automatically');
  h.advance(1000);assert.equal(await ui.action('start'),true);
  assert.equal(ui.session.snapshot().state,'hosting');assert.equal(status(),undefined);
});

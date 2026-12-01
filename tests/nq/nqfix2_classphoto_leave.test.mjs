await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {runInNewContext}=await import('node:vm');
const {createRouter}=await import('../../server/src/http/router.js');
const {register}=await import('../../server/src/api/nq_classphoto.js');
const {createClassPhotoSession}=await import('../../js/nq/classphoto/session.js');
const {SITE}=await import('../../js/nq/site.js');

const NOW=Date.parse('2026-11-20T07:00:00+07:00');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
// Use the production transport too: it must retain the conflicting session id.
const source=readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8');
const start=source.indexOf('    async nqClassPhotoApi('),end=source.indexOf('    photoStage(',start);
assert.ok(start>0&&end>start);
const method=source.slice(start,end);

function harness(t,{enabled=true}={}) {
  let at=NOW;
  const sessions={byAccount:new Map()},requests=[],clients=[],interceptors=new Map();
  const services={sessions,auth:{verifyAccess:async token=>({sub:token})},chat:{isBanned:async()=>false}};
  const http=createRouter();
  register({http,config:{nqClassPhoto:{enabled}},nowMs:()=>at,has:k=>k in services,get:k=>services[k],
    db:{async one(sql){return sql.includes('social_blocks')?null:{status:'active',age_band:'18+'};}}});
  const account=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
  async function req(i,verb='GET',body) {
    let result;
    await http.handle({path:'/v1/nq/classphoto',method:verb,query:'',headers:{authorization:'Bearer '+account(i),'content-type':'application/json'},
      body:async()=>Buffer.from(body===undefined?'':JSON.stringify(body))},
    {sent:false,aborted:false,send(status,headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    return result;
  }
  function client(i,options={}) {
    sessions.byAccount.set(account(i),{accountId:account(i),netId:i,channel:1,state:'active',conn:{},entity:{...SITE.photo}});
    const api=runInNewContext('({'+method+'})',{mode:'online',conn:'live',cfg:{http:'http://classphoto.fixture'},AbortSignal,
      session:{ensureAccess:async()=>({ok:true,token:'fixture-only'})},
      fetch:async(url,options)=>{
        assert.equal(url,'http://classphoto.fixture/v1/nq/classphoto');
        const r=await req(i,options.method,options.body===undefined?undefined:JSON.parse(options.body));
        return {ok:r.status===200,status:r.status,json:async()=>r.body};
      }});
    const net={online:true,conn:'live',social:{myNetId:()=>i},async nqClassPhotoApi(verb='GET',body){
      const entry={i,method:verb,body};requests.push(entry);
      const send=()=>api.nqClassPhotoApi(verb,body);
      entry.reply=await (interceptors.has(i)?interceptors.get(i)(verb,body,send):send());
      return entry.reply;
    }};
    const captures=[];
    const session=createClassPhotoSession({net,search:'?nq2011sync=1',now:()=>at,getPosition:()=>SITE.photo,site:SITE,
      onCapture:snapshot=>{captures.push(snapshot);return true;},...options});
    const c={session,net,captures,act:(...args)=>session.act(...args),snapshot:session.snapshot};clients.push(c);return c;
  }
  t.after(()=>{for(const c of clients)c.session.dispose();});
  async function shot(...people) {
    at+=5000;
    await Promise.all(people.map(c=>c.session.poll(true)));
    for(const c of people)c.session.tick();
    await flush();await flush();
    for(const c of people){assert.equal(c.snapshot().state,'done');assert.equal(c.captures.length,1);}
  }
  const posts=(i,op)=>requests.filter(r=>r.i===i&&r.method==='POST'&&(!op||r.body.op===op));
  return {client,req,shot,posts,requests,intercept:(i,fn)=>interceptors.set(i,fn),advance:ms=>at+=ms,now:()=>at};
}

async function firstPhoto(h,{guest=false}={}) {
  const host=h.client(1),other=guest?h.client(2):null;
  assert.equal(await host.act('start'),true);
  const id=host.snapshot().session.id;
  if(other)assert.equal(await other.act('join',{id,pose:'clap'}),true);
  assert.equal(await host.act('shoot'),true);
  await h.shot(host,...(other?[other]:[]));
  return {host,guest:other,id,shootAt:h.now()};
}

test('NQFIX2 host: done Leave frees the server seat before shot TTL, preserves guests and permits Start',async t=>{
  const h=harness(t),{host,id,shootAt}=await firstPhoto(h,{guest:true});
  assert.equal(await host.act('leave'),true);
  assert.equal(host.snapshot().state,'idle');assert.equal(host.snapshot().session,null);
  await flush();
  // Keep the existing one-start/minute limiter; the shot is still retained at +61s.
  h.advance(56000);assert.ok(h.now()<shootAt+60000);
  assert.equal(await host.act('start'),true);
  assert.equal(host.snapshot().state,'hosting');assert.notEqual(host.snapshot().session.id,id);
  const remaining=(await h.req(2)).body.session;
  assert.equal(remaining.id,id);assert.deepEqual(remaining.participants,[{netId:2,pose:'clap',slot:1}]);
  assert.deepEqual(h.posts(1,'leave').map(r=>r.body),[{op:'leave',id}]);
  assert.equal(host.captures.length,1);
});

test('NQFIX2 guest: done Leave permits joining another real host immediately, within 60s',async t=>{
  const h=harness(t),{guest,id,shootAt}=await firstPhoto(h,{guest:true});
  assert.equal(await guest.act('leave'),true);assert.equal(guest.snapshot().state,'idle');await flush();
  const second=h.client(3);assert.equal(await second.act('start'),true);
  const next=second.snapshot().session.id;
  assert.equal(await guest.act('join',{id:next,pose:'clap'}),true);
  assert.equal(guest.snapshot().state,'joined');assert.equal(guest.snapshot().session.id,next);
  assert.ok(h.now()<shootAt+60000);assert.equal(h.posts(2,'leave')[0].body.id,id);
});

test('NQFIX2 Start directly from done releases its handled conflict and retries once',async t=>{
  const h=harness(t),{host,id}=await firstPhoto(h);h.advance(56000);
  assert.equal(await host.act('start'),true);
  assert.equal(host.snapshot().state,'hosting');assert.notEqual(host.snapshot().session.id,id);
  const starts=h.posts(1,'start');assert.equal(starts.length,3);
  assert.equal(starts[1].reply.status,409);assert.equal(starts[1].reply.id,id);
  assert.equal(h.posts(1,'leave').length,1);assert.equal(host.captures.length,1);
});

test('NQFIX2 Join directly from done releases its handled conflict and retries once',async t=>{
  const h=harness(t),{guest,id}=await firstPhoto(h,{guest:true});
  const second=h.client(3);assert.equal(await second.act('start'),true);const next=second.snapshot().session.id;
  assert.equal(await guest.act('join',{id:next}),true);
  const joins=h.posts(2,'join');assert.equal(joins.length,3);
  assert.equal(joins[1].reply.status,409);assert.equal(joins[1].reply.id,id);
  assert.equal(h.posts(2,'leave')[0].body.id,id);assert.equal(guest.snapshot().session.id,next);
});

test('NQFIX2 lost best-effort Leave retains handled history for a later Join recovery',async t=>{
  const h=harness(t),{guest,id}=await firstPhoto(h,{guest:true});let leaves=0;
  h.intercept(2,(verb,body,send)=>{
    if(body?.op==='leave'&&++leaves===1)throw Error('simulated dropped Leave');
    return send();
  });
  assert.equal(await guest.act('leave'),true);assert.equal(guest.snapshot().state,'idle');await flush();
  await guest.session.poll(true);assert.equal(guest.snapshot().state,'idle');assert.equal(guest.captures.length,1);
  const second=h.client(3);assert.equal(await second.act('start'),true);const next=second.snapshot().session.id;
  assert.equal(await guest.act('join',{id:next}),true);
  assert.equal(leaves,2);assert.equal(h.posts(2,'leave')[1].body.id,id);
});

test('NQFIX2 a repeated conflict stops after one cleanup and one retry',async t=>{
  const h=harness(t),{guest}=await firstPhoto(h,{guest:true});
  const second=h.client(3);assert.equal(await second.act('start'),true);
  h.intercept(2,(verb,body,send)=>body?.op==='leave'?Promise.reject(Error('simulated unavailable server')):send());
  assert.equal(await guest.act('join',{id:second.snapshot().session.id}),false);await flush();
  assert.equal(h.posts(2,'join').length,3,'initial join, conflicting join, one retry');
  assert.equal(h.posts(2,'leave').length,1);assert.equal(guest.snapshot().solo,false);
});

test('NQFIX2 never evicts an active own session or another host on session_exists',async t=>{
  const h=harness(t),host=h.client(1),guest=h.client(2);
  assert.equal(await host.act('start'),true);const id=host.snapshot().session.id;
  assert.equal(await host.act('start'),false);assert.equal(h.posts(1,'leave').length,0);
  assert.equal(await guest.act('start'),false);assert.equal(h.posts(2,'leave').length,0);
  assert.equal(h.posts(1,'start').length,2);assert.equal(h.posts(2,'start').length,1);
  assert.equal((await h.req(1)).body.session.id,id);
});

test('NQFIX2 a different conflict is never cleared merely because there is handled history',async t=>{
  const h=harness(t),{host}=await firstPhoto(h);
  await host.act('leave');await flush();h.advance(56000);
  const second=h.client(3);assert.equal(await second.act('start'),true);
  const before=h.posts(1,'leave').length;
  assert.equal(await host.act('start'),false);
  assert.equal(h.posts(1,'leave').length,before);assert.equal(h.posts(1,'start').length,2);
});

for(const failure of ['pending','404','409','reject','throw'])test('NQFIX2 done Leave stays immediately idle when cleanup is '+failure,async t=>{
  const h=harness(t),{host,id}=await firstPhoto(h);const api=host.net.nqClassPhotoApi;
  let sent=0,release;
  host.net.nqClassPhotoApi=function(verb,body){
    if(body?.op!=='leave')return api.call(this,verb,body);
    sent++;assert.deepEqual(body,{op:'leave',id});
    if(failure==='pending')return new Promise(resolve=>release=resolve);
    if(failure==='throw')throw Error('simulated synchronous network failure');
    if(failure==='reject')return Promise.reject(Error('simulated rejected network failure'));
    return Promise.resolve({ok:false,status:Number(failure),error:'not_found'});
  };
  const leaving=host.act('leave');
  assert.equal(host.snapshot().state,'idle');assert.equal(host.snapshot().session,null);assert.equal(host.snapshot().busy,false);
  try{assert.equal(await leaving,true);assert.equal(sent,1);}finally{release?.({ok:false,status:404});}
  await flush();await host.session.poll(true);host.session.tick();await flush();
  assert.equal(host.snapshot().state,'idle');assert.equal(host.captures.length,1,'retained shot never re-arms');
});

test('NQFIX2 SOLO and server-off fallback still leave locally and take a second photo',async t=>{
  for(const options of [{search:'?nq2011sync=0'},{offline:true},{enabled:false}]){
    const h=harness(t,options),c=h.client(1,options);
    if(options.offline){c.net.online=false;c.net.conn='offline';}
    for(let round=0;round<2;round++){
      assert.equal(await c.act('start'),true);h.advance(5000);c.session.tick();await flush();await flush();
      assert.equal(c.snapshot().state,'done');assert.equal(c.captures.length,round+1);
      assert.equal(await c.act('leave'),true);assert.equal(c.snapshot().state,'idle');
    }
    assert.equal(h.posts(1,'leave').length,0);
    if(options.enabled!==false)assert.equal(h.requests.length,0);
  }
});

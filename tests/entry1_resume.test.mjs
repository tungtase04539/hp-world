await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { createSession } = await import('../js/net/session.js');
const { makeStorage } = await import('./net/dom_stub.mjs');
const account={id:'11111111-2222-4333-8444-555555555555',displayName:'An Cảng',gender:'female'};
const identity={access_token:'identity-fixture',user:{id:account.id}};
function ctx(refresh, got={data:{session:identity}}, exchange={ok:true,account}) {
 const calls={get:0,exchange:[],anonymous:0};
 return {calls,session:{hasAccount:true,account,refresh:async()=>refresh,exchangeIdentity:async(...args)=>{calls.exchange.push(args);return exchange;}},client:{auth:{getSession:async()=>{calls.get++;return got;},signInAnonymously(){calls.anonymous++;assert.fail('returning identity must not become anonymous');}}}};
}
function globals(){globalThis.sessionStorage=makeStorage();globalThis.localStorage=makeStorage();globalThis.location={search:'?server=http://127.0.0.1:9804',origin:'http://127.0.0.1',pathname:'/index.html'};globalThis.history={replaceState(){}};}
globals();
const { resumeIdentity, enterIdentity, identityCallback } = await import('../js/entry.js');
test('R1 regression: flag-OFF expired returning player silently keeps the same account',async()=>{
 globals();const {pathToFileURL}=await import('node:url');
 const subject=process.env.ENTRY1_BASE_DIR?await import(pathToFileURL(process.env.ENTRY1_BASE_DIR+'/js/entry.js')):{enterIdentity};
 const c=ctx({ok:false,status:401,error:'unauthorized'});
 assert.equal(await subject.enterIdentity(c),true);assert.equal(c.calls.anonymous,0);assert.deepEqual(c.calls.exchange,[[identity.access_token]]);
});
test('R1 expired refresh silently recovers the SAME account with no declaration or anonymous sign-in',async()=>{
 for(const r of [{ok:false,status:401,error:'unauthorized'},...['unauthorized','no_account','refresh_reused'].map(error=>({ok:false,error}))]) {
  const c=ctx(r),out=await resumeIdentity(c);assert.equal(out.status,'ok');assert.equal(out.account.id,account.id);assert.deepEqual(c.calls.exchange,[[identity.access_token]]);assert.equal(c.calls.anonymous,0);
 }
});
test('R1 network/timeout/status0/5xx do not inspect/create another identity; banned is an error',async()=>{
 for(const r of [{error:'network'},{error:'timeout'},{error:'http_503',status:503},{error:'weird',status:0},{error:'identity_unavailable'}]){const c=ctx({ok:false,...r});assert.equal((await resumeIdentity(c)).status,'offline');assert.equal(c.calls.get,0);assert.equal(c.calls.exchange.length,0);}
 assert.equal((await resumeIdentity(ctx({ok:false,error:'banned'}))).status,'error');
});
test('R1/F4 missing or different Supabase identity is lost, SDK error is offline, stored account stays available',async()=>{
 for(const session of [null,{user:{id:'different'}}]){const c=ctx({ok:false,error:'supabase_auth_required'},{data:{session}});const r=await resumeIdentity(c);assert.equal(r.status,'lost');assert.equal(c.session.hasAccount,true);assert.equal(r.account.id,account.id);assert.equal(c.calls.exchange.length,0);}
 const c=ctx({ok:false,error:'supabase_auth_required'},{error:{code:'network'}});assert.equal((await resumeIdentity(c)).status,'offline');
 assert.equal((await resumeIdentity(ctx({ok:false,error:'supabase_auth_required'}))).status,'offline');
});
test('R14 resume terms_required and stored-account age_blocked never create a new character',async()=>{
 assert.equal((await resumeIdentity(ctx({ok:false,error:'terms_required'}))).status,'terms_required');
 assert.equal((await resumeIdentity(ctx({ok:false,status:401,error:'unauthorized'},undefined,{ok:false,error:'terms_required'}))).status,'terms_required');
 const r=await resumeIdentity(ctx({ok:false,status:401,error:'unauthorized'},undefined,{ok:false,error:'age_blocked'}));assert.equal(r.status,'error');assert.equal(r.error,'age_blocked');
});
test('R1/F4 identity rejected during recovery rechecks the SDK before choosing lost or offline',async()=>{
 for(const next of [{data:{session:null}},{data:{session:{user:{id:'different'}}}},{error:{code:'network'}},{data:{session:identity}}]){
  const c=ctx({ok:false,status:401,error:'unauthorized'},undefined,{ok:false,error:'supabase_auth_required'});let reads=0;
  c.client.auth.getSession=async()=>reads++===0?{data:{session:identity}}:next;
  const r=await resumeIdentity(c);assert.equal(reads,2);assert.equal(r.status,!next.error&&next.data?.session?.user?.id!==account.id?'lost':'offline');assert.equal(c.calls.anonymous,0);
 }
});
test('R1 real createSession: refresh 401 → same-id session 200 stores new token and retains account',async()=>{
 globals();const origin='http://127.0.0.1:9804',requests=[];
 localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:'expired-fixture',account}}));
 globalThis.fetch=async(url,init)=>{const body=JSON.parse(init.body||'{}');requests.push({path:new URL(url).pathname,body});const status=url.endsWith('/refresh')?401:200;return {ok:status===200,status,headers:new Headers(),json:async()=>status===401?{error:'unauthorized'}:{accessToken:'new-access-fixture',refreshToken:'new-refresh-fixture',account}};};
 const session=createSession({http:origin,origin});const r=await resumeIdentity({session,client:{auth:{getSession:async()=>({data:{session:identity}})}}});
 assert.equal(r.status,'ok');assert.equal(session.hasAccount,true);assert.equal(session.account.id,account.id);assert.equal(JSON.parse(localStorage.getItem('hp3d.mp.v1'))[origin].refreshToken,'new-refresh-fixture');
 assert.deepEqual(Object.keys(requests[1].body).sort(),['deviceId','supabaseToken']);assert.equal(requests[1].path,'/v1/auth/supabase/session');session.dispose();
});
test('R1/F4 expired refresh followed by identity outage or loss preserves the existing recovery store',async()=>{
 for(const got of [{error:{code:'network'}},{data:{session:null}},{data:{session:identity}}]){
  globals();const origin='http://127.0.0.1:9804';
  localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:'expired-fixture',account}}));
  globalThis.fetch=async url=>({ok:false,status:url.endsWith('/refresh')?401:503,headers:new Headers(),json:async()=>({error:url.endsWith('/refresh')?'unauthorized':'network'})});
  const session=createSession({http:origin,origin});
  const r=await resumeIdentity({session,client:{auth:{getSession:async()=>got}}});
  assert.equal(r.status,got.data?.session===null?'lost':'offline');assert.equal(session.hasAccount,true);assert.equal(session.account.id,account.id);
  assert.equal(JSON.parse(localStorage.getItem('hp3d.mp.v1'))[origin].refreshToken,'expired-fixture');session.dispose();
 }
});
test('R1 recovery never overwrites a newer account saved by another tab',async()=>{
 globals();const origin='http://127.0.0.1:9804',newer={id:'newer',displayName:'An Hải'};
 localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:'old-fixture',account}}));
 const c=ctx({ok:false,status:401,error:'unauthorized'});
 c.client.auth.getSession=async()=>{localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:'newer-fixture',account:newer}}));return {error:{code:'network'}};};
 assert.equal((await resumeIdentity(c)).status,'offline');assert.equal(JSON.parse(localStorage.getItem('hp3d.mp.v1'))[origin].account.id,'newer');
});
test('F7 flag-OFF legacy mapping: ok/recovered remember; offline/banned throw; lost/terms continue callback path',async()=>{
 globals();
 assert.equal(await enterIdentity(ctx({ok:true,account})),true);
 assert.equal(await enterIdentity(ctx({ok:false,status:401,error:'unauthorized'})),true);
 for(const code of ['network','banned'])await assert.rejects(enterIdentity(ctx({ok:false,error:code})),new RegExp(code));
 for(const code of ['terms_required','supabase_auth_required']){
  const c=ctx({ok:false,error:code});let gets=0;c.client.auth.getSession=async()=>({data:{session:code==='supabase_auth_required'&&gets++===0?null:identity}});
  assert.equal(await enterIdentity(c),true);assert.equal(c.calls.anonymous,0);
 }
});
test('R7/R20 card callback leaves wardrobe merging to its owner; legacy callback keeps its existing write',async()=>{
 globals();const profile={gender:'male',outfit:'fixture-coat',tint:12};
 localStorage.setItem('hp3d.appearance.v1',JSON.stringify(profile));
 const c=ctx({ok:true});
 assert.equal((await identityCallback(c,{remember:false})).status,'entered');
 assert.deepEqual(JSON.parse(localStorage.getItem('hp3d.appearance.v1')),profile);
 assert.equal((await identityCallback(c)).status,'entered');
 assert.deepEqual(JSON.parse(localStorage.getItem('hp3d.appearance.v1')),{gender:'female'});
});

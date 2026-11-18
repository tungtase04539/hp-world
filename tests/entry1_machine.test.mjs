await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { createEntryMachine, loadEntryOptions, nameSuggestions, ENTRY_DRAFT } = await import('../js/entry_v2_machine.js');
function fixture(extra={}) {
 const calls={signup:0,exchange:[],refresh:0,enter:[],build:0,events:[],genders:[],fail:0,signout:[],oauth:[],link:0,forgot:0,closed:0,fade:0},writes=[],jobs=new Map();let serial=0,account=extra.account||null,identity=extra.identity||null;
 const session={get hasAccount(){return !!account;},get account(){return account;},refresh:async()=>{calls.refresh++;return {ok:true,account};},forget(){calls.forgot++;account=null;},exchangeIdentity:async(token,body)=>{calls.exchange.push(body);account={id:'same',displayName:'An Cảng',gender:body?.gender??0};return {ok:true,account};}};
 const auth={getSession:async()=>({data:{session:identity}}),signInAnonymously:async()=>{calls.signup++;identity={access_token:'fixture',user:{id:'same',is_anonymous:true}};return {data:{session:identity}};},signOut:async options=>{calls.signout.push(options);identity=null;return {};},signInWithOAuth:async options=>{calls.oauth.push(options);return {};}};
 const ctx={session,client:{auth},options:{enabled:true,policyVersion:'policy-fixture',siteKey:'public-fixture'}};
 const deps={account,loadContext:async()=>({ctx,kind:extra.kind||'online'}),resume:async()=>{calls.refresh++;return {status:'ok',account};},callback:async()=>({status:'entered',account:{id:'same',displayName:'An Cảng'}}),captchaToken:async()=> 'fixture-captcha',
  signInIdp:(client,redirectTo)=>client.auth.signInWithOAuth({provider:'google',options:{redirectTo}}),
  timers:{setTimeout(fn,ms){jobs.set(++serial,{fn,ms});return serial;},clearTimeout(k){jobs.delete(k);}},storage:{getItem:()=>null,setItem:(k,v)=>writes.push([k,v])},
  startBuild:()=>calls.build++,requestEnter:mode=>calls.enter.push(mode),markEntered:()=>calls.events.push('mark'),dispatchEntered:d=>calls.events.push(d),gender:(g,c)=>calls.genders.push([g,c]),failMarker:()=>calls.fail++,close:()=>calls.closed++,fade:()=>calls.fade++,idpLink:async()=>calls.link++,redirectTo:'http://localhost/',now:()=>new Date('2026-11-16T00:00:00Z'),...extra.deps};
 const machine=createEntryMachine(deps);return {machine,calls,ctx,jobs,writes,setAccount:a=>account=a,setIdentity:i=>identity=i};
}
const submit=f=>f.machine.submit({nickname:'An Cảng',birthYear:2000,trusted:true});
test('R8/R9 new player: ready before Play never starts; verified exchange plus armed/ready enters once; fade only on reveal',async()=>{
 const f=fixture();await f.machine.open();f.machine.ready();f.machine.arm();assert.deepEqual(f.calls.enter,[]);assert.equal(f.calls.signup,0);
 await submit(f);assert.deepEqual(f.calls.enter,['online']);assert.equal(f.calls.fade,0);assert.equal(f.machine.snapshot.state,'entering');
 f.machine.arm();f.machine.ready();assert.equal(f.calls.enter.length,1);f.machine.started();assert.equal(f.calls.closed,0);
 f.machine.reveal();assert.equal(f.calls.fade,1);f.machine.started();assert.equal(f.calls.closed,1);
 assert.deepEqual(f.calls.exchange,[{nickname:'An Cảng',birthYear:2000,gender:0,acceptTerms:true,policyVersion:'policy-fixture'}]);
});
test('R8 early Play waits for ready and preserves the waiting-build form',async()=>{
 const f=fixture();await f.machine.open();await submit(f);assert.equal(f.machine.snapshot.phase,'waiting-build');assert.equal(f.machine.snapshot.state,'pressed-waiting');assert.equal(f.calls.enter.length,0);f.machine.progress(63);assert.equal(f.machine.snapshot.pct,63);f.machine.ready();assert.equal(f.calls.enter.length,0);f.machine.arm();assert.equal(f.calls.enter.length,1);
});
test('R4/R5/R13 online card has no recovery API; Google is consent-first Supabase OAuth, never GIS/legacy',async()=>{
 const f=fixture();await f.machine.open();f.machine.idp();assert.equal(f.machine.snapshot.state,'idp-redirect');assert.equal(f.calls.oauth.length,0);
 await f.machine.idpContinue({trusted:false});assert.equal(f.calls.oauth.length,0);
 await f.machine.idpContinue({trusted:true});assert.deepEqual(f.calls.oauth,[{provider:'google',options:{redirectTo:'http://localhost/'}}]);assert.equal(f.calls.fail,1);assert.equal(f.calls.signup,0);
 const app=fixture({deps:{inAppBrowser:()=>true}});await app.machine.open({reason:'idp'});await app.machine.idpContinue({trusted:true});assert.equal(app.calls.oauth.length,0);
});
test('R13/F5 landing Google protects a stored anonymous guest with switch-confirm',async()=>{
 const f=fixture({account:{id:'same'},identity:{user:{id:'same',is_anonymous:true}}});await f.machine.open({reason:'idp'});assert.equal(f.machine.snapshot.state,'switch-confirm');assert.equal(f.calls.oauth.length,0);assert.equal(f.calls.build,0);
});
test('R12 switch guest: backup warning, link before marker fail; local-only signout and forget only after confirmation',async()=>{
 const f=fixture({account:{id:'same'},identity:{user:{id:'same',is_anonymous:true}},deps:{resume:async()=>({status:'offline',account:{id:'same'}})}});await f.machine.open();await f.machine.switchPlayer();assert.equal(f.machine.snapshot.linked,false);assert.equal(f.calls.forgot,0);f.machine.cancelSwitch();assert.equal(f.machine.snapshot.state,'returning-offline');
 await f.machine.switchPlayer();await f.machine.idpContinue({trusted:true,link:true});assert.equal(f.calls.link,1);assert.equal(f.calls.fail,1);
 await f.machine.confirmSwitch();assert.deepEqual(f.calls.signout,[{scope:'local'}]);assert.equal(f.calls.forgot,1);assert.equal(f.machine.snapshot.state,'building+form');
});
test('R12 linked character has the explicit signout warning',async()=>{
 const f=fixture({account:{id:'same'},identity:{user:{id:'same',is_anonymous:false}}});await f.machine.open();await f.machine.switchPlayer();assert.equal(f.machine.snapshot.linked,true);
});
test('R12 switching blocks auto-entry while SDK identity lookup is pending',async()=>{
 let lookup;const f=fixture({account:{id:'same'}});await f.machine.open();f.ctx.client.auth.getSession=()=>new Promise(r=>lookup=r);
 const switching=f.machine.switchPlayer();f.machine.ready();f.machine.arm();assert.equal(f.machine.snapshot.state,'switch-confirm');assert.equal(f.machine.snapshot.pending,true);assert.equal(f.calls.enter.length,0);
 lookup({data:{session:{user:{is_anonymous:true}}}});await switching;f.machine.cancelSwitch();assert.equal(f.calls.enter.length,1);
});
test('R12 an in-flight returning refresh cannot replace switch-confirm or save after sign-out',async()=>{
 let finish;const f=fixture({account:{id:'same'},deps:{resume:()=>new Promise(r=>finish=r)}});
 const opening=f.machine.open();await new Promise(r=>setImmediate(r));const switching=f.machine.switchPlayer();
 f.machine.ready();f.machine.arm();assert.equal(f.machine.snapshot.state,'switch-confirm');assert.equal(f.machine.snapshot.pending,true);await f.machine.confirmSwitch();assert.equal(f.calls.forgot,0);
 finish({status:'ok',account:{id:'same'}});await Promise.all([opening,switching]);assert.equal(f.machine.snapshot.state,'switch-confirm');assert.equal(f.calls.enter.length,0);
 await f.machine.confirmSwitch();assert.equal(f.calls.forgot,1);assert.equal(f.machine.snapshot.state,'building+form');assert.equal(f.calls.enter.length,0);
});
test('R12 local switch recreates the new-player verification after sign-out and forget',async()=>{
 let fresh=0;const f=fixture({account:{id:'same'},deps:{newPlayer:()=>{assert.equal(f.calls.forgot,1);assert.deepEqual(f.calls.signout,[{scope:'local'}]);fresh++;}}});
 await f.machine.open();await f.machine.switchPlayer();await f.machine.confirmSwitch();assert.equal(fresh,1);assert.equal(f.machine.snapshot.state,'building+form');
});
for(const [kind,account,state] of [['solo',null,'solo'],['legacy',null,'legacy-age'],['down',null,'solo-fallback'],['down',{id:'same'},'returning-offline']]) {
 test(`R15 state table: ${kind}, stored=${!!account} → ${state}`,async()=>{const f=fixture({kind,account});await f.machine.open();assert.equal(f.machine.snapshot.state,state);assert.equal(f.calls.signup,0);});
}
test('R8 solo-fallback enters solo, no identity exchange; playtime lock is checked',async()=>{
 const f=fixture({kind:'down'});await f.machine.open();f.machine.ready();f.machine.arm();await f.machine.solo({birthYear:2000,trusted:true});assert.deepEqual(f.calls.enter,['solo']);assert.equal(f.calls.exchange.length,0);assert.equal(f.calls.signup,0);
 const locked=fixture({kind:'down',deps:{soloLocked:()=>true}});await locked.machine.open();await locked.machine.solo({birthYear:2000,trusted:true});assert.equal(locked.machine.snapshot.error,'playtime_over');assert.equal(locked.calls.enter.length,0);
});
test('R20 legacy-age resolves the card once and releases warm-up without auto-start',async()=>{
 let released=0,legacy=0;const f=fixture({kind:'legacy',deps:{releaseWarmGate:()=>released++,legacy:()=>legacy++}});await f.machine.open();
 await f.machine.solo({birthYear:2000,trusted:true});f.machine.ready();f.machine.arm();assert.equal(legacy,1);assert.ok(released>0);assert.equal(f.calls.enter.length,0);assert.equal(f.calls.closed,1);assert.deepEqual(f.calls.events,[{identity:false,entry2:true}]);
});
test('R15 stored legacy account shows the age form and validates the year before handoff',async()=>{
 let handoffs=0;const f=fixture({kind:'legacy',account:{id:'same'},deps:{legacy:()=>handoffs++}});await f.machine.open();
 assert.equal(f.machine.snapshot.state,'legacy-age');assert.equal(f.machine.snapshot.returningCard,false);
 await f.machine.solo({birthYear:2020,trusted:true});assert.equal(f.machine.snapshot.error,'age_blocked');assert.equal(handoffs,0);assert.equal(f.calls.closed,0);
 await f.machine.solo({birthYear:2000,trusted:true});assert.equal(handoffs,1);assert.equal(f.calls.closed,1);assert.equal(f.calls.enter.length,0);
});
test('R14 returning terms accepts only trusted Enter and sends consent without name/year/gender',async()=>{
 const f=fixture({account:{id:'same'},identity:{access_token:'fixture',user:{id:'same'}},deps:{resume:async()=>({status:'terms_required',account:{id:'same'}})}});await f.machine.open();assert.equal(f.machine.snapshot.state,'returning-terms');await f.machine.terms({trusted:false});assert.equal(f.calls.exchange.length,0);await f.machine.terms({trusted:true});assert.deepEqual(f.calls.exchange,[{acceptTerms:true,policyVersion:'policy-fixture'}]);
});
test('R1/R13 returning offline has no Google transition; lost keeps account notice and switch path',async()=>{
 const f=fixture({account:{id:'same'},deps:{resume:async()=>({status:'offline',account:{id:'same'}})}});await f.machine.open();f.machine.idp();assert.equal(f.machine.snapshot.state,'returning-offline');
 const lost=fixture({account:{id:'same'},deps:{resume:async()=>({status:'lost',account:{id:'same'}})}});await lost.machine.open();assert.equal(lost.machine.snapshot.state,'building+form');assert.equal(lost.machine.snapshot.lost,true);assert.equal(lost.machine.snapshot.account.id,'same');
});
for(const code of ['nick_taken','nick_invalid','nickname_invalid','age_blocked','captcha_failed','registration_closed','maintenance','rate_limited','network','timeout','identity_conflict','banned','anonymous_provider_disabled','other_code']) {
 test(`R9 inline error ${code} keeps card, typed data, and never fades`,async()=>{
  const f=fixture();f.ctx.session.exchangeIdentity=async()=>({ok:false,error:code});await f.machine.open();await submit(f);assert.equal(f.machine.snapshot.error,code);assert.equal(f.machine.snapshot.name,'An Cảng');assert.equal(f.calls.fade,0);assert.equal(f.calls.closed,0);assert.equal(f.calls.enter.length,0);
  if(code.startsWith('nick')){assert.equal(f.machine.snapshot.field,'name');for(const n of f.machine.snapshot.suggestions)assert.ok(nameSuggestions('An Cảng').includes(n));}
  if(code==='age_blocked')assert.equal(f.machine.snapshot.field,'year');
 });
}
test('R10 verifying stays distinct from build progress until captcha resolves; token timeout is 60000',async()=>{
 let token;const f=fixture({deps:{captchaToken:ms=>{assert.equal(ms,60000);return new Promise(r=>token=r);}}});await f.machine.open();const p=submit(f);await new Promise(r=>setImmediate(r));assert.equal(f.machine.snapshot.phase,'verifying');f.machine.progress(100);assert.equal(f.machine.snapshot.phase,'verifying');token('verified');await p;
});
test('R11 two tabs share a lock/storage: one anonymous sign-in and one declared exchange',async()=>{
 let tail=Promise.resolve(), shared=null, signup=0,exchanges=0;
 const locks={request:(_name,fn)=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;}};
 const a=fixture({deps:{locks}}),b=fixture({deps:{locks}});
 for(const f of [a,b]){Object.defineProperty(f.ctx.session,'hasAccount',{get:()=>!!shared});Object.defineProperty(f.ctx.session,'account',{get:()=>shared});f.ctx.client.auth.signInAnonymously=async()=>{signup++;return {data:{session:{access_token:'fixture'}}};};f.ctx.session.exchangeIdentity=async()=>{exchanges++;shared={id:'same'};return {ok:true,account:shared};};}
 await Promise.all([a.machine.open(),b.machine.open()]);await Promise.all([submit(a),submit(b)]);assert.equal(signup,1);assert.equal(exchanges,1);assert.equal(b.machine.snapshot.state,'returning');
});
test('R17 no trusted activation means no declaration; storage drafts have only name/gender, never year',async()=>{
 const f=fixture();await f.machine.open();await f.machine.submit({nickname:'An Cảng',birthYear:2000,trusted:false});assert.equal(f.calls.exchange.length,0);await submit(f);
 for(const [k,v]of f.writes){assert.equal(k,ENTRY_DRAFT);assert.deepEqual(Object.keys(JSON.parse(v)).sort(),['gender','name']);assert.doesNotMatch(v,/2000|birthYear|year/);}
 assert.equal('birthYear' in f.machine.snapshot,false);
});
test('R11 a cross-tab account arriving during SDK getSession resumes without a second declaration',async()=>{
 const f=fixture();await f.machine.open();
 f.ctx.client.auth.getSession=async()=>{f.setAccount({id:'same',displayName:'An Cảng'});return {data:{session:{access_token:'fixture',user:{id:'same'}}}};};
 await submit(f);assert.equal(f.calls.signup,0);assert.equal(f.calls.exchange.length,0);assert.equal(f.machine.snapshot.state,'returning');assert.equal(f.calls.refresh,1);
});
test('R20 singleton open, callback wins recovery and needs gesture before one build',async()=>{
 const f=fixture();await f.machine.open({reason:'callback',recovery:{entry2:true,entered:true}});await f.machine.open({reason:'recovery'});assert.equal(f.calls.build,0);assert.equal(f.machine.snapshot.callbackGesture,true);await f.machine.submit({trusted:true});assert.equal(f.calls.build,1);f.machine.ready();f.machine.arm();assert.equal(f.calls.enter.length,1);assert.equal(f.calls.events.filter(x=>x.entry2).length,1);
});
test('R7/R20 callback latches account gender when the saved key is absent or invalid, and keeps a valid saved choice',async()=>{
 for(const [saved,accountGender,expected] of [[null,1,'female'],['invalid',1,'female'],['male',1,'male'],['female',0,'female']]){
  let current=saved;
  const f=fixture({deps:{savedGender:()=>current,gender:g=>{current=g;},callback:async()=>({status:'entered',account:{id:'same',gender:accountGender}})}});
  await f.machine.open({reason:'callback'});assert.equal(f.calls.build,0);assert.equal(f.machine.snapshot.gender,expected);assert.equal(current,expected);
  await f.machine.submit({trusted:true});assert.equal(f.machine.snapshot.gender,expected);assert.equal(f.calls.build,1);
 }
});
test('R20 callback form starts building only on its first card gesture; recovery form has no stored year',async()=>{
 const f=fixture({deps:{callback:async()=>({status:'form',error:'age_blocked'})}});await f.machine.open({reason:'callback'});assert.equal(f.calls.build,0);f.machine.gesture();f.machine.gesture();assert.equal(f.calls.build,1);
 // hotfix phone-D: a killed boot rebuilds only after a player gesture (brand.js passes tapped:true from the Vào phố tap).
 const r=fixture();await r.machine.open({reason:'recovery',recovery:{entry2:true,entered:false}});assert.equal(r.machine.snapshot.state,'building+form');assert.equal(r.calls.build,0);r.machine.gesture();r.machine.gesture();assert.equal(r.calls.build,1);assert.equal('birthYear' in r.machine.snapshot,false);
 const t=fixture();await t.machine.open({reason:'recovery',recovery:{entry2:true,entered:false,tapped:true}});assert.equal(t.calls.build,1);
});
test('F6 start watchdog gives retry and home after swallowed click; no premature fade',async()=>{
 const f=fixture();await f.machine.open();await submit(f);f.machine.ready();f.machine.arm();const job=[...f.jobs.values()].find(j=>j.ms===3000);job.fn();assert.equal(f.machine.snapshot.error,'start_blocked');assert.equal(f.machine.snapshot.pending,false);assert.equal(f.calls.fade,0);await f.machine.retry();assert.equal(f.calls.enter.length,2);
});
test('F6 a slow body that eventually reveals succeeds even after the start watchdog',async()=>{
 const f=fixture();await f.machine.open();await submit(f);f.machine.ready();f.machine.arm();[...f.jobs.values()].find(j=>j.ms===3000).fn();
 f.machine.reveal();assert.equal(f.calls.fade,1);f.machine.started();assert.equal(f.calls.closed,1);
});
test('R15 Play while options are pending stays connecting, then respects server-down fallback',async()=>{
 let load;const f=fixture({deps:{loadContext:()=>new Promise(r=>load=r)}});const opened=f.machine.open();
 const pressed=submit(f);assert.equal(f.machine.snapshot.phase,'connecting');assert.equal(f.calls.signup,0);
 load({kind:'down',ctx:f.ctx});await Promise.all([opened,pressed]);assert.equal(f.machine.snapshot.state,'solo-fallback');assert.equal(f.calls.exchange.length,0);
});
test('R11 all secondary actions remain blocked while local signout is pending',async()=>{
 let finish;const f=fixture({account:{id:'same'},deps:{resume:async()=>({status:'offline',account:{id:'same'}})}});await f.machine.open();await f.machine.switchPlayer();
 f.ctx.client.auth.signOut=()=>new Promise(r=>finish=r);const p=f.machine.confirmSwitch();assert.equal(f.machine.snapshot.pending,true);
 f.machine.home();assert.equal(f.calls.fail,0);await f.machine.confirmSwitch();finish({});await p;assert.equal(f.machine.snapshot.pending,false);
});
test('F9 all terminal paths release warm gate; TIER 1 returning needs no additional input',async()=>{
 let releases=0;const f=fixture({account:{id:'same'},deps:{releaseWarmGate:()=>releases++}});await f.machine.open();assert.equal(releases,1);f.machine.ready();f.machine.arm();assert.equal(f.calls.enter.length,1);
});
test('R15 options timeout uses 6s and one retry; successful disabled options are preserved',async()=>{
 let attempts=0;const tasks=[];const timers={setTimeout(fn,ms){assert.equal(ms,6000);tasks.push(fn);return tasks.length;},clearTimeout(){}};
 const p=loadEntryOptions({identityOptions:()=>{attempts++;return new Promise(()=>{});}},timers);tasks.shift()();await new Promise(r=>setImmediate(r));tasks.shift()();assert.equal((await p).error,'timeout');assert.equal(attempts,2);
 assert.deepEqual(await loadEntryOptions({identityOptions:async()=>({ok:true,body:{enabled:false}})}),{ok:true,body:{enabled:false}});
});
test('R15 retry reclassifies options as offline, legacy-age or online without losing form data',async()=>{
 let kind='down';const f=fixture({deps:{loadContext:async()=>({kind,ctx:f.ctx})}});await f.machine.open();f.machine.setName('An Phượng');
 await f.machine.retry();assert.equal(f.machine.snapshot.state,'solo-fallback');
 kind='legacy';await f.machine.retry();assert.equal(f.machine.snapshot.state,'legacy-age');
 kind='online';await f.machine.retry();assert.equal(f.machine.snapshot.state,'building+form');assert.equal(f.machine.snapshot.name,'An Phượng');
});

await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {withTestDOM,turn,deferred}=await import('../../tools/qa/i1d_test_support.mjs');
const {createRouter}=await import('../../server/src/http/router.js');
const {register}=await import('../../server/src/api/shuttle.js');
const {createRegistry}=await import('../../js/shuttle/registry.js');
const {createSoloShuttle}=await import('../../js/shuttle/solo_store.js');
const {createI1ClientPorts}=await import('../../js/v2/integration/ports.js');
const {emit,on,addInteraction}=await import('../../js/gamehooks.js');

function source(file){return process.env.NQPOLISH1_BASE?execFileSync('git',['show',process.env.NQPOLISH1_BASE+':'+file],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000}):readFileSync(new URL('../../'+file,import.meta.url),'utf8');}
const extUrl=new URL('../../js/shuttle/ext_b.js',import.meta.url);
// Run the real polling/lifetime code; visual game modes remain unmounted.
const visual={on,addInteraction,createNetRun(){},createDailyRun(){},SHUTTLE_COURT:{x:0,z:0},
  createDuoSpectator:()=>({destroy(){}}),installModesStyle(){},bText:key=>key,uiPlain:value=>value};
const installB=new Function('deps','const {'+Object.keys(visual).join(',')+'}=deps;'+source('js/shuttle/ext_b.js').replace(/^import .*;\n/gm,'').replaceAll('export ','').replaceAll('import.meta.url',JSON.stringify(extUrl.href))+';return install;')(visual);
const indexUrl=new URL('../../js/shuttle/index.js',import.meta.url);
const indexSource=source('js/shuttle/index.js').replace(/^import .*;\n/gm,'').replaceAll('export ','').replaceAll('import.meta.url',JSON.stringify(indexUrl.href));
const account=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');

async function fixture(fn,{eligible=false,refusal=null,poll=true}={}){
  return withTestDOM(async({doc})=>{
    const saved={fetch:globalThis.fetch,MutationObserver:globalThis.MutationObserver,performance:globalThis.performance};
    let at=1000,id=account(1),canPlay=eligible,gate=refusal,hold=null;
    const requests=[],http=createRouter(),services={sessions:{byAccount:new Map()},auth:{verifyAccess:async()=>({sub:id})},quest3Authority:{context:async()=>({canPlay,dailyLimitReached:gate==='daily_limit'})}};
    const q={one:async sql=>sql.includes('FROM accounts')?{id}:sql.includes('AS total')?{total:0,rank:1}:null,query:async()=>({rows:[]})};
    register({http,db:{...q,tx:fn=>fn(q)},nowMs:()=>Date.parse('2026-11-18T12:00:00+07:00'),has:k=>k in services,get:k=>services[k],provide:(k,v)=>services[k]=v,timers:{every(){}}});
    Object.assign(globalThis,{MutationObserver:doc.defaultView.MutationObserver,performance:{now:()=>at},fetch:async(url,options)=>{
      const row={request:JSON.parse(options.body),account:id};requests.push(row);
      if(hold)await hold.promise;
      let result;
      if(gate==='network')throw Error('fixture network');
      if(gate==='service_unavailable')result={status:503,body:{error:gate}};
      else await http.handle({path:new URL(url).pathname,method:options.method,query:'',headers:options.headers,body:async()=>Buffer.from(options.body)},
        {sent:false,aborted:false,send(status,_headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
      Object.assign(row,result);return {ok:result.status===200,status:result.status,json:async()=>result.body};
    }});
    const session={get account(){return {id};},accessToken:async()=> 'fixture-only'},net={online:true,conn:'live',cfg:{http:'http://shuttle.fixture',origin:'fixture'},session,economyAccountId:()=>id};
    const ctx={net,tier:0,pState:{pos:{x:-247.599,y:2,z:284.695}},releaseKeys(){}};
    const registry=createRegistry();registry.toast=()=>{};
    // PUBFIX1 H02: only an active gameplay session can establish the NQPOLISH1 refusal cache.
    const deps={on,registry,createSoloShuttle,createI1ClientPorts,installB:poll?installB:()=>{},installC(){},createShuttleController:()=>({context:ctx,destroy(){}})};
    const init=new Function('deps','const {'+Object.keys(deps).join(',')+'}=deps;'+indexSource+';return initShuttle;')(deps);
    let api;
    try{api=init(ctx);await turn();await fn({api,ctx,requests,setEligible:v=>canPlay=v,setRefusal:v=>gate=v,account:n=>id=account(n),advance:async()=>{at+=30001;emit('frame',.1);await turn();},hold:()=>{hold=deferred();return hold;}});}
    finally{api?.destroy();Object.assign(globalThis,saved);}
  });
}
test('NQPOLISH1 first real-router 403 not_eligible stops all shuttle requests for that account session',()=>fixture(async f=>{
  assert.equal(f.requests.length,1);assert.equal(f.requests[0].status,403);assert.equal(f.requests[0].body.error,'not_eligible');
  for(let i=0;i<9;i++)await f.advance();
  assert.equal(f.requests.length,1,'nine background polls must not repeat the denial');
  for(const body of [{action:'state'},{action:'daily_state'},{action:'bag',requestId:'fixture-bag'},{action:'start',level:1,requestId:'fixture-start'}])assert.deepEqual(await f.api.command(body),{ok:false,error:'not_eligible',code:'not_eligible',status:403});
  assert.equal(f.requests.length,1,'background polls and explicit callers must share the refusal');
  f.ctx.net.online=false;assert.equal((await f.api.getProgress()).ok,true,'solo remains usable');
  f.ctx.net.online=true;await f.api.getProgress();assert.equal(f.requests.length,1,'reconnecting the same account does not restart denied requests');
  f.account(2);f.setEligible(true);assert.equal((await f.api.getProgress()).ok,true);assert.equal(f.requests.length,2,'another account is checked independently');
}));
test('NQPOLISH1 background daily_state carries the required request id through the real router/service',()=>fixture(async f=>{
  assert.equal(f.requests.length,1);assert.equal(f.requests[0].status,200,JSON.stringify(f.requests[0]));
  assert.equal(f.requests[0].body.ok,true);assert.match(f.requests[0].request.requestId,/^[a-zA-Z0-9_-]{8,80}$/);await f.advance();assert.equal(f.requests[1].status,200);
},{eligible:true}));
for(const error of ['network','service_unavailable','daily_limit'])test('NQPOLISH1 '+error+' remains retryable and never becomes a permanent eligibility refusal',()=>fixture(async f=>{
  assert.equal((await f.api.getProgress()).ok,false);f.setRefusal(null);f.setEligible(true);assert.equal((await f.api.getProgress()).ok,true);assert.equal(f.requests.length,2);
},{refusal:error,poll:false}));
test('NQPOLISH1 an old in-flight account refusal cannot poison the replacement account',()=>fixture(async f=>{
  const held=f.hold(),old=f.api.getProgress();await turn();f.account(2);held.resolve();
  assert.equal((await old).error,'account_changed');assert.equal(f.requests[0].status,403);
  f.setEligible(true);assert.equal((await f.api.getProgress()).ok,true);
},{poll:false}));

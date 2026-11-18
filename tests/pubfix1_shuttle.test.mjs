await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
import {gitHas} from './helpers/env_gate.mjs';
const {execFileSync}=await import('node:child_process');
const {withTestDOM,turn,deferred}=await import('../tools/qa/i1d_test_support.mjs');
const {createRouter}=await import('../server/src/http/router.js');
const {register}=await import('../server/src/api/shuttle.js');
const {createRegistry}=await import('../js/shuttle/registry.js');
const {createSoloShuttle}=await import('../js/shuttle/solo_store.js');
const {createI1ClientPorts}=await import('../js/v2/integration/ports.js');
const {emit,on,addInteraction}=await import('../js/gamehooks.js');

function source(file){return process.env.PUBFIX1_BASE?(assert.ok(gitHas(process.env.PUBFIX1_BASE+':'+file)),execFileSync('git',['show',process.env.PUBFIX1_BASE+':'+file],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:30000})):readFileSync(new URL('../'+file,import.meta.url),'utf8');}
const extUrl=new URL('../js/shuttle/ext_b.js',import.meta.url);
// Run the real polling/lifetime code; visual game modes remain unmounted.
const visual={on,addInteraction,createNetRun(){},createDailyRun(){},SHUTTLE_COURT:{x:0,z:0},
  createDuoSpectator:()=>({destroy(){}}),installModesStyle(){},bText:key=>key,uiPlain:value=>value};
const installB=new Function('deps','const {'+Object.keys(visual).join(',')+'}=deps;'+source('js/shuttle/ext_b.js').replace(/^import .*;\n/gm,'').replaceAll('export ','').replaceAll('import.meta.url',JSON.stringify(extUrl.href))+';return install;')(visual);
const indexUrl=new URL('../js/shuttle/index.js',import.meta.url);
const indexSource=source('js/shuttle/index.js').replace(/^import .*;\n/gm,'').replaceAll('export ','').replaceAll('import.meta.url',JSON.stringify(indexUrl.href));
const account=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');

async function fixture(fn,{eligible=false,refusal=null,poll=true,conn='live'}={}){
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
    const session={get account(){return {id};},accessToken:async()=> 'fixture-only'},net={online:true,conn,cfg:{http:'http://shuttle.fixture',origin:'fixture'},session,economyAccountId:()=>id};
    const ctx={net,tier:0,pState:{pos:{x:-247.599,y:2,z:284.695}},releaseKeys(){}};
    const registry=createRegistry();registry.toast=()=>{};
    // PUBFIX1 H02: only an active gameplay session can establish the NQPOLISH1 refusal cache.
    const deps={on,registry,createSoloShuttle,createI1ClientPorts,installB:poll?installB:()=>{},installC(){},createShuttleController:()=>({context:ctx,destroy(){}})};
    const init=new Function('deps','const {'+Object.keys(deps).join(',')+'}=deps;'+indexSource+';return initShuttle;')(deps);
    let api;
    try{api=init(ctx);await turn();await fn({api,ctx,requests,setConn:v=>net.conn=v,setEligible:v=>canPlay=v,setRefusal:v=>gate=v,account:n=>id=account(n),advance:async()=>{at+=30001;emit('frame',.1);await turn();},hold:()=>{hold=deferred();return hold;}});}
    finally{api?.destroy();Object.assign(globalThis,saved);}
  });
}
test('PUBFIX1 H02 a pre-ACTIVE eligibility refusal cannot poison the live session',()=>fixture(async f=>{
  await f.api.getProgress();f.setConn('live');f.setEligible(true);await f.advance();
  const p=await f.api.getProgress();assert.equal(p.ok,true,JSON.stringify(p));
  assert.ok(f.requests.every(r=>r.status===200),'preloads wait for ACTIVE instead of asking an ineligible session');
},{conn:'joining',poll:false}));
test('PUBFIX1 H02 an ACTIVE not_eligible refusal retains NQPOLISH1 backoff across reconnect',()=>fixture(async f=>{
  assert.equal((await f.api.getProgress()).error,'not_eligible');const n=f.requests.length;
  for(let i=0;i<5;i++)await f.advance();assert.equal(f.requests.length,n);
  f.setConn('lost');await f.advance();f.setConn('live');await f.advance();await f.api.getProgress();assert.equal(f.requests.length,n);
},{poll:false}));
test('PUBFIX1 H02 loss of ACTIVE while a request is in flight does not cache its refusal',()=>fixture(async f=>{
  const hold=f.hold(),p=f.api.getProgress();await turn();f.setConn('lost');await f.advance();hold.resolve();await p;
  f.setEligible(true);f.setConn('live');await f.advance();assert.equal((await f.api.getProgress()).ok,true);
},{poll:false}));

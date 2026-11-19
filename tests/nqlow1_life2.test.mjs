import { gitHas } from './helpers/env_gate.mjs';
// SHIP 19/11 (tests/e10_hermetic_census): tệp này đọc đối tượng Git ghim; thiếu đối tượng thì báo ENV rõ ràng thay vì lỗi khó hiểu.
for (const spec of [process.env.NQTAIL1_BASE, process.env.NQLOW1_BASE].filter(Boolean)) if (!gitHas(spec + '^{commit}')) throw new Error('ENV: thiếu đối tượng Git ' + spec);
await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const vm=await import('node:vm');
const {execFileSync}=await import('node:child_process');
const base=process.env.NQLOW1_BASE;
const source=base?execFileSync('git',['show',base+':js/net/net.js'],{encoding:'utf8',timeout:10000}):fs.readFileSync(new URL('../js/net/net.js',import.meta.url),'utf8');
const method=source.slice(source.indexOf('    async life2('),source.indexOf('    async life(body'));
function fixture(over={}){
  const requests=[],scope={mode:'online',conn:'live',started:true,readySent:true,freshSession:false,connEpoch:1,cfg:{http:'http://127.0.0.1'},AbortSignal,session:{account:{id:'fixture'},accessToken:async()=> 'fixture-only'},fetch:async(_url,init)=>{requests.push(init.method);return {ok:true,json:async()=>({items:[]})};},...over};
  const context=vm.createContext(scope),api=vm.runInContext('({'+method+'})',context);
  return {api,requests,scope};
}
test('L4 WELCOME before READY/keyframe performs no life2 HTTP request',async()=>{
  for(const state of [{started:false,readySent:false,freshSession:true},{started:true,readySent:true,freshSession:true}]){
    const f=fixture(state);assert.equal((await f.api.life2()).ok,false);assert.deepEqual(f.requests,[]);
    f.scope.started=true;f.scope.readySent=true;f.scope.freshSession=false;
    assert.equal((await f.api.life2()).ok,true);assert.deepEqual(f.requests,['GET']);
  }
});
test('L4 resumed active connection permits GET/POST, reconnect during token wait stays quiet',async()=>{
  const f=fixture();assert.equal((await f.api.life2()).ok,true);assert.equal((await f.api.life2({action:'bag'})).ok,true);
  f.scope.session.accessToken=async()=>{f.scope.connEpoch++;f.scope.freshSession=true;return 'fixture-only';};
  assert.equal((await f.api.life2()).ok,false);assert.deepEqual(f.requests,['GET','POST']);
});
test('L4 changing account during token wait cannot send another account request',async()=>{
  const f=fixture();f.scope.session.accessToken=async()=>{f.scope.session.account={id:'other'};return 'fixture-only';};
  assert.equal((await f.api.life2()).error,'account_changed');assert.deepEqual(f.requests,[]);
});
test('L4 genuine server denials keep their status and never retry commands',async()=>{
  let calls=0;const f=fixture({fetch:async()=>{calls++;return {ok:false,status:403,json:async()=>({error:'not_eligible'})};}});
  const r=await f.api.life2({action:'buy'});assert.equal(r.status,403);assert.equal(r.error,'not_eligible');assert.equal(calls,1);
});

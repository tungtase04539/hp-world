import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Exercise the actual adapter's asynchronous session boundary, as economy_review does.
const source=fs.readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8');
const start=source.indexOf('    async club('),end=source.indexOf('\n    },',start);
const method=source.slice(start,end+7).trim().replace(/,$/,'');
const build=Function('session','fetch','state','cfg',`let mode=state.mode,conn=state.conn;return {api:({${method}}),disconnect(){conn='closed';}};`);
test('club reads/writes stay quiet while offline, reconnecting or changing accounts during token refresh',async()=>{
 for(const body of [undefined,{kind:'disband',reqId:'same-request'}]){
  let requests=0,release;const session={account:{id:'A'},accessToken:()=>new Promise(r=>release=r)};
  for(const state of [{mode:'offline',conn:'live'},{mode:'online',conn:'closed'}]){
   const {api}=build(session,()=>requests++,state,{http:''});assert.equal((await api.club(body)).error,'offline');
  }
  const active=build(session,()=>requests++,{mode:'online',conn:'live'},{http:''});
  const changed=active.api.club(body);session.account={id:'B'};release('token-for-B');assert.equal((await changed).error,'account_changed');
  const disconnected=active.api.club(body);active.disconnect();release('token');assert.equal((await disconnected).error,'offline');assert.equal(requests,0);
 }
});
test('club response cannot cross account boundary after HTTP completed',async()=>{
 let release;const session={account:{id:'A'},accessToken:async()=> 'token'};
 const {api}=build(session,async()=>({ok:true,status:200,json:()=>new Promise(r=>release=r)}),{mode:'online',conn:'live'},{http:''});
 const pending=api.club();while(!release)await new Promise(r=>setImmediate(r));session.account={id:'B'};release({ok:true,accountId:'A'});
 assert.equal((await pending).error,'account_changed');
});

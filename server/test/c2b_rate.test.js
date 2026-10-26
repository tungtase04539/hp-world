import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRouter} from '../src/http/router.js';
import {register} from '../src/game/ratelimit.js';

function fixture() {
  const http=createRouter(), services=new Map();
  services.set('auth',{verifyAccess:async token=>{if(token==='bad')throw Error();return {sub:token};}});
  register({http,provide:(k,v)=>services.set(k,v),has:k=>services.has(k),get:k=>services.get(k),bus:{on(){}}});
  let bodies=0,handlers=0;
  for(const route of ['/v1/platform/party/chat','/v1/platform/photos','/v1/economy']) {
    http.post(route,()=>{handlers++;return {ok:true};});
    http.get(route,()=>{handlers++;return {ok:true};});
  }
  return {services,counts:()=>({bodies,handlers}),async call(path,token='one',method='POST',ip='127.0.0.1') {
    let result;
    const res={sent:false,aborted:false,send(status,headers,body){this.sent=true;result={status,headers,body:JSON.parse(body)};}};
    await http.handle({path,method,ip,headers:{authorization:'Bearer '+token},body:async()=>{bodies++;return Buffer.from('{}');}},res);
    return result;
  }};
}
test('C2B shared account limit stops platform/economy writes before body and handler; other accounts and reads remain usable',async()=>{
  const f=fixture();
  for(let i=0;i<12;i++)assert.equal((await f.call(i%2?'/v1/economy':'/v1/platform/party/chat')).status,200);
  const before=f.counts();
  const denied=await f.call('/v1/economy');
  assert.equal(denied.status,429);assert.ok(Number(denied.headers['retry-after'])>=1);
  assert.deepEqual(f.counts(),before);
  assert.equal((await f.call('/v1/economy','two')).status,200);
  assert.equal((await f.call('/v1/economy','one','GET')).status,200);
});
test('C2B image processing has its own account budget before body parsing',async()=>{
  const f=fixture();
  for(let i=0;i<2;i++)assert.equal((await f.call('/v1/platform/photos')).status,200);
  assert.equal((await f.call('/v1/platform/photos')).status,429);
  assert.deepEqual(f.counts(),{bodies:2,handlers:2});
});
test('C2B IP budget also bounds unsigned requests without trusting their subject',async()=>{
  const f=fixture();
  const l=f.services.get('ratelimit').http.platformIp;
  const {ipKey}=await import('../src/game/ratelimit.js');
  const key=ipKey('203.0.113.8');
  for(let i=0;i<200;i++)l.take(key);
  assert.equal((await f.call('/v1/economy','bad','POST','203.0.113.8')).status,429);
  assert.deepEqual(f.counts(),{bodies:0,handlers:0});
});

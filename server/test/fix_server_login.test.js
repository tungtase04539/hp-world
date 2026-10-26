import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register as rate} from '../src/game/ratelimit.js';
import {registerSupabase} from '../src/api/supabase.js';
test('shared public IP admits independent verified subjects; invalid tokens and subject retries are bounded',async()=>{
 const services=new Map(),routes=new Map();let verifies=0;
 const app={config:{env:'test',secrets:{recoveryPepper:'fixture'}},db:{},http:{get(){},post:(p,h)=>routes.set(p,h),use(){}},bus:{on(){}},has:k=>services.has(k),get:k=>services.get(k),provide:(k,v)=>services.set(k,v)};
 services.set('auth',{});services.set('supabaseConfig',{url:'https://example.invalid'});
 services.set('supabaseVerify',async token=>{verifies++;if(token==='bad')throw Object.assign(Error(),{status:401});return {sub:token,is_anonymous:true};});
 rate(app);registerSupabase(app);const call=token=>routes.get('/v1/auth/supabase/session')({ip:'203.0.113.44',json:{supabaseToken:token}});
 for(let i=0;i<30;i++)await assert.rejects(call('subject'+i),e=>e.code==='device_invalid');
 for(let i=0;i<19;i++)await assert.rejects(call('subject0'),e=>e.code==='device_invalid');
 await assert.rejects(call('subject0'),e=>e.status===429);
 for(let i=0;i<200;i++)await call('bad').catch(()=>{});
 const before=verifies;await assert.rejects(call('bad'),e=>e.status===429);assert.equal(verifies,before);
});
test('production game schema fails closed when identity configuration is missing',()=>{
 assert.throws(()=>registerSupabase({config:{env:'production',db:{schema:'game'}},has:k=>k==='supabaseConfig',get:()=>null}),/configuration required/);
});

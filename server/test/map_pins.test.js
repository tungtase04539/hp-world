import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from '../src/social/map_pins.js';

const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
function fixture() {
  const post=new Map(),get=new Map(), bands=new Map([[A,'18+'],[B,'16-17']]);let friends=true,blocked=false;
  const services={ auth:{verifyAccess:async(token)=>({accountId:token==='A'?A:B})},friends:{ list:async(id)=>id===A?[{fno:7,friendId:B}]:[{fno:7,friendId:A}],isFriend:async()=>friends },chat:{loadAccount:async()=>new Set(),isBanned:async()=>false},playtime:{blocked:async()=>({blocked:false})} };
  const app={ http:{post:(p,f)=>post.set(p,f),get:(p,f)=>get.set(p,f)},db:{one:async(_q,[id])=>({age_band:bands.get(id),status:'active'})},has:(x)=>!!services[x],get:(x)=>services[x],bus:{on(){}},timers:{every(){}} };
  register(app,{blocked:()=>blocked});
  const req=(token,body)=>({headers:{authorization:'Bearer '+token},json:body});
  return { send:(body)=>post.get('/v1/map/pins')(req('A',body)),inbox:()=>get.get('/v1/map/pins')(req('B')),bands,setFriends:(v)=>{friends=v;},setBlocked:(v)=>{blocked=v;} };
}
test('ghim chia sẻ chỉ tới bạn 16+, ghi chú không đi qua máy chủ; quyền được kiểm lại khi nhận',async()=>{
  const f=fixture();
  assert.deepEqual(await f.send({fno:7,pin:{x:12,z:30,color:'#e45b3e',note:'địa chỉ riêng'}}),{sent:true});
  assert.deepEqual(await f.inbox(),{pins:[{x:12,z:30,color:'#e45b3e'}]});
  await f.send({fno:7,pin:{x:12,z:30,color:'#e45b3e'}});f.bands.set(B,'14-15');
  assert.deepEqual(await f.inbox(),{pins:[]});
});
test('máy chủ từ chối tuổi dưới 16, hết tình bạn, chặn, và toạ độ sai',async()=>{
  const f=fixture(),send=()=>f.send({fno:7,pin:{x:12,z:30,color:'#e45b3e'}});
  f.bands.set(A,'14-15');await assert.rejects(send(),(e)=>e.status===403);
  f.bands.set(A,'18+');f.setFriends(false);await assert.rejects(send(),(e)=>e.status===403);
  f.setFriends(true);f.setBlocked(true);await assert.rejects(send(),(e)=>e.status===403);
  f.setBlocked(false);await assert.rejects(f.send({fno:7,pin:{x:Infinity,z:30,color:'#e45b3e'}}),(e)=>e.status===400);
});

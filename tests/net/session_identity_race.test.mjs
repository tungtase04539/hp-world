import test from 'node:test';
import assert from 'node:assert/strict';
import {createSession} from '../../js/net/session.js';

test('lost rotation recovers through verified identity without replaying the revoked token or switching account',async()=>{
 const descriptors=new Map(['document','window','localStorage','fetch'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const origin='https://game.test',account={id:'resident-1'},mem=new Map();let target=account.id,refreshes=0,exchanges=0;
 const store={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
 const reset=()=>{mem.clear();store.setItem('phocang.identity.v1','present');store.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:'rotated-with-lost-response',account}}));};
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:store});
  Object.defineProperty(globalThis,'window',{configurable:true,value:{supabase:{createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:account.id},access_token:'verified-identity'}}})}})},addEventListener(){}}});
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({remove(){}}),head:{append:s=>queueMicrotask(()=>s.onload())}}});
  globalThis.fetch=async(url,init)=>{
   if(url.endsWith('/supabase/options'))return Response.json({enabled:true,url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture'});
   if(url.endsWith('/auth/refresh')){refreshes++;return Response.json({error:'refresh_race'},{status:409});}
   assert.ok(url.endsWith('/supabase/session'));exchanges++;
   assert.equal(JSON.parse(init.body).supabaseToken,'verified-identity');
   return Response.json({accessToken:'new-access',accessExpiresIn:900,refreshToken:'new-refresh',account:{id:target}});
  };
  reset();let session=createSession({http:origin,origin});assert.equal((await session.refresh()).ok,true);
  assert.equal(refreshes,1);assert.equal(exchanges,1);assert.equal(JSON.parse(store.getItem('hp3d.mp.v1'))[origin].refreshToken,'new-refresh');
  reset();target='another-resident';session=createSession({http:origin,origin});
  assert.equal((await session.refresh()).error,'identity_conflict');assert.equal(session.account.id,account.id);
  assert.equal(JSON.parse(store.getItem('hp3d.mp.v1'))[origin].refreshToken,'rotated-with-lost-response');
 }finally{for(const [k,d]of descriptors){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}
});

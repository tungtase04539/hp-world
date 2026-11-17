import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createSession } from '../js/net/session.js';
const origin='http://127.0.0.1:9804', key='hp3d.mp.v1';
const mem=new Map();
globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
globalThis.sessionStorage={getItem:()=>null};
globalThis.location={search:'?server='+origin,protocol:'http:'};
const account={id:'11111111-2222-4333-8444-555555555555',gender:'female'};
let identity={access_token:'supabase-fresh',user:{id:account.id}};
globalThis.window={supabase:{createClient:()=>({auth:{getSession:async()=>({data:{session:identity}})}})}};
globalThis.document={createElement:()=>({}),head:{append:s=>s.onload()}};
function saved(rt='old-refresh'){mem.set(key,JSON.stringify({[origin]:{refreshToken:rt,account}}));}
const response=(status,body)=>({ok:status===200,status,json:async()=>body,headers:{get:()=>null}});

test('D9 review R1: network failed resume must not inspect/create another identity',async()=>{
  const {enterIdentity}=await import('../js/entry.js');
  for (const ok of [true,false]) {
    let resumed=0;
    const ctx={session:{hasAccount:true,account,refresh:async()=>{resumed++;return {ok,error:'network'};}},client:{auth:{getSession:()=>assert.fail('must not inspect/create another identity')}}};
    if(ok)assert.equal(await enterIdentity(ctx),true);
    else await assert.rejects(enterIdentity(ctx),/network/);
    assert.equal(resumed,1);
  }
});

test('D9 review R1: legacy expired game refresh rejects before inspecting or exchanging identity',async()=>{
  const {enterIdentity}=await import('../js/entry.js');let anonymous=0,body;
  const ctx={session:{hasAccount:true,account,refresh:async()=>({ok:false,status:401,error:'unauthorized'}),exchangeIdentity:async(...args)=>{body=args;return {ok:true,account};}},client:{auth:{getSession:async()=>({data:{session:identity}}),signInAnonymously:()=>anonymous++}}};
  ctx.client.auth.getSession=()=>assert.fail('legacy refresh rejection must not inspect another identity');
  await assert.rejects(enterIdentity(ctx),/unauthorized/);assert.equal(body,undefined);assert.equal(anonymous,0);
});

test('D9 review: entry exchange -> new net session -> D14 refresh/join; expired access retries with current Supabase JWT',async()=>{
  mem.clear();identity={access_token:'supabase-fresh',user:{id:account.id}};
  let refreshes=0,joins=0;
  globalThis.fetch=async(url,init)=>{
    const body=init.body?JSON.parse(init.body):{};
    if(url.endsWith('/supabase/options'))return response(200,{enabled:true,url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture'});
    if(url.endsWith('/supabase/session'))return response(200,{accessToken:'entry-access',refreshToken:'entry-refresh',account});
    if(url.endsWith('/refresh')){
      // D14 requires this independently of the valid game refresh token.
      assert.equal(body.supabaseAccessToken,identity.access_token);
      assert.equal(body.refreshToken,refreshes===0?'entry-refresh':'rotated-1');
      refreshes++;return response(200,{accessToken:'game-'+refreshes,refreshToken:'rotated-'+refreshes,account});
    }
    if(url.endsWith('/join')){
      joins++;if(joins===1){identity.access_token='supabase-refreshed';return response(401,{error:'unauthorized'});}
      return response(200,{ticket:'joined'});
    }
    assert.fail(url);
  };
  const entry=createSession({http:origin,origin});
  assert.equal((await entry.exchangeIdentity('supabase-fresh')).ok,true);
  mem.set('phocang.identity.v1','sdk-session');
  const net=createSession({http:origin,origin});
  assert.equal((await net.join(1)).ticket,'joined');
  assert.equal(refreshes,2);assert.equal(JSON.parse(mem.get(key))[origin].account.id,account.id);
});

test('D9 review: missing/mismatched cloud identity and D14 auth rejection preserve recovery',async()=>{
  for(const candidate of [null,{access_token:'other',user:{id:'another-account'}}]){
    saved();mem.set('phocang.identity.v1','sdk-session');identity=candidate;
    globalThis.fetch=async()=>response(200,{enabled:true,url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture'});
    const session=createSession({http:origin,origin});assert.equal((await session.refresh()).ok,false);assert.equal(session.hasAccount,true);
  }
  mem.delete('phocang.identity.v1');saved();globalThis.fetch=async()=>response(401,{error:'supabase_auth_required'});
  const session=createSession({http:origin,origin});assert.equal((await session.refresh()).error,'supabase_auth_required');assert.equal(session.hasAccount,true);
});

test('D9 review: solo static import graph never loads js/net; front door guards import and Google callback',async()=>{
  const visited=new Set();
  async function walk(file){
    if(visited.has(file))return;visited.add(file);
    assert.equal(file.includes('/net/'),false,file);
    const src=await fs.readFile(file,'utf8');
    for(const m of src.matchAll(/(?:import|export)\s+(?:[^'";]*?from\s*)?['"](\.[^'"]+)['"]/g))await walk(path.posix.normalize(path.posix.join(path.posix.dirname(file),m[1])));
  }
  await walk('js/brand.js');await walk('js/entry.js');
  const brand=await fs.readFile('js/brand.js','utf8');
  assert.ok(brand.indexOf('if (PUBLIC_SOLO)')<brand.indexOf("await import('./entry.js')"));
  assert.match(brand,/if \(!PUBLIC_SOLO\) document\.querySelector\('\.brand-actions'\)\.append\(idp\)/);
  assert.match(brand,/if\(!PUBLIC_SOLO &&/);
});


test('D9 review: pinned PUBLIC_SOLO blocks auth with both clean and stale trusted server storage',async()=>{
  let src=await fs.readFile('js/entry.js','utf8');
  src=src.replace("from './solo.js'", "from 'data:text/javascript,export const PUBLIC_SOLO=true'");
  src=src.replace(/from '(\.[^']+)'/g,(_,p)=>"from '"+new URL(p,new URL('../js/entry.js',import.meta.url)).href+"'");
  const solo=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
  globalThis.fetch=()=>assert.fail('solo must not call auth');
  for(const stored of [false,true]){
    mem.clear();if(stored){mem.set('hp3d.server',origin);mem.set('hp3d.serverTrust','["127.0.0.1:9804"]');saved();}
    assert.equal(await solo.entryContext(),null);
    assert.equal(await solo.enterIdentity({}),false);
    await assert.rejects(solo.idpLink({}),/solo/);
  }
});

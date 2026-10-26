import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
const expectedCommit=execFileSync('git',['rev-parse',process.env.HPW_BUILDGUARD_COMMIT || 'HEAD'],{encoding:'utf8'}).trim();
const results=[];
for(const [name,port] of [['solo',11160],['online',11161]]) {
 const g=await openGame({port,quality:'lite',captureNetwork:true,blockServiceWorkers:true,extra:'&assetsrc=pages'});
 try {
  await g.pg.waitForTimeout(6000);
  const version=await g.pg.evaluate(async()=> (await (await fetch('./version.json')).json()).sha);
  assert.equal(version,expectedCommit);
  const authRequests=[];
  await g.ctx.route('https://jenbqabgxlnefxaoxeoc.supabase.co/**',async route=>{
   const req=route.request(),u=new URL(req.url());authRequests.push({path:u.pathname,method:req.method(),challenge:u.searchParams.get('code_challenge_method')});
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',is_anonymous:true,app_metadata:{provider:'anonymous',providers:['anonymous']},user_metadata:{},created_at:new Date().toISOString()};
   if(u.pathname.endsWith('/token')) {
    assert.equal(u.searchParams.get('grant_type'),'pkce');
    const body=req.postDataJSON();assert.equal(body.auth_code,'fixture-code');assert.ok(body.code_verifier?.length>=43);
    user.is_anonymous=false;user.app_metadata={provider:'google',providers:['anonymous','google']};
    return route.fulfill({json:{access_token:'fixture-linked',refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,user},headers});
   }
   if(u.pathname.endsWith('/signup'))return route.fulfill({json:{access_token:'fixture-token',refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,user},headers});
   if(u.pathname.endsWith('/user/identities/authorize')){
    assert.equal(u.searchParams.get('provider'),'google');assert.equal(u.searchParams.get('code_challenge_method'),'s256');assert.ok(u.searchParams.get('code_challenge')?.length>=43);
    return route.fulfill({json:{url:'https://accounts.example.test/fixture'},headers});
   }
   throw new Error('Unexpected fixture endpoint '+u.pathname);
  });
  const auth=await g.pg.evaluate(async()=>{
   const {identityClient}=await import('./js/net/supabase.js');
   const c=await identityClient({enabled:true,url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture-public-only'});
   const guest=await c.auth.signInAnonymously();if(guest.error)throw guest.error;
   const linked=await c.auth.linkIdentity({provider:'google',options:{skipBrowserRedirect:true,redirectTo:location.origin+'/'}});if(linked.error)throw linked.error;
   const verifier=!!localStorage.getItem('phocang.identity.v1-code-verifier');
   const exchanged=await c.auth.exchangeCodeForSession('fixture-code');if(exchanged.error)throw exchanged.error;
   return {anonymous:guest.data.user.is_anonymous,provider:linked.data.provider,verifier,
     exchanged:exchanged.data.user.id===guest.data.user.id&&!exchanged.data.user.is_anonymous};
  });
  assert.equal(auth.anonymous,true);assert.equal(auth.provider,'google');assert.equal(auth.verifier,true);assert.equal(auth.exchanged,true);
  const r={name,version,ready:!!g.hpReadyMs,tier:g.tier,gpu:g.gpu,errors:g.errors,http:g.failedResponses,failed:g.networkFailures,auth,authRequests};results.push(r);
  assert.ok(r.ready);assert.deepEqual(r.errors,[]);assert.deepEqual(r.http,[]);assert.deepEqual(r.failed,[]);
 }finally{await g.close();fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/buildguard-evidence/smoke.json',JSON.stringify(results,null,2));}
}
console.log(JSON.stringify(results,null,2));

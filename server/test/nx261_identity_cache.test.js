import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const userId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const authRequired=e=>e.status===401 && e.code==='supabase_auth_required';
const success=()=>({ok:true,json:async()=>({id:userId,is_anonymous:true,user_metadata:{name:'fixture'}})});
const rejected=()=>({ok:false,json:async()=>assert.fail('rejected response body must not be read')});
const genericFailure=e=>e instanceof Error && e.status===undefined && e.message==='supabase_auth_unavailable';
const deferred=()=>{
  let resolve,reject;
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
};

const scenarios={
  async 'fresh rejection invalidates a cached success'({supabaseUser,config,setResponse,calls}){
    setResponse(success);
    await supabaseUser(config,'fixture-token');
    setResponse(rejected);
    await assert.rejects(supabaseUser(config,'fixture-token',{fresh:true}),authRequired);
    await assert.rejects(supabaseUser(config,'fixture-token'),authRequired,
      'ordinary lookup must verify again after a fresh rejection');
    assert.equal(calls.length,3,'ordinary lookup must attempt Auth verification after revocation');
  },
  async 'older success cannot repopulate after a fresh failure'({supabaseUser,config,setResponse,calls}){
    const older=deferred();
    setResponse(()=>older.promise);
    const oldRequest=supabaseUser(config,'fixture-race');
    assert.equal(calls.length,1,'older verification has started');
    setResponse(rejected);
    await assert.rejects(supabaseUser(config,'fixture-race',{fresh:true}),authRequired);
    older.resolve(success());
    assert.equal((await oldRequest).id,userId);
    await assert.rejects(supabaseUser(config,'fixture-race'),authRequired,
      'a success started before revocation must not refill the cache');
    assert.equal(calls.length,3);
  },
  async 'cache hits preserve the completion TTL and exact expiry boundary'({supabaseUser,config,setResponse,setTime,calls}){
    setResponse(()=>{setTime(2000000);return success();});
    const first=await supabaseUser(config,'fixture-ttl');
    assert.equal(first.id,userId);
    setTime(2004999);
    assert.deepEqual(await supabaseUser(config,'fixture-ttl'),first);
    assert.equal(calls.length,1,'read before expiry is cached');
    setTime(2005000);
    setResponse(success);
    await supabaseUser(config,'fixture-ttl');
    assert.equal(calls.length,2,'exact expiry must verify without a sliding TTL');
  },
  async 'fresh success bypasses and replaces the cached user'({supabaseUser,config,setResponse,calls}){
    setResponse(success);
    await supabaseUser(config,'fixture-fresh');
    await supabaseUser(config,'fixture-fresh');
    assert.equal(calls.length,1);
    const updated={id:userId,is_anonymous:false,app_metadata:{provider:'fixture'}};
    setResponse(()=>({ok:true,json:async()=>updated}));
    assert.deepEqual(await supabaseUser(config,'fixture-fresh',{fresh:true}),updated);
    assert.equal(calls.length,2);
    assert.deepEqual(await supabaseUser(config,'fixture-fresh'),updated);
    assert.equal(calls.length,2,'fresh success must be reusable by ordinary callers');
  },
  async 'token validation precedes any config access and accepts the length boundary'({supabaseUser,config,setResponse,calls}){
    const unreadable={get storage(){assert.fail('invalid token must not read config');}};
    for(const token of [undefined,null,0,{},[],'','x'.repeat(8193)]){
      await assert.rejects(supabaseUser(unreadable,token),authRequired);
    }
    assert.equal(calls.length,0);
    setResponse(success);
    assert.equal((await supabaseUser(config,'x'.repeat(8192))).id,userId);
    assert.equal(calls.length,1);
  },
  async 'malformed users and incorrectly grouped UUIDs are never cached'({supabaseUser,config,setResponse,calls}){
    const malformed=[null,undefined,[],{},'fixture',42,{id:null},{id:7},
      {id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa-'},
      {id:'aaaaaaaa-aaaaaaaa-aaaa-aaaaaaaaaaaa'},
      {id:'aaaaaaaaaaaa-aaaa-aaaa-aaaaaaaaaaaa'},
      {id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaag'},
      {id:{toString:()=>userId}}];
    for(const user of malformed){
      setResponse(()=>({ok:true,json:async()=>user}));
      const before=calls.length;
      await assert.rejects(supabaseUser(config,'fixture-malformed'),authRequired);
      await assert.rejects(supabaseUser(config,'fixture-malformed'),authRequired);
      assert.equal(calls.length,before+2,'malformed success must never be cached');
    }
    setResponse(()=>({ok:true,json:async()=>({id:userId.toUpperCase()})}));
    assert.equal((await supabaseUser(config,'fixture-malformed')).id,userId.toUpperCase());
  },
  async 'project origins and key identities isolate the same token'({supabaseUser,config,writeConfig,setResponse,calls}){
    setResponse((url,options)=>({ok:true,json:async()=>({id:userId,
      user_metadata:{origin:new URL(url).origin,key:options.headers.apikey}})}));
    const a=await supabaseUser(config,'fixture-shared');
    writeConfig({url:'https://project-b.invalid',anonKey:'fixture-key-a'});
    const b=await supabaseUser(config,'fixture-shared');
    assert.equal(b.user_metadata.origin,'https://project-b.invalid');
    writeConfig({url:'https://project-b.invalid',anonKey:'fixture-key-b'});
    const rotated=await supabaseUser(config,'fixture-shared');
    assert.equal(rotated.user_metadata.key,'fixture-key-b');
    assert.equal(calls.length,3,'each origin/key namespace requires its own verification');
    writeConfig({url:'https://PROJECT-A.invalid:443/ignored?fixture=1#part',anonKey:'fixture-key-a'});
    assert.deepEqual(await supabaseUser(config,'fixture-shared'),a);
    assert.equal(calls.length,3,'namespace uses the effective Auth origin');
    writeConfig({url:'https://project-b.invalid',anonKey:'fixture-key-a'});
    assert.deepEqual(await supabaseUser(config,'fixture-shared'),b);
    assert.equal(calls.length,3);
  },
  async 'config is validated before a warm hit and failures are sanitized'({supabaseUser,config,configFile,writeConfig,setResponse,calls}){
    setResponse(success);
    await supabaseUser(config,'fixture-config');
    for(const value of [null,{}, {url:'invalid-fixture-origin',anonKey:'fixture-key-a'},
      {url:'file:///fixture',anonKey:'fixture-key-a'},
      {url:'https://fixture:fixture@project-a.invalid',anonKey:'fixture-key-a'},
      {url:'https://project-a.invalid',anonKey:''},
      {url:'https://project-a.invalid',anonKey:'   '},
      {url:'https://project-a.invalid',anonKey:123}]){
      writeConfig(value);
      await assert.rejects(supabaseUser(config,'fixture-config'),genericFailure);
    }
    fs.writeFileSync(configFile,'{"url":"fixture-config-body"');
    await assert.rejects(supabaseUser(config,'fixture-config'),e=>{
      assert.ok(genericFailure(e));
      assert.ok(!e.stack.includes('fixture-config-body'));
      assert.ok(!e.stack.includes(configFile));
      assert.equal(e.cause,undefined);
      return true;
    });
    fs.unlinkSync(configFile);
    await assert.rejects(supabaseUser(config,'fixture-config'),e=>{
      assert.ok(genericFailure(e));assert.ok(!e.stack.includes(configFile));return true;
    });
    assert.equal(calls.length,1,'invalid config must fail before a warm cache lookup');
  },
  async 'rotation snapshots each in-flight namespace including invalidation'({supabaseUser,config,writeConfig,setResponse,calls}){
    const old=deferred();
    setResponse(()=>old.promise);
    const aRequest=supabaseUser(config,'fixture-rotation');
    writeConfig({url:'https://project-b.invalid',anonKey:'fixture-key-b'});
    const b={id:userId,user_metadata:{project:'b'}};
    setResponse(()=>({ok:true,json:async()=>b}));
    await supabaseUser(config,'fixture-rotation');
    old.resolve(success());
    await aRequest;
    assert.deepEqual(await supabaseUser(config,'fixture-rotation'),b);
    assert.equal(calls.length,2,'late project A success must not populate project B');
    writeConfig();
    await supabaseUser(config,'fixture-rotation');
    assert.equal(calls.length,2,'project A success stays in its original namespace');
    const failure=deferred();
    setResponse(()=>failure.promise);
    const refreshing=supabaseUser(config,'fixture-rotation',{fresh:true});
    const rejection=assert.rejects(refreshing,authRequired);
    writeConfig({url:'https://project-b.invalid',anonKey:'fixture-key-b'});
    failure.resolve(rejected());
    await rejection;
    assert.deepEqual(await supabaseUser(config,'fixture-rotation'),b);
    assert.equal(calls.length,3,'project A failure must not invalidate project B');
    writeConfig();setResponse(rejected);
    await assert.rejects(supabaseUser(config,'fixture-rotation'),authRequired);
    assert.equal(calls.length,4,'project A refresh must invalidate project A');
  },
  async 'cached users are deeply cloned on writes and reads'({supabaseUser,config,setResponse,calls}){
    const provider={id:userId,is_anonymous:false,email:'fixture@example.invalid',
      app_metadata:{provider:'fixture'},user_metadata:{name:'fixture',roles:['member']},
      identities:[{provider:'fixture',identity_data:{sub:'synthetic'}}]};
    const expected=structuredClone(provider);
    setResponse(()=>({ok:true,json:async()=>provider}));
    const first=await supabaseUser(config,'fixture-mutation');
    assert.deepEqual(first,expected,'existing caller fields must be preserved');
    first.id='changed';first.user_metadata.roles.push('changed');
    provider.identities[0].identity_data.sub='changed';
    const second=await supabaseUser(config,'fixture-mutation');
    assert.deepEqual(second,expected,'caller and provider mutation must not change cached data');
    second.app_metadata.provider='changed';second.user_metadata.name='changed';
    assert.deepEqual(await supabaseUser(config,'fixture-mutation'),expected);
    assert.equal(calls.length,1);
  },
  async 'every authoritative failure invalidates without leaking provider details'({supabaseUser,config,configFile,setResponse,calls}){
    const detail=['fixture-sensitive-token','fixture-key-a','fixture-response-body',configFile].join(' ');
    const failures=[
      {response:rejected,check:authRequired},
      {response:()=>({ok:true,json:async()=>null}),check:authRequired},
      {response:()=>({ok:true,json:async()=>({id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa-'})}),check:authRequired},
      {response:()=>{throw new Error(detail);},check:genericFailure},
      {response:()=>({ok:true,json:async()=>{throw new Error(detail);}}),check:genericFailure},
      {response:()=>{const e=new Error(detail);e.status=401;e.code='supabase_auth_required';throw e;},check:genericFailure},
    ];
    for(const {response,check} of failures){
      setResponse(success);
      await supabaseUser(config,'fixture-sensitive-token');
      const before=calls.length;
      setResponse(response);
      await assert.rejects(supabaseUser(config,'fixture-sensitive-token',{fresh:true}),e=>{
        assert.ok(check(e));assert.equal(e.cause,undefined);
        for(const secret of detail.split(' '))assert.ok(!e.stack.includes(secret));
        return true;
      });
      setResponse(rejected);
      await assert.rejects(supabaseUser(config,'fixture-sensitive-token'),authRequired);
      assert.equal(calls.length,before+2,'failed fresh lookup must force ordinary re-verification');
    }
  },
  async 'redirects are refused and the ten second abort deadline is retained'({supabaseUser,config,setResponse,calls}){
    const originalTimeout=AbortSignal.timeout,controller=new AbortController(),deadlines=[];
    try{
      AbortSignal.timeout=ms=>{deadlines.push(ms);return controller.signal;};
      setResponse(success);
      await supabaseUser(config,'fixture-options');
      assert.deepEqual(deadlines,[10000]);
      assert.equal(calls[0].url.href,'https://project-a.invalid/auth/v1/user');
      assert.equal(calls[0].options.redirect,'error');
      assert.equal(calls[0].options.signal,controller.signal);
      assert.equal(calls[0].options.headers.apikey,'fixture-key-a');
      assert.equal(calls[0].options.headers.Authorization,'Bearer fixture-options');
      setResponse((_url,options)=>{
        assert.equal(options.redirect,'error');
        throw new TypeError('fixture-redirect-failure');
      });
      await assert.rejects(supabaseUser(config,'fixture-options',{fresh:true}),genericFailure);
      setResponse(rejected);
      await assert.rejects(supabaseUser(config,'fixture-options'),authRequired);
      assert.deepEqual(deadlines,[10000,10000,10000]);
    }finally{AbortSignal.timeout=originalTimeout;}
  },
  async 'the cache evicts at two thousand entries without promoting reads'({supabaseUser,config,setResponse,calls}){
    setResponse(success);
    for(let i=0;i<2000;i++)await supabaseUser(config,'fixture-cache-'+i);
    await supabaseUser(config,'fixture-cache-0');
    assert.equal(calls.length,2000);
    await supabaseUser(config,'fixture-cache-1999',{fresh:true});
    await supabaseUser(config,'fixture-cache-0');
    assert.equal(calls.length,2001,'replacing an existing entry must not evict another');
    await supabaseUser(config,'fixture-cache-2000');
    await supabaseUser(config,'fixture-cache-1999');
    assert.equal(calls.length,2002,'recent verification remains cached');
    await supabaseUser(config,'fixture-cache-0');
    assert.equal(calls.length,2003,'oldest insertion must be evicted even if it was read');
    await supabaseUser(config,'fixture-cache-1998');
    assert.equal(calls.length,2003,'cache overflow must not clear unrelated recent entries');
  },
  async 'pending work is bounded and releases all generation capacity'({supabaseUser,config,setResponse,calls}){
    const waiting=[];
    setResponse(()=>{
      if(waiting.length===2000)return success();
      const d=deferred();waiting.push(d);return d.promise;
    });
    const requests=Array.from({length:2000},(_,i)=>supabaseUser(config,'fixture-pending-'+i));
    const results=Promise.allSettled(requests);
    try{
      assert.equal(calls.length,2000);
      await assert.rejects(supabaseUser(config,'fixture-over-capacity'),genericFailure);
      assert.equal(calls.length,2000,'overload must not start unbounded provider work');
    }finally{
      for(const d of waiting)d.resolve(rejected());
      assert.ok((await results).every(r=>r.status==='rejected' && authRequired(r.reason)));
    }
    setResponse(success);
    for(let i=0;i<2001;i++)await supabaseUser(config,'fixture-released-'+i,{fresh:true});
    assert.equal(calls.length,4001,'settled work must not leave permanent token generations');
    await supabaseUser(config,'fixture-released-2000');
    assert.equal(calls.length,4001);
  },
};

async function runScenario(name,scratch){
  const {supabaseUser}=await import('../src/api/supabase_user.js');
  const configFile=path.join(scratch,'identity.json');
  const config={storage:{configFile}};
  const originalFetch=globalThis.fetch,originalNow=Date.now;
  let now=1000000,response=()=>assert.fail('unexpected Auth verification');
  const calls=[];
  const writeConfig=(value={url:'https://project-a.invalid',anonKey:'fixture-key-a'})=>fs.writeFileSync(configFile,JSON.stringify(value));
  try{
    writeConfig();
    Date.now=()=>now;
    globalThis.fetch=async(url,options)=>{
      calls.push({url:new URL(url),options});
      return response(url,options);
    };
    assert.ok(Object.hasOwn(scenarios,name),'known isolated scenario');
    await scenarios[name]({supabaseUser,config,configFile,writeConfig,calls,
      setResponse:fn=>{response=fn;},setTime:value=>{now=value;}});
  }finally{
    globalThis.fetch=originalFetch;
    Date.now=originalNow;
  }
}

function runIsolated(name){
  const scratch=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'nx261-identity-')));
  let result;
  try{
    result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--scenario',name,scratch],{
      encoding:'utf8',timeout:20000,killSignal:'SIGKILL',maxBuffer:1024*1024,
      detached:process.platform!=='win32',
    });
    assert.ifError(result.error);
    assert.equal(result.status,0,result.stderr || result.stdout || 'isolated scenario failed');
  }finally{
    // Each child owns its process group. Reap descendants even on timeout/error.
    try{
      if(process.platform!=='win32' && result?.pid){
        try{process.kill(-result.pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')throw e;}
      }
    }finally{fs.rmSync(scratch,{recursive:true,force:true});}
  }
}

if(process.argv[2]==='--scenario')await runScenario(process.argv[3],process.argv[4]);
else for(const name of Object.keys(scenarios))test('NX261 '+name,{timeout:25000},()=>runIsolated(name));

await import('../../tests/net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const harness=await import('../bots/v2_scenarios.mjs');
const {runV2BotHarness}=harness;

const secrets=['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlLXRlc3QifQ.c2lnbmF0dXJlZmFrZWZha2U','123e4567-e89b-12d3-a456-426614174000','http://127.0.0.1:1/'];
test('I1CAT invalid worker admission retains detail without creating output artifacts',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1cat-admission-')),out=path.join(dir,'refused.jsonl');
  try{
    for(const extra of [{netWorkers:1},{transport:'uws'}]){
      await assert.rejects(runV2BotHarness({mode:'smoke',actors:2,seconds:1,out,...extra}),e=>{
        assert.match(e.message,/argument_net_workers|worker_transport/);assert.equal(e.detail.phase,'boot');return true;
      });
      assert.deepEqual(fs.readdirSync(dir),[]);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('I1CAT catalog TimeoutError retains sanitized primary detail and private sidecar',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1cat-error-')),out=path.join(dir,'run.jsonl');
  try{
    await assert.rejects(runV2BotHarness({mode:'smoke',actors:2,seconds:1,v2:1,seed:71,runId:'i1cat_error',out,
      fetch:async(url,options)=>{
        if(new URL(url).pathname==='/v1/jobs4'&&options.method==='GET')throw Object.assign(Error('Bearer '+secrets.join(' ')+' /private/fake/account abcdef0123456789'),{name:'TimeoutError',cause:{code:'ETIMEDOUT'}});
        return globalThis.fetch(url,options);
      }}),e=>{
      assert.match(e.message,/internal_catalog/);assert.equal(e.detail.phase,'catalog');assert.equal(e.detail.origin,'harness');
      assert.equal(e.detail.name,'TimeoutError');assert.equal(e.detail.code,'ETIMEDOUT');assert.equal(e.detail.route,'/v1/jobs4');
      assert.equal(e.detail.method,'GET');assert.equal(e.detail.status,null);assert.ok(e.detail.requestSeq>0);
      assert.ok(e.detail.elapsedMs>=0);assert.equal(e.detail.workerCommand,null);assert.ok(e.detail.message.length<=160);
      const text=JSON.stringify(e.detail)+fs.readFileSync(out+'.error.json','utf8');
      for(const secret of [...secrets,'/private/fake/account','abcdef0123456789'])assert.equal(text.includes(secret),false,secret);
      assert.equal(fs.statSync(out+'.error.json').mode&0o777,0o600);
      const sidecar=JSON.parse(fs.readFileSync(out+'.error.json','utf8'));
      assert.equal(sidecar.ok,false);assert.match(sidecar.error,/internal_catalog/);assert.deepEqual(sidecar.detail,e.detail);
      return true;
    });
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('I1CAT CLI stderr keeps structured sanitized error detail',()=>{
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('../bots/v2_scenarios.mjs',import.meta.url)),'--invalid'],{encoding:'utf8',timeout:15000});
  assert.equal(result.status,1);
  const row=JSON.parse(result.stderr.trim());assert.equal(row.ok,false);assert.match(row.error,/argument/);
  assert.equal(row.detail.origin,'harness');assert.ok(row.detail.message.length<=160);
});
test('I1CAT sanitizer covers worker errors, all secret patterns and nested cleanup without logging arbitrary fields',()=>{
  const extra=['xabcdef0123456789','abcdefg.hijklmn.opqrstuv'];
  const message=secrets.join(' ')+' '+extra.join(' ')+' abcdefabcdefabcdef host.test:1234 /Users/fake/account/file C:\\private\\device\\file '+'x'.repeat(25);
  const detail=harness.sanitizeV2BotError({name:'TimeoutError',message,cause:{code:'ECONNRESET'},body:'never log body',accountId:'never log account',
    detail:{cleanup:[{name:'Error',message,origin:'server_worker',phase:'stop',workerCommand:'stop'}]}},
    {phase:'catalog',origin:'server_worker',route:'http://127.0.0.1:1/v1/jobs4?token=never',method:'GET',status:503,requestSeq:8,elapsedMs:12,workerCommand:'actions'});
  assert.equal(detail.origin,'server_worker');assert.equal(detail.route,'/v1/jobs4');assert.equal(detail.status,503);
  assert.equal(detail.code,'ECONNRESET');assert.equal(detail.workerCommand,'actions');assert.equal(detail.cleanup[0].workerCommand,'stop');
  const text=JSON.stringify(detail);
  for(const secret of [...secrets,...extra,'abcdefabcdefabcdef','host.test:1234','/Users/fake/account/file','C:\\private\\device\\file','x'.repeat(25),'never'])assert.equal(text.includes(secret),false,secret);
  assert.ok(detail.message.length<=160);assert.ok(detail.cleanup[0].message.length<=160);
});
test('I1CAT primary TimeoutError wins when real worker cleanup also fails',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1cat-cleanup-')),out=path.join(dir,'run.jsonl');
  try{
    // Fault only the return from a normally stopped owned worker. The real
    // admission, HTTP request, capture flush and child teardown still execute.
    const url=new URL('../bots/v2_scenarios.mjs',import.meta.url);
    const marker='if(stopFailure)throw stopFailure;';
    const source=fs.readFileSync(url,'utf8');assert.equal(source.split(marker).length,2);
    const fixture=source.replaceAll('import.meta.url',JSON.stringify(url.href)).replace(marker,marker+`throw Error(${JSON.stringify('cleanup '+secrets.join(' '))});`);
    const {runV2BotHarness:run}=await import('data:text/javascript;base64,'+Buffer.from(fixture).toString('base64'));
    await assert.rejects(run({mode:'smoke',actors:2,seconds:1,v2:1,seed:71,runId:'i1cat_cleanup',out,
      fetch:async(url,options)=>{
        if(new URL(url).pathname==='/v1/jobs4')throw Object.assign(Error('original '+secrets.join(' ')),{name:'TimeoutError'});
        return globalThis.fetch(url,options);
      }}),e=>{
      assert.match(e.message,/internal_catalog/);assert.equal(e.detail.phase,'catalog');assert.equal(e.detail.name,'TimeoutError');
      assert.ok(e.detail.cleanup.length>0);assert.equal(e.detail.cleanup[0].phase,'cleanup_worker');
      const sidecar=JSON.parse(fs.readFileSync(out+'.error.json','utf8'));assert.deepEqual(sidecar.detail,e.detail);
      for(const secret of secrets)assert.equal(JSON.stringify(sidecar).includes(secret),false,secret);
      return true;
    });
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('I1CAT response parse errors do not copy bodies into diagnostic messages',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1cat-body-')),out=path.join(dir,'run.jsonl'),body='private-body-short-account';
  try{
    await assert.rejects(runV2BotHarness({mode:'smoke',actors:2,seconds:1,v2:1,seed:71,runId:'i1cat_body',out,
      fetch:async(url,options)=>new URL(url).pathname==='/v1/jobs4'?new Response(body,{status:200}):globalThis.fetch(url,options)}),e=>{
      assert.match(e.message,/internal_catalog/);assert.equal(e.detail.name,'SyntaxError');assert.equal(e.detail.status,200);
      assert.equal(e.detail.message,'Invalid JSON response');assert.equal(fs.readFileSync(out+'.error.json','utf8').includes(body),false);return true;
    });
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('I1CAT real worker IPC and CLI stderr retain sanitized original worker detail',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1cat-worker-')),root=path.join(dir,'target'),out=path.join(dir,'run.jsonl');
  try{
    const write=(file,source)=>{const target=path.join(root,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,source);};
    // A tiny target throws during the real worker's explicit boot import,
    // before creating any server. Its Git link supplies only source identity.
    const git=spawnSync('git',['-C',fileURLToPath(new URL('../../',import.meta.url)),'rev-parse','--absolute-git-dir'],{encoding:'utf8',timeout:5000});
    assert.equal(git.status,0);write('.git','gitdir: '+git.stdout.trim()+'\n');
    write('server/src/main.js','export const FEATURES=[];');write('server/package-lock.json','{}');
    write('server/test/helpers/client.mjs',`throw Object.assign(Error(${JSON.stringify('worker '+secrets.join(' ')+' /private/worker/file')}),{name:'TypeError',cause:{code:'EWORKER'}});`);
    for(const name of ['server/bots','js/shared','content'])fs.mkdirSync(path.join(root,name),{recursive:true});
    const result=spawnSync(process.execPath,[fileURLToPath(new URL('../bots/v2_scenarios.mjs',import.meta.url)),
      '--server-root',root,'--smoke','--actors','2','--seconds','1','--out',out],{encoding:'utf8',timeout:30000});
    assert.equal(result.status,1);const row=JSON.parse(result.stderr.trim());
    assert.equal(row.ok,false);assert.equal(row.error,'internal_boot');assert.equal(row.detail.phase,'boot');
    assert.equal(row.detail.origin,'server_worker');assert.equal(row.detail.name,'TypeError');assert.equal(row.detail.code,'EWORKER');
    assert.equal(row.detail.workerCommand,'boot');assert.equal(row.detail.route,null);assert.equal(row.detail.status,null);
    const sidecar=JSON.parse(fs.readFileSync(out+'.error.json','utf8'));assert.deepEqual(sidecar,row);
    for(const secret of [...secrets,'/private/worker/file'])assert.equal(JSON.stringify(row).includes(secret),false,secret);
    const token='abcdef0123456789abcdef0123456789',second=path.join(dir,'token.jsonl');
    write('server/test/helpers/client.mjs',`throw Error(${JSON.stringify(token)});`);
    const raw=spawnSync(process.execPath,[fileURLToPath(new URL('../bots/v2_scenarios.mjs',import.meta.url)),
      '--server-root',root,'--smoke','--actors','2','--seconds','1','--out',second],{encoding:'utf8',timeout:30000});
    assert.equal(raw.status,1);const sanitized=JSON.parse(raw.stderr.trim());
    assert.equal(sanitized.error,'internal_boot');assert.equal(sanitized.detail.message,'<redacted>');
    assert.equal((raw.stderr+fs.readFileSync(second+'.error.json','utf8')).includes(token),false);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

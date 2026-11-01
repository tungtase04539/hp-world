import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';

test('release QA HTTP serves empty files and ranges, enforces case, survives missing files and closes', async()=>{
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-fin-assets-static-')),root=path.join(scratch,'dist'),log=path.join(scratch,'http.json');
 fs.mkdirSync(root);fs.mkdirSync(path.join(root,'css'));fs.writeFileSync(root+'.build.json','{}');fs.writeFileSync(path.join(root,'css/empty.css'),'');fs.writeFileSync(path.join(root,'index.html'),'hello');
 const child=spawn(process.execPath,['tools/qa/fin_assets_static.mjs',root,'0',log],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 const ended=new Promise(resolve=>child.once('exit',resolve));let stderr='';child.stderr.on('data',b=>stderr+=b);
 try{
  const port=await new Promise((resolve,reject)=>{
   // A stdout chunk can end midway through the port; wait for the newline.
   let stdout='';child.stdout.on('data',b=>{stdout+=b;const ready=/^FIN-ASSETS artifact ready (\d+)\r?\n/m.exec(stdout);if(ready)resolve(Number(ready[1]));});
   child.once('error',reject);child.once('exit',()=>reject(Error(stderr||'artifact server exited before listening')));
  });
  assert.ok(port>0);
  const base=`http://127.0.0.1:${port}`;
  const empty=await fetch(base+'/css/empty.css');assert.equal(empty.status,200);assert.equal(await empty.text(),'');
  const range=await fetch(base+'/index.html',{headers:{range:'bytes=1-3'}});assert.equal(range.status,206);assert.equal(await range.text(),'ell');
  assert.equal((await fetch(base+'/INDEX.html')).status,404);
  assert.equal((await fetch(base+'/missing.js')).status,404);
  assert.equal(await (await fetch(base+'/')).text(),'hello');
  await fetch(base+'/__fin_assets_close',{method:'POST'});assert.equal(await ended,0);assert.equal(stderr,'');
  const evidence=JSON.parse(fs.readFileSync(log));assert.equal(evidence.port,port);assert.equal(evidence.closed,true);assert.equal(evidence.missing.length,2);
 }finally{
  if(child.exitCode===null){child.kill();await ended;}
  assert.equal(path.dirname(scratch),os.tmpdir());assert.ok(path.basename(scratch).startsWith('hp-fin-assets-static-'));fs.rmSync(scratch,{recursive:true,force:true});
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {startI1InternalServe} from '../../tools/v2/internal_serve.mjs';

test('I1e loopback server redirects only entry URLs with no v2 parameter and never rewrites bytes',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-serve-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const html=Buffer.from('<!doctype html>\r\n<title>Internal</title>\r\n');
  fs.writeFileSync(path.join(root,'index.html'),html);fs.writeFileSync(path.join(root,'entry.js'),'export const v2=false;\r\n');
  fs.writeFileSync(path.join(root,'.env'),'do-not-serve');
  const server=await startI1InternalServe({root});t.after(()=>server.close());
  assert.equal(server.host,'127.0.0.1');
  for(const url of ['/?quality=lite','/index.html?quality=lite']){
    const r=await fetch(server.url+url,{redirect:'manual'});assert.equal(r.status,302);
    assert.equal(new URL(r.headers.get('location'),server.url).search,'?quality=lite&v2=1');
  }
  for(const query of ['?v2=0','?v2=1','?v2=','?v2=0&v2=1']){
    const r=await fetch(server.url+'/'+query);assert.equal(r.status,200);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),html);
  }
  const js=await fetch(server.url+'/entry.js');assert.equal(await js.text(),'export const v2=false;\r\n');
  const head=await fetch(server.url+'/entry.js',{method:'HEAD'});assert.equal(await head.text(),'');
  assert.equal((await fetch(server.url+'/missing.js')).status,404);
  assert.equal((await fetch(server.url+'/.env')).status,403);
  await assert.rejects(startI1InternalServe({root,host:'0.0.0.0'}),/loopback/);
});

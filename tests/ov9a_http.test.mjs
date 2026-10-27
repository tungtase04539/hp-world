import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {artifactServer} from '../tools/qa/ov9a_http.mjs';
test('artifact host serves loopback HTML, lazy JS and binary bytes without exposing neighbours',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'ov9a-http-'));const requests=[];
 fs.writeFileSync(path.join(root,'index.html'),'<h1>built</h1>');fs.writeFileSync(path.join(root,'lazy.js'),'export const value=3;');fs.writeFileSync(path.join(root,'terrain.bin.gz'),Buffer.from([0,255,31,139]));
 const server=artifactServer(root,r=>requests.push(r));
 try{
  await new Promise(resolve=>server.listen(13738,'127.0.0.1',resolve));
  for(const [url,type,bytes]of [['/','text/html; charset=utf-8',14],['/lazy.js','text/javascript; charset=utf-8',21],['/terrain.bin.gz','application/octet-stream',4]]){
   const response=await fetch('http://127.0.0.1:13738'+url);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),type);assert.equal((await response.arrayBuffer()).byteLength,bytes);
   const head=await fetch('http://127.0.0.1:13738'+url,{method:'HEAD'});assert.equal(Number(head.headers.get('content-length')),bytes);assert.equal((await head.arrayBuffer()).byteLength,0);
  }
  const blocked=await fetch('http://127.0.0.1:13738/%2e%2e%2fCLAUDE.md');assert.equal(blocked.status,404);
  assert.equal(requests.filter(r=>r.status===200).length,6);
 }finally{await new Promise(resolve=>server.close(resolve));fs.rmSync(root,{recursive:true,force:true});}
});

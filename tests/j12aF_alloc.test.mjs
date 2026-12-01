import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
test('F14 allocation guard accepts real CRLF copies of every frame module',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'j12af-crlf-'));
 try{
  for(const file of fs.readdirSync(new URL('../js/hobby/',import.meta.url)).filter(n=>/^fish_.*\.js$/.test(n))){const text=fs.readFileSync(new URL('../js/hobby/'+file,import.meta.url),'utf8').replace(/\r?\n/g,'\r\n');fs.writeFileSync(path.join(dir,file),text);}
  const source=fs.readFileSync(new URL('./j12a_fish_state.test.mjs',import.meta.url),'utf8');
  const a=source.indexOf(" for(const f of ['fish_state.js'"),b=source.indexOf(' const code=',a);
  const guard=source.slice(a,b).replace("new URL('../js/hobby/'+f,import.meta.url)","filePath(f)");
  assert.ok(a>0&&b>a);vm.runInNewContext(guard,{assert,fs,filePath:f=>path.join(dir,f)});
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

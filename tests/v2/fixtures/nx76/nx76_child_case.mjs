import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {until,pause} from './nx76_processes.mjs';
const dir=process.env.NX76_CASE_DIR;
test('NX76 real child launches a delayed borrowed-session descendant',{timeout:12000},async()=>{
 assert.equal(process.env.NODE_TEST_CONTEXT!==undefined,true);
 const env={...process.env};delete env.NODE_TEST_CONTEXT;
 const child=spawn(process.execPath,[new URL('./nx76_descendant.mjs',import.meta.url).pathname],{detached:true,env,stdio:'ignore'});child.unref();
 fs.writeFileSync(path.join(dir,'parent.json'),JSON.stringify({pid:process.pid,descendant:child.pid})+'\n');
 await until(()=>fs.existsSync(path.join(dir,'descendant-ready.json')),5000,'descendant readiness');
 // Keep a complete process-tree sample possible before the launcher exits.
 await pause(50);
 if(process.env.NX76_CHILD_MODE==='timeout'){
  process.on('SIGTERM',()=>{});await new Promise(()=>{});
 }else fs.writeFileSync(path.join(dir,'parent-exiting'),'ready\n');
});

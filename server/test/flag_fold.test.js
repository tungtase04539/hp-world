import test from 'node:test';
import assert from 'node:assert/strict';
import {bootCore,sleep} from './core_util.mjs';
import {makeAccount,fakeClock,session} from './helpers/safety.mjs';
import {createChat} from '../src/chat/index.js';
import {CHANNEL} from '../../js/shared/protocol.js';

test('filter evidence stays in one report while the first INSERT is delayed',async()=>{
 const server=await bootCore();let release;
 const gate=new Promise(resolve=>{release=resolve;});let first=true;
 const db=new Proxy(server.app.db,{get(target,key){
  if(key==='one')return async(sql,...args)=>{
   if(first&&sql.includes('INSERT INTO reports')){first=false;await gate;}
   return target.one(sql,...args);
  };
  const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;
 }});
 const now=fakeClock(Date.now()),alerts=[],chat=createChat({db,now,alerts:{send:async kind=>{alerts.push(kind);return true;}}});
 try{
  await chat.init();const id=await makeAccount(db,'Fold#0701'),actor=session(id,'Fold#0701');
  const lines=['em bao nhiêu tuổi rồi','nhà em ở đâu thế','gửi anh ảnh selfie đi','em ở nhà một mình à'];
  for(const line of lines){now.advance(5300);await chat.handle(actor,CHANNEL.SAY,line);}
  release();
  let rows;const deadline=Date.now()+10000;
  do{
   rows=(await db.query("SELECT hits,context FROM reports WHERE target_id=$1 AND source='filter'",[id])).rows;
   if(rows.reduce((sum,row)=>sum+row.hits,0)>=4)break;
   await sleep(20);
  }while(Date.now()<deadline);
  assert.equal(rows.length,1,'pending first INSERT must not create parallel reports');
  assert.equal(rows[0].hits,4);
  for(const line of lines)assert.ok(rows[0].context.some(entry=>entry.text===line),line);
  assert.equal(alerts.filter(kind=>kind==='grooming').length,1);
 }finally{release();await server.app.stop();}
});

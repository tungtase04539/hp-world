// Read-only outcome audit after the real browser has observed the server restart.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createDb} from '../../server/src/db/db.js';
import {sleep} from '../../server/test/core_util.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/hoi-qa';
let db;
const result={method:'Read-only PG outcome assertions after browser-confirmed server restart; no fixture writes.'};
try {
 let ready=false;
 for(let i=0;i<4800;i++){
  let evidence;try{evidence=JSON.parse(fs.readFileSync(out+'/browser.json','utf8'));}catch{}
  if(evidence?.checks.some(c=>c.startsWith('exact PG '))){ready=true;break;}
  if(evidence?.status==='FAIL')throw Error('Browser failed before the restart outcome audit');
  await sleep(500);
 }
 assert.ok(ready,'Browser restart evidence timed out');
 db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:12142/hp',schema:'game',backgroundOnly:true,poolMax:1});
 result.at=new Date().toISOString();
 result.entries=(await db.query('SELECT e.kind,en.account_id,en.finished,en.score,en.progress FROM game.club_entries en JOIN game.club_events e ON e.id=en.event_id ORDER BY e.kind,en.account_id')).rows;
 result.events=(await db.query('SELECT kind,settled FROM game.club_events ORDER BY kind')).rows;
 result.votes=(await db.query('SELECT account_id,candidate FROM game.club_votes ORDER BY account_id')).rows;
 const leader='00000000-0000-4000-8000-000000000001';
 assert.equal(result.events.length,11);assert.ok(result.events.every(e=>e.settled));
 const finished=result.entries.filter(e=>e.account_id===leader&&e.finished);
 assert.equal(finished.length,11);assert.equal(new Set(finished.map(e=>e.kind)).size,11);
 assert.equal(result.votes.length,1);assert.equal(result.votes[0].candidate,leader);
 assert.ok(finished.find(e=>e.kind==='contest').progress.photoId);
 result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally{await db?.close();fs.writeFileSync(out+'/durable-outcomes.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));}

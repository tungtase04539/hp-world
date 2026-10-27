import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createDb} from '../../server/src/db/db.js';

// Observe only the disposable loopback DB before its Compose volume is removed.
export async function captureTourProgress({port,account,out,tour}) {
 const db=await createDb({driver:'pg',url:`postgres://postgres@127.0.0.1:${port}/hp`,schema:'game',backgroundOnly:true,poolMax:1});
 const result={readOnly:true,source:'Disposable Compose PostgreSQL on loopback',account,observedAt:new Date().toISOString()};
 try {
  await db.exec('BEGIN READ ONLY');
  result.quests=(await db.query("SELECT quest_id,status,step_id FROM quest_progress WHERE account_id=$1 AND quest_id LIKE 'story.%' ORDER BY quest_id",[account])).rows;
  result.stamps=(await db.query('SELECT stamp_id FROM tour_stamps WHERE account_id=$1 ORDER BY stamp_id',[account])).rows.map(r=>r.stamp_id);
  await db.exec('COMMIT');
  const ids=Array.from({length:18},(_,i)=>`story.${Math.floor(i/3)+1}.${i%3+1}`);
  assert.deepEqual(result.quests.filter(q=>q.status==='claimed').map(q=>q.quest_id).sort(),ids.sort());
  assert.deepEqual([...result.stamps].sort(),['stamp.opera','stamp.breakfast','stamp.quanhoa','stamp.lechan','stamp.tambac','stamp.chosat','stamp.port'].sort());
  assert.equal(tour.complete,true);assert.equal(tour.postcardSaved,true);
  assert.deepEqual(tour.chapters.map(c=>c.id),Array.from({length:18},(_,i)=>`story.${Math.floor(i/3)+1}.${i%3+1}`));
  assert.ok(Number.isFinite(tour.seconds)&&tour.seconds>=0&&tour.seconds<=33*60,'complete TOUR must take at most 33 real minutes');
  result.seconds=tour.seconds;result.complete=true;result.status='PASS';
 } catch(error) {result.complete=false;result.status='FAIL';result.error=error.stack;throw error;}
 finally {fs.writeFileSync(path.join(out,'progress-db.json'),JSON.stringify(result,null,2));await db.close();}
 return result;
}

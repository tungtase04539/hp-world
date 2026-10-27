import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readTourProgress} from '../../tools/qa/online_verify_progress.mjs';
test('durable TOUR observer requires exact authored scenes and stamps for the current account',async()=>{
 const db=new PGlite();
 try{
  await db.exec('CREATE SCHEMA game; CREATE TABLE game.quest_progress(account_id text,quest_id text,status text,step_id text); CREATE TABLE game.tour_stamps(account_id text,stamp_id text);');
  for(let i=0;i<18;i++)await db.query("INSERT INTO game.quest_progress VALUES('actor',$1,'claimed',NULL)",[`story.${Math.floor(i/3)+1}.${i%3+1}`]);
  for(const stamp of ['opera','breakfast','quanhoa','lechan','tambac','chosat','port'])await db.query("INSERT INTO game.tour_stamps VALUES('actor',$1)",['stamp.'+stamp]);
  await db.exec("INSERT INTO game.quest_progress VALUES('other','story.7.1','active','s1'); INSERT INTO game.tour_stamps VALUES('other','stamp.other');");
  assert.equal((await readTourProgress(db,'actor')).complete,true);
  assert.equal((await readTourProgress(db,'other')).complete,false);
  await db.exec("UPDATE game.quest_progress SET status='active',step_id='s1' WHERE account_id='actor' AND quest_id='story.6.3'");
  assert.equal((await readTourProgress(db,'actor')).complete,false);
  await db.exec("UPDATE game.quest_progress SET status='claimed',step_id=NULL WHERE account_id='actor'; INSERT INTO game.tour_stamps VALUES('actor','stamp.other')");
  assert.equal((await readTourProgress(db,'actor')).complete,false);
  await db.exec("DELETE FROM game.tour_stamps WHERE account_id='actor' AND stamp_id IN ('stamp.other','stamp.port')");
  assert.equal((await readTourProgress(db,'actor')).complete,false);
 }finally{await db.close();}
});

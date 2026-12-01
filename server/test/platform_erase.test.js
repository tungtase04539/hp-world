import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { eraseAccount } from '../src/admin/erase.js';
import { register as registerProfile } from '../src/api/platform_profile.js';
import { register as registerPush } from '../src/api/platform_push.js';
import webpush from 'web-push';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('D11 erasure removes photos, chat, subscriptions and other personal rows; deleted photos cannot be read',async()=>{
  const db=await createDb({driver:'pglite'});
  try {
    await migrate(db);
    const a=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const b=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,'A',1,'A#0001')",[a]);
    const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[a])).id;
    for(const id of [a,b]) await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
    const photo=(await db.one('INSERT INTO game.player_photo(account_id,image) VALUES($1,$2) RETURNING id',[a,Buffer.from('image')])).id;
    await db.query('INSERT INTO game.profile(account_id,photo_id) VALUES($1,$2)',[a,photo]);
    await db.query("INSERT INTO game.party_chat(party_id,account_id,text) VALUES($1,$2,'private')",[party,a]);
    await db.query("INSERT INTO game.push_subscription(account_id,endpoint,p256dh,auth) VALUES($1,'https://fcm.googleapis.com/test','key','auth')",[a]);
    await db.query("INSERT INTO game.settings(account_id,value) VALUES($1,'{}')",[a]);
    await db.query("INSERT INTO game.party_reward_event(event_id,amount,shares) VALUES('erase-event',2,$1)",[JSON.stringify([{id:a,amount:1},{id:b,amount:1}])]);
    await db.query(`INSERT INTO game.mail_campaign(subject_vi,subject_en,body_vi,body_en,attachment,audience,expires_at,prepared_by)
      VALUES('Quà','Gift','Quà','Gift','[]',$1,now()+interval '1 day','owner')`,[JSON.stringify({kind:'accounts',ids:[a,b]})]);
    const routes=new Map();
    await registerProfile({db,http:{get:(route,fn)=>routes.set('GET '+route,fn),post:(route,fn)=>routes.set('POST '+route,fn)},get:()=>({account:async()=>a}),has:()=>false});
    const photoRoute=routes.get('GET /v1/platform/photo/:id');
    let delivered=false;
    await photoRoute({params:{id:photo}},{send:()=>{delivered=true;}});
    assert.equal(delivered,true);
    await eraseAccount({db,has:()=>false,get:()=>null},a);
    await assert.rejects(routes.get('POST /v1/platform/profile')({json:{}}),/account_deleted/);
    for(const table of ['player_photo','profile','party_chat','push_subscription','settings'])
      assert.equal((await db.one(`SELECT count(*)::int AS n FROM game.${table} WHERE account_id=$1`,[a])).n,0,table);
    assert.equal((await db.one('SELECT leader_id FROM game.party WHERE id=$1',[party])).leader_id,b);
    assert.deepEqual((await db.one("SELECT shares FROM game.party_reward_event WHERE event_id='erase-event'")).shares,[{id:b,amount:1}]);
    assert.deepEqual((await db.one("SELECT audience FROM game.mail_campaign WHERE subject_en='Gift'")).audience.ids,[b]);
    await assert.rejects(photoRoute({params:{id:photo}},{send:()=>{}}),/not_found/);
    // A delayed cleanup still cannot expose a photo after the account is tombstoned.
    const late=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const latePhoto=(await db.one('INSERT INTO game.player_photo(account_id,image) VALUES($1,$2) RETURNING id',[late,Buffer.from('image')])).id;
    await db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[late]);
    await assert.rejects(photoRoute({params:{id:latePhoto}},{send:()=>{}}),/not_found/);
    await db.query("INSERT INTO game.push_subscription(account_id,endpoint,p256dh,auth) VALUES($1,'https://fcm.googleapis.com/stale','key','auth')",[late]);
    const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hp-d11-vapid-'));
    const oldFile=process.env.HP_PLATFORM_VAPID_FILE, oldSend=webpush.sendNotification;
    let pushed=0;
    try {
      process.env.HP_PLATFORM_VAPID_FILE=path.join(temp,'key.json');
      webpush.sendNotification=async()=>{pushed++;};
      const services=new Map();
      await registerPush({db,http:{get(){},post(){}},get:k=>services.get(k),provide:(k,v)=>services.set(k,v),log:{warn(){}}});
      assert.deepEqual(await services.get('platformPush').send('gift','Title','Body'),{sent:0});
      assert.equal(pushed,0);
      await assert.rejects(services.get('platformPush').subscribe(late,{endpoint:'https://fcm.googleapis.com/new',keys:{p256dh:'A'.repeat(40),auth:'A'.repeat(16)}}),/account_deleted/);
    } finally {
      webpush.sendNotification=oldSend;
      if(oldFile===undefined)delete process.env.HP_PLATFORM_VAPID_FILE;else process.env.HP_PLATFORM_VAPID_FILE=oldFile;
      fs.rmSync(temp,{recursive:true,force:true});
    }
  } finally {await db.close();}
});

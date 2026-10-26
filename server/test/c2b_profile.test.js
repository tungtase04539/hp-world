import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {register} from '../src/api/platform_profile.js';

test('C2B profile and photo require identity and hide blocked pairs in either direction',async()=>{
  const db=await createDb({driver:'pglite'}),routes=new Map();
  try {
    await migrate(db);
    const a=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const b=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,'A',1,'A#0001')",[a]);
    const photo=(await db.one('INSERT INTO game.player_photo(account_id,image) VALUES($1,$2) RETURNING id',[a,Buffer.from('fixture')])).id;
    await register({db,http:{get:(p,fn)=>routes.set(p,fn),post(){}},get:()=>({account:async req=>{if(!req.viewer)throw Error('unauthorized');return req.viewer;}}),has:()=>false});
    const profile=routes.get('/v1/platform/profile/:id'),image=routes.get('/v1/platform/photo/:id');
    for(const [fn,id] of [[profile,a],[image,photo]])await assert.rejects(fn({params:{id}},{}),/unauthorized/);
    const readPhoto=viewer=>image({viewer,params:{id:photo}},{send:(status,headers,bytes)=>assert.deepEqual(Buffer.from(bytes),Buffer.from('fixture'))});
    assert.equal((await profile({viewer:b,headers:{},params:{id:a}})).name,'A#0001');
    await readPhoto(b);
    await db.query("INSERT INTO social_blocks(account_id,target_id,kind) VALUES($1,$2,'block')",[a,b]);
    await assert.rejects(profile({viewer:b,params:{id:a}}),/not_found/);
    await assert.rejects(readPhoto(b),/not_found/);
    await readPhoto(a);
    await db.query('DELETE FROM social_blocks');
    await db.query("INSERT INTO social_blocks(account_id,target_id,kind) VALUES($1,$2,'block')",[b,a]);
    await assert.rejects(readPhoto(b),/not_found/);
  } finally {await db.close();}
});

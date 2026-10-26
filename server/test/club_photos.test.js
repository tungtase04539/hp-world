import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {register as registerClubs} from '../src/api/clubs.js';
import {register as registerProfile} from '../src/api/platform_profile.js';
import {quest3PublicPoints} from '../src/game/quest3_world.js';

test('production club photo wiring submits owned captures and serves authenticated, block-aware previews',async()=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'}),routes=new Map(),services=new Map();
 try{
  await migrate(db);
  const owner=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const peer=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const sessions={byAccount:new Map([[owner,{state:'active',lastAcceptT:1000,corrEpoch:1,entity:{...quest3PublicPoints().find(p=>p.id==='station'),mode:0}}]])};
  services.set('sessions',sessions);services.set('auth',{verifyAccess:async token=>({sub:token})});
  services.set('platform',{account:async req=>{if(!req.headers.authorization)throw Error('unauthorized');return req.headers.authorization.slice(7);}});
  services.set('social',{sessionOf:id=>sessions.byAccount.get(id)});
  const app={db,has:n=>services.has(n),get:n=>services.get(n),provide:(n,v)=>services.set(n,v),nowMs:()=>1000,
   log:{warn(){}},timers:{every(){}},bus:{on(){}},http:{get:(p,fn)=>routes.set('GET '+p,fn),post:(p,fn)=>routes.set('POST '+p,fn)}};
  registerClubs(app);await registerProfile(app);
  const req=(id,json,params={})=>({headers:{authorization:'Bearer '+id},json,params});
  const command=(id,kind,data={})=>routes.get('POST /v1/clubs/command')(req(id,{reqId:randomUUID(),kind,...data}));
  const club=(await command(owner,'create',{name:'Anh Pho',badge:{part:'wave',color:'#168b88'}})).created;
  await command(owner,'invite',{target:peer});await command(peer,'accept',{clubId:club});
  const bytes=await sharp({create:{width:32,height:32,channels:3,background:'#168b88'}}).webp().toBuffer();
  const photo=await routes.get('POST /v1/platform/photos')(req(owner,{image:'data:image/webp;base64,'+bytes.toString('base64')}));
  const event=(await command(owner,'schedule',{activity:'contest',startsAt:new Date(Date.now()+1000).toISOString(),ranked:false})).eventId;
  await db.query('UPDATE game.club_events SET starts_at=$2 WHERE id=$1',[event,new Date(Date.now()-1000)]);
  await command(owner,'enter',{eventId:event});
  const adapter=services.get('clubPhoto');
  assert.equal(await adapter.ownsInGame(db,peer,photo.id),false);
  assert.equal(await adapter.ownsInGame(db,owner,'https://untrusted.invalid/photo'),false);
  await assert.rejects(command(owner,'submit',{eventId:event,photoId:randomUUID()}),e=>e.code==='in_game_photo_required');
  await command(owner,'submit',{eventId:event,photoId:photo.id});
  const gallery=()=>routes.get('GET /v1/clubs/gallery/:eventId')(req(peer,null,{eventId:event}));
  assert.equal((await gallery()).gallery[0].asset,'photo/'+photo.id);
  const readPhoto=()=>routes.get('GET /v1/platform/photo/:id')(req(peer,null,{id:photo.id}),{send:(status,headers,image)=>{assert.equal(status,200);assert.equal(headers['cache-control'],'no-store');assert.ok(image.length>0);}});
  await readPhoto();
  await assert.rejects(routes.get('GET /v1/platform/photo/:id')({headers:{},params:{id:photo.id}},{}),/unauthorized/);
  for(const [a,b]of [[owner,peer],[peer,owner]]){
   await db.query("INSERT INTO social_blocks(account_id,target_id,kind) VALUES($1,$2,'block')",[a,b]);
   assert.deepEqual((await gallery()).gallery,[]);await assert.rejects(readPhoto(),/not_found/);
   await db.query('DELETE FROM social_blocks');
  }
  await db.query('DELETE FROM game.player_photo WHERE id=$1',[photo.id]);assert.deepEqual((await gallery()).gallery,[]);
 }finally{await db.close();}
});

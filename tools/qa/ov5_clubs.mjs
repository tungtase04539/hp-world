import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {quest3PublicPoints} from '../../server/src/game/quest3_world.js';
import {capturePhoneNet} from './ov5_net.mjs';
import {createRequire} from 'node:module';
const sharp=createRequire(new URL('../../server/package.json',import.meta.url))('sharp');
export async function verifyClubPhotos({pages,fixture:f,db,out,relocate}){
 const evidence={fixture:'Signed anonymous identities, accepted station positions, two distinct Google identity subjects for votes; no injected club/photo/receipt/results.',clients:[]};
 for(const p of pages)await capturePhoneNet(p);
 const command=async(i,kind,data={})=>{const body=await pages[i].evaluate(command=>ov5FeatureNet.club(command),{reqId:randomUUID(),kind,...data});assert.equal(body.ok,true,JSON.stringify(body));return body;};
 for(const p of pages){await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});await p.getByRole('button',{name:'Ra phố',exact:true}).click();await p.waitForFunction(()=>!__hp.interior.active);}
 await relocate([0,1,2,3],quest3PublicPoints().find(p=>p.id==='station'));
 for(let i=0;i<2;i++)await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google',$1,$2)",['ov5-photo-voter-'+i,f.tokens[i].account.id]);
 const owner=pages[0];await owner.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('community'));
 await owner.getByRole('button',{name:'Nhóm, thư & tin mới',exact:true}).click();
 await owner.locator('dialog[open]').getByRole('button',{name:'Hồ sơ',exact:true}).click();
 const uploaded=owner.waitForResponse(r=>r.url().endsWith('/v1/platform/photos')&&r.request().method()==='POST');
 await owner.getByRole('button',{name:'Chụp ảnh trong game',exact:true}).click();const response=await uploaded;const photo=await response.json();assert.equal(response.status(),200,JSON.stringify(photo));
 const savedImage=await db.one('SELECT image FROM game.player_photo WHERE id=$1',[photo.id]);
 const stats=await sharp(Buffer.from(savedImage.image)).stats();
 assert.equal(stats.isOpaque,true,'Saved world capture must not be an empty transparent WebGL buffer');
 assert.ok(stats.channels.some(channel=>channel.stdev>1),'Saved capture must contain real scene detail');
 evidence.imageContent={opaque:stats.isOpaque,channelStdev:stats.channels.map(channel=>channel.stdev)};
 await owner.locator('dialog[open]').getByRole('button',{name:'Đóng',exact:true}).click();
 const club=(await command(0,'create',{name:'Anh Pho Cang',badge:{part:'wave',color:'#168b88'}})).created;
 for(let i=1;i<4;i++){await command(0,'invite',{target:f.tokens[i].account.id});await command(i,'accept',{clubId:club});}
 const event=(await command(0,'schedule',{activity:'contest',startsAt:new Date(Date.now()+3000).toISOString(),ranked:false})).eventId;await owner.waitForTimeout(3200);
 for(const p of pages){await p.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('club'));await p.locator('.club-more summary').click();await p.locator('.club-app').getByRole('button',{name:'Đi chơi cùng',exact:true}).click();await p.getByRole('button',{name:'Tham gia ở Ga Hải Phòng',exact:true}).click();await p.waitForTimeout(400);}
 await owner.getByRole('button',{name:'Tải ảnh đã chụp',exact:true}).click();await owner.getByRole('combobox',{name:'Ảnh đã chụp trong game',exact:true}).selectOption(photo.id);
 await owner.getByRole('button',{name:'Nộp ảnh',exact:true}).click();await owner.waitForTimeout(500);
 const stored=await db.one("SELECT progress->>'photoId' photo,finished FROM game.club_entries WHERE event_id=$1 AND account_id=$2",[event,f.tokens[0].account.id]);assert.equal(stored.photo,photo.id);assert.equal(stored.finished,true);
 for(const [i,p]of pages.entries()){
  await p.getByRole('button',{name:'Xem ảnh dự thi',exact:true}).click();
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('.club-app img')).some(img=>img.src.startsWith('blob:')&&img.complete&&img.naturalWidth===384));
  assert.equal(await p.getByText(/Chặng đã qua|Điểm tiếp theo/).count(),0);
  const thumbnail=p.locator('.club-app img[src^="blob:"]');
  await thumbnail.evaluate(img=>img.scrollIntoView({block:'center',behavior:'instant'}));
  await p.waitForTimeout(500);
  await thumbnail.screenshot({path:path.join(out,'club-thumbnail-'+(i+1)+'.png')});
  await p.screenshot({path:path.join(out,'club-photo-'+(i+1)+'.png')});evidence.clients.push({client:i+1,photoDecoded:true,authenticatedBlob:true});
 }
 await pages[1].getByRole('button',{name:'Bình chọn',exact:true}).click();await pages[1].waitForTimeout(500);
 assert.equal((await db.one('SELECT count(*)::int n FROM game.club_votes WHERE event_id=$1',[event])).n,1);
 assert.equal((await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[event,f.tokens[0].account.id])).score,1);
 const unauthorized=await owner.request.get(f.game+'/v1/platform/photo/'+photo.id);assert.equal(unauthorized.status(),401);
 Object.assign(evidence,{status:'PASS',photo:photo.id,event,submittedOwnedCapture:true,oneCommittedVote:true,unauthenticatedImageStatus:401});fs.writeFileSync(path.join(out,'club-photos.json'),JSON.stringify(evidence,null,2));
}

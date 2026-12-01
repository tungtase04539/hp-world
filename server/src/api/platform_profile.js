import sharp from 'sharp';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import {lockCommandAccounts} from '../game/talent/command-locks.js';

export async function register(app) {
  let photoBusy = false;
  const platform=()=>app.get('platform');
  const account=(req,options)=>platform().account(req,options);
  const canRead=async(viewer,target)=>{
    if(viewer!==target && await app.db.one("SELECT 1 FROM social_blocks WHERE kind='block' AND ((account_id=$1 AND target_id=$2) OR (account_id=$2 AND target_id=$1))",[viewer,target])) throw httpError(404,'not_found');
  };
  app.http.get('/v1/platform/profile/me',async req=>({id:await account(req,{gate:false})}));
  app.http.post('/v1/platform/profile/:id/report',async req=>{
    const id=await account(req,{gate:false}),target=req.params.id;
    if(!isUuid(target)||target===id)throw httpError(400,'bad_report');
    const session=app.get('social').sessionOf(id);
    if(!session)throw httpError(403,'not_online');
    const result=await app.get('chat').report(session,target,6,0);
    if(!result.ok)throw httpError(409,'report_rejected');
    return {reported:true};
  },{bodyLimit:128});
  app.http.get('/v1/platform/profile/:id',async req=>{
    const viewer=await account(req);
    const id=req.params.id;
    if(!isUuid(id)) throw httpError(400,'bad_id');
    await canRead(viewer,id);
    const row=await app.db.one(`SELECT c.display_name AS name,p.title_id AS title,p.highlight_id AS highlight,p.photo_id AS photo,
      (SELECT max(level) FROM job_levels WHERE account_id=c.account_id) AS job_level
      FROM characters c JOIN accounts a ON a.id=c.account_id LEFT JOIN game.profile p ON p.account_id=c.account_id
      WHERE c.account_id=$1 AND a.status='active'`,[id]);
    if(!row) throw httpError(404,'not_found');
    const stamps=(await app.db.query('SELECT landmark_id FROM passport_stamps WHERE account_id=$1 ORDER BY landmark_id LIMIT 20',[id])).rows.map(x=>x.landmark_id);
    // D10 guild adapter; the profile can render before that feature is merged.
    const guild=app.has('guild') ? await app.get('guild').profileName?.(id) : null;
    const talentProfile=app.has('talents')&&req.headers.authorization?await app.get('talents').profile(viewer,id):null;
    return {...row,stamps,guild:guild||null,...(talentProfile?{talents:talentProfile}:{})};
  });
  app.http.get('/v1/platform/photos',async req=>{
    const id=await account(req,{gate:false});
    return (await app.db.query('SELECT id,created_at FROM game.player_photo WHERE account_id=$1 ORDER BY created_at DESC LIMIT 20',[id])).rows;
  });
  app.http.get('/v1/platform/photo/:id',async (req,res)=>{
    const viewer=await account(req);
    if(!isUuid(req.params.id)) throw httpError(400,'bad_id');
    const row=await app.db.one("SELECT p.image,p.account_id FROM game.player_photo p JOIN accounts a ON a.id=p.account_id WHERE p.id=$1 AND a.status='active'",[req.params.id]);
    if(!row) throw httpError(404,'not_found');
    await canRead(viewer,row.account_id);
    res.send(200,{'content-type':'image/webp','cache-control':'no-store'},row.image);
  });
  app.http.post('/v1/platform/photos',async req=>{
    const id=await account(req),s=app.get('social').sessionOf(id),data=req.json?.image;
    const group=req.json?.groupCapture;
    if(group&&(!isUuid(group.instanceId)||!isUuid(group.captureId)||Object.keys(group).some(k=>!['instanceId','captureId'].includes(k))))throw httpError(400,'bad_photo');
    if(!s || typeof data!=='string' || !/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data) || data.length>200000) throw httpError(400,'bad_photo');
    if(photoBusy) throw httpError(503,'photo_busy');
    photoBusy=true;
    try {
    const bytes=Buffer.from(data.slice(data.indexOf(',')+1),'base64');
    let image;
    try { image=await sharp(bytes,{limitInputPixels:2e6}).resize(384,216,{fit:'cover'}).webp({quality:70}).toBuffer(); }
    catch { throw httpError(400,'bad_photo'); }
    if(image.length>80000) throw httpError(400,'bad_photo');
    const row=await app.db.tx(async q=>{
      if(group)await lockCommandAccounts(q,id,{instanceId:group.instanceId});
      if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id])) throw httpError(403,'account_deleted');
      const old=(await q.query('SELECT id FROM game.player_photo WHERE account_id=$1 ORDER BY created_at DESC OFFSET 19',[id])).rows;
      const added=await q.one('INSERT INTO game.player_photo(account_id,image) VALUES($1,$2) RETURNING id',[id,image]);
      if(group){if(!app.has('talentGroupCapture'))throw httpError(503,'service_unavailable');await app.get('talentGroupCapture')(q,{...group,accountId:id,photoId:added.id});}
      for(const x of old) await q.query('DELETE FROM game.player_photo WHERE id=$1',[x.id]);
      return added;
    });
    return row;
    } finally { photoBusy=false; }
  },{bodyLimit:210000});
  app.http.post('/v1/platform/profile',async req=>{
    const id=await account(req),b=req.json||{};
    for(const v of [b.title,b.highlight]) if(v!=null && (typeof v!=='string'||!/^[a-z][a-z0-9_.-]{0,63}$/.test(v))) throw httpError(400,'bad_profile');
    if(b.photo!=null && !isUuid(b.photo)) throw httpError(400,'bad_profile');
    if(b.photo && !await app.db.one('SELECT 1 FROM game.player_photo WHERE id=$1 AND account_id=$2',[b.photo,id])) throw httpError(403,'photo_not_owned');
    if(b.title && !await app.db.one('SELECT 1 FROM game.platform_grant WHERE account_id=$1 AND kind=$2 AND item_id=$3',[id,'title',b.title])) throw httpError(403,'title_not_owned');
    if(b.highlight && !await app.db.one('SELECT 1 FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND status=$3',[id,b.highlight,'claimed'])) throw httpError(403,'highlight_not_owned');
    await app.db.tx(async q=>{
      if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id])) throw httpError(403,'account_deleted');
      await q.query(`INSERT INTO game.profile(account_id,title_id,highlight_id,photo_id) VALUES($1,$2,$3,$4)
        ON CONFLICT(account_id) DO UPDATE SET title_id=EXCLUDED.title_id,highlight_id=EXCLUDED.highlight_id,photo_id=EXCLUDED.photo_id,updated_at=now()`,[id,b.title||null,b.highlight||null,b.photo||null]);
    });
    return {saved:true};
  },{bodyLimit:1024});
}

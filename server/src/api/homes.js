import { createHomes } from '../game/homes.js';
import { parseBool } from '../game/v2/registry.js';
import { createKeyedLimiter } from '../game/ratelimit.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { CHANNEL } from '../../../js/shared/protocol.js';
import { presetId } from '../../../js/shared/quickchat.js';
export function register(app) {
  const enabled=(app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))===true;
  const homes=createHomes({db:app.db,enabled});app.provide('homes',homes);
  const rate=createKeyedLimiter({rate:4,burst:12,max:20000}),messages=new Map();
  const erase=homes.erase;
  homes.erase=async(q,id)=>{
    messages.delete(id);for(const [owner,list] of messages){const kept=list.filter(m=>m.from!==id);if(kept.length)messages.set(owner,kept);else messages.delete(owner);}
    return erase(q,id);
  };
  const session=id=>app.has('social')?app.get('social').sessionOf(id):null;
  const mark=(id,owner)=>{const s=session(id);if(s?.entity){s.entity.homeOwner=owner;s.entity.homeUntil=owner?Date.now()+15000:0;}};
  async function identity(req){
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const c=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(c?.sub))throw httpError(401,'unauthorized');
    if(!rate.take(c.sub))throw httpError(429,'rate_limited');
    const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[c.sub]);
    if(a?.status!=='active'||!['12-13','14-15','16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
    if(app.has('quest3Authority')){const p=await app.get('quest3Authority').context(c.sub);if(!p?.canPlay||p.dailyLimitReached)throw httpError(403,'not_eligible');}
    return c.sub;
  }
  const safe=fn=>async(req,res)=>{try{return res.json(await fn(req),200,{'cache-control':'private, no-store'});}catch(e){throw httpError(e.status||503,e.status?e.message:'service_unavailable');}};
  app.http.get('/v1/homes',safe(async req=>homes.state(await identity(req))));
  if(enabled){
    app.http.get('/v1/homes/v2',safe(async req=>homes.v2State(await identity(req))));
    app.http.post('/v1/homes/v2/act',safe(async req=>homes.v2Act(await identity(req),req.json)),{bodyLimit:32768});
  }
  app.http.post('/v1/homes/edit',safe(async req=>homes.edit(await identity(req),req.json)),{bodyLimit:8192});
  app.http.post('/v1/homes/room',safe(async req=>{
    const id=await identity(req);if(!session(id))throw httpError(409,'session_required');
    try{const r=await homes.room(id,req.json);if(req.json?.action==='poll')req.anticheat={passive:true};if(r.owner)await app.db.query('DELETE FROM game.interior_presence WHERE account_id=$1',[id]);mark(id,r.owner||null);
      if(r.owner){const me=r.people.find(p=>p.account_id===id),s=session(id);r.people=r.people.filter(p=>p.account_id===id||!app.get('social').blocked(id,p.account_id));r.messages=(messages.get(r.owner)||[]).filter(m=>Date.now()-m.at<60000&&m.recipients.includes(id)&&Math.hypot(me.x-m.x,me.z-m.z)<=6&&(m.only===null||m.only===id)&&(m.from===id||presetId(m.text)>0||s?.trust?.caps?.readFree)&&!app.get('social').blocked(id,m.from)).slice(-30);}
      return r;
    }catch(e){throw e;}
  }),{bodyLimit:512});
  app.http.post('/v1/homes/chat',safe(async req=>{
    const id=await identity(req),s=session(id);
    if(!s||typeof req.json?.text!=='string'||req.json.text.length>240)throw httpError(400,'bad_request');
    const r=await homes.room(id,{action:'poll'}),me=r.people.find(p=>p.account_id===id);
    // Freeze the eligible nearby audience; later arrivals cannot inherit old private lines.
    const recipients=r.people.filter(p=>Math.hypot(me.x-p.x,me.z-p.z)<=6
      &&!app.get('social').blocked(id,p.account_id)
      &&(p.account_id===id||presetId(req.json.text)>0||session(p.account_id)?.trust?.caps?.readFree)).map(p=>p.account_id);
    const result=await app.get('chat').handle(s,CHANNEL.SAY,req.json.text,{home:{owner:r.owner,recipients}});
    if(!result.ok)throw httpError(403,result.reason||'chat_rejected');
    // Shared moderation and rate limits, with private room report evidence.
    const current=await homes.room(id,{action:'poll'});if(current.owner!==r.owner)throw httpError(409,'room_changed');
    await app.db.tx(async q=>{
      // Serialize with erasure of either sender or host before touching room RAM.
      const accounts=[...new Set([id,r.owner])];
      const locked=await q.query("SELECT id FROM accounts WHERE id=ANY($1::uuid[]) AND status='active' ORDER BY id FOR UPDATE",[accounts]);
      if(locked.rows.length!==accounts.length)throw httpError(403,'not_eligible');
      if(!await q.one('SELECT 1 FROM game.home_presence WHERE account_id=$1 AND owner_id=$2 AND expires_at>now() FOR UPDATE',[id,r.owner]))throw httpError(409,'not_in_home');
      const list=messages.get(r.owner)||[];list.push({recipients,from:id,name:s.displayName,text:result.deliverText,ref:result.ref,at:Date.now(),x:me.x,z:me.z,only:result.shadow?id:null});messages.set(r.owner,list.slice(-30));
    });return {ok:true};
  }),{bodyLimit:1024});
  app.timers.every(15000,'homes_cleanup',async()=>{
    rate.sweep();for(const [id,list] of messages)if(!list.some(m=>Date.now()-m.at<60000))messages.delete(id);
    await app.db.query('DELETE FROM game.home_presence WHERE expires_at<now()');
    await app.db.query('DELETE FROM game.home_invites WHERE expires_at<now()');
  });
}

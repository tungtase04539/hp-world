import { analyzeChat } from '../../../js/shared/textfilter.js';
import { httpError } from '../http/router.js';

export async function register(app) {
  const account=(req,options)=>app.get('platform').account(req,options);
  const member=async id=>{
    const row=await app.db.one('SELECT party_id FROM game.party_member WHERE account_id=$1',[id]);
    if(!row)throw httpError(403,'no_party');return row.party_id;
  };
  const eligible=async id=>{
    const row=await app.db.one("SELECT age_band FROM accounts WHERE id=$1 AND status='active'",[id]);
    if(!['16-17','18+'].includes(row?.age_band))return false;
    return !!await app.db.one("SELECT 1 FROM identities WHERE account_id=$1 AND provider='google'",[id]);
  };
  // D10 voice service consumes this authority after C2 merges it; no media permission is inferred from a token.
  app.provide('partyChannel',{
    partyOf:member, voiceEligible:async id=>{
      if(!await eligible(id)||!app.has('micPolicy'))return false;
      try {await member(id);return await app.get('micPolicy').canUse(id,'party')===true;}catch{return false;}
    },
    async members(id){const party=await member(id);return (await app.db.query('SELECT account_id FROM game.party_member WHERE party_id=$1',[party])).rows.map(r=>r.account_id);},
  });
  const last=new Map();
  app.http.get('/v1/platform/party/chat',async req=>{
    const id=await account(req),party=await member(id);
    if(!await eligible(id))throw httpError(403,'google_required');
    return (await app.db.query(`SELECT p.id,p.account_id,c.display_name,p.text,p.created_at FROM game.party_chat p JOIN characters c ON c.account_id=p.account_id
      WHERE p.party_id=$1 AND NOT EXISTS (SELECT 1 FROM social_blocks b WHERE b.kind='block' AND ((b.account_id=$2 AND b.target_id=p.account_id) OR (b.account_id=p.account_id AND b.target_id=$2)))
      ORDER BY p.id DESC LIMIT 50`,[party,id])).rows.reverse();
  });
  app.http.post('/v1/platform/party/chat',async req=>{
    const id=await account(req),party=await member(id),session=app.get('social').sessionOf(id),raw=req.json?.text;
    if(!session)throw httpError(403,'not_online');
    if(!await eligible(id))throw httpError(403,'google_required');
    if(await app.db.one(`SELECT 1 FROM game.party_member m JOIN social_blocks b ON
      (b.account_id=$1 AND b.target_id=m.account_id) OR (b.target_id=$1 AND b.account_id=m.account_id)
      WHERE m.party_id=$2 AND b.kind='block' LIMIT 1`,[id,party]))throw httpError(403,'blocked');
    if(typeof raw!=='string'||raw.length>300)throw httpError(400,'bad_chat');
    const sanction=app.get('chat').sanctionOf(id);
    if(sanction.mute!==0||sanction.ban!==0||sanction.shadow!==0)throw httpError(403,'chat_muted');
    if(Date.now()-(last.get(id)||0)<1500)throw httpError(429,'rate_limited');
    const filtered=analyzeChat(raw);
    if(!filtered.ok||filtered.action==='block'||filtered.action==='blockflag')throw httpError(400,'chat_filtered');
    last.set(id,Date.now());
    const row=await app.db.tx(async q=>{
      // Allow FK KEY SHARE when leave hands leadership to this account while we wait on the party.
      if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR NO KEY UPDATE",[id]))throw httpError(403,'account_deleted');
      if(!await q.one('SELECT id FROM game.party WHERE id=$1 FOR UPDATE',[party]))throw httpError(403,'no_party');
      const membership=await q.one('SELECT party_id FROM game.party_member WHERE account_id=$1 FOR UPDATE',[id]);
      if(membership?.party_id!==party)throw httpError(403,'no_party');
      return q.one('INSERT INTO game.party_chat(party_id,account_id,text,flagged) VALUES($1,$2,$3,$4) RETURNING id,created_at',[party,id,filtered.text,filtered.action==='flag']);
    });
    if(filtered.action==='flag')app.bus.emit('alert',{kind:'party_chat',text:'Một tin nhắn nhóm cần quản trị xem lại.'});
    return {id:row.id,createdAt:row.created_at};
  },{bodyLimit:1024});
  app.bus.on('start',()=>app.timers.every(3600000,'party_chat_purge',()=>app.db.query("DELETE FROM game.party_chat WHERE created_at<now()-interval '14 days'").catch(e=>app.log.warn('party chat purge',{err:e.message}))));
}

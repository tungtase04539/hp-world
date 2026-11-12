import crypto from 'node:crypto';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { gateActor } from '../http/actor_gate.js';
import { DEFAULT_CONFIG, SETTINGS, validateConfig, validateSettings, splitReward, referralCode, RaceGuard } from './platform_core.js';

const bad = (code = 'bad_request', status = 400) => { throw httpError(status,code); };
const validId = id => typeof id === 'string' && /^[a-z][a-z0-9_.-]{0,63}$/.test(id);
const text = (s,max=1000) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const obj = v => v && typeof v === 'object' && !Array.isArray(v);

export async function register(app) {
  let current = await app.db.one('SELECT revision,value FROM game.platform_config ORDER BY revision DESC LIMIT 1');
  if (!current) current = { revision: 0, value: DEFAULT_CONFIG };
  const config = () => ({ revision: Number(current.revision), value: current.value });
  const account = async (req, { gate = { playtime: true } } = {}) => {
    const h = req.headers.authorization || '', token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!token || token.length > 4096 || !app.has('auth')) bad('unauthorized',401);
    const claims = await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) bad('unauthorized',401);
    const row = await app.db.one('SELECT status FROM accounts WHERE id=$1', [claims.sub]);
    if (row?.status !== 'active') bad('unauthorized',401);
    // Preserve platform's 401 contract before the shared gameplay gate. Only
    // explicit ownership-only privacy/safety self-service opts out below.
    // Eligibility runs before handlers open transactions or read player data.
    if (gate !== false) await gateActor(app, claims.sub, gate);
    return claims.sub;
  };
  const googleLinked = async (q,id) => !!await q.one("SELECT 1 FROM identities WHERE account_id=$1 AND provider='google'",[id]);
  // D1 uses this same ledger and balance limit. Its service has no grantTx method.
  const grantTx = async (q,id,key,attachment) => {
    if (attachment.kind === 'money') {
      const service=app.has('economy') ? app.get('economy') : null;
      if (typeof service?.grantTx === 'function') return service.grantTx(q,id,key,attachment.amount);
      if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id])) bad('not_eligible',403);
      const prior = await q.one('SELECT 1 FROM wallet_ledger WHERE idempotency_key=$1',[key]);
      if (prior) return;
      const last = await q.one('SELECT balance,balance_version FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]);
      const balance=Number(last?.balance||0)+attachment.amount;
      if (!Number.isSafeInteger(balance) || balance>2000000000) bad('wallet_limit',409);
      await q.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'platform',$3,$4,$5)",[id,key,attachment.amount,balance,Number(last?.balance_version||0)+1]);
      if (service) await q.query(`INSERT INTO economy_daily(day,job_id,flow,source,transactions,total_amount) VALUES((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,'none','income','platform',1,$1)
        ON CONFLICT(day,job_id,flow,source) DO UPDATE SET transactions=economy_daily.transactions+1,total_amount=economy_daily.total_amount+EXCLUDED.total_amount`,[attachment.amount]);
    } else {
      await q.query('INSERT INTO game.platform_grant(account_id,grant_key,kind,item_id) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[id,key,attachment.kind,attachment.itemId]);
    }
  };
  const normalizeAttachment = a => {
    if (!Array.isArray(a)) a = [a];
    if (!a.length || a.length > 3 || a.some(x => !obj(x) || !['money','decor','title'].includes(x.kind) || (x.kind === 'money' ? !Number.isSafeInteger(x.amount) || x.amount < 1 || x.amount > 1e7 : !validId(x.itemId)))) bad('bad_attachment');
    return a;
  };
  const normalizeAudience = a => {
    if (!obj(a) || !['all','accounts','party'].includes(a.kind)) bad('bad_audience');
    if (a.kind === 'accounts' && (!Array.isArray(a.ids) || a.ids.length < 1 || a.ids.length > 1000 || a.ids.some(x => !isUuid(x)))) bad('bad_audience');
    if (a.kind === 'party' && !isUuid(a.id)) bad('bad_audience');
    return a;
  };
  const platform = {
    account,
    config,
    async configHistory() { return (await app.db.query('SELECT revision,value,actor,created_at,restored_from FROM game.platform_config ORDER BY revision DESC LIMIT 30')).rows; },
    async setConfig(value,actor,restore=null) {
      const next = validateConfig(value);
      const row = await app.db.one('INSERT INTO game.platform_config(value,actor,restored_from) VALUES($1,$2,$3) RETURNING revision,value',[JSON.stringify(next),actor,restore]);
      if (Number(row.revision)>Number(current.revision)) current = row;
      return {revision:Number(row.revision),value:row.value};
    },
    async rollback(revision,actor) {
      const row = await app.db.one('SELECT value FROM game.platform_config WHERE revision=$1',[revision]);
      if (!row) bad('not_found',404);
      return platform.setConfig(row.value,actor,revision);
    },
    async content(kind) {
      if (!['whats_new','faq','known_issue','announcement'].includes(kind)) bad('bad_kind');
      return (await app.db.query('SELECT id,vi,en,revision,updated_at FROM game.platform_content WHERE kind=$1 AND active=true ORDER BY updated_at DESC LIMIT 100',[kind])).rows;
    },
    async putContent(kind,id,b) {
      if (['whats_new','faq','known_issue','announcement'].includes(kind) && validId(id) && b?.active === false && b.vi == null && b.en == null) {
        const row=await app.db.one('UPDATE game.platform_content SET active=false,revision=revision+1,updated_at=now() WHERE kind=$1 AND id=$2 RETURNING *',[kind,id]);
        if(!row)bad('not_found',404);
        return row;
      }
      if (!['whats_new','faq','known_issue','announcement'].includes(kind) || !validId(id) || !text(b?.vi,4000) || !text(b?.en,4000) || typeof b?.active !== 'boolean') bad();
      const row=await app.db.one(`INSERT INTO game.platform_content(kind,id,vi,en,active) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(kind,id) DO UPDATE SET vi=EXCLUDED.vi,en=EXCLUDED.en,active=EXCLUDED.active,revision=game.platform_content.revision+1,updated_at=now() RETURNING *`,[kind,id,b.vi,b.en,b.active]);
      if(kind==='announcement'&&b.active&&app.has('sessions'))app.get('sessions').broadcastChat(b.vi);
      return row;
    },
    async draftMail(b,actor) {
      if (!obj(b) || !text(b.subjectVi,120) || !text(b.subjectEn,120) || !text(b.bodyVi,4000) || !text(b.bodyEn,4000) || !Number.isFinite(Date.parse(b.expiresAt)) || Date.parse(b.expiresAt) < Date.now()+60000 || Date.parse(b.expiresAt) > Date.now()+90*86400000) bad();
      const attachments = normalizeAttachment(b.attachments), audience = normalizeAudience(b.audience);
      return app.db.one(`INSERT INTO game.mail_campaign(subject_vi,subject_en,body_vi,body_en,attachment,audience,expires_at,prepared_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,state,expires_at`,[b.subjectVi,b.subjectEn,b.bodyVi,b.bodyEn,JSON.stringify(attachments),JSON.stringify(audience),b.expiresAt,actor]);
    },
    async mailDrafts(){return (await app.db.query("SELECT id,subject_vi,subject_en,body_vi,body_en,attachment,audience,expires_at,prepared_by FROM game.mail_campaign WHERE state='draft' AND expires_at>now() ORDER BY created_at DESC LIMIT 50")).rows;},
    async cancelMail(id){if(!isUuid(id))bad();const row=await app.db.one("UPDATE game.mail_campaign SET state='cancelled' WHERE id=$1 AND state='draft' RETURNING id",[id]);if(!row)bad('not_found',404);return {cancelled:true};},
    async approveMail(id,actor) {
      if (!isUuid(id)) bad();
      return app.db.tx(async q => {
        const mail = await q.one('SELECT * FROM game.mail_campaign WHERE id=$1 FOR UPDATE',[id]);
        if (!mail) bad('not_found',404);
        if (mail.state === 'sent') return { id,state:'sent',already:true,recipients:Number((await q.one('SELECT count(*) AS n FROM game.mail_receipt WHERE campaign_id=$1',[id])).n) };
        if (mail.state !== 'draft' || Date.parse(mail.expires_at) <= Date.now()) bad('mail_expired',409);
        const a = mail.audience;
        if (a.kind === 'all') await q.query("INSERT INTO game.mail_receipt(campaign_id,account_id) SELECT $1,id FROM accounts WHERE status='active' ON CONFLICT DO NOTHING",[id]);
        else if (a.kind === 'accounts') await q.query("INSERT INTO game.mail_receipt(campaign_id,account_id) SELECT $1,id FROM accounts WHERE id=ANY($2::uuid[]) AND status='active' ON CONFLICT DO NOTHING",[id,a.ids]);
        else await q.query("INSERT INTO game.mail_receipt(campaign_id,account_id) SELECT $1,m.account_id FROM game.party_member m JOIN accounts a ON a.id=m.account_id WHERE m.party_id=$2 AND a.status='active' ON CONFLICT DO NOTHING",[id,a.id]);
        await q.query("UPDATE game.mail_campaign SET state='sent',approved_by=$2,sent_at=now() WHERE id=$1",[id,actor]);
        const n = await q.one('SELECT count(*)::int AS n FROM game.mail_receipt WHERE campaign_id=$1',[id]);
        return { id,state:'sent',recipients:n.n };
      });
    },
    async inbox(id) { return (await app.db.query(`SELECT m.id,m.subject_vi AS "subjectVi",m.subject_en AS "subjectEn",m.body_vi AS "bodyVi",m.body_en AS "bodyEn",m.attachment AS attachments,m.expires_at AS "expiresAt",r.claimed_at AS "claimedAt" FROM game.mail_receipt r JOIN game.mail_campaign m ON m.id=r.campaign_id WHERE r.account_id=$1 AND m.state='sent' AND m.expires_at>now() ORDER BY m.sent_at DESC LIMIT 100`,[id])).rows; },
    async claim(id,mailId) {
      if (!isUuid(mailId)) bad();
      return app.db.tx(async q => {
        if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id])) bad('not_eligible',403);
        const r = await q.one(`SELECT r.claimed_at,m.attachment FROM game.mail_receipt r JOIN game.mail_campaign m ON m.id=r.campaign_id WHERE r.account_id=$1 AND r.campaign_id=$2 AND m.state='sent' AND m.expires_at>now() FOR UPDATE OF r`,[id,mailId]);
        if (!r) bad('mail_unavailable',404);
        if (r.claimed_at) return { claimed:true,already:true };
        for (const [i,a] of r.attachment.entries()) await grantTx(q,id,`mail:${mailId}:${id}:${i}`,a);
        await q.query('UPDATE game.mail_receipt SET claimed_at=now() WHERE account_id=$1 AND campaign_id=$2',[id,mailId]);
        return { claimed:true,already:false };
      });
    },
    async partyOf(id) {
      const row = await app.db.one('SELECT party_id FROM game.party_member WHERE account_id=$1',[id]);
      if (!row) return null;
      const members = (await app.db.query('SELECT m.account_id,c.display_name FROM game.party_member m JOIN characters c ON c.account_id=m.account_id WHERE m.party_id=$1 ORDER BY m.joined_at',[row.party_id])).rows;
      return { id:row.party_id,members };
    },
    async invite(id,to) {
      if (!isUuid(to) || id===to) bad();
      return app.db.tx(async q => {
        for (const who of [id,to].sort()) if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[who])) bad('not_eligible',403);
        let p = await q.one('SELECT party_id FROM game.party_member WHERE account_id=$1',[id]);
        if (!p) { const r=await q.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[id]); await q.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,r.id]); p={party_id:r.id}; }
        const n=await q.one('SELECT count(*)::int AS n FROM game.party_member WHERE party_id=$1',[p.party_id]);
        if(n.n>=4) bad('party_full',409);
        const friend=await q.one('SELECT 1 FROM friends WHERE account_id=$1 AND friend_id=$2',[id,to]);
        if (!friend) bad('friends_only',403);
        if(app.has('social') && app.get('social').blocked(id,to)) bad('blocked',403);
        return q.one(`INSERT INTO game.party_invite(party_id,from_id,to_id,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes') ON CONFLICT(party_id,to_id) DO UPDATE SET expires_at=EXCLUDED.expires_at,accepted_at=NULL RETURNING id,expires_at`,[p.party_id,id,to]);
      });
    },
    async accept(id,inviteId) {
      if (!isUuid(inviteId)) bad();
      return app.db.tx(async q => {
        const preview=await q.one('SELECT from_id FROM game.party_invite WHERE id=$1 AND to_id=$2',[inviteId,id]);
        if (!preview) bad('invite_expired',404);
        for (const who of [id,preview.from_id].sort()) if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[who])) bad('invite_expired',404);
        const inv=await q.one('SELECT * FROM game.party_invite WHERE id=$1 AND to_id=$2 FOR UPDATE',[inviteId,id]);
        if (!inv || Date.parse(inv.expires_at)<=Date.now()) bad('invite_expired',404);
        const party=await q.one('SELECT id FROM game.party WHERE id=$1 FOR UPDATE',[inv.party_id]);
        if (!party) bad('invite_expired',404);
        const existing=await q.one('SELECT party_id FROM game.party_member WHERE account_id=$1',[id]);
        if (existing) { if(existing.party_id===inv.party_id) return {partyId:inv.party_id,already:true}; bad('already_in_party',409); }
        if (inv.accepted_at) bad('invite_consumed',409);
        if (!await q.one('SELECT 1 FROM game.party_member WHERE account_id=$1 AND party_id=$2',[inv.from_id,inv.party_id])) bad('invite_expired',404);
        if (!await q.one('SELECT 1 FROM friends WHERE account_id=$1 AND friend_id=$2',[inv.from_id,id])) bad('friends_only',403);
        if (await q.one("SELECT 1 FROM social_blocks WHERE kind='block' AND ((account_id=$1 AND target_id=$2) OR (account_id=$2 AND target_id=$1))",[inv.from_id,id]) || (app.has('social') && app.get('social').blocked(inv.from_id,id))) bad('blocked',403);
        const n=await q.one('SELECT count(*)::int AS n FROM game.party_member WHERE party_id=$1',[inv.party_id]);
        if(n.n>=4) bad('party_full',409);
        await q.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,inv.party_id]);
        await q.query('UPDATE game.party_invite SET accepted_at=now() WHERE id=$1',[inviteId]);
        return { partyId:inv.party_id,members:n.n+1 };
      });
    },
    async leave(id) {
      return app.db.tx(async q=>{
        const m=await q.one('SELECT party_id FROM game.party_member WHERE account_id=$1',[id]); if(!m) return {left:false};
        await q.query('SELECT id FROM game.party WHERE id=$1 FOR UPDATE',[m.party_id]);
        await q.query('DELETE FROM game.party_member WHERE account_id=$1',[id]);
        const members=(await q.query('SELECT account_id FROM game.party_member WHERE party_id=$1 ORDER BY joined_at',[m.party_id])).rows;
        if(!members.length) await q.query('DELETE FROM game.party WHERE id=$1',[m.party_id]);
        else await q.query('UPDATE game.party SET leader_id=$2 WHERE id=$1 AND leader_id=$3',[m.party_id,members[0].account_id,id]);
        return {left:true};
      });
    },
    async rewardParty(eventId, actorId, amount, sceneRadius=40) {
      if (!validId(eventId)) bad();
      return app.db.tx(async q=>{
        await q.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`platform-reward:${eventId}`]);
        const prior=await q.one('SELECT shares FROM game.party_reward_event WHERE event_id=$1',[eventId]);
        if (prior) return {eventId,shares:prior.shares,already:true};
        const party=await q.one('SELECT party_id FROM game.party_member WHERE account_id=$1',[actorId]);
        const members=party ? (await q.query('SELECT account_id FROM game.party_member WHERE party_id=$1 ORDER BY joined_at',[party.party_id])).rows : [];
        if(members.length<2) bad('no_party',409);
        const social=app.has('social')?app.get('social'):null, actor=social?.sessionOf(actorId);
        if(!actor?.entity) bad('not_present',403);
        const present=members.map(m=>m.account_id).filter(id=>{const s=social.sessionOf(id);return s?.entity && s.channel===actor.channel && Math.hypot(s.entity.x-actor.entity.x,s.entity.z-actor.entity.z)<=sceneRadius;});
        if(present.length<2) bad('not_present',403);
        const shares=splitReward(amount,present);
        // Match erasure's account-first lock order before creating the event row.
        for (const s of shares) if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[s.id])) bad('not_eligible',403);
        await q.query('INSERT INTO game.party_reward_event(event_id,amount,shares) VALUES($1,$2,$3)',[eventId,amount,JSON.stringify(shares)]);
        for(const s of shares) {
          const row=await q.one('INSERT INTO game.party_reward(event_id,account_id,amount) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING amount',[eventId,s.id,s.amount]);
          if(row && s.amount) await grantTx(q,s.id,`party:${eventId}:${s.id}`,{kind:'money',amount:s.amount});
        }
        return {eventId,shares};
      });
    },
    async visitConsent(id,from) {
      if(!isUuid(from)) bad();
      const s=app.get('social').sessionOf(id); if(!s) bad('not_online',409);
      s.platformVisitConsent={from,until:Date.now()+60000}; return {ready:true,expiresIn:60};
    },
    async visit(id,targetId) {
      if(!isUuid(targetId)||id===targetId) bad();
      const social=app.get('social'),s=social.sessionOf(id),target=social.sessionOf(targetId);
      if(!s?.entity||!target?.entity||s.channel!==target.channel) bad('not_online',409);
      if(s.raceActive||target.raceActive||s.tournament||target.tournament) bad('competition_locked',403);
      if(s.platformVisitAt && Date.now()-s.platformVisitAt<120000) bad('cooldown',429);
      if(target.platformVisitConsent?.from!==id||target.platformVisitConsent.until<Date.now()) bad('consent_required',403);
      const p=await platform.partyOf(id),sameParty=p?.members.some(m=>m.account_id===targetId);
      if(!sameParty && !await app.db.one('SELECT 1 FROM friends WHERE account_id=$1 AND friend_id=$2',[id,targetId])) bad('friends_only',403);
      if(social.blocked(s,target)) bad('blocked',403);
      if(!app.has('platformTeleport')) bad('unavailable',503);
      app.get('platformTeleport').move(s,target);
      s.platformVisitAt=Date.now(); target.platformVisitConsent=null;
      return {moved:true};
    },
    async referralCode(id) { return referralCode(app.config.secrets.recoveryPepper,id); },
    async redeemReferral(id,inviterId,code) {
      if(!isUuid(inviterId)||id===inviterId||code!==referralCode(app.config.secrets.recoveryPepper,inviterId)) bad('bad_referral');
      const device=await app.db.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='device' ORDER BY created_at LIMIT 1",[id]);
      const other=await app.db.one("SELECT 1 FROM identities WHERE account_id=$1 AND provider='device' AND subject=$2",[inviterId,device?.subject||'']);
      if(!device || other) bad('referral_device',403);
      const deviceHash=crypto.createHmac('sha256',app.config.secrets.recoveryPepper).update('ref-device:'+device.subject).digest('hex');
      const row=await app.db.one('SELECT created_at FROM accounts WHERE id=$1 AND status=$2',[id,'active']);
      if(!row || Date.now()-Date.parse(row.created_at)>7*86400000) bad('referral_expired',403);
      if(!await app.db.one("SELECT 1 FROM accounts WHERE id=$1 AND status='active'",[inviterId])) bad('bad_referral',403);
      try { await app.db.tx(async q=>{
        for(const who of [id,inviterId].sort()) if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[who])) bad('bad_referral',403);
        const n=await q.one('SELECT count(*)::int AS n FROM game.referral WHERE inviter_id=$1',[inviterId]);
        if(n.n>=20)bad('referral_limit',429);
        await q.query('INSERT INTO game.referral(invitee_id,inviter_id,device_hash) VALUES($1,$2,$3)',[id,inviterId,deviceHash]);
      }); }
      catch(e){ if(e.code==='23505') bad('referral_duplicate',409); throw e; }
      return {accepted:true};
    },
    async finishReferral(id, tutorialDone) {
      if(!tutorialDone) bad('tutorial_required',403);
      return app.db.tx(async q=>{
        const preview=await q.one('SELECT inviter_id FROM game.referral WHERE invitee_id=$1',[id]);
        if(!preview) bad('not_found',404);
        for(const who of [id,preview.inviter_id].sort()) if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[who])) bad('bad_referral',403);
        const r=await q.one("SELECT * FROM game.referral WHERE invitee_id=$1 FOR UPDATE",[id]);
        if(!r) bad('not_found',404); if(r.status==='paid') return {paid:true,already:true};
        if(!await googleLinked(q,id)) bad('google_required',403);
        if(!await q.one("SELECT 1 FROM accounts WHERE id=$1 AND status='active'",[r.inviter_id])) bad('bad_referral',403);
        const duplicate=await q.one("SELECT 1 FROM game.referral WHERE inviter_id=$1 AND device_hash=$2 AND status='paid'",[r.inviter_id,r.device_hash]);
        if(duplicate) bad('referral_duplicate',409);
        for(const who of [id,r.inviter_id].sort()) await grantTx(q,who,`referral:${id}:${who}`,{kind:'decor',itemId:'invite_frame'});
        await q.query("UPDATE game.referral SET status='paid',completed_at=now() WHERE invitee_id=$1",[id]);
        return {paid:true,already:false};
      });
    },
  };
  app.provide('platform',platform);
  app.http.get('/v1/platform/config',()=>config());
  for(const kind of ['whats_new','faq','known_issue','announcement']) app.http.get('/v1/platform/'+kind,()=>platform.content(kind));
  app.http.get('/v1/platform/mail',async req=>platform.inbox(await account(req,{gate:false})));
  app.http.post('/v1/platform/mail/:id/claim',async req=>platform.claim(await account(req),req.params.id),{bodyLimit:128});
  app.http.get('/v1/platform/party',async req=>platform.partyOf(await account(req,{gate:false})));
  app.http.get('/v1/platform/party/invites',async req=>(await app.db.query(`SELECT i.id,i.from_id,c.display_name,i.expires_at FROM game.party_invite i JOIN characters c ON c.account_id=i.from_id WHERE i.to_id=$1 AND i.accepted_at IS NULL AND i.expires_at>now() ORDER BY i.expires_at LIMIT 20`,[await account(req,{gate:false})])).rows);
  app.http.post('/v1/platform/party/invite',async req=>platform.invite(await account(req),req.json?.to),{bodyLimit:1024});
  app.http.post('/v1/platform/party/accept',async req=>platform.accept(await account(req),req.json?.inviteId),{bodyLimit:1024});
  app.http.post('/v1/platform/party/leave',async req=>platform.leave(await account(req,{gate:false})),{bodyLimit:128});
  app.http.post('/v1/platform/visit/consent',async req=>platform.visitConsent(await account(req),req.json?.from),{bodyLimit:512});
  app.http.post('/v1/platform/visit',async req=>platform.visit(await account(req),req.json?.targetId),{bodyLimit:512});
  app.http.get('/v1/platform/settings',async req=>({value:(await app.db.one('SELECT value FROM game.settings WHERE account_id=$1',[await account(req,{gate:false})]))?.value||SETTINGS}));
  app.http.post('/v1/platform/settings',async req=>{const id=await account(req,{gate:false}),v=validateSettings(req.json);await app.db.tx(async q=>{if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))bad('not_eligible',403);await q.query('INSERT INTO game.settings(account_id,value) VALUES($1,$2) ON CONFLICT(account_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',[id,JSON.stringify(v)]);});return {value:v};},{bodyLimit:2048});
  app.http.get('/v1/platform/referral',async req=>{const id=await account(req,{gate:false});return {code:await platform.referralCode(id),invites:(await app.db.query('SELECT invitee_id,status,created_at,completed_at FROM game.referral WHERE inviter_id=$1 ORDER BY created_at DESC LIMIT 30',[id])).rows};});
  app.http.post('/v1/platform/referral/redeem',async req=>platform.redeemReferral(await account(req),req.json?.inviterId,req.json?.code),{bodyLimit:1024});
  app.http.post('/v1/platform/referral/finish',async req=>{const id=await account(req);const tutorial=await app.db.one('SELECT finished FROM onboarding WHERE account_id=$1',[id]);return platform.finishReferral(id,tutorial?.finished===true);},{bodyLimit:128});
  // A race authority is offered to D10. It consumes server accepted positions from the session layer.
  app.provide('raceGuardFactory', opts=>{
    const guard=new RaceGuard(opts);
    const flagged=new Map();let pending=0;
    const flag=(id,raceId,result)=>{
      if(result.ok || !isUuid(id) || !validId(raceId)) return;
      const now=Date.now(),key=id+':'+raceId+':'+result.reason;
      for(const [k,until] of flagged)if(until<=now)flagged.delete(k);
      // Bound both distinct reject keys and async writes. Rejections still apply when audit is coalesced.
      if(flagged.has(key)||flagged.size>=1024||pending>=8)return;
      flagged.set(key,now+60000);pending++;
      Promise.resolve().then(()=>app.db.query('INSERT INTO game.race_flag(account_id,race_id,reason,detail) VALUES($1,$2,$3,$4)',[id,raceId,result.reason,JSON.stringify({distance:result.distance??null})])).catch(e=>app.log?.warn?.('race flag failed',{err:e.message})).finally(()=>pending--);
    };
    return {start(id){guard.start(id);const s=app.has('social')?app.get('social').sessionOf(id):null;if(s)s.raceActive=true;},
      sample(id,raceId,x,z,vehicle){const result=guard.sample(id,x,z,vehicle);flag(id,raceId,result);return result;},
      checkpoint(id,raceId,index){const result=guard.checkpoint(id,index);flag(id,raceId,result);return result;},
      finish(id){const s=app.has('social')?app.get('social').sessionOf(id):null;if(s)s.raceActive=false;const result=guard.state.get(id);guard.state.delete(id);return result;}};
  });
}

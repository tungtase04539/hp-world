import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import webpush from 'web-push';
import { httpError } from '../http/router.js';

export function keyPath(env = process.env) {
  return env.HP_PLATFORM_VAPID_FILE || path.join(os.homedir(), '.hp-world', 'platform-vapid.json');
}
export function loadVapid(file = keyPath()) {
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file,'utf8'));
  const keys = webpush.generateVAPIDKeys();
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  fs.writeFileSync(file,JSON.stringify(keys),{flag:'wx',mode:0o600});
  return keys;
}
export async function register(app) {
  let keys;
  const vapid = () => {
    if (!keys) { keys = loadVapid(); webpush.setVapidDetails('mailto:ops@phocang.app',keys.publicKey,keys.privateKey); }
    return keys;
  };
  const platform = () => app.get('platform');
  const service = {
    publicKey: () => vapid().publicKey,
    async subscribe(accountId,sub) {
      const endpoint=sub?.endpoint;
      // URL parsing can strip controls or reinterpret delimiters; reject those raw bytes first.
      if (typeof endpoint !== 'string' || endpoint.length > 2048 || /[\u0000-\u0020\u007f-\u009f\s\\#]/.test(endpoint)) throw httpError(400,'bad_subscription');
      let url;
      try { url=new URL(endpoint); } catch { throw httpError(400,'bad_subscription'); }
      const authority=/^https:\/\/([^/?]*)/.exec(endpoint)?.[1];
      const host=url.hostname.toLowerCase();
      const provider=host==='fcm.googleapis.com'||host==='updates.push.services.mozilla.com'||host==='web.push.apple.com'||host.endsWith('.push.apple.com')||host.endsWith('.notify.windows.com');
      if (!authority || authority.includes('@') || url.protocol !== 'https:' || url.username || url.password || url.port || !provider || !sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string' || !/^[A-Za-z0-9_-]{40,150}$/.test(sub.keys.p256dh) || !/^[A-Za-z0-9_-]{16,100}$/.test(sub.keys.auth)) throw httpError(400,'bad_subscription');
      await app.db.tx(async q=>{
        if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[accountId])) throw httpError(403,'account_deleted');
        const existing=await q.one('SELECT account_id FROM game.push_subscription WHERE endpoint=$1',[endpoint]);
        if(existing && existing.account_id!==accountId) throw httpError(409,'subscription_owned');
        if(!existing && Number((await q.one('SELECT count(*) AS n FROM game.push_subscription WHERE account_id=$1',[accountId])).n)>=5) throw httpError(429,'subscription_limit');
        await q.query(`INSERT INTO game.push_subscription(account_id,endpoint,p256dh,auth,enabled) VALUES($1,$2,$3,$4,true)
          ON CONFLICT(endpoint) DO UPDATE SET p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth,enabled=true WHERE game.push_subscription.account_id=EXCLUDED.account_id`,[accountId,endpoint,sub.keys.p256dh,sub.keys.auth]);
      });
      return {enabled:true};
    },
    async unsubscribe(accountId,endpoint) {
      await app.db.query('DELETE FROM game.push_subscription WHERE account_id=$1 AND endpoint=$2',[accountId,endpoint]); return {enabled:false};
    },
    async send(kind,title,body,accountIds=null) {
      if(!['event','guild_race','gift'].includes(kind) || typeof title!=='string' || title.length>100 || typeof body!=='string' || body.length>300) throw httpError(400,'bad_push');
      vapid();
      const rows=(await app.db.query(`SELECT s.account_id,s.endpoint,s.p256dh,s.auth FROM game.push_subscription s JOIN accounts a ON a.id=s.account_id WHERE s.enabled=true AND a.status='active' AND ($1::uuid[] IS NULL OR s.account_id=ANY($1::uuid[])) LIMIT 5000`,[accountIds])).rows;
      let sent=0;
      for(const s of rows) {
        const admitted=await app.db.one(`UPDATE game.push_subscription SET sent_day=current_date,sent_count=CASE WHEN sent_day=current_date THEN sent_count+1 ELSE 1 END
          WHERE endpoint=$1 AND EXISTS (SELECT 1 FROM accounts a WHERE a.id=game.push_subscription.account_id AND a.status='active') AND (sent_day IS DISTINCT FROM current_date OR sent_count<3) RETURNING endpoint`,[s.endpoint]);
        if(!admitted) continue;
        try { await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}},JSON.stringify({kind,title,body}),{TTL:3600,urgency:'normal'}); sent++; }
        catch(e) { if(e.statusCode===404 || e.statusCode===410) await app.db.query('DELETE FROM game.push_subscription WHERE endpoint=$1',[s.endpoint]); else app.log.warn('push failed',{status:e.statusCode}); }
      }
      return {sent};
    },
  };
  app.provide('platformPush',service);
  app.http.get('/v1/platform/push/key',()=>({publicKey:service.publicKey()}));
  app.http.post('/v1/platform/push/subscribe',async req=>service.subscribe(await platform().account(req),req.json),{bodyLimit:4096});
  app.http.post('/v1/platform/push/unsubscribe',async req=>service.unsubscribe(await platform().account(req,{gate:false}),req.json?.endpoint),{bodyLimit:4096});
}

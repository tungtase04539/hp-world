import crypto from 'node:crypto';
import { httpError } from '../http/router.js';
export function googleSubject(pepper, sub) {
  return 'g1:' + crypto.createHmac('sha256', String(pepper)).update('google:' + sub).digest('base64url');
}
// Resolve provider subjects only from Auth's verified user endpoint, never user_metadata.
export async function verifiedGoogleSubject(config, token, expectedId, request = fetch) {
  const r = await request(config.url + '/auth/v1/user', { headers: { apikey: config.anonKey, authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw httpError(503, 'identity_unavailable');
  const user = await r.json();
  const identity = user.identities?.find(i => i.provider === 'google');
  const sub = identity?.identity_data?.sub;
  if (user.id !== expectedId || user.is_anonymous !== false || typeof sub !== 'string' || !sub || sub.length > 255) throw httpError(401, 'identity_conflict');
  return sub;
}
// One authoritative projection also supports legacy club/mic readers of identities.
export async function syncGoogleIdentity(q, accountId, subject) {
  if (subject) {
    const other = await q.one("SELECT account_id FROM identities WHERE provider='google' AND subject=$1", [subject]);
    const mine = await q.one("SELECT subject FROM identities WHERE provider='google' AND account_id=$1", [accountId]);
    if (other && other.account_id !== accountId || mine && mine.subject !== subject) throw httpError(409, 'identity_conflict');
    await q.query("INSERT INTO identities(provider,subject,account_id,email) VALUES('google',$1,$2,NULL) ON CONFLICT DO NOTHING", [subject,accountId]);
    // Concurrent ownership attempts must fail instead of granting a partial link.
    const owner = await q.one("SELECT account_id FROM identities WHERE provider='google' AND subject=$1", [subject]);
    if (owner?.account_id !== accountId) throw httpError(409, 'identity_conflict');
  } else {
    await q.query("DELETE FROM identities WHERE provider='google' AND account_id=$1", [accountId]);
  }
}

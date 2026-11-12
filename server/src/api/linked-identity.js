import crypto from 'node:crypto';
import { httpError } from '../http/router.js';
export function googleSubject(pepper, sub) {
  return 'g1:' + crypto.createHmac('sha256', String(pepper)).update('google:' + sub).digest('base64url');
}
// Resolve provider subjects only from Auth's verified user endpoint, never user_metadata.
export async function verifiedGoogleSubject(config, token, expectedId, request = fetch) {
  const maxBytes = 16 * 1024, injected = request !== fetch;
  const controller = new AbortController();
  let timer, body, reader, user;
  const cancel = target => {
    // Cancellation itself may stall; observe its rejection without extending the deadline.
    try { Promise.resolve(target?.cancel()).catch(() => {}); } catch {}
  };
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(httpError(503, 'identity_unavailable'));
      controller.abort();
    }, 10000);
  });
  const wait = async pending => {
    // Expiry wins even if a body/mock operation completes in the same turn.
    const result = await Promise.race([deadline, pending]);
    controller.signal.throwIfAborted();
    return result;
  };
  try {
    const pending = Promise.resolve().then(() => request(config.url + '/auth/v1/user', {
      headers: { apikey: config.anonKey, authorization: 'Bearer ' + token },
      redirect: 'error', signal: controller.signal,
    }));
    // An injected request may ignore abort and deliver a body after our deadline.
    pending.then(r => {
      if (controller.signal.aborted) { try { cancel(r?.body); } catch {} }
    }, () => {});
    const r = await wait(pending);
    body = r?.body;
    if (!r?.ok) throw new Error();
    if (injected && typeof r === 'object' && !(r instanceof Response) && !('body' in r) && typeof r.json === 'function') {
      // Trusted in-process fixtures only. Network responses always take the reader path.
      user = await wait(r.json());
      const serialized = JSON.stringify(user);
      if (typeof serialized !== 'string' || new TextEncoder().encode(serialized).byteLength > maxBytes) throw new Error();
    } else {
      if (!body || typeof body.getReader !== 'function') throw new Error();
      reader = body.getReader();
      const chunks = [];
      let size = 0;
      for (;;) {
        const { done, value } = await wait(reader.read());
        if (done) break;
        if (!(value instanceof Uint8Array) || (size += value.byteLength) > maxBytes) throw new Error();
        chunks.push(value.slice());
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      user = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    }
  } catch {
    controller.abort();
    throw httpError(503, 'identity_unavailable');
  } finally {
    clearTimeout(timer);
    if (reader) {
      cancel(reader);
      try { reader.releaseLock(); } catch {}
    } else cancel(body);
  }
  const plain = value => value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  try {
    if (!plain(user) || user.id !== expectedId || user.is_anonymous !== false || !Array.isArray(user.identities)) throw new Error();
    for (const identity of user.identities) {
      if (!plain(identity) || typeof identity.provider !== 'string' || !identity.provider) throw new Error();
    }
    const identities = user.identities.filter(i => i.provider === 'google');
    const data = identities.length === 1 ? identities[0].identity_data : null;
    const sub = plain(data) ? data.sub : undefined;
    if (typeof sub !== 'string' || !sub || sub.length > 255) throw new Error();
    return sub;
  } catch { throw httpError(401, 'identity_conflict'); }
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

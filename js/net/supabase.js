// Identity only. Game data and permissions remain authoritative on the game server.
let sdk;
const clients = new Map();
export async function identityClient(options) {
  if (!options.enabled) throw new Error('supabase_disabled');
  if (new URL(options.url).origin !== 'https://jenbqabgxlnefxaoxeoc.supabase.co') throw new Error('identity_project_mismatch');
  if (!sdk) sdk = new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = new URL('../../lib/supabase/supabase-2.79.0.js', import.meta.url).href;
    s.onload = () => resolve(window.supabase); s.onerror = () => { sdk = null; s.remove(); reject(new Error('identity_unavailable')); }; document.head.append(s);
  });
  const { createClient } = await sdk;
  if (!clients.has(options.url)) clients.set(options.url, createClient(options.url, options.anonKey, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'phocang.identity.v1' } }));
  return clients.get(options.url);
}
// mount: visible slot inside the open form. Appending to the end of a tall sheet hid the
// interaction-only checkbox below the fold on phones, so verification timed out (28/10 UI v3).
export async function captcha(siteKey, mount) {
  if (!siteKey) throw new Error('captcha_unavailable');
  return new Promise((resolve, reject) => {
    const box = document.createElement('div'); box.className = 'u3-captcha'; (mount || document.querySelector('dialog[open]') || document.body).append(box); let widget, done = false;
    const reveal = () => box.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    const finish = (error, token) => { if (done) return; done = true; clearTimeout(timer); if (widget != null) window.turnstile?.remove(widget); box.remove(); error ? reject(new Error('captcha_failed')) : resolve(token); };
    const timer = setTimeout(() => finish(true), 120000);
    const render = () => { if (done) return; widget = window.turnstile.render(box, { sitekey: siteKey, appearance: 'interaction-only', callback: token => finish(false, token), 'error-callback': () => finish(true), 'expired-callback': () => finish(true), 'before-interactive-callback': reveal }); };
    if (window.turnstile) render();
    else { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = render; s.onerror = () => finish(true); document.head.append(s); }
  });
}
// Visible widget rendered as soon as the entry sheet opens (owner 28/10: players must SEE the check).
// Verifies while the player types; token() hands out a fresh single-use token and re-arms the widget.
let turnstileReady;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve();
  return turnstileReady ||= new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = resolve; s.onerror = () => { turnstileReady = null; reject(new Error('captcha_failed')); }; document.head.append(s); });
}
export function captchaWidget(siteKey, mount) {
  if (!siteKey) throw new Error('captcha_unavailable');
  const box = document.createElement('div'); box.className = 'u3-captcha'; mount.append(box);
  let widget = null, token = null, at = 0, failed = false, gone = false; const waiters = [];
  const flush = () => { while (waiters.length) { const w = waiters.shift(); clearTimeout(w.timer); if (token) { const t = token; token = null; w.resolve(t); rearm(); } else w.reject(new Error('captcha_failed')); } };
  const rearm = () => { if (!gone && widget != null) window.turnstile?.reset(widget); };
  loadTurnstile().then(() => { if (gone) return; widget = window.turnstile.render(box, { sitekey: siteKey, appearance: 'always', callback: t => { token = t; at = Date.now(); failed = false; flush(); }, 'error-callback': () => { failed = true; flush(); }, 'expired-callback': () => { token = null; rearm(); }, 'before-interactive-callback': () => box.scrollIntoView?.({ block: 'center', behavior: 'smooth' }) }); }, () => { failed = true; flush(); });
  return {
    token(timeoutMs = 120000) {
      if (token && Date.now() - at < 280000) { const t = token; token = null; rearm(); return Promise.resolve(t); }
      if (failed) { failed = false; rearm(); }
      box.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      return new Promise((resolve, reject) => { const w = { resolve, reject, timer: setTimeout(() => { waiters.splice(waiters.indexOf(w), 1); reject(new Error('captcha_failed')); }, timeoutMs) }; waiters.push(w); });
    },
    reset() { token = null; rearm(); },
    remove() { gone = true; if (widget != null) window.turnstile?.remove(widget); box.remove(); },
  };
}
export function redirectUrl() { return location.origin + location.pathname; }
export async function googleLink(client) {
  const { data } = await client.auth.getSession();
  if (!data.session) throw new Error('no_identity');
  sessionStorage.setItem('phocang.linking', data.session.user.id);
  sessionStorage.setItem('phocang.linkBackup', JSON.stringify({ access_token: data.session.access_token, refresh_token: data.session.refresh_token }));
  const r = await client.auth.linkIdentity({ provider: 'google', options: { redirectTo: redirectUrl() } });
  if (r.error) { sessionStorage.removeItem('phocang.linking'); sessionStorage.removeItem('phocang.linkBackup'); throw r.error; }
  return r;
}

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

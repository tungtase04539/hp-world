import { resolveServer } from './server-config.js';
import { PUBLIC_SOLO } from './solo.js';
import { icon, openDialog } from './ui/port-kit.js';
import { entryName } from './shared/entry-name.js';
import { ageBandFromYear } from './demo.js';
import { POLICY_VERSION } from './demo_content.js';

const redirectUrl = () => location.origin + location.pathname;
export async function googleLink(client) {
  if (PUBLIC_SOLO) throw new Error('solo');
  return (await import('./net/supabase.js')).googleLink(client);
}

export async function chooseAccount(en) {
  const register = window.__hp ? (await import('./ui.js')).registerModal : null;
  return new Promise(resolve => {
    const root = document.createElement('div'); root.className = 'pc-kit';
    const d = document.createElement('dialog'); d.className = 'pc-dialog'; root.append(d);
    const unregister = register?.({isOpen:()=>d.open,close:()=>d.close(),blocking:true}) || (()=>{});
    d.addEventListener('keydown',e=>e.stopPropagation());
    const h = document.createElement('h2'); h.textContent = en ? 'Choose which character to keep playing' : 'Chọn nhân vật muốn tiếp tục';
    h.id = 'pc-account-choice-title'; d.setAttribute('aria-labelledby',h.id);
    const p = document.createElement('p'); p.textContent = en ? 'Google may already have a character. Both sets of progress remain separate; money and items are never merged.' : 'Google có thể đã có nhân vật khác. Hai tiến độ giữ riêng; tiền và đồ không tự gộp.';
    for (const [value, label] of [[false, en ? 'Keep this guest' : 'Giữ khách đang chơi'], [true, en ? 'Sign in to Google character' : 'Dùng nhân vật Google']]) {
      const b = document.createElement('button'); b.className = 'pc-btn'; b.textContent = label; b.onclick = () => { resolve(value); d.close(); }; d.append(b);
    }
    d.prepend(h,p); d.addEventListener('close', () => { unregister(); resolve(false); root.remove(); }, { once: true }); document.body.append(root); openDialog(d);
  });
}
function rememberEntry(gender) {
  try {
    localStorage.setItem('hp3d.demoSeen.v1', POLICY_VERSION);
    if (gender != null) localStorage.setItem('hp3d.appearance.v1', JSON.stringify({ gender: gender === 1 || gender === 'female' ? 'female' : 'male' }));
  } catch {}
}

export async function entryContext() {
  if (PUBLIC_SOLO) return null;
  const cfg = resolveServer(); if (!cfg || cfg.untrusted) return null;
  const { createSession } = await import('./net/session.js');
  const { identityClient } = await import('./net/supabase.js');
  const session = createSession(cfg), r = await session.identityOptions();
  return r.ok && r.body.enabled ? { session, options: r.body, client: await identityClient(r.body) } : null;
}
export async function enterIdentity(ctx, { login = false, lang = 'vi' } = {}) {
  if (PUBLIC_SOLO) return false;
  const en = lang === 'en', say = (vi, english) => en ? english : vi;
  if (login) {
    if (ctx.session.hasAccount && !await chooseAccount(en)) return false;
    const r = await ctx.client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl() } });
    if (r.error) throw r.error;
    return false;
  }
  // Resume before touching Supabase: never replace a stored character implicitly.
  if (ctx.session.hasAccount && !sessionStorage.getItem('phocang.linking') && !new URLSearchParams(location.search).has('code') && !new URLSearchParams(location.search).has('error')) {
    const resumed = await ctx.session.refresh();
    if (!resumed.ok) throw new Error(resumed.error);
    rememberEntry(ctx.session.account?.gender);
    return true;
  }
  const { data, error } = await ctx.client.auth.getSession();
  const callbackError = new URLSearchParams(location.search).get('error') || (error && sessionStorage.getItem('phocang.linking') ? 'link_failed' : null);
  if (error && !callbackError) throw error;
  if (callbackError || (sessionStorage.getItem('phocang.linking') && data?.session && sessionStorage.getItem('phocang.linking') !== data.session.user.id)) {
    const useGoogle = await chooseAccount(en);
    if (!useGoogle) {
      const backup = JSON.parse(sessionStorage.getItem('phocang.linkBackup') || 'null');
      if (backup) { const r = await ctx.client.auth.setSession(backup); if (r.error) throw r.error; }
    }
    sessionStorage.removeItem('phocang.linking'); sessionStorage.removeItem('phocang.linkBackup');
    history.replaceState(null, '', location.pathname);
    if (callbackError && useGoogle) {
      const r = await ctx.client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl() } });
      if (r.error) throw r.error;
      return false;
    }
    return enterIdentity(ctx, { lang });
  }
  if (data?.session) {
    const expected = sessionStorage.getItem('phocang.linking');
    if (expected && expected !== data.session.user.id) throw new Error('identity_conflict');
    const r = await ctx.session.exchangeIdentity(data.session.access_token);
    if (r.ok) { sessionStorage.removeItem('phocang.linking'); sessionStorage.removeItem('phocang.linkBackup'); rememberEntry(r.account?.gender); return true; }
    if (!['age_blocked','terms_required'].includes(r.error)) throw new Error(r.error);
  }
  return new Promise(resolve => {
    const root = document.createElement('div'); root.className = 'pc-kit';
    const d = document.createElement('dialog'); d.className = 'pc-dialog pc-entry'; root.append(d);
    d.innerHTML = `<form><img src="assets/uikit/art/achievement-128.webp" alt="" width="64" height="64"><h2>${say('Hẹn gặp bạn trong phố','See you in the city')}</h2><label class="pc-field">${say('Tên nhân vật (3–16 ký tự)','Character name (3–16 characters)')}<input class="pc-input" name="nickname" required minlength="3" maxlength="16" autocomplete="nickname"></label><label class="pc-field">${say('Năm sinh · từ 16 tuổi','Birth year · ages 16+')}<input class="pc-input" name="year" type="number" required min="${new Date().getFullYear()-110}" max="${new Date().getFullYear()-17}" inputmode="numeric"></label><label class="pc-field">${say('Nhân vật','Character')}<select class="pc-input" name="gender"><option value="0">${say('Nam','Male')}</option><option value="1">${say('Nữ','Female')}</option></select></label><p><a href="terms.html" target="_blank" rel="noopener">${say('Điều khoản','Terms')}</a> · <a href="privacy.html" target="_blank" rel="noopener">${say('Chính sách dữ liệu','Privacy policy')}</a></p><label class="pc-switch"><input name="terms" type="checkbox" required>${say('Tôi đồng ý điều khoản và xử lý dữ liệu cần thiết.','I agree to the terms and necessary data processing.')}</label><p>${say('Khách chỉ dùng câu nói nhanh, chưa có mic. Xoá dữ liệu trình duyệt hoặc đổi máy có thể mất nhân vật. Liên kết Google trong game để lưu.','Guests use quick phrases without a microphone. Clearing browser data or changing devices may lose your character. Link Google in game to save.')}</p><p role="alert"></p><button class="pc-btn primary" type="submit">${say('CHƠI NGAY','PLAY NOW')}</button><button class="pc-btn" type="button">${say('Đóng','Close')}</button></form>`;
    d.querySelector('h2').prepend(icon('passport'));
    d.querySelector('h2').id = 'pc-entry-title'; d.setAttribute('aria-labelledby','pc-entry-title');
    const form = d.querySelector('form'), alert = d.querySelector('[role=alert]'), submit = d.querySelector('[type=submit]');
    d.querySelector('[type=button]').onclick = () => d.close();
    d.addEventListener('close', () => { form.reset(); root.remove(); resolve(false); }, { once: true });
    form.onsubmit = async e => {
      e.preventDefault(); const f = new FormData(form), birthYear = Number(f.get('year')), nickname = String(f.get('nickname')).normalize('NFC').trim();
      if (!ageBandFromYear(birthYear) || !entryName(nickname).ok) { alert.textContent = say('Kiểm tra năm sinh và chọn tên phù hợp.','Check your birth year and choose an appropriate name.'); return; }
      submit.disabled = true;
      try {
        let session = (await ctx.client.auth.getSession()).data.session;
        if (!session) {
          const r = await ctx.client.auth.signInAnonymously({ options: ctx.options.testlinkGuest === true ? {} : { captchaToken: await (await import('./net/supabase.js')).captcha(ctx.options.siteKey) } });
          if (r.error) throw r.error; session = r.data.session;
        }
        const r = await ctx.session.exchangeIdentity(session.access_token, { nickname, birthYear, gender: Number(f.get('gender')), acceptTerms: f.get('terms') === 'on', policyVersion: ctx.options.policyVersion });
        if (!r.ok) throw new Error(r.error);
        navigator.storage?.persist?.().catch(() => {});
        rememberEntry(r.account?.gender ?? Number(f.get('gender'))); resolve(true); d.close();
      } catch (e) {
        const code = e.code || e.message;
        alert.textContent = code === 'nick_taken' ? say('Tên này đã có người dùng. Hãy chọn tên khác.','This name is taken. Please choose another.')
          : code === 'anonymous_provider_disabled' ? say('Chơi khách tạm chưa sẵn sàng. Vui lòng thử lại sau.','Guest play is temporarily unavailable. Please try later.')
          : code === 'registration_closed' ? say('Máy chủ đang tạm đóng đăng ký. Hãy thử lại sau.','Registration is temporarily closed. Please try later.')
          : code === 'captcha_failed' ? say('Chưa xác minh được. Hãy thử lại.','Verification failed. Please try again.')
          : say('Chưa vào được. Hãy kiểm tra kết nối và thử lại.','Unable to enter. Check your connection and try again.');
      }
      finally { submit.disabled = false; }
    };
    document.body.append(root); openDialog(d);
  });
}

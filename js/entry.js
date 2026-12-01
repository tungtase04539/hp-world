import { resolveServer } from './server-config.js';
import { PUBLIC_SOLO } from './solo.js';
import { openDialog } from './ui/port-kit.js';
import { icon } from './ui3/icon.js';
import { entryError, inAppBrowser } from './ui3/outgame.js';
import { entryName } from './shared/entry-name.js';
import { ageBandFromYear } from './demo.js';
import { POLICY_VERSION } from './demo_content.js';
import { focusText } from './ui/soft_focus.js';
import { markNewPlayData } from './play_data.js';
import { COPY as ENTRY_COPY } from './demo_content_online.js'; // YEAR1
import { birthYearInputError } from './entry_v2_machine.js'; // YEAR1

// Default N1 characters, face crops from their original GPT concept sheet (docs/brand/ui3-out-art.json); decorative, the card label names the choice.
function entryPortrait(gender) {
  return `<img class="out-portrait" src="assets/brand/ui3-out/entry-${gender===0?'male':'female'}.webp" width="96" height="96" alt="" aria-hidden="true" decoding="async">`;
}

const redirectUrl = () => location.origin + location.pathname;
// The SDK's wire value is fixed; callers and entry state stay provider-neutral.
export function signInIdp(client, redirectTo = redirectUrl()) {
  return client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
}
export async function idpLink(client) {
  if (PUBLIC_SOLO) throw new Error('solo');
  if (await externalBrowserHelp()) return null;
  const { googleLink: linkIdp } = await import('./net/supabase.js');
  return linkIdp(client);
}

// In-app browsers often cannot finish an OAuth redirect. Explain before leaving.
async function externalBrowserHelp(en = document.documentElement.lang === 'en') {
  if (!inAppBrowser()) return false;
  await new Promise(resolve => {
    const d=document.createElement('dialog');d.className='u3-out out-choice';d.id='outBrowserHelp';
    d.setAttribute('aria-labelledby','out-browser-title');
    const h=document.createElement('h2');h.id='out-browser-title';h.textContent=en?'Open in your browser':'Mở bằng trình duyệt ngoài';
    const p=document.createElement('p');p.textContent=en?'Open the app menu, choose “Open in browser”, then sign in again. Your character stays here.':'Mở danh mục của ứng dụng, chọn “Mở bằng trình duyệt”, rồi đăng nhập lại. Nhân vật của bạn vẫn được giữ.';
    const b=document.createElement('button');b.type='button';b.className='u3-button u3-button-primary';b.textContent=en?'Understood':'Đã hiểu';b.onclick=()=>d.close();
    d.append(h,p,b);d.addEventListener('close',()=>{d.remove();resolve();},{once:true});document.body.append(d);openDialog(d);
  });
  return true;
}
function linkedNotice(en) {
  // The real exchange must have succeeded before this message can be shown.
  const node=document.createElement('div');node.className='u3-out out-linked-notice';node.setAttribute('role','status');
  node.append(icon('cloud-check'),document.createTextNode(en?'Account linked. Your character is saved.':'Đã liên kết tài khoản. Nhân vật của bạn đã được lưu.'));
  const close=document.createElement('button');close.type='button';close.className='u3-button u3-button-quiet u3-button-icon';close.setAttribute('aria-label',en?'Close':'Đóng');close.append(icon('close'));close.onclick=()=>node.remove();node.append(close);document.body.append(node);
}
export async function chooseAccount(en) {
  const register = window.__hp ? (await import('./ui.js')).registerModal : null;
  return new Promise(resolve => {
    const root = document.createElement('div'); root.className = 'pc-kit';
    const d = document.createElement('dialog'); d.className = 'pc-dialog out-choice u3-out';d.id='outAccountChoice'; root.append(d);
    const unregister = register?.({isOpen:()=>d.open,close:()=>d.close(),blocking:true}) || (()=>{});
    d.addEventListener('keydown',e=>e.stopPropagation());
    const h = document.createElement('h2'); h.textContent = en ? 'Choose which character to keep playing' : 'Chọn nhân vật muốn tiếp tục';
    h.id = 'pc-account-choice-title'; d.setAttribute('aria-labelledby',h.id);
    const p = document.createElement('p'); p.textContent = en ? 'Google may already have a character. Both sets of progress remain separate; money and items are never merged.' : 'Google có thể đã có nhân vật khác. Hai tiến độ giữ riêng; tiền và đồ không tự gộp.';
    for (const [value, label] of [[false, en ? 'Keep this guest' : 'Giữ khách đang chơi'], [true, en ? 'Sign in to Google character' : 'Dùng nhân vật Google']]) {
      const b = document.createElement('button'); b.className = 'u3-button u3-button-secondary'; b.textContent = label; b.onclick = () => { resolve(value); d.close(); }; d.append(b);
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
// Preserve the account identity before refresh: a 401 may clear the game store.
export async function resumeIdentity(ctx) {
  const prev = ctx.session.account && { id: ctx.session.account.id, displayName: ctx.session.account.displayName, gender: ctx.session.account.gender };
  if (!prev) return { status: 'lost', error: 'no_account' };
  // refresh() clears an expired game session. Keep its existing recovery entry
  // until identity recovery succeeds; never replace a newer tab's saved entry.
  let recoveryEntries = [];
  try { recoveryEntries = Object.entries(JSON.parse(localStorage.getItem('hp3d.mp.v1') || '{}')).filter(([, value]) => value?.account?.id === prev.id); } catch {}
  let r;
  try { r = await ctx.session.refresh(); } catch (e) { r = { ok: false, error: e.code || e.message || 'network' }; }
  if (r.ok) return { status: 'ok', account: ctx.session.account || r.account || prev };
  const result = (status, error = r.error) => {
    if (status !== 'error' && recoveryEntries.length) {
      try {
        const current = JSON.parse(localStorage.getItem('hp3d.mp.v1') || '{}');
        let changed = false;
        // SESS1: identity recovery may keep the account, but must not make a rejected token reusable.
        for (const [origin, value] of recoveryEntries) if (!current[origin]) { current[origin] = { ...value, refreshPending: true }; changed = true; }
        if (changed) localStorage.setItem('hp3d.mp.v1', JSON.stringify(current));
      } catch {}
    }
    return { status, error, account: prev };
  };
  if (r.error === 'banned') return result('error');
  if (r.error === 'terms_required') return result('terms_required');
  const expired = r.status === 401 || ['unauthorized', 'no_account', 'refresh_reused'].includes(r.error);
  if (expired || r.error === 'supabase_auth_required') {
    let identity;
    try { identity = await ctx.client.auth.getSession(); } catch { return result('offline', 'identity_unavailable'); }
    if (identity.error) return result('offline', 'identity_unavailable');
    const session = identity.data?.session;
    if (!session || session.user?.id !== prev.id) return result('lost');
    // Missing/rejected identity with a matching SDK session can be retried later.
    if (!expired) return result('offline');
    let recovered;
    try { recovered = await ctx.session.exchangeIdentity(session.access_token); }
    catch (e) { return result('offline', e.code || e.message || 'network'); }
    if (recovered.ok) return recovered.account?.id === prev.id
      ? { status: 'ok', recovered: true, account: recovered.account }
      : result('error', 'identity_conflict');
    if (recovered.error === 'terms_required') return result('terms_required');
    if (recovered.error === 'banned' || recovered.error === 'age_blocked') return result('error', recovered.error);
    if (recovered.error === 'supabase_auth_required') {
      try {
        const next = await ctx.client.auth.getSession();
        if (next.error) return result('offline', 'identity_unavailable');
        if (!next.data?.session || next.data.session.user?.id !== prev.id) return result('lost', recovered.error);
      } catch { return result('offline', 'identity_unavailable'); }
    }
    return result('offline', recovered.error);
  }
  if (r.status === 0 || r.status >= 500 || ['network', 'timeout', 'identity_unavailable'].includes(r.error)) return result('offline');
  return result('error');
}

export async function identityCallback(ctx, { lang = 'vi', beforeRedirect = () => {}, remember = true } = {}) {
  const en = lang === 'en';
  const { data, error } = await ctx.client.auth.getSession();
  const callbackError = new URLSearchParams(location.search).get('error') || (error && sessionStorage.getItem('phocang.linking') ? 'link_failed' : null);
  if (error && !callbackError) throw error;
  if (callbackError || (sessionStorage.getItem('phocang.linking') && data?.session && sessionStorage.getItem('phocang.linking') !== data.session.user.id)) {
    const useIdp = await chooseAccount(en);
    if (!useIdp) {
      const backup = JSON.parse(sessionStorage.getItem('phocang.linkBackup') || 'null');
      if (backup) { const r = await ctx.client.auth.setSession(backup); if (r.error) throw r.error; }
    }
    sessionStorage.removeItem('phocang.linking'); sessionStorage.removeItem('phocang.linkBackup');
    history.replaceState(null, '', location.pathname);
    if (callbackError && useIdp) {
      beforeRedirect();
      const r = await signInIdp(ctx.client);
      if (r.error) throw r.error;
      return { status: 'redirected' };
    }
    return { status: 'retry' };
  }
  if (data?.session) {
    const expected = sessionStorage.getItem('phocang.linking');
    if (expected && expected !== data.session.user.id) throw new Error('identity_conflict');
    const r = await ctx.session.exchangeIdentity(data.session.access_token);
    if (r.ok) { if (expected) linkedNotice(en); history.replaceState(null, '', location.pathname + (en ? '?lang=en' : '')); sessionStorage.removeItem('phocang.linking'); sessionStorage.removeItem('phocang.linkBackup'); if (remember) rememberEntry(r.account?.gender); return { status: 'entered', account: r.account }; }
    if (!['age_blocked','terms_required'].includes(r.error)) throw new Error(r.error);
    return { status: 'form', error: r.error, account: ctx.session.account };
  }
  return { status: 'form' };
}

export async function enterIdentity(ctx, { login = false, lang = 'vi' } = {}) {
  if (PUBLIC_SOLO) return false;
  const en = lang === 'en', say = (vi, english) => en ? english : vi;
  if (login) {
    if (await externalBrowserHelp(en)) return false;
    if (ctx.session.hasAccount && !await chooseAccount(en)) return false;
    const r = await signInIdp(ctx.client);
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
  const callback = await identityCallback(ctx, { lang });
  if (callback.status === 'entered') return true;
  if (callback.status === 'redirected') return false;
  if (callback.status === 'retry') return enterIdentity(ctx, { lang });
  // PLAYDATA1: the consent line names play-data recording. `both` is a provable vi/en pair for tools/check_i18n_js.mjs.
  const both = (vi, english) => lang === 'en' ? english : vi;
  const yearCopy = ENTRY_COPY[en ? 'en' : 'vi']; // YEAR1
  return new Promise(resolve => {
    const root = document.createElement('div'); root.className = 'pc-kit';
    const d = document.createElement('dialog'); d.className = 'pc-dialog pc-entry';d.id='outEntry'; root.append(d);
    d.classList.add('u3-out');
    d.innerHTML = `<header><span class="out-well"></span><div><h2>${say('Hẹn gặp bạn trong phố','See you in the city')}</h2><p>${say('Chọn dáng, đặt tên rồi vào phố, chưa tới một phút.','Pick a character and a name, then enter the city.')}</p></div></header><form novalidate>
      <fieldset><legend>${say('Nhân vật','Character')}</legend><div class="out-characters">${[[0,'Nam','Male','male'],[1,'Nữ','Female','female']].map(([value,vi,en,asset])=>`<label class="out-character out-character-${asset}"><input type="radio" name="gender" value="${value}" ${value===0?'checked':''}><span class="out-character-copy"><strong>${say(vi,en)}</strong></span>${entryPortrait(value)}<span class="out-character-check" aria-hidden="true"></span></label>`).join('')}</div></fieldset>
      <div class="out-field-group"><label class="pc-field"><span class="out-field-head"><span>${say('Tên nhân vật (3–16 ký tự)','Character name (3–16 characters)')}</span><span class="out-name-count" aria-hidden="true">0/16</span></span><input class="pc-input" name="nickname" required minlength="3" maxlength="16" autocomplete="nickname" aria-describedby="out-name-error"></label><p id="out-name-error" class="out-error" aria-live="polite"></p>
      <div class="out-suggestions"><span class="out-field-hint">${say('Gợi ý:','Try:')}</span>${['An Cảng','An Phượng','An Hải'].map(n=>`<button type="button" data-name="${n}">${n}</button>`).join('')}</div>
      </div><div class="out-field-group"><label class="pc-field">${yearCopy.year}<input class="pc-input" name="year" type="text" required inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="bday-year" placeholder="2005" aria-label="${yearCopy.yearAria}" aria-describedby="out-year-example out-year-hint out-year-error"></label><p id="out-year-example" class="out-field-hint">${yearCopy.yearExample}</p><p id="out-year-hint" class="out-field-hint">${say('Chỉ dùng để kiểm tra tuổi, không hiện cho người chơi khác.','Used only to check eligibility, never shown to other players.')}</p><p id="out-year-error" class="out-error" aria-live="polite"></p>
      </div><label class="pc-switch"><input name="terms" type="checkbox" required aria-describedby="out-entry-error"><span>${say('Tôi đồng ý','I agree to the')} <a href="terms.html?lang=${lang}" target="_blank" rel="noopener">${say('Điều khoản','Terms')}</a> ${say('và','and')} <a href="privacy.html?lang=${lang}" target="_blank" rel="noopener">${both('Quyền riêng tư','Privacy policy')}</a>${both(', gồm việc ghi dữ liệu chơi để phát triển ứng dụng (tắt được trong Góp ý → Cài đặt dữ liệu).',', including recording play data to develop the app (you can turn it off in Feedback → Data settings).')}</span></label>
      <div class="out-guest-note"><span class="out-note-icon"></span><p>${say('Khách dùng câu nói nhanh, chưa có mic. Xoá dữ liệu trình duyệt hoặc đổi máy có thể mất nhân vật. Liên kết Google trong game để lưu.','Guests use quick phrases without a microphone. Clearing browser data or changing devices may lose your character. Link Google in game to save.')}</p></div>
      <div class="out-captcha" data-entry-captcha></div><p id="out-entry-error" class="out-error" role="alert"></p><div class="out-entry-actions"><button class="u3-button u3-button-primary u3-button-hero" type="submit"><span>${say('Chơi ngay','Play now')}</span></button><button class="u3-button u3-button-quiet" type="button" data-entry-close>${say('Đóng','Close')}</button></div><p class="out-field-hint out-year-consent">${yearCopy.entryAgeConsent}</p></form>`;
    d.querySelectorAll('.out-character-check').forEach(node=>node.append(icon('check')));
    d.querySelector('header .out-well').append(icon('identity'));
    d.querySelector('.out-note-icon').append(icon('info'));
    d.querySelector('[type=submit]').prepend(icon('play-entry'));
    d.querySelector('h2').id = 'pc-entry-title'; d.setAttribute('aria-labelledby','pc-entry-title');
    const form = d.querySelector('form'), alert = d.querySelector('[role=alert]'), submit = d.querySelector('[type=submit]');
    d.querySelector('[data-entry-close]').onclick = () => d.close();
    let captchaBox = null;
    d.addEventListener('close', () => { captchaBox?.remove(); form.reset(); root.remove(); resolve(false); }, { once: true });
    const nameInput=form.elements.nickname, yearInput=form.elements.year;
    const nameError=d.querySelector('#out-name-error'),yearError=d.querySelector('#out-year-error');
    function showError(node,message){node.textContent=message;if(message)node.prepend(icon('warning'));}
    function validateName(force=false){
      const value=nameInput.value.normalize('NFC').trim();
      d.querySelector('.out-name-count').textContent=`${[...nameInput.value].length}/16`;
      const valid=entryName(value).ok;
      nameInput.setAttribute('aria-invalid',String(!valid&&(force||value.length>0)));
      showError(nameError,!valid&&(force||value.length>0)?entryError('nickname_invalid',lang):'');
      return valid;
    }
    nameInput.addEventListener('input',()=>{validateName();alert.textContent='';});
    yearInput.addEventListener('input',()=>{yearError.textContent='';yearInput.removeAttribute('aria-invalid');});
    d.querySelectorAll('[data-name]').forEach(b=>b.onclick=()=>{nameInput.value=b.dataset.name;validateName(true);if(!globalThis.matchMedia?.('(pointer: coarse)')?.matches)nameInput.focus();});
    let submitting=false;
    form.onsubmit = async e => {
      e.preventDefault(); if(submitting)return; const f = new FormData(form), birthYear = Number(f.get('year')), nickname = String(f.get('nickname')).normalize('NFC').trim();
      const yearMistake=birthYearInputError(f.get('year')); // YEAR1: never send an age as a birth year.
      const nameValid=validateName(true), ageValid=!yearMistake&&!!ageBandFromYear(birthYear);
      yearInput.setAttribute('aria-invalid',String(!ageValid));showError(yearError,yearMistake?yearCopy.yearInvalid:ageValid?'':entryError('age_blocked',lang));
      if(yearMistake){yearInput.focus();return;} // YEAR1: explicit correction after the player's submit, including touch.
      if(!nameValid){focusText(nameInput);return;}if(!ageValid){focusText(yearInput);return;}
      if(f.get('terms')!=='on'){showError(alert,entryError('terms_required',lang));form.elements.terms.focus();return;}
      submitting=true;submit.disabled=true;submit.setAttribute('aria-busy','true');alert.textContent='';
      submit.querySelector('span').textContent=say('Đang vào phố…','Entering…');
      try {
        let session = (await ctx.client.auth.getSession()).data.session;
        if (!session) {
          const r = await ctx.client.auth.signInAnonymously({ options: { captchaToken: await (captchaBox ||= (await import('./net/supabase.js')).captchaWidget(ctx.options.siteKey, d.querySelector('[data-entry-captcha]'))).token() } });
          if (r.error) { captchaBox?.reset(); throw r.error; } session = r.data.session;
        }
        const r = await ctx.session.exchangeIdentity(session.access_token, { nickname, birthYear, gender: Number(f.get('gender')), acceptTerms: f.get('terms') === 'on', policyVersion: ctx.options.policyVersion });
        if (!r.ok) throw new Error(r.error);
        if (callback.error !== 'terms_required') markNewPlayData(r.account?.id);
        navigator.storage?.persist?.().catch(() => {});
        rememberEntry(r.account?.gender ?? Number(f.get('gender'))); resolve(true); d.close();
      } catch (e) {
        const code = e.code || e.message;
        showError(alert,entryError(code,lang));
        if(code==='nick_taken'){nameInput.setAttribute('aria-invalid','true');showError(nameError,entryError(code,lang));alert.textContent='';focusText(nameInput);}

      }
      finally { submitting=false;submit.disabled=false;submit.removeAttribute('aria-busy');submit.querySelector('span').textContent=say('Chơi ngay','Play now'); }
    };
    document.body.append(root); openDialog(d);
    // Show the verification box right away so players see it and it can finish while they type.
    ctx.client.auth.getSession().then(({ data }) => { if (!data.session && ctx.options.siteKey && d.open) return import('./net/supabase.js').then(m => { if (d.open) captchaBox ||= m.captchaWidget(ctx.options.siteKey, d.querySelector('[data-entry-captcha]')); }); }).catch(() => {});
  });
}

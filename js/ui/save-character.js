import { icon } from './port-kit.js';
import { identityClient, googleLink } from '../net/supabase.js';

export function reminderState({ elapsed, milestone, linked, snoozeUntil = 0 }, now) {
  return !linked && now >= snoozeUntil && (elapsed >= 600 || milestone);
}
export function economicMilestone(state) {
  // CAPS grants start_money as ledger version 1. Wait for a wage/purchase/reward after that initial grant.
  return Number(state?.wallet?.balance_version) > 1 || state?.jobs?.some(job => Number(job.level) > 1 || Number(job.xp) > 0) === true;
}
export function saveCharacter(session, { getClient = identityClient } = {}) {
  const root = document.createElement('aside'); root.className = 'pc-kit pc-panel pc-save'; root.hidden = true;
  const en = document.documentElement.lang === 'en';
  const button = document.createElement('button'); button.className = 'pc-btn primary'; button.append(icon('save'), en ? 'Save character · Google' : 'Lưu nhân vật · Google');
  const text = document.createElement('p'); text.textContent = en ? 'Clearing browser data or changing devices may lose your guest character.' : 'Xoá dữ liệu trình duyệt hoặc đổi máy có thể mất nhân vật khách.';
  const later = document.createElement('button'); later.className = 'pc-btn'; later.textContent = en ? 'Remind me later' : 'Nhắc lại sau';
  const status = document.createElement('p'); status.setAttribute('role', 'status'); root.append(button, text, later, status); document.body.append(root);
  let elapsed = 0, milestone = false, linked = true, snoozeUntil = 0, pulsed = 0, busy = false;
  later.onclick = () => { snoozeUntil = performance.now()+600000; root.hidden = true; pulsed = 0; root.classList.remove('pc-save-pulse'); };
  button.onclick = async () => {
    if (busy) return; busy = true; button.disabled = true;
    try {
      const o = await session.identityOptions(); if (!o.ok || !o.body.enabled) throw new Error('supabase_disabled');
      const client = await getClient(o.body);
      await googleLink(client);
      const refreshed = await client.auth.refreshSession();
      if (refreshed.data?.session) {
        const r = await session.exchangeIdentity(refreshed.data.session.access_token, {}, true);
        if (r.ok) { linked = r.googleLinked; root.hidden = linked; }
      }
    } catch (e) {
      if (e.code === 'manual_linking_disabled') status.textContent = en ? 'Account linking is temporarily unavailable. Your character remains on this device.' : 'Liên kết tài khoản tạm chưa sẵn sàng. Nhân vật vẫn còn trên thiết bị này.';
      else if (['identity_already_exists','identity_already_linked','identity_conflict'].includes(e.code)) {
        try {
          const { chooseAccount } = await import('../entry.js');
          if (await chooseAccount(en)) {
            const o = await session.identityOptions(), client = await getClient(o.body);
            const { redirectUrl } = await import('../net/supabase.js');
            const r = await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirectUrl()}});
            if (r.error) throw r.error;
          }
        } catch { status.textContent = en ? 'Sign-in failed. Please try again.' : 'Chưa đăng nhập được. Hãy thử lại.'; }
      } else status.textContent = en ? 'Could not link. Please check your connection and try again.' : 'Chưa liên kết được. Hãy kiểm tra kết nối và thử lại.';
    }
    finally { busy = false; button.disabled = false; }
  };
  let checked = false, nextCheck = 0;
  return {
    milestone() { milestone = true; },
    tick(dt) {
      elapsed += Math.max(0, Math.min(dt, 1));
      if (!checked && performance.now() >= nextCheck) { checked = true; session.identityOptions().then(async o => {
        if (!o.ok || !o.body.enabled) { linked = true; root.hidden = true; return; }
        const client = await getClient(o.body), r = await client.auth.getSession();
        if (!r.data.session) return;
        linked = false;
        const result = await session.exchangeIdentity(r.data.session.access_token, {}, true);
        if (result.ok) { linked = result.googleLinked; if (linked) root.hidden = true; }
      }).catch(() => { checked = false; nextCheck = performance.now()+30000; }); }
      const show = reminderState({ elapsed, milestone, linked, snoozeUntil }, performance.now());
      root.hidden = linked || performance.now() < snoozeUntil;
      const triggers = (elapsed >= 600 ? 1 : 0) | (milestone ? 2 : 0);
      if (show && (triggers & ~pulsed)) {
        pulsed |= triggers;
        root.classList.remove('pc-save-pulse'); void root.offsetWidth;
        root.classList.add('pc-save-pulse');
      }
    },
    destroy() { root.remove(); },
  };
}

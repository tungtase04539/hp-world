import { birthYearBand as checkBirthYear } from './shared/age_rule.js';
import { entryName } from './shared/entry-name.js';

export const ENTRY_DRAFT = 'hp3d.entryDraft.v1';
const pendingStates = new Set(['pressed-waiting', 'entering']);
const names = new Set(['nick_taken', 'nick_invalid', 'nickname_invalid', 'invalid_nickname']);
// YEAR1: check the raw field before numeric coercion or the existing age rule.
export const birthYearInputError = value => !/^\d{4}$/.test(String(value)) || Number(value) < 1900 ? 'birth_year_required' : '';
export function nameSuggestions(name, lang = 'vi') {
  const say = (vi, en) => lang === 'en' ? en : vi;
  // These are character names in both languages, rather than translated labels.
  const base = String(name || say('An Cảng', 'An Cảng')).normalize('NFC').trim();
  // Digits are allowed; some digit patterns fail the personal-data moderator.
  return [base + ' 2', ...[say(' Phố', ' Phố'), say(' Cảng', ' Cảng'), say(' Hải', ' Hải'), say(' Phượng', ' Phượng'), say(' Sông', ' Sông')].map(s => base + s)]
    .filter(n => [...n].length <= 16 && entryName(n).ok).slice(0, 2);
}

export async function loadEntryOptions(session, timers = { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: id => clearTimeout(id) }) {
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    let timer;
    try {
      last = await Promise.race([session.identityOptions(), new Promise(resolve => {
        timer = timers.setTimeout(() => resolve({ ok: false, error: 'timeout', status: 0 }), 6000);
      })]);
    } catch { last = { ok: false, error: 'network', status: 0 }; }
    finally { timers.clearTimeout(timer); }
    if (last.ok) return last;
  }
  return last;
}

// Turnstile lifecycle (hotfix phone-D). eager (TIER >= 2): the widget is rendered as soon as the card has its
// context, as before. Otherwise (TIER <= 1) it is rendered only when Chơi asks for a token and removed as soon as
// that token is handed out, so the Turnstile runtime does not run through the whole world build on phones.
export function captchaHolder({ create, eager = true }) {
  let widget = null, siteKey = null, mount = null, generation = 0;
  const drop = () => { generation++; const w = widget; widget = null; w?.remove(); };
  return {
    async prepare(key, slot) {
      drop(); siteKey = key || null; mount = slot;
      if (!eager || !siteKey) return;
      const mine = generation, w = await create(siteKey, mount);
      if (mine !== generation) w?.remove(); else widget = w;
    },
    async token(ms) {
      if (!widget && !eager && siteKey) { const mine = generation, w = await create(siteKey, mount); if (mine !== generation) { w?.remove(); throw new Error('captcha_failed'); } widget = w; }
      if (!widget) throw new Error('captcha_failed');
      const w = widget;
      try { return await w.token(ms); }
      finally { if (!eager && widget === w) drop(); }
    },
    reset() { widget?.reset(); },
    remove() { drop(); siteKey = null; },
    get rendered() { return !!widget; },
  };
}

// No DOM, URL, network or browser globals. Birth year is used only on the submit
// stack and in its declaration; snapshots and drafts never contain it.
export function createEntryMachine(deps) {
  const timers = deps.timers || { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: id => clearTimeout(id) };
  const priorGender = deps.savedGender?.();
  const initialGender = ['male', 'female'].includes(priorGender) ? priorGender : null;
  let ctx, opened = false, built = !!deps.buildStarted, resolved = false, requested = false;
  let armed = !!deps.armed, ready = !!deps.ready, revealed = false, watchdog, networkFailures = 0;
  let contextReady, submissionQueued = false, switching = false, activeResume = null, deferredResume = null;
  let previousState = 'returning', switchUser = null, idpReturn = 'building+form';
  // PLAYDATA1: proof that the next successful registration CREATES the account, so deps.newAccount may mark it.
  // freshIdentity: this page created the anonymous identity. noAccountProbe: the sign-in callback's exchange
  // without a declaration answered age_blocked, which the server gives only when the identity has no account.
  let freshIdentity = false, noAccountProbe = false;
  const s = { state: 'idle', phase: '', pct: deps.pct || 0, gender: 'male', name: '', account: deps.account || null, returningCard: !!deps.account,
    error: '', field: '', nameReason: '', suggestions: [], pending: false, soloAvailable: false, callbackGesture: false, lost: false };
  try {
    const draft = JSON.parse(deps.storage?.getItem(ENTRY_DRAFT) || 'null');
    if (typeof draft?.name === 'string') s.name = draft.name.slice(0, 32);
    if (['male', 'female'].includes(draft?.gender)) s.gender = draft.gender;
  } catch {}
  function paint() { s.pending = switching || (pendingStates.has(s.state) && !s.error); deps.view?.({ ...s }); }
  function state(value, patch = {}) { Object.assign(s, { state: value, error: '', field: '', nameReason: '', suggestions: [] }, patch); paint(); }
  function draft() { try { deps.storage?.setItem(ENTRY_DRAFT, JSON.stringify({ name: s.name, gender: s.gender })); } catch {} }
  function gender(value = s.gender, commit = false) {
    if (!['male', 'female'].includes(value)) return;
    s.gender = value; deps.gender?.(value, commit); draft(); paint();
  }
  function build() {
    if (built) return; built = true;
    deps.startBuild?.({ identity: false, extra: { entry2: true, entered: false } });
  }
  function checkEnter() {
    if (!resolved || !ready || !armed || requested || s.state === 'switch-confirm') return;
    requested = true; state('entering');
    deps.requestEnter?.(s.mode);
    watchdog = timers.setTimeout(() => {
      if (!revealed && s.state === 'entering') state('entering', { error: 'start_blocked', pending: false });
    }, 3000);
  }
  function entered(mode = 'online') {
    resolved = true; s.mode = mode; gender(s.gender, true);
    deps.releaseWarmGate?.(); deps.markEntered?.();
    if (!s.dispatched) { s.dispatched = true; deps.dispatchEntered?.({ identity: mode === 'online', entry2: true }); }
    state(s.returningCard ? 'returning' : 'pressed-waiting', { phase: 'waiting-build' });
    checkEnter();
  }
  function error(code = 'network', origin = 'building+form', reason = '') {
    if (code === 'network' || code === 'timeout') networkFailures++;
    state(origin, { error: code, field: names.has(code) ? 'name' : ['age_blocked', 'birth_year_required'].includes(code) ? 'year' : code === 'captcha_failed' ? 'captcha' : '',
      nameReason: names.has(code) ? reason : '', suggestions: names.has(code) ? nameSuggestions(s.name, deps.lang) : [],
      soloAvailable: ['registration_closed', 'maintenance'].includes(code) || networkFailures >= 2 });
    if (code === 'banned') s.blocked = true;
    paint();
  }
  function applyResume(r) {
    s.account = r.account || s.account;
    if (r.status === 'ok') { gender(deps.savedGender?.() || (s.account?.gender === 1 || s.account?.gender === 'female' ? 'female' : 'male')); entered(); }
    else if (r.status === 'terms_required') state('returning-terms');
    else if (r.status === 'offline') state('returning-offline', { error: r.error });
    else if (r.status === 'lost') { s.lost = true; s.returningCard = false; state('building+form'); }
    else error(r.error, 'returning');
  }
  async function resume() {
    s.returningCard = true;
    state('returning');
    const pending = Promise.resolve().then(() => deps.resume(ctx));
    activeResume = pending;
    let r;
    try { r = await pending; } catch (e) { r = { status: 'offline', error: e.code || e.message || 'network' }; }
    finally { if (activeResume === pending) activeResume = null; }
    // A refresh already in flight may settle after the player asks to switch.
    // Keep the confirmation, and finish that write before local sign-out.
    if (s.state === 'switch-confirm') { deferredResume = r; return; }
    applyResume(r);
  }
  async function context() {
    const loaded = await deps.loadContext();
    ctx = loaded.ctx || loaded;
    if (ctx.session?.hasAccount) s.account = ctx.session.account;
    return loaded.kind || 'online';
  }
  async function open({ reason = 'play', recovery } = {}) {
    if (opened) return; opened = true;
    gender(initialGender || (s.account?.gender === 1 || s.account?.gender === 'female' ? 'female' : s.gender));
    // After a killed boot the world is rebuilt only on a player gesture (hotfix phone-D): an automatic rebuild
    // on iOS reaches the same memory peak and is killed again before the player can act.
    if (reason === 'recovery' && !recovery?.tapped) s.buildOnGesture = true;
    else if (reason !== 'callback' && reason !== 'idp') build();
    state(reason === 'callback' ? 'idp-callback' : reason === 'idp' ? 'idp-redirect' : s.account ? 'returning' : 'building+form', { phase: 'connecting' });
    let kind;
    try { contextReady = context(); kind = await contextReady; } catch { kind = 'down'; }
    s.phase = '';
    if (submissionQueued) return;
    if (reason === 'callback') {
      deps.resumeOnNextGesture?.();
      try {
        let r = await deps.callback(ctx);
        if (r.status === 'retry') r = await deps.callback(ctx);
        if (r.status === 'entered') {
          gender(initialGender || (r.account?.gender === 1 || r.account?.gender === 'female' ? 'female' : 'male'));
          s.account = r.account; s.returningCard = true; s.callbackGesture = true; state('returning');
        } else if (r.status === 'form') {
          if (s.account && r.error === 'terms_required') state('returning-terms');
          else if (s.account && r.error === 'age_blocked') error('age_blocked', 'returning');
          else { noAccountProbe = r.error === 'age_blocked'; s.buildOnGesture = true; state('building+form'); }
        } else if (r.status !== 'redirected') error(r.error || 'identity_unavailable', 'idp-callback');
      } catch (e) { error(e.code || e.message, 'idp-callback'); }
      return;
    }
    if (reason === 'idp') {
      if (kind !== 'online') { error('identity_unavailable', 'idp-redirect'); return; }
      if (ctx.session.hasAccount) {
        try { switchUser = (await ctx.client.auth.getSession()).data?.session?.user; } catch {}
        if (switchUser?.is_anonymous !== false) { previousState = 'idp-redirect'; state('switch-confirm'); return; }
      }
      state('idp-redirect'); return;
    }
    if (kind === 'solo') { state('solo'); return; }
    if (kind === 'legacy') { state('legacy-age', { returningCard: false }); return; }
    if (kind === 'down') { state(s.account ? 'returning-offline' : 'solo-fallback'); return; }
    if (recovery?.entry2 && !recovery.entered) { state('building+form', { returningCard: false }); return; }
    if (s.account) await resume(); else state('building+form');
  }
  async function locked(fn) {
    return deps.locks?.request ? deps.locks.request('hp3d-entry', fn) : fn();
  }
  async function submit({ nickname = s.name, birthYear, trusted = false } = {}) {
    if (s.pending || s.blocked || !trusted) return;
    if (s.callbackGesture) { s.callbackGesture = false; build(); entered(); return; }
    if (s.state === 'returning-terms') return terms({ trusted });
    if (['solo', 'solo-fallback', 'legacy-age'].includes(s.state)) return solo({ birthYear, trusted });
    s.name = nickname.normalize('NFC').trim(); draft(); gender(s.gender, true);
    const checkedName = entryName(s.name);
    if (!checkedName.ok) { error('nickname_invalid', 'building+form', checkedName.reason); return; }
    if (birthYearInputError(birthYear)) { error('birth_year_required'); return; } // YEAR1
    if (!checkBirthYear(birthYear, deps.now?.() || new Date())) { error('age_blocked'); return; }
    // TIER <= 1: shader warmup and texture upload wait for entered(), not overlapping the captcha and sign-in.
    if (!deps.lowMem) deps.releaseWarmGate?.();
    submissionQueued = true; build(); state('pressed-waiting', { phase: 'connecting' });
    try {
      const kind = await contextReady;
      if (kind === 'down') { state(s.account ? 'returning-offline' : 'solo-fallback'); return; }
      if (kind === 'legacy') { state('legacy-age', { returningCard: false }); return; }
    } catch { error('network'); return; }
    finally { submissionQueued = false; }
    if (!ctx?.client) { error('network'); return; }
    try {
      await locked(async () => {
        // Re-read shared storage inside the cross-tab lock before creating identity.
        if (ctx.session.hasAccount && !s.lost) { s.account = ctx.session.account; await resume(); return; }
        const got = await ctx.client.auth.getSession();
        if (got.error) throw got.error;
        // The SDK awaits its own cross-tab lock. A storage notification from the
        // previous holder can arrive during that await, after the first check.
        if (ctx.session.hasAccount && !s.lost) { s.account = ctx.session.account; await resume(); return; }
        let identity = got.data?.session;
        if (!identity) {
          state('pressed-waiting', { phase: 'verifying' });
          const captchaToken = await deps.captchaToken(60000);
          const r = await ctx.client.auth.signInAnonymously({ options: { captchaToken } });
          if (r.error) throw r.error; identity = r.data?.session; freshIdentity = true;
        }
        state('pressed-waiting', { phase: 'exchanging' });
        const r = await ctx.session.exchangeIdentity(identity.access_token, { nickname: s.name, birthYear: Number(birthYear),
          gender: s.gender === 'female' ? 1 : 0, acceptTerms: true, policyVersion: ctx.options.policyVersion });
        if (!r.ok) throw Object.assign(new Error(r.error), { reason: r.reason });
        if (freshIdentity || noAccountProbe) deps.newAccount?.(r.account);
        s.account = r.account; entered();
      });
    } catch (e) {
      const code = e.code || e.message;
      if (code === 'identity_conflict') await deps.chooseAccount?.();
      if (code === 'captcha_failed' || code === 'timeout') deps.resetCaptcha?.();
      error(code, 'building+form', e.reason);
    }
  }
  async function terms({ trusted = false } = {}) {
    if (!trusted || s.pending) return;
    if (!deps.lowMem) deps.releaseWarmGate?.();
    gender(s.gender, true); build(); state('pressed-waiting', { phase: 'exchanging' });
    try {
      const got = await ctx.client.auth.getSession();
      if (got.error || !got.data?.session) throw new Error('supabase_auth_required');
      const r = await ctx.session.exchangeIdentity(got.data.session.access_token, { acceptTerms: true, policyVersion: ctx.options.policyVersion });
      if (!r.ok) throw new Error(r.error);
      s.account = r.account; entered();
    } catch (e) { error(e.code || e.message, 'returning-terms'); }
  }
  function solo({ birthYear, trusted = false } = {}) {
    if (!trusted || s.pending) return;
    if (deps.soloLocked?.()) { error('playtime_over', s.state); return; }
    if ((s.state === 'legacy-age' || !s.account) && birthYearInputError(birthYear)) { error('birth_year_required', s.state); return; } // YEAR1
    if ((s.state === 'legacy-age' || !s.account) && !checkBirthYear(birthYear, deps.now?.() || new Date())) { error('age_blocked', s.state); return; }
    gender(s.gender, true); build(); deps.releaseWarmGate?.();
    if (s.state === 'legacy-age') {
      if (!s.dispatched) { s.dispatched = true; deps.dispatchEntered?.({ identity: false, entry2: true }); }
      deps.legacy?.(); state('idle'); deps.close?.(); return;
    }
    entered(deps.publicSolo ? 'public-solo' : 'solo');
  }
  async function switchPlayer() {
    if (s.pending) return;
    previousState = s.state;
    switching = true; state('switch-confirm');
    try {
      const [identity] = await Promise.all([ctx.client.auth.getSession(), activeResume?.catch(() => {})]);
      switchUser = identity.data?.session?.user;
    } catch {}
    switching = false;
    state('switch-confirm', { linked: switchUser?.is_anonymous === false });
  }
  async function confirmSwitch() {
    if (s.state !== 'switch-confirm' || s.pending) return;
    switching = true; paint();
    try {
      const r = await ctx.client.auth.signOut({ scope: 'local' });
      if (r?.error) throw r.error;
      ctx.session.forget(); deferredResume = null; s.account = null; s.returningCard = false; s.lost = false; resolved = false;
      freshIdentity = noAccountProbe = false;
      switching = false; state(previousState === 'idp-redirect' ? 'idp-redirect' : 'building+form');
      if (s.state === 'building+form') await deps.newPlayer?.(ctx);
    } catch (e) { switching = false; error(e.code || e.message, 'switch-confirm'); }
  }
  async function idpContinue({ trusted = false, link = false } = {}) {
    if (!trusted || s.pending || deps.inAppBrowser?.()) return;
    try {
      if (link) { deps.failMarker?.(); await deps.idpLink(ctx.client); }
      else { deps.failMarker?.(); const r = await deps.signInIdp(ctx.client, deps.redirectTo); if (r.error) throw r.error; }
    } catch (e) { error(e.code || e.message, 'idp-redirect'); }
  }
  return {
    open, submit, terms, solo, switchPlayer, confirmSwitch, idpContinue,
    get snapshot() { return { ...s }; },
    setName(name) { s.name = name; draft(); }, setGender: gender,
    clearYearError() { if (s.field === 'year') state(s.state); }, // YEAR1: editing clears only the field error, never the draft.
    gesture() { if (s.buildOnGesture) { s.buildOnGesture = false; build(); } },
    progress(pct) { s.pct = Math.max(0, Math.min(100, pct)); paint(); },
    arm() { armed = true; checkEnter(); }, ready() { ready = true; s.pct = 100; paint(); checkEnter(); },
    reveal() { if (!resolved || !requested || (s.error && s.error !== 'start_blocked')) return; revealed = true; timers.clearTimeout(watchdog); if (s.error) state('entering'); deps.fade?.(); },
    started() { if (!revealed) return; state('playing'); deps.close?.(); },
    async retry() {
      if (s.error === 'start_blocked') { requested = false; state('entering'); checkEnter(); return; }
      state('returning'); contextReady = context();
      let kind;
      try { kind = await contextReady; } catch { kind = 'down'; }
      if (kind === 'down') state(s.account ? 'returning-offline' : 'solo-fallback');
      else if (kind === 'legacy') state('legacy-age', { returningCard: false });
      else if (kind === 'solo') state('solo');
      else if (ctx.session?.hasAccount) await resume(); else state('building+form');
    },
    async idp() {
      if (s.pending || (s.account && !s.lost)) return;
      idpReturn = s.state;
      if (s.account) {
        try { switchUser = (await ctx.client.auth.getSession()).data?.session?.user; } catch {}
        previousState = 'idp-redirect'; state('switch-confirm', { linked: switchUser?.is_anonymous === false });
      } else state('idp-redirect');
    },
    cancelIdp() { if (!s.pending) state(idpReturn); },
    cancelSwitch() { if (!s.pending) { state(previousState); if (deferredResume) { const r = deferredResume; deferredResume = null; applyResume(r); } else checkEnter(); } },
    async storageChanged() { if (!s.pending && s.state === 'building+form' && ctx?.session?.hasAccount && !s.lost) { s.account = ctx.session.account; await resume(); } },
    home() { if (s.pending) return; deps.failMarker?.(); deps.home?.(); },
    dispose() { timers.clearTimeout(watchdog); },
  };
}

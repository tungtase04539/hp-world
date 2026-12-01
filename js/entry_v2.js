import { createEntryMachine, loadEntryOptions, captchaHolder } from './entry_v2_machine.js';
import { resumeIdentity, identityCallback, idpLink, signInIdp, chooseAccount } from './entry.js';
import { PUBLIC_SOLO } from './solo.js';
import { resolveServer } from './server-config.js';
import { primeAudio, resumeOnNextGesture } from './audio_prime.js';
import { bootSession, markBootNavigation } from './boot_session.js';
import { COPY as ENTRY_COPY } from './demo_content_online.js'; // YEAR1
import { entryError, inAppBrowser } from './ui3/outgame.js';
import * as entryDevice from './device.js';
import { emit } from './gamehooks.js';
import { userText, setUiText, uiSlice } from './shared/ui_text.js';
import { checkBoardText } from './shared/board_text.js';
import { focusText } from './ui/soft_focus.js';
import { markNewPlayData } from './play_data.js';

let singleton;
const read = (storage, key) => { try { return JSON.parse(storage.getItem(key) || 'null'); } catch { return null; } };
export function latchEntryGender(gender, commit = false) {
  if (!['male', 'female'].includes(gender)) return;
  let profile = read(localStorage, 'hp3d.appearance.v1');
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) profile = {};
  try { localStorage.setItem('hp3d.appearance.v1', JSON.stringify({ ...profile, gender })); } catch {}
  window.__hpEntryGender = gender;
  emit('appearance', { gender, commit });
  // Older appearance listeners keep an initial profile snapshot. Preserve keys
  // added since that snapshot as well as those present when this choice began.
  try { localStorage.setItem('hp3d.appearance.v1', JSON.stringify({ ...read(localStorage, 'hp3d.appearance.v1'), ...profile, gender })); } catch {}
}

export function openEntry({ reason = 'play', lang = document.documentElement.lang, startBuild, buildStarted = false, recovery } = {}) {
  if (singleton) return singleton;
  const say = (vi, en) => lang === 'en' ? en : vi;
  const yearCopy = ENTRY_COPY[lang === 'en' ? 'en' : 'vi']; // YEAR1
  // Keep translated copy immutable while the DOM nodes change state.
  const copy = Object.freeze({
    male: say('Nam', 'Male'),
    female: say('Nữ', 'Female'),
    nameLabel: say('Tên trong phố (3–16 ký tự)', 'Name in the city (3–16 characters)'),
    nameTaken: say('Tên này có người dùng rồi, thử tên khác nhé.', 'This name is taken. Try another one.'),
    nameLength: say('Tên cần có từ 3 đến 16 ký tự. Bạn sửa lại nhé.', 'Your name needs 3–16 characters. Please edit it.'),
    nameChars: say('Tên có ký tự không hợp lệ. Bạn sửa lại nhé.', 'Your name contains invalid characters. Please edit it.'),
    nameForbidden: say('Tên có từ không phù hợp hoặc giả danh người khác. Chọn tên khác nhé.', 'This name contains inappropriate words or impersonates someone. Please choose another.'),
    nameInvalid: say('Chọn tên 3–16 ký tự phù hợp, không giả danh người khác nhé.', 'Choose an appropriate name of 3–16 characters without impersonating anyone.'),
    yearLabel: say('Năm sinh', 'Birth year'),
    yearHint: say('Chỉ để kiểm tuổi, không ai thấy.', 'Only used to check age, never shown.'),
    waitNote: say('Đã bấm Chơi — phố dựng xong là vào ngay, không cần bấm thêm.', 'Play is pressed — you will enter as soon as the city is ready.'),
    idpRow: say('Đã có nhân vật? Đăng nhập bằng Google', 'Already have a character? Sign in with Google'),
    switchPlayer: say('Không phải bạn? Đổi người chơi', 'Not you? Switch player'),
    retry: say('Thử lại', 'Try again'),
    solo: say('Dạo một mình', 'Explore alone'),
    idpGo: say('Tiếp tục với Google', 'Continue with Google'),
    later: say('Để sau', 'Later'),
    browserNote: say('Mở trò chơi bằng trình duyệt ngoài để đăng nhập Google.', 'Open the game in an external browser to sign in with Google.'),
    linkFirst: say('Liên kết Google trước', 'Link Google first'),
    idpConsent: say('Tiếp tục với Google để đăng nhập. Bạn đồng ý gửi thông tin đăng nhập cần thiết tới Google.', 'Continue with Google to sign in. You agree to share the information needed for sign-in with Google.'),
    idpCallback: say('Đang đăng nhập Google…', 'Signing in with Google…'),
    lostSession: say('Phiên cũ đã hết hạn. Nếu nhân vật đã liên kết Google, hãy đăng nhập bằng Google.', 'Your old session expired. If your character is linked to Google, sign in with Google.'),
    linkedSwitch: say('Đăng xuất nhân vật này khỏi máy? Bạn đăng nhập lại bằng Google để quay về.', 'Sign this character out of this device? Sign in with Google to return.'),
    guestSwitch: say('Nhân vật khách này chỉ lưu trên máy này. Đổi người chơi sẽ mất nhân vật nếu chưa liên kết Google.', 'This guest character lives only on this device. Switching will lose it unless you link Google.'),
    confirmSwitch: say('Vẫn đổi', 'Switch anyway'),
    keep: say('Giữ nhân vật', 'Keep character'),
    home: say('Về trang chủ', 'Back to home'),
  });
  document.documentElement.dataset.entryOwner = 'card';
  document.body.classList.add('entry-v2');
  if (entryDevice.TIER <= 1 && !window.__hpEntryWarmGate) {
    window.__hpEntryWarmGate = new Promise(resolve => { window.__hpEntryWarmRelease = resolve; });
  }
  if (!document.querySelector('link[data-entry-v2]')) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.dataset.entryV2 = '';
    css.href = new URL('../css/ui3/entry_v2.css', import.meta.url).href; document.head.append(css);
  }
  const root = document.createElement('div'); root.id = 'entryV2';
  const card = document.createElement('section'); card.className = 'entry-card';
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'entryV2Heading');
  root.append(card);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const button = (text, cls = '') => { const b = el('button', cls, text); b.type = 'button'; return b; };
  const grabber = el('div', 'entry-grabber'); grabber.setAttribute('aria-hidden', 'true');
  const avatar = el('div', 'entry-avatar'); avatar.setAttribute('aria-hidden', 'true');
  const heading = el('h1'); heading.id = 'entryV2Heading'; heading.tabIndex = -1;
  const subtitle = el('p', 'entry-subtitle');
  const notice = el('p', 'entry-notice');
  const form = el('form', 'entry-form'); form.noValidate = true;
  const genders = el('fieldset', 'entry-genders'), legend = el('legend', '', say('Bạn là', 'You are'));
  const toggle = el('div', 'entry-toggle'); genders.append(legend, toggle);
  const male = button(copy.male), female = button(copy.female); toggle.append(male, female);
  const nameGroup = el('div', 'entry-name-group');
  const nameLabel = el('label', '', copy.nameLabel); nameLabel.htmlFor = 'entryV2Name';
  const name = el('input'); name.id = 'entryV2Name'; name.name = 'nickname'; name.minLength = 3; name.maxLength = 16; name.autocomplete = 'nickname'; name.placeholder = say('Ví dụ: Minh Cảng', 'For example: Minh Cảng');
  const nameError = el('p', 'entry-error'); nameError.id = 'entryV2NameError'; name.setAttribute('aria-describedby', nameError.id);
  const chips = el('div', 'entry-suggestions');
  nameGroup.append(nameLabel, name, nameError, chips);
  const yearGroup = el('div', 'entry-year-group');
  const yearLabel = el('label', '', copy.yearLabel); yearLabel.htmlFor = 'entryV2Year';
  const year = el('input'); year.id = 'entryV2Year'; year.name = 'year'; year.type = 'text'; year.inputMode = 'numeric'; year.maxLength = 4; year.pattern = '[0-9]{4}'; year.autocomplete = 'bday-year'; year.placeholder = '2005'; year.required = true; year.setAttribute('aria-label', yearCopy.yearAria); year.setAttribute('enterkeyhint', 'go');
  const yearExample = el('p', 'entry-hint entry-year-example', yearCopy.yearExample); yearExample.id = 'entryV2YearExample'; // YEAR1
  const yearHint = el('p', 'entry-hint', copy.yearHint);
  const yearError = el('p', 'entry-error'); yearError.id = 'entryV2YearError'; yearError.setAttribute('aria-live', 'polite'); year.setAttribute('aria-describedby', 'entryV2YearExample entryV2YearHint entryV2YearError'); yearHint.id = 'entryV2YearHint';
  yearGroup.append(yearLabel, year, yearExample, yearHint, yearError);
  // The visible captcha slot must precede the submit action, including on phones.
  const captchaSlot = el('div', 'entry-captcha'); captchaSlot.dataset.entryCaptcha = '';
  const captchaError = el('p', 'entry-error'); captchaSlot.append(captchaError);
  const play = button('', 'entry-play'); play.id = 'entryV2Play'; play.type = 'submit';
  const controls = el('div', 'entry-controls'); controls.append(yearGroup, play);
  const consent = el('p', 'entry-consent');
  // PLAYDATA1: the whole sentence stays next to the button; nothing else asks about play data.
  function consentText(returning) {
    consent.replaceChildren(el('span', 'entry-age-prefix', say('Từ 16 tuổi. ', 'Ages 16+. ')), document.createTextNode(returning ? say('Bấm Vào là bạn đồng ý ', 'By entering, you agree to the ') : say('Bấm Chơi là bạn đồng ý ', 'By playing, you agree to the ')));
    for (const [path, label, after] of [['terms.html', say('Điều khoản', 'Terms'), say(' và ', ' and ')], ['privacy.html', say('Quyền riêng tư', 'Privacy policy'), say(', gồm việc ghi dữ liệu chơi để phát triển ứng dụng (tắt được trong Góp ý → Cài đặt dữ liệu).', ', including recording play data to develop the app (you can turn it off in Feedback → Data settings).')]]) {
      const a = el('a', '', label); a.href = path + '?lang=' + lang; a.target = '_blank'; a.rel = 'noopener'; consent.append(a, document.createTextNode(after));
    }
  }
  const soloAge = el('p', 'entry-consent', yearCopy.entryAge); // YEAR1: keep 16+ below the actions in offline flows too.
  form.append(genders, nameGroup, captchaSlot, controls, consent, soloAge);
  const alert = el('p', 'entry-error'); alert.setAttribute('role', 'alert'); alert.tabIndex = -1;
  const waitNote = el('p', 'entry-hint', copy.waitNote);
  const idpRow = button(copy.idpRow, 'entry-idp');
  const switchBtn = button(copy.switchPlayer, 'entry-link');
  const retry = button(copy.retry, 'entry-secondary');
  const solo = button(copy.solo, 'entry-secondary');
  const idpPanel = el('div', 'entry-panel');
  const idpConsent = el('p', '', copy.idpConsent);
  const idpGo = button(copy.idpGo, 'entry-play');
  const idpLater = button(copy.later, 'entry-link');
  const browserNote = el('p', 'entry-notice', copy.browserNote);
  idpPanel.append(idpConsent, browserNote, idpGo, idpLater);
  const switchPanel = el('div', 'entry-panel'), switchNotice = el('p');
  const link = button(copy.linkFirst, 'entry-secondary');
  const confirm = button(copy.confirmSwitch, 'entry-secondary');
  const keep = button(copy.keep, 'entry-link'); switchPanel.append(switchNotice, link, confirm, keep);
  const switchBrowserNote = browserNote.cloneNode(true); switchPanel.append(switchBrowserNote);
  const home = button(copy.home, 'entry-link entry-home');
  const progress = el('div', 'entry-progress');
  const progressLabel = el('span'), percent = el('span', 'entry-percent'), rail = el('div', 'entry-rail'), fill = el('div'); rail.append(fill); progress.append(progressLabel, percent, rail);
  const live = el('p', 'entry-sr'); live.setAttribute('aria-live', 'polite'); live.setAttribute('aria-atomic', 'true');
  card.append(grabber, avatar, heading, subtitle, notice, form, waitNote, alert, retry, solo, idpRow, switchBtn, idpPanel, switchPanel, home);
  root.append(progress, live);
  const inert = new Map();
  // #bootLoopDialog must stay operable: its Retry/Lite buttons are the only way out of a reload loop.
  const exempt = n => n === root || !!n.querySelector?.('#outAccountChoice,#outBrowserHelp,#bootLoopDialog') || ['outAccountChoice', 'outBrowserHelp', 'bootLoopDialog'].includes(n.id);
  const sweep = () => { for (const child of document.body.children) if (!exempt(child)) { if (!inert.has(child)) inert.set(child, child.inert); if (!child.inert) child.inert = true; } };
  document.body.append(root); sweep();
  const observer = new MutationObserver(sweep); observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert'] });
  let ctx, lastFocus = '', lastState = '', lastQuarter = -1, clone;
  const lowMem = entryDevice.TIER <= 1;
  const captcha = captchaHolder({ eager: !lowMem, create: async (key, slot) => (await import('./net/supabase.js')).captchaWidget(key, slot) });
  const cleanups = [];
  const listen = (target, type, fn, options) => { target?.addEventListener(type, fn, options); cleanups.push(() => target?.removeEventListener(type, fn, options)); };
  const safeName = (node, raw) => {
    const freeSay = true, schoolNames = [];
    const t = userText(checkBoardText(raw, { freeSay, schoolNames }));
    if (t) setUiText(node, t); else node.textContent = say('Bạn', 'Friend');
    return t;
  };
  function suggestions(values) {
    chips.replaceChildren();
    for (const value of values) { const b = button(); safeName(b, value); b.onclick = () => { name.value = value; machine.setName(value); focusText(name); }; chips.append(b); }
  }
  function view(s) {
    root.dataset.state = s.state; root.dataset.phase = s.phase; root.dataset.pct = s.pct;
    const returning = s.returningCard && !s.lost, small = ['returning', 'returning-terms', 'returning-offline'].includes(s.state);
    card.classList.toggle('entry-returning', small);
    heading.replaceChildren();
    if (small) { heading.append(document.createTextNode(say('Chào lại, ', 'Welcome back, '))); const person = el('span'); const t = safeName(person, s.account?.displayName); heading.append(person, document.createTextNode('!')); if (t) setUiText(avatar, uiSlice(t, 0, [...(s.account?.displayName || '')][0]?.length || 1)); }
    else heading.textContent = s.state === 'idp-callback' ? copy.idpCallback : document.documentElement.dataset.theme === 'night' ? say('Phố lên đèn rồi!', 'The lights are on!') : say('Ghé phố chút nhé!', 'Drop by the city!');
    avatar.hidden = !small;
    subtitle.textContent = small ? say('Phố đang dựng, xong là vào luôn — không cần bấm gì thêm.', 'The city is building — you’ll enter automatically.') : document.documentElement.dataset.theme === 'night' ? say('Bạn khai tên trong lúc phố dựng nốt nhé.', 'Tell us your name while the city finishes.') : say('Phố đang lên đèn, bạn khai tên trong lúc chờ.', 'The city is lighting up. Tell us your name while you wait.');
    subtitle.hidden = s.callbackGesture || ['returning-offline', 'returning-terms', 'switch-confirm', 'idp-redirect', 'idp-callback'].includes(s.state);
    if (s.state === 'solo-fallback') subtitle.textContent = say('Tên đặt sau khi phố mở lại.', 'You can pick a name when the city reopens.');
    else if (['solo', 'legacy-age'].includes(s.state)) subtitle.textContent = say('Chọn dáng và năm sinh để tiếp tục.', 'Choose a character and birth year to continue.');
    const offline = ['solo-fallback', 'returning-offline'].includes(s.state);
    notice.hidden = !offline && !s.lost;
    notice.textContent = s.lost ? copy.lostSession : say('Phố trực tuyến đang nghỉ, bạn vẫn dạo một mình được.', 'The online city is resting — you can still explore on your own.');
    const formStates = ['building+form', 'pressed-waiting', 'entering', 'solo', 'solo-fallback', 'legacy-age', 'returning-terms'];
    form.hidden = !formStates.includes(s.state) || (returning && s.state !== 'returning-terms') || s.blocked;
    genders.hidden = s.state === 'returning-terms';
    nameGroup.hidden = !['building+form', 'pressed-waiting', 'entering'].includes(s.state) || returning;
    yearGroup.hidden = s.state === 'returning-terms';
    consent.hidden = ['solo', 'solo-fallback', 'legacy-age'].includes(s.state); consentText(s.state === 'returning-terms');
    soloAge.hidden = !consent.hidden; // YEAR1
    captchaSlot.hidden = nameGroup.hidden || !ctx?.options?.siteKey;
    name.readOnly = year.readOnly = s.pending;
    male.disabled = female.disabled = s.pending;
    male.setAttribute('aria-pressed', String(s.gender === 'male')); female.setAttribute('aria-pressed', String(s.gender === 'female'));
    if (lastState !== s.state && !name.value) name.value = s.name;
    play.disabled = s.pending || s.blocked; play.setAttribute('aria-busy', String(s.pending));
    play.textContent = s.callbackGesture ? say('Vào phố', 'Enter the city') : s.phase === 'verifying' ? say('Đang xác minh…', 'Verifying…') : ['exchanging'].includes(s.phase) || s.state === 'entering' ? say('Đang vào phố…', 'Entering the city…') : s.phase === 'connecting' && s.pending ? say('Đang kết nối…', 'Connecting…') : s.phase === 'waiting-build' ? say(`Vào ngay khi xong… ${s.pct}%`, `Starting as soon as ready… ${s.pct}%`) : s.state === 'solo-fallback' ? copy.solo : s.state === 'legacy-age' ? say('Tiếp tục', 'Continue') : s.state === 'returning-terms' ? say('Vào', 'Enter') : say('Chơi', 'Play');
    // Callback returning needs an explicit gesture before allocating a world.
    if (s.callbackGesture) { form.hidden = false; genders.hidden = nameGroup.hidden = yearGroup.hidden = captchaSlot.hidden = consent.hidden = true; play.disabled = false; }
    idpRow.hidden = s.state !== 'building+form' || (!!s.account && !s.lost);
    idpRow.classList.toggle('entry-emphasised', s.error === 'anonymous_provider_disabled');
    switchBtn.hidden = !s.account || !['returning', 'returning-offline', 'building+form'].includes(s.state);
    retry.hidden = s.state !== 'returning-offline' && !['start_blocked', 'network', 'timeout', 'rate_limited'].includes(s.error);
    solo.hidden = !(s.state === 'returning-offline' || s.soloAvailable) || soloLocked();
    if (soloLocked() && s.state === 'solo-fallback') { play.disabled = true; }
    home.disabled = idpRow.disabled = switchBtn.disabled = solo.disabled = idpGo.disabled = link.disabled = confirm.disabled = keep.disabled = s.pending;
    if (!ctx?.client) idpRow.disabled = switchBtn.disabled = idpGo.disabled = link.disabled = confirm.disabled = true;
    idpPanel.hidden = s.state !== 'idp-redirect'; switchPanel.hidden = s.state !== 'switch-confirm';
    browserNote.hidden = !inAppBrowser(); idpGo.hidden = inAppBrowser();
    switchNotice.textContent = s.linked ? copy.linkedSwitch : copy.guestSwitch;
    link.hidden = !!s.linked || inAppBrowser(); switchBrowserNote.hidden = !!s.linked || !inAppBrowser();
    alert.textContent = s.error && (!s.field || form.hidden) ? s.error === 'start_blocked' ? say('Chưa vào được phố. Thử lại hoặc về trang chủ nhé.', 'The city could not start. Try again or return home.') : entryError(s.error, lang) : '';
    nameError.textContent = s.field === 'name' ? s.error === 'nick_taken' ? copy.nameTaken : s.nameReason === 'length' ? copy.nameLength : s.nameReason === 'chars' ? copy.nameChars : ['reserved', 'brand', 'profanity', 'contact', 'personal', 'impersonation'].includes(s.nameReason) ? copy.nameForbidden : copy.nameInvalid : '';
    yearError.textContent = s.field === 'year' ? s.error === 'birth_year_required' ? yearCopy.yearInvalid : say('Phố Cảng dành cho người từ 16 tuổi. Hẹn gặp bạn sau nhé. Năm sinh không được lưu, chỉ dùng để kiểm tuổi.', 'Phố Cảng is for ages 16+. See you later. Birth year is never saved; it only checks age.') : '';
    captchaError.textContent = s.field === 'captcha' ? say('Chưa xác minh được. Bạn thử lại nhé.', 'Verification failed. Please try again.') : s.phase === 'verifying' ? say('Đang xác minh…', 'Verifying…') : '';
    name.setAttribute('aria-invalid', String(s.field === 'name')); year.setAttribute('aria-invalid', String(s.field === 'year'));
    if (s.error === 'birth_year_required' && lastFocus !== s.error && !form.hidden) year.focus(); // YEAR1: correction requested by submit, including touch.
    if (s.error && lastFocus !== s.error) { focusText(form.hidden ? alert : s.field === 'name' ? name : s.field === 'year' ? year : alert); lastFocus = s.error; }
    if (!s.error) lastFocus = '';
    if (lastState !== s.state || s.field === 'name') {
      if (s.suggestions.length) suggestions(s.suggestions);
      else { chips.replaceChildren(); for (const value of [say('An Cảng', 'An Cảng'), say('An Phượng', 'An Phượng'), say('An Hải', 'An Hải')]) { const b = button(value); b.onclick = () => { name.value = value; machine.setName(value); focusText(name); }; chips.append(b); } }
    }
    waitNote.hidden = s.phase !== 'waiting-build' || s.state !== 'pressed-waiting' || s.mode !== 'online';
    const stage = Math.min(4, Math.floor(s.pct / 25));
    const stages = [say('Đang dựng đường phố…', 'Building the streets…'), say('Đang dựng nhà cửa…', 'Building the houses…'), say('Đang trồng cây, lên đèn…', 'Planting trees, lighting lamps…'), say('Đang mời người ra phố…', 'Inviting people out…'), say('Phố đã sẵn sàng', 'The city is ready')];
    progressLabel.textContent = stages[stage]; percent.textContent = s.pct + '%'; fill.style.width = s.pct + '%';
    if (lastQuarter !== stage) { lastQuarter = stage; live.textContent = stages[stage]; }
    progress.classList.toggle('entry-progress-inside', small); if (small && progress.parentNode !== card) card.insertBefore(progress, switchBtn); else if (!small && progress.parentNode !== root) root.append(progress);
    const art = document.querySelector('#titleScreen .title-art');
    const still = document.documentElement.classList.contains('brand-still') || entryDevice.IS_IOS;
    if (art && !still && entryDevice.TIER >= 2 && document.documentElement.dataset.glass === 'blur' && !clone) { const img = art.querySelector('img'); if (img) { clone = img.cloneNode(); clone.className = 'entry-art-blur'; clone.removeAttribute('data-out-hero'); art.append(clone); } }
    if (clone) clone.style.opacity = String(1 - (.15 + .85 * s.pct / 100));
    if (art && still) art.style.opacity = String(.35 + .65 * s.pct / 100);
    lastState = s.state;
    window.__hpEntry = { state: s.state, phase: s.phase, pct: s.pct };
  }
  const soloLocked = () => { try { return Number(localStorage.getItem('hp3d.playtimeOver')) > Date.now(); } catch { return false; } };
  const cfg = resolveServer();
  const account = cfg ? read(localStorage, 'hp3d.mp.v1')?.[cfg.origin]?.account : null;
  const releaseWarmGate = () => window.__hpEntryWarmRelease?.();
  const machine = createEntryMachine({
    lang, account, buildStarted, publicSolo: PUBLIC_SOLO, lowMem, storage: sessionStorage, locks: navigator.locks,
    pct: window.__hpBootPct || 0, ready: window.__hpBootPct === 100, armed: document.getElementById('startBtn')?.dataset.armed === '1',
    savedGender: () => read(localStorage, 'hp3d.appearance.v1')?.gender, gender: latchEntryGender, startBuild, releaseWarmGate,
    resume: resumeIdentity, callback: c => identityCallback(c, { lang, remember: false, beforeRedirect: () => bootSession().fail() }), view, soloLocked,
    async newPlayer() {
      captcha.remove();
      if (ctx?.options?.siteKey) await captcha.prepare(ctx.options.siteKey, captchaSlot);
    },
    chooseAccount: () => chooseAccount(lang === 'en'), idpLink, signInIdp, inAppBrowser, redirectTo: location.origin + location.pathname,
    failMarker: () => bootSession().fail(), markEntered: () => bootSession().markEntered(), resumeOnNextGesture,
    async loadContext() {
      if (PUBLIC_SOLO) return { kind: 'solo' };
      if (!cfg || cfg.untrusted) return { kind: 'legacy' };
      const { createSession } = await import('./net/session.js');
      const session = createSession(cfg);
      const r = await loadEntryOptions(session);
      ctx = { session, options: r.body || {} };
      if (!r.ok) return { kind: 'down', ctx };
      if (!r.body.enabled) return { kind: 'legacy', ctx };
      try {
        const { identityClient } = await import('./net/supabase.js');
        ctx.client = await identityClient(r.body);
        const got = await ctx.client.auth.getSession();
        if (!got.data?.session && r.body.siteKey) await captcha.prepare(r.body.siteKey, captchaSlot);
        return { kind: 'online', ctx };
      } catch (e) { window.__hpEntryContextError = e.code || e.message; return { kind: 'down', ctx }; }
    },
    captchaToken: ms => captcha.token(ms), resetCaptcha: () => captcha.reset(),
    // PLAYDATA1: only an account the server has just created starts with play-data recording on.
    newAccount: created => markNewPlayData(created?.id),
    dispatchEntered: detail => { try { sessionStorage.setItem('phocang.age16', '1'); } catch {} document.dispatchEvent(new CustomEvent('phocang:entered', { detail })); },
    requestEnter(mode) { const soloButton = document.getElementById('mpSolo'); (mode === 'solo' && soloButton ? soloButton : document.getElementById('startBtn'))?.click(); },
    legacy() { releaseWarmGate(); try { sessionStorage.setItem('phocang.age16', '1'); } catch {} delete document.documentElement.dataset.entryOwner; window.dispatchEvent(new Event('hp3d:entry-legacy')); },
    home() { markBootNavigation(); location.assign(location.pathname + (lang === 'en' ? '?lang=en' : '')); },
    fade() {
      card.style.transition = 'none';
      const fade = card.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }], {
        duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150, fill: 'forwards',
      });
      // Anchor to this reveal event even if the next game frame is expensive.
      fade.startTime = document.timeline.currentTime;
      root.classList.add('entry-revealing');
    },
    close() {
      machine.dispose(); observer.disconnect(); cleanups.forEach(f => f()); captcha.remove(); clone?.remove();
      root.remove(); document.body.classList.remove('entry-v2', 'entry-world-ready');
      for (const [n, value] of inert) if (n.isConnected) n.inert = n.id === 'titleScreen' ? false : value;
      // Dismiss the existing blocking rotation hint after a touch entry.
      if (navigator.maxTouchPoints > 0) document.getElementById('rotateDismiss')?.click();
      const canvas = document.getElementById('scene'); if (canvas) { canvas.tabIndex = -1; canvas.focus(); }
      singleton = null;
    },
  });
  singleton = machine;
  let playActivation = false;
  play.onclick = e => {
    primeAudio();
    playActivation = e.isTrusted;
    setTimeout(() => { playActivation = false; }, 0);
  };
  form.onsubmit = e => {
    primeAudio();
    e.preventDefault(); const trusted = e.isTrusted && playActivation; playActivation = false;
    if (trusted) lastFocus = ''; // YEAR1: a repeated submit requests correction focus again.
    machine.submit({ nickname: name.value, birthYear: year.value, trusted });
  };
  solo.onclick = e => {
    primeAudio();
    if (e.isTrusted) lastFocus = ''; // YEAR1
    machine.solo({ birthYear: year.value, trusted: e.isTrusted });
  };
  male.onclick = () => machine.setGender('male'); female.onclick = () => machine.setGender('female');
  name.oninput = () => machine.setName(name.value);
  year.oninput = () => machine.clearYearError(); // YEAR1
  idpRow.onclick = () => machine.idp(); idpLater.onclick = () => machine.cancelIdp();
  idpGo.onclick = e => machine.idpContinue({ trusted: e.isTrusted });
  switchBtn.onclick = () => machine.switchPlayer(); confirm.onclick = () => machine.confirmSwitch(); keep.onclick = () => machine.cancelSwitch();
  link.onclick = e => machine.idpContinue({ trusted: e.isTrusted, link: true });
  retry.onclick = () => machine.retry(); home.onclick = () => machine.home();
  listen(root, 'pointerdown', () => machine.gesture());
  listen(root, 'keydown', e => {
    machine.gesture(); e.stopPropagation();
    if (e.key === 'Enter' && e.isTrusted && [name, year, play].includes(e.target)) {
      playActivation = true;
      setTimeout(() => { playActivation = false; }, 0);
    }
    if (e.key === 'Escape') { e.preventDefault(); if (machine.snapshot.state === 'switch-confirm') machine.cancelSwitch(); }
    if (e.key === 'Tab') {
      const nodes = [...root.querySelectorAll('button,input,a[href]')].filter(n => !n.disabled && !n.closest('[hidden]') && n.getClientRects().length);
      const index = nodes.indexOf(document.activeElement); e.preventDefault(); nodes[(index + (e.shiftKey ? -1 : 1) + nodes.length) % nodes.length]?.focus();
    }
  });
  listen(window, 'hp3d:boot-progress', e => machine.progress(e.detail.pct));
  listen(window, 'hp3d:boot-armed', () => machine.arm());
  listen(window, 'hp3d:boot-ready', () => { document.body.classList.add('entry-world-ready'); machine.ready(); });
  listen(window, 'hp3d:world-revealing', () => machine.reveal()); listen(window, 'hp3d:world-started', () => machine.started());
  listen(window, 'storage', () => machine.storageChanged());
  listen(window, 'pagehide', () => { if (!['entering', 'playing'].includes(machine.snapshot.state)) markBootNavigation(); });
  const viewport = () => {
    const v = window.visualViewport;
    root.style.setProperty('--entry-keyboard', Math.max(0, window.innerHeight - (v?.height || window.innerHeight) - (v?.offsetTop || 0)) + 'px');
    root.style.setProperty('--entry-height', (v?.height || window.innerHeight) + 'px');
  };
  listen(window.visualViewport, 'resize', viewport); listen(window.visualViewport, 'scroll', viewport); viewport();
  machine.open({ reason, recovery }).catch(() => {});
  requestAnimationFrame(() => { (navigator.maxTouchPoints > 0 ? heading : account || reason !== 'play' ? heading : name).focus(); });
  if (reason === 'callback' || reason === 'recovery') resumeOnNextGesture();
  return machine;
}

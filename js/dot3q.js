import { v2Requested } from './v2/flag.js';
// Single integration owner: optional quest failure never blocks the world.
import { on, emit, addInteraction, interactions } from './gamehooks.js';
import { lang, onLangChange, tx, chatTrustHint } from './i18n.js';
import { createTutorialSolo } from './quest3_solo_tutorial.js';
import { createOnboardingPanel } from './ui/onboarding3.js';
import { setQuest3Entitlements } from './ui/wardrobe.js';
import { TUTORIAL_SIGNALS } from './onboarding3.js';
import { JOB_IDS } from './shared/quest3_catalog.js';
import { photoHeading } from './quest3_adapters.js';
import { icon } from './ui/port-kit.js';
import { setProp } from './ui/hud-dom.js';

const HINTS_KEY = 'hp3d.quest3.hints';
// i18n has no unsubscribe port. One dispatcher retains only live owners.
const languageOwners = new Set();
let languageSubscribed = false;
const copy = (vi, en) => tx({ vi, en });
const button = (host, label, run) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'pc-btn'; b.textContent = label;
  b.onclick = run; host.appendChild(b); return b;
};
const jobNames = {
  shipper: ['Shipper', 'Courier'], xeom: ['Xe ôm', 'Motorbike taxi'], taxi: ['Taxi', 'Taxi'],
  quancoc: ['Quán cóc', 'Street stall'], guide: ['Hướng dẫn viên', 'Tour guide'],
  photographer: ['Thợ ảnh', 'Photographer'], fisher: ['Ngư dân Đồ Sơn', 'Đồ Sơn fisher'], musician: ['Nhạc công đường phố', 'Street musician'],
};
export function tutorialFromSnapshot(row) {
  if (!row) return { step: 'T0', skipped: [], finished: false };
  if (typeof row.step === 'string' || row.step === null) return row;
  const skipped = [];
  for (let i = 0; i < 14; i++) if (row.skipped & (1 << i)) skipped.push(`T${i}`);
  return { step: row.finished ? null : `T${row.step ?? 0}`, skipped, finished: row.finished === true, starterGranted: !!row.starter_granted_at };
}
// G0b's boot import is asynchronous. Prefer its saved decision when ready;
// otherwise use the shared resolver, plus the documented build flag.
// The resolver is inert and imports none of the gameplay graph.
export function clientV2Enabled(ctx) {
  if (typeof ctx.v2?.getV2Enabled === 'function') return ctx.v2.getV2Enabled();
  return ctx.v2?.buildFlag === true || v2Requested(ctx.v2?.search ?? globalThis.location?.search ?? '');
}
export async function init(ctx) {
  if (!ctx.quest3Content) throw new Error('quest_content_unavailable');
  const initResident=ctx.scene&&ctx.camera&&ctx.renderer?(await import('./coach/runtime.js')).initResident:null;
  const online = clientV2Enabled(ctx) ? (await import('./v2/net_binding.js')).v2Online(ctx) : !!ctx.net?.online, qnet = online ? ctx.net.quest3 : null;
  let resident, v2Enabled = false, v2Loading, v2Content, v2Origin, firstHour, v2Scene;
  let started, paused, destroyed = false, choice = !ctx.story30 && !!ctx.returning;
  let offers = [], loading;
  const musicProgress = new Map(); // PUBFIX1: only server acknowledgements advance the beat count.
  let backup, data, busy;
  const entered = new Map();
  const host = document.createElement('div'); host.id = 'dot3q-host'; host.hidden = true;
  document.body.appendChild(host);
  const menu = document.createElement('section'); menu.className = 'dot3q-menu pc-kit pc-panel pc-glass'; menu.hidden = true; host.appendChild(menu);
  const notice = document.createElement('p'); notice.setAttribute('role', 'status'); menu.appendChild(notice);
  const actions = document.createElement('div'); menu.appendChild(actions);
  let soloStorageDenied = false;
  const solo = !online ? createTutorialSolo({ returning: ctx.returning, savedPosition: ctx.returning ? ctx.pState.pos : null,
    onStorageError(error) {
      // Some browsers deny the localStorage property itself. Only the opt-in
      // session can recover here; useV2 will enable the save's memory fallback.
      if (!clientV2Enabled(ctx)) throw error;
      soloStorageDenied = true;
      return { getItem() { throw error; }, setItem() { throw error; } };
    },
    onQuota(info) { backup = info.backup; ctx.ui.toast(copy('Chưa lưu được tiến độ. Hãy tải bản lưu.', 'Progress could not be saved. Download a backup.')); } }) : null;
  if (solo?.state.updatedAt) choice = false;
  try { paused = localStorage.getItem(HINTS_KEY) === 'off'; } catch (_) {}
  let onboarding;
  const tutorial = () => online ? onboarding : solo.state.onboarding;
  const playLandmarks = ctx.signs.map(s => s.lm);
  const catalog = () => {
    const rows = online ? data?.catalog ?? [] : Object.values(ctx.quest3Content).flatMap(x => x.quests ?? []);
    return v2Enabled ? rows.filter(q => !q.id.startsWith('daily.')) : rows;
  };
  const progress = () => online ? data?.progress ?? [] : Object.values(solo.state.quests);
  async function prepareV2Story() {
    if (!v2Enabled) return null;
    return v2Loading ??= (async () => {
      // Merge after the legacy files, so a newly-created v2 container cannot
      // make openStory mistake an unloaded legacy file for an existing one.
      const names = ['dialogues', ...(!online ? ['main', 'side', 'daily', 'weekly', 'season', 'collections'] : [])];
      const entries = await Promise.all(names.filter(name => !ctx.quest3Content[name]).map(async name => {
        const r = await fetch(`./content/dot3q/${name}.json`, { signal: AbortSignal.timeout(5000) });
        if (!r.ok) throw new Error('quest_content_unavailable');
        return [name, await r.json()];
      }));
      Object.assign(ctx.quest3Content, Object.fromEntries(entries));
      if (destroyed) return null;
      const { loadV2Story } = await import('./v2/story_content.js');
      v2Content = await loadV2Story({ content: ctx.quest3Content });
      if (destroyed) return null;
      if (solo) {
        const { createSoloOrigin } = await import('./v2/solo/origin.js');
        v2Origin = createSoloOrigin({ getState: () => solo.state, save: solo.save, tables: v2Content.tables });
        solo.useV2(v2Origin); await solo.enableQuests();
        if (destroyed) return null;
        // Some G0b snapshots expose only the module accessor. Do not create an
        // unrelated registry or re-init the existing one to obtain its map.
        ctx.v2?.registerSolo?.('origin', v2Origin);
        const visibility = () => v2Origin.tick({ visible: document.visibilityState !== 'hidden', running: started });
        const flush = () => v2Origin.flush();
        document.addEventListener('visibilitychange', visibility); window.addEventListener('pagehide', flush);
        off.push(() => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', flush); flush(); });
        visibility();
      } else {
        const { onlineOrigin } = await import('./v2/origin.js'); v2Origin = await onlineOrigin(ctx);
      }
      if (destroyed) return null;
      ctx.v2Origin = v2Origin; ctx.v2StoryData = v2Content;
      return v2Content;
    })().catch(error => { v2Loading = null; throw error; });
  }
  const v2BookData = () => ({ catalog: catalog(), progress: progress(), chapters: v2Content?.chapters ?? [], sides: v2Content?.sides ?? [],
    gates: solo ? v2Origin?.v2State().v2Gates ?? {} : data?.v2Gates ?? {}, origin: v2Origin?.state()?.origin ?? null, gameHour: Math.floor(ctx.dayNight.hours) });
  let book, story, photo, photoLoading, photoOpening;
  const photoEntries = new Map(['openPhoto','preparePhoto'].map(key => [key, Object.getOwnPropertyDescriptor(ctx,key)]));
  const photoOwner = () => !destroyed && ctx.openPhoto === openPhoto && ctx.preparePhoto === preparePhoto;
  const photoUnavailable = () => Error('photo_session_unavailable');
  function requirePhotoOwner() { if (!photoOwner()) throw photoUnavailable(); }
  // Both entries wait for the same instance. A waiter owns only its wait;
  // the last departing waiter cancels the load and prevents a late commit.
  function photoInstance(signal,interactive=false) {
    try { requirePhotoOwner(); if (signal?.aborted) throw photoUnavailable(); }
    catch (error) { return Promise.reject(error); }
    if (photo) return Promise.resolve(photo);
    let load = photoLoading;
    if (!load) photoLoading = load = {controller:new AbortController(),waiters:new Set(),started:false};
    const waiting = new Promise((resolve,reject) => {
      const finish = (error,instance) => {
        if (!load.waiters.delete(finish)) return;
        signal?.removeEventListener('abort',abort);
        if (!load.waiters.size && photoLoading === load) { photoLoading = null; load.controller.abort(); }
        if (error) reject(error); else resolve(instance);
      };
      finish.interactive = interactive;
      const abort = () => finish(photoUnavailable());
      load.waiters.add(finish); signal?.addEventListener('abort',abort,{once:true});
    });
    if (!load.started) {
      load.started = true;
      const check = () => {
        requirePhotoOwner();
        if (photoLoading !== load || load.controller.signal.aborted || !load.waiters.size) throw photoUnavailable();
        if (!clientV2Enabled(ctx) && ![...load.waiters].some(waiter => waiter.interactive)) throw Error('photo_job_disabled');
      };
      const initialize = async () => {
        check();
        // Online catalogs omit already claimed achievements; load their public
        // labels so owned titles never degrade to internal IDs in the photo UI.
        let collections = ctx.quest3Content.collections;
        if (!collections) {
          const timer = setTimeout(() => load.controller.abort(),5000);
          try {
            const response = await fetch('./content/dot3q/collections.json',{signal:load.controller.signal}); check();
            if (!response.ok) throw new Error('cosmetic_labels_unavailable');
            collections = await response.json(); check();
          } finally { clearTimeout(timer); }
        }
        const {createPhotoMode} = await import('./ui/photo4.js'); check();
        ctx.quest3Content.collections = collections;
        photo = createPhotoMode({ctx,current:photoOwner,lang:() => lang,
          entitlements:() => online ? (data?.entitlements ?? []).map(x => typeof x === 'string' ? x : x.item_id) : solo.state.entitlements});
        return photo;
      };
      initialize().then(instance => {
        for (const finish of [...load.waiters]) finish(null,instance);
      },error => {
        for (const finish of [...load.waiters]) finish(error);
      });
    }
    return waiting;
  }
  async function preparePhoto({signal}={}) {
    requirePhotoOwner();
    if (!clientV2Enabled(ctx)) throw Error('photo_job_disabled');
    const instance = await photoInstance(signal);
    requirePhotoOwner(); if (signal?.aborted) throw photoUnavailable();
    if (!clientV2Enabled(ctx)) throw Error('photo_job_disabled');
    return instance.prepareJobAdapter();
  }
  function openPhoto(options={}) {
    if (photoOpening) return photoOpening;
    const opening = (async () => {
      try {
        const instance = await photoInstance(undefined,true); requirePhotoOwner();
        // The old private preparation token also stays outside the interactive
        // path, including menu/story hides and intentional-open diagnostics.
        if (instance.prepareJob(options)) return;
        const tourPhoto=ctx.tourPhoto;
        menu.hidden = true; book?.hide(); v2Scene?.hide(); story?.hide({keepTour:!!tourPhoto}); instance.show({...tourPhoto,...options});
      } catch (_) { if (photoOwner()) ctx.ui.toast(copy('Chưa mở được chế độ ảnh, bạn thử lại nhé.','Could not open photography. Please try again.')); }
    })();
    photoOpening = opening;
    const finish = () => { if (photoOpening === opening) photoOpening = null; };
    opening.then(finish,finish);
    return opening;
  }
  ctx.openPhoto = openPhoto;
  ctx.openJobOffer = function openJobOffer(jobId) {
    if (destroyed) return false;
    if (!JOB_IDS.includes(jobId)) { unavailable(); return false; }
    const request = Symbol(); openJobOffer.request = request;
    const current = () => !destroyed && ctx.openJobOffer === openJobOffer && openJobOffer.request === request;
    const focus = row => {
      if (!row) return;
      row.dataset.jobOffer = jobId; row.setAttribute('aria-current', 'true'); row.tabIndex = -1;
      row.style.outline = '2px solid var(--pc-accent, #ffd178)';
      row.scrollIntoView?.({ block: 'nearest' }); row.focus?.();
    };
    return (async () => {
      if (v2Enabled) {
        await openBook();
        if (!current() || !book) return false;
        // The story notebook has no jobs tab. Mount its existing quest jobs
        // view inside the book; its next render/close owns the whole surface.
        const { createQuestBook, questAction } = await import('./ui/questbook3.js');
        if (!current()) return false;
        if (!online && !ctx.quest3Content.jobs) {
          const response = await fetch('./content/dot3q/jobs.json', { signal: AbortSignal.timeout(5000) });
          if (!response.ok) throw Error('quest_content_unavailable');
          ctx.quest3Content.jobs = await response.json();
          if (!current()) return false;
        }
        const jobs = catalog().filter(q => q.kind === 'job' && (q.jobId === jobId || q.id.startsWith('job.' + jobId + '.')));
        const view = createQuestBook({ host: book.element, lang, onClose: () => { view.destroy(); book.hide(); render(); }, onAction: async (kind, q) => {
          if (!current() || busy) return; busy = true;
          try { await questAction(kind, q, { qnet: online ? qnet : null, solo, gameHour: ctx.dayNight.hours }); render(); }
          catch (_) { unavailable(); } finally { busy = false; }
        } });
        view.render({ ...bookData(true), catalog: jobs, showAll: true }); view.show();
        view.element.querySelector('.dot3q-tabs')?.children[1]?.click();
        view.element.dataset.jobOffer = jobId;
        focus(view.element.querySelector('.dot3q-quest-card') ?? view.element);
      } else {
        if (online && qnet?.enabled()) {
          const result = await qnet.jobs();
          if (!current()) return false;
          offers = result?.ok ? result.data.jobs ?? [] : [];
        }
        menu.hidden = false; panel.hide(); book?.hide(); story?.hide(); renderMenu();
        const title = copy(...jobNames[jobId]);
        focus([...actions.children].find(row => row.tagName === 'P' && row.textContent.startsWith(title)));
      }
      return true;
    })().catch(() => { if (current()) unavailable(); return false; });
  };
  ctx.preparePhoto = preparePhoto;
  function destroyPhoto() {
    if (photoLoading) {
      const load = photoLoading; photoLoading = null; load.controller.abort();
      for (const finish of [...load.waiters]) finish(photoUnavailable());
    }
    photo?.destroy(); photo = null;
    for (const [key,prior] of photoEntries) {
      const owned = key === 'openPhoto' ? openPhoto : preparePhoto;
      if (ctx[key] === owned) {
        if (prior) Object.defineProperty(ctx,key,prior); else delete ctx[key];
      }
    }
  }
  async function openStory(id,compact=false) {
    try {
      if (v2Enabled && (typeof id !== 'string' || /^(v2story|v2side|v2vp)\./.test(id))) {
        if (typeof id !== 'string') return openBook();
        await prepareV2Story();
        if (destroyed) return;
        if (online && qnet?.enabled()) { const [state, content] = await Promise.all([qnet.sync(), qnet.catalog()]); if (state?.ok && content?.ok) data = { ...state.data, catalog: content.data.quests }; }
        const { createV2StoryView } = await import('./v2/story_book.js');
        v2Scene ??= createV2StoryView({ ctx, host, solo, qnet, catalog, progress, origin: () => v2Origin,
          receive: state => { data = { ...state, catalog: state.catalog ?? data?.catalog }; }, refresh: render, lang: () => lang });
        menu.hidden = true; panel.hide(); book?.hide(); story?.hide(); v2Scene.show(id); return;
      }
      const names = ['dialogues', ...(!online ? ['main','side','daily','weekly','season','collections'] : [])];
      const entries = await Promise.all(names.filter(name => !ctx.quest3Content[name]).map(async name => {
        const response = await fetch(`./content/dot3q/${name}.json`, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) throw new Error('quest_content_unavailable');
        return [name, await response.json()];
      }));
      Object.assign(ctx.quest3Content, Object.fromEntries(entries));
      await solo?.enableQuests();
      if (online && qnet?.enabled()) {
        const [state, content] = await Promise.all([qnet.sync(), qnet.catalog()]);
        if (state?.ok && content?.ok) data = { ...state.data, catalog: content.data.quests };
      }
      if (!story) {
        const { createStoryUI } = await import('./ui/story3.js');
        story = createStoryUI({ ctx, host, solo, qnet, catalog,
          progress: () => online ? data?.progress ?? [] : Object.values(solo.state.quests),
          receive: state => { data = { ...state, catalog: state.catalog ?? data?.catalog }; }, refresh: render, lang: () => lang });
      }
      menu.hidden = true; panel.hide(); book?.hide(); v2Scene?.hide(); story.show(typeof id==='string'?id:undefined,compact);
    } catch (_) { unavailable(); }
  }
  const { createPracticeUI } = await import('./ui/tutorial3_practice.js');
  const practice = createPracticeUI({ ctx, solo, online, qnet, tutorial, render, openBook, openMenu });
  async function openBook() {
    try {
      if (v2Enabled) {
        await prepareV2Story();
        if (destroyed) return;
        if (online && qnet?.enabled()) { const [state, content] = await Promise.all([qnet.sync(), qnet.catalog()]); if (state?.ok && content?.ok) data = { ...state.data, catalog: content.data.quests }; }
        const { createStoryBook } = await import('./v2/story_book.js');
        book ??= createStoryBook({ host, lang, onClose: render, onOpen: openStory });
        menu.hidden = true; panel.hide(); story?.hide(); v2Scene?.hide(); book.render(v2BookData()); book.show(); return;
      }
      story?.hide();
      await solo?.enableQuests();
      const { createQuestBook, questAction, storyPlayable } = await import('./ui/questbook3.js');
      if (!book) book = createQuestBook({ host, lang, map2: ctx.questMap2 ?? null, onClose: render, onAction: async (kind, q) => {
        if (busy) return; busy = true;
        try {
          if (storyPlayable(q)) await openStory(q.id);
          else { await questAction(kind,q,{qnet,solo,gameHour:ctx.dayNight.hours});emit('demo:quest',{id:q.id,action:kind});render(); }
        } catch (_) { unavailable(); } finally { busy = false; }
      } });
      if (!online) {
        const entries = await Promise.all(['main', 'side', 'daily', 'weekly', 'jobs', 'collections', 'season'].filter(name => !ctx.quest3Content[name]).map(async name => {
          const r = await fetch(`./content/dot3q/${name}.json`, { signal: AbortSignal.timeout(5000) });
          if (!r.ok) throw new Error('quest_content_unavailable');
          return [name, await r.json()];
        }));
        Object.assign(ctx.quest3Content, Object.fromEntries(entries));
      }
      menu.hidden = true; panel.hide(); book.render(bookData(true)); book.show();
      signal('open_passport');
    } catch (_) { unavailable(); }
  }
  const panel = createOnboardingPanel({ host, lang, onShowAll: openMenu, onAction: act });
  const hudLeft=document.getElementById('hud-left-body');
  if(hudLeft) {
    hudLeft.append(panel.element);
    panel.element.tabIndex=0;
    const expand=()=>panel.element.classList.toggle('onboarding-expanded');
    panel.element.addEventListener('click',e=>{if(!e.target.closest('button'))expand();});
    panel.element.addEventListener('keydown',e=>{if(e.target===panel.element&&(e.key==='Enter'||e.key===' ')){e.preventDefault();expand();}});
  }
  const launcher = button(document.getElementById('topRight'), '📖', openMenu); launcher.id = 'btnQuest3';
  const off = [];
  // PUBFIX1: augment the chat note without changing input visibility or permission checks.
  let chatMode;
  const refreshChatHint=()=>{const trust=ctx.net?.social?.trust?.(),note=document.getElementById('chatModeNote');if(!trust||!note)return;const text=chatTrustHint(trust,ctx.net?.chat?.()?.modeState?.()||chatMode);note.textContent=text;note.classList.toggle('hidden',!text);};
  if(ctx.net?.social?.on)off.push(ctx.net.social.on('trust',refreshChatHint));
  off.push(on('chatMode',(mode,reason,waitMin)=>{chatMode={mode,reason,waitMin};refreshChatHint();}));
  const offChatReady=on('frame',()=>{if(ctx.net?.chat?.()&&document.getElementById('chatModeNote')){refreshChatHint();offChatReady();}});off.push(offChatReady);
  function prefs(value) { paused = value; try { localStorage.setItem(HINTS_KEY, value ? 'off' : 'on'); } catch (_) {} }
  function openMenu() {
    if (v2Enabled) { openBook(); return; }
    menu.hidden = false; panel.hide(); book?.hide(); story?.hide(); renderMenu();
    if (online && qnet?.enabled() && !loading) {
      loading = true;
      qnet.jobs().then(r => { offers = r?.ok ? r.data.jobs ?? [] : []; renderMenu(); }).finally(() => { loading = false; });
    }
  }
  function closeMenu() { menu.hidden = true; render(); }
  async function act(action) {
    if (action.type === 'later') { prefs(true); return; }
    if (busy || online && !qnet?.enabled()) { unavailable(); return; }
    busy = true;
    try {
      if (online) {
        const r = await qnet.intent({ kind: action.type, targetId: action.type === 'skipAll' ? 'tutorial' : action.stepId });
        if (!r?.ok) { unavailable(); return; }
        data = { ...r.data, catalog: data?.catalog };
      } else if (!solo.act(action).ok) return;
      render();
    } finally { busy = false; }
  }
  function unavailable() { ctx.ui.toast(copy('Nhiệm vụ tạm nghỉ', 'Quests temporarily unavailable')); }
  function signal(name) {
    if (ctx.story30 || online || !started || choice) return;
    const t = tutorial();
    if (t.finished) return;
    const next = TUTORIAL_SIGNALS[t.step]?.[t.signalStep === t.step ? t.signals?.length ?? 0 : 0];
    if (next !== name) return;
    if (solo.signal({ signal: name, verified: true, eventId: `world:${name}` }).ok) render();
  }
  function renderMenu() {
    actions.replaceChildren();
    notice.textContent = choice ? copy('Bạn muốn thử nhập môn hay vào phố?', 'Try the introduction or enter the city?')
      : online && !qnet?.enabled() ? copy('Nhiệm vụ tạm nghỉ. Bạn vẫn có thể tự do khám phá.', 'Quests temporarily unavailable. You can still explore freely.') : '';
    if (choice) {
      button(actions, copy('Thử nhập môn', 'Try introduction'), () => { choice = false; prefs(false); closeMenu(); });
      button(actions, copy('Vào phố', 'Enter city'), async () => { choice = false; await act({ type: 'skipAll' }); closeMenu(); });
    }
    button(actions, copy('Sổ nhiệm vụ · Xem tất cả', 'Quest book · Show all'), openBook);
    button(actions, copy('Chơi truyện thành phố', 'Play the city story'), openStory).dataset.storyOpen = 'menu';
    const photoButton=button(actions, copy('Chụp ảnh Phố Cảng', 'Phố Cảng photography'), openPhoto);photoButton.prepend(icon('camera'));photoButton.dataset.coach='quest.photo';
    if (!ctx.story30) button(actions, copy('Tiếp tục nhập môn', 'Resume introduction'), () => { prefs(false); closeMenu(); });
    button(actions, copy('Tắt gợi ý nhập môn', 'Turn off introduction hints'), () => { prefs(true); closeMenu(); });
    for (const id of JOB_IDS) {
      const offer = offers.find(o => o.jobId === id);
      const row = document.createElement('p');
      row.textContent = copy(...jobNames[id]) + (offer?.available ? ` · ${copy('Cấp', 'Level')} ${offer.level}` : ` — ${copy('Sắp mở', 'Coming soon')}`);
      const icon = document.createElement('img'); icon.src = `assets/art/cde/C_job_${id}.webp`; icon.alt = ''; icon.width = icon.height = 40; icon.loading = 'lazy'; icon.style.verticalAlign = 'middle'; row.prepend(icon);
      actions.appendChild(row);
      if (offer?.available && offer.offerId) {
        const accepted = offer.status === 'accepted';
        const music = id === 'musician' ? musicProgress.get(offer.offerId) : null;
        if (id === 'musician' && accepted) {
          const progress = document.createElement('p'); progress.dataset.musicProgress = ''; progress.setAttribute('role', 'status');
          progress.textContent = `${music?.complete ? 31 : music?.beats ?? '—'}/31 · ` + copy('Gõ mỗi 2–3 giây (nên nhắm 2,5 giây).', 'Tap every 2–3 seconds (aim for 2.5 seconds).')
            + ' ' + (music?.complete ? copy('Đã đủ nhịp. Bạn có thể giao việc.', 'All beats accepted. You can submit the job.') : music?.notice || copy('Tiến độ được máy chủ xác nhận sau mỗi nhịp.', 'The server confirms progress after each beat.'));
          actions.appendChild(progress);
        }
        const targets = (offer.route ?? []).map(p => ctx.signs.find(s => s.lm.id === p.landmarkId)?.lm.name).filter(Boolean);
        if (targets.length) { const route = document.createElement('p'); route.textContent = targets.map(x => typeof x === 'string' ? x : x[lang] ?? x.vi).join(' → '); actions.appendChild(route); }
        if (accepted) for (const action of [...new Set((offer.route ?? []).flatMap(p => p.work ?? []))]) {
          const names = { prepare: ['Pha món', 'Prepare'], serve: ['Phục vụ NPC', 'Serve NPC'], frame: ['Căn ảnh địa danh', 'Frame landmark'] };
          const workButton=button(actions, action==='beat'?copy('Gõ nhịp','Play beat'):copy(...(names[action] ?? [action, action])), async () => {
            if(workButton.disabled)return;setProp(workButton,'disabled',true);
            try {
              const r = await qnet.workJob(offer.offerId, action, action === 'frame' ? photoHeading(ctx.cam.yaw) : undefined);
              if(action==='beat'){
                if(r?.ok)musicProgress.set(offer.offerId,{beats:r.data.complete?31:r.data.beats,complete:r.data.complete===true});
                else if(r?.error==='not_eligible')musicProgress.set(offer.offerId,{beats:0,complete:false,notice:copy('Nhịp bị từ chối. Chuỗi đặt lại khi khoảng nhịp ngoài 2–3 giây; hãy đứng đúng điểm và bắt đầu lại.', 'Beat rejected. Gaps outside 2–3 seconds reset the sequence; stand at the job location and start again.')});
                else musicProgress.set(offer.offerId,{...musicProgress.get(offer.offerId),notice:copy('Chưa xác nhận được nhịp. Kiểm tra kết nối rồi thử lại.', 'Beat not confirmed. Check the connection and try again.')});
                if(!destroyed)renderMenu();
              }else ctx.ui.toast(r?.ok ? copy('Máy chủ đã kiểm thao tác', 'Action checked by server') : copy('Chưa đúng điểm hoặc nhịp', 'Check the location or timing'));
            } finally {setProp(workButton,'disabled',false);}
          });
          if(action==='beat')setProp(workButton,'disabled',music?.complete===true);
        }
        const jobButton=button(actions, accepted ? copy('Giao việc để máy chủ kiểm tra', 'Submit work for verification') : copy('Nhận việc', 'Accept job'), async () => {
          if (busy) return; busy = true;
          try {
            const r = await (accepted ? qnet.finishJob(offer.offerId) : qnet.acceptJob(offer.offerId));
            if (!r?.ok) { unavailable(); return; }
            if(accepted){document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:id}}));window.dispatchEvent(new CustomEvent('hp3d:balance-changed',{detail:{account:ctx.net?.economyAccountId?.()}}));}
            else if(id==='musician')musicProgress.set(offer.offerId,{beats:0,complete:false});
            emit('demo:job',{id:offer.jobId ?? offer.job_id ?? 'unknown',action:accepted?'finish':'accept'});
            await qnet.sync();
            const next = await qnet.jobs(); if (next?.ok) offers = next.data.jobs ?? [];
            renderMenu();
          } finally { busy = false; }
        });
        jobButton.dataset.coach=accepted?'quest.job.finish':'quest.job.'+id;
        // An unknown count after reload may still be complete on the server; allow verification then.
        if(accepted&&id==='musician'&&music?.beats!==undefined&&!music.complete)jobButton.disabled=true;
      }
    }
    if (backup) button(actions, copy('Tải bản lưu', 'Download backup'), async () => (await import('./ui/questbook3.js')).downloadSave(backup));
    button(actions, copy('Đóng', 'Close'), closeMenu);
  }
  function bookData(all) {
    return { catalog: catalog(), progress: online ? data?.progress ?? [] : Object.values(solo.state.quests),
      stamps: online ? data?.stamps ?? [] : solo.state.passport, tutorial: tutorial(), showAll: all,
      landmarks: playLandmarks, staging: ['localhost','127.0.0.1','[::1]'].includes(location.hostname) && new URLSearchParams(location.search).get('quest3Staging') === '1' };
  }
  function render() {
    if (!started) return;
    if (online) onboarding = tutorialFromSnapshot(data?.onboarding);
    const t = tutorial();
    book?.render(v2Enabled ? v2BookData() : bookData());
    story?.render(); v2Scene?.render();
    const items = online ? (data?.entitlements ?? []).map(x => typeof x === 'string' ? x : x.item_id) : solo.state.entitlements;
    const stamps = online ? (data?.stamps ?? []).map(x => typeof x === 'string' ? x : x.landmark_id) : solo.state.passport;
    setQuest3Entitlements(items, stamps);
    panel.render(t, ctx.quest3Content.tutorial);
    if(resident || ctx.story30 || v2Enabled)panel.hide();
    practice.controls(panel.element);
    if (paused || choice || !menu.hidden || story && !story.element.hidden || online && !qnet?.enabled()) panel.hide();

  }
  if (online) {
    const sync = async () => {
      if (!qnet.enabled()) { data = null; render(); return; }
      const [state, content] = await Promise.all([qnet.sync(), qnet.catalog()]);
      if (state?.ok && content?.ok) { data = { ...state.data, catalog: content.data.quests }; render(); } else unavailable();
    };
    if (qnet) {
      off.push(qnet.on('quest3Enabled', sync), qnet.on('quest3State', state => { data = { ...state, catalog: data?.catalog }; render(); }));
      if (qnet.enabled()) await sync();
    }
  }
  off.push(on('emote', practice.emote));
  off.push(on('questBoard', lm => {
    if (online) { qnet?.intent({ kind: 'read', targetId: lm.id }); return; }
    const enteredAt = entered.get(lm.id);
    solo.recordStamp({ kind: 'board_read', landmarkId: lm.id }, { position: ctx.pState.pos, enteredAt, now: performance.now(), playLandmarks });
    if (lm.id === 'station' && solo.state.passport.includes('station')) signal('valid_station_stamp');
    render();
  }));
  // Public notice desks use the existing landmark scene. No extra actor meshes or sprites.
  let deskX = Infinity, deskZ = Infinity, desks = [];
  off.push(addInteraction(pos => {
    if (!started || Math.hypot(pos.x - deskX, pos.z - deskZ) < .25) return desks;
    deskX = pos.x; deskZ = pos.z;
    desks = (ctx.questEntries ?? []).flatMap(n => {
      const d = Math.hypot(pos.x - n.x, pos.z - n.z);
      return d <= 4 ? [{ kind: 'questDesk', label: copy('Bàn tin · ', 'Information desk · ') + (n.name[lang] ?? n.name.vi), d: d - .01,
        run() {
          // Re-resolve after the desk's distance cache: a nearby named activity
          // owns E even when this older desk was selected before a player nudge.
          const activity=interactions(ctx.pState.pos,ctx).filter(e=>e.experienceSource&&e.experienceKind).reduce((best,e)=>!best||e.d<best.d?e:best,null);
          if(activity)return activity.run(ctx);
          if(ctx.story30){openStory();return;}ctx.ui.toast(copy('Chào bạn đến phố Cảng!', 'Welcome to the city!')); practice.submit(n.id === 'man_ga' ? 'talk' : 'greet');
        } }] : [];
    });
    return desks;
  }));
  let sample = 0;
  off.push(on('frame', dt => {
    if (!started) return;
    if (v2Enabled && solo && v2Origin) v2Origin.tick({ visible: document.visibilityState !== 'hidden', running: true });
    // Sample region/practice state at 10 Hz; UI renders only on state changes.
    // Pass accumulated time so the existing 0.5 s practice cadence stays intact.
    sample += dt;
    if (sample < .1) return;
    if (!v2Enabled && !ctx.story30 && !choice && !paused && !tutorial().finished) practice.tick(sample);
    sample = 0;
    story?.tick(); v2Scene?.tick();
    if (v2Enabled && solo && v2Origin?.advanceFacts(catalog().filter(q => q.v2)).length) render();
    if (online) return;
    const pos = ctx.pState.pos;
    for (const lm of playLandmarks) {
      const dx = pos.x - lm.x, dz = pos.z - lm.z;
      if (dx * dx + dz * dz <= 16) { if (!entered.has(lm.id)) entered.set(lm.id, performance.now()); }
      else entered.delete(lm.id);
    }
  }));
  if (!languageSubscribed) { languageSubscribed = true; onLangChange(() => { for (const update of languageOwners) update(); }); }
  const updateLanguage = () => { deskX = Infinity; launcher.title = copy('Menu nhiệm vụ', 'Quest menu'); book?.setLanguage(lang); panel.setLanguage(lang); render(); if (!menu.hidden) renderMenu(); refreshChatHint(); };
  languageOwners.add(updateLanguage); off.push(() => languageOwners.delete(updateLanguage));
  launcher.title = copy('Menu nhiệm vụ', 'Quest menu'); launcher.setAttribute('aria-label', launcher.title);
  const questKey = e => { if (!destroyed && e.key === 'Escape'&&!ctx.photoMode) { menu.hidden = true; book?.hide(); v2Scene?.hide(); story?.hide({keepTour:!!ctx.tourQuest}); render(); } };
  document.addEventListener('keydown',questKey); off.push(() => document.removeEventListener('keydown',questKey));
  return Object.freeze({
    phoneSnapshot: () => bookData(false),
    start() {
      if (started) return; started = true; host.hidden = false;
      v2Enabled = clientV2Enabled(ctx);
      if (v2Enabled) { choice = false; ctx.prepareV2Story = prepareV2Story; ctx.openV2Book = openBook; }
      if(initResident && !soloStorageDenied){resident=initResident(ctx,{legacy:tutorial(),storyMode:true});resident.start();}
      else if (!v2Enabled && !online && solo.state.onboarding.spawnAtStation && !solo.state.updatedAt) {
        const station = ctx.signs.find(s => s.lm.id === 'station')?.lm;
        if (station) { const point = ctx.world.findFree?.(station.x - 5, station.z + 5, .6, 15) ?? [station.x - 5, station.z + 5]; ctx.place(point[0], point[1], 0); solo.save(solo.state); }
      }
      const resume = solo?.state.tutorialPosition;
      if (!v2Enabled && solo?.state.onboarding.spawnAtStation && !tutorial().finished && Number.isFinite(resume?.x) && Number.isFinite(resume?.z)) {
        const point = ctx.world.findFree?.(resume.x, resume.z, .6, 15) ?? [resume.x, resume.z]; ctx.place(point[0], point[1], 0);
      }
      const storyResume = solo?.state.storyPosition;
      if (Number.isFinite(storyResume?.x) && Number.isFinite(storyResume?.z) && Object.values(solo.state.quests).some(p => ['active', 'done', 'claimed'].includes(p.status) && p.choices?.definition?.kind === 'main')) {
        const point = ctx.world.findFree?.(storyResume.x, storyResume.z, .6, 15) ?? [storyResume.x, storyResume.z];
        ctx.place(point[0], point[1], 0);
      }
      render(); if (choice) openMenu();
      if (v2Enabled) (async () => {
        await prepareV2Story();
        if (destroyed) return;
        const { startFirstHour } = await import('./v2/origin.js');
        if (destroyed) return;
        firstHour = await startFirstHour(ctx, { v2: true, online, origin: v2Origin, tables: v2Content.tables, onboarding: tutorial(), lang,
          openStory, onChosen: render });
        if (destroyed) { firstHour.destroy(); return; }
        render();
      })().catch(unavailable);
      else if (ctx.story30) openStory(ctx.returning?undefined:'story.1.1',true);
    },
    destroy() { if (destroyed) return; destroyed = true; started = false; destroyPhoto(); firstHour?.destroy(); v2Scene?.destroy(); resident?.destroy();for (const fn of off) fn(); story?.destroy(); book?.destroy(); host.remove(); launcher.remove(); },
  });
}

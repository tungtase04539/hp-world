import { createStory2Staging } from './story2_staging.js';
import { cdeImage } from './cde_art.js';
import { createStoryPresence, storyBranches, storyBranchOption, storyTargets, storyPlayable } from '../shared/story3.js';
import { questNpcPublicPoints } from '../quest_mapbridge.js';
import { eligible, dialogueNodeAllowed } from '../shared/quest3.js';
import { icon } from '../ui3/icon.js';
import { calendarEligible, hasStoryDeskNotes } from '../shared/content4.js';
import { saveTimeMode } from '../game_time.js';
import { notify, openPhone, closePhone, registerPhoneApp } from '../phone/registry.js';
import { isStory30, storyFarewellRide, STORY_RIDES } from '../shared/story30.js';
import { story2ScenePoint, story2Flags } from '../shared/story2.js';
import { createStory2Actions } from './story2_actions.js';
import { STORY2_TEXT } from '../i18n_story2.js';
import { isTourStep, storyStartTarget } from '../shared/tour_steps.js';
import { createTourStepRunner } from './tour_steps.js';
import { tourSceneAnchor } from '../shared/tour_anchors.js';
import { createTourObservations } from './tour_observations.js';
import {createTourActions} from './tour_actions.js';
import {createTourStaging} from './tour_staging.js';
import {storyIntent} from './tour_intent.js';

// Loaded from the quest menu, outside the introduction's initial payload.
export function createStoryUI({ ctx, host, solo, qnet, catalog, progress, receive, refresh, lang }) {
  const localStaging = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && new URLSearchParams(location.search).get('quest3Staging') === '1';
  const online = !!qnet, now = Date.now;
  const experience = () => window.dispatchEvent(new CustomEvent('hp3d:phone-open',{detail:{app:'map',layer:'experience'}}));
  const messageCopy = () => {
    const node=ctx.quest3Content.dialogues?.dialogues.find(d=>d.id==='dialogue.v2.1.3')?.nodes.find(n=>n.text.vi.includes('Trải nghiệm'));
    return node?.text?.[lang()]??'';
  };
  const unregisterMessage = registerPhoneApp({id:'story-messages',title:{vi:'Linh nhắn',en:'From Linh'},icon:'chat-smile',order:12,solo:true,mount(host){
    const finished = progress().some(p=>p.questId==='story.1.3'&&p.status==='claimed');
    const ps=progress();
    for(const saved of ps){
      const d=saved.choices?.dialogueDefinition;if(d?.version<32||!d)continue;
      const reached=saved.choices?.dialogue?.nodeId,stop=['done','claimed'].includes(saved.status)?d.nodes.length:d.nodes.findIndex(n=>n.id===reached);
      for(const node of d.nodes.slice(0,Math.max(0,stop)+1).filter(n=>n.message)){
        if(!dialogueNodeAllowed(node,{flags:story2Flags(ps)}))continue;
        const h=document.createElement('h3');h.textContent=node.speakerName?.[lang()]??'Linh';host.append(h);
        const p=document.createElement('p');p.textContent=node.text[lang()];host.append(p);
      }
    }
    if(ps.some(p=>p.questId==='story.1.2'&&p.version===32))for(const name of ['truoc','sau']){const img=document.createElement('img');img.src=`assets/story/v2/anh_cu_${name}.svg`;img.alt=tr('Ảnh kỷ niệm','Keepsake photo');img.style.width='100%';host.append(img);}
    if(!finished)return;
    const b=document.createElement('button');b.type='button';b.className='pc-btn';b.textContent=lang()==='en'?'See Try-it spots':'Xem chỗ Trải nghiệm';b.onclick=experience;host.append(b);
  }});
  const jumpToHour = hour => {
    // Session only (18/11/2026): a story shortcut must not leave every later visit on the 24-minute day.
    if(ctx.dayNight.mode!=='pho')saveTimeMode('fast',{persist:false});
    ctx.weather?.releaseSoloClock();
    ctx.dayNight.t = hour / 24;
    render();
  };
  const landmarks = Object.fromEntries(ctx.signs.map(s => [s.lm.id, { ...s.lm, reachable: true }]));
  const npcs = ctx.quest3Content.npcs.npcs;
  const npcPoints = questNpcPublicPoints(npcs, landmarks);
  const point = target => {
    const scene=/^story_v2_([1-6])_([1-3])$/.exec(target?.zoneId??'');
    if(scene)return story2ScenePoint(`story.${scene[1]}.${scene[2]}`);
    if(target?.npcId&&selectedId&&catalog().find(q=>q.id===selectedId)?.version===32)return story2ScenePoint(selectedId);
    const anchor=target?.npcId&&tourSceneAnchor(npcs,target.npcId,selectedId);if(anchor)return anchor;
    return target?.npcId ? npcPoints[target.npcId] : landmarks[target?.landmarkId];
  };
  const presence = createStoryPresence({ resolveTarget: point, now });
  const shell = document.createElement('section'); shell.id = 'story3-panel'; shell.hidden = true;
  shell.className = 'pc-kit pc-panel pc-glass story3-panel'; shell.setAttribute('aria-label', 'Story conversation');
  Object.assign(shell.style, { position: 'fixed', top: 'auto', left: 'auto', right: 'max(12px, env(safe-area-inset-right))', bottom: 'max(76px, calc(env(safe-area-inset-bottom) + 12px))', width: 'min(420px, calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 24px))', maxHeight: 'min(65dvh, calc(100dvh - 96px - env(safe-area-inset-top) - env(safe-area-inset-bottom)))', overflowY: 'auto', display: 'block', zIndex: '28', pointerEvents: 'auto' });
  host.appendChild(shell);
  // Layout remains local; colors, type, spacing and controls belong to the kit.
  Object.assign(shell.style, { padding: 'var(--pc-space-4)', background: 'var(--pc-color-panel)', color: 'var(--pc-color-cream)', borderRadius: 'var(--pc-radius-medium)' });
  // Keep an explicitly chosen scene across the short window where a reload
  // mounts the existing panel before the authoritative catalog has arrived.
  // The old fallback eagerly replaced it with the first available quest,
  // making the notebook appear to reset after a slow reconnect.
  let selectedId = null, requestedId = null, busy = false, message = '', targetText, openingControl, introductoryControl, gates = [], currentTarget, sampleTargets = [];
  const text = value => typeof value === 'string' ? value : value?.[lang()] ?? value?.vi ?? '';
  const tr = (vi, en) => lang() === 'en' ? en : vi;
  const targetLabel = target => target?.zoneId?.startsWith('story_v2_') ? text(catalog().find(q=>q.steps.some(s=>s.target?.zoneId===target.zoneId))?.title) : text(target?.npcId ? npcs.find(n => n.id === target.npcId)?.name : landmarks[target?.landmarkId]?.name);
  const direction = target => {
    const angle = Math.atan2(target.x - ctx.pState.pos.x, ctx.pState.pos.z - target.z);
    const index = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
    return (lang() === 'en' ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] : ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'])[index];
  };
  const rows = () => {
    const visible = catalog().filter(q => storyPlayable(q) && ['main','side','daily','weekly','season','achievement','collection'].includes(q.kind) && calendarEligible(q.calendar, now()) && (q.status === 'live' || !online && localStaging && q.status === 'reviewed')).map(q => q.status === 'reviewed' ? { ...q, status: 'live' } : q);
    if (!online && localStaging) for (const p of progress().filter(p => p.status === 'active')) {
      const pinned = p.choices?.definition;
      if (storyPlayable(pinned) && !visible.some(q => q.id === pinned.id)) visible.push(pinned);
    }
    // The authority catalog drops once-only scenes after claim. Keep their
    // trusted pinned farewell so the next-scene and NPC-ride controls survive.
    for(const p of progress().filter(p=>['done','claimed'].includes(p.status))){
      const pinned=p.choices?.definition;
      if((isStory30(pinned)||storyFarewellRide(p))&&storyPlayable(pinned)&&pinned.id===p.questId&&!visible.some(q=>q.id===pinned.id))visible.push({...pinned,status:'live'});
    }
    return visible;
  };
  const states = () => progress().filter(p => {
    const mode = p.choices?.definition?.repeat?.mode;
    const d = new Date(now() + 7 * 3600000);
    if (p.status === 'active' || p.status === 'done') return true;
    if (mode === 'daily') return p.cycle === d.toISOString().slice(0,10);
    if (mode === 'weekly') { d.setUTCDate(d.getUTCDate() - (d.getUTCDay()+6)%7); return p.cycle === `week:${d.toISOString().slice(0,10)}`; }
    return true;
  });
  const done = () => states().filter(p => ['done', 'claimed'].includes(p.status)).map(p => p.questId);
  const npcOpen = id => {
    const npc = npcs.find(n => n.id === id), h = ctx.dayNight.hours;
    if(tourSceneAnchor(npcs,id,selectedId))return true;
    return !!npc && (npc.hourRanges ?? [npc.hours]).some(([a, b]) => a < b ? h >= a && h < b : h >= a || h < b);
  };
  function append(tag, value) { const e = document.createElement(tag); e.textContent = value; shell.appendChild(e); return e; }
  function button(label, run, action, optionId) {
    const b = append('button', label); b.type = 'button'; b.className = 'pc-btn'; b.style.margin = 'var(--pc-space-1)';
    b.prepend(icon(action === 'claim' ? 'gift' : action ? 'flag' : 'close'));
    if (action) b.dataset.storyAction = action;
    if (optionId) b.dataset.optionId = optionId;
    b.onclick = e => { e.stopPropagation(); run(); }; return b;
  }
  const oldStaging=createStory2Staging(ctx),newStaging=createTourStaging(ctx);
  const staging={restore(){oldStaging.restore();newStaging.restore();},apply:id=>oldStaging.apply(id)};
  const tourActions=createTourActions({ctx,qnet,solo,button,lang});
  const fallbackStarted=new Map();let fallbackControl;
  const tours=new Map();let tourScope='';
  const clearTour=()=>{for(const runner of tours.values())runner.destroy();tours.clear();tourScope='';observations.clear();delete ctx.tourPhoto;};
  const close=({keepTour=false}={})=>{shell.hidden=true;if(!keepTour){clearTour();staging.restore();}actions.clear();presence.reset();};
  const actions=createStory2Actions({ctx,progress,render,button,append,lang});
  const observations=createTourObservations(ctx);
  let props=null,dead=false;
  if(ctx.scene)import('../lm/story2_props.js').then(({createStory2Props})=>{if(!dead)props=createStory2Props(ctx);});
  function gated(label, kind, q, target, optionId) {
    const b = button(label, () => act(kind, q, optionId), kind, optionId);
    gates.push({ b, target, schedule: ['start', 'talk', 'choice'].includes(kind) }); return b;
  }
  async function act(kind, q, optionId) {
    if (busy) return; busy = true; message = ''; tick();
    try {
      if (online) {
        const result = await storyIntent(qnet,q,kind,optionId);
        if (!result?.ok) throw new Error(result?.error?.code ?? 'location_or_dwell');
        const content = await qnet.catalog();
        receive({ ...result.data, ...(content?.ok ? { catalog: content.data.quests } : {}) });
      } else {
        await solo.enableQuests();
        const context = { gameHour: Math.floor(ctx.dayNight.hours), position: ctx.pState.pos, presence, resolveTarget: point, npcOpen, dialogues: ctx.quest3Content.dialogues?.dialogues ?? [] };
        const p = states().find(p => p.questId === q.id && p.status === 'active');
        const target = kind === 'start' ? storyStartTarget(q) : q.steps.find(s => s.id === p?.stepId)?.target;
        if (kind === 'start' && (!presence.verify(ctx.pState.pos, target) || target?.npcId && !npcOpen(target.npcId) && !hasStoryDeskNotes(q))) throw new Error('npc_closed_or_distance');
        const result = kind === 'start' ? solo.startQuest(q, context) : kind === 'claim' ? solo.claimQuest(q) : solo.performStory(q, { kind, optionId }, context);
        if (!result.ok) throw new Error(result.reason);
      }
      if(q.version>32&&kind==='talk'){const npc=q.steps.find(s=>s.id===states().find(p=>p.questId===q.id)?.stepId)?.target?.npcId;if(npc){let met=[];try{met=JSON.parse(localStorage.getItem('hp3d.phone.met.v1')||'[]');}catch{}if(!met.includes(npc))localStorage.setItem('hp3d.phone.met.v1',JSON.stringify([...met,npc]));}}
      if(q.id==='story.1.2'&&kind==='choice'&&['noodles','bread'].includes(optionId))ctx.tourMeal=optionId==='bread'?'food_banh_mi_cay':'food_banh_da_cua';
      refresh();
      if (isStory30(q)) {
        ctx.storyChapter = Number(q.id.split('.')[1]);
        if (kind==='talk'&&ctx.storyChapter===1)ctx.resident?.signal('talk:guide');
        if (kind === 'claim' && q.id === 'story.1.3') {
          ctx.storyChapter = 2;
          notify({app:'story-messages',title:tr('Linh nhắn','From Linh'),body:messageCopy(),action:()=>openPhone('story-messages')});
        }
      }
    } catch (error) {
      const reasons = {
        not_carried: ['Bạn chưa giữ vật cần giao.', 'You are not carrying the required item.'],
        wait_until_hour: ['Chưa đến giờ hẹn. Bạn có thể chờ hoặc dùng lựa chọn đổi giờ nếu có.', 'It is not time yet. Wait, or use the time option if one is available.'],
        npc_closed: ['Bàn tin đang nghỉ. Hãy xem giờ gặp ở trên.', 'The desk is closed. Check its opening hours above.'],
        quota: ['Chưa lưu được tiến độ. Hãy tải bản lưu trước khi rời game.', 'Progress could not be saved. Download a backup before leaving.'],
      };
      message = reasons[error.message] ? tr(...reasons[error.message]) : tr('Chưa thực hiện được. Đứng đúng điểm, chờ 1 giây và kiểm tra giờ mở cửa.', 'Action unavailable. Reach the point, stay for one second and check opening hours.');
      console.warn('[story3]', error);
    } finally { busy = false; render(); }
  }
  function render() {
    staging.restore();
    actions.clear();
    shell.replaceChildren();
    gates = []; currentTarget = null; ctx.hudObjectiveTarget=null; openingControl = null; introductoryControl = null; targetText = null;fallbackControl=null;
    button(tr('Đóng', 'Close'), () => { close(); refresh(); });
    shell.setAttribute('aria-label', tr('Hội thoại truyện', 'Story conversation'));
    const quests = rows(), ps = states();
    sampleTargets = storyTargets([...quests, ...ps.filter(p => p.status === 'active').map(p => p.choices?.definition)]);
    const available = quests.filter(q => ps.some(p => p.questId === q.id) || eligible(q, { age: 18, doneQuests: done() }, { gameHour: Math.floor(ctx.dayNight.hours), utcMs: now() }));
    const active = ps.find(p => p.status === 'active' && quests.some(q => q.id === p.questId));
    const requested = requestedId && available.some(q => q.id === requestedId) ? requestedId : null;
    if (requested) selectedId = requested;
    else if (!selectedId || !available.some(q => q.id === selectedId)) selectedId = active?.questId ?? available.find(q => !done().includes(q.id))?.id ?? available[0]?.id;
    if (!available.length) {
      document.dispatchEvent(new CustomEvent('hp:hud-objective',{detail:{title:tr('Dạo phố tự do','Free exploration'),task:tr('Mở sổ tay để khám phá thêm','Open notebook to explore more'),distance:''}}));
      const completed = ps.some(p => p.status === 'claimed' && p.choices?.definition?.kind === 'main');
      append('p', completed ? tr('Bạn đã hoàn thành các cảnh hiện có. Cảm ơn bạn đã cùng giữ những câu chuyện của phố!', 'You have completed the available scenes. Thank you for keeping the city’s stories alive!') : tr('Chưa có truyện mới. Bạn cứ đi dạo quanh phố nhé.', 'No new stories yet. Feel free to explore the city.'));
      return;
    }
    const picker=append('details','');picker.className='u3-story-picker';
    const summary=document.createElement('summary');summary.textContent=text(available.find(q=>q.id===selectedId)?.title)||tr('Chọn cảnh','Choose a scene');picker.append(summary);
    const choices=document.createElement('nav');choices.setAttribute('aria-label',tr('Chọn cảnh','Choose a scene'));picker.append(choices);
    for(const q of available){const choice=document.createElement('button');choice.type='button';choice.className='pc-btn';choice.dataset.storySelect='quest';choice.dataset.questId=q.id;choice.textContent=text(q.title);choice.setAttribute('aria-pressed',String(q.id===selectedId));choice.onclick=()=>{selectedId=q.id;requestedId=q.id;message='';render();shell.querySelector('summary')?.focus();};choices.append(choice);}
    const current = quests.find(q => q.id === selectedId), p = ps.find(p => p.questId === selectedId);
    const q = p?.choices?.definition ?? current;
    document.dispatchEvent(new CustomEvent('hp:hud-objective',{detail:{title:text(q.title),task:tr('Mở sổ tay để tiếp tục','Open notebook to continue'),...(['done','claimed'].includes(p?.status)?{distance:''}:{})}}));
    const scope=`${q.id}:${p?.cycle??''}:${p?.stepId??''}:${p?.status??''}`;
    if(scope!==tourScope){clearTour();tourScope=scope;}
    const photoStep=q.steps.find(s=>s.id===p?.stepId);
    if(q.version>32){shell.style.zIndex=ctx.interior?.active?'36':'28';newStaging.apply(q.id);tourActions.bind(q,photoStep);if(p?.status==='active'&&photoStep?.kind==='event'){
      if(!fallbackStarted.has(scope))fallbackStarted.set(scope,Date.now());
      const control=button(tr('Bỏ qua bước này','Skip this step'),()=>act(photoStep.kind,q),'tour-skip');fallbackControl={control,at:fallbackStarted.get(scope)};
    }}
    if(photoStep?.kind==='event'&&p?.status==='active')observations.watch(scope,photoStep);
    if(q.version>32&&p?.status==='active'&&(photoStep?.kind==='photo'||photoStep?.kind==='event'&&photoStep.event==='hp3d:photo-taken'))ctx.tourPhoto={tags:['tour'],landmarkId:photoStep.target?.landmarkId??photoStep.match?.landmarkId};
    if(q.version===32){
      if(q.id==='story.1.1'&&!p)introductoryControl=button(tr('Linh nhờ xe ôm đón bạn','Linh sent a ride to pick you up'),async()=>{const {startTutorialRide}=await import('./tutorial3_ride.js');closePhone();await startTutorialRide({ctx,qnet,solo,step:'S30_1',points:{...npcPoints,origin:{x:ctx.pState.pos.x,z:ctx.pState.pos.z}}});},'intro_ride');
      staging.apply(q.id);
    }
    shell.dataset.deskFallback = String(hasStoryDeskNotes(q));
    if (q.kind === 'season') {
      const count = states().filter(p => /^season\.autumn\./.test(p.questId) && ['done','claimed'].includes(p.status)).length;
      const art = document.createElement('img'); art.src = 'assets/uikit/art/achievement-64.webp'; art.alt = ''; art.width = art.height = 64; shell.append(art);
      append('p', tr('Cửa sổ mùa thu · 25/10–07/11 · ', 'Autumn windows · Oct 25–Nov 7 · ') + `${count}/6`);
      const meter = document.createElement('progress'); meter.className = 'pc-progress'; meter.max = 6; meter.value = count; meter.setAttribute('aria-label',tr('Tiến độ sự kiện','Event progress')); shell.append(meter);
      append('p', tr('Mốc 1: viền lá · 3: khung cửa sổ · 6: danh hiệu Người giữ đèn. Dùng trong chế độ chụp ảnh.', 'Milestone 1: leaf border · 3: window frame · 6: Lamp keeper title. Use them in photography.'));
    }
    shell.dataset.questId = q.id; shell.dataset.stepId = p?.stepId ?? ''; shell.dataset.status = p?.status ?? 'available'; shell.dataset.nodeId = '';
    if(text(q.summary)!==text(q.title))append('p', text(q.summary));
    if (p?.status === 'done' || p?.status === 'claimed') {
      append('p', tr('Cảnh đã hoàn thành.', 'Scene complete.'));
      if (p.status === 'done') button(q.version>32?tr('Hoàn tất cảnh','Complete scene'):tr('Nhận thưởng', 'Claim reward'), () => act('claim', q), 'claim');
      const ride = storyFarewellRide(p);
      if (ride) {
        const pickupId = STORY_RIDES[ride][0], pickup = npcPoints[pickupId];
        append('p', tr('Điểm đón xe: ', 'Ride pickup: ') + targetLabel({npcId:pickupId}) + (pickup ? ` · ${direction(pickup)} · ${Math.hypot(ctx.pState.pos.x-pickup.x,ctx.pState.pos.z-pickup.z).toFixed(1)} m` : ''));
        button(tr('Ngồi sau xe ôm sang chỗ hẹn', 'Ride pillion to the next meeting'),async()=>{
          if(ctx.pState.sit){const {standUp}=await import('./bench.js');standUp(ctx);await new Promise(resolve=>setTimeout(resolve,350));}
          const {startTutorialRide}=await import('./tutorial3_ride.js');closePhone();
          const ok=await startTutorialRide({ctx,qnet,solo,step:ride,points:npcPoints});
          if(!ok)ctx.ui.toast(tr('Đến điểm đón xe ghi ở trên để lên xe nhé.','Go to the pickup listed above to board.'));
        },'ride');
      }
      const next = available.find(x => !done().includes(x.id));
      if (next) button(tr('Cảnh tiếp theo', 'Next scene'), () => { selectedId = next.id; requestedId = next.id; render(); }, 'next');
      return;
    }
    const step = q.steps.find(s => s.id === p?.stepId);
    const dialogue = p?.choices?.dialogue;
    currentTarget = !p ? q.giver : dialogue?.stepId === step?.id && dialogue.nodeId ? dialogue.target : step?.target ?? q.giver;
    const waypoint=point(currentTarget);
    ctx.hudObjectiveTarget=waypoint?{x:waypoint.x,z:waypoint.z,label:targetLabel(currentTarget)||text(q.title)}:null;
    const portrait = cdeImage('portrait', currentTarget?.npcId); if (portrait) shell.appendChild(portrait);
    const task=step ? text(step.text) : text(q.steps[0]?.text);if(task!==text(q.title))append('p',task);
    document.dispatchEvent(new CustomEvent('hp:hud-objective',{detail:{title:text(q.title),task:task===text(q.title)?tr('Đến chỗ hẹn · mở sổ tay để tiếp tục','Reach the meeting · open notebook to continue'):task}}));
    targetText = append('p', ''); targetText.dataset.storyTarget = 'position';
    if (currentTarget?.npcId) {
      const npc = npcs.find(n => n.id === currentTarget.npcId);
      append('h4', text(npc?.name)); append('p', text(npc?.bio));
      const hours = (npc?.hourRanges ?? [npc?.hours]).filter(Boolean);
      append('p', tr('Giờ gặp: ', 'Opening hours: ') + hours.map(r => r.join('–')).join(', '));
      if (hasStoryDeskNotes(q)) append('p', tr('Ngoài ca: đọc lời nhắn để sẵn tại bàn tin, tiếp tục được ngay.', 'Outside the shift: read the written note at the desk and continue.'));
      else if (!online) openingControl = button(tr('Chuyển sang giờ game tăng tốc tới lúc mở cửa', 'Use accelerated game time at opening'), () => jumpToHour(hours[0][0]), 'set_time');
    }
    if (isStory30(q) && q.version<32) {
      const pt = point(currentTarget);
      if(q.id==='story.1.1'&&!p)introductoryControl=button(tr('Linh nhờ xe ôm đón bạn', 'Linh sent a ride to pick you up'),async()=>{
        const {startTutorialRide}=await import('./tutorial3_ride.js');closePhone();
        const ok=await startTutorialRide({ctx,qnet,solo,step:'S30_1',points:{...npcPoints,origin:{x:ctx.pState.pos.x,z:ctx.pState.pos.z}}});
        if(!ok)ctx.ui.toast(tr('Đứng ở chỗ thoáng, xuống xe rồi gọi lại nhé.','Stand in a clear spot, dismount and try again.'));
      },'intro_ride');
      if (pt) button(tr('Chỉ đường tới chỗ hẹn', 'Directions to the meeting'), async () => {const {setDestination}=await import('../map2/index.js');setDestination({...pt,label:targetLabel(currentTarget)});openPhone('maps');}, 'directions');
      if (q.id.startsWith('story.1.')) button(tr('Mở điện thoại · Linh nhắn', 'Open phone · From Linh'),()=>openPhone('story-messages'),'phone');
      if (q.id.startsWith('story.1.')) {
        button(tr('Ngồi ăn sáng cùng Linh', 'Have breakfast with Linh'),async()=>{const {breakfast}=await import('./story30_breakfast.js');breakfast(ctx,()=>{shell.hidden=false;render();});},'breakfast');
        button(tr('Tìm ghế ngồi · gọi nước', 'Find a seat · order a drink'),()=>openPhone('activities'),'seat');
        button(tr('Mở máy ảnh', 'Open camera'),()=>openPhone('photo'),'camera');
      }
    }
    if(q.version===32){
      button(tr('Chỉ đường tới chỗ hẹn','Directions to the meeting'),async()=>{const {setDestination}=await import('../map2/index.js');setDestination({...point(currentTarget),label:text(q.title)});openPhone('maps');},'directions');
      if(ctx.pState.sit)button(tr('Đứng dậy','Stand up'),async()=>{const {standUp}=await import('./bench.js');standUp(ctx);render();},'stand');
    }
    if (!p) gated(isStory30(q) ? tr('Ghé lại trò chuyện', 'Stop and say hello') : tr('Nhận nhiệm vụ tại bàn tin', 'Accept quest at the desk'), 'start', q, storyStartTarget(q));
    else if (dialogue?.stepId === step?.id && dialogue.nodeId) {
      const node = p.choices.dialogueDefinition.nodes.find(n => n.id === dialogue.nodeId);
      if(q.id==='story.6.1'&&node.text.vi.includes('đặt một cành hoa'))props?.showFlower();
      if(q.id==='story.6.3'){props?.coverMeal();if(node.text.vi.includes('nhấc cái đĩa'))props?.uncoverMeal();}
      const observation=actions.bind(q,p,node);
      shell.dataset.nodeId = node.id;
      if (node.speakerName) append('h4', text(node.speakerName));
      if(node.stage)append('em',text(node.stage));
      if (hasStoryDeskNotes(q) && !npcOpen(dialogue.target?.npcId)) append('p',tr('Lời ghi sẵn ở bàn tin:', 'Written note at the desk:'));
      if (node.narration&&q.version<32) append('p',tr('Trong cuốn sổ:', 'In the notebook:'));
      const spoken=q.version>32&&q.id==='story.5.2'&&node.id==='n8'&&ctx.tourQuanCapped?{vi:'Hôm nay hàng đủ khách rồi. Hôm khác ra sớm mà bán.',en:"We've had enough customers for today. Come earlier another day and sell."}:STORY2_TEXT[node.textKey]??node.text;
      const line = append('p', text(spoken)); line.dataset.storyDialogue = 'line';
      if(q.version>32&&q.id==='story.6.3'&&node.id==='n14'&&Math.hypot(ctx.pState.pos.x+23.49,ctx.pState.pos.z-102.87)<=60){document.getElementById('tour-toan-bubble')?.remove();const bubble=document.createElement('aside');bubble.id='tour-toan-bubble';bubble.className='pc-kit pc-card';bubble.setAttribute('role','status');bubble.textContent=tr('Bác Toàn · từ ghế đá: ','Uncle Toàn · from the bench: ')+text(node.text);bubble.style.cssText='position:fixed;left:12px;bottom:110px;max-width:min(420px,calc(100vw - 24px));z-index:1002;padding:16px;pointer-events:none';document.body.append(bubble);setTimeout(()=>bubble.remove(),8000);}
      if(q.version>32&&q.id==='story.6.3'&&node.id==='n21'){if(online)button(tr('Kết bạn · Hội · trò chuyện (tuỳ chọn)','Friends · Club · chat (optional)'),()=>openPhone('community'),'tour-social');else append('p',tr('Kết bạn, Hội và trò chuyện mở khi online. Bạn có thể để sau.','Friends, Clubs and chat open online. You can do this later.'));}
      if(q.version>32&&((q.id==='story.3.2'&&node.id==='n7')||(q.id==='story.4.2'&&node.id==='n14')||(q.id==='story.6.2'&&node.id==='n7')||(q.id==='story.6.3'&&node.id==='n22'))){const landmarkId=q.id==='story.3.2'?'lechan':q.id==='story.4.2'?'lake':q.id==='story.6.2'?'port':'opera';button(tr('Chụp ảnh nơi này (tuỳ chọn)','Photograph this place (optional)'),()=>openPhone('photo',{tags:['tour'],landmarkId}),'tour-photo');}
      if(node.experience)button(tr('Xem chỗ Trải nghiệm','See Try-it spots'),experience,'experience');
      if(node.image&&!node.ack){const img=append('img','');img.src=node.image;img.alt=tr('Ba người, bốn suất','Three people, four portions');img.style.width='100%';if(node.imageBack){const back=append('img','');back.src=node.imageBack;back.alt=tr('Mặt sau ảnh','Back of photo');back.style.width='100%';}}
      for (const option of node.options ?? []) {
        if(node.ack==='shuttle:round_end'&&!!option.id.endsWith('_many')!==!!observation?.many)continue;
        const control=gated(text(STORY2_TEXT[option.textKey]??option.text), 'choice', q, dialogue.target, option.id);
        if(observation&&!observation.ready)control.dataset.awaitAck='true';
      }
    } else if (step) {
      for (const branch of storyBranches(step)) {
        const optionFor = suffix => branch === step ? suffix : storyBranchOption(branch, suffix);
        if (branch !== step) {
          append('p', text(branch.text));
          const alternativePoint = point(branch.target ?? q.giver);
          if (alternativePoint) append('p', `${targetLabel(branch.target ?? q.giver)} · ${direction(alternativePoint)}`);
        }
      if (isTourStep(branch)) {
        if(!tours.has(branch.id))tours.set(branch.id,createTourStepRunner({complete:render}));
        const state=tours.get(branch.id).bind(`${tourScope}:${branch.id}`,branch);
        const control=button(state.ready?tr('Tiếp tục','Continue'):text(branch.text),()=>state.ready?act(branch.kind,q,branch===step?undefined:storyBranchOption(branch)):state.start(),branch.kind);
        gates.push({b:control,target:branch.target,schedule:false});
        if(branch.kind==='event'&&!state.ready)control.dataset.awaitAck='true';
        if(branch.kind==='event'&&branch.event==='hp3d:photo-taken')button(tr('Mở máy ảnh','Open camera'),()=>openPhone('photo'),'camera');
      } else if (branch.kind === 'photo') {
        append('p', tr('Đọc bảng địa danh để hoàn thành bước quan sát thay cho ảnh.', 'Read the landmark board to complete the observation instead of taking a photo.'));
        const board = landmarks[branch.target?.landmarkId];
        append('h4', text(board?.name));
        append('p', text(board?.text)); append('p', text(board?.fact));
        gated(tr('Đọc bảng thay cho chụp ảnh', 'Read the board instead of taking a photo'), 'photo', q, branch.target, optionFor('read_board'));
      } else if (branch.kind === 'wait') {
        append('p', tr('Giờ game cần chờ: ', 'Required game hours: ') + (branch.when?.hourRange ?? []).join('–'));
        gated(tr('Kiểm tra giờ game và tiếp tục', 'Check game time and continue'), 'wait', q, branch.target ?? q.giver, optionFor());
        if (!online && branch.when?.hourRange) button(tr('Chuyển sang giờ game tăng tốc tới giờ hẹn', 'Use accelerated game time at meeting'), () => jumpToHour(branch.when.hourRange[0]), 'set_time');
        const cap = branch.maxWaitS ?? (hasStoryDeskNotes(q) ? 180 : null);
        if (cap && branch.when?.hourRange) append('p', tr('Thời gian chờ tối đa: ', 'Maximum wait: ') + Math.ceil(cap / 60) + tr(' phút thật. Có thể quay lại xem đèn lúc khác.', ' real minutes. Come back to see the lamps another time.'));
        if (branch.skippable) gated(tr('Đọc lời nhắn, hẹn xem đèn lúc khác', 'Read the note; see the lamps another time'), 'wait', q, branch.target ?? q.giver, optionFor('skip_wait'));
      } else {
        const labels = { talk: ['Trò chuyện', 'Talk'], collect: ['Nhặt vật và đọc', 'Collect and read'], deliver: ['Giao vật đang mang', 'Deliver carried item'], goto: ['Xem địa điểm', 'Visit point'], choice: ['Mở lựa chọn hội thoại', 'Open dialogue choices'] };
        const label = branch.kind === 'talk' && hasStoryDeskNotes(q) && !npcOpen(branch.target?.npcId) ? ['Đọc lời nhắn ở bàn tin','Read the desk note'] : labels[branch.kind];
        if (label) gated(tr(...label), branch.kind, q, q.version>32&&branch.marker==='tour.message'?undefined:branch.target ?? q.giver, optionFor());
      }
      }
    }
    if (p?.choices?.carried) append('p', tr('Bạn đang giữ kỷ vật của cảnh này.', 'You are carrying this scene’s keepsake.'));
    if (message) append('p', message).setAttribute('role', 'status');
    tick();
  }
  let lastTick=0,lastObjective='';
  function tick() {
    actions.tick();
    observations.tick();
    const nowTick=performance.now();if(nowTick-lastTick<250)return;lastTick=nowTick;
    if(fallbackControl)fallbackControl.control.disabled=busy||Date.now()-fallbackControl.at<90000;
    if (openingControl) openingControl.hidden = npcOpen(currentTarget?.npcId);
    presence.sample(ctx.pState.pos, sampleTargets);
    const pos = ctx.pState.pos, target = point(currentTarget);
    if(target){const distance=`↗ ${direction(target)} · ${Math.round(Math.hypot(pos.x-target.x,pos.z-target.z))} m`;if(distance!==lastObjective){lastObjective=distance;const node=document.querySelector('#hud-objective small');if(node)node.textContent=distance;}}
    if(introductoryControl)introductoryControl.hidden=!target||Math.hypot(pos.x-target.x,pos.z-target.z)<=400;
    if (targetText && target) targetText.textContent = `${tr('Điểm hẹn', 'Meeting point')}: ${targetLabel(currentTarget)} · ${direction(target)} · ${Math.hypot(pos.x - target.x, pos.z - target.z).toFixed(1)} m · ${tr('giờ game', 'game hour')} ${ctx.dayNight.clockString}${currentTarget?.npcId && !npcOpen(currentTarget.npcId) ? shell.dataset.deskFallback === 'true' ? tr(' · Có lời nhắn ngoài ca.', ' · Written note available.') : tr(' · Đang đóng cửa; chờ giờ mở.', ' · Closed; wait until opening.') : ''}`;
    for (const { b, target: t, schedule } of gates) b.disabled = b.dataset.awaitAck==='true' || busy || !presence.verify(pos, t) || schedule && !!t?.npcId && !npcOpen(t.npcId) && shell.dataset.deskFallback !== 'true';
  }
  ctx.mountStory=(container,options={})=>{if(options.questId){selectedId=options.questId;requestedId=options.questId;}container.append(shell);shell.hidden=false;render();};
  ctx.unmountStory=()=>{shell.hidden=true;host.append(shell);};
  const mountFromEvent=()=>{host.append(shell);const screen=document.getElementById('phoneScreen'),body=screen?.querySelector('.u3-quest-story');if(body){body.parentElement.open=true;ctx.mountStory(body,{tab:'tour'});}else if(screen){ctx.mountStory(screen);}};
  document.addEventListener('hp:hud-story-open',mountFromEvent);document.addEventListener('hp:hud-story-close',ctx.unmountStory);
  return { show(id,compact=false) { if (id) { selectedId = id; requestedId = id; } presence.reset(); shell.hidden = compact; render(); if(!compact)openPhone('quests',{story:true}); const active=progress().find(p=>p.status==='active'&&/^story\./.test(p.questId));ctx.storyChapter=Math.max(progress().some(p=>p.questId==='story.1.3'&&p.status==='claimed')?2:1,Number((active?.questId??selectedId)?.split('.')[1])); }, render, tick, hide(options) { close(options); }, destroy() { close();dead=true;props?.destroy();actions.destroy();observations.destroy();unregisterMessage();document.removeEventListener('hp:hud-story-open',mountFromEvent);document.removeEventListener('hp:hud-story-close',ctx.unmountStory);delete ctx.mountStory;delete ctx.unmountStory;shell.remove(); presence.reset(); }, get element() { return shell; } };
}

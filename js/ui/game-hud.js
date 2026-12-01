import {setLargeText} from './port-kit.js';
import {icon, resolveIconName} from '../ui3/icon.js';
import {initPCHUD} from './hud-pc.js';
import {initLeanHUD} from './lean-hud.js';
import {lang, onLangChange} from '../i18n.js';
import {GROUPS, preferences, folded} from './hud-state.js';
import {openPhone} from '../phone/registry.js';
import {threshold} from '../shared/talent/core.js';
import {validateSnapshot, SOLO_KEY} from '../talent/ui/model.js';
import {hudLayout, applyHUDLayout} from './hud-layout.js';
import {setText,setAttr,setProp,setClass,setStyle} from './hud-dom.js';

const labels = {
  left:['Nhân vật và nhiệm vụ','Character and quests'],right:['Menu','Menu'],top:['Giờ và thời tiết','Time and weather'],
  map:['Bản đồ','Map'],bottom:['Chat, mic và động tác','Chat, microphone and emotes'],all:['Ẩn / hiện HUD','Hide / show HUD'],stroll:['Đi dạo gọn','Quiet stroll'],
};
const glyphs = {left:'passport',right:'settings',top:'sun',map:'compass',bottom:'chat'};
const text = pair => pair[lang === 'en' ? 1 : 0];
let instance;
export function initGameHUD({isModalOpen=()=>false,readTalent=()=>null,readWallet=()=>null}={}) {
  if (instance) return instance;
  const hud = document.getElementById('hud'); if (!hud) return;
  let layout = applyHUDLayout(hudLayout());
  const portrait = layout.phone && layout.height >= layout.width;
  let owner = 'solo', prefs, strolling = false, autoStrolling = false, hidden = false, lastAction = performance.now(), unread = 0;
  const groups = {}, toggles = {}, bodies = {}, notices=Object.fromEntries(GROUPS.map(id=>[id,0]));
  const read = () => { try { return preferences(JSON.parse(localStorage.getItem('hp3d.hud.v1.'+owner) || '{}'),portrait); } catch { return preferences({},portrait); } };
  prefs = read();
  const save = () => { try { localStorage.setItem('hp3d.hud.v1.'+owner,JSON.stringify(prefs)); } catch {} };
  hud.classList.add('pc-game-hud');
  hud.dataset.hudLayout = layout.kind;
  const lastInput=kind=>{if(document.body.dataset.hudInput!==kind)document.body.dataset.hudInput=kind;};
  document.addEventListener('keydown',()=>lastInput('keyboard'),true);
  document.addEventListener('pointerdown',e=>lastInput(e.pointerType==='touch'?'touch':'mouse'),{capture:true,passive:true});
  document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')lastInput('mouse');},{passive:true});
  window.addEventListener('resize', () => {
    const next = applyHUDLayout(hudLayout());
    layout = next;
    hud.dataset.hudLayout = next.kind;
    identity && (identity.hidden = next.kind !== 'phone');
    document.dispatchEvent(new CustomEvent('hp:hud-layout', {detail: next}));
  }, {passive:true});
  for (const id of GROUPS) {
    const group = document.createElement('section'); group.id = 'hud-'+id; group.className = 'hud-group';
    const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'hud-toggle'; toggle.dataset.coach = 'hud.'+id; toggle.append(icon(glyphs[id]));
    const body = document.createElement('div'); body.id = 'hud-'+id+'-body'; body.className = 'hud-body';
    toggle.setAttribute('aria-controls',body.id); group.append(toggle,body); hud.append(group);
    groups[id] = group; toggles[id] = toggle; bodies[id] = body;
    toggle.onclick = () => { if(id==='right'){openPhone('settings');return;} if(id==='map'){openPhone('maps');document.dispatchEvent(new CustomEvent('hp:coach-event',{detail:{event:'hud:map'}}));return;} const open = folded(prefs,id,strolling); prefs.collapsed[id] = !open; prefs.manual[id] = open; if(open){notices[id]=0;groups[id].classList.remove('has-news');} if(id==='bottom') unread=0; save(); wake(); render(); if(!open)toggle.focus(); };
  }
  const move = (id,group) => {const node=document.getElementById(id); if(node && node.parentNode !== bodies[group]) bodies[group].append(node);};
  // One social control: tap opens chat, hold opens the existing phrase wheel.
  let chatHold,chatHeld=false;
  toggles.bottom.onclick=()=>{if(chatHeld){chatHeld=false;return;}document.getElementById('btnChat')?.click();toggles.bottom.blur();};
  toggles.bottom.addEventListener('pointerdown',e=>{if(e.button!==0)return;chatHeld=false;chatHold=setTimeout(()=>{chatHeld=true;import('./wheel.js').then(m=>m.openWheel());},500);});
  for(const event of ['pointerup','pointercancel','pointerleave'])toggles.bottom.addEventListener(event,()=>clearTimeout(chatHold));
  const talentBonus=document.createElement('small');talentBonus.className='talent-xp-bonus';talentBonus.hidden=true;bodies.left.append(talentBonus);
  let talentBonusPct=0,talentBonusTimer;
  window.addEventListener('hp3d:talent-state',event=>{
    const value=event.detail?.snapshot?.groupXpBonusPct;
    talentBonusPct=Number.isInteger(value)&&value>0&&value<=100?value:0;
    talentBonus.hidden=!talentBonusPct;
    clearTimeout(talentBonusTimer);const snapshot=event.detail?.snapshot;
    if(talentBonusPct&&Number.isFinite(snapshot?.groupXpBonusUntil)){const remaining=Math.max(0,Math.min(15000,snapshot.groupXpBonusUntil-snapshot.serverNow));talentBonusTimer=setTimeout(()=>{talentBonusPct=0;talentBonus.hidden=true;},remaining);}
    talentBonus.textContent=text(['Chơi chung','Playing together'])+` +${talentBonusPct}% XP`;
  });
  document.getElementById('questPanel')?.setAttribute('hidden',''); move('topRight','right'); move('clock','top'); move('banner','top'); move('minimap','map');
  const objective=document.createElement('section');objective.id='hud-objective';objective.dataset.hud='';
  const objectiveOpen=document.createElement('button');objectiveOpen.type='button';objectiveOpen.className='hud-objective-open';
  const objectiveTitle=document.createElement('strong'),objectiveTask=document.createElement('span'),objectiveDistance=document.createElement('small');
  const objectiveTitleCopy=document.createTextNode('');objectiveTitle.append(icon('flag',{size:14}),objectiveTitleCopy);
  let lastObjectiveTitle='';
  objectiveOpen.append(objectiveTitle,objectiveTask,objectiveDistance);objectiveOpen.onclick=()=>openPhone('quests',{story:true});
  const objectiveFold=document.createElement('button');objectiveFold.type='button';objectiveFold.textContent='−';objectiveFold.className='hud-objective-fold';
  objectiveFold.onclick=()=>{const folded=objective.classList.toggle('is-compact');objectiveFold.setAttribute('aria-expanded',String(!folded));objectiveFold.textContent=folded?'+':'−';objectiveLabels();};
  objective.append(objectiveOpen,objectiveFold);hud.append(objective);
  function objectiveLabels(){objectiveFold.ariaLabel=text(objective.classList.contains('is-compact')?['Mở rộng mục tiêu','Expand objective']:['Thu gọn mục tiêu','Collapse objective']);setAttr(objectiveFold,'aria-expanded',String(!objective.classList.contains('is-compact')));if(!objectiveTitleCopy.textContent){setText(objectiveTitleCopy,text(['Khám phá phố Cảng','Explore the port city']));setText(objectiveTask,text(['Mở Nhiệm vụ & sổ tay','Open Quests & notebook']));}}
  document.addEventListener('hp:hud-objective',e=>{const d=e.detail||{},changed=lastObjectiveTitle!==d.title;lastObjectiveTitle=d.title;setText(objectiveTitleCopy,d.title||'');setText(objectiveTask,d.task===d.title?'':d.task||'');if(changed||d.distance!==undefined)setText(objectiveDistance,d.distance||'');});
  objectiveLabels();
  const pcHUD=initPCHUD(hud,{wake:()=>{wake();document.dispatchEvent(new Event('hp:hud-wake'));},openPhone,readWallet,isModalOpen});
  const identity=document.createElement('div'); identity.className='hud-identity';
  const avatar=document.createElement('span'); avatar.className='hud-avatar';
  avatar.setAttribute('aria-hidden','true');
  const name=document.createElement('strong'); identity.append(avatar,name); bodies.left.prepend(identity);
  // Avatar/level/XP live on the phone Home header. Keep the node for stable
  // HUD hooks, but remove the player card from desktop and tablet geometry.
  identity.hidden = layout.kind !== 'phone';
  identity.dataset.hudRemoved = layout.kind !== 'phone' ? 'player-card' : '';
  const level=document.createElement('span'),xp=document.createElement('progress'),talentPoint=document.createElement('button');level.className='hud-level';xp.className='hud-xp';talentPoint.type='button';talentPoint.className='hud-talent-point';talentPoint.hidden=true;talentPoint.onclick=()=>openPhone('talents');talentPoint.append(icon('spark',{size:16}),document.createElement('span'));identity.append(level,xp,talentPoint);
  let talentSnapshot=null;
  let nextTalentRead=0,talentReading=false;
  const readSoloTalent=()=>{try{talentSnapshot=validateSnapshot(JSON.parse(localStorage.getItem(SOLO_KEY)));}catch{talentSnapshot=null;}renderTalent();};
  function renderTalent(){const v=talentSnapshot,floor=threshold(v?.level??0);level.textContent=text(['Cấp ','Level '])+(v?.level??0);xp.max=v?.nextXp==null?1:Math.max(1,v.nextXp-floor);xp.value=v?.nextXp===null?1:Math.max(0,(v?.xp??0)-floor);xp.ariaLabel=`XP ${v?.xp??0} / ${v?.nextXp??'—'}`;const points=Math.max(0,(v?.earnedPoints??0)-(v?.spentPoints??0));talentPoint.hidden=!points;talentPoint.lastElementChild.textContent=String(points);talentPoint.ariaLabel=text(['Điểm thiên phú còn: ','Talent points available: '])+points;}
  window.addEventListener('hp3d:talent-state',e=>{talentSnapshot=e.detail?.snapshot??null;renderTalent();});
  renderTalent();
  readSoloTalent();
  const time=document.createElement('small'); toggles.top.append(time);
  const count=document.createElement('small'); toggles.bottom.append(count);
  const emotes=document.createElement('button');emotes.type='button';emotes.id='hud-emotes';emotes.className='hud-toggle';emotes.append(icon('emote'));bodies.bottom.append(emotes);
  emotes.onclick=async()=>{(await import('./wheel.js')).openWheel();};
  const bubble=document.createElement('div');bubble.className='hud-chat-bubble';bubble.hidden=true;bubble.setAttribute('role','status');groups.bottom.append(bubble);let bubbleTimer;
  document.addEventListener('hp:hud-wake',wake);
  document.addEventListener('hp:hud-open',e=>{const id=e.detail;if(GROUPS.includes(id)){prefs.collapsed[id]=false;prefs.manual[id]=true;hidden=false;notices[id]=0;save();wake();render();}});
  document.addEventListener('hp:hud-news',e=>{const {group,count}=e.detail||{};if(GROUPS.includes(group)){notices[group]=Math.max(0,Number(count)||0);groups[group].classList.toggle('has-news',notices[group]>0);wake();}});
  document.addEventListener('hp:hud-mic',e=>{groups.bottom.classList.toggle('mic-live',e.detail===true);document.getElementById('touchChatT')?.classList.toggle('mic-live',e.detail===true);});
  const restore=document.createElement('button'); restore.type='button'; restore.id='hud-restore'; restore.append(icon('eye-off')); hud.append(restore);
  restore.onclick=()=>{hidden=false;wake();render();toggles.right.focus();};
  const saveReminder=document.createElement('button');saveReminder.type='button';saveReminder.id='hud-save';saveReminder.className='hud-toggle';saveReminder.append(icon('save'));saveReminder.hidden=true;hud.append(saveReminder);
  document.addEventListener('hp:save-due',e=>{
    e.preventDefault();saveReminder.hidden=false;saveReminder.title=saveReminder.ariaLabel=text(['Lưu nhân vật · Google / mã khôi phục','Save character · Google / recovery code']);
    saveReminder.onclick=()=>{saveReminder.hidden=true;e.detail.open();};
  });
  const coachOpen = {};
  // Producers retain content/lifetime. Desktop has a top notice/navigation lane
  // and a bottom interaction lane; touch keeps its existing single surface.
  const hintIds=['toast','resident-coach','coach-overlay','prompt','banner','experienceHelp','map2Turn'];
  const hintNodes=new Map();let hintPending=false;
  function selectHint(){
    hintPending=false;
    const activityOpen=!!document.querySelector('#activityOverlay[open]');
    const blocked=document.getElementById('phone')?.hidden===false||document.querySelector('dialog[open]:not(#activityOverlay),#story30-breakfast,#rotateHint:not(.hidden)')||!document.getElementById('dialogue')?.classList.contains('hidden');
    const desktop=matchMedia('(min-width:901px) and (min-height:501px) and (pointer:fine)').matches;
    const winners=new Map(),priorities=new Map();
    const touchPhone=document.body.classList.contains('touch')&&!document.body.classList.contains('touch-pc');
    const campus=document.body.classList.contains('nq-calm'),campusBusy=campus&&document.body.classList.contains('nq-activity-open'); // NQHUD1
    for(const [id,node] of hintNodes){
      if(node.dataset.nqNotice==='true')continue; // NQHUD2: the shared FIFO owns its visibility/lifetime.
      const indoorCoach=document.body.classList.contains('interiorInside')&&['resident-coach','coach-overlay','map2Turn'].includes(id);
      // NQQA1: css/lean-hud.css never draws #prompt/#map2Turn on a touch phone (the hand button stands in), so they
      // must not win the single touch lane there either — they used to mute every toast near an interactable.
      const unseen=touchPhone&&(id==='prompt'||id==='map2Turn')||campus&&['resident-coach','coach-overlay','experienceHelp','prompt','map2Turn'].includes(id); // NQHUD1: their full content remains in the hub/phone.
      const active=!indoorCoach&&!unseen&&!node.hidden&&!node.classList.contains('hidden')&&!!node.textContent.trim();
      const safety=id==='toast'&&(node.dataset.hudPriority==='100'||/⚠|🚧|khôi phục|ranh giới|interrupted|edge of the map|cập bến|reach a pier/i.test(node.textContent));
      // NQQA1: on the single touch-phone lane a short-lived toast (2,6 s) goes before the standing coach hint,
      // which returns afterwards; otherwise a newcomer with the coach open never sees any toast.
      const priority=safety?100:touchPhone&&id==='toast'?82:id==='coach-overlay'&&document.body.classList.contains('touch')?81:id==='resident-coach'||id==='coach-overlay'?80:id==='prompt'?60:id==='map2Turn'?50:id==='experienceHelp'?40:20;
      const lane=campus?'campus':desktop&&['toast','banner','map2Turn'].includes(id)?'top':desktop&&['resident-coach','coach-overlay'].includes(id)?'hint':'context'; // NQHUD1
      const held=campusBusy||blocked||activityOpen&&id!=='coach-overlay'; // NQHUD1: muting pauses the existing toast timer.
      if(active&&(!held||safety)&&priority>(priorities.get(lane)??-1)){winners.set(lane,node);priorities.set(lane,priority);}
    }
    for(const node of hintNodes.values()){
      if(node.dataset.nqNotice==='true')continue; // NQHUD2
      const muted=![...winners.values()].includes(node);if(node.classList.contains('hud-hint-muted')!==muted)node.classList.toggle('hud-hint-muted',muted);
      if(node.id!=='coach-overlay'&&node.inert!==muted)node.inert=muted;
    }
  }
  function queueHint(){if(!hintPending){hintPending=true;queueMicrotask(selectHint);}}
  const hintObserver=new MutationObserver(queueHint);
  const hintAuxNodes=new WeakSet();
  function findHints(){for(const id of hintIds){const node=document.getElementById(id);if(node&&!hintNodes.has(id)){hintNodes.set(id,node);hintObserver.observe(node,{attributes:true,attributeFilter:['hidden','class'],childList:true,subtree:true,characterData:true});}}for(const id of ['rotateHint','dialogue']){const node=document.getElementById(id);if(node&&!hintAuxNodes.has(node)){hintAuxNodes.add(node);hintObserver.observe(node,{attributes:true,attributeFilter:['hidden','class']});}}queueHint();}
  const hintDiscovery=new MutationObserver(records=>{if(records.some(r=>r.addedNodes.length))findHints();else queueHint();});
  hintDiscovery.observe(document.body,{childList:true,attributes:true,attributeFilter:['class']});findHints();
  for(const event of ['hp3d:phone-open','hp3d:phone-close','hp3d:activity-open','hp3d:activity-close'])document.addEventListener(event,queueHint);
  function render() {
    objectiveLabels();renderTalent();
    talentBonus.textContent=text(['Chơi chung','Playing together'])+` +${talentBonusPct}% XP`;
    for(const id of GROUPS) {
      const closed=['left','top','map'].includes(id)?false:folded(prefs,id,strolling);
      if(coachOpen[id]===false&&!closed)document.dispatchEvent(new CustomEvent('hp:coach-event',{detail:{event:'hud:'+id}}));
      coachOpen[id]=!closed;
      groups[id].classList.toggle('is-folded',closed); bodies[id].inert=closed; bodies[id].setAttribute('aria-hidden',String(closed));
      const label=text(labels[id])+' · '+prefs.keys[id]; toggles[id].title=label; toggles[id].setAttribute('aria-label',label); toggles[id].setAttribute('aria-expanded',String(!closed));
      toggles[id].setAttribute('aria-keyshortcuts',layout.kind === 'pc' && id === 'map' ? 'M' : id==='bottom'?'T':prefs.keys[id]);
      if(id==='right'){toggles[id].title=toggles[id].ariaLabel=text(labels.right)+' · '+prefs.keys.right;toggles[id].removeAttribute('aria-expanded');toggles[id].removeAttribute('aria-controls');}
    }
    hud.classList.toggle('hud-away',hidden); hud.classList.toggle('hud-strolling',strolling);
    document.body.classList.toggle('pc-hud-hidden',hidden);
    restore.hidden=!hidden; restore.title=text(labels.all)+' · '+prefs.keys.all; restore.setAttribute('aria-label',restore.title);
    setLargeText(prefs.large); count.textContent=unread ? String(Math.min(unread,99)) : '';
    emotes.title=emotes.ariaLabel=text(['Động tác · G','Emotes · G']);
    document.querySelectorAll('.hud-settings [data-hud-pref]').forEach(input=>{input.checked=prefs[input.dataset.hudPref];});
    document.querySelectorAll('.hud-settings [data-hud-binding]').forEach(select=>{select.value=prefs.keys[select.dataset.hudBinding];});
  }
  function wake(){lastAction=performance.now();autoStrolling=false;if(strolling){strolling=false;render();}}
  document.addEventListener('pointerdown',wake,{passive:true});
  document.addEventListener('pointermove',e=>{if(e.buttons)wake();},{passive:true});
  document.addEventListener('wheel',wake,{passive:true});
  // Let native buttons activate with Space/Enter without sending a jump/interact to the world.
  document.addEventListener('keydown',e=>{
    if(['Space','Enter'].includes(e.code)&&e.target.closest?.('button,summary,a,select,[role=button]')&&!e.target.closest('#touchControls'))e.stopPropagation();
  });
  document.addEventListener('keydown',e=>{
    const action=Object.keys(prefs.keys).find(id=>prefs.keys[id]===e.code);
    const modified=e.ctrlKey||e.altKey||e.metaKey;
    if(action&&!modified&&!hud.classList.contains('hidden'))e.preventDefault();
    if(e.repeat || modified || isModalOpen() || document.getElementById('map2')?.hidden===false || e.target.closest?.('input,textarea,select,[contenteditable=true],dialog[open],[role=dialog]')) return;
    if(action && !hud.classList.contains('hidden')) {
      e.preventDefault(); e.stopImmediatePropagation();
      if(GROUPS.includes(action)) toggles[action].click();
      else if(action==='all'){hidden=!hidden;wake();render();}
      else {strolling=!strolling;autoStrolling=false;lastAction=performance.now();render();}
    } else if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)) wake();
  },true);
  // Attach late multiplayer controls once, observing only child additions (not style/text mutations).
  function attach() {
    for(const id of ['chatBox','btnChat','btnWheel','voiceHud','micHud']) move(id,'bottom');
    const chatButton=document.getElementById('btnChat');
    if(chatButton) chatButton.setAttribute('aria-keyshortcuts','T');
    const controls={btnWardrobe:'wardrobe',btnShare:'share',btnMoto:'vehicle-enter',btnHelp:'info',btnQuest3:'quest',accountBtn:'passport',demoFeedbackButton:'feedback',btnSound:'speaker',btnLang:'flag',btnAppearance:'edit'};
    for(const [id,glyph] of Object.entries(controls)){
      const b=document.getElementById(id);if(!b || b.querySelector('use')?.getAttribute('href')?.endsWith('#pc-'+glyph))continue;
      if(b.querySelector('use')?.getAttribute('href')?.endsWith('#u3-'+resolveIconName(glyph)))continue;
      b.dataset.pcGlyph=glyph;b.setAttribute('aria-label',b.getAttribute('aria-label')||b.title||text(['Mở','Open']));b.replaceChildren(icon(glyph));
    }
    document.querySelectorAll('#topRight .diagnostics-open').forEach(b=>{if(!b.querySelector('svg')){b.setAttribute('aria-label',b.title||text(['Cài đặt','Settings']));b.replaceChildren(icon('settings'));}});
  }
  // Text replacement also emits childList records. Only new controls need a
  // discovery scan; normal clock, speed and route updates do not.
  const observer=new MutationObserver(records=>{if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1)))attach();}); observer.observe(hud,{childList:true,subtree:true}); attach();
  const logObserver=new MutationObserver(records=>{
    const added=records.reduce((sum,r)=>sum+[...r.addedNodes].filter(n=>n.nodeType===1).length,0);
    if(added && folded(prefs,'bottom',strolling)) {
      unread+=added;groups.bottom.classList.add('has-news');wake();render();
      bubble.textContent=log?.lastElementChild?.textContent?.slice(0,120)||'';bubble.hidden=false;
      clearTimeout(bubbleTimer);bubbleTimer=setTimeout(()=>bubble.hidden=true,3200);
      toggles.bottom.setAttribute('aria-label',text(labels.bottom)+' · '+unread+' · '+prefs.keys.bottom);
    }
  });
  let log;
  const compass=toggles.map.querySelector('svg');
  const heading=yaw=>{setStyle(compass,'transform',`rotate(${-yaw}rad)`);};
  function settings(host) {
    if(!host || host.querySelector('.hud-settings')) return;
    const section=document.createElement('section');section.className='hud-settings';host.append(section);
    const heading=document.createElement('h3');heading.textContent=text(['Dễ dùng · Giao diện','Accessibility · HUD']);section.append(heading);
    for(const [key,pair] of [['auto',['Làm dịu HUD sau 6 giây','Dim HUD after 6 seconds']],['large',['Chữ to (125%)','Large text (125%)']]]) {
      const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.dataset.hudPref=key;input.checked=prefs[key];
      label.append(input,document.createTextNode(text(pair)));section.append(label);
      input.onchange=()=>{prefs[key]=input.checked;save();wake();render();};
    }
    const h=document.createElement('h3');h.textContent=text(['Phím · Các cụm HUD','Keys · HUD groups']);section.append(h);
    for(const id of Object.keys(prefs.keys)) {
      const label=document.createElement('label'),select=document.createElement('select');select.dataset.hudBinding=id;label.append(document.createTextNode(text(labels[id])),select);section.append(label);
      for(let i=1;i<=10;i++){const option=document.createElement('option');option.value=option.textContent='F'+i;select.append(option);}select.value=prefs.keys[id];
      select.onchange=()=>{const other=Object.keys(prefs.keys).find(k=>k!==id&&prefs.keys[k]===select.value);if(other)prefs.keys[other]=prefs.keys[id];prefs.keys[id]=select.value;save();section.remove();settings(host);host.querySelector('[data-hud-binding="'+id+'"]').focus();render();};
    }
  }
  document.addEventListener('hp:hud-settings',e=>settings(e.detail));
  settings(document.getElementById('settingsDialog'));
  onLangChange(()=>{document.querySelectorAll('.hud-settings').forEach(n=>{const host=n.parentNode;n.remove();settings(host);});render();});
  let previousMotion;
  const occluders=[];
  const occlusionNodes=['#hud-top','#hud-objective','#hud-map','#hud-bottom > .hud-toggle','.u3-pc-driving','#prompt'].map(s=>document.querySelector(s)).filter(Boolean);
  function updateOccluders(){
    occluders.length=0;
    for(const element of occlusionNodes){
      if(element?.checkVisibility({checkVisibilityCSS:true})&&!element.closest('[hidden],.hidden'))occluders.push(element.getBoundingClientRect());
    }
  }
  // Geometry is refreshed after layout, on changes to these fixed surfaces,
  // rather than forcing style/layout from the renderer's HUD update.
  let occlusionPending=false;
  const queueOccluders=()=>{if(!occlusionPending){occlusionPending=true;requestAnimationFrame(()=>{occlusionPending=false;updateOccluders();});}};
  const occlusionObserver=new MutationObserver(queueOccluders);
  for(const node of [...occlusionNodes,hud,document.body,document.getElementById('dialogue')].filter(Boolean))occlusionObserver.observe(node,{attributes:true,attributeFilter:['class','hidden']});
  const occlusionResize=new ResizeObserver(updateOccluders);for(const node of occlusionNodes)occlusionResize.observe(node);
  window.addEventListener('resize',queueOccluders,{passive:true});queueOccluders();
  function update({weather,clock,yaw=0,moving=false,playerId='solo',playerName,avatarGender='male',progress=0,mic,nearPin=false,news=false,place,mounted}={}) {
    if(previousMotion!==moving){previousMotion=moving;document.dispatchEvent(new CustomEvent('hp:hud-motion',{detail:moving}));}
    pcHUD.update({weather,clock,place,mounted,playerId,idle:prefs.auto&&performance.now()-lastAction>=6000});
    if(!hud.classList.contains('hidden')) move('demoToolbar','right');
    const banner=document.getElementById('banner');groups.top.classList.toggle('has-news',folded(prefs,'top',strolling)&&(!banner.classList.contains('hidden')||notices.top>0));
    if(String(playerId)!==owner){owner=String(playerId);prefs=read();talentSnapshot=null;nextTalentRead=0;if(owner==='solo')readSoloTalent();else renderTalent();saveReminder.hidden=true;talentBonusPct=0;talentBonus.hidden=true;document.querySelectorAll('.hud-settings').forEach(n=>{const host=n.parentNode;n.remove();settings(host);});render();}
    if(owner!=='solo'&&!document.hidden&&!talentReading&&performance.now()>=nextTalentRead){nextTalentRead=performance.now()+15000;talentReading=true;Promise.resolve().then(readTalent).catch(()=>{}).finally(()=>{talentReading=false;});}
    if(!moving&&autoStrolling)wake();
    if(!document.body.classList.contains('touch') && prefs.auto && moving && performance.now()-lastAction>=6000 && !strolling && !isModalOpen() && document.getElementById('map2')?.hidden!==false && !Object.values(bodies).some(b=>b.contains(document.activeElement)) && !document.querySelector('dialog[open],#chatBox.open')){strolling=true;autoStrolling=true;render();}
    setText(time,(clock || '').replace(/^[^0-9]*/, ''));setText(name,playerName || text(['Người dạo phố','City explorer']));
    const symbol=weather==='thunderstorm'?'storm':weather==='fog'?'fog':['drizzle','showers'].includes(weather)?'rain':['cloudy','overcast','cold'].includes(weather)?'cloud':'sun';
    const use=toggles.top.querySelector('use');setAttr(use,'href',new URL('../../assets/ui3/icons.svg#u3-'+symbol,import.meta.url).href);
    heading(yaw);
    setStyle(toggles.left,'--quest-progress',Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0))*360+'deg');
    const initial=Array.from(name.textContent.trim())[0]||'P';if(avatar.textContent!==initial)avatar.textContent=initial;
    const avatarIcon=toggles.left.querySelector('svg');if(avatarIcon)avatarIcon.style.display='none';
    let miniAvatar=toggles.left.querySelector('.hud-avatar');if(!miniAvatar){miniAvatar=avatar.cloneNode(true);toggles.left.append(miniAvatar);}if(miniAvatar.textContent!==initial)miniAvatar.textContent=initial;
    groups.map.classList.toggle('has-news',nearPin||notices.map>0);groups.right.classList.toggle('has-news',news||notices.right>0);if(typeof mic==='boolean')groups.bottom.classList.toggle('mic-live',mic);
    if(!folded(prefs,'bottom',strolling)){unread=0;setClass(groups.bottom,'has-news',false);setText(count,'');}
    hud.classList.toggle('hud-moving',prefs.auto&&strolling);
    const next=document.getElementById('chatLog');if(next!==log){log=next;logObserver.disconnect();if(log)logObserver.observe(log,{childList:true});}
  }
  render(); initLeanHUD({hud,groups,toggles,objective,layout}); instance={update,wake,settings,heading,occluders};return instance;
}

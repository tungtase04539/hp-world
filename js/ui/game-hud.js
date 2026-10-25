import {icon, setLargeText} from './port-kit.js';
import {lang, onLangChange} from '../i18n.js';
import {GROUPS, preferences, folded} from './hud-state.js';
import {openPhone} from '../phone/registry.js';

const labels = {
  left:['Nhân vật và nhiệm vụ','Character and quests'],right:['Menu','Menu'],top:['Giờ và thời tiết','Time and weather'],
  map:['Bản đồ','Map'],bottom:['Chat, mic và động tác','Chat, microphone and emotes'],all:['Ẩn / hiện HUD','Hide / show HUD'],stroll:['Đi dạo gọn','Quiet stroll'],
};
const glyphs = {left:'passport',right:'menu',top:'sun',map:'compass',bottom:'chat'};
const text = pair => pair[lang === 'en' ? 1 : 0];
let instance;
export function initGameHUD({isModalOpen=()=>false}={}) {
  if (instance) return instance;
  const hud = document.getElementById('hud'); if (!hud) return;
  const portrait = matchMedia('(max-width:600px) and (orientation:portrait)').matches;
  let owner = 'solo', prefs, strolling = false, hidden = false, lastAction = performance.now(), unread = 0;
  const groups = {}, toggles = {}, bodies = {}, notices=Object.fromEntries(GROUPS.map(id=>[id,0]));
  const read = () => { try { return preferences(JSON.parse(localStorage.getItem('hp3d.hud.v1.'+owner) || '{}'),portrait); } catch { return preferences({},portrait); } };
  prefs = read();
  const save = () => { try { localStorage.setItem('hp3d.hud.v1.'+owner,JSON.stringify(prefs)); } catch {} };
  hud.classList.add('pc-game-hud');
  for (const id of GROUPS) {
    const group = document.createElement('section'); group.id = 'hud-'+id; group.className = 'hud-group';
    const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'hud-toggle'; toggle.dataset.coach = 'hud.'+id; toggle.append(icon(glyphs[id]));
    const body = document.createElement('div'); body.id = 'hud-'+id+'-body'; body.className = 'hud-body';
    toggle.setAttribute('aria-controls',body.id); group.append(toggle,body); hud.append(group);
    groups[id] = group; toggles[id] = toggle; bodies[id] = body;
    toggle.onclick = () => { if(id==='map'){openPhone('maps');document.dispatchEvent(new CustomEvent('hp:coach-event',{detail:{event:'hud:map'}}));return;} const open = folded(prefs,id,strolling); prefs.collapsed[id] = !open; prefs.manual[id] = open; if(open){notices[id]=0;groups[id].classList.remove('has-news');} if(id==='bottom') unread=0; save(); wake(); render(); if(!open)toggle.focus(); };
  }
  const move = (id,group) => {const node=document.getElementById(id); if(node && node.parentNode !== bodies[group]) bodies[group].append(node);};
  const talentBonus=document.createElement('small');talentBonus.className='talent-xp-bonus';talentBonus.hidden=true;bodies.left.append(talentBonus);
  let talentBonusPct=0;
  window.addEventListener('hp3d:talent-state',event=>{
    const value=event.detail?.snapshot?.groupXpBonusPct;
    talentBonusPct=Number.isInteger(value)&&value>0&&value<=100?value:0;
    talentBonus.hidden=!talentBonusPct;
    talentBonus.textContent=text(['Chơi chung','Playing together'])+` +${talentBonusPct}% XP`;
  });
  move('questPanel','left'); move('topRight','right'); move('clock','top'); move('banner','top'); move('minimap','map');
  const quest=document.getElementById('questPanel');
  quest.tabIndex=0;quest.setAttribute('role','button');quest.setAttribute('aria-expanded','false');
  const expandQuest=()=>{const expanded=quest.classList.toggle('quest-expanded');quest.setAttribute('aria-expanded',String(expanded));};
  quest.addEventListener('click',expandQuest);quest.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();expandQuest();}});
  const identity=document.createElement('div'); identity.className='hud-identity';
  const avatar=document.createElement('span'); avatar.className='hud-avatar';
  const portraitImage=document.createElement('img');portraitImage.alt='';portraitImage.width=portraitImage.height=32;avatar.append(portraitImage);
  const name=document.createElement('strong'); identity.append(avatar,name); bodies.left.prepend(identity);
  const time=document.createElement('small'); toggles.top.append(time);
  const count=document.createElement('small'); toggles.bottom.append(count);
  const emotes=document.createElement('button');emotes.type='button';emotes.id='hud-emotes';emotes.className='hud-toggle';emotes.append(icon('emote'));bodies.bottom.append(emotes);
  emotes.onclick=async()=>{(await import('./wheel.js')).openWheel();};
  const bubble=document.createElement('div');bubble.className='hud-chat-bubble';bubble.hidden=true;bubble.setAttribute('role','status');groups.bottom.append(bubble);let bubbleTimer;
  document.addEventListener('hp:hud-wake',wake);
  document.addEventListener('hp:hud-open',e=>{const id=e.detail;if(GROUPS.includes(id)){prefs.collapsed[id]=false;prefs.manual[id]=true;hidden=false;notices[id]=0;save();wake();render();}});
  document.addEventListener('hp:hud-news',e=>{const {group,count}=e.detail||{};if(GROUPS.includes(group)){notices[group]=Math.max(0,Number(count)||0);groups[group].classList.toggle('has-news',notices[group]>0);wake();}});
  document.addEventListener('hp:voice-speaking',e=>groups.bottom.classList.toggle('mic-live',e.detail===true));
  const restore=document.createElement('button'); restore.type='button'; restore.id='hud-restore'; restore.append(icon('eye-off')); hud.append(restore);
  restore.onclick=()=>{hidden=false;wake();render();toggles.right.focus();};
  const saveReminder=document.createElement('button');saveReminder.type='button';saveReminder.id='hud-save';saveReminder.className='hud-toggle';saveReminder.append(icon('save'));saveReminder.hidden=true;hud.append(saveReminder);
  document.addEventListener('hp:save-due',e=>{
    e.preventDefault();saveReminder.hidden=false;saveReminder.title=saveReminder.ariaLabel=text(['Lưu nhân vật · Google / mã khôi phục','Save character · Google / recovery code']);
    saveReminder.onclick=()=>{saveReminder.hidden=true;e.detail.open();};
  });
  const coachOpen = {};
  function render() {
    talentBonus.textContent=text(['Chơi chung','Playing together'])+` +${talentBonusPct}% XP`;
    for(const id of GROUPS) {
      const closed=folded(prefs,id,strolling);
      if(coachOpen[id]===false&&!closed)document.dispatchEvent(new CustomEvent('hp:coach-event',{detail:{event:'hud:'+id}}));
      coachOpen[id]=!closed;
      groups[id].classList.toggle('is-folded',closed); bodies[id].inert=closed; bodies[id].setAttribute('aria-hidden',String(closed));
      const label=text(labels[id])+' · '+prefs.keys[id]; toggles[id].title=label; toggles[id].setAttribute('aria-label',label); toggles[id].setAttribute('aria-expanded',String(!closed));
      toggles[id].setAttribute('aria-keyshortcuts',prefs.keys[id]);
    }
    hud.classList.toggle('hud-away',hidden); hud.classList.toggle('hud-strolling',strolling);
    document.body.classList.toggle('pc-hud-hidden',hidden);
    restore.hidden=!hidden; restore.title=text(labels.all)+' · '+prefs.keys.all; restore.setAttribute('aria-label',restore.title);
    setLargeText(prefs.large); count.textContent=unread ? String(Math.min(unread,99)) : '';
    emotes.title=emotes.ariaLabel=text(['Động tác · V','Emotes · V']);
    document.querySelectorAll('.hud-settings [data-hud-pref]').forEach(input=>{input.checked=prefs[input.dataset.hudPref];});
    document.querySelectorAll('.hud-settings [data-hud-binding]').forEach(select=>{select.value=prefs.keys[select.dataset.hudBinding];});
  }
  function wake(){lastAction=performance.now();if(strolling){strolling=false;render();}}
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
      else {strolling=!strolling;lastAction=performance.now();render();}
    } else if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)) wake();
  },true);
  // Attach late multiplayer controls once, observing only child additions (not style/text mutations).
  function attach() {
    for(const id of ['chatBox','btnChat','btnWheel','voiceHud','micHud']) move(id,'bottom');
    const controls={btnWardrobe:'wardrobe',btnShare:'share',btnMoto:'vehicle-enter',btnHelp:'info',btnQuest3:'quest',accountBtn:'passport',demoFeedbackButton:'feedback',btnSound:'speaker',btnLang:'flag',btnAppearance:'edit'};
    for(const [id,glyph] of Object.entries(controls)){
      const b=document.getElementById(id);if(!b || b.querySelector('use')?.getAttribute('href')?.endsWith('#pc-'+glyph))continue;
      b.dataset.pcGlyph=glyph;b.setAttribute('aria-label',b.getAttribute('aria-label')||b.title||text(['Mở','Open']));b.replaceChildren(icon(glyph));
    }
    document.querySelectorAll('#topRight .diagnostics-open').forEach(b=>{if(!b.querySelector('svg')){b.setAttribute('aria-label',b.title||text(['Cài đặt','Settings']));b.replaceChildren(icon('settings'));}});
  }
  const observer=new MutationObserver(attach); observer.observe(hud,{childList:true,subtree:true}); attach();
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
  const heading=yaw=>{toggles.map.querySelector('svg').style.transform=`rotate(${-yaw}rad)`;};
  function settings(host) {
    if(!host || host.querySelector('.hud-settings')) return;
    const section=document.createElement('section');section.className='hud-settings';host.append(section);
    const heading=document.createElement('h3');heading.textContent=text(['Dễ dùng · Giao diện','Accessibility · HUD']);section.append(heading);
    for(const [key,pair] of [['auto',['Tự thu gọn sau 5 giây','Fold automatically after 5 seconds']],['large',['Chữ to (125%)','Large text (125%)']]]) {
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
  function update({weather,clock,yaw=0,moving=false,playerId='solo',playerName,avatarGender='male',progress=0,mic,nearPin=false,news=false}={}) {
    if(!hud.classList.contains('hidden')) move('demoToolbar','right');
    const banner=document.getElementById('banner');groups.top.classList.toggle('has-news',folded(prefs,'top',strolling)&&(!banner.classList.contains('hidden')||notices.top>0));
    if(String(playerId)!==owner){owner=String(playerId);prefs=read();saveReminder.hidden=true;talentBonusPct=0;talentBonus.hidden=true;document.querySelectorAll('.hud-settings').forEach(n=>{const host=n.parentNode;n.remove();settings(host);});render();}
    if(prefs.auto && moving && performance.now()-lastAction>=5000 && !strolling && !isModalOpen() && document.getElementById('map2')?.hidden!==false && !Object.values(bodies).some(b=>b.contains(document.activeElement)) && !document.querySelector('dialog[open],#chatBox.open')){strolling=true;render();}
    time.textContent=(clock || '').replace(/^[^0-9]*/, ''); name.textContent=playerName || text(['Người dạo phố','City explorer']);
    const symbol=weather==='thunderstorm'?'storm':weather==='fog'?'fog':['drizzle','showers'].includes(weather)?'rain':['cloudy','overcast','cold'].includes(weather)?'cloud':'sun';
    const use=toggles.top.querySelector('use');use.setAttribute('href',new URL('../../assets/uikit/icons.svg#pc-'+symbol,import.meta.url).href);
    heading(yaw);
    toggles.left.style.setProperty('--quest-progress',Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0))*360+'deg');
    const portraitURL=new URL('../../assets/uikit/avatars/'+(avatarGender==='female'?'female':'male')+'.svg',import.meta.url).href;
    if(portraitImage.src!==portraitURL)portraitImage.src=portraitURL;
    const avatarIcon=toggles.left.querySelector('svg');if(avatarIcon)avatarIcon.style.display='none';
    let miniAvatar=toggles.left.querySelector('.hud-avatar');if(!miniAvatar){miniAvatar=avatar.cloneNode(true);toggles.left.append(miniAvatar);}const miniPortrait=miniAvatar.querySelector('img');if(miniPortrait.src!==portraitURL)miniPortrait.src=portraitURL;
    groups.map.classList.toggle('has-news',nearPin||notices.map>0);groups.right.classList.toggle('has-news',news||notices.right>0);if(typeof mic==='boolean')groups.bottom.classList.toggle('mic-live',mic);
    if(!folded(prefs,'bottom',strolling)){unread=0;groups.bottom.classList.remove('has-news');count.textContent='';}
    const next=document.getElementById('chatLog');if(next!==log){log=next;logObserver.disconnect();if(log)logObserver.observe(log,{childList:true});}
  }
  render(); instance={update,wake,settings,heading};return instance;
}

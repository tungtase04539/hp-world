// Desktop perimeter chrome. All actions delegate to existing controls/phone apps.
import {icon} from '../ui3/icon.js';
import {lang,onLangChange} from '../i18n.js';
import {readSoloFunds} from '../interior/solo-shop.js';
import {cleanStamps,SOLO_KEY} from '../tour/progress.js';
import {pressJump,pressInteract,releaseKeys} from '../input.js';
import {registerModal,toast} from '../ui.js';
import {on} from '../gamehooks.js';
import {setText,setAttr,setProp,setClass,setStyle} from './hud-dom.js';
import {isPhoneKeyBlocked} from './phone_key_guard.js';
const tr=(vi,en)=>lang==='en'?en:vi;
const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
export function initPCHUD(hud,{wake,openPhone,readWallet,isModalOpen=()=>false}) {
  let ridingNow=false;
  const keyStorage='hp3d.hud.keys.v1';let keyState={sessions:0,uses:{}};
  try{const saved=JSON.parse(localStorage.getItem(keyStorage)||'null');if(saved&&typeof saved==='object')keyState={sessions:Math.max(0,Number(saved.sessions)||0),uses:saved.uses||{},rideHintDone:saved.rideHintDone===true};}catch{}
  keyState.sessions++;
  const saveKeys=()=>{try{localStorage.setItem(keyStorage,JSON.stringify(keyState));}catch{}};saveKeys();
  const taught=new Map();
  const teach=(button,key)=>{if(!button||taught.has(button))return;const badge=node('kbd','lean-keycap',key);badge.setAttribute('aria-hidden','true');button.append(badge);button.dataset.keyFirst=String(keyState.sessions<=3&&(keyState.uses[key]||0)<2);button.setAttribute('aria-keyshortcuts',key);taught.set(button,key);};
  document.addEventListener('keydown',e=>{const key={KeyP:'P',KeyM:'M',KeyT:'T'}[e.code];if(!key||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;keyState.uses[key]=Math.min(2,(keyState.uses[key]||0)+1);saveKeys();for(const [button,taughtKey] of taught)if(key===taughtKey)button.dataset.keyFirst=String(keyState.sessions<=3&&keyState.uses[key]<2);},true);
  const legacyPrompt=document.getElementById('prompt');
  const rideHint=node('aside','lean-ride-hint');rideHint.hidden=true;
  const rideCopy=node('button','',tr('W ga · S phanh · A/D lái · H còi · E xuống xe','W accelerate · S brake · A/D steer · H horn · E dismount'));
  rideCopy.type='button';rideCopy.onclick=()=>document.getElementById('btnHelp')?.click();
  const rideClose=node('button','','×');rideClose.type='button';rideClose.setAttribute('aria-label',tr('Đóng gợi ý','Dismiss hint'));
  const finishRideHint=()=>{rideHint.hidden=true;keyState.rideHintDone=true;saveKeys();};rideClose.onclick=finishRideHint;
  rideHint.append(rideCopy,rideClose);hud.append(rideHint);
  document.addEventListener('keydown',e=>{if(!rideHint.hidden&&!e.target.closest?.('input,textarea,select,[contenteditable=true]')&&['KeyW','KeyS','KeyA','KeyD','KeyH','KeyE','Enter'].includes(e.code))finishRideHint();},true);
  if(legacyPrompt?.tagName==='DIV'){
    const prompt=node('button',legacyPrompt.className);prompt.id='prompt';prompt.type='button';prompt.setAttribute('aria-keyshortcuts','E');prompt.onclick=pressInteract;
    prompt.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter')e.stopPropagation();});legacyPrompt.replaceWith(prompt);
  }
  const location=node('div','u3-pc-location u3-glass'),placeLabel=node('span','');
  location.dataset.hudRemoved='place-pill';location.hidden=true;
  location.append(icon('pin',{size:16}),placeLabel);document.getElementById('hud-left-body').append(location);
  const weather=node('span','u3-pc-weather');weather.hidden=true;weather.dataset.hudRemoved='weather-chip';document.getElementById('hud-top-body').append(weather);
  const daynight=node('span','lean-daynight');daynight.setAttribute('aria-hidden','true');document.getElementById('hud-top-body').prepend(daynight);
  const money=node('button','u3-pc-money u3-glass');money.type='button';money.append(icon('coin',{size:20}),node('span','',tr('Ví & cửa hàng','Wallet & shop')));money.onclick=()=>openPhone('wallet');document.getElementById('hud-top-body').append(money);
  const paintBalance=balance=>{const value=new Intl.NumberFormat('vi-VN').format(balance)+' đ';if(money.lastElementChild.textContent!==value){money.lastElementChild.textContent=value;money.ariaLabel=tr('Ví: ','Wallet: ')+value;wake();}};
  const bar=node('nav','u3-pc-quickbar u3-glass');bar.dataset.hud='';bar.ariaLabel=tr('Phím tắt','Quick actions');
  const menu=document.createElement('dialog');menu.id='hud-pc-menu';menu.className='u3-pc-menu';menu.ariaLabel=tr('Menu phố','City menu');
  const heading=node('h2','u3-title'),close=node('button','u3-button u3-button-quiet');close.type='button';
  menu.append(heading,close);document.body.append(menu);
  const keys=node('p','lean-shortcut-list',tr('P Điện thoại · M Bản đồ · B Tủ đồ · T Chat · G Câu nói nhanh · giữ V để nói · E / Enter Tương tác','P Phone · M Map · B Wardrobe · T Chat · G Quick phrases · hold V to talk · E / Enter Interact'));menu.append(keys);
  const actions=[
    ['user','Ngoại hình','Appearance','btnAppearance'],
    ['friend-invite','Rủ bạn tới gặp','Invite a friend','btnShare'],
    ['flag','Nhiệm vụ & sổ tay','Quests & notebook',()=>openPhone('quests',{story:true})],
    ['activities','Nhiệm vụ khác','Other activities','btnQuest3'],
    ['scooter','Gọi / cất xe','Call / return vehicle','btnMoto'],
    ['messages','Góp ý','Feedback','demoFeedbackButton'],
    ['settings','Cài đặt','Settings',()=>openPhone('settings')],
    ['guide','Cẩm nang','Guide','btnHelp'],
    ['theme-auto','Ngôn ngữ','Language','btnLang'],
    ['speaker','Âm thanh','Sound','btnSound'],
  ];
  const actionButtons=[];
  for(const [glyph,vi,en,action] of actions){const b=node('button','u3-button u3-button-secondary');b.type='button';b.append(icon(glyph),node('span','',tr(vi,en)));menu.append(b);actionButtons.push({b,vi,en,action});b.onclick=()=>{menu.close();if(typeof action==='function')action();else document.getElementById(action)?.click();};}
  function showMenu(){
    for(const {b,action} of actionButtons){const target=typeof action==='string'?document.getElementById(action):null;b.hidden=typeof action==='string'&&(!target||target.hidden||target.classList.contains('hidden'));}
    if(typeof releaseKeys==='function')releaseKeys();
    menu.showModal();close.focus();
  }
  menu.addEventListener('keydown',e=>{if(e.key!=='Escape'&&e.key!=='Tab')e.stopPropagation();});
  if(typeof registerModal==='function')registerModal({blocking:true,isOpen:()=>menu.open,close:()=>menu.close()});
  close.onclick=()=>menu.close();menu.addEventListener('click',e=>{if(e.target===menu){const r=menu.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close();}});
  const quick=[];
  for(const [key,vi,en,action] of [['M','\u0042\u1ea3n \u0111\u1ed3','Map',()=>openPhone('maps')],['P','\u0110i\u1ec7n tho\u1ea1i','Phone',()=>openPhone()],['Esc','Menu','Menu',showMenu]]){
    const b=node('button','');b.type='button';if(key)b.setAttribute('aria-keyshortcuts',key==='Esc'?'Escape':key);const cap=node(key?'kbd':'span','',key);if(!key)cap.append(icon('wardrobe',{size:18}));const label=node('span','',tr(vi,en));b.append(cap,label);b.onclick=action;bar.append(b);quick.push({label,vi,en});
  }
  bar.dataset.hudRemoved='permanent-key-bar';hud.append(bar);
  const rideBar=node('nav','u3-pc-ridebar u3-glass');rideBar.dataset.hud='';rideBar.ariaLabel=tr('Phím khi lái xe','Riding controls');rideBar.hidden=true;
  const horn=node('button',''),leaveRide=node('button','');horn.type=leaveRide.type='button';
  horn.setAttribute('aria-keyshortcuts','Space');leaveRide.setAttribute('aria-keyshortcuts','E');
  horn.append(node('kbd','','Space'),node('span','',tr('Còi','Horn')));horn.onclick=pressJump;
  leaveRide.append(node('kbd','','E'),node('span','',tr('Xuống xe','Dismount')));leaveRide.onclick=()=>document.getElementById('btnMoto')?.click();rideBar.append(horn,leaveRide);hud.append(rideBar);
  document.getElementById('hud-right').querySelector('button').onclick=()=>matchMedia('(min-width:901px) and (pointer:fine)').matches?showMenu():openPhone('settings');
  // Stable PC map: V remains push-to-talk, G opens the quick-phrase wheel,
  // B opens the phone wardrobe app, and P/M open phone/map. T is owned by the
  // chat input controller; E and Enter remain world interaction keys.
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
    if(document.body?.dataset?.hudLayout!=='pc'||hud.classList.contains('hidden'))return;
    if(['KeyB','KeyP','KeyM'].includes(e.code)&&isPhoneKeyBlocked({document,window,isModalOpen}))return;
    if(e.code==='KeyH'&&ridingNow&&!isModalOpen()){e.preventDefault();e.stopImmediatePropagation();pressJump();}
    else if(e.code==='KeyB'){e.preventDefault();e.stopImmediatePropagation();openPhone('wardrobe');}
    else if(e.code==='KeyP'){e.preventDefault();e.stopImmediatePropagation();openPhone();}
    else if(e.code==='KeyM'){e.preventDefault();e.stopImmediatePropagation();openPhone('maps');}
    else if(e.code==='KeyG'){e.preventDefault();e.stopImmediatePropagation();import('./wheel.js').then(m=>m.openWheel()).catch(()=>{});}
  },true);
  document.addEventListener('keydown',e=>{if(e.code!=='Escape'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||hud.classList.contains('hidden')||document.body.classList.contains('touch')||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
    // These consumers own Escape. Leave the event intact for their controller.
    if(menu.open||isModalOpen()||window.__cine?.active||document.body.matches('.interiorInside,.homeInside,.d4-photograph'))return;
    if(document.querySelector('dialog[open],#phone:not([hidden]),#map2:not([hidden]),#dialogue:not(.hidden),#infoPanel:not(.hidden),#helpModal:not(.hidden),#minigame:not(.hidden),#wheel:not(.hidden),#shareDlg:not(.hidden),#rpPanel:not(.hidden),.dot3q-book:not([hidden]),.dot3q-menu:not([hidden]),#chatBox.open,#supportLine:not(.hidden),.appearance-modal:not(.hidden)'))return;
    e.preventDefault();e.stopPropagation();showMenu();
  },true);
  // Native dialog handles Esc; restore the perimeter's last focus target.
  menu.addEventListener('close',()=>{if(!document.querySelector('#phone:not([hidden]),dialog[open]'))document.activeElement?.blur?.();wake();});
  const driving=node('section','u3-pc-driving u3-glass');driving.dataset.hud='';driving.hidden=true;
  const vehicle=node('div','u3-pc-vehicle'),speed=node('strong',''),unit=node('span','','km/h'),cap=node('small','u3-pc-speed-cap');driving.append(speed,unit,cap);hud.append(driving);
  const vehicleCard=node('section','u3-pc-vehicle-card u3-glass');vehicleCard.dataset.hud='';vehicleCard.hidden=true;vehicleCard.append(icon('scooter',{size:24}),vehicle);hud.append(vehicleCard);
  // Data visualization, copied from the approved driving artboard. All words
  // remain HTML; this arc measures actual speed relative to this vehicle's cap.
  const gauge=document.createElementNS('http://www.w3.org/2000/svg','svg');gauge.setAttribute('viewBox','0 0 128 128');gauge.setAttribute('aria-hidden','true');gauge.classList.add('u3-pc-speed-arc');
  for(const cls of ['rail','value']){const p=document.createElementNS(gauge.namespaceURI,'path');p.setAttribute('d','M25 103 A48 48 0 1 1 103 103');p.setAttribute('pathLength','100');p.setAttribute('class',cls);gauge.append(p);}
  for(const cls of ['fuel','durability']){const p=document.createElementNS(gauge.namespaceURI,'path');p.setAttribute('d',cls==='fuel'?'M16 88 A56 56 0 0 1 112 88':'M12 96 A60 60 0 0 1 116 96');p.setAttribute('pathLength','100');p.setAttribute('class',cls);gauge.append(p);}driving.prepend(gauge);
  const limitBadge=node('span','u3-pc-speed-limit');limitBadge.hidden=true;driving.append(limitBadge);
  const steps=node('div','u3-pc-steps');steps.setAttribute('role','img');for(let i=0;i<7;i++)steps.append(node('span',''));document.querySelector('.hud-objective-open').append(steps);
  let stampOwner=null,stampIds=null,stampGame=null,stampRevision=0,stampTotal=null;
  const stampCount=node('span','u3-pc-stamp-count');
  const paintStampCount=()=>{const title=document.querySelector('.hud-objective-open strong');if(title&&stampCount.parentNode!==title)title.append(stampCount);setProp(stampCount,'hidden',stampTotal===null);setText(stampCount,stampTotal===null?'':` · ${stampTotal}/7`);};
  const paintStamps=total=>{stampTotal=total;paintStampCount();steps.hidden=total===null;steps.setAttribute('aria-label',total===null?'':`${total}/7 ${tr('tem đã đóng','stamps collected')}`);for(let i=0;i<7;i++){steps.children[i].classList.toggle('is-done',i<(total??0));steps.children[i].classList.toggle('is-current',i===total);}};
  const restoreStamps=()=>{
    const expected=stampOwner,revision=++stampRevision;
    if(expected==='solo'){
      if(!stampIds)return;let saved;try{saved=JSON.parse(localStorage.getItem(SOLO_KEY)||'[]');}catch{}paintStamps(cleanStamps(saved,stampIds).length);return;
    }
    // worldReady supplies the existing stamp book without a new network client.
    if(!expected||!stampGame?.readTourStamps||!stampGame.net?.online||stampGame.net.hudIdentity?.().playerId!==expected)return;
    Promise.resolve().then(()=>stampGame.readTourStamps()).then(stamps=>{if(stampOwner===expected&&stampRevision===revision&&Array.isArray(stamps)&&stamps.length<=7)paintStamps(stamps.length);}).catch(()=>{});
  };
  on('worldReady',game=>{stampGame=game;restoreStamps();});
  fetch(new URL('../../content/tour/stamps.json',import.meta.url)).then(r=>r.ok?r.json():null).then(c=>{if(Array.isArray(c?.stamps)){stampIds=new Set(c.stamps.map(s=>s.id));if(stampOwner==='solo')restoreStamps();}}).catch(()=>{});
  window.addEventListener('hp3d:stamp-added',e=>{const total=e.detail?.total;if(Number.isInteger(total)&&total>=0&&total<=7){stampRevision++;paintStamps(total);}wake();});
  window.addEventListener('storage',e=>{if(e.key===SOLO_KEY)restoreStamps();});
  document.addEventListener('hp3d:phone-close',restoreStamps);
  document.addEventListener('hp:hud-objective',()=>{paintStampCount();hud.classList.remove('u3-pc-idle');wake();});
  const refresh=()=>{heading.textContent=tr('À, bạn muốn làm gì?','What would you like to do?');close.textContent=tr('Đóng menu','Close menu');for(const {b,vi,en} of actionButtons)b.lastElementChild.textContent=tr(vi,en);for(const {label,vi,en} of quick)label.textContent=tr(vi,en);horn.lastElementChild.textContent=tr('Còi','Horn');leaveRide.lastElementChild.textContent=tr('Xuống xe','Dismount');};refresh();onLangChange(refresh);
  let previousPlace='',previousMounted=false,walletOwner=null,walletAt=0,walletRevision=0,walletReading=false,turnObserved=false,previousLimit=null,wasSpeeding=false,limitTimer=0;
  // PUBFIX1: invalidate in-flight reads too; a pre-purchase response must not repaint the old balance.
  window.addEventListener('hp3d:balance-changed',e=>{if(e.detail?.account!==walletOwner)return;walletRevision++;walletAt=0;wake();});
  const clearLimitTimer=()=>{if(limitTimer){globalThis.clearTimeout?.(limitTimer);limitTimer=0;}};
  const hideLimit=()=>{setProp(limitBadge,'hidden',true);limitTimer=0;};
  return {update({weather:kind,clock,place,mounted,playerId,idle}){
    const turn=document.getElementById('map2Turn');
    if(turn&&!turnObserved){turnObserved=true;const decorate=()=>{if(turn.querySelector('.u3-icon'))return;const text=turn.textContent,glyph=icon(/Rẽ|Turn/.test(text)?'turn-right':'straight',{size:32});if(/Rẽ trái|Turn left/.test(text))glyph.style.transform='scaleX(-1)';turn.prepend(glyph);};new MutationObserver(decorate).observe(turn,{childList:true});decorate();}
    const launcher=document.getElementById('phoneLauncher'),oldIcon=launcher?.querySelector('svg');if(oldIcon&&!oldIcon.classList.contains('u3-icon'))oldIcon.replaceWith(icon('phone',{size:26}));const statusHost=document.getElementById('hud-top');if(launcher&&statusHost&&launcher.parentNode!==statusHost)statusHost.insertBefore(launcher,statusHost.firstChild);if(launcher)setAttr(launcher,'aria-keyshortcuts','P');
    teach(launcher,'P');teach(document.querySelector('#hud-map > .hud-toggle'),'M');teach(document.querySelector('#hud-bottom > .hud-toggle'),'T');
    if(document.body.dataset.hudLayout==='tablet')teach(document.getElementById('touchChatT'),'T');
    if(stampOwner!==playerId){stampOwner=playerId;paintStamps(null);restoreStamps();}
    if(walletOwner!==playerId){walletOwner=playerId;walletRevision++;walletAt=0;money.lastElementChild.textContent=tr('Ví & cửa hàng','Wallet & shop');money.ariaLabel=money.lastElementChild.textContent;}
    if(playerId==='solo'&&performance.now()>=walletAt){walletAt=performance.now()+1000;const balance=readSoloFunds().balance;if(Number.isSafeInteger(balance)&&balance>=0)paintBalance(balance);}
    if(playerId!=='solo'&&!walletReading&&performance.now()>=walletAt&&!document.hidden){const expected=playerId,revision=walletRevision;walletAt=performance.now()+60000;walletReading=true;Promise.resolve().then(readWallet).then(r=>{if(walletOwner===expected&&revision===walletRevision&&r?.ok&&Number.isSafeInteger(r.data?.balance))paintBalance(r.data.balance);}).catch(()=>{}).finally(()=>walletReading=false);}
    const label=place||tr('Hải Phòng','Hải Phòng'),mountedNow=!!mounted;
    if(label!==previousPlace||mountedNow!==previousMounted){if(previousPlace&&label!==previousPlace&&typeof toast==='function')toast(label,3000,{icon:'pin'});wake();idle=false;previousPlace=label;previousMounted=mountedNow;}
    ridingNow=mountedNow;setProp(rideHint,'hidden',!mountedNow||keyState.rideHintDone===true);
    const map=document.getElementById('hud-map');if(map){setProp(map,'title',label+' · M '+tr('Bản đồ','Map'));setAttr(map,'aria-label',map.title);}
    setText(placeLabel,label);
    setClass(hud,'u3-pc-idle',idle);setClass(hud,'u3-pc-mounted',mountedNow);
    const names={thunderstorm:['Giông','Storm'],fog:['Sương','Fog'],drizzle:['Mưa nhẹ','Drizzle'],showers:['Mưa','Rain'],cloudy:['Có mây','Cloudy'],overcast:['Âm u','Overcast'],cold:['Trời lạnh','Cool']};
    const pair=names[kind]|| (document.documentElement.dataset.theme==='night'?['Trời quang','Clear']:['Nắng','Sunny']);
    const glyph=kind==='thunderstorm'?'storm':kind==='fog'?'fog':['drizzle','showers'].includes(kind)?'rain':['cloudy','overcast','cold'].includes(kind)?'cloud':document.documentElement.dataset.theme==='night'?'moon-hud':'sun';
    const period=document.documentElement.dataset.theme==='night'?'moon-hud':'sun';if(daynight.dataset.glyph!==period){daynight.replaceChildren(icon(period,{size:18}));daynight.dataset.glyph=period;}
    if(weather.dataset.glyph!==glyph){weather.replaceChildren(icon(glyph,{size:18}),node('span',''));weather.dataset.glyph=glyph;}setText(weather.lastElementChild,tr(...pair));
    const time=document.getElementById('clock');if(time)setText(time,(clock||'').replace(/^[^0-9]*/,''));
    for(const element of [driving,rideBar,vehicleCard])setProp(element,'hidden',!mountedNow);setProp(bar,'hidden',mountedNow);
    setProp(horn,'hidden',mountedNow&&!mounted.land);
    if(mountedNow){
      const kmh=Math.round(Math.abs(mounted.vel||0)*3.6),limit=Math.round((mounted.speed||0)*3.6);
      setText(speed,String(kmh));setStyle(driving,'--u3-speed',String(Math.round(Math.max(0,Math.min(100,100*Math.abs(mounted.vel||0)/(mounted.speed||1)))*10)/10));
      const fuel=Number.isFinite(mounted.fuel)?Math.max(0,Math.min(100,mounted.fuel*100)):null;
      const durability=Number.isFinite(mounted.durability)?Math.max(0,Math.min(100,mounted.durability*100)):Number.isFinite(mounted.condition)?Math.max(0,Math.min(100,mounted.condition*100)):null;
      setStyle(driving,'--u3-fuel',String(fuel??0));setStyle(driving,'--u3-durability',String(durability??0));
      setProp(driving,'title',tr('Xăng: ','Fuel: ')+(fuel===null?'—':Math.round(fuel)+'%')+' · '+tr('Độ bền: ','Durability: ')+(durability===null?'—':Math.round(durability)+'%'));
      const names={motorbike:['Xe \u00e1y','Motorbike'],cyclo:['X\u00edch l\u00f4','Cyclo'],boat:['Thuy\u1ec1n','Boat'],bike:['Xe \u0111\u1ea1p','Bicycle'],car:['\u00d4 t\u00f4','Car']};setText(vehicle,tr(...(names[mounted.type]||['\u0050h\u01b0\u01a1ng ti\u1ec7n','Vehicle'])));if(vehicleCard.dataset.type!==mounted.type){vehicleCard.dataset.type=mounted.type;vehicleCard.replaceChildren(icon(mounted.type==='boat'?'boat':mounted.type==='bike'?'bike':'scooter',{size:24}),vehicle);}setText(cap,tr('\u0054\u1ed1i \u0111a ','Maximum ')+limit+' km/h');setProp(driving,'ariaLabel',tr('\u0054\u1ed1c \u0111\u1ed9 ','Speed ')+speed.textContent+' km/h');
      const speeding=kmh>limit;
      setClass(driving,'is-speeding',speeding);
      if(previousLimit!==limit){
        limitBadge.textContent=String(limit);limitBadge.hidden=false;clearLimitTimer();
        if(!speeding){const schedule=globalThis.setTimeout;if(typeof schedule==='function')limitTimer=schedule(hideLimit,3000);}
      } else if(speeding){
        setProp(limitBadge,'hidden',false);clearLimitTimer();
      } else if(wasSpeeding){
        clearLimitTimer();hideLimit();
      }
      previousLimit=limit;wasSpeeding=speeding;
    } else { clearLimitTimer();hideLimit();previousLimit=null;wasSpeeding=false; }
  }};
}

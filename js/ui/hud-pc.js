// Desktop perimeter chrome. All actions delegate to existing controls/phone apps.
import {icon} from '../ui3/icon.js';
import {lang,onLangChange} from '../i18n.js';
import {readSoloFunds} from '../interior/solo-shop.js';
import {cleanStamps,SOLO_KEY} from '../tour/progress.js';
import {pressJump,pressInteract,releaseKeys} from '../input.js';
import {registerModal} from '../ui.js';
import {on} from '../gamehooks.js';
const tr=(vi,en)=>lang==='en'?en:vi;
const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
export function initPCHUD(hud,{wake,openPhone,readWallet,isModalOpen=()=>false}) {
  const legacyPrompt=document.getElementById('prompt');
  if(legacyPrompt?.tagName==='DIV'){
    const prompt=node('button',legacyPrompt.className);prompt.id='prompt';prompt.type='button';prompt.setAttribute('aria-keyshortcuts','E');prompt.onclick=pressInteract;
    prompt.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter')e.stopPropagation();});legacyPrompt.replaceWith(prompt);
  }
  const location=node('div','u3-pc-location u3-glass'),placeLabel=node('span','');
  location.append(icon('pin',{size:16}),placeLabel);document.getElementById('hud-left-body').append(location);
  const weather=node('span','u3-pc-weather');document.getElementById('hud-top-body').append(weather);
  const money=node('button','u3-pc-money u3-glass');money.type='button';money.append(icon('coin',{size:20}),node('span','',tr('Ví & cửa hàng','Wallet & shop')));money.onclick=()=>openPhone('wallet');document.getElementById('hud-top-body').append(money);
  const bar=node('nav','u3-pc-quickbar u3-glass');bar.dataset.hud='';bar.ariaLabel=tr('Phím tắt','Quick actions');
  const menu=document.createElement('dialog');menu.id='hud-pc-menu';menu.className='u3-pc-menu';menu.ariaLabel=tr('Menu phố','City menu');
  const heading=node('h2','u3-title'),close=node('button','u3-button u3-button-quiet');close.type='button';
  menu.append(heading,close);document.body.append(menu);
  const actions=[
    ['wardrobe','Tủ đồ nhập vai','Roleplay wardrobe','btnWardrobe'],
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
  for(const [key,vi,en,action] of [['M','Bản đồ','Map',()=>openPhone('maps')],['P','Điện thoại','Phone',()=>openPhone()],['','Tủ đồ','Wardrobe',()=>document.getElementById('btnWardrobe')?.click()],['Esc','Menu','Menu',showMenu]]){
    const b=node('button','');b.type='button';if(key)b.setAttribute('aria-keyshortcuts',key==='Esc'?'Escape':key);const cap=node(key?'kbd':'span','',key);if(!key)cap.append(icon('wardrobe',{size:18}));const label=node('span','',tr(vi,en));b.append(cap,label);b.onclick=action;bar.append(b);quick.push({label,vi,en});
  }
  hud.append(bar);
  const rideBar=node('nav','u3-pc-ridebar u3-glass');rideBar.dataset.hud='';rideBar.ariaLabel=tr('Phím khi lái xe','Riding controls');rideBar.hidden=true;
  const horn=node('button',''),leaveRide=node('button','');horn.type=leaveRide.type='button';
  horn.setAttribute('aria-keyshortcuts','Space');leaveRide.setAttribute('aria-keyshortcuts','E');
  horn.append(node('kbd','','Space'),node('span','',tr('Còi','Horn')));horn.onclick=pressJump;
  leaveRide.append(node('kbd','','E'),node('span','',tr('Xuống xe','Dismount')));leaveRide.onclick=()=>document.getElementById('btnMoto')?.click();rideBar.append(horn,leaveRide);hud.append(rideBar);
  document.getElementById('hud-right').querySelector('button').onclick=()=>matchMedia('(min-width:901px) and (pointer:fine)').matches?showMenu():openPhone('settings');
  document.addEventListener('keydown',e=>{if(e.code!=='Escape'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||hud.classList.contains('hidden')||document.body.classList.contains('touch')||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
    // These consumers own Escape. Leave the event intact for their controller.
    if(menu.open||isModalOpen()||window.__cine?.active||document.body.matches('.interiorInside,.homeInside,.d4-photograph'))return;
    if(document.querySelector('dialog[open],#phone:not([hidden]),#map2:not([hidden]),#dialogue:not(.hidden),#infoPanel:not(.hidden),#helpModal:not(.hidden),#minigame:not(.hidden),#wheel:not(.hidden),#shareDlg:not(.hidden),#rpPanel:not(.hidden),.dot3q-book:not([hidden]),.dot3q-menu:not([hidden]),#chatBox.open,#supportLine:not(.hidden),.appearance-modal:not(.hidden)'))return;
    e.preventDefault();e.stopPropagation();showMenu();
  },true);
  // Native dialog handles Esc; restore the perimeter's last focus target.
  menu.addEventListener('close',()=>{if(!document.querySelector('#phone:not([hidden]),dialog[open]'))bar.lastElementChild.focus();wake();});
  const driving=node('section','u3-pc-driving u3-glass');driving.dataset.hud='';driving.hidden=true;
  const vehicle=node('div','u3-pc-vehicle'),speed=node('strong',''),unit=node('span','','km/h'),cap=node('small','u3-pc-speed-cap');driving.append(speed,unit,cap);hud.append(driving);
  const vehicleCard=node('section','u3-pc-vehicle-card u3-glass');vehicleCard.dataset.hud='';vehicleCard.hidden=true;vehicleCard.append(icon('scooter',{size:24}),vehicle);hud.append(vehicleCard);
  // Data visualization, copied from the approved driving artboard. All words
  // remain HTML; this arc measures actual speed relative to this vehicle's cap.
  const gauge=document.createElementNS('http://www.w3.org/2000/svg','svg');gauge.setAttribute('viewBox','0 0 176 176');gauge.setAttribute('aria-hidden','true');gauge.classList.add('u3-pc-speed-arc');
  for(const cls of ['rail','value']){const p=document.createElementNS(gauge.namespaceURI,'path');p.setAttribute('d','M37.1 138.9 A72 72 0 1 1 138.9 138.9');p.setAttribute('pathLength','100');p.setAttribute('class',cls);gauge.append(p);}driving.prepend(gauge);
  const steps=node('div','u3-pc-steps');steps.setAttribute('role','img');for(let i=0;i<7;i++)steps.append(node('span',''));document.querySelector('.hud-objective-open').append(steps);
  let stampOwner=null,stampIds=null,stampGame=null,stampRevision=0,stampTotal=null;
  const stampCount=node('span','u3-pc-stamp-count');
  const paintStampCount=()=>{const title=document.querySelector('.hud-objective-open strong');if(title&&stampCount.parentNode!==title)title.append(stampCount);stampCount.hidden=stampTotal===null;stampCount.textContent=stampTotal===null?'':` · ${stampTotal}/7`;};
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
  let previousPlace='',previousMounted=false,walletOwner=null,walletAt=0,walletRevision=0,walletReading=false,turnObserved=false;
  return {update({weather:kind,clock,place,mounted,playerId,idle}){
    const turn=document.getElementById('map2Turn');
    if(turn&&!turnObserved){turnObserved=true;const decorate=()=>{if(turn.querySelector('.u3-icon'))return;const text=turn.textContent,glyph=icon(/Rẽ|Turn/.test(text)?'turn-right':'straight',{size:32});if(/Rẽ trái|Turn left/.test(text))glyph.style.transform='scaleX(-1)';turn.prepend(glyph);};new MutationObserver(decorate).observe(turn,{childList:true});decorate();}
    const launcher=document.getElementById('phoneLauncher'),oldIcon=launcher?.querySelector('svg');if(oldIcon&&!oldIcon.classList.contains('u3-icon'))oldIcon.replaceWith(icon('phone',{size:26}));
    if(stampOwner!==playerId){stampOwner=playerId;paintStamps(null);restoreStamps();}
    if(walletOwner!==playerId){walletOwner=playerId;walletRevision++;walletAt=0;money.lastElementChild.textContent=tr('Ví & cửa hàng','Wallet & shop');money.ariaLabel=money.lastElementChild.textContent;}
    if(playerId==='solo'&&performance.now()>=walletAt){walletAt=performance.now()+1000;const balance=readSoloFunds().balance;if(Number.isSafeInteger(balance)&&balance>=0){money.lastElementChild.textContent=new Intl.NumberFormat('vi-VN').format(balance)+' đ';money.ariaLabel=tr('Ví: ','Wallet: ')+money.lastElementChild.textContent;}}
    if(playerId!=='solo'&&!walletReading&&performance.now()>=walletAt&&!document.hidden){const expected=playerId,revision=walletRevision;walletAt=performance.now()+60000;walletReading=true;Promise.resolve().then(readWallet).then(r=>{if(walletOwner===expected&&revision===walletRevision&&r?.ok&&Number.isSafeInteger(r.data?.balance)){money.lastElementChild.textContent=new Intl.NumberFormat('vi-VN').format(r.data.balance)+' đ';money.ariaLabel=tr('Ví: ','Wallet: ')+money.lastElementChild.textContent;}}).catch(()=>{}).finally(()=>walletReading=false);}
    const label=place||tr('Hải Phòng','Hải Phòng'),mountedNow=!!mounted;
    if(label!==previousPlace||mountedNow!==previousMounted){wake();idle=false;previousPlace=label;previousMounted=mountedNow;}
    placeLabel.textContent=label;
    hud.classList.toggle('u3-pc-idle',idle);hud.classList.toggle('u3-pc-mounted',mountedNow);
    const names={thunderstorm:['Giông','Storm'],fog:['Sương','Fog'],drizzle:['Mưa nhẹ','Drizzle'],showers:['Mưa','Rain'],cloudy:['Có mây','Cloudy'],overcast:['Âm u','Overcast'],cold:['Trời lạnh','Cool']};
    const pair=names[kind]|| (document.documentElement.dataset.theme==='night'?['Trời quang','Clear']:['Nắng','Sunny']);
    const glyph=kind==='thunderstorm'?'storm':kind==='fog'?'fog':['drizzle','showers'].includes(kind)?'rain':['cloudy','overcast','cold'].includes(kind)?'cloud':document.documentElement.dataset.theme==='night'?'moon-hud':'sun';
    if(weather.dataset.glyph!==glyph){weather.replaceChildren(icon(glyph,{size:18}),node('span',''));weather.dataset.glyph=glyph;}weather.lastElementChild.textContent=tr(...pair);
    const time=document.getElementById('clock');if(time)time.textContent=(clock||'').replace(/^[^0-9]*/,'');
    driving.hidden=rideBar.hidden=vehicleCard.hidden=!mountedNow;bar.hidden=mountedNow;
    horn.hidden=mountedNow&&!mounted.land;
    if(mountedNow){speed.textContent=String(Math.round(Math.abs(mounted.vel||0)*3.6));driving.style.setProperty('--u3-speed',String(Math.max(0,Math.min(100,100*Math.abs(mounted.vel||0)/(mounted.speed||1)))));const names={motorbike:['Xe máy','Motorbike'],cyclo:['Xích lô','Cyclo'],boat:['Thuyền','Boat'],bike:['Xe đạp','Bicycle'],car:['Ô tô','Car']};vehicle.textContent=tr(...(names[mounted.type]||['Phương tiện','Vehicle']));if(vehicleCard.dataset.type!==mounted.type){vehicleCard.dataset.type=mounted.type;vehicleCard.replaceChildren(icon(mounted.type==='boat'?'boat':mounted.type==='bike'?'bike':'scooter',{size:24}),vehicle);}cap.textContent=tr('Tối đa ','Maximum ')+Math.round((mounted.speed||0)*3.6)+' km/h';driving.ariaLabel=tr('Tốc độ ','Speed ')+speed.textContent+' km/h';}
  }};
}

// Desktop perimeter chrome. All actions delegate to existing controls/phone apps.
import {icon} from '../ui3/icon.js';
import {lang,onLangChange} from '../i18n.js';
const tr=(vi,en)=>lang==='en'?en:vi;
const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
export function initPCHUD(hud,{wake,openPhone,readWallet}) {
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
  function showMenu(){for(const {b,action} of actionButtons){const target=typeof action==='string'?document.getElementById(action):null;b.hidden=typeof action==='string'&&(!target||target.hidden||target.classList.contains('hidden'));}menu.showModal();close.focus();}
  close.onclick=()=>menu.close();menu.addEventListener('click',e=>{if(e.target===menu){const r=menu.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close();}});
  const quick=[];
  for(const [key,vi,en,action] of [['M','Bản đồ','Map',()=>openPhone('maps')],['P','Điện thoại','Phone',()=>openPhone()],['','Tủ đồ','Wardrobe',()=>document.getElementById('btnWardrobe')?.click()],['Esc','Menu','Menu',showMenu]]){
    const b=node('button','');b.type='button';const cap=node('kbd','',key);if(!key)cap.append(icon('wardrobe',{size:18}));const label=node('span','',tr(vi,en));b.append(cap,label);b.onclick=action;bar.append(b);quick.push({label,vi,en});
  }
  hud.append(bar);
  document.getElementById('hud-right').querySelector('button').onclick=()=>matchMedia('(min-width:901px) and (pointer:fine)').matches?showMenu():openPhone('settings');
  document.addEventListener('keydown',e=>{if(e.code!=='Escape'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||hud.classList.contains('hidden')||document.body.classList.contains('touch')||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
    if(menu.open)return;
    if(document.querySelector('dialog[open],#phone:not([hidden]),#map2:not([hidden]),#dialogue:not(.hidden),#infoPanel:not(.hidden),#helpModal:not(.hidden),#minigame:not(.hidden),.dot3q-book:not(.hidden),.appearance-modal:not(.hidden)'))return;
    e.preventDefault();e.stopImmediatePropagation();showMenu();
  },true);
  // Native dialog handles Esc; restore the perimeter's last focus target.
  menu.addEventListener('close',()=>{if(!document.querySelector('#phone:not([hidden]),dialog[open]'))bar.lastElementChild.focus();wake();});
  const driving=node('section','u3-pc-driving u3-glass');driving.dataset.hud='';driving.hidden=true;
  const vehicle=node('div','u3-pc-vehicle'),speed=node('strong',''),unit=node('span','','km/h'),leave=node('button','u3-button u3-button-secondary');leave.type='button';leave.append(icon('scooter',{size:20}),node('span','',tr('Xuống xe','Dismount')));leave.onclick=()=>document.getElementById('btnMoto')?.click();driving.append(vehicle,speed,unit,leave);hud.append(driving);
  // Data visualization, copied from the approved driving artboard. All words
  // remain HTML; this arc measures actual speed relative to this vehicle's cap.
  const gauge=document.createElementNS('http://www.w3.org/2000/svg','svg');gauge.setAttribute('viewBox','0 0 176 176');gauge.setAttribute('aria-hidden','true');gauge.classList.add('u3-pc-speed-arc');
  for(const cls of ['rail','value']){const p=document.createElementNS(gauge.namespaceURI,'path');p.setAttribute('d','M37.1 138.9 A72 72 0 1 1 138.9 138.9');p.setAttribute('pathLength','100');p.setAttribute('class',cls);gauge.append(p);}driving.prepend(gauge);
  const steps=node('div','u3-pc-steps');steps.ariaHidden='true';for(let i=0;i<7;i++)steps.append(node('span',''));document.querySelector('.hud-objective-open').append(steps);
  window.addEventListener('hp3d:stamp-added',e=>{const total=e.detail?.total;if(Number.isInteger(total))for(let i=0;i<7;i++)steps.children[i].classList.toggle('is-done',i<total);wake();});
  document.addEventListener('hp:hud-objective',()=>{hud.classList.remove('u3-pc-idle');wake();});
  const refresh=()=>{heading.textContent=tr('À, bạn muốn làm gì?','What would you like to do?');close.textContent=tr('Đóng menu','Close menu');for(const {b,vi,en} of actionButtons)b.lastElementChild.textContent=tr(vi,en);for(const {label,vi,en} of quick)label.textContent=tr(vi,en);};refresh();onLangChange(refresh);
  let previousPlace='',previousMounted=false,walletOwner=null,walletAt=0,walletReading=false,turnObserved=false;
  return {update({weather:kind,clock,place,mounted,playerId,idle}){
    const turn=document.getElementById('map2Turn');
    if(turn&&!turnObserved){turnObserved=true;const decorate=()=>{if(turn.querySelector('.u3-icon'))return;const text=turn.textContent,glyph=icon(/Rẽ|Turn/.test(text)?'turn-right':'straight',{size:32});if(/Rẽ trái|Turn left/.test(text))glyph.style.transform='scaleX(-1)';turn.prepend(glyph);};new MutationObserver(decorate).observe(turn,{childList:true});decorate();}
    const launcher=document.getElementById('phoneLauncher'),oldIcon=launcher?.querySelector('svg');if(oldIcon&&!oldIcon.classList.contains('u3-icon'))oldIcon.replaceWith(icon('phone',{size:26}));
    if(walletOwner!==playerId){walletOwner=playerId;walletAt=0;money.lastElementChild.textContent=tr('Ví & cửa hàng','Wallet & shop');}
    if(playerId!=='solo'&&!walletReading&&performance.now()>=walletAt&&!document.hidden){const expected=playerId;walletAt=performance.now()+15000;walletReading=true;Promise.resolve().then(readWallet).then(r=>{if(walletOwner===expected&&r?.ok&&Number.isSafeInteger(r.data?.balance)){money.lastElementChild.textContent=new Intl.NumberFormat('vi-VN').format(r.data.balance)+' đ';money.ariaLabel=tr('Ví: ','Wallet: ')+money.lastElementChild.textContent;}}).catch(()=>{}).finally(()=>walletReading=false);}
    const label=place||tr('Hải Phòng','Hải Phòng'),mountedNow=!!mounted;
    if(label!==previousPlace||mountedNow!==previousMounted){wake();idle=false;previousPlace=label;previousMounted=mountedNow;}
    placeLabel.textContent=label;
    hud.classList.toggle('u3-pc-idle',idle);hud.classList.toggle('u3-pc-mounted',mountedNow);
    const names={thunderstorm:['Giông','Storm'],fog:['Sương','Fog'],drizzle:['Mưa nhẹ','Drizzle'],showers:['Mưa','Rain'],cloudy:['Có mây','Cloudy'],overcast:['Âm u','Overcast'],cold:['Trời lạnh','Cool']};
    const pair=names[kind]|| (document.documentElement.dataset.theme==='night'?['Trời quang','Clear']:['Nắng','Sunny']);
    const glyph=kind==='thunderstorm'?'storm':kind==='fog'?'fog':['drizzle','showers'].includes(kind)?'rain':['cloudy','overcast','cold'].includes(kind)?'cloud':document.documentElement.dataset.theme==='night'?'moon-hud':'sun';
    if(weather.dataset.glyph!==glyph){weather.replaceChildren(icon(glyph,{size:18}),node('span',''));weather.dataset.glyph=glyph;}weather.lastElementChild.textContent=tr(...pair);
    const time=document.getElementById('clock');if(time)time.textContent=(clock||'').replace(/^[^0-9]*/,'');
    driving.hidden=!mountedNow;if(mountedNow){speed.textContent=String(Math.round(Math.abs(mounted.vel||0)*3.6));driving.style.setProperty('--u3-speed',String(Math.max(0,Math.min(100,100*Math.abs(mounted.vel||0)/(mounted.speed||1)))));vehicle.textContent=tr('Đang lái xe','Driving');driving.ariaLabel=tr('Tốc độ ','Speed ')+speed.textContent+' km/h';}
  }};
}

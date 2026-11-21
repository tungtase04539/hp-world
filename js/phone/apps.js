import { mountQuests } from './quests.js';
import { registerPhoneApp } from './registry.js';
import { installPostcard } from '../ui/tour-postcard.js';
import {drawBase} from '../map2/render.js';
import { mountMap, closeMap, setDestination, getMapInfo } from '../map2/index.js';
import { NPC_DATA } from '../npcs.js';
import { LANDMARKS } from '../landmarks.js';
import { quests } from '../quests.js';
import { cdeImage } from '../ui/cde_art.js';
import { callNearbyMoto } from './moto.js';
import { loadTimeMode, saveTimeMode } from '../game_time.js';
import {experienceSpots,experienceTried,experienceOptions,setExperienceOption} from '../discover.js';
import {audioSettings,setDucking} from '../audio.js';
import {registerFriends} from './friends.js';
import {getCallHistory,rememberCall,configurePhoneCalls} from './call-history.js';
import { mountSettings, unmountSettings, restoreDisplay } from './settings4.js';
import { mountGuide, createCameraLauncher } from './system4.js';
import { registerPhoneWardrobe } from './wardrobe.js';

import {resolveIconName as icon} from '../ui3/icon.js';
const add = (host, tag, text, cls) => { const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;host.append(e);return e; };
const button = (host,text,fn) => { const e=add(host,'button',text,'phoneAction');e.type='button';e.onclick=fn;return e; };
const name = (obj,lang) => obj?.[lang]||obj?.vi||'';
function mapDestination(params){
  const landmark=LANDMARKS.find(p=>p.id===params?.landmarkId);
  if(landmark)setDestination({...landmark,label:name(landmark.name,document.documentElement.lang)});
  else if(params?.destination)setDestination(params.destination);
}
const tr = (ctx,vi,en) => ctx.lang==='en' ? en : vi;

let stopSettingsMic=()=>{};
function settingsApp(host,ctx) {
  const mix=audioSettings();
  host.replaceChildren();add(host,'h2',ctx.lang==='en'?'Phone settings':'Cài đặt điện thoại');
  if(mix){
    add(host,'h3',tr(ctx,'Âm thanh','Audio'));
    for(const [key,vi,en] of [['master','Tổng','Master'],['music','Nhạc','Music'],['sfx','Hiệu ứng','Effects'],['voice','Giọng','Voice'],['ambience','Môi trường','Environment'],['muted','Tắt tiếng','Mute']]){
      const row=add(host,'label',tr(ctx,vi,en),'pc-field'),input=add(row,'input');input.dataset.audio=key;
      input.type=key==='muted'?'checkbox':'range';
      if(key==='muted')input.checked=mix[key];else{input.min=0;input.max=1;input.step=.05;input.value=mix[key];}
      input.oninput=()=>audioSettings({[key]:key==='muted'?input.checked:+input.value});
    }
  }
  const timeLabel=add(host,'label',ctx.lang==='en'?'Time mode / Chế độ giờ':'Chế độ giờ / Time mode','pc-field');
  const timeSelect=add(timeLabel,'select',null,'pc-input');
  for(const [value,vi,en] of [['vietnam','Giờ Việt Nam','Vietnam time'],['fast','Giờ game tăng tốc','Fast game time']]){
    const option=add(timeSelect,'option',ctx.lang==='en'?en:vi);option.value=value;
  }
  timeSelect.value=loadTimeMode();
  timeSelect.onchange=()=>saveTimeMode(timeSelect.value);
  add(host,'p',ctx.lang==='en'?'Online quest times always follow Vietnam time.':'Giờ nhiệm vụ trực tuyến luôn theo giờ Việt Nam.','phoneMuted');
  button(host,ctx.lang==='en'?'Graphics settings':'Mở cài đặt đồ hoạ',()=>document.getElementById('settingsDialog')?.showModal());
  const coachLabel=add(host,'label',ctx.lang==='en'?'Tutorial hints':'Chỉ dẫn nhập môn','pc-field');
  const coachToggle=add(coachLabel,'input');coachToggle.type='checkbox';coachToggle.dataset.coach='settings.coach';coachToggle.checked=ctx.game?.coach?.enabled!==false;coachToggle.onchange=()=>ctx.game?.coach?.setEnabled(coachToggle.checked);
  for(const [key,vi,en] of [['signs','Biển Trải nghiệm trong phố','Experience signs in the city'],['toasts','Gợi ý Trải nghiệm gần bạn','Nearby experience tips']]){const row=add(host,'label',tr(ctx,vi,en),'pc-field pc-switch');const input=add(row,'input');input.type='checkbox';input.checked=experienceOptions()[key];input.onchange=()=>setExperienceOption(key,input.checked);}
  button(host,ctx.lang==='en'?'New resident guide · controls':'Cẩm nang cư dân mới · điều khiển',()=>ctx.openApp('guide',{section:'controls'}));
  add(host,'p','P: Home · M: Map · Esc: Back','phoneMuted');
  const mic=button(host,ctx.lang==='en'?'Hold to test mic':'Giữ để thử mic',()=>{});
  const status=add(host,'p',ctx.lang==='en'?'Local mic test; audio is not sent.':'Chỉ thử tại máy; âm thanh không được gửi.','phoneMuted');
  let held=false,stream;
  stopSettingsMic=()=>{held=false;stream?.getTracks().forEach(t=>t.stop());stream=null;setDucking(false,'mic-test');mic.removeAttribute('aria-pressed');};
  mic.onpointerdown=async e=>{e.preventDefault();held=true;try{mic.setPointerCapture(e.pointerId);stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!held){stopSettingsMic();return;}setDucking(true,'mic-test');mic.setAttribute('aria-pressed','true');status.textContent=ctx.lang==='en'?'Mic active (local only)':'Mic đang mở (chỉ tại máy)';}catch{stopSettingsMic();status.textContent=ctx.lang==='en'?'Microphone unavailable':'Không mở được mic';}};
  for(const event of ['pointerup','pointercancel','lostpointercapture'])mic.addEventListener(event,stopSettingsMic);
}
function knownNPCs(game) {
  let seen=[];try{seen=JSON.parse(localStorage.getItem('hp3d.phone.met.v1')||'[]');}catch{}
  return [...NPC_DATA,...(game?.questEntries||[])].filter(n=>seen.includes(n.id));
}
function entries(game,solo,onlineFriends=[],lang='vi') {
  const npcs=knownNPCs(game).map(n=>({id:n.id,label:name(n.name,document.documentElement.lang),x:n.x,z:n.z,kind:'npc',data:n}));
  const friends=solo?[]:onlineFriends.map(f=>({id:f.fno,label:f.displayName||`${lang==='en'?'Player':'Bạn'} ${f.fno}`,kind:'player',data:f}));
  const club=solo?[]:(game?.club?.members?.()||[]).map(f=>({id:f.id,label:f.name,kind:'club',data:f}));
  return {npcs,friends,club};
}
function taskHint(game,lang='vi') {
  const en=lang==='en';
  const q3=game?.questPhoneData?.();const active=(q3?.catalog||[]).find(q=>(q3.progress||[]).some(p=>p.questId===q.id&&p.status==='active'));
  if(active)return en?`You’re working on ${name(active.title,lang)||active.id}. Check your notebook to see where to go next.`:`Việc ${name(active.title,lang)||active.id} đang chờ đấy. Mở sổ tay xem điểm đến nhá.`;
  if(quests.flowers<quests.FLOWER_GOAL)return en?'Fallen flamboyant flowers are scattered around the square. Pick up a few more.':'Quanh quảng trường có hoa phượng rơi đấy. Nhặt thêm mấy bông nhá.';
  if(!quests.food)return en?'Hungry? Try a nearby food stall.':'Ăn gì chưa? Ghé một hàng ăn gần đây thử xem.';
  if(quests.discovered.size<quests.LANDMARK_GOAL)return en?'Open the map to find more landmarks around town.':'Mở bản đồ tìm thêm địa danh nhé, quanh phố còn nhiều chỗ hay.';
  return en?'All done for today. Take a stroll around town.':'Hôm nay xong hết việc rồi. Đi dạo một vòng cho thoáng nhá.';
}
function callScreen(host,ctx,who) {
  if(who.kind!=='npc' && ctx.net?.voice) {
    host.replaceChildren();add(host,'h2',who.label||tr(ctx,'Cuộc gọi','Call'));
    const status=add(host,'p','','phoneMuted'),voice=ctx.net.voice;
    const update=()=>{const s=voice.snapshot();status.textContent=s.error?tr(ctx,'Cuộc gọi gặp lỗi. Thử lại nhé.','The call ran into a problem. Try again.'):s.call?.action?tr(ctx,'Đang xử lý cuộc gọi…','Connecting the call…'):(s.policy.calls?tr(ctx,'Chưa có cuộc gọi đang mở.','No active call.'):tr(ctx,'Máy chủ chưa cấp quyền gọi thoại.','Voice calls are unavailable on this server.'));};
    if(who.kind==='player')voice.call(who.id).then(update).catch(()=>{status.textContent=tr(ctx,'Không gọi được.','Could not place the call.');});
    else status.textContent=tr(ctx,'Thêm thành viên Hội vào Bạn bè để gọi riêng.','Add this Club member as a friend to call them privately.');
    button(host,tr(ctx,'Nghe','Answer'),()=>voice.answer());button(host,tr(ctx,'Kết thúc','End call'),()=>voice.hangup());
    const timer=setInterval(()=>{if(!status.isConnected){clearInterval(timer);return;}update();},500);
    return;
  }
  host.replaceChildren();add(host,'h2',who.label||tr(ctx,'Cuộc gọi','Call'));const status=add(host,'p',tr(ctx,'Đang đổ chuông…','Ringing…'),'phoneMuted');
  if(ctx.solo)button(host,tr(ctx,'‹ Danh bạ','‹ Contacts'),()=>contacts(host,ctx));
  const row=add(host,'div',null,'phoneRow');let ended=false;
  const end=(reason)=>{if(ended)return;ended=true;status.textContent=reason;rememberCall(who,reason,new Date().toLocaleTimeString(ctx.lang==='en'?'en-GB':'vi-VN'));};
  if(who.busy){end(tr(ctx,'Máy bận','Busy'));return;}
  button(row,tr(ctx,'Từ chối','Decline'),()=>end(tr(ctx,'Đã từ chối','Declined')));
  button(row,tr(ctx,'Nghe','Answer'),()=>{if(who.kind==='npc'){status.textContent=tr(ctx,'Đã kết nối','Connected');button(row,tr(ctx,'Kết thúc','End call'),()=>end(tr(ctx,'Đã kết thúc','Call ended')));}else end(tr(ctx,'Máy chủ này chưa hỗ trợ gọi thoại.','This server does not yet support voice calls.'));});
  setTimeout(()=>{if(!ended&&status.isConnected){if(who.kind==='npc')status.textContent=tr(ctx,'Đã kết nối','Connected');else end(tr(ctx,'Máy chủ này chưa hỗ trợ gọi thoại.','This server does not yet support voice calls.'));}},1100);
  setTimeout(()=>{if(!ended&&status.isConnected)end(tr(ctx,'Cuộc gọi nhỡ','Missed call'));},30000);
}
function contacts(host,ctx,onlineFriends=null) {
  host.replaceChildren();const groups=entries(ctx.game,ctx.solo,onlineFriends||[],ctx.lang);
  if(!ctx.solo&&onlineFriends===null&&typeof ctx.game?.net?.social?.http?.friends==='function')ctx.game.net.social.http.friends().then(r=>{if(host.isConnected&&r?.ok)contacts(host,ctx,r.friends||[]);}).catch(()=>{});
  for(const [key,titleVi,titleEn] of [['friends','Bạn bè','Friends'],['club','Hội','Club'],['npcs','Người đã gặp','People met']]) {
    if(ctx.solo&&key!=='npcs')continue;
    add(host,'h2',tr(ctx,titleVi,titleEn));const people=groups[key];if(!people.length)add(host,'p',key==='npcs'?tr(ctx,'Trò chuyện với ai trong phố, người ấy sẽ có tên ở đây.','People you talk to around town will appear here.'):tr(ctx,'Chưa có liên hệ.','No contacts yet.'),'phoneMuted');
    for(const person of people){const card=add(host,'article',null,'phoneCard');if(person.kind==='npc'){const portrait=cdeImage('portrait',person.id);if(portrait)card.append(portrait);}add(card,'strong',person.label);if(person.kind==='player'&&typeof person.data.online==='boolean')add(card,'small',person.data.online?tr(ctx,'Đang online','Online'):tr(ctx,'Ngoại tuyến','Offline'),'phoneMuted');const actions=add(card,'div',null,'phoneRow');button(actions,tr(ctx,'Gọi','Call'),()=>{ctx.game?.resident?.signal('call:'+person.id);return ctx.solo?(ctx.openCall?ctx.openCall(person):callScreen(host,ctx,person)):ctx.openApp('calls',{who:person});}).dataset.coach='contact.'+person.id+'.call';if(!ctx.solo)button(actions,tr(ctx,'Nhắn','Message'),()=>ctx.openApp('messages',{who:person}));if(Number.isFinite(person.x))button(actions,tr(ctx,'Chỉ đường','Directions'),()=>{setDestination({...person,label:person.label});ctx.openApp('maps');});
      if(person.kind!=='npc'&&!ctx.solo){
        const target=person.kind==='player'?{friendNo:person.id}:{target:person.id};
        button(actions,tr(ctx,'Ghé nhà','Visit home'),()=>ctx.game.home?.enter(target));
        button(actions,tr(ctx,'Mời tới nhà','Invite home'),async()=>{const r=await ctx.net.home('/edit',{action:'invite',...target,requestId:crypto.randomUUID()});ctx.notify({app:'home',title:r.ok?tr(ctx,'Đã mời. Vào nhà và nhắn bạn bấm Ghé nhà.','Invitation sent. Enter your home and ask your friend to tap Visit home.'):tr(ctx,'Chưa mời được: ','Could not invite: ')+r.error});});
      }
      if(person.id==='tour_lam')button(actions,tr(ctx,'Gọi xe','Call a ride'),()=>{if(ctx.game?.tourQuest==='story.5.3'){window.dispatchEvent(new CustomEvent('hp3d:contact:ride',{detail:{npcId:'tour_lam'}}));ctx.close();}else callNearbyMoto(ctx);});
      if(person.kind==='npc'){button(actions,tr(ctx,'Hỏi việc','Ask about tasks'),()=>ctx.notify({app:'quests',title:taskHint(ctx.game,ctx.lang)}));if(/xe ôm/i.test(person.data.name?.vi||''))button(actions,tr(ctx,'Gọi xe ôm','Call a motorbike taxi'),()=>callNearbyMoto(ctx));}
    }
    if(key==='npcs')button(host,tr(ctx,'Gọi xe máy gần đây','Call a nearby motorbike'),()=>callNearbyMoto(ctx)).dataset.coach='contact.moto';
  }
}
let disposeQuests=()=>{},questsHost,questsContext;
function questsApp(host,ctx,params){disposeQuests();questsHost=host;questsContext=ctx;disposeQuests=mountQuests(host,ctx,params);}
export function installPhoneApps(v2) {
  // A second, explicit enabled install adds only declarations; legacy setup runs once.
  if(v2){
    if(!v2.getV2Enabled())return Promise.resolve();
    return import('./v2_apps.js').then(({V2_APPS})=>{
      if(!v2.getV2Enabled())return;
      for(const [index,app] of V2_APPS.entries()){
        let generation=0,dispose=()=>{};
        const pending=(host,ctx)=>{host.replaceChildren();add(host,'h2',name({vi:'Sắp mở',en:'Coming soon'},ctx.lang));add(host,'p',ctx.lang==='en'?'This feature opens soon.':'Tính năng này sẽ mở sớm.','phoneMuted');};
        registerPhoneApp({id:app.id,title:app.title,icon:icon(app.icon),accent:app.accent,order:100+index,solo:app.soloOk,
          mount(host,ctx,params){
            const epoch=++generation;dispose();dispose=()=>{};pending(host,ctx);
            if(!v2.getV2Enabled())return;
            import(new URL('../../'+app.module,import.meta.url).href).then(module=>{
              if(epoch!==generation||!v2.getV2Enabled())return;
              const mount=module.mount??module.default;
              if(typeof mount==='function'){host.replaceChildren();const cleanup=mount(host,ctx,params);if(typeof cleanup==='function')dispose=cleanup;}
            }).catch(()=>{if(epoch===generation&&v2.getV2Enabled())pending(host,ctx);});
          },unmount(){generation++;dispose();dispose=()=>{};}});
      }
    });
  }
  let postcardGame;
  installPostcard(() => postcardGame?.net?.status?.().account || '', () => postcardGame);
  restoreDisplay();
  registerPhoneWardrobe(registerPhoneApp);
  const cameraLauncher=createCameraLauncher();
  registerPhoneApp({id:'photo',title:{vi:'Máy ảnh',en:'Camera'},icon:icon('camera'),order:10,solo:true,mount(host,ctx,params){postcardGame=ctx.game;cameraLauncher(host,ctx,params);}});
  registerPhoneApp({id:'guide',title:{vi:'Cẩm nang',en:'Guide'},icon:icon('guide'),order:0,solo:true,mount:mountGuide});
  registerPhoneApp({id:'maps',title:{vi:'Bản đồ',en:'Map'},icon:icon('map'),order:1,solo:true,
    preview(canvas){
      const {position}=getMapInfo();
      drawBase(canvas.getContext('2d'),canvas.width,canvas.height,position.x,position.z,340,Math.PI,true,'clean',document.documentElement.dataset.theme==='night');
    },
    mount(host,ctx,params){
    mountMap(host,ctx);
    // C1 opens moving map at Nửa/Hẹp. Keep the existing map body and controls,
    // but start its secondary place sheet collapsed so the city remains legible.
    if(host.closest('#phone')?.dataset.detent==='half'){
      const sheet=host.querySelector('#map2Sheet'),handle=host.querySelector('#map2SheetHandle');
      sheet?.classList.remove('expanded');handle?.setAttribute('aria-expanded','false');
    }
    for(const [id,vi,en] of [['map2Go','Chỉ đường','Directions'],['map2Ride','Gọi xe ôm','Call a motorbike']])host.querySelector('#'+id)?.setAttribute('aria-label',tr(ctx,vi,en));
    mapDestination(params);
    host.querySelector('.phoneMapPlaces')?.remove();
    const places=ctx.game?.interior?.places||[],options=host.querySelector('#map2Options');
    if(places.length&&options){
      const group=add(options,'div',null,'phoneMapPlaces');
      add(group,'h2',tr(ctx,'Địa điểm vào được','Places you can enter'));
      const select=add(group,'select',null,'pc-input');select.setAttribute('aria-label',tr(ctx,'Địa điểm vào được','Places you can enter'));
      for(const p of places){const option=add(select,'option',p.label+' · '+p.id);option.value=p.id;}
      button(group,tr(ctx,'Chỉ đường','Directions'),()=>{const p=places.find(p=>p.id===select.value);if(p)setDestination({...p,label:p.label});});
    }
  },onParams:mapDestination,unmount(){closeMap();}});
  configurePhoneCalls(callScreen);
  registerFriends(registerPhoneApp,{entries,taskHint,callNearbyMoto,setDestination,callScreen});
  registerPhoneApp({id:'contacts',title:{vi:'Danh bạ',en:'Contacts'},icon:icon('user'),order:2,solo:true,mount:contacts,preview:(host,ctx)=>contacts(host,{...ctx,openApp:ctx.open,openCall:who=>ctx.open('contacts',{who,call:true})})});
  registerPhoneApp({id:'community',title:{vi:'Chơi cùng bạn',en:'Play together'},icon:icon('chat-pair'),order:3,solo:false,mount(host,ctx){
    host.replaceChildren();add(host,'h2',tr(ctx,'Chơi cùng bạn','Play together'));
    for(const [selector,vi,en] of [['.pc-platform-launch','Nhóm, thư & tin mới','Party, mail & news'],['#voiceToggle','Trò chuyện bằng giọng nói','Voice chat']]){
      const target=document.querySelector(selector);if(target)button(host,tr(ctx,vi,en),()=>{ctx.close();target.click();});
    }
  }});
  registerPhoneApp({id:'calls',title:{vi:'Gọi',en:'Calls'},icon:icon('call'),order:3,solo:false,mount(host,ctx,params){if(params?.who){callScreen(host,ctx,params.who);return;}host.replaceChildren();add(host,'h2',tr(ctx,'Lịch sử cuộc gọi','Call history'));if(!getCallHistory().length)add(host,'p',tr(ctx,'Chưa có cuộc gọi.','No calls yet.'),'phoneMuted');for(const item of getCallHistory())add(host,'article',`${item.who} · ${item.reason} · ${item.at}`,'phoneCard');}});
  registerPhoneApp({id:'quests',unified:true,title:{vi:'Nhiệm vụ & sổ tay',en:'Quests & notebook'},icon:icon('quest'),order:4,solo:true,mount:questsApp,onParams(params){if(params?.story)document.dispatchEvent(new Event('hp:hud-story-open'));if(questsHost)questsApp(questsHost,questsContext,params);},unmount(){disposeQuests();disposeQuests=()=>{};questsHost=questsContext=null;document.getElementById('story3-panel')&&document.dispatchEvent(new Event('hp:hud-story-close'));}});
  registerPhoneApp({id:'settings',title:{vi:'Cài đặt',en:'Settings'},icon:icon('settings'),order:5,solo:true,mount:mountSettings,unmount:unmountSettings});
  for(const [id,vi,en,ico,order] of [['wallet','Ví & cửa hàng','Wallet & shop','wallet',7],['club','Hội','Club','club',8]])registerPhoneApp({id,title:{vi,en},icon:icon(ico),order,solo:false,mount(host,ctx){host.replaceChildren();add(host,'h2',tr(ctx,'Sắp mở','Coming soon'));add(host,'p',tr(ctx,'Tính năng sẽ có sau khi kết nối.','Available after you connect.'),'phoneMuted');}});
}

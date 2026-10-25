import { registerPhoneApp } from './registry.js';
import { mountMap, closeMap, setDestination } from '../map2/index.js';
import { NPC_DATA } from '../npcs.js';
import { LANDMARKS } from '../landmarks.js';
import { quests } from '../quests.js';
import { cdeImage } from '../ui/cde_art.js';
import { callNearbyMoto } from './moto.js';
import { loadTimeMode, saveTimeMode } from '../game_time.js';

const icon = id => `assets/uikit/icons/${id}.svg`;
const add = (host, tag, text, cls) => { const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;host.append(e);return e; };
const button = (host,text,fn) => { const e=add(host,'button',text,'phoneAction');e.type='button';e.onclick=fn;return e; };
const name = (obj,lang) => obj?.[lang]||obj?.vi||'';
let callHistory=[];
let stopSettingsMic=()=>{};
function settingsApp(host,ctx) {
  host.replaceChildren();add(host,'h2',ctx.lang==='en'?'Phone settings':'Cài đặt điện thoại');
  const timeLabel=add(host,'label',ctx.lang==='en'?'Time mode / Chế độ giờ':'Chế độ giờ / Time mode','pc-field');
  const timeSelect=add(timeLabel,'select',null,'pc-input');
  for(const [value,vi,en] of [['vietnam','Giờ Việt Nam','Vietnam time'],['fast','Giờ game tăng tốc','Fast game time']]){
    const option=add(timeSelect,'option',ctx.lang==='en'?en:vi);option.value=value;
  }
  timeSelect.value=loadTimeMode();
  timeSelect.onchange=()=>saveTimeMode(timeSelect.value);
  add(host,'p',ctx.lang==='en'?'Online quest times always follow Vietnam time.':'Giờ nhiệm vụ trực tuyến luôn theo giờ Việt Nam.','phoneMuted');
  button(host,ctx.lang==='en'?'Graphics settings':'Mở cài đặt đồ hoạ',()=>document.getElementById('settingsDialog')?.showModal());
  button(host,ctx.lang==='en'?'New resident guide · controls':'Cẩm nang cư dân mới · điều khiển',()=>ctx.openApp('guide',{section:'controls'}));
  add(host,'p','P: Home · M: Map · Esc: Back','phoneMuted');
  const mic=button(host,ctx.lang==='en'?'Hold to test mic':'Giữ để thử mic',()=>{});
  const status=add(host,'p',ctx.lang==='en'?'Local mic test; audio is not sent.':'Chỉ thử tại máy; âm thanh không được gửi.','phoneMuted');
  let held=false,stream;
  stopSettingsMic=()=>{held=false;stream?.getTracks().forEach(t=>t.stop());stream=null;mic.removeAttribute('aria-pressed');};
  mic.onpointerdown=async e=>{e.preventDefault();held=true;try{mic.setPointerCapture(e.pointerId);stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!held){stopSettingsMic();return;}mic.setAttribute('aria-pressed','true');status.textContent=ctx.lang==='en'?'Mic active (local only)':'Mic đang mở (chỉ tại máy)';}catch{stopSettingsMic();status.textContent=ctx.lang==='en'?'Microphone unavailable':'Không mở được mic';}};
  for(const event of ['pointerup','pointercancel','lostpointercapture'])mic.addEventListener(event,stopSettingsMic);
}
function knownNPCs(game) {
  let seen=[];try{seen=JSON.parse(localStorage.getItem('hp3d.phone.met.v1')||'[]');}catch{}
  return [...NPC_DATA,...(game?.questEntries||[])].filter(n=>seen.includes(n.id));
}
function entries(game,solo,onlineFriends=[]) {
  const npcs=knownNPCs(game).map(n=>({id:n.id,label:name(n.name,document.documentElement.lang),x:n.x,z:n.z,kind:'npc',data:n}));
  const friends=solo?[]:onlineFriends.map(f=>({id:f.fno,label:f.displayName||`Bạn ${f.fno}`,kind:'player',data:f}));
  const club=solo?[]:(game?.club?.members?.()||[]).map(f=>({id:f.id,label:f.name,kind:'club',data:f}));
  return {npcs,friends,club};
}
function taskHint(game) {
  const q3=game?.questPhoneData?.();const active=(q3?.catalog||[]).find(q=>(q3.progress||[]).some(p=>p.questId===q.id&&p.status==='active'));
  if(active)return `Việc ${name(active.title,'vi')||active.id} đang chờ đấy. Mở sổ tay xem điểm đến nhá.`;
  if(quests.flowers<quests.FLOWER_GOAL)return 'Quanh quảng trường có hoa phượng rơi đấy. Nhặt thêm mấy bông nhá.';
  if(!quests.food)return 'Ăn gì chưa? Ghé một hàng ăn gần đây thử xem.';
  if(quests.discovered.size<quests.LANDMARK_GOAL)return 'Mở bản đồ tìm thêm địa danh nhé, quanh phố còn nhiều chỗ hay.';
  return 'Hôm nay xong hết việc rồi. Đi dạo một vòng cho thoáng nhá.';
}
function callScreen(host,ctx,who) {
  if(who.kind!=='npc' && ctx.net?.voice) {
    host.replaceChildren();add(host,'h2',who.label||'Cuộc gọi');
    const status=add(host,'p','','phoneMuted'),voice=ctx.net.voice;
    const update=()=>{const s=voice.snapshot();status.textContent=s.error||s.call?.action||(s.policy.calls?'Chưa có cuộc gọi đang mở.':'Máy chủ chưa cấp quyền gọi thoại.');};
    if(who.kind==='player')voice.call(who.id).then(update).catch(()=>{status.textContent='Không gọi được.';});
    else status.textContent='Thêm thành viên Hội vào Bạn bè để gọi riêng.';
    button(host,'Nghe',()=>voice.answer());button(host,'Kết thúc',()=>voice.hangup());
    const timer=setInterval(()=>{if(!status.isConnected){clearInterval(timer);return;}update();},500);
    return;
  }
  host.replaceChildren();const title=add(host,'h2',who.label||'Cuộc gọi');const status=add(host,'p','Đang đổ chuông…','phoneMuted');
  if(ctx.solo)button(host,'‹ Danh bạ',()=>contacts(host,ctx));
  const row=add(host,'div',null,'phoneRow');let ended=false;
  const end=(reason)=>{if(ended)return;ended=true;status.textContent=reason;callHistory.unshift({who:who.label||'Cuộc gọi',reason,at:new Date().toLocaleTimeString('vi-VN')});callHistory=callHistory.slice(0,25);};
  if(who.busy){end('Máy bận');return;}
  button(row,'Từ chối',()=>end('Đã từ chối'));
  button(row,'Nghe',()=>{if(who.kind==='npc'){status.textContent='Đã kết nối';button(row,'Kết thúc',()=>end('Đã kết thúc'));}else end('Gọi thoại mở khi máy chủ hỗ trợ');});
  setTimeout(()=>{if(!ended&&status.isConnected){if(who.kind==='npc')status.textContent='Đã kết nối';else end('Gọi thoại mở khi máy chủ hỗ trợ');}},1100);
  setTimeout(()=>{if(!ended&&status.isConnected)end('Cuộc gọi nhỡ');},30000);
}
function contacts(host,ctx,onlineFriends=null) {
  host.replaceChildren();const groups=entries(ctx.game,ctx.solo,onlineFriends||[]);
  if(!ctx.solo&&onlineFriends===null&&typeof ctx.game?.net?.social?.http?.friends==='function')ctx.game.net.social.http.friends().then(r=>{if(host.isConnected&&r?.ok)contacts(host,ctx,r.friends||[]);}).catch(()=>{});
  for(const [key,title] of [['friends','Bạn bè'],['club','Hội'],['npcs','NPC đã gặp']]) {
    if(ctx.solo&&key!=='npcs')continue;
    add(host,'h2',title);const people=groups[key];if(!people.length)add(host,'p',key==='npcs'?'Hãy trò chuyện với người trong thành phố để lưu danh bạ.':'Chưa có liên hệ.','phoneMuted');
    for(const person of people){const card=add(host,'article',null,'phoneCard');if(person.kind==='npc'){const portrait=cdeImage('portrait',person.id);if(portrait)card.append(portrait);}add(card,'strong',person.label);if(person.kind==='player'&&typeof person.data.online==='boolean')add(card,'small',person.data.online?'Đang online':'Ngoại tuyến','phoneMuted');const actions=add(card,'div',null,'phoneRow');button(actions,'Gọi',()=>ctx.solo?callScreen(host,ctx,person):ctx.openApp('calls',{who:person}));if(!ctx.solo)button(actions,'Nhắn',()=>ctx.openApp('messages',{who:person}));if(Number.isFinite(person.x))button(actions,'Chỉ đường',()=>{setDestination({...person,label:person.label});ctx.openApp('maps');});
      if(person.kind!=='npc'&&!ctx.solo){
        const target=person.kind==='player'?{friendNo:person.id}:{target:person.id};
        button(actions,'Ghé nhà',()=>ctx.game.home?.enter(target));
        button(actions,'Mời tới nhà',async()=>{const r=await ctx.net.home('/edit',{action:'invite',...target,requestId:crypto.randomUUID()});ctx.notify({app:'home',title:r.ok?'Đã mời. Vào nhà và nhắn bạn bấm Ghé nhà.':'Chưa mời được: '+r.error});});
      }
      if(person.kind==='npc'){button(actions,'Hỏi việc',()=>ctx.notify({app:'quests',title:taskHint(ctx.game)}));if(/xe ôm/i.test(person.label))button(actions,'Gọi xe ôm',()=>callNearbyMoto(ctx));}
    }
    if(key==='npcs')button(host,'Gọi xe máy gần đây',()=>callNearbyMoto(ctx));
  }
}
function questsApp(host,ctx){host.replaceChildren();add(host,'h2','Nhiệm vụ đang làm');
  button(host,ctx.lang==='en'?'Guide to quests':'Xem cẩm nang nhiệm vụ',()=>ctx.openApp('guide',{section:'quests'}));
  const p=ctx.game?.pState?.pos||{x:0,z:0},nearest=points=>points.filter(x=>Number.isFinite(x?.x)&&Number.isFinite(x?.z)).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
  const flower=nearest((ctx.game?.world?.flowerPickups||[]).filter(x=>x.visible!==false).map(x=>x.position));
  const landmark=nearest(LANDMARKS.filter(x=>!quests.discovered.has(x.id)));
  const food=nearest(NPC_DATA.filter(n=>/quán|bánh|ăn|phở|cà phê/i.test(n.name?.vi||'')));
  const tasks=[{label:`Nhặt hoa phượng · ${quests.flowers}/${quests.FLOWER_GOAL}`,done:quests.flowers>=quests.FLOWER_GOAL,target:flower},{label:'Khám phá địa danh',done:quests.discovered.size>=quests.LANDMARK_GOAL,target:landmark},{label:'Thưởng thức món ăn địa phương',done:quests.food,target:food}];
  const showTask=(label,target)=>{const card=add(host,'article',null,'phoneCard');add(card,'strong',label);if(target)button(card,'Chỉ đường',()=>{setDestination({...target,label});ctx.openApp('maps');});};
  for(const t of tasks)if(!t.done)showTask(t.label,t.target);
  const q3=ctx.game?.questPhoneData?.();if(q3){for(const q of q3.catalog||[]){const progress=(q3.progress||[]).find(x=>x.questId===q.id);if(progress?.status==='active'){const step=q.steps?.find(s=>s.id===progress.stepId)||q.steps?.[0];const lm=ctx.game?.signs?.find(s=>s.lm.id===step?.target?.landmarkId)?.lm||LANDMARKS.find(l=>l.id===step?.target?.landmarkId);showTask(name(q.title,ctx.lang)||q.id,lm);}}}
  add(host,'h2','Hộ chiếu');for(const lm of LANDMARKS.filter(l=>quests.discovered.has(l.id))){const card=add(host,'article',null,'phoneCard');const portrait=cdeImage('stamp',lm.id);if(portrait)card.append(portrait);add(card,'strong',name(lm.name,ctx.lang));button(card,'Chỉ đường',()=>{setDestination({...lm,label:name(lm.name,ctx.lang)});ctx.openApp('maps');});}
  if(!quests.discovered.size)add(host,'p','Địa danh đã khám phá sẽ hiện ở đây.','phoneMuted');
}
export function installPhoneApps() {
  registerPhoneApp({id:'guide',title:{vi:'Cẩm nang',en:'Guide'},icon:icon('quest'),order:0,solo:true,mount(host,ctx,params){
    host.replaceChildren();add(host,'h2',ctx.lang==='en'?'New resident guide':'Cẩm nang cư dân mới');
    add(host,'p',ctx.lang==='en'?'Open the guide for controls, maps, activities and safety.':'Đọc về điều khiển, bản đồ, hoạt động và an toàn trong phố.','phoneMuted');
    const section=/^[a-z-]+$/.test(params?.section||'')?params.section:'welcome';
    const link=add(host,'a',ctx.lang==='en'?'Read the guide ↗':'Đọc cẩm nang ↗','phoneAction');
    link.href='cam-nang/'+(ctx.lang==='en'?'?lang=en':'')+'#'+section;link.target='_blank';link.rel='noopener';
  }});
  registerPhoneApp({id:'maps',title:{vi:'Bản đồ',en:'Map'},icon:icon('map'),order:1,solo:true,mount(host,ctx){const places=ctx.game?.interior?.places||[];if(places.length){add(host,'h2',ctx.lang==='en'?'Places you can enter':'Địa điểm vào được');const select=add(host,'select',null,'pc-input');select.setAttribute('aria-label','Địa điểm vào được');for(const p of places){const option=add(select,'option',p.label+' · '+p.id);option.value=p.id;}button(host,'Chỉ đường',()=>{const p=places.find(p=>p.id===select.value);setDestination({...p,label:p.label});});}const map=add(host,'div');map.style.height='70vh';mountMap(map);},unmount(){closeMap();}});
  registerPhoneApp({id:'contacts',title:{vi:'Danh bạ',en:'Contacts'},icon:icon('phone'),order:2,solo:true,mount:contacts});
  registerPhoneApp({id:'calls',title:{vi:'Gọi',en:'Calls'},icon:icon('phone'),order:3,solo:false,mount(host,ctx,params){if(params?.who){callScreen(host,ctx,params.who);return;}host.replaceChildren();add(host,'h2','Lịch sử cuộc gọi');if(!callHistory.length)add(host,'p','Chưa có cuộc gọi.','phoneMuted');for(const item of callHistory)add(host,'article',`${item.who} · ${item.reason} · ${item.at}`,'phoneCard');}});
  registerPhoneApp({id:'quests',title:{vi:'Nhiệm vụ & sổ tay',en:'Quests & notebook'},icon:icon('quest'),order:4,solo:true,mount:questsApp});
  registerPhoneApp({id:'settings',title:{vi:'Cài đặt',en:'Settings'},icon:icon('settings'),order:5,solo:true,mount:settingsApp,unmount(){stopSettingsMic();}});
  for(const [id,vi,en,ico,order] of [['messages','Tin nhắn & thư quà','Messages & gifts','chat',6],['wallet','Ví & cửa hàng','Wallet & shop','bag',7],['club','Hội','Club','club',8]])registerPhoneApp({id,title:{vi,en},icon:icon(ico),order,solo:false,mount(host){host.replaceChildren();add(host,'h2','Sắp mở');add(host,'p','Tính năng sẽ có sau khi kết nối.','phoneMuted');}});
}

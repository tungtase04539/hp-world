import { registerPhoneApp } from './registry.js';
import { mountMap, closeMap, setDestination } from '../map2/index.js';
import { NPC_DATA } from '../npcs.js';
import { LANDMARKS } from '../landmarks.js';
import { quests } from '../quests.js';
import { cdeImage } from '../ui/cde_art.js';

const icon = id => `assets/uikit/icons/${id}.svg`;
const add = (host, tag, text, cls) => { const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;host.append(e);return e; };
const button = (host,text,fn) => { const e=add(host,'button',text,'phoneAction');e.type='button';e.onclick=fn;return e; };
const name = (obj,lang) => obj?.[lang]||obj?.vi||'';
let callHistory=[];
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
    for(const person of people){const card=add(host,'article',null,'phoneCard');if(person.kind==='npc'){const portrait=cdeImage('portrait',person.id);if(portrait)card.append(portrait);}add(card,'strong',person.label);if(person.kind==='player'&&typeof person.data.online==='boolean')add(card,'small',person.data.online?'Đang online':'Ngoại tuyến','phoneMuted');const actions=add(card,'div',null,'phoneRow');button(actions,'Gọi',()=>ctx.solo?callScreen(host,ctx,person):ctx.openApp('calls',{who:person}));if(!ctx.solo)button(actions,'Nhắn',()=>ctx.notify({title:'Tin nhắn mở sau khi kết nối máy chủ'}));if(Number.isFinite(person.x))button(actions,'Chỉ đường',()=>{setDestination({...person,label:person.label});ctx.openApp('maps');});
      if(person.kind==='npc'){button(actions,'Hỏi việc',()=>ctx.notify({app:'quests',title:taskHint(ctx.game)}));if(/xe ôm/i.test(person.label))button(actions,'Gọi xe ôm',()=>{document.getElementById('btnMoto')?.click();ctx.notify({title:'Đã gọi xe máy tới gần bạn'});});}
    }
    if(key==='npcs')button(host,'Gọi xe máy gần đây',()=>{document.getElementById('btnMoto')?.click();ctx.notify({title:'Đã gọi xe máy tới gần bạn'});});
  }
}
function questsApp(host,ctx){host.replaceChildren();add(host,'h2','Nhiệm vụ đang làm');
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
  registerPhoneApp({id:'maps',title:{vi:'Bản đồ',en:'Map'},icon:icon('map'),order:1,solo:true,mount(host){mountMap(host);},unmount(){closeMap();}});
  registerPhoneApp({id:'contacts',title:{vi:'Danh bạ',en:'Contacts'},icon:icon('phone'),order:2,solo:true,mount:contacts});
  registerPhoneApp({id:'calls',title:{vi:'Gọi',en:'Calls'},icon:icon('phone'),order:3,solo:false,mount(host,ctx,params){if(params?.who){callScreen(host,ctx,params.who);return;}host.replaceChildren();add(host,'h2','Lịch sử cuộc gọi');if(!callHistory.length)add(host,'p','Chưa có cuộc gọi.','phoneMuted');for(const item of callHistory)add(host,'article',`${item.who} · ${item.reason} · ${item.at}`,'phoneCard');}});
  registerPhoneApp({id:'quests',title:{vi:'Nhiệm vụ & sổ tay',en:'Quests & notebook'},icon:icon('quest'),order:4,solo:true,mount:questsApp});
  registerPhoneApp({id:'settings',title:{vi:'Cài đặt',en:'Settings'},icon:icon('settings'),order:5,solo:true,mount(host){host.replaceChildren();add(host,'h2','Cài đặt điện thoại');button(host,'Mở cài đặt đồ hoạ',()=>document.getElementById('settingsDialog')?.showModal());add(host,'p','Phím P: màn hình chính · M: bản đồ · Esc: lùi','phoneMuted');}});
  for(const [id,vi,en,ico,order] of [['messages','Tin nhắn & thư quà','Messages & gifts','chat',6],['wallet','Ví & cửa hàng','Wallet & shop','bag',7],['club','Hội','Club','club',8]])registerPhoneApp({id,title:{vi,en},icon:icon(ico),order,solo:false,mount(host){host.replaceChildren();add(host,'h2','Sắp mở');add(host,'p','Tính năng sẽ có sau khi kết nối.','phoneMuted');}});
}

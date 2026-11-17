import {RODS,BAITS,KITES,ownsGear,nearestGearShops,gearKind,gearShops} from '../shared/life2.js';
import {SPEED} from '../shared/constants.js';
import {lang} from '../i18n.js';
import {activityIsOpen,closeActivity} from '../ui3/activity-overlay.js';
import {closePhone} from '../phone/registry.js';
import {gearThumbnail} from './gear_thumbs.js';
import {gearDistance} from './gear_bag.js';
const DAY=86400000,KEY='hp3d.gearhint.v1';
const tr=(vi,en)=>lang==='en'?en:vi;
const name=row=>lang==='en'?row.en:row.vi;
const dayVN=now=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export function hintDecision(input){
 const {hobby,event={},now=Date.now(),preferences={},balance,items={},bought={}}=input;
 if(!['fish','kite'].includes(hobby)||!Number.isFinite(balance)||balance<=0)return null;
 if(['cardShown','mounted','coach','activity','phone','session','interior','home','photo'].some(key=>input[key]))return null;
 if(hobby==='fish'&&(!['close','escape'].includes(event.reason)||!Number.isFinite(event.casts)||event.casts<3))return null;
 if(hobby==='kite'&&(!['button','key','escape','stop','landed'].includes(event.reason)||!Number.isFinite(event.seconds)||event.seconds<60))return null;
 const pref=preferences[hobby]||{};
 if(pref.off||pref.dismiss>=3||now<(pref.snoozeUntil||0)||pref.day===(input.day||dayVN(now)))return null;
 if(Number.isFinite(preferences.lastShown)&&now-preferences.lastShown<3*DAY)return null;
 const unowned=row=>!ownsGear(row.id,items[row.id]),affordable=row=>row.price>0&&row.price<=balance*.5;
 const cheapest=rows=>rows.filter(affordable).sort((a,b)=>a.price-b.price||a.id.localeCompare(b.id))[0];
 if(hobby==='kite'){const item=cheapest(KITES.filter(unowned));return item?{hobby,kind:'kite',item}:null;}
 const rod=cheapest(RODS.filter(unowned));if(rod)return {hobby,kind:'rod',item:rod};
 if(Number.isFinite(preferences.lastBaitShown)&&now-preferences.lastBaitShown<7*DAY)return null;
 const bait=cheapest(BAITS.filter(row=>!row.default&&unowned(row)&&!bought[row.id]));
 return bait?{hobby,kind:'bait',item:bait}:null;
}
export function hintStateAfter(state,hobby,action,now,{kind}={}){
 const next={v:1,...state,[hobby]:{...(state[hobby]||{})}},pref=next[hobby];
 if(action==='show'){pref.day=dayVN(now);next.lastShown=now;if(kind==='bait')next.lastBaitShown=now;}
 if(action==='later')pref.snoozeUntil=now+3*DAY;
 if(action==='dismiss'){pref.dismiss=(pref.dismiss||0)+1;if(pref.dismiss>=3)pref.off=true;}
 if(action==='off')pref.off=true;
 if(action==='enable'){pref.off=false;pref.dismiss=0;pref.snoozeUntil=0;}
 return next;
}
// Route computation runs only on a press. Walk ranking is injected for vehicles on the base map API.
export function nearestGearShop(pos,{shops,previewRoute,walkRoute,mode='walk'}={}){
 const nearest=[...(shops||nearestGearShops(pos,3))].sort((a,b)=>Math.hypot(pos.x-a.door.x,pos.z-a.door.z)-Math.hypot(pos.x-b.door.x,pos.z-b.door.z)).slice(0,3);
 const first=nearest[0];if(!first)return null;
 const limit=Math.hypot(pos.x-first.door.x,pos.z-first.door.z)*1.3;
 let best=null;
 for(const shop of nearest){
  const direct=Math.hypot(pos.x-shop.door.x,pos.z-shop.door.z);if(direct>limit+.001)continue;
  const route=(mode==='walk'?previewRoute:walkRoute)?.(shop.door),metres=Number.isFinite(route?.metres)?route.metres:direct;
  if(!best||metres<best.metres)best={shop,metres};
 }
 return best;
}
export function arrivalDecision(watch,{now,pos,destination,mounted,...guards}){
 if(!watch)return 'none';
 if(now>watch.until||destination&&destination.id!=='gearshop:'+watch.shop.id)return 'forget';
 const distance=Math.hypot(pos.x-watch.shop.x,pos.z-watch.shop.z);
 if(!destination&&distance>watch.shop.r+20&&watch.destinationAccepted!==false)return 'forget';
 if(distance>watch.shop.r)return 'wait';
 if(mounted)return watch.mountNotified?'wait':'dismount';
 if(Object.values(guards).some(Boolean))return 'wait';
 return 'open';
}
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;};
export function createGearHints(game,api,ports={}){
 let preferences={v:1,fish:{},kite:{}};try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved?.v===1)preferences=saved;}catch{}
 let card=null,timer=0,watch=null,disposed=false,economyAt=0,economyBalance=null,economyAccount=null,map=null,walkGraph=null,walkModules=null;
 const write=()=>{try{localStorage.setItem(KEY,JSON.stringify(preferences));}catch{}};
 const update=(hobby,action,kind)=>{preferences=hintStateAfter(preferences,hobby,action,Date.now(),{kind});write();};
 const phoneOpen=()=>!!game.pState.phoneOpen||!!document.querySelector('#phone:not([hidden])');
 const guards=()=>({cardShown:!!card,mounted:!!game.pState.mounted,coach:!!game.coach?.target,activity:activityIsOpen(),phone:phoneOpen(),session:!!api.sessionActive(),interior:!!game.interior?.active,home:!!game.home?.active,photo:!!game.photoMode});
 const close=()=>{card?.remove();card=null;};
 const key=event=>{if(card&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();const hobby=card.dataset.hobby;update(hobby,'dismiss');close();}};
 window.addEventListener('keydown',key,true);
 async function onlineBalance(){
  if(!game.net?.online)return api.balance();
  const account=game.net.economyAccountId?.();if(account!==economyAccount){economyAccount=account;economyAt=0;economyBalance=null;}
  if(Date.now()-economyAt>=60000){economyAt=Date.now();try{const result=await game.net.economy('GET',undefined,account);economyBalance=result?.ok&&Number.isFinite(result.data?.balance)?result.data.balance:null;}catch{economyBalance=null;}}
  return economyBalance;
 }
 async function pause(hobby,event){
  clearTimeout(timer);if(disposed)return;
  const funds=await onlineBalance();if(disposed)return;
  timer=setTimeout(()=>{timer=0;if(disposed)return;const items={},bought={...api.bought?.()};for(const item of [...RODS,...BAITS,...KITES]){items[item.id]=api.count(item.id);if(items[item.id]>0)bought[item.id]=true;}
   const decision=hintDecision({hobby,event,balance:funds,items,bought,preferences,now:Date.now(),...guards()});if(decision)show(decision);
  },1200);
 }
 function show({hobby,kind,item}){
  close();const shop=nearestGearShops(game.pState.pos,1,api.shopOptions())[0];if(!shop)return;
  const distance=Math.hypot(game.pState.pos.x-shop.door.x,game.pState.pos.z-shop.door.z);
  card=el('section',null,'pc-kit gear-hint');card.dataset.hobby=hobby;card.setAttribute('role','region');card.setAttribute('aria-label',tr('Gợi ý mua đồ','Gear suggestions'));
  const body=el('div',null,'pc-card');card.append(body);
  body.append(el('h3',kind==='rod'?tr('Muốn cần đẹp hơn?','Want a nicer rod?'):kind==='bait'?tr('Thử mồi mới?','Try new bait?'):tr('Muốn diều mới?','Want a new kite?')));
  const row=el('div',null,'gear-hint-item');row.append(gearThumbnail(item.id),el('strong',name(item)),el('span',item.price.toLocaleString(lang==='en'?'en-US':'vi-VN')+tr(' đ',' ₫')));body.append(row,el('p',name(shop)));if(shop.placeVi)body.append(el('p',lang==='en'?shop.placeEn:shop.placeVi));body.append(el('p',gearDistance(distance)+' · '+Math.max(1,Math.ceil(distance/SPEED.walk/60))+tr(' phút',' min')));
  function button(label,fn,cls){const b=el('button',label,'pc-btn '+(cls||''));b.type='button';b.addEventListener('click',fn);body.append(b);return b;}
  const primary=button(tr('Chỉ đường','Directions'),()=>void directions(item.id),'primary');button(tr('Để sau','Later'),()=>{update(hobby,'later');close();});
  const dismiss=button('×',()=>{update(hobby,'dismiss');close();},'gear-hint-close');dismiss.setAttribute('aria-label',tr('Đóng','Close'));
  button(tr('Đừng nhắc nữa',"Don't remind me"),()=>{update(hobby,'off');close();},'gear-hint-off');document.body.append(card);update(hobby,'show',kind);primary.focus({preventScroll:true});
 }
 async function directions(itemId){
  map||=ports.map||await import('../map2/index.js');if(disposed)return false;
  const pos=game.pState.pos,mode=map.getMapInfo().mode||'walk';
  if(mode!=='walk'&&!walkGraph){walkModules||=await Promise.all([import('../roadgraph.js'),import('../mapdata.js'),import('../map2/core.js')]);walkGraph=walkModules[0].buildRoadGraph(walkModules[1].ROADS_DT,{radius:walkModules[2].LIMIT,margin:50,includeFootways:true});}
  const shuttle=gearKind(itemId)==='shuttle';
  const start=performance.now(),result=nearestGearShop(pos,{shops:shuttle?gearShops(api.shopOptions()).filter(shop=>shop.market):nearestGearShops(pos,3,api.shopOptions()),previewRoute:map.previewRoute,mode,walkRoute:door=>walkModules[2].route(walkGraph,pos,door,'walk')});if(!result)return false;
  // map2's legacy string destination also paints a plain DOM map label.
  // Keep this protocol label authored here; JSON UiText stays in UiText sinks.
  const {shop,metres}=result,label=shuttle?tr('Sạp đồ chơi · Chợ Sắt','Toy stall · Chợ Sắt'):name(shop),destinationAccepted=map.setDestination({x:shop.door.x,z:shop.door.z,id:'gearshop:'+shop.id,kind:'gearshop',label,guide:true});
  watch={shop,shopId:shop.id,itemId,until:Date.now()+30*60000,destinationAccepted,mountNotified:false};
  api.routeMeasured?.({ms:performance.now()-start,tier:game.tier,gpu:game.gpu});close();closeActivity();closePhone();
  const distance=gearDistance(metres);
  if(destinationAccepted)game.ui?.toast?.(tr('Đã chỉ đường · ','Route set · ')+distance);
  else{const index=(Math.round(Math.atan2(shop.x-pos.x,-(shop.z-pos.z))/(Math.PI/4))+8)%8;const compass=[tr('Bắc','North'),tr('Đông Bắc','North-east'),tr('Đông','East'),tr('Đông Nam','South-east'),tr('Nam','South'),tr('Tây Nam','South-west'),tr('Tây','West'),tr('Tây Bắc','North-west')];game.ui?.toast?.(tr('Sạp ở phía ','Stall to the ')+compass[index]+' · '+distance);}
  return {shop,metres,destinationAccepted};
 }
 function poll(){
  if(!watch||disposed||!map)return;
  const result=arrivalDecision(watch,{now:Date.now(),pos:game.pState.pos,destination:map.getMapInfo().destination,...guards(),cardShown:false});
  if(result==='forget')watch=null;
  else if(result==='dismount'){watch.mountNotified=true;game.ui?.toast?.(tr('Xuống xe để xem hàng','Get off to browse'));}
  else if(result==='open'){const target=watch;watch=null;api.openShop(target.shop,target.itemId);}
 }
 const interval=setInterval(poll,500);
 return {pause,directions,poll,enabled:()=>!preferences.fish?.off||!preferences.kite?.off,
  enable(value=true){for(const hobby of ['fish','kite'])update(hobby,value?'enable':'off');},
  dispose(){disposed=true;clearTimeout(timer);clearInterval(interval);close();watch=null;window.removeEventListener('keydown',key,true);}};
}

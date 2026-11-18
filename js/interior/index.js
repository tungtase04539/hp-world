import {v2Online,v2Account} from '../v2/net_binding.js';
import {createShop4Scene} from './shop4.js';
import {getV2Enabled} from '../v2/registry.js';
import {mountClubRoom} from './club-room.js';
import {readSoloFunds} from './solo-shop.js';
import {mountTourBreakfast} from './tour-breakfast.js';
import {playArcade} from './arcade.js';
import {createRoomScene} from './scene.js';
import {createEntrances} from './entrances.js';
import {placeById,MALL_ZONES,GOODS,ARCADE} from '../shared/interior.js';
import {addInteraction,on} from '../gamehooks.js';
import {closePhone,openPhone} from '../phone/registry.js';
import {SHOP4_ROOM_VERSION,shop4RoomContract,encodeNode,decodeCell,selectable,shop4Neighbours} from '../shared/shop4_room.js';
import LABELS_JSON from '../../content/dot3q/interior_labels.json' with {type:'json'};
import {contentTable,contentText,userText,uiJoin,uiFormat,setUiText,uiPlain} from '../shared/ui_text.js';
import {checkBoardText} from '../shared/board_text.js';
const LABELS=contentTable(LABELS_JSON,'content/dot3q/interior_labels.json');
const interiorLang=()=>document.documentElement.lang==='en'?'en':'vi';
const goodLabel=id=>contentText(LABELS,LABELS.goods[id]?['goods',id]:'unknownItem',interiorLang());
const playerText=raw=>userText(checkBoardText(raw,{freeSay:true}))||contentText(LABELS,'guest',interiorLang());
const e=(tag,text,parent)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
const uiElement=(tag,text,parent)=>{const n=e(tag,undefined,parent);setUiText(n,text);return n;};
export function initInteriors(game){
 const roomScene=(place,tier)=>getV2Enabled()&&place.kind==='shop4'?createShop4Scene(place,tier):createRoomScene(place,tier);
 const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
 const friendly=code=>({club_access_denied:tr('Chỉ thành viên hoặc khách được mời mới vào được trụ sở.','Only members and invited guests can enter the headquarters.'),online_required:tr('Vào máy chủ để ghé trụ sở Hội nhé.','Join a server to visit a club headquarters.'),door_far:tr('Đến gần cửa trụ sở rồi thử lại nhé.','Go closer to the headquarters door and try again.'),location_closed:tr('Trụ sở đã hết hạn thuê hoặc chưa mở.','The headquarters lease has ended or the room is closed.'),hq_room_full:tr('Trụ sở đã đủ người. Hãy chờ một chút nhé.','The headquarters is full. Please wait a moment.'),not_in_room:tr('Bạn đã rời phòng hoặc lời mời đã được thu hồi.','You have left the room or your invitation was revoked.')})[code]||code;
 const link=e('link',undefined,document.head);link.rel='stylesheet';link.href='css/interior.css';
 let room=null,view=null,panel=null,timer=null,epoch=0,busy=false,external=null,cache=null,cachedAt=0,online=false,account=null,pending=null;
 let viewKey=null,viewTier=null,ownerKey=null,ownerAccount=null,ownerPlace=null,closed=false,needsRefresh=false;
 const disposedViews=new WeakSet();
 const disposeView=v=>{if(v&&!disposedViews.has(v)){disposedViews.add(v);v.dispose();}};
 const dropCache=()=>{if(cache)disposeView(cache.view);cache=null;};
 const transport=place=>place?.kind==='shop4'?v2Online(game):!!game.net?.online;
 const identityAccount=place=>place?.kind==='shop4'?v2Account(game):game.net?.economyAccountId?.()??null;
 const identity=(place=ownerPlace)=>JSON.stringify([transport(place),identityAccount(place)]);
 const shopIdentity=()=>identity({kind:'shop4'});
 let shopPlacesOwner=null;
 function clearShop4Places(){
  for(let i=places.length-1;i>=0;i--)if(places[i].kind==='shop4')places.splice(i,1);
  shopPlacesOwner=null;
 }
 function syncShop4Places(){if(shopPlacesOwner!==null&&shopPlacesOwner!==shopIdentity())clearShop4Places();}
 function setShop4Places(next=[]){
  if(!getV2Enabled())return;
  clearShop4Places();shopPlacesOwner=shopIdentity();
  // /v1/shop4's places contains only this session's owned lots. The phone's
  // v2InteriorPlaces projection drops holder, so bind its publication here.
  const holderId=v2Account(game);
  for(const p of next)if(p?.kind==='shop4'&&p.id?.startsWith('shop4:'))places.push({...p,holderId});
 }
 const isKit=place=>place?.kind==='shop4'&&place.shopKit?.version===SHOP4_ROOM_VERSION;
 const key=(place,tier=game.tier)=>JSON.stringify([place.id,place.kind==='shop4'?place.shopType:null,
  isKit(place)?place.shopKit.level:'legacy',tier]);
 const current=token=>{if(closed||token!==epoch)return false;syncShop4Places();if(online!==transport(ownerPlace)||ownerAccount!==identityAccount(ownerPlace))throw Error('account_changed');return true;};
 function soloPlace(place){
  const state=game.shop4?.state?.(),owned=state?.places?.find(l=>l.id===place.lotId&&l.open);
  if(!owned)throw Error(tr('Cửa hàng chưa mở.','The shop is closed.'));
  if(!Number.isInteger(state.level)||state.level<1||state.level>4||!Number.isInteger(place.kitMaxLevel)||place.kitMaxLevel<1||place.kitMaxLevel>4)throw TypeError('invalid_shop_kit');
  const level=Math.min(state.level,place.kitMaxLevel),shopType=owned.shopType??place.shopType;
  const graph=shop4RoomContract(shopType,level);
  return {...place,shopType,holderId:'solo',shopKit:{version:SHOP4_ROOM_VERSION,shopType,
   designType:shopType==='chup_anh'?'tiem_anh':shopType,level,spacing:graph.spacing}};
 }
 const graphFor=()=>shop4RoomContract(room.place.shopKit.shopType,room.place.shopKit.level);
 const meIn=snapshot=>snapshot.people.find(p=>p.account_id===(online?account:'solo'));
 const pose=node=>({x:node.x,y:node.y,z:node.z,yaw:node.yaw,node:node.n,seatId:node.kind==='seat'?node.id:null});
 function soloSnapshot(next,place){
  const graph=shop4RoomContract(place.shopKit.shopType,place.shopKit.level);
  return {...next,shopKit:place.shopKit,place,cell:0,people:next.people.map(person=>{
   // Other occupants already carry poses from their feed. In particular a
   // seatId-only occupancy must not be overwritten with our encoded cell.
   if(person.account_id!=='solo'&&person.pose)return person;
   let node;try{node=graph.nodes[decodeCell(person.x,person.z)];}catch{}
   if(!node||!(node.activeMask&(1<<(graph.level-1))))node=graph.nodes[graph.entry];
   return {...person,...encodeNode(node.n),cell:0,pose:pose(node)};
  })};
 }
 function roomPlace(next,place){
  if(place.kind==='shop4'){
   syncShop4Places();
   return {...place,holderId:online?(places.find(p=>p.id===place.id)?.holderId??null):place.holderId,
    shopKit:next.shopKit,shopType:next.shopKit?.shopType??place.shopType};
  }
  return next.club?{...place,...next.club,id:place.id,label:next.club.name}:place;
 }
 function updateView(next){
  const previous=JSON.stringify(room?.club),place=roomPlace(next,room.place),nextKey=key(place);
  room={...next,place};
  if(viewKey!==nextKey||next.club&&previous!==JSON.stringify(next.club)){
   const old=view;view=null;viewKey=null;viewTier=null;disposeView(old);dropCache();
   view=roomScene(place,game.tier);viewKey=nextKey;viewTier=game.tier;
  }
  view.update(room);
 }
 const entrances=createEntrances(game),places=entrances.places;
 const api={get active(){return !!room||!!external;},get snapshot(){return room;},places,render,enter,leave,setShop4Places,transition:fade,setQuanPlaces(stalls){for(let i=places.length-1;i>=0;i--)if(places[i].id.startsWith('quan:'))places.splice(i,1);for(const st of stalls){const base=placeById(st.facade);if(base&&st.open!==false&&st.mode!=='cart')places.push({...base,id:'quan:'+(st.account_id||'solo'),kind:'quan',label:st.name,owner:st.account_id||'solo'});}},setClubPlaces(clubPlaces=[]){for(let i=places.length-1;i>=0;i--)if(places[i].id.startsWith('club:'))places.splice(i,1);for(const p of clubPlaces)if(p?.id?.startsWith('club:'))places.push(p);entrances.setClubPlaces?.(clubPlaces);},get stats(){return {enterMs:api.enterMs,budget:view?.budget,prefetched:!!cache};},adopt(adapter){if(adapter)game.ui.closeDialogue?.();external=adapter;if(adapter)dropCache();game.audio?.setInterior?.(!!adapter);document.body.classList.toggle('interiorInside',!!adapter);},prefetch};game.interior=api;
 const button=(host,label,fn)=>{const b=e('button',label,host);b.className='pc-btn';b.type='button';b.onclick=()=>Promise.resolve().then(fn).catch(err=>game.ui.toast(friendly(err.message)));return b;};
 const labelButton=(host,text,fn)=>{const b=button(host,undefined,fn);setUiText(b,text);return b;};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function fade(fn){document.body.classList.add('interiorFade');await wait(180);try{return await fn();}finally{document.body.classList.remove('interiorFade');}}
 // Keep wire order across UI teardown/re-entry. A late leave must never delete
 // a newer join, including when the caller does not await the exit animation.
 let requests=Promise.resolve();
 function request(body,path='',expectedAccount=account){const next=requests.catch(()=>{}).then(()=>game.net.interior(path,body,expectedAccount));requests=next;return next;}
 async function call(body,path=''){if(!online)return null;const r=await request(body,path);if(!r.ok)throw Error(r.error);return r.data;}
 function prefetch(place){
  syncShop4Places();
  if(closed||busy||api.active||place.kind==='club')return;
  const token=epoch,owner=identity(place);
  if(cache?.owner!==owner)dropCache();
  if(place.kind==='shop4'){
   if(!getV2Enabled())return;
   try{if(!v2Online(game))place=soloPlace(place);}catch{dropCache();return;}
   if(!isKit(place)){dropCache();return;}
  }
  const cacheKey=key(place);if(cache?.key===cacheKey)return;dropCache();
  const built=roomScene(place,game.tier);
  if(closed||token!==epoch||owner!==identity(place)||cacheKey!==key(place)||api.active){disposeView(built);return;}
  cache={key:cacheKey,owner,place,tier:game.tier,view:built};cachedAt=performance.now();
 }
 async function enter(place){
  syncShop4Places();
  if(closed||api.active||busy)return;
  if(place?.kind==='shop4'){if(!getV2Enabled())return;if(!v2Online(game))try{place=soloPlace(place);}catch(error){dropCache();game.ui.toast(friendly(error.message));return;}}
  if(Math.hypot(game.pState.pos.x-place.x,game.pState.pos.z-place.z)>6){game.ui.toast('Đến gần cửa rồi bấm E để vào.');return;}busy=true;const token=++epoch,started=performance.now();ownerPlace=place;online=transport(place);ownerAccount=identityAccount(place);ownerKey=identity();needsRefresh=false;if(place.kind==='club'&&!online){busy=false;game.ui.toast(friendly('online_required'));return;}account=online?identityAccount(place):null;try{pending=JSON.parse(sessionStorage.getItem('hp3d.interior.pending.'+(account||'solo')));}catch{pending=null;}
  try{let next=online?await call({action:'join',location:place.id}):{location:place.id,cell:0,shard:0,people:[{account_id:'solo',display_name:'Bạn',x:isKit(place)?0:2,z:isKit(place)?0:7,cell:0}],messages:[],phone:JSON.parse(localStorage.getItem('hp3d.interior.phone.solo.v1')||'null')};if(!current(token))return;
   if(!online&&isKit(place)){place=soloPlace(place);next=soloSnapshot(next,place);}
   await fade(()=>{if(!current(token))return;if(game.pState?.mounted)game.dismountNow?.();game.releaseKeys?.();game.ui.closeDialogue?.();closePhone();room={...next,place:roomPlace(next,place)};viewKey=key(room.place);view=cache?.key===viewKey&&cache.owner===ownerKey&&place.kind!=='club'?cache.view:roomScene(room.place,game.tier);viewTier=game.tier;if(cache?.view===view)cache=null;else dropCache();view.update(room);mount();document.body.classList.add('interiorInside');game.audio?.setInterior?.(true);});
   if(!current(token))return;window.dispatchEvent(new CustomEvent('hp3d:interior:entered',{detail:{place:place.id}}));api.enterMs=performance.now()-started;document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:place.id}}));if(!online||account===identityAccount(place))game.resident?.signal('interior:'+place.kind);if(online)timer=setInterval(poll,1500);
  }catch(err){if(token===epoch){room=null;disposeView(view);view=null;viewKey=null;dropCache();panel?.remove();panel=null;document.body.classList.remove('interiorInside');game.audio?.setInterior?.(false);if(online)await request({action:'leave'});}game.ui.toast(friendly(err.message));}finally{if(token===epoch)busy=false;}
 }
 async function leave(){
  if(external)return external.leave();game.tourInteriorSeated=false;delete api.tourSit;const leftPlace=room?.place.id;const wasOnline=online,oldAccount=account;++epoch;busy=false;needsRefresh=false;clearInterval(timer);timer=null;room=null;disposeView(view);view=null;viewKey=null;dropCache();panel?.remove();panel=null;document.body.classList.remove('interiorInside');game.audio?.setInterior?.(false);game.releaseKeys?.();
  if(wasOnline)await request({action:'leave'},'',oldAccount);if(leftPlace)window.dispatchEvent(new CustomEvent('hp3d:interior:left',{detail:{place:leftPlace}}));
 }
 let polling=false;
 async function poll(){if(!room||polling)return;polling=true;const token=epoch;try{
  if(!current(token))return;
  let next;
  try{next=await call({action:'poll'});}catch(err){
   if(!current(token)||!room)return;
   // A transport outage can outlast the server lease. Rejoin the same place
   // through normal authority (door distance, membership, capacity and blocks).
   if(err.message!=='not_in_room')throw err;
   next=await call({action:'join',location:room.place.id});
  }
  if(!current(token)||!room)return;if(next.location!==room.location)throw Error('not_in_room');updateView(next);if(game.tourInteriorSeated){const seated=room.people.find(p=>p.account_id===(online?account:'solo'));if(seated)seated.seated=true;}view.update(room);if(JSON.stringify([room.items,room.club])!==itemSignature)mount();else refresh();
 }catch(err){if(token===epoch){if(['network','offline','service_unavailable','rate_limited'].includes(err.message))return;game.ui.toast(friendly(err.message));await leave();}}finally{polling=false;}}
 async function move(dx,dz,cell=room?.cell||0){if(isKit(room?.place))return kitAction(async()=>{const graph=graphFor(),me=meIn(room),from=graph.nodes[me?.pose?.node];if(!from)return;const candidates=shop4Neighbours(graph,from.n).filter(n=>eligible(graph,n)).map(n=>{const p=graph.nodes[n],x=p.x-from.x,z=p.z-from.z,d=Math.hypot(x,z);return {n,d,dot:(x*dx+z*dz)/d};}).filter(p=>p.dot>=Math.SQRT1_2-1e-9).sort((a,b)=>Math.abs(b.dot-a.dot)>1e-9?b.dot-a.dot:a.d-b.d||a.n-b.n);if(candidates.length)await moveNode(candidates[0].n,walkContext());});
  if(!room||busy||game.tourInteriorSeated)return;busy=true;const token=epoch;try{const me=room.people.find(p=>p.account_id===(online?account:'solo')),x=Math.max(0,Math.min(23,me.x+dx)),z=Math.max(0,Math.min(15,me.z+dz));let next;
   if(online){
    // Walk through adjacent zones; the authority rejects skipping stairs.
    let from=room.cell||0;
    do{const step=from===cell?cell:from+Math.sign(cell-from);next=await call({action:'move',x,z,cell:step});if(token!==epoch||!room)return;room={...next,place:room.place};from=next.cell;}while(from!==cell);
   }else next={...room,cell,people:[{...me,x,z,cell}]};if(token!==epoch||!room)return;room={...next,place:room.place};view.update(room);mount();}finally{busy=false;}}
 function eligible(graph,n){
  const node=graph.nodes[n];
  return !!node&&!!(node.activeMask&(1<<(graph.level-1)))&&selectable(node,{isHolder:room.place.holderId===(online?account:'solo')})&&
   (node.kind!=='seat'||!room.people.some(p=>p.account_id!==(online?account:'solo')&&
    (p.pose?.node===n||p.pose?.seatId===node.id)));
 }
 const walkContext=()=>JSON.stringify([epoch,ownerKey,room.location,room.roomId,room.shard,room.place.shopKit,game.tier]);
 async function syncKit(token){
  if(!current(token)||!room)return;
  if(online){
   const next=await call({action:'poll'});if(!current(token)||!room)return;
   if(next.location!==room.location)throw Error('not_in_room');updateView(next);
  }else{
   const published=places.find(p=>p.id===room.place.id),place=soloPlace({...room.place,...published});
   updateView(soloSnapshot(room,place));
  }
  needsRefresh=false;mount();
 }
 async function kitAction(action,refreshFirst=false){
  if(!room||busy||game.tourInteriorSeated||closed)return;busy=true;const token=epoch;
  try{
   if(!current(token))return;
   if(needsRefresh||refreshFirst||!online)await syncKit(token);
   else if(viewKey!==key(room.place))updateView(room);
   if(current(token)&&isKit(room?.place))await action();
  }catch(error){
   if(token!==epoch)return;needsRefresh=true;
   if(ownerKey!==identity()||['account_changed','location_closed','not_in_room','invalid_shop_kit'].includes(error.message)||!view)await leave();
   throw error;
  }finally{if(token===epoch)busy=false;}
 }
 async function moveNode(n,context){
  const token=epoch;
  if(!current(token)||!room)return false;
  if(!online)await syncKit(token);
  if(!current(token)||!isKit(room?.place)||walkContext()!==context){needsRefresh=true;return false;}
  const graph=graphFor(),me=meIn(room),from=me?.pose?.node;
  if(!eligible(graph,n)||!shop4Neighbours(graph,from).includes(n)){needsRefresh=true;return false;}
  const {x,z}=encodeNode(n);let next;
  if(online)next=await call({action:'move',x,z,cell:0});
  else next=soloSnapshot({...room,people:room.people.map(p=>p===me?{...p,x,z,cell:0}:p)},room.place);
  if(!current(token)||!room)return false;
  if(next.location!==room.location)throw Error('not_in_room');
  updateView(next);mount();
  if(!isKit(room.place)||walkContext()!==context||meIn(room)?.pose?.node!==n||!eligible(graph,n)){needsRefresh=true;return false;}
  return true;
 }
 async function sitNearest(){return kitAction(async()=>{
  const graph=graphFor(),start=meIn(room)?.pose?.node;
  if(!Number.isInteger(start))return;
  const queue=[start],previous=new Map([[start,null]]),distance=new Map([[start,0]]),seats=[];
  for(let i=0;i<queue.length;i++){
   const n=queue[i];if(graph.nodes[n].kind==='seat'&&eligible(graph,n))seats.push(n);
   for(const target of shop4Neighbours(graph,n))if(!previous.has(target)&&eligible(graph,target)){
    previous.set(target,n);distance.set(target,distance.get(n)+1);queue.push(target);
   }
  }
  seats.sort((a,b)=>distance.get(a)-distance.get(b)||a-b);
  if(!seats.length){game.ui.toast(tr('Chưa có chỗ ngồi trống.','No free seat is available.'));return;}
  const path=[];for(let n=seats[0];n!==start;n=previous.get(n))path.push(n);
  const context=walkContext(),goal=seats[0];
  for(const n of path.reverse()){
   if(!room||!isKit(room.place)||walkContext()!==context)break;
   if(!eligible(graph,goal)){needsRefresh=true;break;}
   if(!await moveNode(n,context))break;
  }
 },true);}
 let roster,chat,itemSignature='';
 function refresh(){if(!room||!roster)return;const names=room.people.filter(p=>(p.cell||0)===room.cell).map(p=>playerText(p.display_name));setUiText(roster,uiFormat(contentText(LABELS,'roster',interiorLang()),{kind:contentText(LABELS,online?'players':'soloGuests',interiorLang()),names:names.length?uiJoin(names,', '):contentText(LABELS,'emptyRoom',interiorLang()),n:room.shard+1}));chat.replaceChildren();for(const m of room.messages||[])uiElement('p',uiFormat(contentText(LABELS,'message',interiorLang()),{name:playerText(m.name),text:playerText(m.text)}),chat);}
 async function purchase(action,args){if(busy)return;busy=true;const token=epoch;try{if(pending&&(pending.action!==action||pending.item!==args.item||pending.game!==args.game))throw Error('Thử lại giao dịch đang chờ trước.');pending??={action,...args,requestId:crypto.randomUUID()};sessionStorage.setItem('hp3d.interior.pending.'+(account||'solo'),JSON.stringify(pending));let r;
  if(online)r=await call(pending);else{const key='hp3d.interior.solo.v1';let s;try{s=JSON.parse(localStorage.getItem(key));}catch{}s??={items:{}};const funds=readSoloFunds();s.balance=funds.balance;const good=GOODS.find(g=>g.id===pending.item),arcade=ARCADE[pending.game],price=good?.price||arcade?.price;if(!price||s.balance<price)throw Error('Ví chưa đủ tiền.');const won=good?true:crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*100<arcade.chance;s.balance-=price;if(won){const item=good?.id||'arcade_plush';if(item==='ingredients'||item.startsWith('food_')){let q;try{q=JSON.parse(localStorage.getItem('hp3d.quan.solo.v1'));}catch{}q??={};if(item==='ingredients'){if(!q.stall)throw Error('Mở quán trước khi mua nguyên liệu.');if(q.stall.ingredients>=80)throw Error('Túi nguyên liệu đầy.');q.stall.ingredients++;}else{q.food??={};q.food[item.slice(5)]=(q.food[item.slice(5)]||0)+1;}localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify(q));}else s.items[item]=(s.items[item]||0)+1;}const latest=readSoloFunds();latest.balance=s.balance;localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify(latest));delete s.balance;localStorage.setItem(key,JSON.stringify(s));r={won};}
  pending=null;sessionStorage.removeItem('hp3d.interior.pending.'+(account||'solo'));window.dispatchEvent(new CustomEvent('hp3d:balance-changed',{detail:{account:account||'solo'}}));if(token===epoch){game.ui.toast(uiPlain(contentText(LABELS,r.won?'received':'noGift',interiorLang())));if(online)await poll();mount();}
 }catch(err){if(!['network','offline','service_unavailable','rate_limited','Thử lại giao dịch đang chờ trước.'].includes(err.message)){pending=null;sessionStorage.removeItem('hp3d.interior.pending.'+(account||'solo'));}throw err;}finally{busy=false;}}
 function mount(){itemSignature=JSON.stringify([room.items,room.club]);panel?.remove();panel=e('section',undefined,document.body);panel.className='interiorRoom pc-kit'+(room.place.kind==='club'?' clubHqRoom':'');panel.setAttribute('aria-label',uiPlain(contentText(LABELS,'inside',interiorLang())));const h=e('div',undefined,panel);h.className='interiorControls';uiElement('h2',room.place.kind==='mall'?contentText(LABELS,'mall',interiorLang()):LABELS.types[room.place.type]?contentText(LABELS,['types',room.place.type],interiorLang()):uiFormat(contentText(LABELS,'roomTitle',interiorLang()),{name:playerText(room.place.label)}),h);e('p',tr('Ánh sáng trong nhà · Cửa ra bên trái','Indoor lighting · Exit on the left'),h);button(h,tr('Ra phố','Back to the street'),leave);for(const [label,dx,dz] of [['←',-1,0],['↑',0,-1],['↓',0,1],['→',1,0]])button(h,label,()=>move(dx,dz));
  if(getV2Enabled()&&room.place.kind==='shop4'){button(h,tr('Quản lý cửa hàng','Manage shop'),()=>openPhone('shop4'));if(isKit(room.place))button(h,tr('Ngồi chỗ trống gần nhất','Sit at nearest free seat'),sitNearest);roster=e('p','',h);chat=e('div',undefined,h);refresh();return;}
  if(room.place.storyId==='tour_breakfast')mountTourBreakfast({host:h,game,room,getRoom:()=>room,online,account,call,button,update:()=>view.update(room)});
  if(room.place.kind==='mall'){uiElement('p',contentText(LABELS,'mallFloors',interiorLang()),h);for(const [i,zoneName] of MALL_ZONES.entries())labelButton(h,i===room.cell?uiFormat(contentText(LABELS,'selected',interiorLang()),{name:contentText(LABELS,['types',zoneName],interiorLang())}):contentText(LABELS,['types',zoneName],interiorLang()),()=>move(0,0,i));}
  if(room.place.kind==='club'&&room.club)mountClubRoom({host:h,room,call,button,refresh:poll,account});
  if(!online)uiElement('p',uiFormat(contentText(LABELS,'price',interiorLang()),{name:contentText(LABELS,'soloWallet',interiorLang()),n:readSoloFunds().balance.toLocaleString('vi-VN')}),h);roster=e('p','',h);chat=e('div',undefined,h);chat.className='interiorChat';refresh();
  const zone=room.place.kind==='mall'?room.cell:room.place.kind==='club'?-1:room.place.kind==='quan'?2:room.place.type==='THỜI TRANG'?0:room.place.type==='ĐIỆN THOẠI'?5:room.place.type==='TẠP HOÁ'||room.place.type==='NHÀ THUỐC'?1:2;
  if(zone===0||zone===1)labelButton(h,contentText(LABELS,zone===0?'outfit':'furniture',interiorLang()),()=>openPhone('wallet'));
  for(const good of (room.place.kind==='quan'?[]:GOODS).filter(g=>zone===5?g.id.startsWith('phone_'):zone===1?['ingredients','supplies','medicine'].includes(g.id):zone===2?(g.id.startsWith('meal_')||g.id.startsWith('food_')):false))labelButton(h,uiFormat(contentText(LABELS,'price',interiorLang()),{name:goodLabel(good.id),n:good.price.toLocaleString('vi-VN')}),()=>purchase('buy',{item:good.id}));
  let inventory=room.items||[];if(!online){try{const s=JSON.parse(localStorage.getItem('hp3d.interior.solo.v1'));inventory=Object.entries(s?.items||{}).map(([item,quantity])=>({item,quantity}));}catch{}}
  const applyPhone=phone=>{const p=document.getElementById('phone');if(p){p.style.border=phone?.phone_case?'5px solid #d0a855':'';p.style.background=phone?.phone_wallpaper?'linear-gradient(145deg,#153d50,#427f7a)':'';}};applyPhone(room.phone);
  for(const owned of inventory){uiElement('small',uiFormat(contentText(LABELS,'quantity',interiorLang()),{name:goodLabel(owned.item),n:owned.quantity}),h);if(owned.item.startsWith('phone_'))labelButton(h,uiJoin([contentText(LABELS,'use',interiorLang()),goodLabel(owned.item)],' '),async()=>{if(online){const r=await call({action:'use',item:owned.item});room.phone=r.phone;}else{room.phone??={};room.phone[owned.item]=true;localStorage.setItem('hp3d.interior.phone.solo.v1',JSON.stringify(room.phone));}applyPhone(room.phone);});}
  if(zone===3)for(const [id,a] of Object.entries(ARCADE))labelButton(h,uiFormat(contentText(LABELS,'arcadePrice',interiorLang()),{name:contentText(LABELS,['arcade',id],interiorLang()),n:a.price,chance:a.chance}),()=>{if(pending)return game.ui.toast('Thử lại giao dịch đang chờ trước.');return playArcade(h,id,()=>purchase('play',{game:id}));});
  if(zone===4){labelButton(h,contentText(LABELS,'clubEvent',interiorLang()),()=>openPhone('club'));labelButton(h,contentText(LABELS,'photo',interiorLang()),()=>{render(game.renderer);game.renderer.domElement.toBlob(blob=>{if(!blob)return game.ui.toast('Chưa chụp được ảnh.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='check-in-trung-tam-thuong-mai.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});}
  if(room.place.kind==='quan')labelButton(h,contentText(LABELS,'menu',interiorLang()),()=>openPhone('quan'));
  if(zone===2)labelButton(h,contentText(LABELS,'playerStalls',interiorLang()),()=>openPhone('quan'));
  if(pending)labelButton(h,contentText(LABELS,'retry',interiorLang()),()=>purchase(pending.action,pending));
  if(online){const form=e('form',undefined,h),input=e('input',undefined,form);input.maxLength=240;input.placeholder=tr('Chat gần trong phòng (6 m)','Nearby room chat (6 m)');input.setAttribute('aria-label',tr('Tin nhắn trong phòng','Room message'));const send=e('button',tr('Gửi','Send'),form);send.className='pc-btn';form.onsubmit=event=>{event.preventDefault();call({text:input.value},'/chat').then(()=>{input.value='';poll();}).catch(err=>game.ui.toast(friendly(err.message)));};}
  for(const type of ['keydown','keyup','pointerdown','pointermove','wheel'])h.addEventListener(type,event=>event.stopPropagation());
 }
 function render(renderer){if(external)return external.render(renderer);if(room?.place.kind==='shop4')try{if(!current(epoch)){return;}if(viewTier!==game.tier)updateView(room);}catch(error){game.ui.toast(friendly(error.message));leave().catch(()=>{});return;}view?.render(renderer);if(view){api.calls=renderer.info.render.calls;api.triangles=renderer.info.render.triangles;}}
 const offInteraction=addInteraction(pos=>closed||api.active?[]:places.filter(p=>Math.hypot(p.x-pos.x,p.z-pos.z)<4).map(p=>({kind:'interior',experienceSource:p.id,experienceKind:p.kind,label:`<b>E</b> — ${document.documentElement.lang==='en'?(p.kind==='shop'?'Go in':'Try this'):(p.kind==='shop'?'Vào quán':'Thử việc này')}: ${p.label}`,d:Math.hypot(p.x-pos.x,p.z-pos.z),run:()=>{document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:p.id}}));enter(p);}})));
 let last=0;const offFrame=on('frame',()=>{if(closed)return;syncShop4Places();if(performance.now()-last<400)return;last=performance.now();entrances.update();if(cache&&(cache.owner!==identity(cache.place)||cache.tier!==game.tier))dropCache();if(api.active){if(room?.place.kind==='shop4'){
   try{if(!current(epoch))return;if(!online&&!busy){const p=soloPlace({...room.place,...places.find(p=>p.id===room.place.id)});if(key(p)!==viewKey){updateView(soloSnapshot(room,p));mount();}}else if(viewKey!==key(room.place))updateView(room);}catch(error){game.ui.toast(friendly(error.message));leave().catch(()=>{});}
  }return;}const p=game.pState.pos,near=places.filter(d=>Math.hypot(p.x-d.x,p.z-d.z)<12).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];if(near)prefetch(near);else if(cache&&performance.now()-cachedAt>10000)dropCache();});
 game.ui.registerModal?.({blocking:true,isOpen:()=>api.active,close:leave});
 const keydown=event=>{if(!room||event.repeat||['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)||document.getElementById('phone')?.hidden===false)return;const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(steps[event.key]){event.preventDefault();move(...steps[event.key]).catch(err=>game.ui.toast(friendly(err.message)));}if(event.code==='KeyE'){const me=meIn(room);if(isKit(room.place)){const graph=graphFor();let node;try{node=graph.nodes[decodeCell(me.x,me.z)];}catch{}const entry=graph.nodes[graph.entry];if(node&&(node.activeMask&(1<<(graph.level-1)))&&Math.hypot(node.x-entry.x,node.z-entry.z)<=1.2)leave().catch(err=>game.ui.toast(friendly(err.message)));}else if(me.x<=2&&Math.abs(me.z-7)<=2)leave();else if(room.place.storyId==='tour_breakfast')api.tourSit?.();}};
 window.addEventListener('keydown',keydown);
 window.addEventListener('pagehide',()=>{if(closed)return;closed=true;++epoch;busy=false;clearInterval(timer);room=null;disposeView(view);view=null;viewKey=null;dropCache();panel?.remove();panel=null;offFrame?.();offInteraction?.();entrances.dispose();});
 return api;
}

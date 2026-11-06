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
const e=(tag,text,parent)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
export function initInteriors(game){
 const roomScene=(place,tier)=>getV2Enabled()&&place.kind==='shop4'?createShop4Scene(place,tier):createRoomScene(place,tier);
 const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
 const friendly=code=>({club_access_denied:tr('Chỉ thành viên hoặc khách được mời mới vào được trụ sở.','Only members and invited guests can enter the headquarters.'),online_required:tr('Vào máy chủ để ghé trụ sở Hội nhé.','Join a server to visit a club headquarters.'),door_far:tr('Đến gần cửa trụ sở rồi thử lại nhé.','Go closer to the headquarters door and try again.'),location_closed:tr('Trụ sở đã hết hạn thuê hoặc chưa mở.','The headquarters lease has ended or the room is closed.'),hq_room_full:tr('Trụ sở đã đủ người. Hãy chờ một chút nhé.','The headquarters is full. Please wait a moment.'),not_in_room:tr('Bạn đã rời phòng hoặc lời mời đã được thu hồi.','You have left the room or your invitation was revoked.')})[code]||code;
 const link=e('link',undefined,document.head);link.rel='stylesheet';link.href='css/interior.css';
 let room=null,view=null,panel=null,timer=null,epoch=0,busy=false,external=null,cache=null,cachedAt=0,online=false,account=null,pending=null;
 const entrances=createEntrances(game),places=entrances.places;
 const api={get active(){return !!room||!!external;},get snapshot(){return room;},places,render,enter,leave,setShop4Places(next=[]){if(!getV2Enabled())return;for(let i=places.length-1;i>=0;i--)if(places[i].id.startsWith('shop4:'))places.splice(i,1);for(const p of next)if(p?.kind==='shop4'&&p.id?.startsWith('shop4:'))places.push(p);},transition:fade,setQuanPlaces(stalls){for(let i=places.length-1;i>=0;i--)if(places[i].id.startsWith('quan:'))places.splice(i,1);for(const st of stalls){const base=placeById(st.facade);if(base&&st.open!==false&&st.mode!=='cart')places.push({...base,id:'quan:'+(st.account_id||'solo'),kind:'quan',label:st.name,owner:st.account_id||'solo'});}},setClubPlaces(clubPlaces=[]){for(let i=places.length-1;i>=0;i--)if(places[i].id.startsWith('club:'))places.splice(i,1);for(const p of clubPlaces)if(p?.id?.startsWith('club:'))places.push(p);entrances.setClubPlaces?.(clubPlaces);},get stats(){return {enterMs:api.enterMs,budget:view?.budget,prefetched:!!cache};},adopt(adapter){if(adapter)game.ui.closeDialogue?.();external=adapter;if(adapter&&cache){cache.view.dispose();cache=null;}game.audio?.setInterior?.(!!adapter);document.body.classList.toggle('interiorInside',!!adapter);},prefetch};game.interior=api;
 const button=(host,label,fn)=>{const b=e('button',label,host);b.className='pc-btn';b.type='button';b.onclick=()=>Promise.resolve().then(fn).catch(err=>game.ui.toast(friendly(err.message)));return b;};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function fade(fn){document.body.classList.add('interiorFade');await wait(180);try{return await fn();}finally{document.body.classList.remove('interiorFade');}}
 // Keep wire order across UI teardown/re-entry. A late leave must never delete
 // a newer join, including when the caller does not await the exit animation.
 let requests=Promise.resolve();
 function request(body,path='',expectedAccount=account){const next=requests.catch(()=>{}).then(()=>game.net.interior(path,body,expectedAccount));requests=next;return next;}
 async function call(body,path=''){if(!online)return null;const r=await request(body,path);if(!r.ok)throw Error(r.error);return r.data;}
 function prefetch(place){if(place.kind==='club')return;if(api.active||cache?.id===place.id)return;if(cache)cache.view.dispose();cache={id:place.id,view:roomScene(place,game.tier)};cachedAt=performance.now();}
 async function enter(place){
  if(place?.kind==='shop4'){if(!getV2Enabled())return;if(!game.net?.online){const owned=game.shop4?.state?.().places?.find(l=>l.id===place.lotId&&l.open);if(!owned){game.ui.toast(tr('Cửa hàng chưa mở.','The shop is closed.'));return;}}}
  if(api.active||busy)return;if(Math.hypot(game.pState.pos.x-place.x,game.pState.pos.z-place.z)>6){game.ui.toast('Đến gần cửa rồi bấm E để vào.');return;}busy=true;const token=++epoch,started=performance.now();online=!!game.net?.online;if(place.kind==='club'&&!online){busy=false;game.ui.toast(friendly('online_required'));return;}account=online?game.net.economyAccountId():null;try{pending=JSON.parse(sessionStorage.getItem('hp3d.interior.pending.'+(account||'solo')));}catch{pending=null;}
  try{const next=online?await call({action:'join',location:place.id}):{location:place.id,cell:0,shard:0,people:[{account_id:'solo',display_name:'Bạn',x:2,z:7,cell:0}],messages:[],phone:JSON.parse(localStorage.getItem('hp3d.interior.phone.solo.v1')||'null')};if(token!==epoch)return;
   await fade(()=>{if(token!==epoch)return;if(game.pState?.mounted)game.dismountNow?.();game.releaseKeys?.();game.ui.closeDialogue?.();closePhone();room={...next,place:next.club?{...place,...next.club,id:place.id,label:next.club.name}:place};view=cache?.id===place.id&&place.kind!=='club'?cache.view:roomScene(room.place,game.tier);if(cache&&cache.view!==view)cache.view.dispose();cache=null;view.update(room);mount();document.body.classList.add('interiorInside');game.audio?.setInterior?.(true);});
   if(token!==epoch)return;window.dispatchEvent(new CustomEvent('hp3d:interior:entered',{detail:{place:place.id}}));api.enterMs=performance.now()-started;document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source:place.id}}));if(!online||account===game.net?.economyAccountId?.())game.resident?.signal('interior:'+place.kind);if(online)timer=setInterval(poll,1500);
  }catch(err){if(token===epoch){room=null;view?.dispose();view=null;panel?.remove();panel=null;document.body.classList.remove('interiorInside');game.audio?.setInterior?.(false);if(online)await request({action:'leave'});}game.ui.toast(friendly(err.message));}finally{busy=false;}
 }
 async function leave(){
  if(external)return external.leave();game.tourInteriorSeated=false;delete api.tourSit;const leftPlace=room?.place.id;const wasOnline=online,oldAccount=account;++epoch;clearInterval(timer);timer=null;room=null;view?.dispose();view=null;panel?.remove();panel=null;document.body.classList.remove('interiorInside');game.audio?.setInterior?.(false);game.releaseKeys?.();
  if(wasOnline)await request({action:'leave'},'',oldAccount);if(leftPlace)window.dispatchEvent(new CustomEvent('hp3d:interior:left',{detail:{place:leftPlace}}));
 }
 let polling=false;
 async function poll(){if(!room||polling)return;polling=true;const token=epoch;try{
  if(account!==game.net?.economyAccountId?.())throw Error('account_changed');
  let next;
  try{next=await call({action:'poll'});}catch(err){
   if(token!==epoch||!room)return;
   // A transport outage can outlast the server lease. Rejoin the same place
   // through normal authority (door distance, membership, capacity and blocks).
   if(err.message!=='not_in_room')throw err;
   next=await call({action:'join',location:room.place.id});
  }
  if(token!==epoch||!room)return;const previous=JSON.stringify(room.club);room={...next,place:next.club?{...room.place,...next.club,id:room.place.id,label:next.club.name}:room.place};if(next.club&&previous!==JSON.stringify(next.club)){view?.dispose();view=roomScene(room.place,game.tier);}if(game.tourInteriorSeated){const seated=room.people.find(p=>p.account_id===(online?account:'solo'));if(seated)seated.seated=true;}view.update(room);if(JSON.stringify([room.items,room.club])!==itemSignature)mount();else refresh();
 }catch(err){if(token===epoch){if(['network','offline','service_unavailable','rate_limited'].includes(err.message))return;game.ui.toast(friendly(err.message));await leave();}}finally{polling=false;}}
 async function move(dx,dz,cell=room?.cell||0){if(!room||busy||game.tourInteriorSeated)return;busy=true;const token=epoch;try{const me=room.people.find(p=>p.account_id===(online?account:'solo')),x=Math.max(0,Math.min(23,me.x+dx)),z=Math.max(0,Math.min(15,me.z+dz));let next;
   if(online){
    // Walk through adjacent zones; the authority rejects skipping stairs.
    let from=room.cell||0;
    do{const step=from===cell?cell:from+Math.sign(cell-from);next=await call({action:'move',x,z,cell:step});if(token!==epoch||!room)return;room={...next,place:room.place};from=next.cell;}while(from!==cell);
   }else next={...room,cell,people:[{...me,x,z,cell}]};if(token!==epoch||!room)return;room={...next,place:room.place};view.update(room);mount();}finally{busy=false;}}
 let roster,chat,itemSignature='';
 function refresh(){if(!room||!roster)return;roster.textContent=`${online?'Người chơi':'Chơi một mình · có khách NPC'}: ${room.people.filter(p=>(p.cell||0)===room.cell).map(p=>p.display_name||'Bạn').join(', ')} · Phòng ${room.shard+1}`;chat.replaceChildren();for(const m of room.messages||[])e('p',`${m.name}: ${m.text}`,chat);}
 async function purchase(action,args){if(busy)return;busy=true;const token=epoch;try{if(pending&&(pending.action!==action||pending.item!==args.item||pending.game!==args.game))throw Error('Thử lại giao dịch đang chờ trước.');pending??={action,...args,requestId:crypto.randomUUID()};sessionStorage.setItem('hp3d.interior.pending.'+(account||'solo'),JSON.stringify(pending));let r;
  if(online)r=await call(pending);else{const key='hp3d.interior.solo.v1';let s;try{s=JSON.parse(localStorage.getItem(key));}catch{}s??={items:{}};const funds=readSoloFunds();s.balance=funds.balance;const good=GOODS.find(g=>g.id===pending.item),arcade=ARCADE[pending.game],price=good?.price||arcade?.price;if(!price||s.balance<price)throw Error('Ví chưa đủ tiền.');const won=good?true:crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*100<arcade.chance;s.balance-=price;if(won){const item=good?.id||'arcade_plush';if(item==='ingredients'||item.startsWith('food_')){let q;try{q=JSON.parse(localStorage.getItem('hp3d.quan.solo.v1'));}catch{}q??={};if(item==='ingredients'){if(!q.stall)throw Error('Mở quán trước khi mua nguyên liệu.');if(q.stall.ingredients>=80)throw Error('Túi nguyên liệu đầy.');q.stall.ingredients++;}else{q.food??={};q.food[item.slice(5)]=(q.food[item.slice(5)]||0)+1;}localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify(q));}else s.items[item]=(s.items[item]||0)+1;}const latest=readSoloFunds();latest.balance=s.balance;localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify(latest));delete s.balance;localStorage.setItem(key,JSON.stringify(s));r={won};}
  pending=null;sessionStorage.removeItem('hp3d.interior.pending.'+(account||'solo'));if(token===epoch){game.ui.toast(r.won?'Đã nhận đồ vào túi.':'Lượt chơi kết thúc, chưa nhận quà.');if(online)await poll();mount();}
 }catch(err){if(!['network','offline','service_unavailable','rate_limited','Thử lại giao dịch đang chờ trước.'].includes(err.message)){pending=null;sessionStorage.removeItem('hp3d.interior.pending.'+(account||'solo'));}throw err;}finally{busy=false;}}
 function mount(){itemSignature=JSON.stringify([room.items,room.club]);panel?.remove();panel=e('section',undefined,document.body);panel.className='interiorRoom pc-kit'+(room.place.kind==='club'?' clubHqRoom':'');panel.setAttribute('aria-label','Không gian bên trong');const h=e('div',undefined,panel);h.className='interiorControls';e('h2',room.place.label,h);e('p',tr('Ánh sáng trong nhà · Cửa ra bên trái','Indoor lighting · Exit on the left'),h);button(h,tr('Ra phố','Back to the street'),leave);for(const [label,dx,dz] of [['←',-1,0],['↑',0,-1],['↓',0,1],['→',1,0]])button(h,label,()=>move(dx,dz));
  if(getV2Enabled()&&room.place.kind==='shop4'){button(h,tr('Quản lý cửa hàng','Manage shop'),()=>openPhone('shop4'));e('p',tr('Mẫu nội thất đang chờ hoàn thiện.','Interior template in progress.'),h);roster=e('p','',h);chat=e('div',undefined,h);refresh();return;}
  if(room.place.storyId==='tour_breakfast')mountTourBreakfast({host:h,game,room,getRoom:()=>room,online,account,call,button,update:()=>view.update(room)});
  if(room.place.kind==='mall'){e('p','Tầng 1: mua sắm · Tầng 2: ẩm thực, vui chơi, sự kiện',h);for(const [i,label] of MALL_ZONES.entries())button(h,(i===room.cell?'● ':'')+label,()=>move(0,0,i));}
  if(room.place.kind==='club'&&room.club)mountClubRoom({host:h,room,call,button,refresh:poll,account});
  if(!online)e('p','Ví solo: '+readSoloFunds().balance.toLocaleString('vi-VN')+' đ',h);roster=e('p','',h);chat=e('div',undefined,h);chat.className='interiorChat';refresh();
  const zone=room.place.kind==='mall'?room.cell:room.place.kind==='club'?-1:room.place.kind==='quan'?2:room.place.type==='THỜI TRANG'?0:room.place.type==='ĐIỆN THOẠI'?5:room.place.type==='TẠP HOÁ'||room.place.type==='NHÀ THUỐC'?1:2;
  if(zone===0||zone===1)button(h,zone===0?'Phòng thử đồ / Trang phục':'Nội thất cho nhà',()=>openPhone('wallet'));
  for(const good of (room.place.kind==='quan'?[]:GOODS).filter(g=>zone===5?g.id.startsWith('phone_'):zone===1?['ingredients','supplies','medicine'].includes(g.id):zone===2?(g.id.startsWith('meal_')||g.id.startsWith('food_')):false))button(h,`${good.vi} · ${good.price.toLocaleString('vi-VN')} đ`,()=>purchase('buy',{item:good.id}));
  let inventory=room.items||[];if(!online){try{const s=JSON.parse(localStorage.getItem('hp3d.interior.solo.v1'));inventory=Object.entries(s?.items||{}).map(([item,quantity])=>({item,quantity}));}catch{}}
  const applyPhone=phone=>{const p=document.getElementById('phone');if(p){p.style.border=phone?.phone_case?'5px solid #d0a855':'';p.style.background=phone?.phone_wallpaper?'linear-gradient(145deg,#153d50,#427f7a)':'';}};applyPhone(room.phone);
  for(const owned of inventory){e('small',`${GOODS.find(g=>g.id===owned.item)?.vi||owned.item}: ${owned.quantity} · `,h);if(owned.item.startsWith('phone_'))button(h,'Dùng '+(GOODS.find(g=>g.id===owned.item)?.vi||owned.item),async()=>{if(online){const r=await call({action:'use',item:owned.item});room.phone=r.phone;}else{room.phone??={};room.phone[owned.item]=true;localStorage.setItem('hp3d.interior.phone.solo.v1',JSON.stringify(room.phone));}applyPhone(room.phone);});}
  if(zone===3)for(const [id,a] of Object.entries(ARCADE))button(h,`${a.vi} · ${a.price} đ · nhận quà ${a.chance}%`,()=>{if(pending)return game.ui.toast('Thử lại giao dịch đang chờ trước.');return playArcade(h,id,()=>purchase('play',{game:id}));});
  if(zone===4){button(h,'Sự kiện Hội',()=>openPhone('club'));button(h,'Chụp ảnh check-in',()=>{render(game.renderer);game.renderer.domElement.toBlob(blob=>{if(!blob)return game.ui.toast('Chưa chụp được ảnh.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='check-in-trung-tam-thuong-mai.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});}
  if(room.place.kind==='quan')button(h,'Thực đơn / Nấu và phục vụ',()=>openPhone('quan'));
  if(zone===2)button(h,'Quán của người chơi',()=>openPhone('quan'));
  if(pending)button(h,'Thử lại giao dịch đang chờ',()=>purchase(pending.action,pending));
  if(online){const form=e('form',undefined,h),input=e('input',undefined,form);input.maxLength=240;input.placeholder=tr('Chat gần trong phòng (6 m)','Nearby room chat (6 m)');input.setAttribute('aria-label',tr('Tin nhắn trong phòng','Room message'));const send=e('button',tr('Gửi','Send'),form);send.className='pc-btn';form.onsubmit=event=>{event.preventDefault();call({text:input.value},'/chat').then(()=>{input.value='';poll();}).catch(err=>game.ui.toast(friendly(err.message)));};}
  for(const type of ['keydown','keyup','pointerdown','pointermove','wheel'])h.addEventListener(type,event=>event.stopPropagation());
 }
 function render(renderer){if(external)return external.render(renderer);view?.render(renderer);if(view){api.calls=renderer.info.render.calls;api.triangles=renderer.info.render.triangles;}}
 addInteraction(pos=>api.active?[]:places.filter(p=>Math.hypot(p.x-pos.x,p.z-pos.z)<4).map(p=>({kind:'interior',label:`<b>E</b> — ${document.documentElement.lang==='en'?(p.kind==='shop'?'Go in':'Try this'):(p.kind==='shop'?'Vào quán':'Thử việc này')}: ${p.label}`,d:Math.hypot(p.x-pos.x,p.z-pos.z),run:()=>{document.dispatchEvent(new CustomEvent('hp3d:experience-start',{detail:{source:p.id}}));enter(p);}})));
 let last=0;on('frame',()=>{if(performance.now()-last<400)return;last=performance.now();entrances.update();if(api.active)return;const p=game.pState.pos,near=places.filter(d=>Math.hypot(p.x-d.x,p.z-d.z)<12).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];if(near)prefetch(near);else if(cache&&performance.now()-cachedAt>10000){cache.view.dispose();cache=null;}});
 game.ui.registerModal?.({blocking:true,isOpen:()=>api.active,close:leave});
 window.addEventListener('keydown',event=>{if(!room||event.repeat||['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)||document.getElementById('phone')?.hidden===false)return;const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(steps[event.key]){event.preventDefault();move(...steps[event.key]).catch(err=>game.ui.toast(friendly(err.message)));}if(event.code==='KeyE'){const me=room.people.find(p=>p.account_id===(online?account:'solo'));if(me.x<=2&&Math.abs(me.z-7)<=2)leave();else if(room.place.storyId==='tour_breakfast')api.tourSit?.();}});
 window.addEventListener('pagehide',()=>{clearInterval(timer);view?.dispose();cache?.view.dispose();entrances.dispose();});
 return api;
}

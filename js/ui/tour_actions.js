import {openPhone,closePhone} from '../phone/registry.js';
import {serveTourTea} from './tour_tea.js';

// Launch real existing activities. Acknowledgements never grant economic rewards.
export function createTourActions({ctx,qnet,solo,button,lang}) {
 const tr=(vi,en)=>lang()==='en'?en:vi;
 const emit=(name,detail={})=>window.dispatchEvent(new CustomEvent('hp3d:'+name,{detail}));
 const points={tour_lam:{x:-203,z:194},tour_lake:{x:-1000,z:360},tour_market:{x:-1059,z:200},tour_port:{x:829,z:-916},tour_opera:{x:22,z:66}};
 return {bind(q,step){
  if(q.version<=32)return;ctx.tourQuest=q.id;
  const e=step?.event, observation=step?.match?.event;
  if(e==='hp3d:interior:entered')button(tr('Vào quán bánh đa','Enter the noodle shop'),()=>{const place=ctx.interior?.places.find(p=>p.storyId==='tour_breakfast');if(place)ctx.interior.enter(place);},'tour-interior');
  if(e==='hp3d:interior:left')button(tr('Ra phố qua cửa quán','Leave by the door'),()=>ctx.interior?.leave(),'tour-leave');
  if(e==='hp3d:tour-ride-done')button(tr('Lên xe','Hop on'),async()=>{const {startTutorialRide}=await import('./tutorial3_ride.js');closePhone();if(!await startTutorialRide({ctx,qnet,solo,step:step.match.id,points}))ctx.ui.toast(tr('Đến gần điểm đón, xuống xe rồi thử lại.','Reach the pickup, dismount and try again.'));},'tour-ride');
  if(e==='hp3d:contact:ride')button(tr('Mở Danh bạ','Open Contacts'),()=>openPhone('contacts'),'tour-contact');
  if(e==='hp3d:talent:chosen')button(tr('Xem và chọn nhánh Thiên phú','View and choose a talent branch'),()=>openPhone('talents'),'tour-talent');
  if(e==='hp3d:quan:ingredients'||e==='hp3d:quan:sale'||observation?.startsWith('quan:'))button(tr('Mở xe đẩy','Open the cart'),()=>openPhone('quan',{mode:'cart',point:'cho_sat'}),'tour-cart');
  if(e==='hp3d:stamp-added')button(tr('Mở Sổ tem','Open Stamp Book'),()=>{emit('stamp',{id:'stamp.quanhoa'});openPhone('tour-stamps');},'tour-stamps');
  if(observation==='coach:motorbike')button(tr('Gọi xe máy · đi qua phố Tam Bạc','Call your motorbike · via Tam Bạc Street'),async()=>{const {setDestination}=await import('../map2/index.js');ctx.tourViaTamBac=true;setDestination({x:-1202,z:310,label:'Phố Tam Bạc'});ctx.callMoto?.();},'tour-motorbike');
  if(observation==='vehicle:dismount')button(tr('Xuống xe','Dismount'),()=>ctx.dismountNow?.(),'tour-dismount');
  if(observation?.startsWith('coach:')&&['coach:destination','coach:search','coach:follow'].includes(observation))button(tr('Mở Bản đồ','Open Map'),async()=>{const {setDestination}=await import('../map2/index.js');if(observation==='coach:destination'){const p=q.id==='story.1.3'?{x:-16,z:138}:{x:-208,z:190};setDestination({...p,label:q.id==='story.1.3'?'Quán Hoa':'Lê Chân'});}openPhone('maps');},'tour-map');
  if(observation==='seat:sat')button(tr('Ngồi bàn trà','Sit at the tea table'),async()=>{const {sitAt,pickSeat}=await import('./bench.js');const seat=pickSeat(ctx.pState.pos.x,ctx.pState.pos.z);if(seat)sitAt(ctx,seat.i,seat.seat);},'tour-tea-seat');
  if(observation==='life:cafe-drink')button(tr('Nhận trà Linh mời','Accept Linh’s tea'),()=>{if(ctx.pState.sit){serveTourTea(ctx);ctx.ui.toast(tr('Linh mời hai cốc trà đá.','Two iced teas, on Linh.'));emit('tour-observation',{event:'life:cafe-drink'});}},'tour-tea');
 }};
}

// G8 queue view shares the shop4 app slot; no extra phone registration.
import {mountI1Phone} from '../v2/phone/lifecycle.js';
export const QUEUE_TEXT=Object.freeze({vi:{title:'Hàng chờ mặt tiền',back:'Cửa hàng của bạn',solo:'Chơi một mình: không cần xếp hàng.',position:'Vị trí',join:'Xếp hàng',leave:'Rời hàng',offer:'Có chỗ dành cho bạn',accept:'Nhận thuê',buy:'Nhận mua',decline:'Nhường lượt',remaining:'Còn',realDays:'ngày thật',realHours:'giờ thật',realMinutes:'phút thật',limit:'Chọn tối đa 2 khu. Cần bậc Thợ cả và xe đẩy hoặc sạp đang mở.'},en:{title:'Front queue',back:'Your shops',solo:'Solo: no queue is needed.',position:'Position',join:'Join queue',leave:'Leave queue',offer:'A place is reserved for you',accept:'Accept rental',buy:'Accept purchase',decline:'Decline',remaining:'Time left',realDays:'real days',realHours:'real hours',realMinutes:'real minutes',limit:'Choose up to 2 zones. A master rank and an open cart or stall are required.'}});

export function mountQueue(host,options){
 const {view,state,send,lang='vi',onBack,zones=[]}=options;
 if(!view)return mountI1Phone(host,{lang}, {}, {app:'shop4',title:'',enabled:options.enabled??true,initialize:mounted=>mountQueue(mounted.content,{...options,view:mounted})});
 const t=QUEUE_TEXT[lang]??QUEUE_TEXT.vi,{node,card,button}=view,root=node(host,'section',undefined,'i1-phone-stack');root.dataset.screen='queue';
 node(root,'h3',t.title);button(root,t.back,onBack);
 if(state.solo){card('EmptyState',{title:t.solo,body:t.limit,action:false},root);return ()=>root.remove();}
 const startedAt=performance.now(),serverNow=state.serverNow;
 const remaining=expiry=>Math.max(0,expiry-serverNow-(performance.now()-startedAt));
 const zoneName=zone=>zones.find(z=>z.id.toLowerCase()===zone.toLowerCase())?.name?.[lang]??(zone==='cho_sat'?'Chợ Sắt':zone.toUpperCase());
 let disposed=false;
 const current=()=>!disposed&&view.current();
 node(root,'p',t.limit);
 for(const [zone,position]of Object.entries(state.queues??{})){
  const name=zoneName(zone);
  if(!position){const panel=node(root,'section',undefined,'i1-phone-panel');node(panel,'h3',name);button(panel,t.join,()=>send('queue_join',{zone}));continue;}
  const row=card('QueueCard',{state:'waiting',title:name,position},root);
  for(const [i,line]of row.querySelectorAll('.v2k-detail').entries()){
   if(i===0)line.textContent=`${t.position}: ${position}`;else line.remove();
  }
  const b=row.querySelector('[data-action="leave"]');b.onclick=()=>view.run(()=>send('queue_leave',{zone}));
 }
 const clocks=[];
 const labelOffer=({row,prices,stall},remainingMs)=>{
  if(stall)row.querySelector('[data-action="buy"]')?.remove();
  const line=row.querySelector('.v2k-detail');
  if(line){const minutes=Math.ceil(remainingMs/60000),hours=Math.floor(remainingMs/3600000),days=Math.floor(hours/24);
   const duration=days?`${days} ${t.realDays} ${hours%24} ${t.realHours}`:remainingMs>3600000?`${hours} ${t.realHours}`:`${minutes} ${t.realMinutes}`;
   line.textContent=`${t.remaining}: ${duration}`;}
  for(const [action,label]of [['buy',t.buy],['rent',t.accept]]){
   const button=row.querySelector(`[data-action="${action}"]`);if(!button)continue;
   node(row,'p',prices[action]);button.textContent=label;
  }
 };
 function paintOffer(record,remainingMs){
  view.kit.update(record.row,{remainingMs,state:remainingMs>0?'offered':'expired'});
  bindOffer(record,remainingMs);
 }
 function activeOffer(record){
  if(!current())return false;
  if(remaining(record.expiry)>0)return true;
  paintOffer(record,0);return false;
 }
 function bindOffer(record,remainingMs){
  labelOffer(record,remainingMs);
  for(const [action,kind,args]of [['rent','offer_accept',{hold:'rent'}],['buy','offer_accept',{hold:'buy'}],['decline','offer_decline',{}]]){
   const b=record.row.querySelector(`[data-action="${action}"]`);if(!b)continue;
   // Every G14 repaint replaces controls. Keep onclick for direct consumers,
   // and recheck the deadline when a saved or deferred callback executes.
   b.onclick=()=>{
    if(b.disabled||!activeOffer(record))return;
    return view.run(()=>{if(!b.disabled&&activeOffer(record))return send(kind,{lotId:record.lotId,...args});});
   };
  }
 }
 for(const offer of state.offers??[]){
  const stall=offer.zone===(state.catalog??view.tables.shops)?.queue?.stallZone,kind=stall?'stall':'front';
  const catalog=state.catalog?.places?.find?.(p=>p.id===kind)??view.tables.shops?.places?.find(p=>p.id===kind);
  const remainingMs=remaining(offer.expiresAt);
  const row=card('QueueCard',{state:remainingMs>0?'offered':'expired',title:zoneName(offer.zone),wallet:state.wallet,buyPrice:catalog?.buy,rentPrice:catalog?.rentPerOpenDay,remainingMs},root);
  if(stall)row.querySelector('[data-action="buy"]')?.remove();
  // Capture the kit's canonical catalogue amounts before replacing labels.
  const prices=Object.fromEntries(['buy','rent'].map(action=>[action,row.querySelector(`[data-action="${action}"]`)?.textContent]));
  const record={row,lotId:offer.lotId,expiry:offer.expiresAt,stall,prices};
  clocks.push(record);bindOffer(record,remainingMs);
 }
 const update=()=>{if(!current())return;for(const record of clocks)paintOffer(record,remaining(record.expiry));};
 const timer=clocks.length?setInterval(update,1000):null;
 return ()=>{if(disposed)return;disposed=true;clearInterval(timer);root.remove();};
}

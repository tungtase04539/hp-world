// G8 queue view shares the shop4 app slot; no extra phone registration.
import {mountI1Phone} from '../v2/phone/lifecycle.js';
export const QUEUE_TEXT=Object.freeze({vi:{title:'Hàng chờ mặt tiền',back:'Cửa hàng của bạn',solo:'Chơi một mình: không cần xếp hàng.',position:'Vị trí',join:'Xếp hàng',leave:'Rời hàng',offer:'Có chỗ dành cho bạn',accept:'Nhận thuê',buy:'Nhận mua',decline:'Nhường lượt',remaining:'Còn',limit:'Chọn tối đa 2 khu. Cần bậc Thợ cả và xe đẩy hoặc sạp đang mở.'},en:{title:'Front queue',back:'Your shops',solo:'Solo: no queue is needed.',position:'Position',join:'Join queue',leave:'Leave queue',offer:'A place is reserved for you',accept:'Accept rental',buy:'Accept purchase',decline:'Decline',remaining:'Time left',limit:'Choose up to 2 zones. A master rank and an open cart or stall are required.'}});

export function mountQueue(host,options){
 const {view,state,send,lang='vi',onBack,zones=[]}=options;
 if(!view)return mountI1Phone(host,{lang}, {}, {app:'shop4',title:'',enabled:options.enabled??true,initialize:mounted=>mountQueue(mounted.content,{...options,view:mounted})});
 const t=QUEUE_TEXT[lang]??QUEUE_TEXT.vi,{node,card,button}=view,root=node(host,'section',undefined,'i1-phone-stack');root.dataset.screen='queue';
 node(root,'h3',t.title);button(root,t.back,onBack);
 if(state.solo){card('EmptyState',{title:t.solo,body:t.limit,action:false},root);return ()=>root.remove();}
 node(root,'p',t.limit);
 for(const [zone,position]of Object.entries(state.queues??{})){
  const name=zones.find(z=>z.id.toLowerCase()===zone)?.name?.[lang]??(zone==='cho_sat'?'Chợ Sắt':zone.toUpperCase());
  if(!position){const panel=node(root,'section',undefined,'i1-phone-panel');node(panel,'h3',name);button(panel,t.join,()=>send('queue_join',{zone}));continue;}
  const row=card('QueueCard',{state:'waiting',title:name,position,etaMs:state.queueEtaMs?.[zone]},root);
  row.querySelector('.v2k-detail').textContent=`${t.position}: ${position}`;
  const b=row.querySelector('[data-action="leave"]');b.onclick=()=>view.run(()=>send('queue_leave',{zone}));
 }
 const clocks=[];
 const labelOffer=(row,offer,remainingMs)=>{
  const line=row.querySelector('.v2k-detail');
  if(line){const minutes=Math.floor(remainingMs/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
   line.textContent=`${t.remaining}: ${days}${lang==='en'?'d':' ngày'} ${hours}${lang==='en'?'h':' giờ'}`;}
  for(const [action,label]of [['buy',t.buy],['rent',t.accept]]){
   const button=row.querySelector(`[data-action="${action}"]`);if(!button)continue;
   node(row,'p',button.textContent);button.textContent=label;
  }
 };
 for(const offer of state.offers??[]){
  const kind=offer.zone===state.catalog?.queue?.stallZone?'stall':'front';
  const catalog=state.catalog?.places?.find?.(p=>p.id===kind)??view.tables.shops?.places?.find(p=>p.id===kind);
  const row=card('QueueCard',{state:'offered',title:offer.zone.toUpperCase(),wallet:state.wallet,buyPrice:catalog?.buy,rentPrice:catalog?.rentPerOpenDay,remainingMs:Math.max(0,offer.expiresAt-state.serverNow)},root);
  clocks.push([row,offer.expiresAt]);
  for(const [action,kind,args]of [['rent','offer_accept',{hold:'rent'}],['buy','offer_accept',{hold:'buy'}],['decline','offer_decline',{}]]){
   const b=row.querySelector(`[data-action="${action}"]`);if(!b)continue;
   if(action==='buy'&&offer.zone===state.catalog?.queue?.stallZone){b.remove();continue;}
   b.onclick=()=>{if(!b.disabled&&view.current())return view.run(()=>send(kind,{lotId:offer.lotId,...args}));};
  }
  labelOffer(row,offer,Math.max(0,offer.expiresAt-state.serverNow));
 }
 const offset=state.serverNow-Date.now();
 const update=()=>{if(!view.current())return;for(const [i,[row,expiry]]of clocks.entries()){const remainingMs=Math.max(0,expiry-Date.now()-offset);view.kit.update(row,{remainingMs,state:remainingMs?'offered':'expired'});
  if(state.offers[i].zone===state.catalog?.queue?.stallZone)row.querySelector('[data-action="buy"]')?.remove();
  labelOffer(row,state.offers[i],remainingMs);
  // G14 update retains roots, so delegated actions survive the clock repaint.
 }};
 // Delegate instead of assigning to nodes replaced by G14 update.
 for(const [row]of clocks)row.addEventListener('click',e=>{const b=e.target.closest?.('[data-action]');if(!b||b.disabled||!view.current())return;
  // The initial button has its handler; after update, dispatch the same command.
  if(b.onclick)return;const offer=state.offers[clocks.findIndex(v=>v[0]===row)],action=b.dataset.action;
  if(action==='buy'&&offer.zone===state.catalog?.queue?.stallZone)return;
  if(action==='rent'||action==='buy')void view.run(()=>send('offer_accept',{lotId:offer.lotId,hold:action==='rent'?'rent':'buy'}));
  if(action==='decline')void view.run(()=>send('offer_decline',{lotId:offer.lotId}));
 });
 const timer=clocks.length?setInterval(update,1000):null;
 return ()=>{clearInterval(timer);root.remove();};
}

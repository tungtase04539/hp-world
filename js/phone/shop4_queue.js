// G8 queue view shares the shop4 app slot; no extra phone registration.
export const QUEUE_TEXT=Object.freeze({vi:{title:'Hàng chờ mặt tiền',back:'Cửa hàng của bạn',solo:'Chơi một mình: không cần xếp hàng.',position:'Vị trí',join:'Xếp hàng',leave:'Rời hàng',offer:'Có chỗ dành cho bạn',accept:'Nhận thuê',buy:'Nhận mua',decline:'Nhường lượt',remaining:'Còn',limit:'Chọn tối đa 2 khu. Cần bậc Thợ cả và xe đẩy hoặc sạp đang mở.'},en:{title:'Front queue',back:'Your shops',solo:'Solo: no queue is needed.',position:'Position',join:'Join queue',leave:'Leave queue',offer:'A place is reserved for you',accept:'Accept rental',buy:'Accept purchase',decline:'Decline',remaining:'Time left',limit:'Choose up to 2 zones. A master rank and an open cart or stall are required.'}});
const el=(host,tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;host.append(n);return n;};
export function mountQueue(host,{state,send,lang='vi',onBack,zones=[]}){
 const t=QUEUE_TEXT[lang]??QUEUE_TEXT.vi,root=el(host,'section');root.className='shop4-queue';root.dataset.screen='queue';
 el(root,'h3',t.title);const button=(p,label,fn)=>{const b=el(p,'button',label);b.className='pc-btn';b.type='button';b.onclick=fn;return b;};
 button(root,t.back,onBack);
 if(state.solo){el(root,'p',t.solo);return ()=>root.remove();}
 el(root,'p',t.limit);
 for(const [zone,position]of Object.entries(state.queues??{})){
  const row=el(root,'div');row.className='shop4-card';const name=zones.find(z=>z.id.toLowerCase()===zone)?.name?.[lang]??(zone==='cho_sat'?'Chợ Sắt':zone.toUpperCase());
  el(row,'strong',name);el(row,'p',`${t.position}: ${position||'—'}`);
  button(row,position?t.leave:t.join,()=>send(position?'queue_leave':'queue_join',{zone}));
 }
 const clocks=[];
 for(const offer of state.offers??[]){const row=el(root,'article');row.className='shop4-card';el(row,'h4',t.offer);el(row,'p',offer.zone.toUpperCase());const clock=el(row,'p');clocks.push([clock,offer.expiresAt]);
  button(row,t.accept,()=>send('offer_accept',{lotId:offer.lotId,hold:'rent'}));if(offer.zone!==state.catalog?.queue?.stallZone)button(row,t.buy,()=>send('offer_accept',{lotId:offer.lotId,hold:'buy'}));button(row,t.decline,()=>send('offer_decline',{lotId:offer.lotId}));
 }
 const offset=state.serverNow-Date.now();const update=()=>{for(const [clock,expiry]of clocks){const seconds=Math.max(0,Math.ceil((expiry-Date.now()-offset)/1000));clock.textContent=`${t.remaining}: ${Math.floor(seconds/86400)}d ${Math.floor(seconds%86400/3600)}h ${Math.floor(seconds%3600/60)}m`;}};
 update();const timer=clocks.length?setInterval(update,1000):null;return ()=>{clearInterval(timer);root.remove();};
}

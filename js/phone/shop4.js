import {mountI1Phone,unwrapPhoneResult} from '../v2/phone/lifecycle.js';
import {PriceBandModel} from '../ui/v2kit.js';
import {createSoloShop4} from '../v2/solo/shop4.js';
import {basePrice,helperLimit,usableLevel} from '../shared/v2/shop_sim.js';
import {v2InteriorPlaces} from '../shared/interior.js';
import {cleanQuanName} from '../shared/quan.js';
import {isBrand,brandWatchHit} from '../brands.js';
import {mountQueue} from './shop4_queue.js';
import {gameHourFloat} from '../shared/v2/clock.js';
const clients=new WeakMap();
export const SHOP4_TEXT=Object.freeze({
 vi:{title:'Cửa hàng của bạn',loading:'Đang tải cửa hàng…',queue:'Hàng chờ',wallet:'Ví',till:'Két',collect:'Thu két',buyCart:'Mua xe đẩy',rent:'Thuê',buy:'Mua',open:'Mở cửa',close:'Đóng cửa',menu:'Mặt hàng và giá',hours:'Giờ mở cửa',save:'Lưu',helper:'Người phụ việc',upgrade:'Nâng cấp',level:'Cấp cửa hàng',available:'Chỗ còn trống',empty:'Bạn chưa có chỗ bán. Thuê một sạp chợ hoặc mua xe đẩy để bắt đầu.',counter:'Tự đứng quầy',enter:'Vào cửa hàng',restock:'Nhập 10 phần nguyên liệu',decor:'Đặt đồ từ kho',notices:'Thông báo',refresh:'Tải lại',retry:'Thử lại giao dịch đang chờ',next:'Xem thêm',fee:'Chi phí mỗi ngày mở',unavailable:'Chưa tải được cửa hàng. Bạn thử lại nhé.',saved:'Đã lưu.',counter_unavailable:'Ca đứng quầy đang được chuẩn bị.',insufficient_funds:'Ví chưa đủ tiền.',price_out_of_band:'Giá cần nằm trong khoảng cho phép.',helper_limit:'Số người phụ việc vượt giới hạn cấp cửa hàng.',play_day_required:'Chơi đủ 10 phút hôm nay để mở lại cửa hàng.',place_invalid:'Chọn vỉa hè trống, cách xe khác ít nhất 15 m và không chắn cửa.',pending:'Hãy thử lại giao dịch đang chờ trước.',notice7:'Cửa hàng đã lâu chưa hoạt động. Hãy trở lại mở bán để giữ chỗ.',notice12:'Chỗ bán sắp được thu hồi. Hãy trở lại mở bán để giữ chỗ.',soloQueue:'Chơi một mình: các mặt tiền còn trống và không có hàng chờ.'},
 en:{title:'Your shops',loading:'Loading shops…',queue:'Queue',wallet:'Wallet',till:'Till',collect:'Collect till',buyCart:'Buy cart',rent:'Rent',buy:'Buy',open:'Open',close:'Close',menu:'Menu and price',hours:'Opening hours',save:'Save',helper:'Helpers',upgrade:'Upgrade',level:'Shop level',available:'Available places',empty:'You have no shop yet. Rent a market stall or buy a cart to begin.',counter:'Work the counter',enter:'Enter shop',restock:'Stock 10 ingredient portions',decor:'Place an item from storage',notices:'Notices',refresh:'Refresh',retry:'Retry pending transaction',next:'Show more',fee:'Cost per open day',unavailable:'Could not load shops. Please retry.',saved:'Saved.',counter_unavailable:'Counter shifts are being prepared.',insufficient_funds:'Your wallet has insufficient funds.',price_out_of_band:'Choose a price within the allowed band.',helper_limit:'Too many helpers for this shop level.',play_day_required:'Play for 10 minutes today to reopen the shop.',place_invalid:'Choose a clear sidewalk, at least 15 m from other carts and clear of doors.',pending:'Retry the pending transaction first.',notice7:'Your shop has been inactive. Return and sell to keep the place.',notice12:'Your place will soon be reclaimed. Return and sell to keep it.',soloQueue:'Solo: fronts are vacant and no queue is needed.'},
});
export function shop4Sign(typeName,playerName){
 const raw=String(playerName??'').split('#')[0],name=cleanQuanName(raw);
 return `${typeName}${name&&!isBrand(name)&&!brandWatchHit(name)?' · '+name:''}`;
}
const node=(host,tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;host?.append(n);return n;};
export async function prepareShop4(ctx,params={},readyClient){
 const game=ctx.game??ctx;
 // Integrated mounts always supply the real readiness result. The separately
 // exported producer client also supports direct callers without a world ctx.
 if(readyClient){
  const ready=readyClient,adapter=!game.net?.online?game.v2.solo?.('shop4'):null;
  if(adapter)return {adapter,tables:ready.content.tables,account:'solo',current:ready.current,
   state:()=>adapter.state(),command:body=>adapter.command(body)};
  if(params.api)return params.api;
  if(!game.net?.online||!ready.ports?.request)throw Error('shop4_adapter_unavailable');
  const request=async body=>unwrapPhoneResult(await ready.ports.request({method:body?'POST':'GET',path:'/v1/shop4'+(body?'/command':''),...(body?{body}:{})}));
  return {tables:ready.content.tables,account:ready.ports.account,current:ready.current,state:()=>request(),command:request};
 }
 if(params.api)return params.api;
 if(clients.has(game)){const existing=await clients.get(game);if(existing.current?.()!==false)return existing;clients.delete(game);}
 const pending=(async()=>{
  const tables=Object.fromEntries(await Promise.all(['economy','shops','fleet','jobs','places'].map(async name=>{const r=await fetch(new URL(`../../content/v2/${name}.json`,import.meta.url));if(!r.ok)throw Error('unavailable');return [name,await r.json()];})));
  if(ctx.solo??!game.net?.online){
   const {initSolo}=await import('../v2/solo/index.js'),shared=await initSolo({tables});if(!shared.ok)throw Error('unavailable');
   // Boot supplies the registry MODULE; init(game) returns its SoloStore registry.
   const registry=typeof game.v2?.registerSolo==='function'?game.v2:game.v2?.init?.(game);
   const adapter=registry?.solo?.('shop4')??createSoloShop4({store:shared.store,wallet:shared.wallet,tables,registry,
    position:()=>{const p=game.pState?.pos;return p?{x:p.x,z:p.z,at:Date.now(),room:game.interior?.snapshot?.location,sidewalk:game.shop4Geometry?.sidewalk?.(p.x,p.z)===true}:null;},
    frontDoors:()=>game.shop4Geometry?.frontDoors?.()??[],hotspots:()=>game.shop4Geometry?.hotspots?.()??[]});
   game.shop4=adapter;
   return {tables,adapter,account:'solo',current:()=>!game.net?.online,state:()=>adapter.state(),command:b=>adapter.command(b)};
  }
  const net=ctx.net??game.net,account=net?.economyAccountId?.();if(!account)throw Error('unavailable');
  // Reuse the existing session module's shared refresh lock/store; never read or log credentials here.
  const {createSession}=await import('../net/session.js'),session=createSession(net.cfg);
  const current=()=>net.online&&net.economyAccountId()===account;
  const request=async body=>{
   if(!current())throw Error('account_changed');
   if(typeof net.shop4==='function'){const r=await net.shop4(body,account);return r.data??r;}
   const token=await session.accessToken();if(!current()||session.account?.id!==account||!token)throw Error('unauthorized');
   let response,result;
   try{response=await fetch(net.cfg.http+'/v1/shop4'+(body?'/command':''),{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});result=await response.json();}
   catch{throw Error('network');}
   if(!current())throw Error('account_changed');if(!response.ok)throw Error(result.error??'unavailable');return result;
  };
  return {tables,account,current,state:()=>request(),command:request};
 })().catch(error=>{clients.delete(game);throw error;});clients.set(game,pending);return pending;
}
export function mount(host,ctx={},params={}){
 const lang=ctx.lang==='en'?'en':'vi';
 return mountI1Phone(host,ctx,params,{app:'shop4',title:SHOP4_TEXT[lang].title,error:SHOP4_TEXT[lang].unavailable,async initialize(view){
 const text=SHOP4_TEXT[lang],game=ctx.game??ctx,copy=k=>text[k]??text.unavailable;
 const root=view.root,status=view.status,content=view.content;let alive=true,busy=false,api,state,queueOff=null,screen=params.screen??'own',limit=8,pending=null,poll=null,heartbeat=null;
 const current=()=>alive&&view.current()&&(!api||api.current?.()!==false);
 const message=key=>{if(!current())return;if(['unavailable','network','timeout','service_unavailable'].includes(key))view.error(Error(key),reload);else view.message(copy(key));};
 const button=(p,label,fn,disabled=false)=>view.button(p,label,fn,{disabled:disabled||busy});
 const pendingKey=()=>`hp3d.shop4.pending.${api.account}`;
 const remember=()=>{try{if(pending)sessionStorage.setItem(pendingKey(),JSON.stringify(pending));else sessionStorage.removeItem(pendingKey());}catch{}};
 async function send(kind,args={}){
  if(!current()||busy)return;const body={kind,requestId:crypto.randomUUID(),...args};
  if(pending&&JSON.stringify({...pending,requestId:null})!==JSON.stringify({...body,requestId:null})){message('pending');return;}
  pending??=body;remember();busy=true;
  try{const result=await api.command(pending);if(!current())return;if(result?.ok===false)throw Error(result.code??result.error);
   pending=null;remember();message('saved');await reload();return result;
  }catch(error){if(current()&&!['network','timeout','unavailable','service_unavailable'].includes(error.message)){pending=null;remember();}message(error.message);}
  finally{busy=false;if(current()&&state)render();}
 }
 const titleFor=place=>shop4Sign(api.tables.shops.types.find(type=>type.id===place.shopType)?.name?.[lang]??(place.kind==='cart'?(lang==='en'?'Cart':'Xe đẩy'):place.kind==='stall'?'Chợ Sắt':(lang==='en'?'Front':'Mặt tiền')),game.net?.hudIdentity?.().playerName??(lang==='en'?'You':'Bạn'));
 const roomPlaces=holders=>v2InteriorPlaces(api.tables,{holders,lotDoor:id=>game.shop4Geometry?.lotDoor?.(id)??null}).map(place=>{const label=titleFor(place);return {...place,label,sign:label,gameHour:()=>game.dayNight?.frozen?game.dayNight.hours:gameHourFloat(game.net?.weatherClock?.()?.now??Date.now())};});
 async function reload(){if(!current())return;try{const result=await api.state();if(!current())return;if(result?.ok===false)throw Error(result.code);state=result.data??result;game.interior?.setShop4Places?.(roomPlaces(state.places));render();}catch(error){message(error.message);}}
 const money=view.kit.money;
 function render(){
  if(!current())return;queueOff?.();queueOff=null;view.paint(content,()=>{
  if(screen==='queue'){queueOff=mountQueue(content,{view,state,send,lang,zones:api.tables.places?.zones,onBack:()=>{screen='own';render();}});return;}
  const head=node(content,'div',null,'shop4-actions');button(head,copy('queue'),()=>{screen='queue';render();});button(head,copy('refresh'),reload);
  if(pending)button(content,copy('retry'),()=>send(pending.kind,Object.fromEntries(Object.entries(pending).filter(([key])=>!['kind','requestId'].includes(key)))));
  node(content,'p',`${copy('wallet')}: ${money(state.wallet)} · ${copy('level')}: ${state.level}`);
  button(content,`${copy('buyCart')} · ${money(api.tables.shops.places.find(p=>p.id==='cart').buy)}`,()=>send('buy_cart'));
  const upgrade=api.tables.shops.upgrades.find(u=>u.level===state.level+1);if(upgrade)button(content,`${copy('upgrade')} · ${money(upgrade.price)}`,()=>send('upgrade'));
  if(!state.places.length)view.card('EmptyState',{title:copy('empty'),body:copy('buyCart'),action:false},content);
  for(const place of state.places){
   const card=view.card('TillWidget',{value:place.till,cap:state.cap,total:view.adapter('passive')?.load?.().earned,totalCap:api.tables.shops.passiveTotal,level:state.level},content);card.dataset.lotId=place.id;
   node(card,'h3',titleFor(place));
   const collect=card.querySelector('[data-action="collect"]');collect.disabled||=busy;collect.onclick=()=>{if(!collect.disabled&&current())return view.run(()=>send('collect',{lotId:place.id}));};
   const actions=node(card,'div',null,'shop4-actions');button(actions,copy(place.open?'close':'open'),()=>send(place.open?'close':'open',{lotId:place.id}));
   const detail=node(card,'details'),summary=node(detail,'summary',copy('menu'));
   const select=node(detail,'select');select.setAttribute('aria-label',copy('menu'));
   for(const row of api.tables.shops.types){const option=node(select,'option',row.name[lang]);option.value=row.id;}select.value=place.shopType??api.tables.shops.types[0].id;
   const range=node(detail,'input');range.type='range';range.min=api.tables.shops.priceBand[0];range.max=api.tables.shops.priceBand[1];range.step='.01';range.value=place.priceFactor??1;range.setAttribute('aria-label',lang==='en'?'Sale price':'Giá bán');
   const quote=()=>Math.round(basePrice(api.tables,select.value)*Number(range.value));
   const band=view.card('PriceBand',{factor:Number(range.value),price:quote()},detail);
   const show=()=>{view.kit.update(band,{factor:Number(range.value),price:quote()});wirePrice();};
   function wirePrice(){const model=PriceBandModel({factor:Number(range.value),price:quote()},{tables:api.tables,lang});
    for(const action of ['decrease','increase']){const control=band.querySelector(`[data-action="${action}"]`);if(control)control.onclick=()=>{if(control.disabled||!current())return;range.value=model.steps[model.index+(action==='increase'?1:-1)];show();};}}
   // Existing 1% fine adjustment is preserved. G14's buttons use its own 5%
   // model; custom existing factors are never rounded on load or on Save.
   wirePrice();range.oninput=show;select.onchange=()=>{range.value=1;show();};
   button(detail,copy('save'),()=>send('menu',{lotId:place.id,shopType:select.value,price:quote()}));
   const hours=node(detail,'div',null,'shop4-actions');node(hours,'label',copy('hours'));const start=node(hours,'input'),end=node(hours,'input');for(const n of [start,end]){n.type='number';n.min=0;n.max=23;}start.value=place.hours?.start??6;end.value=place.hours?.end??18;start.setAttribute('aria-label',lang==='en'?'Opening hour':'Giờ mở');end.setAttribute('aria-label',lang==='en'?'Closing hour':'Giờ đóng');button(detail,copy('save'),()=>send('hours',{lotId:place.id,start:Number(start.value),end:Number(end.value)}));
   const helpers=node(detail,'select');helpers.setAttribute('aria-label',copy('helper'));for(let i=0;i<=helperLimit(api.tables,usableLevel(api.tables,state.level,place.kind));i++){const o=node(helpers,'option',`${i} ${copy('helper')}`);o.value=i;}helpers.value=place.helpers??0;button(detail,copy('save'),()=>send('helpers',{lotId:place.id,count:Number(helpers.value)}));
   button(detail,copy('restock'),()=>send('restock',{lotId:place.id,quantity:10}),!place.shopType);
   const items=(state.storage??[]).filter(item=>item.kind==='decor');for(const item of items)button(detail,copy('decor')+': '+item.id,()=>send('decor',{lotId:place.id,item:item.id}));
   if(place.kind!=='cart'&&place.open){const door=game.shop4Geometry?.lotDoor?.(place.id);if(door)button(actions,copy('enter'),()=>game.interior.enter(roomPlaces([place])[0]));}
   button(actions,copy('counter'),async()=>{
    if(typeof game.startShop4Counter!=='function'){message('counter_unavailable');return;}
    const shift=await send('counter_start',{lotId:place.id});if(!shift)return;
    heartbeat=setInterval(()=>send('counter_heartbeat',{shiftId:shift.shiftId}),15000);
    try{const events=await game.startShop4Counter(shift);if(current()&&events)await send('counter_submit',{shiftId:shift.shiftId,events});}finally{clearInterval(heartbeat);}
   },!place.open);
   if(!place.open)view.card('LockedNote',{reason:lang==='en'?'Open the shop to work the counter.':'Mở cửa hàng để đứng quầy.'},card);
  }
  node(content,'h3',copy('available'));for(const place of state.available.slice(0,limit)){
   const card=node(content,'div',null,'shop4-card'),row=api.tables.shops.places.find(r=>r.id===place.kind);
   node(card,'strong',place.kind==='stall'?`Chợ Sắt · ${place.id.slice(-3)}`:place.zone.toUpperCase());button(card,`${copy('rent')} · ${money(row.rentPerOpenDay)}`,()=>send('claim',{lotId:place.id,hold:'rent'}),state.places.some(p=>p.kind===place.kind));if(row.buy!==null)button(card,`${copy('buy')} · ${money(row.buy)}`,()=>send('claim',{lotId:place.id,hold:'buy'}),state.places.some(p=>p.kind===place.kind));
  }
  if(state.available.length>limit)button(content,copy('next'),()=>{limit+=8;render();});
  if(state.notices?.length){node(content,'h3',copy('notices'));for(const notice of state.notices)node(content,'p',copy(notice.marker===7?'notice7':'notice12'));}
  });
 }
 view.own(()=>{alive=false;clearInterval(poll);clearInterval(heartbeat);queueOff?.();});
 api=await prepareShop4(ctx,params,view.readyClient);if(!current())return;
 try{pending=JSON.parse(sessionStorage.getItem(pendingKey()));}catch{}
 await reload();if(current())poll=setInterval(()=>{if(!busy&&!root.contains(document.activeElement))void reload();},15000);
 }});
}

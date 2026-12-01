import {v2Online,v2Account,v2NpcAccount} from '../v2/net_binding.js';
import {mountI1Phone,unwrapPhoneResult,phoneEnabled} from '../v2/phone/lifecycle.js';
import {PriceBandModel} from '../ui/v2kit.js';
import {createSoloShop4} from '../v2/solo/shop4.js';
import {basePrice,ingredientCost,helperLimit,usableLevel} from '../shared/v2/shop_sim.js';
import {v2InteriorPlaces} from '../shared/interior.js';
import {cleanQuanName,dish} from '../shared/quan.js';
import {checkBoardText} from '../shared/board_text.js';
import {contentTable,contentText,setUiText,uiJoin,uiPlain,uiSlice,userText} from '../shared/ui_text.js';
import SHOP_DATA from '../../content/v2/shops.json' with {type:'json'};
import FOODS from '../../content/v2/foods.json' with {type:'json'};
import PLACES from '../../content/v2/places.json' with {type:'json'};
import NPC_INDEX from '../../content/v2/npc_index.json' with {type:'json'};
const shopNames=contentTable(SHOP_DATA,'content/v2/shops.json');
const foodNames=contentTable(FOODS,'content/v2/foods.json');
const placeNames=contentTable(PLACES,'content/v2/places.json');
import {mountQueue} from './shop4_queue.js';
import {gameHourFloat} from '../shared/v2/clock.js';
import {isV2Enabled} from '../v2/registry.js';
import {createSoloPassive} from '../v2/solo/passive.js';
const clients=new WeakMap();
const retainedClients=new WeakMap();
const sessionScope=cfg=>{try{return JSON.stringify([new URL(cfg.http).href,String(cfg.origin)]);}catch{return null;}};
// Consume late provider failures, and settle our wait without requiring a
// borrowed API, dynamic import or fetch implementation to honour cancellation.
async function awaitShop(promise,signal,check){
 let abort;
 const stopped=new Promise((_,reject)=>{
  abort=()=>reject(Error('account_changed'));
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 });
 try{const value=await Promise.race([promise,stopped]);check();return value;}
 catch(error){check();throw error;}
 finally{signal?.removeEventListener('abort',abort);}
}
const enabled=ctx=>{
 const game=ctx.game??ctx,v2=game.v2;
 // An initialized registry's explicit OFF decision wins over the page query.
 if(typeof v2?.getV2Enabled==='function')return v2.getV2Enabled()===true;
 if(typeof v2?.enabled==='function')return v2.enabled()===true;
 return phoneEnabled(ctx)||isV2Enabled({search:v2?.search??globalThis.location?.search??'',buildFlag:v2?.buildFlag});
};

// A mount owns a handle/lease, while the registry owns the shared adapter. Old
// direct prepare callers without a signal retain one handle until dispose().
function clientHandle(core,lease,params,live,onRelease=()=>{}){
 let disposed=false;const controller=new AbortController();
 const dispose=()=>{if(disposed)return;disposed=true;controller.abort();params.signal?.removeEventListener('abort',dispose);lease?.release();onRelease();};
 const current=()=>{if(!disposed&&(!live()||params.signal?.aborted||params.current?.()===false))dispose();return !disposed;};
 const check=()=>{if(!current())throw Error('account_changed');};
 params.signal?.addEventListener('abort',dispose,{once:true});
 const call=fn=>{check();const result=fn(controller.signal);return result?.then?awaitShop(result,controller.signal,check):result;};
 const {release:releaseCore,...publicCore}=core;
 const api={...publicCore,current,dispose,state:()=>call(signal=>core.state(signal)),command:body=>call(signal=>core.command(body,signal))};
 if(!current())throw Error('account_changed');return api;
}
export const SHOP4_TEXT=Object.freeze({
 vi:{title:'Cửa hàng của bạn',you:'Bạn',loading:'Đang tải cửa hàng…',queue:'Hàng chờ',wallet:'Ví',till:'Két',collect:'Thu két',buyCart:'Mua xe đẩy',rent:'Thuê',buy:'Mua',open:'Mở cửa',close:'Đóng cửa',menu:'Mặt hàng và giá',hours:'Giờ mở cửa',save:'Lưu',helper:'Người phụ việc',namedHelper:'Bạn tri kỷ phụ việc',helperAuto:'Tự lưu khi bạn chọn.',anonymousHelper:'Người phụ việc thường',helperNames:'Bạn tri kỷ ở quầy',helper_not_tri_ky:'Chỉ bạn tri kỷ mới có thể phụ việc ở cửa hàng.',upgrade:'Nâng cấp',level:'Cấp cửa hàng',available:'Chỗ còn trống',empty:'Bạn chưa có chỗ bán. Thuê một sạp chợ hoặc mua xe đẩy để bắt đầu.',counter:'Tự đứng quầy',enter:'Vào cửa hàng',restock:'Mua 10 phần bằng tiền',raw:'Nguyên liệu thô',prepared:'Phần tại quầy',legacyDish:'Món của xe',cook:'Nấu từ kho',quantity:'Số phần',confirmCook:'Nấu',cancelCook:'Hủy',recipe_unmapped:'Món của xe chưa có công thức khớp với thực đơn đang lưu.',no_ingredients:'Không đủ nguyên liệu thô.',stock_full:'Quầy chỉ chứa tối đa 40 phần khi nấu.',invalid_stock:'Số lượng trong kho không hợp lệ.',decor:'Đặt đồ từ kho',notices:'Thông báo',refresh:'Tải lại',retry:'Thử lại giao dịch đang chờ',next:'Xem thêm',fee:'Chi phí mỗi ngày mở',unavailable:'Chưa tải được cửa hàng. Bạn thử lại nhé.',saved:'Đã lưu.',counter_unavailable:'Ca đứng quầy đang được chuẩn bị.',insufficient_funds:'Ví chưa đủ tiền.',price_out_of_band:'Giá cần nằm trong khoảng cho phép.',helper_limit:'Số người phụ việc vượt giới hạn cấp cửa hàng.',play_day_required:'Chơi đủ 10 phút hôm nay để mở lại cửa hàng.',place_invalid:'Chọn vỉa hè trống, cách xe khác ít nhất 15 m và không chắn cửa.',pending:'Hãy thử lại giao dịch đang chờ trước.',notice7:'Cửa hàng đã lâu chưa hoạt động. Hãy trở lại mở bán để giữ chỗ.',notice12:'Chỗ bán sắp được thu hồi. Hãy trở lại mở bán để giữ chỗ.',soloQueue:'Chơi một mình: các mặt tiền còn trống và không có hàng chờ.'},
 en:{title:'Your shops',you:'You',loading:'Loading shops…',queue:'Queue',wallet:'Wallet',till:'Till',collect:'Collect till',buyCart:'Buy cart',rent:'Rent',buy:'Buy',open:'Open',close:'Close',menu:'Menu and price',hours:'Opening hours',save:'Save',helper:'Helpers',namedHelper:'Kindred helper',helperAuto:'Saves as soon as you choose.',anonymousHelper:'Anonymous helper',helperNames:'Kindred helpers at the counter',helper_not_tri_ky:'Only kindred spirits can be named shop helpers.',upgrade:'Upgrade',level:'Shop level',available:'Available places',empty:'You have no shop yet. Rent a market stall or buy a cart to begin.',counter:'Work the counter',enter:'Enter shop',restock:'Buy 10 portions with cash',raw:'Raw ingredients',prepared:'Portions at the counter',legacyDish:'Cart dish',cook:'Cook from stock',quantity:'Portions to cook',confirmCook:'Cook',cancelCook:'Cancel',recipe_unmapped:'The saved menu has no matching recipe for this cart dish.',no_ingredients:'Insufficient raw ingredients.',stock_full:'Cooking would exceed the 40-portion counter limit.',invalid_stock:'The stock quantity is invalid.',decor:'Place an item from storage',notices:'Notices',refresh:'Refresh',retry:'Retry pending transaction',next:'Show more',fee:'Cost per open day',unavailable:'Could not load shops. Please retry.',saved:'Saved.',counter_unavailable:'Counter shifts are being prepared.',insufficient_funds:'Your wallet has insufficient funds.',price_out_of_band:'Choose a price within the allowed band.',helper_limit:'Too many helpers for this shop level.',play_day_required:'Play for 10 minutes today to reopen the shop.',place_invalid:'Choose a clear sidewalk, at least 15 m from other carts and clear of doors.',pending:'Retry the pending transaction first.',notice7:'Your shop has been inactive. Return and sell to keep the place.',notice12:'Your place will soon be reclaimed. Return and sell to keep it.',soloQueue:'Solo: fronts are vacant and no queue is needed.'},
});
const ownerName=value=>typeof value==='string'?cleanQuanName(value.split(/#/)[0]):null;
export function shop4Sign(typeName,playerName){
 const name=ownerName(playerName);
 return name?typeName+' · '+name:typeName;
}
const node=(host,tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;host?.append(n);return n;};
export async function prepareShop4(ctx,params={},readyClient){
 const game=ctx.game??ctx;
 // Integrated mounts always supply the real readiness result. The separately
 // exported producer client also supports direct callers without a world ctx.
 if(readyClient?.content?.tables){
  const ready=readyClient,adapter=!v2Online(game)?game.v2.solo?.('shop4'):null;
  if(adapter){
   if(!enabled(ctx)||params.signal?.aborted||ready.current?.()===false)throw Error('shop4_adapter_unavailable');
   if(ready.signal)params={...params,signal:params.signal?AbortSignal.any([params.signal,ready.signal]):ready.signal};
   const checkReady=()=>{if(!enabled(ctx)||params.signal?.aborted||params.current?.()===false||ready.current?.()===false)throw Error('shop4_adapter_unavailable');};
   const {acquireShopGeometry}=await awaitShop(import('../v2/shop_geometry.js'),params.signal,checkReady);
   if(params.signal?.aborted||ready.current?.()===false)throw Error('shop4_adapter_unavailable');
   const live=()=>enabled(ctx)&&!v2Online(game)&&ready.current?.()!==false;
   const lease=acquireShopGeometry(game,{enabled:true,signal:params.signal,current:live});
   try{return clientHandle({adapter,tables:ready.content.tables,account:'solo',state:()=>adapter.state(),command:body=>adapter.command(body)},lease,params,live);}
   catch(error){lease.release();throw error;}
  }
  if(params.api)return params.api;
  if(!v2Online(game)||!ready.ports?.request)throw Error('shop4_adapter_unavailable');
  const request=async(body,signal)=>unwrapPhoneResult(await ready.ports.request({method:body?'POST':'GET',path:'/v1/shop4'+(body?'/command':''),...(body?{body}:{}),
   signal:params.signal?AbortSignal.any([params.signal,signal]):signal}));
  // Some borrowed ports expose only request(); bind those handles to the current net account.
  const net=game.net,{account=v2Account(game)}=ready.ports;
  if(ready.signal)params={...params,signal:params.signal?AbortSignal.any([params.signal,ready.signal]):ready.signal};
  return clientHandle({tables:ready.content.tables,account,state:signal=>request(undefined,signal),command:request},null,params,
   ()=>enabled(ctx)&&game.net===net&&v2Online(game)&&v2Account(game)===account&&ready.current?.()!==false);
 }
 if(params.api)return params.api;
 // Resolve the flag before fetching tables, initializing G20, or reading the
 // geometry property. Explicit API test ports above keep their existing path.
 if(!enabled(ctx)||params.signal?.aborted)throw Error('shop4_adapter_unavailable');
 if(!params.signal&&retainedClients.has(game)){
  const old=retainedClients.get(game);if(old.current())return old;retainedClients.delete(game);
 }
 const net=ctx.net??game.net,solo=!v2Online(game),owner=solo?'solo':v2Account(game),scope=solo?null:sessionScope(net?.cfg);
 const live=()=>enabled(ctx)&&(solo?!v2Online(game):!!v2Online(game)&&(ctx.net??game.net)===net&&v2Account(game)===owner&&sessionScope(net.cfg)===scope);
 let lease;
 if(solo){
  const {acquireShopGeometry}=await awaitShop(import('../v2/shop_geometry.js'),params.signal,()=>{
   if(!live()||params.signal?.aborted||params.current?.()===false)throw Error('shop4_adapter_unavailable');
  });
  if(!live()||params.signal?.aborted)throw Error('shop4_adapter_unavailable');
  lease=acquireShopGeometry(game,{enabled:true,signal:params.signal,current:live});
 }
 let clientPending,counted=false,handleDispose;
 const releaseClient=()=>{
  if(!counted)return;counted=false;
  clientPending.handles.delete(handleDispose);
  if(--clientPending.refs===0){clientPending.controller.abort();clientPending.releaseCore();if(clients.get(game)===clientPending)clients.delete(game);}
 };
 try{
 if(clients.has(game)){
  const old=clients.get(game);
  if(old.owner!==owner||old.solo!==solo||old.net!==net||old.scope!==scope){old.retire();if(clients.get(game)===old)clients.delete(game);}
 }
 if(!clients.has(game)){
 const controller=new AbortController();
 const check=()=>{if(controller.signal.aborted||!live())throw Error('account_changed');};
 const pending=(async()=>{
  check();
  const tables=params.tables??ctx.tables??Object.fromEntries(await awaitShop(Promise.all(['economy','shops','fleet','jobs','places'].map(async name=>{
   const r=await awaitShop(fetch(new URL(`../../content/v2/${name}.json`,import.meta.url),{signal:controller.signal}),controller.signal,check);
   if(!r.ok)throw Error('unavailable');return [name,await awaitShop(r.json(),controller.signal,check)];
  })),controller.signal,check));
  check();
  if(solo){
   if(!live()||!lease.ports.inUse())throw Error('account_changed');
   // Boot supplies the registry MODULE; init(game) returns its SoloStore registry.
   const registry=typeof game.v2?.registerSolo==='function'?game.v2:game.v2?.init?.(game);
   const {initSolo}=await awaitShop(import('../v2/solo/index.js'),controller.signal,check),now=params.now??Date.now;
   const shared=registry?.solo?.('wallet')??await awaitShop(initSolo({tables,registry,now,storage:params.storage}),controller.signal,check);
   check();
   if(shared.ok===false||!live()||!lease.ports.inUse())throw Error('unavailable');
   let passive=registry?.solo?.('passive')??createSoloPassive({store:shared.store,tables,now,wallet:{balance:shared.wallet.balance,credit:(amount,key)=>shared.wallet.credit(key,amount,'till_collect')}});
   if(registry&&!registry.solo('passive')){const result=registry.registerSolo('passive',passive);if(result!==true)throw Error('shop4_adapter_unavailable');passive=registry.solo('passive');}
   const geometry=lease.ports;
   let adapter=registry?.solo?.('shop4');
   if(!adapter){
    let commandAt;
    const shopNow=()=>commandAt??now();
    const explicit=params.position?(await awaitShop(import('../v2/shop_geometry.js'),controller.signal,check)).shopGeometryPositionPorts(params.position):null;
    check();
    const shop=createSoloShop4({store:shared.store,wallet:shared.wallet,tables,now:shopNow,passive,npcAccountId:v2NpcAccount(game),
     capSources:[()=>registry?.solo?.('fleet')?.capSource?.()??{}],weather:()=>game.weather?.current?.state??'clear',
     position:explicit?.position??(()=>{const p=game.pState?.pos;return geometry.position(()=>p?{x:p.x,z:p.z,at:shopNow(),room:game.interior?.snapshot?.location,sidewalk:game.shop4Geometry?.sidewalk?.(p.x,p.z)===true}:null);}),
     frontDoors:explicit?.frontDoors??geometry.frontDoors,hotspots:explicit?.hotspots??geometry.hotspots});
    const listeners=new Set(),publish=state=>{for(const fn of listeners)try{fn(state);}catch{}};
    const command=body=>{
     const previous=commandAt;commandAt=now();
     try{const result=shop.command(body);if(result.ok)publish(result.state);return result;}finally{commandAt=previous;}
    };
    adapter={...shop,soloShared:shared,command,transact:command,state(){const state=shop.state();publish(state);return state;},subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}};
    if(registry){const result=registry.registerSolo('shop4',adapter);if(result!==true)throw Error('shop4_adapter_unavailable');adapter=registry.solo('shop4');}
   }
   check();const prior=Object.getOwnPropertyDescriptor(game,'shop4');game.shop4=adapter;
   return {tables,adapter,account:'solo',live,refs:0,state:()=>adapter.state(),command:b=>adapter.command(b),
    release(){if(clients.get(game)===pending&&game.shop4===adapter){if(prior)Object.defineProperty(game,'shop4',prior);else delete game.shop4;}}};
  }
  const account=owner;if(!account)throw Error('unavailable');
  const config=net.cfg?{...net.cfg}:null,requests=new Map();let session=null,released=false;
  const release=()=>{
   if(released)return;released=true;controller.abort();
   for(const [request,timer]of requests){request.abort();clearTimeout(timer);}requests.clear();
   session?.dispose();session=null;
  };
  const current=()=>!released&&!controller.signal.aborted&&live();
  const checkRequest=()=>{if(!current()){release();throw Error('account_changed');}};
  const request=async(body,callerSignal)=>{
   checkRequest();
   const lifetime=callerSignal?AbortSignal.any([controller.signal,callerSignal]):controller.signal;
   if(typeof net.shop4==='function'){const r=await awaitShop(net.shop4(body,account),lifetime,checkRequest);return r.data??r;}
   // Only the legacy HTTP fallback owns auth. Delegated net.shop4, ready I1,
   // solo registry adapters and explicit APIs never allocate a session here.
   if(!session){
    const {createSession}=await awaitShop(import('../net/session.js'),lifetime,checkRequest);
    checkRequest();session??=createSession(config);
   }
   const token=await awaitShop(session.accessToken(),lifetime,checkRequest);
   if(session.account?.id!==account||!token)throw Error('unauthorized');
   const owned=new AbortController(),timer=setTimeout(()=>owned.abort(),15000);
   requests.set(owned,timer);const signal=AbortSignal.any([lifetime,owned.signal]);
   let response,result;
   try{
    response=await awaitShop(fetch(config.http+'/v1/shop4'+(body?'/command':''),{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal}),signal,checkRequest);
    result=await awaitShop(response.json(),signal,checkRequest);
   }catch{checkRequest();throw Error('network');}
   finally{clearTimeout(timer);requests.delete(owned);}
   checkRequest();if(!response.ok)throw Error(result.error??'unavailable');return result;
  };
  return {tables,account,live:current,state:signal=>request(undefined,signal),command:request,release};
 })();pending.refs=0;pending.owner=owner;pending.solo=solo;pending.net=net;pending.scope=scope;pending.controller=controller;pending.handles=new Set();
 let released=false;pending.releaseCore=()=>{if(!released&&pending.value){released=true;pending.value.release?.();}};
 pending.retire=()=>{controller.abort();for(const dispose of [...pending.handles])dispose();pending.releaseCore();};
 clients.set(game,pending);
 pending.then(core=>{pending.value=core;if(!pending.refs)pending.releaseCore();},()=>{controller.abort();if(clients.get(game)===pending)clients.delete(game);});
 }
 clientPending=clients.get(game);clientPending.refs++;counted=true;
 params.signal?.addEventListener('abort',releaseClient,{once:true});
 const core=await awaitShop(clientPending,params.signal,()=>{if(!live()||params.current?.()===false)throw Error('account_changed');});
 params.signal?.removeEventListener('abort',releaseClient);
 let api;
 api=clientHandle(core,lease,params,()=>live()&&core.live(),()=>{
  releaseClient();if(retainedClients.get(game)===api)retainedClients.delete(game);
 });
 handleDispose=api.dispose;clientPending.handles.add(handleDispose);
 if(!params.signal)retainedClients.set(game,api);return api;
 }catch(error){params.signal?.removeEventListener('abort',releaseClient);lease?.release();releaseClient();throw error;}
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
 const titleFor=(place,heading)=>{
  const row=shopNames.types.find(type=>type.id===place.shopType);
  let label=place.kind==='cart'?(lang==='en'?'Cart':'Xe đẩy'):place.kind==='stall'?'Chợ Sắt':(lang==='en'?'Front':'Mặt tiền');
  if(row){
   const type=contentText(row,'name',lang);label=uiPlain(type);
   if(heading)setUiText(heading,type);
  }else if(heading)heading.append(label);
  const player=game.net?.hudIdentity?.()?.playerName;
  if(player==null){const suffix=' · '+copy('you');if(heading)heading.append(suffix);return label+suffix;}
  const candidate=ownerName(player),name=userText(checkBoardText(candidate,{freeSay:true}));
  if(!name)return label;
  if(heading){heading.append(' · ');setUiText(node(heading,'span'),name);}
  return label+' · '+uiPlain(name);
 };
 const roomPlaces=holders=>v2InteriorPlaces(api.tables,{holders,lotDoor:id=>game.shop4Geometry?.lotDoor?.(id)??null}).map(place=>{const label=titleFor(place);return {...place,label,sign:label,gameHour:()=>game.dayNight?.frozen?game.dayNight.hours:gameHourFloat(game.net?.weatherClock?.()?.now??Date.now())};});
 async function reload(){if(!current())return;try{const result=await api.state();if(!current())return;if(result?.ok===false)throw Error(result.code);state=result.data??result;game.interior?.setShop4Places?.(roomPlaces(state.places));render();}catch(error){message(error.message);}}
 const money=view.kit.money;
 function cartStock(card,place){
  const {prepared=0,maxQuantity=0,reason}=place.cooking??{};
  node(card,'p',`${copy('raw')}: ${place.ingredients??0} · ${copy('prepared')}: ${prepared}`);
  if(place.dishId){
   const food=foodNames.rows.find(row=>row.id===place.dishId);
   const legacy=dish(place.dishId);
   if(food||legacy){
    const label=node(card,'p',copy('legacyDish')+': ');
    if(food)setUiText(node(label,'span'),contentText(food,'name',lang));
    else label.append(legacy[lang]);
   }
  }
  // The phone restores open details by index after a menu save.
  const form=node(card,'details');
  if(!maxQuantity){
   form.hidden=true;
   if(reason&&(place.ingredients>0||place.dishId))node(card,'p',copy(reason));
   return;
  }
  node(form,'summary',copy('cook'));
  const label=node(form,'label',copy('quantity')+' '),amount=node(label,'select');
  for(let n=1;n<=maxQuantity;n++)node(amount,'option',String(n)).value=n;
  amount.value=1;
  button(form,copy('confirmCook'),()=>send('cook',{lotId:place.id,quantity:Number(amount.value)}));
  button(form,copy('cancelCook'),()=>{form.open=false;amount.value=1;});
 }
 function render(){
  if(!current())return;queueOff?.();queueOff=null;view.paint(content,()=>{
  if(screen==='queue'){queueOff=mountQueue(content,{view,state,send,lang,zones:api.tables.places?.zones,onBack:()=>{screen='own';render();}});return;}
  const head=node(content,'div',null,'shop4-actions');button(head,copy('queue'),()=>{screen='queue';render();});button(head,copy('refresh'),reload);
  if(pending)button(content,copy('retry'),()=>send(pending.kind,Object.fromEntries(Object.entries(pending).filter(([key])=>!['kind','requestId'].includes(key)))));
  node(content,'p',`${copy('wallet')}: ${money(state.wallet)} · ${copy('level')}: ${state.level}`);
  button(content,`${copy('buyCart')} · ${money(api.tables.shops.places.find(p=>p.id==='cart').buy)}`,()=>send('buy_cart'));
  const upgrade=api.tables.shops.upgrades.find(u=>u.level===state.level+1);if(upgrade)button(content,`${copy('upgrade')} · ${money(upgrade.price)}`,()=>send('upgrade'));
  if(!state.places.length)view.card('EmptyState',{title:copy('empty'),body:copy('buyCart'),action:false},content);
  const npcService=view.adapter('npc')??game.npc80;
  const npcSnapshot=typeof npcService?.state==='function'?npcService.state():npcService?.snapshot?.();
  const helpersInView=new Set((npcSnapshot?.records??[]).map(record=>record.id));
  const helperNames=new Map();
  if(state.helperCandidates?.length){
   const npcTable=contentTable(NPC_INDEX,'content/v2/npc_index.json');
   for(const id of state.helperCandidates){
    const row=helpersInView.has(id)&&npcTable.rows.find(npc=>npc.id===id);
    if(row)helperNames.set(id,row);
   }
  }
  for(const place of state.places){
   const card=view.card('TillWidget',{value:place.till,cap:state.cap,total:view.adapter('passive')?.load?.().earned,totalCap:api.tables.shops.passiveTotal,level:state.level},content);card.dataset.lotId=place.id;
   titleFor(place,node(card,'h3'));
   if(place.kind==='cart')cartStock(card,place);
   const collect=card.querySelector('[data-action="collect"]');collect.disabled||=busy;collect.onclick=()=>{if(!collect.disabled&&current())return view.run(()=>send('collect',{lotId:place.id}));};
   const actions=node(card,'div',null,'shop4-actions');button(actions,copy(place.open?'close':'open'),()=>send(place.open?'close':'open',{lotId:place.id}));
   const detail=node(card,'details'),summary=node(detail,'summary',copy('menu'));
   const select=node(detail,'select');select.setAttribute('aria-label',copy('menu'));
   for(const type of api.tables.shops.types){
    const row=shopNames.types.find(r=>r.id===type.id);if(!row)continue;
    const option=node(select,'option');option.value=row.id;setUiText(option,contentText(row,'name',lang));
   }
   select.value=place.shopType??api.tables.shops.types[0].id;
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
   const namedIds=(place.helperNpcIds??[]).filter(id=>helperNames.has(id)).slice(0,place.helpers??0),pickers=[];
   for(let slot=0;slot<(place.helpers??0);slot++){
    const row=node(detail,'div',null,'shop4-actions');node(row,'label',`${copy('namedHelper')} ${slot+1}`);
    const picker=node(row,'select');picker.dataset.helperSlot=String(slot);picker.setAttribute('aria-label',`${copy('namedHelper')} ${slot+1}`);picker.disabled=busy;
    node(picker,'option',copy('anonymousHelper')).value='';
    for(const id of state.helperCandidates??[]){if(!helperNames.has(id))continue;const option=node(picker,'option');option.value=id;setUiText(option,contentText(helperNames.get(id),'name',lang));}
    picker.value=namedIds[slot]??'';pickers.push(picker);
    picker.onchange=()=>{if(!current()||busy||picker.disabled)return;return send('helper_npcs',{lotId:place.id,npcIds:[...new Set(pickers.map(p=>p.value).filter(Boolean))]});};
   }
   if((place.helpers??0)>0){const hint=node(detail,'p',copy('helperAuto'));hint.style.cssText='margin:2px 0 6px;font-size:12px;opacity:.78';}
   const purchase=place.shopType?copy('restock')+' · '+money(ingredientCost(api.tables,place.price)*10):copy('restock');
   button(detail,purchase,()=>send('restock',{lotId:place.id,quantity:10}),!place.shopType);
   const items=(state.storage??[]).filter(item=>item.kind==='decor');for(const item of items){
    const action=button(detail,copy('decor'),()=>send('decor',{lotId:place.id,item:item.id}));
    const name=userText(checkBoardText(item.id,{freeSay:true}));if(name){action.append(': ');setUiText(node(action,'span'),name);}
   }
   if(place.kind!=='cart'&&place.open){const door=game.shop4Geometry?.lotDoor?.(place.id);if(door)button(actions,copy('enter'),()=>game.interior.enter(roomPlaces([place])[0]));}
   button(actions,copy('counter'),async()=>{
    if(typeof game.startShop4Counter!=='function'){message('counter_unavailable');return;}
    const shift=await send('counter_start',{lotId:place.id});if(!shift)return;
    heartbeat=setInterval(()=>send('counter_heartbeat',{shiftId:shift.shiftId}),15000);
    try{const events=await game.startShop4Counter(shift);if(current()&&events)await send('counter_submit',{shiftId:shift.shiftId,events});}finally{clearInterval(heartbeat);}
   },!place.open);
   if(namedIds.length){const names=node(actions,'p',copy('helperNames')+': ');setUiText(node(names,'span'),uiJoin(namedIds.map(id=>contentText(helperNames.get(id),'name',lang)),', '));names.dataset.helperNames='';names.style.cssText='flex-basis:100%;margin:6px 0;font-size:13px;opacity:.82';}
   if(!place.open)view.card('LockedNote',{reason:lang==='en'?'Open the shop to work the counter.':'Mở cửa hàng để đứng quầy.'},card);
  }
  node(content,'h3',copy('available'));for(const place of state.available.slice(0,limit)){
   const card=node(content,'div',null,'shop4-card'),row=api.tables.shops.places.find(r=>r.id===place.kind);
   const label=node(card,'strong');
   if(place.kind==='stall'){
    const market=placeNames.special.find(p=>p.id==='cho_sat_hall');
    const name=contentText(market,'name',lang),lot=shopNames.lots.find(l=>l.id===place.id);
    if(lot&&/_\d{3}$/.test(lot.id)){
     const suffix=uiSlice(contentText(lot,'id',lang),lot.id.length-3,lot.id.length);
     setUiText(label,uiJoin([name,suffix],' · '));
    }else setUiText(label,name);
   }else{
    const zone=placeNames.zones.find(z=>z.id.toLowerCase()===place.zone);
    if(zone)setUiText(label,contentText(zone,'id',lang));
   }
   button(card,`${copy('rent')} · ${money(row.rentPerOpenDay)}`,()=>send('claim',{lotId:place.id,hold:'rent'}),state.places.some(p=>p.kind===place.kind));if(row.buy!==null)button(card,`${copy('buy')} · ${money(row.buy)}`,()=>send('claim',{lotId:place.id,hold:'buy'}),state.places.some(p=>p.kind===place.kind));
  }
  if(state.available.length>limit)button(content,copy('next'),()=>{limit+=8;render();});
  if(state.notices?.length){node(content,'h3',copy('notices'));for(const notice of state.notices)node(content,'p',copy(notice.marker===7?'notice7':'notice12'));}
  });
 }
 view.own(()=>{alive=false;clearInterval(poll);clearInterval(heartbeat);queueOff?.();});
 api=await prepareShop4(ctx,{...params,signal:view.signal,current:view.current},view.readyClient);view.own(()=>api.dispose?.());if(!current())return;
 try{pending=JSON.parse(sessionStorage.getItem(pendingKey()));}catch{}
 await reload();if(current())poll=setInterval(()=>{if(!busy&&!root.contains(document.activeElement))void reload();},15000);
 }});
}

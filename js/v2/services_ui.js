import {v2Online} from './net_binding.js';
import {mountI1Phone,phoneRequest,unwrapPhoneResult} from './phone/lifecycle.js';
import {fmtMoney,fmtDecimal} from '../ui/v2kit.js';
import {SERVICE_PAIR_CAPS} from '../shared/v2/services.js';

const glyphs=Object.freeze({eat:'bowl',ride:'ride',repair:'repair',photo:'camera',tour:'guide',fleet_rental:'motorcycle'});
const words={
  vi:{player:'Người chơi',fine:'Bạn trả cho hệ thống; người bán được hệ thống trả lương ca. Không chuyển tiền giữa người chơi.',pair_cap:'Hết lượt hôm nay với người này',seller_busy:'Người bán đang bận',online_only:'Chỉ có khi chơi trực tuyến',funds:p=>`Chưa đủ ${p}`,later:'Để sau',loading:'Đang tải…',retry:'Thử lại',started:'Đã gửi yêu cầu',till:'Két',full:'Két đầy · ngừng tích',collect:'Thu két',empty:'Két trống',note:'Két tích cả khi bạn vắng mặt, đầy thì ngừng.'},
  en:{player:'Player',fine:'You pay the system; the system pays the seller a shift wage. Players cannot transfer money.',pair_cap:'No more visits with this player today',seller_busy:'The seller is busy',online_only:'Available only when playing online',funds:p=>`You need ${p}`,later:'Later',loading:'Loading…',retry:'Try again',started:'Request sent',till:'Till',full:'Till full · accrual stopped',collect:'Collect till',empty:'Till empty',note:'The till fills while you are away and stops when full.'},
};
const language=lang=>lang==='en'?'en':'vi';
const number=n=>Number.isFinite(n)?Math.max(0,n):0;
const money=(n,lang='vi')=>fmtMoney(Math.floor(number(n)),lang);
const decimal=(n,lang='vi')=>fmtDecimal(number(n),String(number(n)).split('.')[1]?.length??0,lang);
const localized=(v,lang)=>typeof v==='string'?v:v?.[lang]??'';
export function promptModel(kind,{quote={},seller={},lang='vi',solo=false}={}){
  lang=language(lang);if(!Object.hasOwn(glyphs,kind))throw RangeError('invalid_service_kind');
  const w=words[lang],en=lang==='en',d=quote.details??{},name=seller.name??'',price=money(quote.price,lang),left=quote.pairLeft??SERVICE_PAIR_CAPS[kind],cap=SERVICE_PAIR_CAPS[kind];
  let title,facts,limitLine,primary;
  if(kind==='eat'){
    title=en?`Eat at ${name}'s shop`:`Ăn ở quán của ${name}`;
    facts=[`${localized(d.dish,lang)} · ${price}`,en?`Fullness +${number(d.satiety)}`:`Bụng no +${number(d.satiety)}`,en?'Refreshed after a good meal':'Sảng khoái nếu món ngon'];
    limitLine=en?`${left} / ${cap} visits left at this shop today`:`Hôm nay còn ${left} / ${cap} lần với quán này`;primary=en?`Order · ${price}`:`Gọi món · ${price}`;
  }else if(kind==='ride'){
    const vehicle=localized(d.rideType,lang)||(en?'motorbike': 'xe ôm');
    title=en?`Ride with ${name}`:`Đi ${vehicle} của ${name}`;
    facts=[en?`To: ${localized(d.destination,lang)} · ${decimal(d.distanceKm,lang)} km`:`Đến: ${localized(d.destination,lang)} · ${decimal(d.distanceKm,lang)} km`,en?`Fare ${price}`:`Cước ${price}`];
    limitLine=en?`${left} / ${cap} rides left with ${name} today`:`Hôm nay còn ${left} / ${cap} chuyến với ${name}`;primary=en?`Get on · ${price}`:`Lên xe · ${price}`;
  }else if(kind==='repair'){
    title=en?`Repairs at ${name}'s`:`Sửa xe ở chỗ ${name}`;
    facts=[en?`${localized(d.vehicle,lang)} · condition ${number(d.wear)} → 100`:`${localized(d.vehicle,lang)} · hao mòn ${number(d.wear)} → 100`,price];
    limitLine=en?`${left} / ${cap} repairs left today`:`Còn ${left} / ${cap} lần hôm nay`;primary=en?`Repair · ${price}`:`Sửa · ${price}`;
  }else if(kind==='photo'){
    title=en?`Photos with ${name}`:`Chụp ảnh với ${name}`;facts=[en?`Private photo · ${price}`:`Ảnh đặt riêng · ${price}`];
    limitLine=en?`${left} / ${cap} sessions left today`:`Còn ${left} / ${cap} lần hôm nay`;primary=en?`Book photo · ${price}`:`Đặt chụp · ${price}`;
  }else if(kind==='tour'){
    title=en?`Tour with ${name}`:`Đi tour cùng ${name}`;facts=[en?`${number(d.tourPoints)}-stop tour · Free`:`Tour ${number(d.tourPoints)} điểm · Miễn phí`];
    limitLine=en?`${left} / ${cap} tours left today`:`Còn ${left} / ${cap} tour hôm nay`;primary=en?'Join':'Đi cùng';
  }else{
    title=en?`Rent ${name}'s vehicle`:`Thuê xe của ${name}`;facts=[en?`${localized(d.vehicle,lang)} · ${price} / ${number(d.rentalHours)} real hours`:`${localized(d.vehicle,lang)} · ${price} / ${number(d.rentalHours)} giờ thật`];
    limitLine=en?'One vehicle per renter':'Mỗi người thuê 1 xe';primary=en?`Rent · ${price}`:`Thuê · ${price}`;
  }
  const code=solo?'online_only':quote.blocked,blocked=code==='funds'?w.funds(price):w[code]??null;
  return {icon:glyphs[kind],title,sellerLine:`${name} · ${w.player}`,facts,limitLine,primary:{text:primary,enabled:!blocked},blocked,finePrint:w.fine};
}
export function tillModel(state={},lang='vi'){
  lang=language(lang);const en=lang==='en',w=words[lang],amount=number(state.till?.total),cap=number(state.cap),full=cap>0&&amount>=cap;
  const level=state.shopLevel?en?` for level ${state.shopLevel}`:` của cấp ${state.shopLevel}`:'';
  return {icon:'coins',title:w.till,value:money(amount,lang),capacity:`/ ${money(cap,lang)}`,percent:cap?Math.min(100,amount/cap*100):0,fullLine:full?w.full:'',
    subLine:en?`Today's cap${level} · All sources: ${money(cap,lang).slice(0,-2)} / ${money(state.passiveTotal,lang)}`:`Trần hôm nay${level} · Tổng mọi nguồn: ${money(cap,lang).slice(0,-2)} / ${money(state.passiveTotal,lang)}`,
    primary:{text:amount?w.collect:w.empty,enabled:amount>0},note:w.note};
}
export function sellerToast(receipt,lang='vi'){
  if(receipt?.counted!==true)return '';
  if(receipt.intoTill>0)return language(lang)==='en'?`Real customer · +${money(receipt.intoTill,lang)} into till`:`Khách thật · +${money(receipt.intoTill,lang)} vào két`;
  if(receipt.sellerGets>0)return language(lang)==='en'?`Shift complete · +${money(receipt.sellerGets,lang)}`:`Xong ca · +${money(receipt.sellerGets,lang)}`;return '';
}
export function buyerToast(kind,{quote={},lang='vi'}={}){
  const en=language(lang)==='en',d=quote.details??{};
  return ({eat:en?`Meal finished · Fullness +${number(d.satiety)}`:`Đã ăn · Bụng no +${number(d.satiety)}`,ride:en?`Arrived at ${localized(d.destination,'en')}`:`Đã tới ${localized(d.destination,'vi')}`,repair:en?'Vehicle repaired':'Xe đã sửa xong',photo:en?'Photo added to album':'Ảnh đã vào album',tour:en?'Tour started':'Tour bắt đầu',fleet_rental:en?`Rented · ${number(d.rentalHours)} real hours left`:`Đã thuê · còn ${number(d.rentalHours)} giờ thật`})[kind]??'';
}

const requestId=api=>api.requestId?.()??globalThis.crypto.randomUUID();
function serviceContext(options){return {...options.ctx,lang:options.lang??options.ctx?.lang,solo:options.solo??options.ctx?.solo,...(options.game?{game:options.game}:{})};}
const directEnabled=(options,ctx)=>ctx.game||ctx.v2?undefined:options.enabled??!!options.api;

// Wire bodies and the quote belonging to an intent must outlive caller edits.
const frozenCopy=value=>value&&typeof value==='object'?Object.freeze(Array.isArray(value)?value.map(frozenCopy):Object.fromEntries(Object.entries(value).map(([key,item])=>[key,frozenCopy(item)]))):value;
const definite=error=>Number.isInteger(error?.status)&&error.status>=400&&error.status<500&&error.message!=='idempotency_conflict';

/** I1 owns the mount/account; this state orders work within that lifetime.
 * A rejected ambiguous send is still an unresolved intent, but has no flight.
 * Only its explicit retry may send again. Reads never resolve that intent. */
function mountOperations(view,api,{read,publish,readError,render}){
 let action=null,readSeq=0,reading=false,flight=null,queued=null,errorOwner=null,disposed=false,close;
 const closed=new Promise(resolve=>{close=resolve;});
 const current=()=>!disposed&&view.current();
 const sending=()=>action?.phase==='sending';
 const owns=intent=>current()&&action===intent;
 function clearError(){if(errorOwner){errorOwner=null;view.message('');}}
 function fail(error,retry){
  const owner={};errorOwner=owner;
  view.error(error,async()=>{
   if(!current()||errorOwner!==owner)return;
   // send() already displays its own rejection. Do not let I1 replace that
   // intent-bound retry with the default initializer after another failure.
   try{return await retry();}catch{}
  });
 }
 function refresh(){
  if(!current())return Promise.resolve();
  if(sending()){
   if(!queued){let resolve;const promise=new Promise(done=>{resolve=done;});queued={promise,resolve};}
   return queued.promise;
  }
  return readNow();
 }
 async function readNow(){
  const seq=++readSeq;reading=true;clearError();render();
  const latest=()=>current()&&seq===readSeq&&!sending();
  try{const result=await Promise.race([Promise.resolve(read()).then(unwrapPhoneResult),closed]);if(latest())publish(result);}
  catch(error){if(latest())readError(error,refresh);}
  finally{if(latest()){reading=false;render();queued?.resolve();queued=null;}}
 }
 function reread(required){
  if(!current())return;
  if(queued||required)return refresh();
 }
 function begin(kind,body,context){
  if(!current()||sending())return null;
  const id=requestId(api);action={kind,requestId:id,body:frozenCopy({...body,requestId:id}),context:frozenCopy(context),phase:'sending'};
  ++readSeq;reading=false;errorOwner=null;view.message('');return action;
 }
 function send(intent,call,acknowledge,reject,{readAfter=false,rethrow=false}={}){
  if(!owns(intent)||!sending())return Promise.resolve();
  if(flight)return flight.promise;
  const marker={};flight=marker;clearError();render();
  marker.promise=(async()=>{
   let result;
   try{result=await Promise.race([Promise.resolve(call(intent.body)).then(unwrapPhoneResult),closed]);}
   catch(error){
    if(!owns(intent))return;
    flight=null;if(definite(error))action=null;
    reject(error,intent);render();if(!sending())reread(false);
    if(rethrow)throw error;return;
   }
   if(!owns(intent))return;
   flight=null;intent.phase='committed';
   try{acknowledge(result,intent);}
   finally{if(owns(intent)){render();const pending=reread(readAfter);if(readAfter)await pending;}}
   return result;
  })();
  return marker.promise;
 }
 view.own(()=>{disposed=true;++readSeq;reading=false;action=null;flight=null;close();queued?.resolve();queued=null;});
 return {refresh,begin,send,fail,get action(){return action;},get sending(){return sending();},get reading(){return reading;}};
}

/** Public synchronous controller API. Integrated callers supply their game/ctx;
 * direct producer callers may still supply the existing explicit API. */
export function mountServicePrompt(host,options={}){
 const {kind,seller={}}=options,ctx=serviceContext(options),lang=options.lang??ctx.lang??'vi',w=words[language(lang)];
 let refresh=async()=>{},complete=async()=>{},stop,initialized=false;
 stop=mountI1Phone(host,ctx,{}, {app:'service',title:'',enabled:directEnabled(options,ctx),async initialize(view){
  const solo=ctx.game?!v2Online(ctx.game):options.solo??ctx.solo??false;
  const api=options.api??(view.readyClient?.ports?{
   quote:body=>phoneRequest(view,'/v1/services',{action:'quote',...body}),start:body=>phoneRequest(view,'/v1/services',{action:'start',...body}),complete:body=>phoneRequest(view,'/v1/services',{action:'complete',...body}),
  }:null);
  if(!api)throw Error('service_api_unavailable');
  let quote={},loaded=solo,order=null,orderQuote,status='';const completed=new Map();
  const ops=mountOperations(view,api,{
   read:()=>solo?quote:api.quote({kind,sellerId:seller.id,target:frozenCopy(seller.target??{})}),
   publish:result=>{quote=frozenCopy(result);loaded=true;if(!ops.action)status='';},
   readError:(error,retry)=>ops.fail(error,retry),render,
  });
  function start(){
   if(!view.current())return;
   let intent=ops.action;
   if(ops.sending){if(intent.kind!=='start')return;}
   else{
    if(order||!loaded||!promptModel(kind,{quote,seller,lang,solo}).primary.enabled)return;
    status='';intent=ops.begin('start',{kind,sellerId:seller.id,target:seller.target??{}},{quote});
   }
   if(!intent)return;
   return ops.send(intent,body=>api.start(body),(result,committed)=>{
    order=frozenCopy(result);orderQuote=committed.context.quote;status=w.started;view.message('');api.onStarted?.(result);
   },error=>{status=w.retry;ops.fail(error,start);});
  }
  function render(){
   if(!view.current())return;const m=promptModel(kind,{quote,seller,lang,solo});
   view.paint(view.content,()=>{
    const prompt=view.card('ServicePrompt',{kind,title:m.title,seller:seller.name,price:quote.price,
     state:ops.sending||!loaded?'busy':m.blocked?'blocked':'ready',reason:solo?'solo':quote.blocked==='funds'?'funds':quote.blocked==='seller_busy'?'busy':'limit',
     limit:m.limitLine,actionLabel:m.primary.text,facts:m.facts.map(value=>({label:'',value}))});
    prompt.classList.add('v2-services');
    const primary=prompt.querySelector('[data-action="confirm"]');primary.disabled||=!!order;
    primary.onclick=start;
    prompt.querySelector('[data-action="later"]').onclick=()=>stop();
    const text=status||(!loaded&&ops.reading?w.loading:'');
    if(text){const message=view.node(view.content,'p',text);message.setAttribute('role','status');}
   });
  }
  refresh=ops.refresh;
  complete=async(orderId=order?.id)=>{
   if(!orderId||!view.current())return;
   let intent=ops.action;
   if(ops.sending){if(intent.kind!=='complete'||intent.body.orderId!==orderId)return;}
   else{
    if(completed.has(orderId))return completed.get(orderId);
    status='';intent=ops.begin('complete',{orderId},{quote:order?.id===orderId?orderQuote:quote});
   }
   if(!intent)return;
   return ops.send(intent,body=>api.complete(body),(receipt,committed)=>{
    completed.set(orderId,receipt);status=buyerToast(kind,{quote:committed.context.quote,lang});view.message('');api.onDone?.(receipt);
   },error=>ops.fail(error,()=>complete(orderId)),{rethrow:true});
  };
  render();await refresh();if(view.current())initialized=true;
 }});
 return Object.freeze({ready:stop.ready,refresh(){return initialized?refresh():stop.ready.then(()=>refresh());},async complete(id){await stop.ready;return complete(id);},destroy:stop});
}

export function mountTill(host,options={}){
 const {lang='vi'}=options,w=words[language(lang)],ctx=serviceContext(options);let refresh=async()=>{},initialized=false;
 const stop=mountI1Phone(host,ctx,{}, {app:'till',title:w.till,enabled:directEnabled(options,ctx),async initialize(view){
  const passive=view.adapter('passive');
  const api=passive?{state:()=>({...passive.load(),passiveTotal:view.tables.shops?.passiveTotal}),collect:body=>passive.collect(body)}:options.api??(view.readyClient?.ports?{state:()=>phoneRequest(view,'/v1/services'),collect:body=>phoneRequest(view,'/v1/services',{action:'collect',...body})}:null);
  if(!api)throw Error('till_api_unavailable');
  let state={},loaded=false,collected;
  const ops=mountOperations(view,api,{
   read:()=>api.state(),publish:result=>{state=result;loaded=true;},
   readError:(error,retry)=>ops.fail(error,retry),render,
  });
  function collect(){
   if(!view.current())return;
   let intent=ops.action;
   if(ops.sending){if(intent.kind!=='collect')return;}
   else{
    if(!loaded||!(state.till?.total>0)||ops.action?.phase==='committed'&&ops.reading)return;
    intent=ops.begin('collect',{});
   }
   if(!intent)return;
   return ops.send(intent,body=>api.collect(body),receipt=>{
    collected=receipt.amount;loaded=false;view.message((language(lang)==='en'?'Collected ':'Đã thu ')+view.kit.money(collected));
   },error=>ops.fail(error,collect),{readAfter:true});
  }
  function render(){
   if(!view.current())return;view.paint(view.content,()=>{
    const till=view.card('TillWidget',{state:ops.sending?'collecting':undefined,value:state.till?.total,cap:state.cap,total:state.earned,totalCap:state.passiveTotal??state.cap,level:state.shopLevel,collected});
    till.classList.add('v2-services','v2-till');const b=till.querySelector('[data-action="collect"]');if(b){b.disabled||=!loaded||ops.sending||ops.action?.phase==='committed'&&ops.reading;b.onclick=collect;}
   });
  }
  refresh=ops.refresh;await refresh();if(view.current())initialized=true;
 }});
 return Object.freeze({ready:stop.ready,refresh(){return initialized?refresh():stop.ready.then(()=>refresh());},destroy:stop});
}

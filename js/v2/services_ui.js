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

/** Public synchronous controller API. Integrated callers supply their game/ctx;
 * direct producer callers may still supply the existing explicit API. */
export function mountServicePrompt(host,options={}){
 const {kind,seller={}}=options,ctx=serviceContext(options),lang=options.lang??ctx.lang??'vi',solo=options.solo??ctx.solo??(ctx.game?!ctx.game.net?.online:false),w=words[language(lang)];
 let refresh=async()=>{},complete=async()=>{},stop;
 stop=mountI1Phone(host,ctx,{}, {app:'service',title:'',enabled:directEnabled(options,ctx),async initialize(view){
  const api=options.api??(view.readyClient?.ports?{
   quote:body=>phoneRequest(view,'/v1/services',{action:'quote',...body}),start:body=>phoneRequest(view,'/v1/services',{action:'start',...body}),complete:body=>phoneRequest(view,'/v1/services',{action:'complete',...body}),
  }:null);
  if(!api)throw Error('service_api_unavailable');
  let generation=0,busy=false,quote={},order=null,startId=null,completeId=null,status='';
  function render(){
   if(!view.current())return;const m=promptModel(kind,{quote,seller,lang,solo});
   view.paint(view.content,()=>{
    const prompt=view.card('ServicePrompt',{kind,title:m.title,seller:seller.name,price:quote.price,
     state:busy?'busy':m.blocked?'blocked':'ready',reason:solo?'solo':quote.blocked==='funds'?'funds':quote.blocked==='seller_busy'?'busy':'limit',
     limit:m.limitLine,actionLabel:m.primary.text,facts:m.facts.map(value=>({label:'',value}))});
    prompt.classList.add('v2-services');
    const primary=prompt.querySelector('[data-action="confirm"]');primary.disabled||=!!order;
    primary.onclick=async()=>{
     if(busy||order||!m.primary.enabled||!view.current())return;busy=true;render();startId??=requestId(api);
     try{const result=unwrapPhoneResult(await api.start({kind,sellerId:seller.id,target:seller.target??{},requestId:startId}));if(view.current()){order=result;status=w.started;view.message('');api.onStarted?.(result);}}
     catch(error){if(view.current()){status=w.retry;view.error(error,()=>primary.onclick());}}finally{busy=false;render();}
    };
    prompt.querySelector('[data-action="later"]').onclick=()=>stop();
    if(status){const message=view.node(view.content,'p',status);message.setAttribute('role','status');}
   });
  }
  refresh=async()=>{
   if(!view.current())return;const token=++generation;
   if(!solo){busy=true;status=w.loading;render();try{const result=unwrapPhoneResult(await api.quote({kind,sellerId:seller.id,target:seller.target??{}}));if(view.current()&&token===generation){quote=result;status='';view.message('');}}
    catch(error){if(view.current()&&token===generation){status=w.retry;quote={blocked:'seller_busy'};view.error(error,refresh);}}
    finally{if(token===generation)busy=false;}}
   render();
  };
  complete=async(orderId=order?.id)=>{
   if(!orderId||busy||!view.current())return;busy=true;completeId??=requestId(api);render();
   try{const receipt=unwrapPhoneResult(await api.complete({orderId,requestId:completeId}));if(view.current()){status=buyerToast(kind,{quote,lang});view.message('');api.onDone?.(receipt);}return receipt;}
   catch(error){if(view.current())view.error(error,()=>complete(orderId));throw error;}
   finally{busy=false;render();}
  };
  view.own(()=>{generation++;refresh=async()=>{};complete=async()=>{};});render();await refresh();
 }});
 return Object.freeze({ready:stop.ready,async refresh(){await stop.ready;return refresh();},async complete(id){await stop.ready;return complete(id);},destroy:stop});
}

export function mountTill(host,options={}){
 const {lang='vi'}=options,w=words[language(lang)],ctx=serviceContext(options);let refresh=async()=>{};
 const stop=mountI1Phone(host,ctx,{}, {app:'till',title:w.till,enabled:directEnabled(options,ctx),async initialize(view){
  const passive=view.adapter('passive');
  const api=passive?{state:()=>({...passive.load(),passiveTotal:view.tables.shops?.passiveTotal}),collect:body=>passive.collect(body)}:options.api??(view.readyClient?.ports?{state:()=>phoneRequest(view,'/v1/services'),collect:body=>phoneRequest(view,'/v1/services',{action:'collect',...body})}:null);
  if(!api)throw Error('till_api_unavailable');
  let state={},busy=false,generation=0,collectId=null,collected;
  async function collect(){
   if(busy||!view.current()||!(state.till?.total>0))return;busy=true;collectId??=requestId(api);render();
   try{const receipt=unwrapPhoneResult(await api.collect({requestId:collectId}));if(!view.current())return;collected=receipt.amount;collectId=null;
    const next=unwrapPhoneResult(await api.state());if(!view.current())return;state=next;view.message((language(lang)==='en'?'Collected ':'Đã thu ')+view.kit.money(collected));
   }catch(error){if(view.current())view.error(error,collect);}finally{busy=false;render();}
  }
  function render(){
   if(!view.current())return;view.paint(view.content,()=>{
    const till=view.card('TillWidget',{state:busy?'collecting':undefined,value:state.till?.total,cap:state.cap,total:state.earned,totalCap:state.passiveTotal??state.cap,level:state.shopLevel,collected});
    till.classList.add('v2-services','v2-till');const b=till.querySelector('[data-action="collect"]');if(b){b.disabled||=busy;b.onclick=collect;}
   });
  }
  refresh=async()=>{if(!view.current())return;const token=++generation;busy=true;
   try{const result=unwrapPhoneResult(await api.state());if(view.current()&&token===generation){state=result;view.message('');}}
   catch(error){if(view.current()&&token===generation)view.error(error,refresh);}finally{if(token===generation)busy=false;render();}
  };
  view.own(()=>{generation++;refresh=async()=>{};});await refresh();
 }});
 return Object.freeze({ready:stop.ready,async refresh(){await stop.ready;return refresh();},destroy:stop});
}

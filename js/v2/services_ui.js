import {icon} from '../ui3/icon.js';
import {SERVICE_PAIR_CAPS} from '../shared/v2/services.js';

const glyphs=Object.freeze({eat:'bowl',ride:'ride',repair:'repair',photo:'camera',tour:'guide',fleet_rental:'motorcycle'});
const words={
  vi:{player:'Người chơi',fine:'Bạn trả cho hệ thống; người bán được hệ thống trả lương ca. Không chuyển tiền giữa người chơi.',pair_cap:'Hết lượt hôm nay với người này',seller_busy:'Người bán đang bận',online_only:'Chỉ có khi chơi trực tuyến',funds:p=>`Chưa đủ ${p}`,later:'Để sau',loading:'Đang tải…',retry:'Thử lại',started:'Đã gửi yêu cầu',till:'Két',full:'Két đầy · ngừng tích',collect:'Thu két',empty:'Két trống',note:'Két tích cả khi bạn vắng mặt, đầy thì ngừng.'},
  en:{player:'Player',fine:'You pay the system; the system pays the seller a shift wage. Players cannot transfer money.',pair_cap:'No more visits with this player today',seller_busy:'The seller is busy',online_only:'Available only when playing online',funds:p=>`You need ${p}`,later:'Later',loading:'Loading…',retry:'Try again',started:'Request sent',till:'Till',full:'Till full · accrual stopped',collect:'Collect till',empty:'Till empty',note:'The till fills while you are away and stops when full.'},
};
const language=lang=>lang==='en'?'en':'vi';
const number=n=>Number.isFinite(n)?Math.max(0,n):0;
const money=n=>Math.floor(number(n)).toLocaleString('vi-VN')+' đ';
const decimal=n=>String(number(n)).replace('.',',');
const localized=(v,lang)=>typeof v==='string'?v:v?.[lang]??'';
export function promptModel(kind,{quote={},seller={},lang='vi',solo=false}={}){
  lang=language(lang);if(!Object.hasOwn(glyphs,kind))throw RangeError('invalid_service_kind');
  const w=words[lang],en=lang==='en',d=quote.details??{},name=seller.name??'',price=money(quote.price),left=quote.pairLeft??SERVICE_PAIR_CAPS[kind],cap=SERVICE_PAIR_CAPS[kind];
  let title,facts,limitLine,primary;
  if(kind==='eat'){
    title=en?`Eat at ${name}'s shop`:`Ăn ở quán của ${name}`;
    facts=[`${localized(d.dish,lang)} · ${price}`,en?`Fullness +${number(d.satiety)}`:`Bụng no +${number(d.satiety)}`,en?'Refreshed after a good meal':'Sảng khoái nếu món ngon'];
    limitLine=en?`${left} / ${cap} visits left at this shop today`:`Hôm nay còn ${left} / ${cap} lần với quán này`;primary=en?`Order · ${price}`:`Gọi món · ${price}`;
  }else if(kind==='ride'){
    const vehicle=localized(d.rideType,lang)||(en?'motorbike': 'xe ôm');
    title=en?`Ride with ${name}`:`Đi ${vehicle} của ${name}`;
    facts=[en?`To: ${localized(d.destination,lang)} · ${number(d.distanceKm)} km`:`Đến: ${localized(d.destination,lang)} · ${decimal(d.distanceKm)} km`,en?`Fare ${price}`:`Cước ${price}`];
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
  return {icon:'coins',title:w.till,value:money(amount),capacity:`/ ${money(cap)}`,percent:cap?Math.min(100,amount/cap*100):0,fullLine:full?w.full:'',
    subLine:en?`Today's cap${level} · All sources: ${money(cap).slice(0,-2)} / ${money(state.passiveTotal)}`:`Trần hôm nay${level} · Tổng mọi nguồn: ${money(cap).slice(0,-2)} / ${money(state.passiveTotal)}`,
    primary:{text:amount?w.collect:w.empty,enabled:amount>0},note:w.note};
}
export function sellerToast(receipt,lang='vi'){
  if(receipt?.counted!==true)return '';
  if(receipt.intoTill>0)return language(lang)==='en'?`Real customer · +${money(receipt.intoTill)} into till`:`Khách thật · +${money(receipt.intoTill)} vào két`;
  if(receipt.sellerGets>0)return language(lang)==='en'?`Shift complete · +${money(receipt.sellerGets)}`:`Xong ca · +${money(receipt.sellerGets)}`;return '';
}
export function buyerToast(kind,{quote={},lang='vi'}={}){
  const en=language(lang)==='en',d=quote.details??{};
  return ({eat:en?`Meal finished · Fullness +${number(d.satiety)}`:`Đã ăn · Bụng no +${number(d.satiety)}`,ride:en?`Arrived at ${localized(d.destination,'en')}`:`Đã tới ${localized(d.destination,'vi')}`,repair:en?'Vehicle repaired':'Xe đã sửa xong',photo:en?'Photo added to album':'Ảnh đã vào album',tour:en?'Tour started':'Tour bắt đầu',fleet_rental:en?`Rented · ${number(d.rentalHours)} real hours left`:`Đã thuê · còn ${number(d.rentalHours)} giờ thật`})[kind]??'';
}
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);if(cls)node.className=cls;return node;}
const requestId=api=>api.requestId?.()??globalThis.crypto.randomUUID();
function header(model){const head=el('div',undefined,'v2-service-heading');head.append(icon(model.icon,{size:32}),el('h3',model.title));return head;}

/** Host owns opening, network adapter and game effects. Imports read no globals. */
export function mountServicePrompt(host,{kind,seller={},api,lang='vi',solo=false}){
  const w=words[language(lang)];let alive=true,generation=0,busy=false,quote={},order=null,startId=null,completeId=null,status='';
  function render(){
    if(!alive)return;const m=promptModel(kind,{quote,seller,lang,solo}),root=el('section',undefined,'v2-services pc-kit');root.setAttribute('aria-label',m.title);
    root.append(header(m),el('p',m.sellerLine));for(const fact of m.facts)root.append(el('p',fact));root.append(el('p',m.limitLine));
    if(m.blocked)root.append(el('p',m.blocked,'v2-service-blocked'));
    const primary=el('button',m.primary.text,'pc-btn v2-service-primary');primary.disabled=busy||!!order||!m.primary.enabled;primary.addEventListener('click',async()=>{
      if(busy||order||!m.primary.enabled)return;busy=true;render();startId??=requestId(api);
      try{const result=await api.start({kind,sellerId:seller.id,target:seller.target??{},requestId:startId});if(alive){order=result;status=w.started;api.onStarted?.(result);}}
      catch{if(alive)status=w.retry;}finally{busy=false;render();}
    });
    const later=el('button',w.later,'pc-btn');later.addEventListener('click',()=>view.destroy());root.append(primary,later,el('p',m.finePrint,'v2-service-fine'));
    const message=el('p',status);message.setAttribute('role','status');root.append(message);host.replaceChildren(root);
  }
  const view={
    async refresh(){const token=++generation;if(!solo){busy=true;status=w.loading;render();try{const result=await api.quote({kind,sellerId:seller.id,target:seller.target??{}});if(alive&&token===generation){quote=result;status='';}}catch{if(alive&&token===generation){status=w.retry;quote={blocked:'seller_busy'};}}finally{if(token===generation)busy=false;}}render();},
    async complete(orderId=order?.id){if(!orderId||busy||!alive)return;busy=true;completeId??=requestId(api);render();try{const receipt=await api.complete({orderId,requestId:completeId});if(alive){status=buyerToast(kind,{quote,lang});api.onDone?.(receipt);}return receipt;}finally{busy=false;render();}},
    destroy(){alive=false;generation++;host.replaceChildren();},
  };
  render();void view.refresh();return Object.freeze(view);
}
export function mountTill(host,{api,lang='vi'}){
  const w=words[language(lang)];let alive=true,generation=0,busy=false,state={},status='',collectId=null;
  function render(){
    if(!alive)return;const m=tillModel(state,lang),root=el('section',undefined,'v2-services v2-till pc-kit');root.append(header(m),el('p',`${m.value} ${m.capacity}`,'v2-till-money'));
    const bar=el('progress');bar.max=100;bar.value=m.percent;bar.setAttribute('aria-label',m.title);root.append(bar);if(m.fullLine)root.append(el('p',m.fullLine,'v2-till-full'));
    root.append(el('p',m.subLine));const button=el('button',m.primary.text,'pc-btn v2-service-primary');button.disabled=busy||!m.primary.enabled;button.addEventListener('click',async()=>{
      if(busy||!m.primary.enabled)return;busy=true;collectId??=requestId(api);render();
      try{const receipt=await api.collect({requestId:collectId});if(alive){status=language(lang)==='en'?`Collected ${money(receipt.amount)}`:`Đã thu ${money(receipt.amount)}`;collectId=null;state=await api.state();}}
      catch{if(alive)status=w.retry;}finally{busy=false;render();}
    });root.append(button,el('p',m.note,'v2-service-fine'));const message=el('p',status);message.setAttribute('role','status');root.append(message);host.replaceChildren(root);
  }
  const view={async refresh(){const token=++generation;busy=true;status=w.loading;render();try{const result=await api.state();if(alive&&token===generation){state=result;status='';}}catch{if(alive&&token===generation)status=w.retry;}finally{if(token===generation)busy=false;render();}},destroy(){alive=false;generation++;host.replaceChildren();}};
  render();void view.refresh();return Object.freeze(view);
}

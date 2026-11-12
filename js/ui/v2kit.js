/** D1 presentation only. Hosts supply authoritative amounts, XP, limits and clocks.
 * Models contain plain frozen data; DOM slots are read only by createV2Kit.
 * All amounts are game dong; all durations here are real milliseconds.
 */
import { gameTime, realMsUntilGameHour, V2_CLOCK_EPOCH_MS } from '../shared/v2/clock.js';
import { icon } from '../ui3/icon.js';

const freeze = value => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};
const finite = n => typeof n === 'number' && Number.isFinite(n);
const text = n => typeof n === 'string' && n.trim() ? n : '—';
const list = n => Array.isArray(n) ? n : [];
const obj = n => n && typeof n === 'object' && !Array.isArray(n) ? n : {};
const count = n => finite(n) && n >= 0 ? String(Math.floor(n)) : '—';
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const copyPairs = {
  fallback: ['—','—'], moneyUnit:['đ','đ'], xp:['KN','XP'],
  realDay:['ngày','days'], realHour:['giờ thật','real hours'], realMinute:['phút thật','real minutes'],
  gameHour:['giờ phố','city hours'], minute:['phút','minutes'], remaining:['còn lại','remaining'],
  left:['Còn {n}','{n} left'], leftLower:['còn {n}','{n} left'],
  acceptable:['Tạm được','Fair'], okay:['Ổn','Good'], skilled:['Khéo','Skilled'], verySkilled:['Rất khéo','Very skilled'],
  peak:['Giờ đông','Peak hours'], night:['Ca đêm','Night shift'], rain:['Mưa','Rain'], drizzle:['Mưa phùn','Drizzle'],
  fog:['Sương sớm','Morning fog'], cold:['Gió mùa lạnh','Cold wind'], wind:['Gió','Wind'], heat:['Nắng nóng','Heat'],
  modifierMax:['Tối đa {n}','Up to {n}'], port:['Cảng','Port'], food:['Ẩm thực','Food'], transport:['Vận tải','Transport'], service:['Dịch vụ','Services'],
  offer:['Việc gần đây','Nearby work'], best:['Nhận việc','Accept job'], locked:['Cần bậc {rank}','Requires {rank}'],
  full:['Đã đủ người','Group full'], expired:['Đã hết','Expired'], expiry:['hết lúc {time}','ends at {time}'],
  group:['Việc nhóm · {n}/{max} người','Group job · {n}/{max} people'], working:['Đang làm','Working'],
  nextPoint:['Điểm tiếp: {place}','Next: {place}'], directions:['Chỉ đường','Directions'], abandon:['Bỏ ca','Leave shift'],
  soon:['Sắp hết giờ','Time almost up'], scoring:['Đang chấm…','Scoring…'], rankUp:['Lên bậc {rank}!','Promoted to {rank}!'],
  quality:['Chất lượng','Quality'], pay:['Nhận','Received'], hourRate:['Mức giờ {rank}','Hourly rate · {rank}'],
  perHour:['{n}/giờ','{n}/hour'], stdTime:['Thời gian chuẩn','Standard time'], careerXp:['Kinh nghiệm nghề','Job experience'],
  talentXp:['KN thiên phú','talent XP'], decay:['Làm {job} hơn {n} phút hôm nay','Worked {job} over {n} minutes today'],
  capHit:['Chạm trần ngày','Daily cap reached'], unpaid:['Phần vượt trần không được trả','Amounts above the cap are unpaid'],
  dailyPay:['Tiền ca hôm nay','Shift earnings today'], capNear:['Sắp chạm trần ngày','Near the daily cap'],
  capFull:['Đã đủ trần hôm nay · vẫn được kinh nghiệm','Daily cap reached · still earning experience'],
  u18Left:['Còn {n} phút chơi hôm nay','{n} play minutes left today'],
  u18Boost:['Kinh nghiệm ×{factor} · còn {n} phút','Experience ×{factor} · {n} minutes left'],
  u18End:['Hôm nay bạn đã chơi đủ {n} phút. Hẹn mai nhé.','You have played {n} minutes today. See you tomorrow.'],
  till:['Két','Till'], tillEmpty:['Két trống','Till empty'], tillFull:['Két đầy · ngừng tích','Till full · paused'],
  collecting:['Đang thu két','Collecting'], collect:['Thu két','Collect'], collected:['Đã thu {n}','Collected {n}'],
  tillTotal:['Trần hôm nay của cấp {level} · Tổng mọi nguồn: {n}','Today’s cap at level {level} · All sources: {n}'],
  tillNote:['Két tích cả khi bạn vắng mặt, đầy thì ngừng.','The till fills while you are away and stops when full.'],
  retry:['Thử lại','Retry'], error:['Có lỗi xảy ra','Something went wrong'],
  price:['Giá chuẩn','Standard price'], priceLow:['Đông khách hơn · lãi mỗi món ít hơn','More customers · less profit per item'],
  priceHigh:['Ít khách hơn một chút · lãi mỗi món cao hơn','Slightly fewer customers · more profit per item'],
  disabled:['Đang tắt','Off'], decrease:['Giảm giá','Lower price'], increase:['Tăng giá','Raise price'],
  la:['Lạ','Stranger'], biet_mat:['Biết mặt','Familiar face'], quen:['Quen','Acquaintance'], than:['Thân','Friend'], tri_ky:['Tri kỷ','Close friend'],
  points:['điểm','points'], queue:['Hàng chờ mặt tiền','Front queue'], queuePosition:['Bạn đứng thứ {n}','Your position: {n}'],
  queueEta:['Trung bình chờ ~{n} · ước tính','Average wait ~{n} · estimate'], leaveQueue:['Rời hàng','Leave queue'],
  queueOffer:['Lời mời mặt tiền','Front offer'], buy:['Mua','Buy'], rent:['Thuê','Rent'], perOpenDay:['ngày mở','open day'], decline:['Từ chối','Decline'],
  queueNote:['Từ chối hoặc để hết hạn: bạn về cuối hàng, lời mời chuyển cho người kế tiếp.','Declining or expiry moves you to the back; the offer goes to the next person.'],
  queueExpired:['Lời mời đã hết hạn · bạn về cuối hàng','Offer expired · you moved to the back'],
  good:['Tốt','Good'], worn:['Hao mòn','Worn'], weak:['Yếu','Weak'], broken:['Chết máy','Broken down'], slow:['Tăng tốc chậm','Slow acceleration'],
  self:['Tự lái','Drive yourself'], npc:['NPC lái','NPC driver'], idle:['Nghỉ','Idle'], rented:['Cho thuê','Rented'],
  rental:['Đang cho {name} thuê · còn {n}','Rented to {name} · {n} left'], vehicleEmpty:['Còn trống · Mua xe','Empty · Buy a vehicle'],
  fuel:['Nhiên liệu','Fuel'], litres:['lít','litres'], changeDriver:['Đổi người','Change driver'], fuelStation:['Đến cây xăng','Go to fuel station'],
  repair:['Sửa','Repair'], callVehicle:['Gọi xe tới','Call vehicle'],
  ready:['Sẵn sàng','Ready'], busy:['Đang xử lý…','Working…'], player:['Người chơi','Player'],
  pairLimit:['Hết lượt hôm nay với người này','No uses left with this person today'], notEnough:['Chưa đủ {n}','Not enough: {n}'],
  sellerBusy:['Người bán đang bận','Seller is busy'], onlineOnly:['Chỉ có khi chơi trực tuyến','Available online only'],
  finePrint:['Bạn trả cho hệ thống; người bán được hệ thống trả lương ca. Không chuyển tiền giữa người chơi.','You pay the system; the system pays the seller’s shift wage. No money moves between players.'],
  eatAction:['Gọi món','Order'], rideAction:['Lên xe','Board'], photoAction:['Đặt chụp','Book photo'], tourAction:['Đi cùng','Join'], later:['Để sau','Later'],
  event:['Sự kiện','Event'], queued:['Đang chờ','Queued'], eventTail:['{zone} · còn {n} giờ phố','{zone} · {n} city hours left'],
  waiting:['Chờ xe buýt','Waiting for bus'], riding:['Đang trên xe','On board'], nextStop:['Trạm tiếp: {name}','Next stop: {name}'],
  alight:['Xuống trạm tiếp','Leave at next stop'], alighting:['Sẽ xuống ở {name}','Leaving at {name}'], cancel:['Huỷ','Cancel'],
  open:['Đã mở','Open'], unseen:['Chưa mở','Unseen'], pending:['Đi ngang qua để xác nhận','Pass by to confirm'], regionLocked:['Mở khi vùng mới mở','Opens with the new region'],
  today:['Hôm nay','Today'], past:['Đã qua','Past'], future:['Chưa tới','Upcoming'],
  mon:['T2','Mon'], tue:['T3','Tue'], wed:['T4','Wed'], thu:['T5','Thu'], fri:['T6','Fri'], sat:['T7','Sat'], sunDay:['CN','Sun'],
  emptyTitle:['Chưa có việc quanh đây','No work nearby'], emptyBody:['Thử ra Cảng Hoàng Diệu hoặc Chợ Sắt, hoặc chờ một chút.','Try Hoàng Diệu Port or Chợ Sắt, or wait a little.'],
  jobMap:['Mở bản đồ việc','Open jobs map'], howUnlock:['Xem cách mở','How to unlock'],
  soloTitle:['Chơi cùng bạn bè ở bản online','Play with friends online'],
  soloBody:['Bảng này chỉ có khi chơi trực tuyến. Tiến độ của bạn ở bản này vẫn được giữ trên máy.','This view is online only. Your progress in this version stays on this device.'],
  loading:['Đang tải…','Loading…'], progress:['Tiến độ','Progress'], shift:['Ca làm','Shift'], dayHours:['Giờ đắt khách','Busy hours'],
};
export const KIT_COPY = freeze(Object.fromEntries(['vi','en'].map((lang,i)=>[lang,Object.fromEntries(Object.entries(copyPairs).map(([k,v])=>[k,v[i]]))])));
const words = lang => KIT_COPY[lang === 'en' ? 'en' : 'vi'];
const say = (lang, key, args = {}) => (words(lang)[key] || '—').replace(/\{(\w+)\}/g, (_,k)=>text(args[k]));
const digits = n => String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
export const fmtMoney = Object.freeze((n, lang='vi') => finite(n) && Math.abs(n)<=Number.MAX_SAFE_INTEGER ? `${n<0?'−':''}${digits(Math.round(Math.abs(n)))} ${say(lang,'moneyUnit')}` : '—');
export const fmtSignedMoney = Object.freeze((n,lang='vi') => freeze({text:finite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER?`${n>0?'+':''}${fmtMoney(n,lang)}`:'—',tone:finite(n)&&n>0?'gain':finite(n)&&n<0?'cost':'zero',arrow:finite(n)&&n>0?'up':finite(n)&&n<0?'down':null}));
export const fmtDecimal = Object.freeze((n,d=2,lang='vi') => finite(n)&&Number.isInteger(d)&&d>=0&&d<=6&&Math.abs(n)<1e21 ? `${n<0?'−':''}${Math.abs(n).toFixed(d).replace('.',',')}`:'—');
export const fmtPct = Object.freeze((n,options={}) => {
  const {signed=false,lang='vi'}=obj(options);void lang;
  return finite(n)&&Math.abs(n)<1e12?`${n<0?'−':signed&&n>0?'+':''}${Math.round(Math.abs(n)*100)} %`:'—';
});
export const fmtTimer = Object.freeze((ms,lang='vi') => {
  void lang;if(!finite(ms)||ms<0)return '—';
  const s=Math.ceil(ms/1000),h=Math.floor(s/3600),m=Math.floor(s/60)%60;
  return `${h?h+':':''}${String(m).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
});
export const fmtRealLeft = Object.freeze((ms,lang='vi') => {
  if(!finite(ms)||ms<0)return '—';const minutes=Math.ceil(ms/60000),hours=Math.floor(minutes/60),days=Math.floor(hours/24);
  return days?`${days} ${say(lang,'realDay')} ${hours%24} ${say(lang,'realHour')}`:hours?`${hours} ${say(lang,'realHour')}`:`${minutes} ${say(lang,'realMinute')}`;
});
export const fmtGameClock = Object.freeze((value,options={}) => {
  const {hour,minute}=obj(value),{first=false,lang='vi'}=obj(options);
  return Number.isInteger(hour)&&hour>=0&&hour<24&&Number.isInteger(minute)&&minute>=0&&minute<60?`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}${first?' '+say(lang,'gameHour'):''}`:'—';
});
export const gameClockAt = Object.freeze((nowMs,opts={})=>fmtGameClock(gameTime(nowMs),opts));
export const fmtRange = Object.freeze((min,max,lang='vi') => finite(min)&&finite(max)&&min>=0&&max>=min&&max<=Number.MAX_SAFE_INTEGER?`≈ ${digits(Math.round(min/1000)*1000)}–${fmtMoney(Math.round(max/1000)*1000,lang)}`:'—');
export const qualityBand = Object.freeze((q,economy,lang='vi') => {
  const bounds=obj(economy).quality;
  if(!finite(q)||!finite(bounds?.min)||!finite(bounds?.max)||q<bounds.min||q>bounds.max)return freeze({id:null,word:'—'});
  const id=q<.90?'acceptable':q<1.05?'okay':q<1.15?'skilled':'verySkilled';return freeze({id,word:say(lang,id)});
});
export const rankInfo = Object.freeze((ranks,rank,lang='vi') => {
  const rows=list(obj(ranks).rows),index=typeof rank==='string'?rows.findIndex(r=>r?.id===rank):rank;
  const row=Number.isInteger(index)&&index>=0&&index<=3?rows[index]:null;
  if(!row||typeof row.id!=='string'||!/^\w+$/.test(row.id))return freeze({id:null,index:-1,label:'—',glyph:null,chevrons:0});
  return freeze({id:row.id,index,label:text(row.name?.[lang==='en'?'en':'vi']),glyph:'d1-rank-'+row.id.replaceAll('_','-'),chevrons:index+1});
});
export const modifierChips = Object.freeze((mods,economy,lang='vi') => {
  const chips=list(mods).map(m=>({kind:text(m?.kind),text:words(lang)[m?.kind]&&finite(m?.frac)?`${say(lang,m.kind)} ${fmtPct(m.frac,{signed:true,lang})}`:'—',tone:'quiet',glyph:null}));
  const sum=list(mods).reduce((n,m)=>n+(finite(m?.frac)?m.frac:0),0),cap=obj(economy).modifierCap;
  if(finite(cap)&&sum>cap)chips.push({kind:'cap',text:say(lang,'modifierMax',{n:fmtPct(cap,{signed:true,lang})}),tone:'sun',glyph:'u3:info'});
  return freeze(chips);
});

const entries = [
 ['OrdinalRankBadge','§9',['default','small','podium']],['CupDivisionBadge','§10',['default','unknown']],
 ['RankBadge','§18',['default','small']],['OfferCard','§1.2',['default','best','locked','full','expired']],
 ['RunningTaskCard','§1.3',['running','urgent']],['QualityBadge','§1.4.2',['scoring','final','rank-up']],
 ['PayBreakdown','§1.4.4',['default','decay','cap']],['DailyCapStrip','§1.1',['normal','near','full','u18','out-of-time']],
 ['TillWidget','§2.1',['empty','filling','full','collecting','error']],['PriceBand','§2.2',['default','disabled']],
 ['RelationMeter','§12.1–12.2',['la','biet_mat','quen','than','tri_ky','flash','compact']],['QueueCard','§3.3',['waiting','offered','expired']],
 ['VehicleCard','§4.1',['self','npc','idle','rented','broken','empty']],['ServicePrompt','§13',['ready','blocked','busy']],
 ['EventToast','§14',['info','queued']],['RouteStrip','§15.2',['waiting','riding','alighting']],
 ['CollectionTile','§6.2',['open','unseen','pending','region-locked']],['WeekStrip','§10.1',['today','past','future']],
 ['EmptyState','§0.2',['empty']],['LockedNote','§0.2',['locked']],['SoloOnlyCard','§0.2',['solo']],
 ['SkeletonRows','§0.2',['loading','delayed']],['ErrorChip','§0.2',['error']],
 ['ShiftTimer',null,['running','urgent']],['QualityMeter',null,['default']],['MiniGameFrame',null,['running']],
 ['ProgressRing',null,['normal','low']],['DayRing',null,['default']],
];
export const KIT_COMPONENTS=freeze(entries.map(([name,d1,states])=>({name,d1,states,provisional:d1===null})));
const button=(label,action,kind='quiet',size=44,disabled=false)=>({label:text(label),action,kind,size,disabled:!!disabled});
const chip=(label,tone='quiet',glyph=null)=>({text:text(label),tone,glyph:typeof glyph==='string'?glyph:null});
const row=(label,value,tone='ink',glyph=null)=>({label:text(label),value:text(value),tone,glyph:typeof glyph==='string'?glyph:null});
const bar=(value,min,max,label,tone='green')=>{
  const valid=finite(value)&&finite(min)&&finite(max)&&max>min;
  return {value:valid?clamp(value,min,max):0,min:valid?min:0,max:valid?max:1,ratio:valid?clamp((value-min)/(max-min),0,1):0,tone,
    aria:{role:'progressbar','aria-valuenow':valid?clamp(value,min,max):0,'aria-valuemin':valid?min:0,'aria-valuemax':valid?max:1,'aria-valuetext':text(label)}};
};
const makeModel=(name,build)=>Object.freeze((props={},context={})=>{
  const p=obj(props),c=obj(context),lang=c.lang==='en'?'en':'vi',tables=obj(c.tables),descriptor=KIT_COMPONENTS.find(v=>v.name===name);
  const state=descriptor.states.includes(p.state)?p.state:descriptor.states[0];
  const base={name,state,provisional:descriptor.provisional,stateWord:'—',tone:'ink',glyph:null,title:'',lines:[],facts:[],rows:[],chips:[],buttons:[],aria:{},bar:null};
  return freeze({...base,...build(p,{...c,lang,tables,tier:Number.isInteger(c.tier)&&c.tier>=0&&c.tier<=3?c.tier:2},state)});
});
export const RankBadgeModel=makeModel('RankBadge',(p,c,state)=>{
  const rank=rankInfo(c.tables.ranks,p.rank,c.lang);return {stateWord:rank.label,title:rank.label,glyph:rank.glyph,rank,small:state==='small'||p.small===true,tone:['quiet','teal','sun','accent'][rank.index]||'quiet'};
});
export const OrdinalRankBadgeModel=makeModel('OrdinalRankBadge',(p,c,state)=>{
  const position=Number.isSafeInteger(p.position)&&p.position>=1?p.position:null,podium=state==='podium'||p.podium===true;
  const stateWord=position===null?(c.lang==='en'?'Unranked':'Chưa xếp hạng'):`${c.lang==='en'?'Rank':'Hạng'} ${position}`;
  return {position,value:position===null?'—':String(position),stateWord,title:stateWord,podium,small:state==='small'||p.small===true,
    glyph:podium&&position===1?'d1-cup':null,tone:podium&&position===1?'sun':'quiet',aria:{role:'img'}};
});
export const CupDivisionBadgeModel=makeModel('CupDivisionBadge',(p,c)=>{
  const d=obj(p.division),titles=obj(d.title),valid=typeof d.id==='string'&&/^[a-z_]+$/.test(d.id)&&['vi','en'].every(lang=>typeof titles[lang]==='string'&&titles[lang].trim());
  const division=valid?{id:d.id,title:{vi:titles.vi,en:titles.en}}:null;
  const stateWord=division?`${c.lang==='en'?'Division':'Bảng'} ${division.title[c.lang]}`:(c.lang==='en'?'Division unavailable':'Bảng chưa rõ');
  return {division,value:stateWord,stateWord,title:stateWord,tone:'teal',aria:{role:'img'}};
});
export const OfferCardModel=makeModel('OfferCard',(p,c,state)=>{
  const rank=rankInfo(c.tables.ranks,p.rank,c.lang),locked=state==='locked',unavailable=['locked','full','expired'].includes(state);
  const stateWord=locked?say(c.lang,'locked',{rank:rank.label}):say(c.lang,{full:'full',expired:'expired',best:'best',default:'best'}[state]);
  const chips=[...modifierChips(p.mods,c.tables.economy,c.lang)];
  if(p.group)chips.push(chip(say(c.lang,'group',{n:count(p.group.count),max:count(p.group.max)}),'teal','d1-queue'));
  return {stateWord,title:text(p.title),glyph:locked?'d1-lock':'d1-app-viec-lam',tone:locked?'quiet':text(p.jobGroup),rank,
    place:text(p.place),distance:finite(p.distance)?`${count(p.distance)} m`:'—',expiry:say(c.lang,'expiry',{time:fmtGameClock(p.expires,{first:true,lang:c.lang})}),
    facts:[`~${count(p.minutes)} ${say(c.lang,'realMinute')}`,fmtRange(p.payMin,p.payMax,c.lang),`${finite(p.xp)?'+':''}${count(p.xp)} ${say(c.lang,'xp')}`],chips,
    buttons:unavailable?[]:[button(say(c.lang,'best'),'accept',state==='best'?'primary':'secondary',44,!!p.disabled)],faded:state==='expired'};
});
export const RunningTaskCardModel=makeModel('RunningTaskCard',(p,c)=>{
  const urgent=finite(p.remainingMs)&&p.remainingMs<=60000;return {eyebrow:say(c.lang,'working'),state:urgent?'urgent':'running',stateWord:say(c.lang,urgent?'soon':'working'),title:text(p.title),tone:'accent',
    lines:[say(c.lang,'nextPoint',{place:text(p.nextPlace)})],timer:fmtTimer(p.remainingMs,c.lang),timerLabel:say(c.lang,'remaining'),
    buttons:[button(say(c.lang,'directions'),'directions','primary'),button(say(c.lang,'abandon'),'abandon')]};
});
export const QualityBadgeModel=makeModel('QualityBadge',(p,c,state)=>{
  const quality=qualityBand(p.value,c.tables.economy,c.lang),rank=rankInfo(c.tables.ranks,p.rank,c.lang);
  return {stateWord:state==='scoring'?say(c.lang,'scoring'):state==='rank-up'?say(c.lang,'rankUp',{rank:rank.label}):quality.word,
    valueText:quality.id?fmtDecimal(p.value,2,c.lang):'—',quality,rank,glyph:state==='rank-up'?rank.glyph:null,lines:list(p.unlocks).map(text),tone:'sun',aria:state==='scoring'?{role:'status','aria-busy':true}:{}};
});
export const PayBreakdownModel=makeModel('PayBreakdown',(p,c)=>{
  const rank=rankInfo(c.tables.ranks,p.rank,c.lang),rows=list(p.rows).map(r=>row(r?.label,r?.value,r?.tone==='gain'?'gain':'ink',r?.glyph||null));
  if(p.hourRate!==undefined)rows.push(row(say(c.lang,'hourRate',{rank:rank.label}),say(c.lang,'perHour',{n:fmtMoney(p.hourRate,c.lang)})));
  if(p.minutes!==undefined)rows.push(row(say(c.lang,'stdTime'),`${count(p.minutes)} ${say(c.lang,'minute')}`));
  if(p.quality!==undefined)rows.push(row(say(c.lang,'quality'),`× ${fmtDecimal(p.quality,2,c.lang)}`));
  for(const m of list(p.mods))rows.push(row(say(c.lang,m?.kind),fmtPct(m?.frac,{signed:true,lang:c.lang})));
  if(p.decay)rows.push(row(say(c.lang,'decay',{job:text(p.decay.job),n:count(p.decay.minutes)}),`× ${fmtDecimal(p.decay.factor,1,c.lang)}`,'ink','u3:info'));
  if(p.capLoss!==undefined)rows.push(row(say(c.lang,'capHit'),fmtSignedMoney(-Math.abs(p.capLoss),c.lang).text,'cost','u3:arrow-up'));
  rows.push({...row(say(c.lang,'pay'),fmtSignedMoney(p.pay,c.lang).text,'gain','u3:arrow-up'),total:true});
  rows.push(row(say(c.lang,'careerXp'),`+${count(p.xp)} ${say(c.lang,'xp')}`));
  if(p.talentXp!==undefined)rows.push(row(say(c.lang,'talentXp'),`+${count(p.talentXp)} ${say(c.lang,'xp')}`));
  return {stateWord:say(c.lang,p.capLoss!==undefined?'capHit':'pay'),rows,chips:p.capLoss!==undefined?[chip(say(c.lang,'unpaid'),'alert','u3:info')]:[]};
});
export const DailyCapStripModel=makeModel('DailyCapStrip',(p,c)=>{
  const ratio=finite(p.earned)&&finite(p.cap)&&p.cap>0?p.earned/p.cap:0,state=ratio>=1?'full':ratio>=.9?'near':'normal';
  const valueText=finite(p.earned)&&finite(p.cap)?`${fmtMoney(p.earned,c.lang).replace(' '+say(c.lang,'moneyUnit'),'')} / ${fmtMoney(p.cap,c.lang)}`:'—';
  const chips=state==='normal'?[]:[chip(say(c.lang,state==='full'?'capFull':'capNear'),state==='full'?'alert':'sun','u3:info')],lines=[];
  if(p.u18){lines.push(say(c.lang,'u18Left',{n:count(p.minutesLeft)}));
    if(p.boostActive)chips.push(chip(say(c.lang,'u18Boost',{factor:fmtDecimal(finite(c.tables.economy?.u18?.xpBonus)?1+c.tables.economy.u18.xpBonus:null,1,c.lang),n:count(p.boostMinutesLeft)}),'sun'));
    if(p.minutesLeft===0)lines.push(say(c.lang,'u18End',{n:count(c.tables.economy?.u18?.dailyLimitMinutes)}));
  }
  return {state:p.u18?(p.minutesLeft===0?'out-of-time':'u18'):state,stateWord:say(c.lang,state==='full'?'capFull':state==='near'?'capNear':'dailyPay'),title:say(c.lang,'dailyPay'),valueText,lines,chips,bar:bar(p.earned,0,p.cap,valueText,ratio>=.9?'sun':'green')};
});
export const TillWidgetModel=makeModel('TillWidget',(p,c,state)=>{
  const empty=finite(p.value)?p.value<=0:state==='empty',full=finite(p.value)&&finite(p.cap)&&p.cap>0?p.value>=p.cap:state==='full';
  state=state==='error'||state==='collecting'?state:empty?'empty':full?'full':'filling';
  const valueText=fmtMoney(p.value,c.lang),stateWord=say(c.lang,{empty:'tillEmpty',full:'tillFull',filling:'till',collecting:'collecting',error:'error'}[state]);
  return {state,stateWord,title:say(c.lang,'till'),tone:'sun',chips:full?[chip(say(c.lang,'tillFull'),'sun')]:[],glyph:'d1-till',valueText,capText:`/ ${fmtMoney(p.cap,c.lang)}`,countTo:finite(p.collected)?p.collected:null,
    lines:[say(c.lang,'tillTotal',{level:count(p.level),n:`${fmtMoney(p.total,c.lang).replace(' '+say(c.lang,'moneyUnit'),'')} / ${fmtMoney(p.totalCap,c.lang)}`}),say(c.lang,'tillNote')],
    collectedText:state==='collecting'?say(c.lang,'collected',{n:fmtMoney(p.collected,c.lang)}):'',
    bar:bar(p.value,0,p.cap,`${valueText} / ${fmtMoney(p.cap,c.lang)}`,full?'sun':'green'),
    buttons:[button(say(c.lang,state==='error'?'retry':empty?'tillEmpty':'collect'),state==='error'?'retry':'collect','primary',48,empty||state==='collecting')],aria:state==='error'?{role:'alert'}:{}};
});
export const EmptyStateModel=makeModel('EmptyState',(p,c)=>({stateWord:text(p.title||say(c.lang,'emptyTitle')),title:text(p.title||say(c.lang,'emptyTitle')),glyph:'d1-app-viec-lam',lines:[text(p.body||say(c.lang,'emptyBody'))],buttons:p.action===false?[]:[button(text(p.action?.label||say(c.lang,'jobMap')),text(p.action?.action||'map'),'secondary')]}));
export const LockedNoteModel=makeModel('LockedNote',(p,c)=>({stateWord:text(p.reason||say(c.lang,'locked',{rank:rankInfo(c.tables.ranks,p.rank,c.lang).label})),glyph:'d1-lock',buttons:p.showAction?[button(say(c.lang,'howUnlock'),'unlock')]:[]}));
export const SoloOnlyCardModel=makeModel('SoloOnlyCard',(p,c)=>({stateWord:say(c.lang,'soloTitle'),title:say(c.lang,'soloTitle'),lines:[say(c.lang,'soloBody')],glyph:'d1-app-viec-lam',tone:'teal'}));
export const SkeletonRowsModel=makeModel('SkeletonRows',(p,c)=>({stateWord:say(c.lang,'loading'),showWords:finite(p.elapsedMs)&&p.elapsedMs>=3000,rowCount:finite(p.rows)?clamp(Math.floor(p.rows),1,40):3,aria:{role:'status','aria-busy':true}}));
export const ErrorChipModel=makeModel('ErrorChip',(p,c)=>({stateWord:text(p.message||say(c.lang,'error')),glyph:'u3:warning',tone:'alert',aria:{role:'alert'},buttons:[button(say(c.lang,'retry'),'retry')]}));
export const ShiftTimerModel=makeModel('ShiftTimer',(p,c)=>({state:finite(p.remainingMs)&&p.remainingMs<=60000?'urgent':'running',stateWord:say(c.lang,finite(p.remainingMs)&&p.remainingMs<=60000?'soon':'remaining'),timer:fmtTimer(p.remainingMs,c.lang),timerLabel:say(c.lang,'remaining')}));
// Quality is an amount: the lowest valid grade still fills part of the meter.
// Band validation keeps using economy.min/max; only the visual scale starts at 0.
export const QualityMeterModel=makeModel('QualityMeter',(p,c)=>({stateWord:qualityBand(p.value,c.tables.economy,c.lang).word,title:say(c.lang,'quality'),valueText:qualityBand(p.value,c.tables.economy,c.lang).id?fmtDecimal(p.value,2,c.lang):'—',bar:bar(p.value,finite(c.tables.economy?.quality?.min)?0:undefined,c.tables.economy?.quality?.max,qualityBand(p.value,c.tables.economy,c.lang).word)}));
export const MiniGameFrameModel=makeModel('MiniGameFrame',(p,c)=>({stateWord:say(c.lang,'working'),title:text(p.title),timer:ShiftTimerModel(p,c),quality:QualityMeterModel({value:p.quality},c),buttons:[button(say(c.lang,'abandon'),'abandon')]}));
export const ProgressRingModel=makeModel('ProgressRing',(p,c)=>({stateWord:text(p.label||say(c.lang,'progress')),valueText:fmtPct(finite(p.value)&&finite(p.max)&&p.max>0?p.value/p.max:null,{lang:c.lang}),diameter:p.pc?32:36,stroke:3,glyph:null,bar:bar(p.value,0,p.max,text(p.label),p.low?'alert':p.tone==='green'?'green':'sun')}));
export const DayRingModel=makeModel('DayRing',(p,c)=>{
  const peaks=list(p.job?.peakHours).filter(r=>Array.isArray(r)&&r.length===2&&r.every(finite));
  const segments=Array.from({length:24},(_,hour)=>({hour,peak:peaks.some(([a,b])=>a<=b?hour>=a&&hour<b:hour>=a||hour<b),night:gameTime(V2_CLOCK_EPOCH_MS+realMsUntilGameHour(V2_CLOCK_EPOCH_MS,hour+.5)).nightShift===true}));
  const labels=segments.filter(s=>s.peak||s.night).map(s=>({text:`${fmtGameClock({hour:s.hour,minute:0},{first:true,lang:c.lang})} · ${[s.peak?say(c.lang,'peak'):'',s.night?say(c.lang,'night'):''].filter(Boolean).join(' · ')}`,glyph:s.night?'u3:moon':null}));
  return {stateWord:say(c.lang,'dayHours'),title:say(c.lang,'dayHours'),segments,labels,diameter:140};
});
export const PriceBandModel=makeModel('PriceBand',(p,c,state)=>{
  const bounds=c.tables.shops?.priceBand,valid=Array.isArray(bounds)&&bounds.length===2&&bounds.every(finite)&&bounds[1]>=bounds[0]&&bounds[1]-bounds[0]<=2;
  const steps=valid?Array.from({length:Math.floor((bounds[1]-bounds[0])/.05+1e-6)+1},(_,i)=>Math.round((bounds[0]+i*.05)*100)/100):[];
  const value=p.factor!==undefined?(finite(p.factor)?p.factor:null):p.step!==undefined?(finite(p.step)?1+p.step*.05:null):1,index=finite(value)?steps.findIndex(v=>Math.abs(v-value)<1e-6):-1,frac=index<0?null:steps[index]-1;
  const disabled=state==='disabled'||index<0,word=say(c.lang,disabled?'disabled':frac<0?'priceLow':frac>0?'priceHigh':'price');
  return {stateWord:word,title:say(c.lang,'price'),valueText:fmtMoney(p.price,c.lang),percent:fmtPct(frac,{signed:true,lang:c.lang}),steps,index,disabled,wide:p.wide===true,
    ticks:steps.length?[fmtPct(steps[0]-1,{signed:true,lang:c.lang}),'0',fmtPct(steps.at(-1)-1,{signed:true,lang:c.lang})]:[],
    aria:{role:'slider','aria-valuemin':0,'aria-valuemax':Math.max(steps.length-1,0),'aria-valuenow':Math.max(index,0),'aria-valuetext':`${fmtPct(frac,{signed:true,lang:c.lang})} · ${fmtMoney(p.price,c.lang)}`},
    buttons:[button(say(c.lang,'decrease'),'decrease','secondary',44,disabled||index===0),button(say(c.lang,'increase'),'increase','secondary',44,disabled||index===steps.length-1)]};
});
export const RelationMeterModel=makeModel('RelationMeter',(p,c,state)=>{
  const levels=list(p.levels),valid=levels.length===5&&levels.every((r,i)=>typeof r?.id==='string'&&finite(r.min)&&r.min>=0&&(i===0||r.min>levels[i-1].min));
  const points=finite(p.points)&&p.points>=0?p.points:null,index=valid&&points!==null?levels.findLastIndex(r=>points>=r.min):-1,level=levels[index],next=levels[Math.min(index+1,4)];
  const word=level?say(c.lang,level.id):'—',valueText=level?`${count(points)} / ${count(next.min)} ${say(c.lang,'points')}`:'—';
  const segments=valid?levels.map((r,i)=>({id:r.id,word:say(c.lang,r.id),weight:i===4?60:levels[i+1].min-r.min,fixed:i===4,filled:index>i,ratio:points===null?0:clamp((points-r.min)/(i===4?60:levels[i+1].min-r.min),0,1)})):[];
  return {state:p.compact===true?'compact':state==='compact'||state==='flash'?state:level?.id||state,stateWord:word,title:word,valueText,index,segments,compact:p.compact===true||state==='compact',pips:Array.from({length:5},(_,i)=>i<index),
    flash:finite(p.gain)&&p.gain>0?`+${count(p.gain)}`:'',lines:p.nextUnlock?[text(p.nextUnlock)]:[],bar:bar(points,0,valid?levels[4].min:null,valueText,'teal')};
});
export const QueueCardModel=makeModel('QueueCard',(p,c,state)=>{
  const buyPrimary=finite(p.wallet)&&finite(p.buyPrice)&&p.wallet>=p.buyPrice;
  return {stateWord:say(c.lang,state==='offered'?'queueOffer':state==='expired'?'queueExpired':'queuePosition',{n:count(p.position)}),eyebrow:state==='offered'?say(c.lang,'queueOffer'):'',title:text(p.title||p.zone),glyph:'d1-queue',tone:state==='offered'?'sun':'ink',
    position:state==='waiting'?count(p.position):null,
    lines:state==='waiting'?[say(c.lang,'queuePosition',{n:count(p.position)}),say(c.lang,'queueEta',{n:fmtRealLeft(p.etaMs,c.lang)})]:state==='offered'?[say(c.lang,'left',{n:fmtRealLeft(p.remainingMs,c.lang)}),say(c.lang,'queueNote')]:[],
    buttons:state==='waiting'?[button(say(c.lang,'leaveQueue'),'leave')]:state==='offered'?[
      button(`${say(c.lang,'buy')} · ${fmtMoney(p.buyPrice,c.lang)}`,'buy',buyPrimary?'primary':'secondary',48,!buyPrimary),
      button(`${say(c.lang,'rent')} · ${fmtMoney(p.rentPrice,c.lang)} / ${say(c.lang,'perOpenDay')}`,'rent',buyPrimary?'secondary':'primary',48,!!p.rentDisabled),
      button(say(c.lang,'decline'),'decline')]:[]};
});
export const VehicleCardModel=makeModel('VehicleCard',(p,c,state)=>{
  const limits=obj(p.bands),good=finite(limits.good)?limits.good:70,worn=finite(limits.worn)?limits.worn:30,weak=finite(limits.weak)?limits.weak:10;
  const condition=finite(p.condition)&&p.condition>=0&&p.condition<=100?p.condition:null,id=condition===null?null:condition>=good?'good':condition>=worn?'worn':condition>=weak?'weak':'broken';
  const conditionText=id?say(c.lang,id):'—',valueText=condition===null?'—':`${count(condition)} / 100`,empty=state==='empty';
  const fuelText=finite(p.fuel)&&finite(p.fuelMax)?`${fmtDecimal(p.fuel,1,c.lang)} / ${fmtDecimal(p.fuelMax,0,c.lang)} ${say(c.lang,'litres')} · ~${count(p.rangeKm)} km`:'—';
  return {stateWord:say(c.lang,empty?'vehicleEmpty':state),title:empty?say(c.lang,'vehicleEmpty'):text(p.title),glyph:'d1-app-doi-xe',conditionText,valueText,
    bar:empty?null:bar(condition,0,100,`${conditionText} · ${valueText}`,id==='good'?'green':id==='broken'?'alert':'sun'),
    fuelBar:empty?null:bar(p.fuel,0,p.fuelMax,fuelText,'teal'),fuelText,conditionGlyph:id==='broken'?'u3:warning':'d1-condition',
    chips:id==='weak'?[chip(say(c.lang,'slow'),'sun','u3:warning')]:[],
    lines:state==='rented'?[say(c.lang,'rental',{name:text(p.renter),n:fmtRealLeft(p.remainingMs,c.lang)})]:state==='npc'?[text(p.driverLine)]:[],
    modes:empty||state==='rented'?[]:['self','npc','idle'].map(mode=>({...button(say(c.lang,mode),mode,'secondary'),selected:state===mode})),
    buttons:empty?[button(say(c.lang,'buy'),'buy','secondary')]:[
      ...(state==='npc'?[button(say(c.lang,'changeDriver'),'driver')]:[]),
      button(p.nearFuel?`${say(c.lang,'fuel')} · ${fmtMoney(p.fuelPrice,c.lang)}`:say(c.lang,'fuelStation'),p.nearFuel?'fuel':'directions'),
      button(`${say(c.lang,'repair')} · ${fmtMoney(p.repairPrice,c.lang)}`,'repair'),button(say(c.lang,'callVehicle'),'call')],thumbnail:text(p.thumbnail)};
});
export const ServicePromptModel=makeModel('ServicePrompt',(p,c,state)=>{
  const kinds={eat:'counter',ride:'driver',repair:'wrench',photo:'photo-mission',tour:'app-viec-lam',fleet:'app-doi-xe',fleet_rental:'app-doi-xe'};
  const actions={eat:'eatAction',ride:'rideAction',repair:'repair',photo:'photoAction',tour:'tourAction',fleet:'rent',fleet_rental:'rent'};
  const reason=p.reason==='funds'?say(c.lang,'notEnough',{n:fmtMoney(p.price,c.lang)}):say(c.lang,{limit:'pairLimit',busy:'sellerBusy',solo:'onlineOnly'}[p.reason]||'pairLimit');
  const primary=text(p.actionLabel||say(c.lang,actions[p.kind]||'ready'));
  return {stateWord:state==='blocked'?reason:state==='ready'?primary:say(c.lang,state),chips:state==='blocked'?[chip(reason,'alert','u3:warning')]:[],title:text(p.title),glyph:'d1-'+(kinds[p.kind]||'app-viec-lam'),
    lines:[`${text(p.seller)} · ${say(c.lang,'player')}`,text(p.limit)],rows:list(p.facts).map(r=>row(r?.label,r?.value)),finePrint:say(c.lang,'finePrint'),
    buttons:[button(primary,'confirm','primary',48,state!=='ready'),button(say(c.lang,'later'),'later','secondary',48)],aria:state==='busy'?{role:'status','aria-busy':true}:{}};
});
export const EventToastModel=makeModel('EventToast',(p,c,state)=>({stateWord:state==='queued'?say(c.lang,'queued'):text(p.lead),title:text(p.lead),glyph:'d1-event',lines:[say(c.lang,'eventTail',{zone:text(p.zone),n:count(p.hoursLeft)})],buttons:[button(say(c.lang,'directions'),'directions')],aria:{role:'status'}}));
export const RouteStripModel=makeModel('RouteStrip',(p,c,state)=>{
  const stops=list(p.stops).map(s=>text(typeof s==='string'?s:s?.name)),current=Number.isInteger(p.current)?clamp(p.current,0,Math.max(0,stops.length-1)):0;
  return {stateWord:state==='alighting'?say(c.lang,'alighting',{name:text(p.nextStop||stops[current])}):say(c.lang,state),route:text(p.route),routeTone:p.route==='02'?'accent':p.route==='03'?'green':'teal',
    title:say(c.lang,'nextStop',{name:text(p.nextStop||stops[current])}),lines:[fmtRealLeft(p.remainingMs,c.lang)],stops:stops.map((name,i)=>({name,state:i<current?'past':i===current?'current':'future'})),
    buttons:state==='waiting'?[]:[button(say(c.lang,state==='alighting'?'cancel':'alight'),state==='alighting'?'cancel':'alight','secondary',48)],aria:{role:'status'}};
});
export const CollectionTileModel=makeModel('CollectionTile',(p,c,state)=>({stateWord:say(c.lang,{'region-locked':'regionLocked'}[state]||state),title:state==='unseen'?say(c.lang,'unseen'):state==='region-locked'?say(c.lang,'regionLocked'):text(p.name),
  glyph:state==='region-locked'?'d1-lock':'d1-app-so-hai-phong',image:state==='open'||state==='pending'?text(c.tier<=1?p.img96:p.img160):null,imageSize:c.tier<=1?96:160,
  lines:state==='unseen'&&p.zoneHint?[text(p.zoneHint)]:[],stamps:list(p.stamps).map(s=>({label:text(s?.label),done:s?.done===true})),record:text(p.record)}));
export const WeekStripModel=makeModel('WeekStrip',(p,c,state)=>({stateWord:say(c.lang,state),days:['mon','tue','wed','thu','fri','sat','sunDay'].map((key,i)=>({label:say(c.lang,key),state:i===p.today?'today':Number.isInteger(p.today)&&i<p.today?'past':'future',stateWord:say(c.lang,i===p.today?'today':Number.isInteger(p.today)&&i<p.today?'past':'future'),glyph:'d1-cup'}))}));

export const D1_GLYPHS=Object.freeze(['d1-app-album', 'd1-app-cua-hang', 'd1-app-danh-tieng', 'd1-app-doi-xe', 'd1-app-nguoi-quen', 'd1-app-so-hai-phong', 'd1-app-viec-lam', 'd1-app-xuat-than', 'd1-board', 'd1-bus', 'd1-condition', 'd1-counter', 'd1-cup', 'd1-decor', 'd1-driver', 'd1-event', 'd1-ferry', 'd1-fuel', 'd1-gift', 'd1-gio-pho', 'd1-home-pin', 'd1-lock', 'd1-lot-cart', 'd1-lot-front', 'd1-lot-stall', 'd1-mail-warning', 'd1-marker-circle', 'd1-marker-diamond', 'd1-marker-house', 'd1-marker-pin', 'd1-marker-ring-dashed', 'd1-marker-square', 'd1-photo-mission', 'd1-price', 'd1-queue', 'd1-rank-chu', 'd1-rank-hoc-viec', 'd1-rank-tho', 'd1-rank-tho-ca', 'd1-relation', 'd1-seat', 'd1-staff', 'd1-tap', 'd1-till', 'd1-vending', 'd1-vote', 'd1-wrench']);
const modelFns={OrdinalRankBadge:OrdinalRankBadgeModel,CupDivisionBadge:CupDivisionBadgeModel,RankBadge:RankBadgeModel,OfferCard:OfferCardModel,RunningTaskCard:RunningTaskCardModel,QualityBadge:QualityBadgeModel,PayBreakdown:PayBreakdownModel,DailyCapStrip:DailyCapStripModel,TillWidget:TillWidgetModel,PriceBand:PriceBandModel,RelationMeter:RelationMeterModel,QueueCard:QueueCardModel,VehicleCard:VehicleCardModel,ServicePrompt:ServicePromptModel,EventToast:EventToastModel,RouteStrip:RouteStripModel,CollectionTile:CollectionTileModel,WeekStrip:WeekStripModel,EmptyState:EmptyStateModel,LockedNote:LockedNoteModel,SoloOnlyCard:SoloOnlyCardModel,SkeletonRows:SkeletonRowsModel,ErrorChip:ErrorChipModel,ShiftTimer:ShiftTimerModel,QualityMeter:QualityMeterModel,MiniGameFrame:MiniGameFrameModel,ProgressRing:ProgressRingModel,DayRing:DayRingModel};
const spriteUrl=new URL('../../assets/v2/D1/icons.svg',import.meta.url).href;
const cssUrl=new URL('../../css/v2/kit.css',import.meta.url).href;
const svgNs='http://www.w3.org/2000/svg';

/** Stateless views: listen to bubbling clicks on [data-action] and range input.
 * update(root, partialProps) merges props, retains root identity and delegated listeners.
 * Glyph slots: glyphElement (job/page/event/week/service); caller-owned
 * headerElement, bodyElement and footerElement (mini-game, re-appended on paint).
 * Hosts own scheduling, lifetimes, interaction and authority. No automatic clock.
 */
export const createV2Kit=Object.freeze(({doc=globalThis.document,tables,lang='vi',tier=2}={})=>{
  tier=Number.isInteger(tier)&&tier>=0&&tier<=3?tier:2;
  const ctx={tables,lang,tier},instances=new WeakMap();
  const node=(tag,cls,value)=>{const el=doc.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=text(value);return el;};
  const attrs=(el,values)=>{for(const [key,value]of Object.entries(values||{}))el.setAttribute(key,String(value));return el;};
  const svg=(tag,values)=>attrs(doc.createElementNS(svgNs,tag),values);
  const glyph=Object.freeze((id,{size=24,label}={})=>{
    if(typeof id==='string'&&id.startsWith('u3:')){
      const el=icon(id.slice(3),{size,label});el.classList.add('v2k-glyph');return el.ownerDocument===doc?el:doc.importNode(el,true);
    }
    if(!D1_GLYPHS.includes(id))throw new RangeError('Unknown D1 glyph');
    const marker=id.startsWith('d1-marker-'),el=svg('svg',{class:'v2k-glyph',viewBox:marker?'0 0 32 32':'0 0 24 24',width:finite(size)&&size>0?size:24,height:finite(size)&&size>0?size:24,focusable:'false'});
    attrs(el,label?{role:'img','aria-label':text(label)}:{'aria-hidden':'true'});el.append(svg('use',{href:`${spriteUrl}#${id}`}));return el;
  });
  const safeGlyph=(id,size=24)=>{try{return glyph(id,{size});}catch{return glyph('d1-app-viec-lam',{size});}};
  const slot=(provided,fallback,size=24)=>provided?.nodeType===1?provided:safeGlyph(fallback,size);
  const stateWord=m=>node('p','v2k-state',m.stateWord);
  const data=(value,extra='')=>node('span','v2k-data '+extra,value);
  const makeButton=b=>{
    const el=node('button',`u3-button u3-button-${b.kind} ${b.size===56?'u3-button-hero':b.size===44?'u3-button-compact':''} v2k-button`,b.label);
    el.type='button';el.dataset.action=b.action;el.disabled=b.disabled;if(b.selected!==undefined)el.setAttribute('aria-pressed',String(b.selected));return el;
  };
  const actions=buttons=>{const el=node('div','v2k-actions');for(const b of buttons)el.append(makeButton(b));return el;};
  const makeChip=c=>{const variant={sun:'u3-chip-sun',teal:'u3-chip-soft-teal',alert:'u3-chip-alert',quiet:'u3-chip-quiet'}[c.tone]||'u3-chip-quiet';const el=node('span','u3-chip u3-chip-small '+variant+' v2k-chip');el.dataset.tone=c.tone;if(c.glyph)el.append(safeGlyph(c.glyph,16));el.append(node('span','v2k-label',c.text));return el;};
  const makeBar=b=>{
    const el=attrs(node('div','u3-progress v2k-bar'),b.aria);el.dataset.tone=b.tone;
    const fill=node('span','v2k-bar-fill');fill.style.width=`${b.ratio*100}%`;el.append(fill);return el;
  };
  const makeRing=(diameter,stroke,b,segments)=>{
    const ring=svg('svg',{class:'v2k-ring',viewBox:`0 0 ${diameter} ${diameter}`,width:diameter,height:diameter,'aria-hidden':'true'}),radius=(diameter-stroke)/2,length=2*Math.PI*radius;
    ring.append(svg('circle',{class:'v2k-ring-track',cx:diameter/2,cy:diameter/2,r:radius,'stroke-width':stroke}));
    if(segments)for(const s of segments){
      const arc=svg('circle',{class:'v2k-ring-segment',cx:diameter/2,cy:diameter/2,r:radius,'stroke-width':stroke,'stroke-dasharray':`${length/24-2} ${length-length/24+2}`,'stroke-dashoffset':-s.hour*length/24,transform:`rotate(-90 ${diameter/2} ${diameter/2})`});
      arc.dataset.peak=String(s.peak);arc.dataset.night=String(s.night);ring.append(arc);
    }else if(b){const arc=svg('circle',{class:'v2k-ring-value',cx:diameter/2,cy:diameter/2,r:radius,'stroke-width':stroke,'stroke-dasharray':`${b.ratio*length} ${length}`,transform:`rotate(-90 ${diameter/2} ${diameter/2})`});arc.dataset.tone=b.tone;ring.append(arc);}
    return ring;
  };
  const rankBadge=(r,small=true)=>{
    const el=node('span',`u3-chip ${small?'u3-chip-small':''} v2k-rank`);el.dataset.rank=String(r.index);
    if(r.glyph)el.append(safeGlyph(r.glyph,small?16:20));el.append(node('span','v2k-label',r.label));return el;
  };
  const lines=(host,values)=>{for(const value of values)host.append(node('p','v2k-detail',value));};
  function content(root,m,p){
    const floating=['ServicePrompt','EventToast','RouteStrip'].includes(m.name),plain=['OrdinalRankBadge','CupDivisionBadge','RankBadge','QualityBadge','PriceBand','RelationMeter','WeekStrip','ShiftTimer','ProgressRing','SkeletonRows','ErrorChip'].includes(m.name);
    root.className=`v2k-root v2k-${m.name.replace(/[A-Z]/g,(x,i)=>(i?'-':'')+x.toLowerCase())} ${floating?'u3-glass':plain?'':'u3-card'}`;
    root.dataset.state=m.state;root.dataset.tone=m.tone;root.dataset.tier=String(tier);root.dataset.provisional=String(m.provisional);
    attrs(root,m.aria);root.setAttribute('aria-label',m.stateWord);
    const body=node('div','v2k-body');if(m.faded)body.dataset.v2kFaded='true';
    if(m.name==='RankBadge'){root.append(rankBadge(m.rank,m.small));return;}
    if(m.name==='OrdinalRankBadge'){
      root.setAttribute('title',m.title);root.dataset.size=m.podium?'podium':m.small?'small':'default';
      if(m.glyph)root.append(safeGlyph(m.glyph,20));root.append(node('span','v2k-ordinal-value',m.value));return;
    }
    if(m.name==='CupDivisionBadge'){
      root.setAttribute('title',m.title);root.append(node('span','u3-chip u3-chip-small v2k-division',m.value));return;
    }
    if(m.name==='SkeletonRows'){
      for(let i=0;i<m.rowCount;i++)root.append(node('div','v2k-skeleton'));
      if(m.showWords)root.append(stateWord(m));return;
    }
    if(m.name==='WeekStrip'){
      const week=node('div','v2k-week');for(const [i,d]of m.days.entries()){
        const cell=node('div','v2k-week-cell');cell.dataset.state=d.state;cell.setAttribute('aria-label',`${d.label} · ${d.stateWord}`);
        cell.append(node('span','v2k-label',d.label),slot(list(p.glyphElements)[i],d.glyph,20));week.append(cell);
      }root.append(week,stateWord(m));return;
    }
    if(m.name==='QualityBadge'){
      const face=node('div',`v2k-quality-circle ${m.state==='scoring'?'v2k-scoring':''}`);
      if(m.state!=='scoring')face.append(data(m.valueText));root.append(face);
      if(m.glyph)root.append(safeGlyph(m.glyph,48));root.append(stateWord(m));lines(root,m.lines);return;
    }
    if(m.name==='ProgressRing'){
      const ring=attrs(node('div','v2k-ring-wrap'),m.bar.aria);ring.append(makeRing(m.diameter,m.stroke,m.bar));
      if(p.glyphElement?.nodeType===1){const center=node('span','v2k-ring-glyph');center.append(p.glyphElement);ring.append(center);}
      root.append(ring,data(m.valueText),stateWord(m));return;
    }
    if(m.name==='DayRing'){
      root.append(node('h3','v2k-title',m.title),makeRing(m.diameter,8,null,m.segments));
      const legend=node('ul','v2k-day-labels');for(const l of m.labels){const item=node('li','v2k-day-label');if(l.glyph)item.append(safeGlyph(l.glyph,16));item.append(node('span','v2k-label',l.text));legend.append(item);}root.append(legend);return;
    }
    if(m.name==='MiniGameFrame'){
      const header=node('div','v2k-mini-header');
      if(p.headerElement?.nodeType===1)header.append(p.headerElement);
      else header.append(node('h3','v2k-title',m.title),render.ShiftTimer(p),render.QualityMeter({value:p.quality}));
      const arena=node('div','v2k-mini-body');if(p.bodyElement?.nodeType===1)arena.append(p.bodyElement);
      const footer=p.footerElement?.nodeType===1?node('div','v2k-mini-footer'):actions(m.buttons);
      if(p.footerElement?.nodeType===1)footer.append(p.footerElement);
      root.append(header,arena,footer);return;
    }
    if(m.name==='RelationMeter'){
      root.append(node('h3','v2k-title',m.title));
      if(m.compact){const pips=node('div','v2k-pips');pips.setAttribute('aria-label',m.valueText);for(const filled of m.pips){const pip=node('span','v2k-pip');pip.dataset.filled=String(filled);pips.append(pip);}root.append(pips);}
      else{
        const track=attrs(node('div','v2k-rel-bar'),m.bar.aria);for(const s of m.segments){const segment=node('span','v2k-rel-segment');segment.style.flex=s.fixed?'0 0 60px':`${s.weight} 1 0px`;const fill=node('span','v2k-rel-fill');fill.style.width=`${s.ratio*100}%`;segment.append(fill);track.append(segment);}root.append(track,data(m.valueText));lines(root,m.lines);
      }if(m.flash)root.append(data(m.flash,'v2k-flash'));return;
    }
    if(m.name==='PriceBand'){
      const control=node('div','v2k-price-control');
      if(m.wide){
        control.dataset.wide='true';
        const input=node('input','v2k-slider');input.type='range';input.min='0';input.max=String(Math.max(m.steps.length-1,0));input.step='1';input.value=String(Math.max(m.index,0));input.disabled=m.disabled;input.dataset.action='price';attrs(input,m.aria);input.setAttribute('aria-label',m.title);
        const marks=node('div','v2k-slider-marks');marks.setAttribute('aria-hidden','true');for(const step of m.steps){const mark=node('span','v2k-slider-mark');mark.dataset.factor=String(step);marks.append(mark);}
        const ticks=node('div','v2k-ticks');for(const t of m.ticks)ticks.append(data(t));control.append(input,marks,ticks,data(m.valueText),makeChip(chip(m.percent)));
      }else{const value=node('div','v2k-price-value');value.append(data(m.valueText),makeChip(chip(m.percent)));control.append(makeButton({...m.buttons[0],label:'−'}),value,makeButton({...m.buttons[1],label:'+'}));
        const buttons=control.querySelectorAll('button');buttons[0].setAttribute('aria-label',m.buttons[0].label);buttons[1].setAttribute('aria-label',m.buttons[1].label);buttons[0].replaceChildren(safeGlyph('u3:minus',20));buttons[1].replaceChildren(safeGlyph('u3:plus',20));
      }root.append(control,stateWord(m));return;
    }
    if(m.name==='CollectionTile'){
      const art=node('div','v2k-collection-art');if(m.image&&/^\/(?!\/)/.test(m.image)&&m.image!=='—'){
        const img=node('img','v2k-thumbnail');img.src=m.image;img.alt='';img.width=m.imageSize;img.height=m.imageSize;art.append(img);
      }else art.append(slot(p.glyphElement,m.glyph,32));body.append(art,node('p','v2k-label',m.title));
      if(m.state!=='open'&&m.stateWord!==m.title)body.append(stateWord(m));lines(body,m.lines);
      if(m.stamps.length){const stamps=node('div','v2k-stamps');for(const s of m.stamps){const stamp=node('span','v2k-stamp');stamp.dataset.done=String(s.done);stamp.setAttribute('aria-label',s.label);if(s.done)stamp.append(safeGlyph('u3:check',12));stamps.append(stamp);}body.append(stamps);}
      if(m.record!=='—')body.append(node('p','v2k-detail',m.record));root.append(body);return;
    }
    if(m.name==='VehicleCard'&&m.state==='empty'){root.append(node('h3','v2k-title',m.title),actions(m.buttons));return;}
    if(m.name==='RouteStrip'){
      const route=node('span','v2k-route-number',m.route);route.dataset.tone=m.routeTone;body.append(route);
      const stops=node('div','v2k-stops');for(const s of m.stops){const dot=node('span','v2k-stop');dot.dataset.state=s.state;dot.setAttribute('aria-label',s.name);stops.append(dot);}body.append(stops);
    }
    if(m.eyebrow)body.append(node('p','v2k-eyebrow',m.eyebrow));
    if(m.glyph||m.title){const head=node('div','v2k-heading');
      if(m.glyph&&m.name!=='VehicleCard'){const well=node('span','v2k-well'+(m.name==='OfferCard'?' v2k-tile':''));well.append(slot(p.glyphElement,m.glyph,m.name==='EmptyState'?40:24));head.append(well);}
      const titles=node('div','v2k-heading-text');if(m.title)titles.append(node('h3','v2k-title',m.title));if(m.rank)titles.append(rankBadge(m.rank));head.append(titles);body.append(head);
    }
    if(m.name==='VehicleCard'){
      const thumb=node('div','v2k-vehicle-thumb');
      if(/^\/(?!\/)/.test(m.thumbnail)){const image=node('img','v2k-vehicle-image');image.src=m.thumbnail;image.alt='';image.width=96;image.height=64;thumb.append(image);}else thumb.append(safeGlyph('d1-app-doi-xe',32));body.prepend(thumb);
    }
    if(m.name==='OfferCard'){
      body.prepend(node('p','v2k-micro v2k-expiry',m.expiry));
      const place=node('p','v2k-place');const name=node('span','v2k-place-name',m.place);name.dataset.v2kEllipsis='';place.append(name,node('span','v2k-label',m.distance));body.append(place);
      const facts=node('div','v2k-facts');for(const f of m.facts)facts.append(data(f,'v2k-fact'));body.append(facts);
    }
    if(m.position!==undefined&&m.position!==null)body.append(data(m.position,'v2k-position'));
    if(typeof m.timer==='string'){const timer=node('div','v2k-timer');timer.append(data(m.timer),node('span','v2k-label',m.timerLabel));body.append(timer);}
    if(m.name==='TillWidget'){const money=node('div','v2k-money-line');money.append(data(m.valueText),node('span','v2k-detail',m.capText));body.querySelector('.v2k-heading-text').append(money);}else if(m.valueText&&m.name!=='DailyCapStrip')body.append(data(m.valueText));
    if(m.conditionText){const condition=node('div','v2k-condition');condition.append(safeGlyph(m.conditionGlyph,20),node('span','v2k-label',m.conditionText));body.append(condition);}
    if(m.bar){if(m.name==='DailyCapStrip'){const capLine=node('div','v2k-cap-line');capLine.append(makeBar(m.bar),data(m.valueText));body.append(capLine);}else body.append(makeBar(m.bar));}
    if(m.fuelBar){const fuel=node('div','v2k-condition');fuel.append(safeGlyph('d1-fuel',20),data(m.fuelText));body.append(fuel,makeBar(m.fuelBar));}
    lines(body,m.lines);
    if(m.rows.length){const rows=node('dl','v2k-rows');for(const r of m.rows){const pair=node('div','v2k-row');if(r.total)pair.dataset.total='true';const label=node('dt','v2k-row-label',r.label),value=node('dd','v2k-row-value');value.dataset.tone=r.tone;
      if(r.glyph){const g=safeGlyph(r.glyph,16);if(r.tone==='cost')g.classList.add('v2k-arrow-down');value.append(g);}value.append(data(r.value));pair.append(label,value);rows.append(pair);}body.append(rows);}
    if(m.chips.length){const chips=node('div','v2k-chips');for(const c of m.chips)chips.append(makeChip(c));body.append(chips);}
    if(m.modes?.length)body.append(actions(m.modes));
    if(m.buttons.length)body.append(actions(m.buttons));
    if(m.finePrint)body.append(node('p','v2k-detail',m.finePrint));
    if(m.collectedText){const receipt=node('p','v2k-receipt',m.collectedText);receipt.setAttribute('role','status');body.append(receipt);}
    root.append(body);
    if(m.faded||!body.textContent.includes(m.stateWord))root.append(stateWord(m));
  }
  function paint(root,name,props){
    const previous=instances.get(root);if(previous?.frame)doc.defaultView?.cancelAnimationFrame(previous.frame);
    const p=obj(props),m=modelFns[name](p,ctx),active=root.contains(doc.activeElement)?doc.activeElement:null,focused=active?.dataset?.action;
    const old=previous?.props,owned=active&&[old?.headerElement,old?.bodyElement,old?.footerElement,old?.glyphElement,...list(old?.glyphElements)].some(el=>el?.nodeType===1&&el.contains(active));
    root.replaceChildren();for(const key of ['role','aria-busy'])root.removeAttribute(key);content(root,m,p);
    const record={name,props:p,model:m,frame:null};instances.set(root,record);
    if(owned&&root.contains(active))active.focus();
    else if(focused){const target=Array.from(root.querySelectorAll('[data-action]')).find(el=>el.dataset.action===focused);target?.focus();}
    const motion=doc.documentElement?.dataset,instant=tier<=1||motion?.motion==='reduced'||motion?.glass==='solid'||doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(name==='TillWidget'&&m.state==='collecting'&&finite(m.countTo)&&!instant&&doc.defaultView?.requestAnimationFrame){
      const receipt=root.querySelector('.v2k-receipt');receipt.textContent=say(lang,'collected',{n:fmtMoney(0,lang)});let start=null;
      const tick=now=>{if(instances.get(root)!==record||!root.isConnected)return;start??=now;const fraction=Math.min(1,(now-start)/600);receipt.textContent=say(lang,'collected',{n:fmtMoney(Math.round(m.countTo*fraction),lang)});if(fraction<1)record.frame=doc.defaultView.requestAnimationFrame(tick);};
      record.frame=doc.defaultView.requestAnimationFrame(tick);
    }
    return root;
  }
  const render=Object.freeze(Object.fromEntries(KIT_COMPONENTS.map(({name})=>[name,Object.freeze((props={})=>paint(node('section','v2k-root'),name,props))])));
  const update=Object.freeze((el,props={})=>{const old=instances.get(el);if(!old)return el;return paint(el,old.name,{...old.props,...obj(props)});});
  const ensureCss=Object.freeze(()=>{let link=doc.querySelector('link[data-v2kit]');if(!link){link=doc.createElement('link');link.rel='stylesheet';link.href=cssUrl;link.dataset.v2kit='';doc.head.append(link);}return link;});
  return Object.freeze({render,update,glyph,ensureCss});
});

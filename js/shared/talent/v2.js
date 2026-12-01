import {freezeData} from '../v2/econ.js';

// Missing parameters are neutral. Legacy-only rows remain owned by their v1 consumer.
export const JOB_PARAMS=freezeData({
 timingWindowMul:'mul',toleranceMul:'mul',patienceMul:'mul',choiceTimeMul:'mul',
 capacityMul:'mul',stabilityMul:'mul',actionTimeMul:'mul',previewCount:'count',retryCount:'count'
});
export const V2_SYSTEMS=freezeData({
 'shop4.manager':'G8','shop4.counter':'G8','npc.contacts':'G12','npc.dialogue':'G12',
 'so.photo_mission':'G16','life.exercise':'v1','life.shuttle':'v1','life.chess':'v1',
 'life2.fishing':'v1','talent.roles':'v1'
});
const effect=(key,value,jobs,systems,vi,en)=>({key,value,jobs,systems,text:{vi,en}});
const kept=(legacyKey,value,system,vi,en)=>({legacyKey,value,jobs:[],systems:[system],text:{vi,en}});
const role=(roleId,vi,en)=>({...kept('role.'+roleId,roleId,'talent.roles',vi,en),roleId});
export const V2_EFFECTS=freezeData({
 'trade.t1':effect('previewCount',8,['ban_hang_cho'],['shop4.manager'],'Xem trước 8 gợi ý sắp hàng và chuẩn bị quầy.','Preview 8 hints for stock and counter preparation.'),
 'trade.t2':effect('actionTimeMul',.8,['tra_da','ban_hang_cho'],['shop4.counter'],'Rút ngắn 20 % thời gian thao tác cố định tại quầy.','Shorten fixed counter handling actions by 20 %.'),
 'trade.t3':effect('toleranceMul',1.25,['ban_hang_cho'],[],'Nới 25 % khoảng giá hợp ý khi mặc cả.','Widen the acceptable bargaining price band by 25 %.'),
 'trade.t4':effect('patienceMul',1.25,['tra_da','ca_phe','ban_hang_cho'],['shop4.counter'],'Khách chờ phục vụ lâu hơn 25 %.','Customers wait 25 % longer for service.'),
 'trade.t5':role('trade','Mở vai quản lý hai quầy đang có.','Unlock the existing two-counter manager role.'),
 'drive.t1':effect('previewCount',3,['xe_om','giao_hang','taxi','xe_tai'],[],'Xem trước 3 điểm dừng của chuyến đi.','Preview 3 stops on the route.'),
 'drive.t2':effect('toleranceMul',1.25,['xe_om','giao_hang','taxi','xe_tai'],[],'Nới 25 % vùng dừng và bàn giao hợp lệ.','Widen valid stopping and handover areas by 25 %.'),
 'drive.t3':effect('stabilityMul',.8,['xe_om','taxi','lai_cau'],[],'Giảm 20 % rung, lắc và mất độ êm khi điều khiển.','Reduce sway, jolts and smoothness loss by 20 %.'),
 'drive.t4':effect('stabilityMul',.8,['giao_hang','xe_tai'],[],'Giảm 20 % xô lệch của hàng đang chở.','Reduce carried cargo disturbance by 20 %.'),
 'drive.t5':role('drive','Mở vai điều phối tổ xe đang có.','Unlock the existing ride crew coordinator role.'),
 'craft.t1':effect('previewCount',3,['phu_bep','banh_da_cua','nem_cua_be','banh_mi_que','sua_xe'],[],'Xem trước 3 bước chuẩn bị hoặc sửa chữa.','Preview 3 preparation or repair steps.'),
 'craft.t2':effect('timingWindowMul',1.2,['phu_bep','banh_da_cua','banh_mi_que','ca_phe','sua_xe'],[],'Nới 20 % cửa sổ căn nhịp thao tác.','Widen action timing windows by 20 %.'),
 'craft.t3':effect('toleranceMul',1.25,['nem_cua_be','tho_han'],[],'Nới 25 % sai số tỉ lệ và vị trí thao tác.','Widen ratio and placement tolerances by 25 %.'),
 'craft.t4':effect('capacityMul',1.25,['phu_bep','banh_da_cua','nem_cua_be','banh_mi_que'],[],'Mỗi mẻ lớn hơn 25 %, làm tròn xuống và thêm ít nhất một suất.','Increase batch size by 25 %, rounded down with at least one extra portion.'),
 'craft.t5':role('craft','Mở vai bếp chính của phố đang có.','Unlock the existing neighborhood cook role.'),
 'social.t1':effect('previewCount',4,[],['npc.contacts'],'Xem trước 4 gợi ý liên hệ trong phố.','Preview 4 neighborhood contact hints.'),
 'social.t2':effect('choiceTimeMul',1.25,['tra_da','huong_dan','ban_hang_cho'],['npc.dialogue'],'Có thêm 25 % thời gian chọn câu trả lời.','Gain 25 % more time to choose a reply.'),
 'social.t3':effect('patienceMul',1.25,['chup_anh','xe_om','taxi'],[],'Khách và hành khách chờ lâu hơn 25 %.','Customers and passengers wait 25 % longer.'),
 'social.t4':effect('retryCount',1,['tra_da','huong_dan'],['npc.dialogue'],'Có thêm một lần thử lại câu trả lời.','Gain one retry when choosing a reply.'),
 'social.t5':role('social','Mở vai đứng ra tổ chức sinh hoạt đang có.','Unlock the existing community host role.'),
 'river.t1':effect('previewCount',6,['ngu_dan_song','ngu_dan_bien'],[],'Xem trước 6 gợi ý con nước và lượt thả.','Preview 6 current and casting hints.'),
 'river.t2':effect('timingWindowMul',1.25,['ngu_dan_song','ngu_dan_bien'],['life2.fishing'],'Nới 25 % cửa sổ kéo cá đúng lúc.','Widen fishing reaction windows by 25 %.'),
 'river.t3':effect('actionTimeMul',.8,['ngu_dan_song','ngu_dan_bien'],[],'Rút ngắn 20 % thời gian gỡ và thu dụng cụ.','Shorten fixed untangling and gear handling by 20 %.'),
 'river.t4':effect('stabilityMul',.75,['hoa_tieu','ngu_dan_song'],[],'Giảm 25 % trôi lệch và nhiễu do dòng nước.','Reduce drift and current disturbance by 25 %.'),
 'river.t5':role('river','Mở vai chủ chuyến đò đang có.','Unlock the existing ferry host role.'),
 'heritage.t1':effect('previewCount',4,['huong_dan'],[],'Xem trước 4 gợi ý điểm dừng và chuyện phố.','Preview 4 hints about tour stops and local stories.'),
 'heritage.t2':effect('toleranceMul',1.25,[],['so.photo_mission'],'Nới 25 % sai số khung hình của nhiệm vụ ảnh.','Widen photo mission framing tolerances by 25 %.'),
 'heritage.t3':effect('patienceMul',1.25,['huong_dan'],[],'Đoàn khách chờ ở điểm dừng lâu hơn 25 %.','Tour groups wait 25 % longer at stops.'),
 'heritage.t4':effect('stabilityMul',.8,['huong_dan'],[],'Giảm 20 % mức tản đoàn trong chuyến dẫn phố.','Reduce tour group straggling by 20 %.'),
 'heritage.t5':role('heritage','Mở vai người dẫn phố đang có.','Unlock the existing neighborhood guide role.'),
 'sport.t1':effect('timingWindowMul',1.2,['boc_xep'],['life.exercise'],'Nới 20 % cửa sổ căn nhịp nâng hàng và tập luyện.','Widen lifting and exercise timing windows by 20 %.'),
 'sport.t2':effect('stabilityMul',.8,['boc_xep'],['life.shuttle'],'Giảm 20 % lắc chồng hàng; giữ hiệu ứng đá cầu hiện có.','Reduce stack sway by 20 %; retain the existing shuttle effect.'),
 'sport.t3':kept('sport.clock_pct',20,'life.chess','Giữ thêm 20 % tổng giờ suy nghĩ trong ván cờ có giờ.','Keep 20 % more total thinking time in timed chess.'),
 'sport.t4':kept('sport.replay_count',10,'life.chess','Giữ 10 ván cờ đã kết thúc để xem lại.','Keep 10 finished chess games for replay.'),
 'sport.t5':role('sport','Mở vai người giữ sân đang có.','Unlock the existing court host role.'),
 'arts.t1':effect('previewCount',4,['nghe_si'],[],'Xem trước 4 mẫu nhịp của buổi diễn.','Preview 4 rhythm patterns for the performance.'),
 'arts.t2':effect('timingWindowMul',1.25,['nghe_si'],[],'Nới 25 % cửa sổ bắt nhịp biểu diễn.','Widen performance timing windows by 25 %.'),
 'arts.t3':effect('toleranceMul',1.25,['chup_anh'],[],'Nới 25 % sai số căn khung ảnh.','Widen photo framing tolerances by 25 %.'),
 'arts.t4':effect('actionTimeMul',.8,['nghe_si'],[],'Rút ngắn 20 % thời gian chuyển tiết mục.','Shorten fixed transitions between acts by 20 %.'),
 'arts.t5':role('arts','Mở vai chủ sân khấu nhỏ đang có.','Unlock the existing street stage host role.')
});

const EMPTY=Object.freeze({});
const safe=fn=>Object.freeze((...args)=>{try{return fn(...args);}catch{return EMPTY;}});
const validValue=(key,value)=>Number.isFinite(value)&&(JOB_PARAMS[key]==='count'
 ? Number.isSafeInteger(value)&&value>=0
 : value>=.7&&value<=1.3&&(['stabilityMul','actionTimeMul'].includes(key)?value<=1:value>=1));
export const talentParams=safe((nodes,target)=>{
 if(!Array.isArray(nodes)||!nodes.every(id=>typeof id==='string'&&Object.hasOwn(V2_EFFECTS,id))||!target||typeof target!=='object'||Array.isArray(target)||Object.keys(target).length!==1)return EMPTY;
 const kind=Object.hasOwn(target,'jobId')?'jobId':Object.hasOwn(target,'system')?'system':null;
 if(!kind||typeof target[kind]!=='string')return EMPTY;
 const params={};
 for(const id of new Set(nodes)){
  const row=Object.hasOwn(V2_EFFECTS,id)?V2_EFFECTS[id]:null;
  if(!row?.key||!(kind==='jobId'?row.jobs:row.systems).includes(target[kind]))continue;
  const key=row.key;
  params[key]=JOB_PARAMS[key]==='count'?Math.max(params[key]??0,row.value):(params[key]??1)*row.value;
 }
 for(const key of Object.keys(params))if(JOB_PARAMS[key]==='mul')params[key]=Math.max(.7,Math.min(1.3,params[key]));
 return Object.keys(params).length?Object.freeze(params):EMPTY;
});
export const withTalent=safe((base,key,params)=>{
 if(!Number.isFinite(base)||base<0||typeof key!=='string'||!Object.hasOwn(JOB_PARAMS,key)||!params||typeof params!=='object'||Array.isArray(params))return EMPTY;
 if(!Object.hasOwn(params,key))return base;
 const value=params[key];if(!validValue(key,value))return EMPTY;
 if(JOB_PARAMS[key]==='count')return Math.max(base,value);
 const adjusted=key==='capacityMul'&&value>1?Math.max(Math.floor(base)+1,Math.floor(base*value)):base*value;
 return Number.isFinite(adjusted)?adjusted:EMPTY;
});
export const v2EffectText=safe((nodeId,lang='vi')=>typeof nodeId==='string'&&Object.hasOwn(V2_EFFECTS,nodeId)&&['vi','en'].includes(lang)?V2_EFFECTS[nodeId].text[lang]:EMPTY);

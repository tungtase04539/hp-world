import fs from 'node:fs';
// Original short speech; only mild youth words from docs/TU_LONG_GIOI_TRE.md.
import { TALK_ROLES } from '../../js/npc_talk_data.js';
const rows=`Trà đá|Tea seller|P1|lake,street|8-22|pour|kettle|QC|Nước mát đây, ngồi nghỉ tí nhá.|Cool tea here. Have a seat.
Bánh mì|Bread seller|P2|station,street|6-10,16-21|serve|tongs|SH|Bánh còn giòn, ăn luôn cho nóng nhá.|Fresh bread. Eat it while it is warm.
Bánh đa cua|Noodle seller|P1|lake|6-14,17-21|serve|ladle|QC|Bát vừa xong, cầm từ từ thôi.|Your bowl is ready. Careful, it is hot.
Gánh hoa quả|Fruit vendor|P7|market,lake|6-12|arrange|basket|SH|Quả ngọt đây, chọn từ từ nhá.|Sweet fruit here. Take your time.
Hàng hoa|Florist|P6|quanhoa|7-18|arrange|flowers|AN|Bó này vừa tay, bạn xem nhá.|This bunch is a nice size. Have a look.
Bán rau|Vegetable seller|P1|market|5-11|arrange|basket|SH|Rau tươi đấy, để tôi cân cho.|Fresh greens. Let me weigh them.
Bán cá|Fish seller|P2|market|5-11|arrange|tray|CA|Nền hơi ướt, đi cẩn thận nhá.|The ground is wet. Watch your step.
Cà phê|Coffee server|P6|street,opera|7-22|pour|tray|QC|Cà phê xong rồi, mời bạn.|Your coffee is ready.
Sách cũ|Bookseller|P4|market|9-17|read|book|SH|Quyển này hay, cứ xem đã nhá.|That is a good book. Have a look.
Thợ khóa|Locksmith|P3|street,market|8-18|repair|key||Đợi tôi thử chìa một tí.|Let me check the key.
Xe ôm|Motorbike driver|P2|station|6-22|wait|helmet|XO|Đi đâu đấy, đội mũ chắc nhá.|Where to? Fasten your helmet.
Shipper|Delivery worker|P2|station,street|6-22|deliver|parcel|SH|Gói của bạn đây, kiểm lại nhá.|Here is your parcel. Please check it.
Taxi|Taxi driver|P3|station,opera|6-22|wait|phone|TX|Bạn đợi bên hè, tôi ghé vào.|Wait on the pavement. I will pull in.
Xích lô|Cyclo driver|P4|opera,lake|7-19|wait|hat|HD|Gió mát phết, đi một vòng không?|Lovely breeze. Fancy a ride?
Lái buýt|Bus driver|P3|street|6-21|wait|book|HD|Lên từ từ thôi, còn chỗ mà.|Take your time. There is room.
Xe đạp hàng|Cargo cyclist|P2|market,street|6-17|deliver|basket|SH|Để tôi buộc lại giỏ đã nhá.|Let me secure this basket.
Công nhân cảng|Port worker|P3|port|6-14,14-22|carry|parcel|SH|Nép bên này, tôi bê qua đã.|Step this way while I carry this past.
Ngư dân|Fisher|P3|port|5-12|net|rope|CA|Đợi tôi gỡ nốt mắt lưới này.|Let me untangle this mesh.
Thủy thủ dân sự|Civilian sailor|P3|port|7-18|net|rope|HD|Dây gọn rồi, nghỉ tay tí nhá.|The rope is tidy. Time for a break.
Thuyền trưởng dân sự|Civilian captain|P4|port|7-18|read|book|HD|Bạn đứng trên bờ chờ tôi nhá.|Please wait here on the bank.
Điều dưỡng|Nurse|P2|street|6-8,16-19|commute|medical_bag|XO,TX|Tôi vừa hết ca, về nghỉ tí đã.|My shift is over. Time for a rest.
Bác sĩ|Doctor|P6|street|7-9,16-19|read|book|TX|Để tôi cất tập hồ sơ đã nhá.|Let me put these papers away.
Giáo viên|Teacher|P6|thptnq,thcsnq|6.5-8,16-18|commute|book|XO|Các em đi gọn bên hè nhá.|Keep to the pavement, everyone.
Văn phòng|Office worker|P2|street,postoffice|7-9,11-13,17-19|phone|satchel|QC,TX|Xong việc rồi, kiếm cốc nước thôi.|Work is done. Time for a drink.
Bảo vệ dân sự|Civilian guard|P3|station,postoffice|6-14,14-22|patrol|radio|QC|Lối vào bên kia, tôi chỉ cho.|The entrance is over there. Let me show you.
Lao công|Street cleaner|P1|lake,street|5-8,20-23|sweep|broom|QC|Tôi quét nốt, bạn đi bên này nhá.|This side please while I finish sweeping.
Thợ sửa xe|Mechanic|P3|street|7-19|repair|wrench|SH,XO|Bánh hơi non, bơm thêm tí là được.|The tyre is low. A little air will do.
Thợ may|Tailor|P7|street,market|8-18|sew|cloth|SH|Để tôi đo lại cho vừa nhá.|Let me measure it for a good fit.
Thợ ảnh|Photographer|P6|opera,quanhoa|9-20|photo|camera|AN|Đứng bên này, ánh sáng đẹp hơn đấy.|The light is nicer over here.
Nhạc công phố|Street musician|P6|opera|17-22|guitar|guitar|NH|Ngồi nghe một đoạn tôi mới nghĩ nhá.|Listen to a little tune I just made.
Hướng dẫn viên|Guide|P2|opera,station|6-14|point|map|HD|Đi cùng tôi, qua lối bên này nhá.|Follow me. We will go this way.
Bưu chính|Postal worker|P4|postoffice|8-16|sort|satchel|SH|Thư đã xếp rồi, đợi tôi tí nhá.|The letters are sorted. Just a moment.
Cụ dưỡng sinh|Elder exercise|P7|lake|5-7,16-18|exercise|none|QC|Cứ chậm thôi, có vội gì đâu.|Take it slowly. There is no hurry.
Học sinh|Pupil|P8|thptnq,thcsnq|6.5-8,16-18|student|backpack|HD|Bài nhóm xong rồi, chill tí nhá.|Our group project looks good. Wait a moment.
Sinh viên|Student|P6|lake,street|7-9,16-21|student|book|NH,QC|Ra hồ chill tí, rồi về làm bài nhá.|A little break by the lake, then back to studying.
Phụ huynh|Parent|P1|thptnq,thcsnq|6.5-8,16-18|wait|satchel|XO,TX|Đợi con tan học, tôi đứng gọn đây.|Waiting for school to finish. I will stand here.
Du khách|Visitor|P2|station,opera,quanhoa|8-21|photo|camera|HD,AN,TX|Phố đẹp nhể, để tôi xem bản đồ.|Lovely streets. Let me check the map.
Chạy bộ|Runner|P6|lake|5-8,17-20|run|bottle|QC|Một vòng nữa thôi, rồi nghỉ nhá.|One more lap, then a rest.
Chăm hồ/cây|Gardener|P3|lake|6-12,16-21|water|watering_can||Cây vừa tưới, đi vòng bên này nhá.|I have just watered the plants. Come this way.
Kể chuyện đảo|Island storyteller|P4|catba|7-18|point|map|HD|Để tôi kể chuyện bến này cho nghe.|Let me tell you about this harbour.`;
const roles=rows.split('\n').map((row,i)=>{const [vi,en,base,a,h,loop,prop,j,line,english]=row.split('|');return {id:String(i+1).padStart(2,'0'),name:{vi,en},base,anchors:a.split(','),schedule:h.split(',').map(v=>v.split('-').map(Number)),loop,loopSeconds:8+(i*7%23),prop,jobBindings:j?j.split(','):[],ageBand:i===33?'teen':i===32?'elder':'adult',featureGate:i===17?'QUEST3_DOSON_READY':i===39?'REGION_CATBA_READY':null,dialogue:[{vi:line,en:english,clip:`npc4_role_${String(i+1).padStart(2,'0')}_greet`,situation:'greet'},{vi:i===33?'Nhóm mình có vibe vui phết nhá.':i===34?'Xong bài rồi, chill tí nhá.':'Đợi một tí nhá, tôi xong ngay đây.',en:i===33?'Brilliant. We can finish tomorrow.':i===34?'All good. Time for a break.':'Just a moment. I will be done soon.',clip:`npc4_role_${String(i+1).padStart(2,'0')}_work`,situation:'work'}]};});
// Text hooks share the authored occupation copy; this does not generate audio.
for (const role of roles) {
  if (!['31','34','35'].includes(role.id)) {
    const line = TALK_ROLES[role.id].find(line => line.id === `${role.id}:work:1`);
    Object.assign(role.dialogue[1], { vi:line.vi, en:line.en });
  }
}
Object.assign(roles.find(role => role.id === '14').dialogue[0], { vi:'Ngồi xích lô đi một vòng không?', en:'Fancy a turn in the cyclo?' });
roles.find(role => role.id === '34').dialogue[0].en = 'Group project done. Time for a little break.';
roles.find(role => role.id === '34').dialogue[1].en = 'Our group has such a fun feel.';
const presets=roles.flatMap(r=>Array.from({length:4},(_,v)=>({id:`r${r.id}_v${v}`,archetypeId:r.id,base:r.id==='34'?(v%2?'P5':'P8'):r.id==='33'?(v%2?'P4':'P7'):r.base,identitySeed:Number(r.id)*4+v,look:0,face:v%2,outfit:v,propSet:r.prop,hair:v>>1,ageBand:r.ageBand,review:'candidate; blind recognition pending'})));
const assets=Object.fromEntries(Array.from({length:8},(_,i)=>['P'+(i+1),{full:`assets/npc4_P${i+1}.glb`,lite:`assets_lite/npc4_P${i+1}.glb`} ]));
const data={version:1,qaOnly:true,roles,presets,assets,approvedCount:0,storyRole:{guide:'31',coba:'03',xichlo:'14',captain:'20',fisherman:'18',catba:'40',florist:'05',man_ga:'31',nghiem_buu:'32',thao_hoa:'05',loc_ho:'39',truc_so:'09',yen_tra:'01',hien_lai:'11',binh_giao:'12',phuc_anh:'29',sau_bien3:'18',mai_nhac:'30'},voice:{event:'hp:npc4-speech',resolver:'clip name; B3 supplies playback',cooldownSeconds:30,simultaneous:1},provenance:'Original fictional occupational dialogue. Youth vocabulary: docs/TU_LONG_GIOI_TRE.md. No TTS spend. Candidates are not human-approved identities.'};
data.storyBase={guide:'P2',coba:'P1',xichlo:'P3',captain:'P3',florist:'P7',man_ga:'P1',nghiem_buu:'P3',thao_hoa:'P6',loc_ho:'P3',truc_so:'P4',yen_tra:'P1',hien_lai:'P3',binh_giao:'P2',phuc_anh:'P3',sau_bien3:'P3',mai_nhac:'P6'};
for(const r of roles){if(['04','28'].includes(r.id))r.base='P1';if(r.id==='40')r.base='P2';if(['14','20','32'].includes(r.id))r.base='P3';}
for(const p of presets){const role=roles.find(r=>r.id===p.archetypeId);if(!['33','34'].includes(p.archetypeId)){p.base=p.outfit%2?'P3':role.base==='P3'?'P2':role.base;if(p.archetypeId==='09')p.base=p.outfit%2?'P4':'P7';if(p.archetypeId==='05'&&p.outfit===2)p.base='P7';}p.ageBand=['P4','P7'].includes(p.base)?'elder':['P5','P8'].includes(p.base)?'teen':'adult';p.look=p.archetypeId==='35'?(p.base==='P3'?1:0):['P5','P8'].includes(p.base)?0:p.base==='P3'&&p.archetypeId!=='17'?1:p.base==='P2'?p.outfit%2:p.outfit%3;}
for(const [base,a] of Object.entries(assets))a.variants=Array.from({length:6},(_,v)=>({look:Math.floor(v/2),face:v%2,full:'assets/npc4_'+base+'_l'+Math.floor(v/2)+'_f'+(v%2)+'.glb',lite:'assets_lite/npc4_'+base+'_l'+Math.floor(v/2)+'_f'+(v%2)+'.glb'}));
fs.writeFileSync('content/npc4/expand.json',JSON.stringify(data,null,2)+'\n');
const voices={version:1,status:'text and clip-name hooks; no recorded audio yet',event:data.voice.event,roles:roles.flatMap(r=>r.dialogue.map(line=>({role:r.id,base:r.base,...line}))),story:Object.keys(data.storyRole).map(id=>({id,pattern:'npc4_story_'+id+'_NN',textSource:'existing NPC_DATA lines or authoritative quest catalog; do not rewrite story dialogue'}))};
fs.writeFileSync('content/npc4/voice_manifest.json',JSON.stringify(voices,null,2)+'\n');
console.log(JSON.stringify({roles:roles.length,presets:presets.length}));

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {FOOD_EVENT_LIMITS} from '../../js/shared/v2/jobs/food/common.js';

const fail=message=>{throw Error(message);};
const clone=v=>structuredClone(v);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hash=s=>createHash('sha256').update(s).digest('hex');
const money=n=>Number.isSafeInteger(n)&&n>=0;
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
const asJSON=v=>{
 const encoded=JSON.stringify(v,(_k,x)=>{
  if(x===undefined||typeof x==='number'&&!Number.isFinite(x)||typeof x==='function'||typeof x==='symbol'||typeof x==='bigint')fail('invalid finite JSON value');
  return x;
 },2);
 if(encoded===undefined)fail('invalid JSON value');return encoded;
};

// A small JSON span reader keeps all unselected bytes, including whitespace.
function spans(source){
 JSON.parse(source);let i=0;const result=new Map();
 const ws=()=>{while(i<source.length&&/\s/.test(source[i]))i++;};
 function string(){const start=i++;while(i<source.length){const c=source[i++];if(c==='\\')i++;else if(c==='"')return JSON.parse(source.slice(start,i));}fail('unterminated JSON string');}
 function value(keys){
  ws();const start=i;
  if(source[i]==='{'){
   i++;ws();const seen=new Set();
   if(source[i]!=='}')while(true){const key=string();if(seen.has(key))fail('duplicate JSON key');seen.add(key);ws();if(source[i++]!==':')fail('JSON colon');value([...keys,key]);ws();if(source[i]!==',')break;i++;ws();}
   if(source[i++]!=='}')fail('JSON object');
  }else if(source[i]==='['){
   i++;ws();let n=0;if(source[i]!==']')while(true){value([...keys,n++]);ws();if(source[i]!==',')break;i++;}
   if(source[i++]!==']')fail('JSON array');
  }else if(source[i]==='"')string();else while(i<source.length&&!/[\s,}\]]/.test(source[i]))i++;
  result.set(JSON.stringify(keys),[start,i]);
 }
 value([]);return result;
}
export function editJsonValues(source,edits){
 const positions=spans(source),changes=edits.map(({path:keys,value})=>{
  const range=positions.get(JSON.stringify(keys));if(!range)fail('missing JSON path '+JSON.stringify(keys));
  const [start,end]=range,line=source.slice(source.lastIndexOf('\n',start-1)+1,start),indent=line.match(/^\s*/)[0];
  return {start,end,text:asJSON(value).replace(/\n/g,'\n'+indent)};
 }).sort((a,b)=>a.start-b.start);
 for(let n=1;n<changes.length;n++)if(changes[n].start<changes[n-1].end)fail('overlapping JSON edit paths');
 for(const c of changes.reverse())source=source.slice(0,c.start)+c.text+source.slice(c.end);
 return source;
}
export function assertUnchanged(before,after,paths){
 const mask=s=>editJsonValues(s,paths.map(path=>({path,value:'G4_ALLOWED_VALUE'})));
 if(mask(before)!==mask(after))fail('unauthorized input byte drift');return true;
}
const foodPaths=()=>Array.from({length:18},(_,n)=>['id','priceBand','priceSource','satiety','sangKhoai'].map(key=>['rows',n+12,key])).flat();

export function buildFoodRows({foods,recipes,shops,economy,idMap,defaults,hotBySlot}){
 if(foods?.rows?.length!==30||recipes?.rows?.length!==8||idMap?.rows?.length!==30)fail('invalid food input counts');
 const meal=economy?.living?.meal,fraction=shops?.ingredientsFraction;
 if(!Array.isArray(meal)||meal.length!==2||!meal.every(money)||meal[0]>meal[1]||!Number.isFinite(fraction)||fraction<0||fraction>1)fail('invalid G0 price/fraction');
 const proposals=foods.rows.slice(0,12).filter(f=>f.priceSource==='economy.living.meal').map(f=>f.satiety);
 const satiety=proposals[0];
 if(!satiety||!money(satiety.normal)||!money(satiety.highQuality)||satiety.highQuality<satiety.normal||proposals.some(p=>!equal(p,satiety)))fail('unresolved G0 meal satiety proposal');
 if(defaults?.newFoodDefaults?.priceSource!=='economy.living.meal'||defaults.newFoodDefaults.salePrice!=='band low')fail('unsupported food default rule');
 const out=clone(foods),ids=new Set();
 for(let n=0;n<30;n++){
  const f=out.rows[n],m=idMap.rows[n];
  if(m.slot!==n+1||f.slot!==m.slot||![m.id,m.legacyId].includes(f.id)||ids.has(m.id)||f.soId!==m.soId||f.jobId!==m.jobId||!equal(f.name,m.name))fail('food identity input drift at slot '+(n+1));
  ids.add(m.id);
  if(n>=12){
   if(typeof hotBySlot?.[m.slot]!=='boolean')fail('missing D5 food hot field at slot '+m.slot);
   Object.assign(f,{id:m.id,priceBand:clone(meal),priceSource:'economy.living.meal',satiety:clone(satiety),sangKhoai:hotBySlot[m.slot]});
  }
 }
 const remainingRows=out.rows.slice(8).map(f=>{
  if(!Array.isArray(f.priceBand)||f.priceBand.length!==2||!f.priceBand.every(money))fail('missing food price band');
  const salePrice=f.priceBand[0],ingredientCost=Math.floor(salePrice*fraction);
  if(!money(ingredientCost))fail('invalid ingredient cost');
  return {id:`recipe_${f.id}`,foodId:f.id,jobId:f.jobId,salePrice,ingredientCost,ingredientFractionRef:'shops.ingredientsFraction',learnEntry:f.soId,ingredients:[],steps:[],owner:'G4'};
 });
 return {foods:out,remainingRows};
}

const componentNames=Object.fromEntries(`
banh_da_do|Bánh đa đỏ|Red rice noodles
rieu|Riêu cua|Crab curds
nuoc_cua|Nước cua|Crab broth
rau_muong|Rau muống|Water spinach
hanh_la|Hành lá|Scallions
hanh_phi|Hành phi|Fried shallots
cha_la_lot|Chả lá lốt|Leaf-wrapped meat rolls
gia|Giá đỗ|Bean sprouts
ot|Ớt|Chili
chanh|Lá chanh|Lime leaves
toi|Tỏi|Garlic
bun|Bún|Rice vermicelli
rau_song|Rau sống|Fresh greens
nuoc_cham|Nước chấm|Dipping sauce
cua_be|Thịt cua bể|Sea crab meat
bm_song|Bánh mì que chưa nướng|Untoasted breadsticks
pate|Pa-tê|Savory meat spread
tuong_ot|Tương ớt|Chili sauce
tra|Trà đã pha|Brewed tea
da|Đá viên|Ice cubes
cf_den|Cà phê đã pha|Brewed coffee
cf_bot|Cà phê xay|Ground coffee
sua_dac|Sữa đặc|Condensed milk
sua_tuoi|Sữa tươi|Fresh milk
bac_xiu|Cà phê pha sữa|Coffee with milk
kem_muoi|Kem muối|Salted cream
com|Cơm chín|Cooked rice
xoi|Nếp đã đồ|Steamed glutinous rice
do_xanh|Đỗ xanh|Mung beans
thit_kho|Thịt kho|Braised pork
ca_kho|Cá kho|Braised fish
trung|Trứng|Egg
trung_trang|Lòng trắng trứng|Egg white
rau_luoc|Rau luộc|Boiled greens
rau_xao|Rau xào|Stir-fried greens
canh|Canh|Soup
dau_sot|Đậu phụ sốt|Tofu in sauce
banh_pho|Bánh phở|Flat rice noodles
bo_tai|Thịt bò|Beef
ga|Thịt gà|Chicken
nuoc_pho|Nước phở|Noodle soup broth
nuoc_ga|Nước dùng gà|Chicken broth
hanh_tay|Hành tây|Onion
nuoc_bun_ca|Nước bún cá|Fish noodle broth
cha_ca|Chả cá|Fish cakes
ca_ran|Cá rán|Fried fish
rau_can|Rau cần|Water celery
nuoc_rieu|Nước riêu|Crab and tomato broth
ca_chua|Cà chua|Tomato
dau_phu|Đậu phụ|Tofu
nuoc_oc|Nước dùng ốc|Snail broth
oc|Ốc|Snails
mien|Miến|Glass noodles
thit|Thịt chín|Cooked meat
lac|Lạc|Peanuts
nuoc_mam|Nước mắm|Fish sauce
cha_nuong|Chả nướng|Grilled pork patties
nuoc_cham_chua|Nước chấm chua ngọt|Sweet and sour dipping sauce
bun_la|Bún lá|Pressed rice noodles
dau_ran|Đậu rán|Fried tofu
mam_tom|Mắm tôm|Fermented shrimp sauce
cha_que|Chả quế|Cinnamon pork slices
tom_chay|Tôm chấy|Dried shrimp topping
nuoc_gung|Nước gừng|Ginger syrup
vung|Vừng|Sesame
do_den|Đỗ đen|Black beans
nuoc_che|Nước chè ngọt|Sweet bean syrup
nuoc_dua|Nước cốt dừa|Coconut milk
tuong|Tương chấm|Bean dipping sauce
ca_thit|Thịt cá|Fish meat
tieu|Hạt tiêu|Pepper
quay|Quẩy|Fried dough sticks
suon|Sườn lợn|Pork ribs
ruoc|Ruốc|Meat floss
du_du|Đu đủ|Papaya
`.trim().split('\n').map(line=>{const [id,vi,en]=line.split('|');return [id,{vi,en}];}));

// Original short instructions derived from the supplied components and D5 loops.
const instructions=[
 ['Giã cua, lọc kỹ lấy nước|Pound the crab and strain the broth','Đun nhẹ, hạ lửa khi riêu nổi tảng|Simmer gently and lower heat as curds float','Trụng bánh đa, xếp rau và chan riêu|Blanch noodles, add greens and ladle in curds'],
 ['Trộn cua, thịt và miến; gấp vỏ thành nem vuông|Mix crab, pork and noodles; fold square rolls','Rán nhỏ lửa, nghỉ 20 giây rồi rán giòn|Fry gently, rest for 20 seconds, then crisp','Để ráo, cắt nem và bày rau với bún|Drain, cut the rolls and plate with greens and noodles'],
 ['Xếp bánh lên than, trở đều hai mặt|Place bread over coals and turn both sides','Dời bánh khỏi vùng quá nóng, rạch và quét pa-tê|Move bread away from excess heat, slit and spread','Thêm tương ớt rồi gói bánh gọn|Add chili sauce and wrap the bread'],
 ['Làm sạch cá, nhặt rau cần và chuẩn bị bún|Clean fish, trim celery and prepare noodles','Nấu nước dùng, làm chín cá và rau|Simmer broth and cook fish and greens','Cho bún vào bát, xếp cá và chan nước|Fill the bowl with noodles, fish and broth'],
 ['Ủ trà trong dụng cụ sạch|Steep tea in clean equipment','Rót trà tới vạch rồi thêm đá|Pour tea to the line and add ice','Đưa ly gọn, giữ miệng ly sạch|Serve neatly and keep the rim clean'],
 ['Cho bột cà phê vào phin và nén nhẹ|Fill the filter with grounds and tamp gently','Chế nước ủ, chờ nở rồi rót tiếp|Bloom with water, wait, then pour again','Canh giọt đều, thêm đá rồi đưa ly|Keep the drip steady, add ice and serve'],
 ['Chuẩn bị phin và hai loại sữa|Prepare the filter and both kinds of milk','Ủ cà phê rồi chờ nhỏ giọt đều|Bloom the grounds and wait for a steady drip','Pha cà phê vào sữa, thêm đá và đưa ly|Combine coffee and milk, add ice and serve'],
 ['Pha cà phê bằng phin sạch|Brew coffee in a clean filter','Đánh kem với muối tới độ bông|Whisk cream with salt until fluffy','Xếp lớp sữa, cà phê và kem; thêm đá|Layer milk, coffee and cream, then add ice'],
 ['Ngâm nếp và chuẩn bị đỗ xanh|Soak sticky rice and prepare mung beans','Đồ nếp và đỗ tới khi mềm|Steam rice and beans until tender','Xới xôi, rắc hành rồi gói|Fluff rice, add shallots and wrap'],
 ['Rửa rau, chuẩn bị cơm và cá|Wash greens and prepare rice and fish','Kho cá, luộc rau và giữ canh nóng|Braise fish, boil greens and keep soup warm','Xới cơm rồi bày cá, rau và canh|Plate rice with fish, greens and soup'],
 ['Chuẩn bị cơm, thịt và rau sạch|Prepare rice, pork and clean greens','Kho thịt, làm chín rau và trứng|Braise pork and cook greens and egg','Chia cơm và thức ăn vào khay|Arrange rice and food in the tray'],
 ['Nhặt rau, chuẩn bị đậu và trứng|Trim greens and prepare tofu and egg','Làm chín đậu sốt, rau và trứng|Cook tofu in sauce, greens and egg','Bày cơm, đậu, trứng và rau gọn|Plate rice, tofu, egg and greens neatly'],
 ['Pha bột, làm chín nhân thịt và mộc nhĩ|Mix batter and cook pork and mushroom filling','Tráng bánh mỏng rồi cuộn nhân|Steam thin sheets and roll around filling','Bày chả, rắc hành và thêm nước chấm|Plate pork slices, shallots and dipping sauce'],
 ['Lọc cua, chuẩn bị bún và cà chua|Strain crab and prepare noodles and tomato','Đun riêu nhẹ tay, làm mềm cà chua|Simmer crab curds gently and soften tomato','Trụng bún, xếp đậu và chan riêu|Blanch noodles, add tofu and ladle in curds'],
 ['Làm sạch ốc và chuẩn bị rau|Clean snails and prepare herbs','Nấu ốc chín kỹ trong nước dùng|Cook snails thoroughly in the broth','Trụng bún, xếp ốc rồi chan nước|Blanch noodles, add snails and broth'],
 ['Chuẩn bị nước dùng, thịt bò và hành|Prepare broth, beef and scallions','Nấu thịt chín trong nước dùng|Cook beef thoroughly in the broth','Trụng phở rồi xếp thịt và chan nước|Blanch noodles, add beef and broth'],
 ['Làm sạch gà, chuẩn bị phở và hành|Clean chicken and prepare noodles and scallions','Nấu gà chín, gỡ thịt và giữ nước nóng|Cook chicken, separate the meat and keep broth hot','Trụng phở, xếp gà và thêm hành|Blanch noodles, arrange chicken and add scallions'],
 ['Chuẩn bị thịt chín và rau sạch|Prepare cooked meat and clean greens','Trụng bánh đa rồi để ráo|Blanch rice noodles and drain','Trộn nhẹ, thêm lạc và hành phi|Toss gently with peanuts and fried shallots'],
 ['Chuẩn bị thịt, rau và nước chấm|Prepare pork, herbs and dipping sauce','Nướng chả tới khi chín đều|Grill pork patties until cooked through','Bày bún, rau và chả kèm nước chấm|Plate noodles, herbs and pork with dipping sauce'],
 ['Rửa rau và chia bún lá|Wash greens and portion pressed noodles','Rán đậu vàng đều rồi để ráo|Fry tofu evenly until golden and drain','Bày bún, đậu, rau cùng chén chấm|Arrange noodles, tofu, greens and sauce'],
 ['Chuẩn bị bột và nhân bánh|Prepare batter and cake filling','Hấp bánh tới khi chín mềm|Steam cakes until cooked and tender','Bày bánh, thêm hành và phần phủ|Plate cakes with scallions and toppings'],
 ['Nhào bột, làm nhân vừng và vo viên|Knead dough, make sesame filling and roll balls','Nấu viên bánh chín trong nước gừng|Cook the rice balls in ginger syrup','Múc bánh, thêm vừng và lạc|Serve the rice balls with sesame and peanuts'],
 ['Nhặt, rửa và ngâm đỗ đen|Sort, wash and soak black beans','Nấu đỗ mềm rồi thêm đường|Cook beans until tender and sweeten','Múc chè vào ly và thêm đá|Ladle into a glass and add ice'],
 ['Rửa và ngâm đỗ xanh|Wash and soak mung beans','Nấu mềm, khuấy nhẹ cho khỏi bén|Cook until tender and stir to prevent sticking','Múc chè, thêm nước cốt dừa và đá|Serve with coconut milk and ice'],
 ['Rửa lạc, chuẩn bị bột và nước|Wash peanuts and prepare flour and water','Khuấy bột chín cùng lạc, để nguội bớt|Cook flour with peanuts and let it cool','Cắt bánh rồi bày cùng tương|Cut the cake and serve with bean sauce'],
 ['Nhào bột và làm nhân đỗ chín|Knead dough and prepare cooked bean filling','Bọc kín nhân, rán vàng rồi để ráo|Seal the filling, fry until golden and drain','Xếp bánh gọn, giữ lớp vừng bên ngoài|Plate neatly with the sesame coating intact'],
 ['Nấu gạo mềm, làm sạch cá hết xương|Soften rice and remove all fish bones','Nấu cá chín kỹ trong cháo|Cook fish thoroughly in the porridge','Múc cháo, thêm hành, tiêu và quẩy|Serve with scallions, pepper and fried dough'],
 ['Làm sạch sườn và chuẩn bị gạo|Clean ribs and prepare rice','Nấu sườn mềm, khuấy cháo cho mịn|Tenderize ribs and stir porridge until smooth','Múc cháo, xếp sườn và rắc ruốc|Serve porridge with ribs and meat floss'],
 ['Làm chín nhân thịt với miến|Cook the meat and noodle filling','Gấp vỏ kín nhân rồi rán vàng|Seal the pastry around filling and fry golden','Để ráo, bày rau và nước chấm|Drain and plate with herbs and dipping sauce'],
 ['Làm chín gà và giữ nước dùng|Cook chicken thoroughly and keep the broth','Ngâm rồi trụng miến cho mềm|Soak and blanch glass noodles until soft','Xếp gà, thêm hành rồi chan nước|Arrange chicken, add scallions and broth'],
];

const roles={phu_bep:['phu_bep','dau_bep','bung'],banh_da_cua:['gia','nau'],nem_cua_be:['tron','cuon_a','cuon_b','ran'],banh_mi_que:['cook'],tra_da:['cook'],ca_phe:['cook']};
const enumOf=(...values)=>({type:'enum',values});
const range=(min,max,integer=false)=>({type:'range',min,max,...(integer?{integer:true}:{})});
const objectOf=fields=>({type:'object',fields});
function normalizeBeat(job,b,kitchen,defaults){
 let metric,tol=null,extra={};
 const p=b.tol?.perfect,g=b.tol?.good;
 const ms=s=>typeof s==='string'?s.match(/^±(\d+) ms$/):null;
 const seconds=s=>typeof s==='string'?s.match(/^(\d+)[–-](\d+) s$/):null;
 const percents=s=>typeof s==='string'?s.match(/^(\d+)[–-](\d+) %$/):null;
 const deviation=s=>typeof s==='string'?s.match(/^(?:each )?±(\d+) %$/):null;
 if(ms(p)){metric='timingMs';if(!ms(g))fail('missing good timing tolerance');tol={perfect:+ms(p)[1],good:+ms(g)[1]};}
 else if(seconds(p)){metric='durationMs';tol={perfect:range(+seconds(p)[1]*1000,+seconds(p)[2]*1000),good:g===undefined?null:seconds(g)?range(+seconds(g)[1]*1000,+seconds(g)[2]*1000):fail('unknown duration tolerance')};}
 else if(percents(p)){metric='ratio';tol={perfect:range(+percents(p)[1]/100,+percents(p)[2]/100),good:g===undefined?null:percents(g)?range(+percents(g)[1]/100,+percents(g)[2]/100):fail('unknown ratio tolerance')};}
 else if(deviation(p)){metric='deviationRatio';if(!deviation(g))fail('missing good ratio tolerance');tol={perfect:range(-deviation(p)[1]/100,+deviation(p)[1]/100),good:range(-deviation(g)[1]/100,+deviation(g)[1]/100)};}
 else if(job==='phu_bep'&&b.id==='cook'&&p==='inside the target band'&&g==='Gần chín or early Quá lửa'){metric='state';tol={perfect:enumOf('done'),good:enumOf('almost','early_over')};}
 else if(job==='phu_bep'&&b.id==='plate'&&p==='right order, inside slot'){metric='conditions';tol={perfect:objectOf({rightOrder:enumOf(true),insideSlot:enumOf(true)}),good:null};}
 else if(job==='phu_bep'&&b.id==='burn'&&!b.tol){metric='failure';extra.failure={state:'burnt',timeOnly:true};}
 else if(job==='banh_da_cua'&&b.id==='raft'&&p==='within the Nổi tảng stage (proposed 6 s Thợ, 4 s Thợ cả big pot)'&&g==='first second of Vỡ tảng'){
  metric='stage';tol={perfect:objectOf({stage:enumOf('noi_tang'),elapsedMs:range(0,defaults.rieuWindowS.tho*1000)}),good:objectOf({stage:enumOf('vo_tang'),elapsedMs:range(0,1000)})};
  extra.perfectWindowMsByRank=Object.fromEntries(Object.entries(defaults.rieuWindowS).map(([k,v])=>[k,v*1000]));
 }
 else if(job==='banh_da_cua'&&b.id==='pour'&&p==='"Vừa" ±8 %'){metric='deviationRatio';tol={perfect:range(-.08,.08),good:null};extra.target='vua';}
 else if(job==='nem_cua_be'&&b.id==='fold'&&p==='right direction, one stroke ≥ 120 px'&&g==='right direction'){
  metric='gesture';tol={perfect:objectOf({rightDirection:enumOf(true),longEnough:enumOf(true)}),good:objectOf({rightDirection:enumOf(true),longEnough:{type:'boolean'}})};extra.minSwipePx=120;
 }
 else if(job==='nem_cua_be'&&b.id==='fry2'&&p==='Vàng ruộm'&&g==='Vàng nhạt / early Sẫm'){metric='state';tol={perfect:enumOf('vang_ruom'),good:enumOf('vang_nhat','sam_som')};extra.targetRange=clone(kitchen.ramps.FRY.target);}
 else if(job==='banh_mi_que'&&b.id==='flip'&&p==='side doneness 0,75–0,92'&&g==='0,6–1,0'){metric='doneness';tol={perfect:range(...kitchen.ramps.GRILL.target),good:range(.6,1)};}
 else if(job==='banh_mi_que'&&b.id==='pate'&&p==='coverage ≥ 90 %, one stroke'){metric='coverage';tol={perfect:objectOf({coverage:range(.9,1),oneStroke:enumOf(true)}),good:null};}
 else if(job==='banh_mi_que'&&b.id==='burn'&&b.stimulus==='side > 1,1'){metric='failure';extra.failure={metric:'doneness',gt:1.1,timeOnly:true};}
 else if(job==='tra_da'&&b.id==='ice'&&p==='2–3 pieces'){metric='count';tol={perfect:range(2,3,true),good:null};}
 else if(job==='tra_da'&&b.id==='reply'&&p==='fitting reply (G13 tags)'){metric='replyFit';tol={perfect:enumOf('fitting'),good:enumOf('neutral')};}
 else if(job==='ca_phe'&&b.id==='foam'&&p==='Bông'){metric='state';tol={perfect:enumOf('bong'),good:null};}
 else fail(`unresolved D5 beat ${job}.${b.id}`);
 return {...clone(b),metric,sourceTol:clone(b.tol??null),tol,...extra};
}
function numberIn(text,re,label){const m=text.match(re);if(!m)fail('unresolved D5 rank '+label);return +m[1];}
function normalizeRanks(job,source,defaults){
 const r=Object.fromEntries(Object.entries(source.ranks).map(([id,description])=>[id,{description}]));
 if(!['hoc_viec','tho','tho_ca','chu'].every(k=>r[k]))fail('missing D5 rank '+job);
 r.chu.mode='counter';
 if(job==='phu_bep'){
  Object.assign(r.hoc_viec,{stationIds:['rua','nhat_rau','so_che'],fullRecipe:false});
  Object.assign(r.tho,{burners:numberIn(r.tho.description,/(\d+) bếp/,'burners'),stationIds:['bep_nau','bay_mon']});
  Object.assign(r.tho_ca,{burners:numberIn(r.tho_ca.description,/(\d+) bếp/,'burners'),npcHelpers:numberIn(r.tho_ca.description,/chip (\d+) phụ bếp/,'helpers')});
 }else if(job==='banh_da_cua'){
  r.hoc_viec.fullRecipe=false;r.tho.rieuWindowMs=defaults.rieuWindowS.tho*1000;r.tho_ca.rieuWindowMs=defaults.rieuWindowS.tho_ca*1000;
  const diameter=r.tho_ca.description.match(/Ø(\d+,\d+) m/);if(!diameter)fail('unresolved D5 pot diameter');
  r.tho_ca.potDiameterM=Number(diameter[1].replace(',','.'));
  r.tho_ca.bowlsPerBatch=numberIn(r.tho_ca.description,/(\d+) bát\/lượt/,'bowls');
 }else if(job==='nem_cua_be'){
  r.hoc_viec.fullRecipe=false;const m=r.tho_ca.description.match(/(\d+)[–-](\d+) cái/);if(!m)fail('unresolved D5 roll count');r.tho_ca.rolls=[+m[1],+m[2]];r.tho_ca.pans=numberIn(r.tho_ca.description,/(\d+) chảo/,'pans');
 }else if(job==='banh_mi_que'){
  for(const key of ['hoc_viec','tho','tho_ca']){const n=numberIn(r[key].description,/(\d+) que/,'sticks');r[key].sticks=[n,n];}
 }else if(job==='tra_da')r.tho_ca.customers=numberIn(r.tho_ca.description,/(\d+) khách/,'customers');
 else if(job==='ca_phe'){
  const one=numberIn(r.hoc_viec.description,/(\d+) phin/,'phins');r.hoc_viec.phins=[one,one];
  const mid=r.tho.description.match(/(\d+)[–-](\d+) phin/);if(!mid)fail('unresolved D5 phin range');r.tho.phins=[+mid[1],+mid[2]];
  const six=numberIn(r.tho_ca.description,/(\d+) phin/,'phins');r.tho_ca.phins=[six,six];
 }
 return r;
}
function parametersFor(source,kitchen){
 const loop=id=>{const row=source.loop.find(r=>r.id===id);if(!row)fail('missing D5 loop '+id);return row.what;};
 const pair=(s,re,label)=>{const m=s.match(re);if(!m)fail('unresolved D5 '+label);return [+m[1],+m[2]];};
 if(source.id==='phu_bep'){
  const gauge=source.gauges.find(g=>g.id==='cutlane')?.what??'';
  const heat=source.gauges.find(g=>g.id==='heat')?.what??'',plate=source.gauges.find(g=>g.id==='plate')?.what??'';
  const flames=heat.match(/\((\d+)\/(\d+)\/(\d+) flames\)/);if(!flames)fail('unresolved D5 heat levels');
  return {ticketCount:pair(loop('phieu'),/(\d+)[–-](\d+) tickets/,'tickets'),cutPitchMm:{vegetables:numberIn(gauge,/rau (\d+) mm/,'vegetable cut'),scallions:numberIn(gauge,/hành (\d+) mm/,'scallion cut')},guideScale:numberIn(gauge,/×(\d+)/,'guide scale'),heatLevels:flames.slice(1).map(Number),platingSlots:pair(plate,/numbered (\d+)[–-](\d+)/,'plating slots')};
 }
 if(source.id==='banh_da_cua')return {poundStrokes:pair(loop('gia'),/(\d+)[–-](\d+) strokes/,'pound strokes')};
 if(source.id==='nem_cua_be'){
  if(!loop('tron').includes('cua · thịt · miến · mộc nhĩ · trứng'))fail('unresolved D5 mix components');
  const mixComponentIds=['ingredient_cua_be','raw_thit_lon_xay','ingredient_mien','ingredient_moc_nhi','ingredient_trung'];
  if(numberIn(loop('tron'),/(\d+) sliders/,'mix count')!==mixComponentIds.length)fail('D5 mix count mismatch');
  const direction={'↑':'up','→':'right','←':'left','↓':'down'};
  const foldDirections=[...loop('cuon').matchAll(/([↑→←↓])(?:\s*×(\d+))?/g)].flatMap(m=>Array.from({length:m[2]?+m[2]:1},()=>direction[m[1]]));
  if(!foldDirections.length)fail('missing D5 fold directions');
  return {mixComponentIds,foldDirections,restMs:numberIn(loop('nghi'),/(\d+) s/,'rest')*1000,cutsPerRoll:numberIn(loop('bay'),/in (\d+)/,'cuts')};
 }
 if(source.id==='banh_mi_que')return {slots:pair(loop('xep'),/\((\d+)[–-](\d+) slots/,'grill slots'),heatZones:pair(loop('xep'),/zones (\d+)[–-](\d+)/,'heat zones'),sidesPerStick:numberIn(loop('lat'),/(\d+) sides/,'bread sides')};
 if(source.id==='tra_da'){
  const gauge=source.gauges.find(g=>g.id==='fill')?.what??'';
  const feedback=source.beats.find(b=>b.id==='pour')?.feedback??'';
  return {customers:pair(loop('khach'),/(\d+)[–-](\d+) customers/,'tea customers'),fillTarget:numberIn(gauge,/at (\d+) %/,'tea fill')/100,spillAbove:numberIn(feedback,/> (\d+) %/,'tea spill')/100,replyCount:numberIn(loop('chuyen'),/of (\d+) reply/,'reply count')};
 }
 if(source.id==='ca_phe'){
  const drip=kitchen.phin.stages.find(s=>s[0]==='giot')?.[2]??'';
  return {dripIntervalMs:pair(drip,/every (\d+)[–-](\d+) s/,'coffee drip').map(n=>n*1000),layerIds:['coffee','condensed_milk','fresh_milk','salted_cream']};
 }
 fail('unknown D5 job parameters');
}
function foodCooking(food,kitchen){
 const methods=food.cook.split('+');
 if(methods.some(id=>!['RIEU','PHIN','POUR'].includes(id)&&!Object.hasOwn(kitchen.ramps,id)))fail('missing cooking method '+food.id);
 const result={cook:food.cook,methods};
 if(methods.includes('FRY'))result.donenessTarget=clone(kitchen.ramps.FRY.target);
 if(methods.includes('GRILL'))result.donenessTarget=clone(kitchen.ramps.GRILL.target);
 if(methods.includes('BLANCH')){
  result.targetState='soft';
  const category=food.id.startsWith('banh_da_')?'bánh đa':food.id.startsWith('bun_')?'bún':food.id.startsWith('pho_')?'phở':null;
  if(category){
   const match=kitchen.ramps.BLANCH.target.match(new RegExp(category+' (\\d+)[–-](\\d+) s'));
   if(!match)fail('missing D5 blanch window '+category);result.durationWindowMs=[+match[1]*1000,+match[2]*1000];
  }
 }
 if(methods.includes('SIMMER')||methods.includes('STEAM'))result.targetState='done';
 return result;
}

// Only these source-checked missing pairs may add localized food work text.
const foodTranslations=[
 ["/jobs/phu_bep/vessels/vs.to_lon",{expectedVi:"Tô lớn",en:"Large bowl"}],
 ["/jobs/phu_bep/vessels/vs.la_chuoi",{expectedVi:"Lá chuối + giấy",en:"Banana leaf + paper"}],
 ["/jobs/phu_bep/vessels/vs.dia",{expectedVi:"Đĩa tròn",en:"Round plate"}],
 ["/jobs/phu_bep/vessels/vs.khay_inox",{expectedVi:"Khay cơm inox 4 ngăn",en:"4-compartment stainless steel meal tray"}],
 ["/jobs/phu_bep/vessels/vs.set_bun_cha",{expectedVi:"Bộ bún chả (bát nước + đĩa bún + rổ rau)",en:"Bún chả set (bowl of liquid + noodle plate + basket of greens)"}],
 ["/jobs/phu_bep/vessels/vs.met",{expectedVi:"Mẹt tre lót lá",en:"Leaf-lined woven cane tray"}],
 ["/jobs/phu_bep/vessels/vs.bat_con",{expectedVi:"Bát con",en:"Small bowl"}],
 ["/jobs/phu_bep/vessels/vs.ly_cao",{expectedVi:"Cốc cao",en:"Tall glass"}],
 ["/jobs/phu_bep/vessels/vs.to",{expectedVi:"Tô sứ",en:"Porcelain bowl"}],
 ["/jobs/phu_bep/loop/0",{expectedVi:"Phiếu món vào ray",en:"Order ticket enters the rail"}],
 ["/jobs/phu_bep/loop/1",{expectedVi:"Rửa (Học việc)",en:"Wash (Apprentice)"}],
 ["/jobs/phu_bep/loop/2",{expectedVi:"Nhặt rau",en:"Trim greens"}],
 ["/jobs/phu_bep/loop/3",{expectedVi:"Thái theo nhịp",en:"Slice to the rhythm"}],
 ["/jobs/phu_bep/loop/4",{expectedVi:"Nấu",en:"Cook"}],
 ["/jobs/phu_bep/loop/5",{expectedVi:"Bày món",en:"Plate the food"}],
 ["/jobs/phu_bep/loop/6",{expectedVi:"Ra món",en:"Send the dish out"}],
 ["/jobs/banh_da_cua/vessels/vs.to",{expectedVi:"Tô sứ",en:"Porcelain bowl"}],
 ["/jobs/banh_da_cua/loop/0",{expectedVi:"Giã cua theo nhịp",en:"Pound crab to the rhythm"}],
 ["/jobs/banh_da_cua/loop/1",{expectedVi:"Lọc lấy nước",en:"Strain out the liquid"}],
 ["/jobs/banh_da_cua/loop/2",{expectedVi:"Đun nồi riêu",en:"Heat the crab-curd pot"}],
 ["/jobs/banh_da_cua/loop/3",{expectedVi:"Canh lúc riêu nổi tảng",en:"Watch for the curds to float in a raft"}],
 ["/jobs/banh_da_cua/loop/4",{expectedVi:"Trụng bánh đa đỏ",en:"Blanch red rice noodles"}],
 ["/jobs/banh_da_cua/loop/5",{expectedVi:"Xếp rau, chả, hành",en:"Arrange greens, patties and scallions"}],
 ["/jobs/banh_da_cua/loop/6",{expectedVi:"Chan nước dùng",en:"Ladle in the broth"}],
 ["/jobs/banh_da_cua/rieu/stages/0",{expectedVi:"Đục",en:"Cloudy"}],
 ["/jobs/banh_da_cua/rieu/stages/1",{expectedVi:"Sủi",en:"Bubbling"}],
 ["/jobs/banh_da_cua/rieu/stages/2",{expectedVi:"Kết",en:"Setting"}],
 ["/jobs/banh_da_cua/rieu/stages/3",{expectedVi:"Nổi tảng",en:"Raft floating"}],
 ["/jobs/banh_da_cua/rieu/stages/4",{expectedVi:"Vỡ tảng",en:"Raft breaking"}],
 ["/jobs/nem_cua_be/vessels/vs.dia_oval",{expectedVi:"Đĩa bầu dục",en:"Oval plate"}],
 ["/jobs/nem_cua_be/loop/0",{expectedVi:"Chọn cua bể (Thợ cả)",en:"Choose sea crab (Foreperson)"}],
 ["/jobs/nem_cua_be/loop/1",{expectedVi:"Trộn nhân theo tỉ lệ",en:"Mix filling to the right ratio"}],
 ["/jobs/nem_cua_be/loop/2",{expectedVi:"Trải bánh đa nem",en:"Lay out the rice paper"}],
 ["/jobs/nem_cua_be/loop/3",{expectedVi:"Cuộn vuông",en:"Roll into squares"}],
 ["/jobs/nem_cua_be/loop/4",{expectedVi:"Rán lửa nhỏ",en:"Fry over low heat"}],
 ["/jobs/nem_cua_be/loop/5",{expectedVi:"Vớt ra nghỉ",en:"Remove and rest"}],
 ["/jobs/nem_cua_be/loop/6",{expectedVi:"Rán lửa to",en:"Fry over high heat"}],
 ["/jobs/nem_cua_be/loop/7",{expectedVi:"Bày đĩa",en:"Plate"}],
 ["/jobs/banh_mi_que/vessels/vs.giay_kraft",{expectedVi:"Giấy gói",en:"Wrapping paper"}],
 ["/jobs/banh_mi_que/loop/0",{expectedVi:"Xếp que lên than",en:"Place breadsticks over coals"}],
 ["/jobs/banh_mi_que/loop/1",{expectedVi:"Lật đúng lúc",en:"Turn at the right time"}],
 ["/jobs/banh_mi_que/loop/2",{expectedVi:"Dời que",en:"Move the breadsticks"}],
 ["/jobs/banh_mi_que/loop/3",{expectedVi:"Quạt than (Thợ cả)",en:"Fan the coals (Foreperson)"}],
 ["/jobs/banh_mi_que/loop/4",{expectedVi:"Rạch, quét pa-tê",en:"Slit and spread pate"}],
 ["/jobs/banh_mi_que/loop/5",{expectedVi:"Gói giấy, đưa khách",en:"Wrap in paper and serve"}],
 ["/jobs/tra_da/vessels/vs.ly_tra",{expectedVi:"Cốc trà đá",en:"Trà đá glass"}],
 ["/jobs/tra_da/loop/0",{expectedVi:"Khách ngồi",en:"Guest sits down"}],
 ["/jobs/tra_da/loop/1",{expectedVi:"Rót trà",en:"Pour tea"}],
 ["/jobs/tra_da/loop/2",{expectedVi:"Thêm đá",en:"Add ice"}],
 ["/jobs/tra_da/loop/3",{expectedVi:"Đưa ly",en:"Serve the glass"}],
 ["/jobs/tra_da/loop/4",{expectedVi:"Nghe chuyện",en:"Listen to the story"}],
 ["/jobs/tra_da/loop/5",{expectedVi:"Thu tiền",en:"Collect payment"}],
 ["/jobs/ca_phe/vessels/vs.ly_thap",{expectedVi:"Cốc thấp",en:"Short glass"}],
 ["/jobs/ca_phe/vessels/vs.ly_cao",{expectedVi:"Cốc cao",en:"Tall glass"}],
 ["/jobs/ca_phe/loop/0",{expectedVi:"Cho cà phê, nén",en:"Add and tamp coffee"}],
 ["/jobs/ca_phe/loop/1",{expectedVi:"Chế nước ủ",en:"Pour water for the bloom"}],
 ["/jobs/ca_phe/loop/2",{expectedVi:"Chờ nở",en:"Wait for the bloom"}],
 ["/jobs/ca_phe/loop/3",{expectedVi:"Chế đầy",en:"Fill with water"}],
 ["/jobs/ca_phe/loop/4",{expectedVi:"Canh giọt",en:"Watch the drip"}],
 ["/jobs/ca_phe/loop/5",{expectedVi:"Pha theo món",en:"Prepare according to the drink"}],
 ["/jobs/ca_phe/loop/6",{expectedVi:"Thêm đá, đưa ly",en:"Add ice and serve the glass"}],
];

export function applyFoodTranslations(details,translations=foodTranslations){
 const mapped=new Map(),used=new Set();
 for(const [pointer,pair] of translations){
  if(typeof pointer!=='string'||!pointer.startsWith('/')||mapped.has(pointer))fail('duplicate or invalid food translation pointer '+pointer);
  if(typeof pair?.expectedVi!=='string'||typeof pair.en!=='string'||!pair.en.trim())fail('invalid food translation '+pointer);
  mapped.set(pointer,pair);
 }
 const visit=(value,pointer)=>{
  if(value===null||typeof value!=='object')return value;
  if(Array.isArray(value))return value.map((v,i)=>visit(v,pointer+'/'+i));
  const pair=mapped.get(pointer);
  if(pair){
   if(value.vi!==pair.expectedVi||Object.hasOwn(value,'en'))fail('food translation source drift '+pointer);
   used.add(pointer);
  }
  return Object.fromEntries(Object.entries(value).flatMap(([key,child])=>{
   const escaped=key.replaceAll('~','~0').replaceAll('/','~1');
   const entries=[[key,visit(child,pointer+'/'+escaped)]];
   if(pair&&key==='vi')entries.push(['en',pair.en]);
   return entries;
  }));
 };
 const translated=visit(details,'');
 for(const pointer of mapped.keys())if(!used.has(pointer))fail('unused food translation pointer '+pointer);
 return translated;
}

function buildDetails({tables,design,idMap,defaults,sources}){
 const {kitchen,minigames,d5Ids,d2,gaps}=design;
 const {maxEvents,maxEventBytes,bodyLimit}=FOOD_EVENT_LIMITS;
 const icons=new Map([...d2.icons,...gaps.icons].map(i=>[i.id,i]));
 if(icons.size!==d2.icons.length+gaps.icons.length)fail('duplicate D2 icon ID');
 const jobs={},ingredients=new Map(),foods=[],recipeDetails={};
 function addIngredient(id,name){
  if(!name?.vi||!name.en)fail('missing ingredient localization '+id);
  const next={id,name:clone(name)},old=ingredients.get(id);
  if(old){if(old.name.vi!==next.name.vi)fail('ingredient ID collision '+id);return id;}
  ingredients.set(id,next);return id;
 }
 for(const source of minigames.jobs){
  const g0=tables.jobs.rows.find(j=>j.id===source.id),family=source.controls?.touch?.layout;
  if(!g0||g0.group!=='food'||!roles[source.id]||!minigames.frame.layouts[family]||!icons.has(source.icon))fail('missing job reference '+source.id);
  const stationIds=Object.keys(kitchen.stations).filter(id=>kitchen.stations[id].job===source.id),[lo,hi]=g0.shiftMinutes;
  if(![lo,hi].every(n=>Number.isFinite(n)&&n>0)||hi<lo||defaults.lessonDurationRule!=='60 * jobs.shiftMinutes[0] / 2')fail('unresolved duration source');
  const rankIds=tables.ranks.rows.map(r=>r.id);if(rankIds.length!==4)fail('unsupported G0 rank count');
  const durationSByRank=Object.fromEntries(rankIds.map((id,i)=>[id,Math.round(60*(lo+(hi-lo)*i/3))]));
  const minDurationSByRank=Object.fromEntries(Object.entries(durationSByRank).map(([id,n])=>[id,n-defaults.minDurationSlackS]));
  jobs[source.id]={
   id:source.id,icon:`d2-${source.icon}`,roles:clone(roles[source.id]),stationIds,
   stations:Object.fromEntries(stationIds.map(id=>[id,clone(kitchen.stations[id])])),vessels:{},
   icons:{[source.icon]:{symbol:icons.get(source.icon).symbol,source:'D2'}},
   beats:source.beats.map(b=>normalizeBeat(source.id,b,kitchen,defaults)),
   ranks:normalizeRanks(source.id,source,defaults),parameters:{...parametersFor(source,kitchen),foods:{}},
   controls:clone(source.controls),
   layout:{family,...clone(minigames.frame.layouts[family]),slots:clone(minigames.frame.hud.slots)},
   loop:clone(source.loop),gauges:clone(source.gauges),camera:clone(source.camera),
   cueLeadMs:defaults.cueLeadMs,durationSByRank,minDurationSByRank,
   lesson:{durationS:60*lo/2,minDurationS:60*lo/2-defaults.minDurationSlackS,money:defaults.lessonMoney,xp:defaults.lessonXp},
   eventLimits:{maxEvents,maxEventBytes,bodyLimit},ramps:clone(kitchen.ramps),
   provenance:{sources:clone(sources),fields:{
    beats:`D5/data/minigames.json#/jobs/${source.id}/beats; D5/data/kitchen.json#/ramps`,
    ranks:`D5/data/minigames.json#/jobs/${source.id}/ranks`,
    parameters:`D5/data/minigames.json#/jobs/${source.id}/loop; gauges; D5/data/kitchen.json#/phin; foods; ramps`,
    roles:'CONTRACT.md: six unique role lists',layout:'D5/data/minigames.json#/frame/layouts',
    duration:'content/v2/jobs.json#/rows; APPROACH_G4 §5.3',defaults:'g4_defaults.json (editable proposals)',
   }},
  };
  if(source.id==='banh_da_cua')jobs[source.id].rieu=clone(kitchen.rieu);
  if(source.id==='ca_phe')jobs[source.id].phin=clone(kitchen.phin);
 }
 if(Object.keys(jobs).length!==6)fail('six jobs required');
 for(const k of kitchen.foods){
  const m=idMap.rows.find(r=>r.slot===k.slot),a=tables.soFood.entries.find(e=>`so.am_thuc.${e.id}`===m?.soId),d=d5Ids.foods[k.id],job=jobs[k.job],icon=icons.get(k.icon);
  if(!m||!a||!d||!job||!icon||k.id!==m.legacyId||k.vi!==m.name.vi||k.job!==m.jobId||d.slot!==m.slot||d.icon!==k.icon||!equal(d.stations,k.steps)||!kitchen.vessels[k.vessel]||!instructions[k.slot-1])fail('missing D5 food reference '+k.id);
  if(!Array.isArray(a.ingredients)||!a.ingredients.length)fail('missing authored ingredients '+m.id);
  const raw=a.ingredients.map(name=>addIngredient('raw_'+slug(name.vi),name));
  const all=[...raw],parts=[];
  // Prepared shapes representing the dish itself expand to its supplied raw ingredients.
  const selfTokens=new Set(['banh_cuon','banh_beo','sui_din','banh_duc','banh_ran','banh_goi','nem_vang','chao']);
  for(const p of k.parts){
   const tokens=[...((p.token+' '+(p.note??'')).matchAll(/fd\.([a-z0-9_]+)/g))].map(m=>m[1]);
   if(p.token==='GRILL ramp')tokens.push('bm_song');
   const ids=[];
   for(const token of new Set(tokens)){
    if(!Object.hasOwn(kitchen.tokens,'fd.'+token))fail('missing D5 component token '+token);
    if(selfTokens.has(token)){ids.push(...raw);continue;}
    const name=componentNames[token];if(!name)fail('unresolved ingredient component '+token);
    ids.push(addIngredient('ingredient_'+token,name));
   }
   all.push(...ids);parts.push({shape:p.shape,ingredientIds:[...new Set(ids)]});
  }
  if(k.id==='nem_cua_be'){
   // D5's filling loop explicitly names five components, beyond the plating cut face.
   all.push(addIngredient('ingredient_moc_nhi',{vi:'Mộc nhĩ',en:'Wood ear mushrooms'}),addIngredient('ingredient_trung',componentNames.trung));
  }
  const stationIds=clone(k.steps);
  const middle=k.job==='banh_da_cua'?'noi_rieu':k.job==='nem_cua_be'?'ran_nem':k.job==='banh_mi_que'?'quet_pate':stationIds.includes('bep_nau')?'bep_nau':stationIds[0];
  const stations=[k.job==='nem_cua_be'?'cuon_nem':stationIds[0],middle,stationIds.at(-1)];
  const steps=instructions[k.slot-1].map((line,n)=>{const [vi,en]=line.split('|');return {id:`${m.id}_step_${n+1}`,stationId:stations[n],text:{vi,en}};});
  const recipeId=`recipe_${m.id}`;
  recipeDetails[recipeId]={ingredients:[...new Set(all)],steps};
  job.parameters.foods[m.id]=foodCooking({...k,id:m.id},kitchen);
  const iconSource=d.iconSource;
  foods.push({id:m.id,slot:m.slot,jobId:m.jobId,recipeId,hot:k.hot,iconId:k.icon,icon:icon.symbol,iconSource,stationIds,steps:steps.map(s=>s.id),plating:{key:m.id,vessel:k.vessel,parts}});
  const sourceVessel=kitchen.vessels[k.vessel];
  const vessel={vi:sourceVessel.vi,...('dims'in sourceVessel?{dims:clone(sourceVessel.dims)}:{}),...('parts'in sourceVessel?{parts:clone(sourceVessel.parts)}:{})};
  job.vessels[k.vessel]=vessel;job.icons[k.icon]={symbol:icon.symbol,source:iconSource};
 }
 return {version:1,ingredients:[...ingredients.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),foods,recipeDetails,jobs,idMap:{aliasToId:clone(idMap.aliasToId),idToAlias:clone(idMap.idToAlias),rows:clone(idMap.rows)},shopJobs:clone(defaults.shopJobs),defaults:clone(defaults)};
}

function generate(input,check){
 const root=fileURLToPath(new URL('../../',import.meta.url)),manifest=JSON.parse(fs.readFileSync(path.join(input,'MANIFEST.json'),'utf8'));
 const sources={},readInput=name=>{
  const content=fs.readFileSync(path.join(input,name),'utf8'),entry=manifest.files.find(e=>e.path===name);
  if(!entry||hash(content)!==entry.sha256)fail('input hash mismatch '+name);sources[name]=entry.sha256;return JSON.parse(content);
 };
 const defaults=readInput('g4_defaults.json'),idMap=readInput('g4_id_map.json');
 const design={minigames:readInput('D5/data/minigames.json'),kitchen:readInput('D5/data/kitchen.json'),d5Ids:readInput('D5/data/id_map.json'),d2:readInput('D2/icons.json'),gaps:readInput('D5/data/d2_icons_add.json')};
 const contract=fs.readFileSync(path.join(input,'CONTRACT.md'),'utf8');
 if(hash(contract)!==manifest.files.find(e=>e.path==='CONTRACT.md')?.sha256)fail('contract hash mismatch');sources['CONTRACT.md']=hash(contract);
 const tables={},texts={};
 for(const name of ['foods','recipes','shops','economy','jobs','ranks']){
  const file=`content/v2/${name}.json`,s=fs.readFileSync(path.join(root,file),'utf8');tables[name]=JSON.parse(s);texts[name]=s;sources[file]=hash(s);
 }
 const soText=fs.readFileSync(path.join(root,'content/v2/so/am_thuc.json'),'utf8');tables.soFood=JSON.parse(soText);sources['content/v2/so/am_thuc.json']=hash(soText);
 const referenceFoods=fs.readFileSync(path.join(input,'refs/foods.json'),'utf8'),referenceRecipes=fs.readFileSync(path.join(input,'refs/recipes.json'),'utf8');
 // Reference snapshots are guards only; the generator always consumes current G0 tables.
 readInput('refs/foods.json');readInput('refs/recipes.json');
 assertUnchanged(referenceFoods,texts.foods,foodPaths());assertUnchanged(referenceRecipes,texts.recipes,[['remainingRows']]);
 const generated=buildFoodRows({...tables,idMap,defaults,hotBySlot:Object.fromEntries(design.kitchen.foods.map(f=>[f.slot,f.hot]))});
 const foodText=editJsonValues(texts.foods,foodPaths().map(p=>({path:p,value:generated.foods.rows[p[1]][p[2]]})));
 const recipeText=editJsonValues(texts.recipes,[{path:['remainingRows'],value:generated.remainingRows}]);
 assertUnchanged(texts.foods,foodText,foodPaths());assertUnchanged(texts.recipes,recipeText,[['remainingRows']]);
 // The provenance of editable files names the immutable snapshot, not a self-referential output hash.
 sources['content/v2/foods.json']=hash(referenceFoods);sources['content/v2/recipes.json']=hash(referenceRecipes);
 const details=applyFoodTranslations(buildDetails({tables,design,idMap,defaults,sources}));
 const normalized=createFoodCatalog({...tables,foods:JSON.parse(foodText),recipes:JSON.parse(recipeText),details});
 if(normalized.ok===false)fail('catalog validation failed: '+normalized.code);
 const outputs={'content/v2/foods.json':foodText,'content/v2/recipes.json':recipeText,'content/v2/jobs_food.json':asJSON(details)+'\n'};
 let mismatch=false;
 for(const [file,data]of Object.entries(outputs)){
  const target=path.join(root,file),same=fs.existsSync(target)&&fs.readFileSync(target,'utf8')===data;
  if(check&&!same){console.error('DIFF '+file);mismatch=true;}
  else if(!check&&!same)fs.writeFileSync(target,data);
  console.log(`${check?'CHECK':'GENERATED'} ${file} ${Buffer.byteLength(data)} bytes sha256=${hash(data)}`);
 }
 if(mismatch)fail('generated bytes differ');
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{
  let input=null,check=false;
  for(let i=2;i<process.argv.length;i++){
   if(process.argv[i]==='--input'&&process.argv[i+1])input=path.resolve(process.argv[++i]);
   else if(process.argv[i]==='--check')check=true;else fail('unknown/missing argument '+process.argv[i]);
  }
  if(!input)fail('usage: node tools/v2/gen_g4_food.mjs --input <attachment directory> [--check]');generate(input,check);
 }catch(error){console.error('G4a: '+error.message);process.exitCode=1;}
}

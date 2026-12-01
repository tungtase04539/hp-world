import {isBrand,brandWatchHit} from '../brands.js';
import {ROADS_DT} from '../mapdata.js';

// Giá và lượng là hằng số phiên bản 1; máy chủ không nhận giá từ client.
export const QUAN_VERSION=1;
// ECON-BAL: with fish sales, repeatable side income stays within 30k/VN day.
// Applies to new sales only; existing receipts, balances and inventory stay valid.
export const QUAN_DAILY_CAP=18000;
export const QUAN_INGREDIENT_PRICE=500;
export const QUAN_NPC_INTERVAL_MS=30000;
export const QUAN_ZONE={id:'cho_sat',vi:'Vỉa hè chợ Sắt',x:-1060,z:210,halfX:3,halfZ:14,densityRadius:15,maxNearby:2};
const ROAD_WIDTH={p:13,s:10,t:8,r:5.5,w:3.5};
const nearbyRoads=ROADS_DT.flatMap(r=>r.pts.slice(1).map((b,i)=>({a:r.pts[i],b,c:r.c}))).filter(r=>
 Math.min(r.a[0],r.b[0])<-1035&&Math.max(r.a[0],r.b[0])>-1080&&Math.min(r.a[1],r.b[1])<245&&Math.max(r.a[1],r.b[1])>175);
export const DISHES=[
 ['banh_da_cua','Bánh đa cua','Crab noodle soup','Bánh đa đỏ, cua đồng, rau thơm trong bát nước dùng nóng. Ngồi xuống ăn đã, chuyện đi phố tính sau.','Red rice noodles, field crab and herbs in hot broth. Sit down for a bowl; the walk can wait.',4500,1500],
 ['banh_mi_cay','Bánh mì cay','Spicy baguette','Ổ bánh nhỏ, vỏ giòn, nhân pa tê và chút cay. Cầm gọn trong tay, ăn vài miếng là hết.','A little crisp baguette with pâté and a touch of chilli. Fits in one hand and goes in a few bites.',2500,700],
 ['nem_cua_be','Nem cua bể','Crab spring rolls','Nem gói vuông, vỏ vàng giòn, nhân cua thơm. Bẻ ra còn nóng, cứ ăn thong thả.','Square crab rolls with a golden, crisp shell. Still hot when you break one open—take your time.',6000,2000],
 ['bun_ca_cay','Bún cá cay','Spicy fish noodles','Cá rán, bún và nước dùng cay ấm; trời trở gió là nhớ ngay.','Fried fish and noodles in a warming spicy broth.',5000,1700],
 ['lau_cua_dong','Lẩu cua đồng','Field crab hotpot','Nồi cua đồng sôi lăn tăn, cả bàn quây lại chuyện trò rôm rả.','A simmering pot of field crab brings everyone around the table.',8000,3000],
 ['banh_duc_tau','Bánh đúc tàu','Savoury rice cake','Bánh đúc mềm, thêm nhân mặn rồi chan nước chua ngọt. Xúc một thìa cho đủ cả bánh lẫn nhân.','Soft rice cake with savoury toppings and a sweet-tart sauce. A spoonful takes in a little of everything.',3500,1000],
 ['gia_bo','Giá bể xào','Stir-fried sea clams','Con giá bể nhỏ xào đậm đà, món quen của những buổi chợ ven biển.','Small sea clams tossed with rich seasoning, a familiar market treat.',5500,1800],
 ['che','Chè phố','Sweet dessert cup','Cốc chè mát lành, ăn lúc nghỉ chân sau một vòng phố.','A cup of cool chè to enjoy while resting after a walk through town.',2500,700],
].map(([id,vi,en,story,storyEn,price,cost])=>({id,vi,en,story,storyEn,price,cost}));
export const dish=id=>DISHES.find(d=>d.id===id);
export const cookingPreview=id=>id==='banh_da_cua'?
 [{vi:'Chọn năm nguyên liệu',en:'Choose five ingredients'},{vi:'Nấu bánh đa cua',en:'Cook the crab noodles'},{vi:'Dọn bát',en:'Serve'}]:
 [{vi:'Rửa rau',en:'Wash herbs'},{vi:'Nêm nước',en:'Season broth'},{vi:'Dọn bát',en:'Serve'}];
export function cleanQuanName(value){
 const s=String(value??'').normalize('NFC').trim().replace(/\s+/g,' ');
 const folded=s.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/giu,'d').toLowerCase();
 const badFold=/(^|[^a-z0-9])(dit|d[ .'-]+i[ .'-]+t|fuck|shit)(?=$|[^a-z0-9])/i.test(folded);
 if(s.length<3||s.length>32||/[^\p{L}\p{N} .'-]/u.test(s)||/(^|[^\p{L}\p{N}])(địt|đụ|lồn|cặc|đéo|đm|dm|fuck|shit)(?=$|[^\p{L}\p{N}])/iu.test(s)||badFold||isBrand(s)||brandWatchHit(s))return null;
 return s;
}
export function inQuanZone(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x-QUAN_ZONE.x)>QUAN_ZONE.halfX||Math.abs(z-QUAN_ZONE.z)>QUAN_ZONE.halfZ)return false;
 // Cart center must stand beyond the carriageway edge and leave a walking strip.
 let nearest=Infinity;
 for(const r of nearbyRoads){const dx=r.b[0]-r.a[0],dz=r.b[1]-r.a[1],t=Math.max(0,Math.min(1,((x-r.a[0])*dx+(z-r.a[1])*dz)/(dx*dx+dz*dz||1)));
  const distance=Math.hypot(x-r.a[0]-t*dx,z-r.a[1]-t*dz)-(ROAD_WIDTH[r.c]||5)/2;nearest=Math.min(nearest,distance);
 }
 return nearest>=3.2&&nearest<=5.5;
}
export const vnDay=t=>new Date(t+7*3600000).toISOString().slice(0,10);

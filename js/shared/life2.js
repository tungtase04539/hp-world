import {RODS,BAITS,DEFAULT_KITE,GEAR_STALLS_LIVE} from './life2_gear.js';
import {GEAR_STALLS} from './gear_shops.js';
export * from './life2_gear.js';
// Stable IDs for LD-QUAN/C2: fish inventory is keyed by these values.
export const FISH = Object.freeze([
  {id:'fish_ca_doi',vi:'Cá đối',en:'Mullet',description:'Hay theo con nước lợ vào cửa sông, thân bạc và bơi thành đàn.',descriptionEn:'A silver fish that follows the brackish tide into river mouths in shoals.',price:1800},
  {id:'fish_ca_ro_phi',vi:'Cá rô phi',en:'Tilapia',description:'Loài cá nước ngọt quen thuộc, sống được cả ở đoạn sông nước lợ.',descriptionEn:'A familiar freshwater fish that can also live in brackish river water.',price:1400},
  {id:'fish_ca_chep',vi:'Cá chép',en:'Carp',description:'Cá sông khỏe, thích tìm thức ăn ở vùng nước lặng ven bờ.',descriptionEn:'A hardy river fish that feeds in quiet water along the bank.',price:2200},
  {id:'fish_ca_bong',vi:'Cá bống',en:'Goby',description:'Con cá nhỏ thường bám đáy, hay gặp ở đoạn nước lợ.',descriptionEn:'A small bottom dweller often found in brackish stretches.',price:1600},
]);
export const GEAR = Object.freeze({rod:{id:'life2_rod',price:12000},bait:{id:'life2_bait',price:500},kites:[
  {id:'life2_kite_phuong',vi:'Diều cánh phượng',en:'Flamboyant wing kite',color:'#e45b3e',price:7000},
  {id:'life2_kite_song',vi:'Diều sóng xanh',en:'Blue wave kite',color:'#42aab2',price:7000},
  {id:'life2_kite_sao',vi:'Diều sao cảng',en:'Harbour star kite',color:'#f3bc55',price:8500},
  {id:'life2_kite_dk04',vi:'Diều nếp sông',en:'River-fold kite',color:'#1b7a80',price:7000},
  {id:'life2_kite_dk05',vi:'Diều cánh hoa',en:'Blossom kite',color:'#cf2b1b',price:8500},
  {id:'life2_kite_dk06',vi:'Diều lá bàng',en:'Sea almond leaf kite',color:'#2f7d5b',price:7000},
  {id:'life2_kite_dk07',vi:'Diều mây ngang',en:'Crosswise cloud kite',color:'#6b5a50',price:8500},
  {id:'life2_kite_dk08',vi:'Diều thuyền giấy',en:'Paper boat kite',color:'#9a5a06',price:7000},
]});
export const KITES=Object.freeze([DEFAULT_KITE,...GEAR.kites]);
export const gearOffer=id=>[...RODS,...BAITS,...GEAR.kites].find(row=>row.id===id&&row.price>0)||null;
export const FISH_DAILY_CAP = 12000; // nhịp Vừa, gồm tổng tiền bán cá/ngày VN
export const MARKET = Object.freeze({id:'tam_bac_market',vi:'Chợ Sắt',en:'Chợ Sắt',x:-1110,z:277.25,r:4});
import {FISHING_SPOTS} from './fish_spots.js';
export {FISHING_SPOTS} from './fish_spots.js';
export const KITE_FIELDS = Object.freeze([
  {id:'square',vi:'Quảng trường Nhà hát lớn',en:'Opera House Square',x:60,z:80},
  {id:'river',vi:'Bãi ven sông Cấm',en:'Cấm River field',x:300,z:-1320},
  {id:'lechan',vi:'Quảng trường Lê Chân',en:'Lê Chân Square',x:-205,z:190},
]);
export const CHECKINS = Object.freeze([
  {id:'opera',vi:'Nhà hát lớn',en:'Opera House',x:40,z:45,frame:'Lấy cả mặt tiền và hàng cây vào khung.',frameEn:'Frame the facade and the row of trees.'},
  {id:'phuong',vi:'Hoa phượng vườn hoa',en:'Flamboyant flowers in the garden',x:50,z:130,frame:'Ngước máy một chút để hoa phượng phủ góc ảnh.',frameEn:'Tilt up so the flowers fill a corner.'},
  {id:'hvt',vi:'Cầu Hoàng Văn Thụ',en:'Hoàng Văn Thụ Bridge',x:-36,z:-915,frame:'Đứng chếch bờ, lấy nhịp cầu nối qua sông.',frameEn:'Stand at an angle to frame the bridge across the river.'},
  {id:'tam_bac_night',vi:'Tam Bạc về đêm',en:'Tam Bạc at night',x:-450,z:-52,night:true,frame:'Giữ ánh đèn ven sông chạy dọc khung hình.',frameEn:'Let the riverside lights lead through the frame.'},
  {id:'river_port',vi:'Bến sông Cấm',en:'Cấm River landing',x:300,z:-1320,frame:'Lấy đường chân trời trên sông làm nền.',frameEn:'Use the river horizon as a backdrop.'},
  {id:'lechan',vi:'Tượng Lê Chân',en:'Lê Chân statue',x:-214,z:186,frame:'Đặt tượng ở một phần ba khung ảnh.',frameEn:'Place the statue one third across the frame.'},
  {id:'market',vi:'Chợ ven sông',en:'Riverside market',x:-1056,z:210,frame:'Chụp dãy sạp và dòng người đi chợ.',frameEn:'Capture the stalls and the passing shoppers.'},
  {id:'postoffice',vi:'Bưu điện thành phố',en:'City Post Office',x:-10,z:-680,frame:'Lấy cả mặt tiền vào ảnh.',frameEn:'Fit the whole facade in the shot.'},
  {id:'museum',vi:'Bảo tàng Hải Phòng',en:'Hải Phòng Museum',x:90,z:-450,frame:'Chụp chính diện dưới tán cây.',frameEn:'Shoot straight on beneath the trees.'},
  {id:'binh_bridge',vi:'Cầu Bính',en:'Bính Bridge',x:-1300,z:-1200,frame:'Lấy dây văng và mép nước cùng lúc.',frameEn:'Frame the cables and the water together.'},
]);
export const near = (a,b,r) => !!a&&!!b&&Math.hypot(a.x-b.x,a.z-b.z)<=r;
export const kiteWeatherOk = (hour,wind,precipitation) => precipitation<=.15;
// Online casts use the network clock; a missing sync must not be mistaken for a local clock.
export const life2Now = (net,online,localNow=Date.now) => online ? net?.weatherClock?.()?.now ?? NaN : localNow();
export function castPhase(cast,now){
 if(!cast||!Number.isFinite(now))return 'unsynced';
 if(now<Date.parse(cast.biteAt))return 'waiting';
 return now<=Date.parse(cast.expiresAt)?'bite':'expired';
}
// randomInt(max) matches node:crypto and the solo adapter.
export function biteDelayMs(randomInt,{hour,kind,baitId}){
 const h=((Number(hour)||0)%24+24)%24;
 const time=h>=5&&h<7||h>=17&&h<19?.7:h>=11&&h<14?1.25:h>=20||h<4?.9:1;
 const water=kind==='lake'?.85:kind==='canal'?1.1:1;
 const bait=BAITS.find(row=>row.id===baitId)?.delay??1;
 return Math.max(3000,Math.min(15000,Math.round((4000+randomInt(6001))*time*water*bait)));
}
const FISH_WEIGHTS=Object.freeze({river:[35,20,15,30],lake:[10,40,35,15],canal:[15,35,20,30]});
export function fishWeights(kind,baitId='life2_bait_cam'){
 const base=FISH_WEIGHTS[kind]||FISH_WEIGHTS.river,bias=BAITS.find(row=>row.id===baitId)?.bias;
 if(!bias||!Object.keys(bias).length)return [...base];
 const values=base.map((n,i)=>n+(bias[FISH[i].id]||0)),total=values.reduce((a,b)=>a+b,0);
 const exact=values.map(n=>100*n/total),weights=exact.map(Math.floor);
 const order=exact.map((n,i)=>({i,remainder:n-weights[i]})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
 for(let left=100-weights.reduce((a,b)=>a+b,0),j=0;j<left;j++)weights[order[j].i]++;
 return weights;
}
export function pickFish(randomInt,kind,baitId='life2_bait_cam'){
 const weights=fishWeights(kind,baitId);let n=randomInt(100);
 for(let i=0;i<FISH.length;i++){n-=weights[i];if(n<0)return FISH[i];}return FISH[FISH.length-1];
}

export function gearShops({stallsLive=GEAR_STALLS_LIVE,cityx=true}={}){
 const market={...MARKET,market:true,door:{x:MARKET.x,z:MARKET.z}};
 return [market,...(stallsLive?GEAR_STALLS.filter(row=>row.zone==='core'||cityx):[])];
}
export const atGearShop=(pos,opts)=>gearShops(opts).find(shop=>near(pos,shop,shop.r))||null;
export function nearestGearShops(pos,n=3,opts){
 return gearShops(opts).sort((a,b)=>Math.hypot(pos.x-a.door.x,pos.z-a.door.z)-Math.hypot(pos.x-b.door.x,pos.z-b.door.z)).slice(0,n);
}

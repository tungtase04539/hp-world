import {SHUTTLES,DEFAULT_SHUTTLE,GIFT_SHUTTLE,shuttleUnlock} from './shuttle_skins.js';
export {SHUTTLES,bindShuttleGear,shuttleOffer,shuttleUnlock} from './shuttle_skins.js';
// Owner gate B1–B3, 16/11: flip only after the owner approves the new structures.
export const GEAR_STALLS_LIVE = false;
export const DEFAULT_IDS = Object.freeze(['life2_rod','life2_bait_cam','life2_kite_giay',DEFAULT_SHUTTLE]);
export const ownsGear = (id,qty,progress) => id===GIFT_SHUTTLE?shuttleUnlock(id,progress).ok:DEFAULT_IDS.includes(id)||Number(qty)>0;
const freezeRows=rows=>Object.freeze(rows.map(row=>Object.freeze(row)));
export const RODS = freezeRows([
 {id:'life2_rod',vi:'Cần tre mộc',en:'Plain bamboo rod',price:0,color:'#CFB36B',default:true},
 {id:'life2_rod_son',vi:'Cần tre sơn đỏ',en:'Red-lacquer rod',price:15000,color:'#B3261E'},
 {id:'life2_rod_mun',vi:'Cần gỗ mun',en:'Ebony rod',price:40000,color:'#3B2A20'},
 {id:'life2_rod_soi',vi:'Cần sợi có máy',en:'Fibre reel rod',price:90000,color:'#141414'},
 {id:'life2_rod_xacu',vi:'Cần khảm xà cừ',en:'Mother-of-pearl rod',price:180000,color:'#EDE6F2'},
]);
// Q2: all purchased-bait effects live here; rods remain cosmetic.
export const BAITS = freezeRows([
 {id:'life2_bait_cam',vi:'Mồi cám',en:'Bran bait',price:0,pack:0,delay:1,bias:{},default:true,note:{vi:'Dùng mãi không hết',en:'Never runs out'}},
 {id:'life2_bait',vi:'Mồi giun',en:'Worm bait',price:500,pack:5,delay:.95,bias:{},note:{vi:'Cắn nhanh hơn chút',en:'Slightly faster bites'}},
 {id:'life2_bait_thinh',vi:'Thính rang',en:'Roasted groundbait',price:1500,pack:10,delay:.9,bias:{},note:{vi:'Cắn nhanh hơn',en:'Faster bites'}},
 {id:'life2_bait_tom',vi:'Mồi tôm',en:'Shrimp bait',price:2000,pack:10,delay:1,bias:{fish_ca_doi:10,fish_ca_bong:10},note:{vi:'Dễ ra cá đối, cá bống',en:'More mullet and goby'}},
 {id:'life2_bait_ngo',vi:'Mồi ngô',en:'Corn bait',price:2000,pack:10,delay:1,bias:{fish_ca_chep:10,fish_ca_ro_phi:10},note:{vi:'Dễ ra cá chép, rô phi',en:'More carp and tilapia'}},
].map(row=>({...row,bias:Object.freeze(row.bias),note:Object.freeze(row.note)})));
export const DEFAULT_KITE = Object.freeze({id:'life2_kite_giay',vi:'Diều giấy',en:'Paper kite',color:'#F4E9CF',price:0,default:true});
const KITE_IDS=Object.freeze(['life2_kite_giay','life2_kite_phuong','life2_kite_song','life2_kite_sao','life2_kite_dk04','life2_kite_dk05','life2_kite_dk06','life2_kite_dk07','life2_kite_dk08']);
export const gearKind=id=>RODS.some(row=>row.id===id)?'rod':BAITS.some(row=>row.id===id)?'bait':KITE_IDS.includes(id)?'kite':SHUTTLES.some(row=>row.id===id)?'shuttle':null;
// Preview is deliberately unavailable on public hosts/builds, even with the URL flag.
export function gearStallsPreview(search='',{hostname='',publicBuild=false}={}){
 return !publicBuild&&new URLSearchParams(search).get('gearstall')==='1'&&
  (hostname==='localhost'||hostname==='127.0.0.1'||hostname==='[::1]'||hostname.endsWith('.test'));
}

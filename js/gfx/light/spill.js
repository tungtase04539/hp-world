import { SHOP_SIGNS } from '../../shopsigns.js';
import { LAMP_TYPES, seedFor, cityActivity } from './lamps.js';
// Generic categories only; prefix matching also excludes longer civic labels.
export const EXCLUDED_SHOP_WORDS = Object.freeze(['UBND','ỦY BAN','SỞ ','CƠ QUAN','VĂN PHÒNG CÔNG TY','ĐIỆN LỰC','TRƯỜNG','TRUNG TÂM NGOẠI NGỮ','BỆNH VIỆN','TRẠM Y TẾ','CHÙA','ĐỀN','ĐÌNH','NHÀ THỜ','GA ','BẾN ','CẢNG','CHỢ','BƯU ĐIỆN','CẤM ĐỖ XE']);
export const WARM_SHOP_WORDS = Object.freeze(['CÀ PHÊ','QUÁN ĂN','PHỞ','CƠM','TRÀ','TRÀ SỮA','BIA RƯỢU','BIA HƠI','BÁNH MÌ','BÁNH ĐA CUA','BÚN','CHÁO','CHÈ','GIẢI KHÁT','HẢI SẢN','KEM','LẨU','QUÁN NƯỚNG','TIỆM BÁNH']);
const starts=(word,words)=>words.some(w=>word.startsWith(w));
/** Positions, types and thresholds remain stable when hours changes. */
export function collectShopSpill({signs=SHOP_SIGNS,hours=21}={}){
 const groups=new Map();
 for(const [x,z,rot,word]of signs){const key=`${x},${z}`;let g=groups.get(key);if(!g)groups.set(key,g={id:'shop:'+key,x,z,rot,seed:seedFor('shop:'+key),excluded:false,warm:false,other:false});g.excluded||=starts(word,EXCLUDED_SHOP_WORDS);const warm=starts(word,WARM_SHOP_WORDS);g.warm||=warm;g.other||=!warm;}
 const shops=[...groups.values()].filter(g=>!g.excluded).sort((a,b)=>a.x-b.x||a.z-b.z),rank=(a,b)=>a.seed-b.seed||a.id.localeCompare(b.id);
 // Merged positions may have BOTH retail and café/eatery words. Their category
 // is ambiguous; choose it by seed to reach XD6 §7.1's 25% warm target while
 // every position with exclusively café/eatery words remains warm.
 const fixedWarm=shops.filter(g=>g.warm&&!g.other).length,mixed=shops.filter(g=>g.warm&&g.other).sort(rank),mixedWarm=Math.max(0,Math.min(mixed.length,Math.round(shops.length*LAMP_TYPES.S_SHOP_WARM.share)-fixedWarm));
 for(let i=0;i<mixed.length;i++)mixed[i].warm=i<mixedWarm;
 const other=shops.filter(g=>!g.warm).sort(rank);
 // Unrepresentative caller fixtures can still have an infeasible warm quota;
 // preserve their unambiguous categories and report the realised shares.
 const tubeCount=Math.min(other.length,Math.round(shops.length*LAMP_TYPES.S_SHOP_TUBE.share));
 for(let i=0;i<other.length;i++)other[i].type=i<tubeCount?'S_SHOP_TUBE':'S_SHOP_LED_NEUTRAL';
 const open=cityActivity(hours).shopsOpen;
 return shops.map(g=>{const type=g.warm?'S_SHOP_WARM':g.type,t=LAMP_TYPES[type];return {id:g.id,type,x:g.x,y:0,z:g.z,rotRad:g.rot,dirX:Math.sin(g.rot),dirZ:Math.cos(g.rot),seed:g.seed,on:g.seed/4294967295<open,openingWidth:3.5, // PROVISIONAL (XB10/XH1): SHOP_SIGNS has no width or elevation.
 width:3.5*t.spill.widthFromOpening,depth:t.spill.depthM,height:t.spill.heightM};});
}

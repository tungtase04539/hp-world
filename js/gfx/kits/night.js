// Shared by LOD0 and future card builders. Integer hashing is mirrored literally in GLSL.
import {hash32} from './variant.js';
import {KIT_RENDER} from './render_consts.js';
import F4 from '../../../content/gfx/kits/collective_old.json' with {type:'json'};
import F5 from '../../../content/gfx/kits/highrise_new.json' with {type:'json'};
import F10 from '../../../content/gfx/kits/f10_suburban.json' with {type:'json'};
import F11 from '../../../content/gfx/kits/f11_estate.json' with {type:'json'};
import SHOP from '../../../content/gfx/shopfront/shopfront_plugins.json' with {type:'json'};
const U24=16777216,CHURN=Math.round(KIT_RENDER.nightChurn*U24);
export function windowKey(buildingId){return hash32(String(buildingId))&0xffffff;}
export function mixWindow(x){x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);return (x^(x>>>16))>>>0;}
const unit=x=>(mixWindow(x)&0xffffff)/U24;
export function nightSample(key,floor,bay,hour){
 const h=((Math.floor(hour)%24)+24)%24,seed=mixWindow((key^Math.imul(floor+1,0x9e3779b1)^Math.imul(bay+1,0x85ebca77))>>>0);
 // Search the repeating 24-hour schedule backwards so midnight has the same refresh rate.
 const refresh=t=>(mixWindow(seed^Math.imul(t,0x9e3779b1)^0x02e5be93)&0xffffff)<CHURN;
 let draw=unit(seed^0x68bc21eb);for(let ago=0;ago<24;ago++){const t=(h-ago+24)%24;if(refresh(t)){draw=unit(seed^Math.imul(t,0x85ebca77)^0x967a889b);break;}}
 const rerolled=refresh(h);
 return {draw,rerolled,colour:unit(seed^0x123b9f17),curtain:KIT_RENDER.nightCurtain[0]+(KIT_RENDER.nightCurtain[1]-KIT_RENDER.nightCurtain[0])*unit(seed^0xa86f3465)};
}
// Independent 16-bit multiplication mirror of GLSL uint arithmetic (avoids signed JS imul assumptions).
export function shaderNightSample(key,floor,bay,hour){
 const mul=(a,b)=>((a&65535)*(b&65535)+(((a>>>16)*(b&65535)+(a&65535)*(b>>>16))&65535)*65536)>>>0;
 const hash=x=>{x=(x^(x>>>16))>>>0;x=mul(x,0x7feb352d);x=(x^(x>>>15))>>>0;x=mul(x,0x846ca68b);return (x^(x>>>16))>>>0;};
 const h=((Math.floor(hour)%24)+24)%24,seed=hash((key^mul(floor+1,0x9e3779b1)^mul(bay+1,0x85ebca77))>>>0),u=x=>(hash(x)&0xffffff)/U24;
 const refresh=t=>(hash(seed^mul(t,0x9e3779b1)^0x02e5be93)&0xffffff)<CHURN;let draw=u(seed^0x68bc21eb);for(let ago=0;ago<24;ago++){const t=(h-ago+24)%24;if(refresh(t)){draw=u(seed^mul(t,0x85ebca77)^0x967a889b);break;}}return {draw,rerolled:refresh(h),colour:u(seed^0x123b9f17),curtain:.4+.6*u(seed^0xa86f3465)};
}
const HOUSE_RULES=[
 {family:'tube_old',coolShare:.55},{family:'tube_90s',coolShare:.6},{family:'tube_new',coolShare:.35},{family:'fr_shop',coolShare:.45},{family:'fr_villa',coolShare:.3},
 {family:'collective_old',coolShare:.42,tvShare:.13},{family:'highrise_new',subtype:'apartment',coolShare:.3,tvShare:.12},{family:'highrise_new',subtype:'office',coolShare:.85},{family:'highrise_new',subtype:'hotel',coolShare:0,tvShare:F5.night.hotel.colour.tv},
 {family:'port_warehouse',coolShare:.35},{family:'civic',programme:'office',coolShare:.55},{family:'civic',programme:'school',coolShare:.55},{family:'civic',programme:'hospital',coolShare:1},
 {family:'market',coolShare:.55},{family:'temple',coolShare:0},{family:'f10_suburban',coolShare:F10.night.colours['l.cfl']+F10.night.colours['l.tube'],tvShare:F10.night.tvFlicker.p},{family:'f11_estate',coolShare:F11.night.colours['l.led_cool']+F11.night.colours['l.cfl'],tvShare:0},{family:'f12_roadside',coolShare:.55},
];
const pluginIds=Object.keys(SHOP.plugins).sort();
const SHOP_START=HOUSE_RULES.length,STAIR=SHOP_START+pluginIds.length*2,SCHOOL_GALLERY=STAIR+1;
export const NIGHT_RULES=Object.freeze([...HOUSE_RULES,...pluginIds.flatMap(id=>['closed','open'].map(state=>({family:'D3-K',plugin:id,state,coolShare:SHOP.plugins[id].light==='l.warm'?0:1,tvShare:0}))),{family:'collective_old',unit:'stair',coolShare:0,tvShare:0},{family:'civic',programme:'school',gallery:true,coolShare:.55,tvShare:0}]);
export function nightRuleIndex(rules={}){if(rules.plugin){const i=pluginIds.indexOf(rules.plugin);if(i<0)throw Error('Unknown shop night rule '+rules.plugin);return SHOP_START+i*2+(rules.state==='open'?1:0);}const f=rules.family||'tube_old';if(f==='collective_old'&&rules.unit==='stair')return STAIR;if(f==='highrise_new')return rules.subtype==='office'?7:rules.subtype==='hotel'?8:6;if(f==='civic')return rules.programme==='school'?rules.gallery?SCHOOL_GALLERY:11:rules.programme==='hospital'?12:10;const i=HOUSE_RULES.findIndex(r=>r.family===f);return i<0?0:i;}
function bandProbability(bands,h){
 let previous=0,start=-1;for(const [band,p]of Object.entries(bands)){const [a,b]=band.split('-').map(Number);if(a<b?h>=a&&h<b:h>=a||h<b)return p;if(a<=h&&a>start){start=a;previous=p;}}return previous;
}
export function nightProbability(hour,rules={}){
 const h=((hour%24)+24)%24,f=rules.family||'tube_old';let p=0;
 if(Array.isArray(rules.probabilities))return rules.probabilities[Math.floor(h)]*(rules.nightOccupancy??1);
 if(rules.shell||rules.archetype==='SHELL_unfinished')return 0;
 if(rules.plugin||rules.shop){const shop=rules.shop||SHOP.plugins[rules.plugin],hours=shop.hours||[],jitter=rules.hoursJitter??0,open=rules.state==='open'&&hours.some(([a,b])=>a<b?h>=a+jitter&&h<b+jitter:h>=a+jitter||h<b+jitter);return h>=18||h<6?open||rules.securityLight?1:0:0;}
 if(f==='collective_old')p=rules.unit==='stair'?(h>=18&&h<23?.6:0):bandProbability(F4.night.occupancy,h);
 else if(f==='highrise_new'){
  p=bandProbability((F5.night[rules.subtype]||F5.night.apartment).occupancy,h);
 }else if(f==='civic')p=rules.programme==='hospital'?(h>=22?.5:h>=18?.65:.45):rules.programme==='school'?(h>=18&&h<21.5?rules.gallery?0.7:.25:h>=21.5?.02:0):h>=18&&h<20?.18:h>=20&&h<22?.08:h>=22?.03:0;
 else if(f==='market')p=rules.style==='trade'?(h>=18&&h<22?1:0):rules.nightMarket?(h>=17.5&&h<22?1:0):h>=18&&h<18.5?.6:0;
 else if(f==='temple')p=h>=17.5&&h<21.5?1:0;
 else if(f==='port_warehouse')p=h>=18||h<6?1:0;
 else if(f==='f10_suburban')p=h>=19&&h<22?.75:h>=22&&h<23?.35:h>=23||h<5?.08:h<6?.4:0;
 else if(f==='f11_estate')p=h>=18.5&&h<22?.85:h>=22&&h<23.5?.5:h>=23.5||h<5?.1:0;
 else if(f==='f12_roadside')p=h>=18&&h<20?1:h>=20?.45:h<6?.08:0;
 else p=h>=18&&h<19?.45:h>=19&&h<22?.7:h>=22?.4:h<5?.08:h<6?.25:0;
 return p*(rules.nightOccupancy??1);
}
/** Shared logical window identity; two bays of an authored flat intentionally share occupancy. */
export function windowSpec(buildingId,floor,bay,rules={}){
 const r={...NIGHT_RULES[nightRuleIndex(rules)],...rules},group=(r.family==='collective_old'&&r.unit!=='stair'||r.family==='highrise_new'&&!['office','hotel'].includes(r.subtype))?Math.floor(bay/2):bay;
 const count=Math.max(1,r.floors||1),cleanA=hash32(buildingId+':office-cleaning:0')%count,cleanB=hash32(buildingId+':office-cleaning:1')%count,two=(hash32(buildingId+':office-cleaning:count')&1)===1;
 return {hash:windowKey(buildingId),floor,bay:group,rule:nightRuleIndex(r),occupancy:r.shell||r.archetype==='SHELL_unfinished'?0:r.nightOccupancy??1,coolShare:r.coolShare??.55,tvShare:r.tvShare??KIT_RENDER.nightTV,office:r.family==='highrise_new'&&r.subtype==='office',cleaning:floor===cleanA||two&&floor===cleanB};
}
export function windowLit(buildingId,floor,bay,hour,rules={}){
 const r={...NIGHT_RULES[nightRuleIndex(rules)],...rules},w=windowSpec(buildingId,floor,bay,r),s=nightSample(w.hash,w.floor,w.bay,hour),tv=w.tvShare,cool=w.coolShare,h=((hour%24)+24)%24;
 const probability=w.office&&(floor===0||w.cleaning&&h>=20&&h<22)?1:nightProbability(hour,r);
 return {lit:s.draw<probability,colour:s.colour<tv?'tv':s.colour<tv+cool?'cool':'warm',curtain:s.curtain};
}
export const KIT_NIGHT_GLSL=/* glsl */`
uint kitMix(uint x){x^=x>>16u;x*=0x7feb352du;x^=x>>15u;x*=0x846ca68bu;return x^(x>>16u);}
float kitUnit(uint x){return float(kitMix(x)&0xffffffu)/16777216.0;}
vec3 kitNightSample(uint key,uint floorN,uint bayN,int hourN){
 uint seed=kitMix(key^(floorN+1u)*0x9e3779b1u^(bayN+1u)*0x85ebca77u);
 float draw=kitUnit(seed^0x68bc21ebu);
 for(int ago=0;ago<24;ago++){uint t=uint((hourN-ago+24)%24);if((kitMix(seed^t*0x9e3779b1u^0x02e5be93u)&0xffffffu)<${CHURN}u){draw=kitUnit(seed^t*0x85ebca77u^0x967a889bu);break;}}
 return vec3(draw,kitUnit(seed^0x123b9f17u),0.4+0.6*kitUnit(seed^0xa86f3465u));
}
`;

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
 {family:'collective_old',coolShare:.42,tvShare:.13,altarShare:F4.night.colour.altar_red},
 {family:'highrise_new',subtype:'apartment',coolShare:.3,tvShare:.12},
 {family:'highrise_new',subtype:'office',coolShare:.85},
 {family:'highrise_new',subtype:'hotel',coolShare:0,tvShare:F5.night.hotel.colour.tv},
 {family:'port_warehouse',coolShare:.35},{family:'civic',programme:'office',coolShare:.55},{family:'civic',programme:'school',coolShare:.55},{family:'civic',programme:'hospital',coolShare:1},
 {family:'market',coolShare:.55},{family:'temple',coolShare:0},{family:'f10_suburban',coolShare:F10.night.colours['l.cfl']+F10.night.colours['l.tube'],tvShare:F10.night.tvFlicker.p},{family:'f11_estate',coolShare:F11.night.colours['l.led_cool']+F11.night.colours['l.cfl'],tvShare:0},{family:'f12_roadside',coolShare:.55},
];
const pluginIds=Object.keys(SHOP.plugins).sort();
const SHOP_START=HOUSE_RULES.length,STAIR=SHOP_START+pluginIds.length*2,SCHOOL_GALLERY=STAIR+1;
const extra=(family,unit,name,rest={})=>({family,unit,...KIT_RENDER.secondaryNight[name],coolShare:0,tvShare:0,...rest});
const EXTRA_RULES=[
 {family:'tube_old',unit:'groundOpen',bands:[[18,22,.8]],coolShare:0,tvShare:0,
  gain:KIT_RENDER.groundNight.openGain},
 {family:'tube_old',unit:'groundLeak',bands:[[0,6,.1],[18,24,.1]],coolShare:0,tvShare:0,
  gain:KIT_RENDER.groundNight.leakGain,animation:'leak'},
 {family:'tube_90s',unit:'doorBulb',bands:[[0,6,1],[18,24,1]],coolShare:0,tvShare:0},
 {family:'fr_villa',use:'office',coolShare:.3},extra('fr_villa','gate','gate',{use:'office',bands:[[18,KIT_RENDER.villaOfficeCutoff,.8]]}),extra('fr_villa','veranda','veranda',{use:'office',bands:[[18,KIT_RENDER.villaOfficeCutoff,.5]]}),extra('fr_villa','gate','gate'),extra('fr_villa','veranda','veranda'),
 ...['crown','bar','obstacle'].map(unit=>extra('highrise_new',unit,unit)),
 extra('temple','hall','hall'),extra('temple','lantern','lantern'),extra('temple','hall','festivalHall',{festival:true}),extra('temple','lantern','festivalLantern',{festival:true}),extra('temple','candle','candle'),
 ...Object.entries(KIT_RENDER.templeFlood).map(([style,p])=>extra('temple','flood','flood',{style,bands:[[18,24,p],[0,6,p]]})),
 ...Object.entries(KIT_RENDER.civicFlood).map(([style,p])=>extra('civic','flood','flood',{style,bands:[[18.5,23,p]]})),
 extra('civic','canopy','crown',{coolShare:1}),extra('civic','stair','crown',{coolShare:1}),
 extra('f10_suburban','porch','porch'),extra('f11_estate','gate','estateGate'),extra('f11_estate','cove','cove'),
 {family:'f12_roadside',unit:'soffit',allNight:false,bands:[[KIT_RENDER.petrolOpen,6,1],[18,KIT_RENDER.petrolClose,1]],coolShare:1,tvShare:0},
 {family:'f12_roadside',unit:'soffit',allNight:true,bands:[[0,6,1],[18,24,1]],coolShare:1,tvShare:0},
];
export const NIGHT_RULES=Object.freeze([...HOUSE_RULES,...pluginIds.flatMap(id=>['closed','open'].map(state=>({family:'D3-K',plugin:id,state,coolShare:SHOP.plugins[id].light==='l.warm'?0:1,tvShare:0}))),{family:'collective_old',unit:'stair',coolShare:0,tvShare:0},{family:'civic',programme:'school',gallery:true,coolShare:.55,tvShare:0},...EXTRA_RULES]);
const EXTRA_START=SCHOOL_GALLERY+1;
export function nightRuleIndex(rules={}){
 if(rules.plugin){const i=pluginIds.indexOf(rules.plugin);if(i<0)throw Error('Unknown shop night rule '+rules.plugin);return SHOP_START+i*2+(rules.state==='open'?1:0);}
 const f=rules.family||'tube_old',festival=rules.festival??(rules.tetWindow===true||Number.isInteger(rules.gameDay)&&rules.gameDay%15===0);
 const extraIndex=EXTRA_RULES.findIndex(r=>r.family===f&&(r.unit?r.unit===rules.unit:!rules.unit&&r.use===rules.use)&&(r.use===undefined||r.use===rules.use)&&(!r.style||r.style===(rules.style||'mieu'))&&(r.allNight===undefined||r.allNight===!!rules.allNight)&&(!['hall','lantern'].includes(r.unit)||!!r.festival===!!festival));
 if(extraIndex>=0)return EXTRA_START+extraIndex;
 if(f==='collective_old'&&rules.unit==='stair')return STAIR;if(f==='highrise_new')return rules.subtype==='office'?7:rules.subtype==='hotel'?8:6;if(f==='civic')return rules.programme==='school'?rules.gallery?SCHOOL_GALLERY:11:rules.programme==='hospital'?12:10;const i=HOUSE_RULES.findIndex(r=>r.family===f);return i<0?0:i;
}
const clockHour=h=>((h%24)+24)%24;
const bandsAt=(bands,h)=>bands.find(([a,b])=>a<=h&&h<b)?.[2]??0;
export function shopIsOpen(hour,rules={}){const shop=rules.shop||SHOP.plugins[rules.plugin],h=clockHour(hour-(rules.hoursJitter??0));return rules.state==='open'&&(shop?.hours||[]).some(([a,b])=>a<b?h>=a&&h<b:h>=a||h<b);}
export function nightBrightness(hour){const h=clockHour(hour),smooth=(a,b)=>{const t=Math.max(0,Math.min(1,(h-a)/(b-a)));return t*t*(3-2*t);};return h<12?1-smooth(KIT_RENDER.dawnStart,KIT_RENDER.dawnEnd):smooth(KIT_RENDER.duskStart,KIT_RENDER.duskEnd);}
export function shopSignAnimation(profile,metres,time,phase=0){if(!['T3','T2','T2M'].includes(profile))return 1;const u=(metres-time*KIT_RENDER.shopChaseMps)/KIT_RENDER.shopChasePeriodM+phase;return u-Math.floor(u)<KIT_RENDER.shopChaseDuty?1:KIT_RENDER.shopChaseDim;}
function bandProbability(bands,h){
 let previous=0,start=-1;for(const [band,p]of Object.entries(bands)){const [a,b]=band.split('-').map(Number);if(a<b?h>=a&&h<b:h>=a||h<b)return p;if(a<=h&&a>start){start=a;previous=p;}}return previous;
}
export function nightProbability(hour,rules={}){
 rules={...NIGHT_RULES[nightRuleIndex(rules)],...rules};const h=clockHour(hour),f=rules.family||'tube_old';let p=0;
 if(Array.isArray(rules.probabilities))return rules.probabilities[Math.floor(h)]*(rules.nightOccupancy??1);
 if(rules.shell||rules.archetype==='SHELL_unfinished')return 0;
 if(f==='fr_villa'&&rules.use==='office'&&(h>=KIT_RENDER.villaOfficeCutoff||h<6))return 0;
 if(rules.bands)return bandsAt(rules.bands,h)*(rules.nightOccupancy??1);
 if(rules.plugin||rules.shop)return h>=18||h<6?shopIsOpen(h,rules)||rules.securityLight?1:0:0;
 if(f==='collective_old')p=rules.unit==='stair'?(h>=18&&h<23?.6:0):bandProbability(F4.night.occupancy,h);
 else if(f==='highrise_new'){
  p=bandProbability((F5.night[rules.subtype]||F5.night.apartment).occupancy,h);
 }else {const b=KIT_RENDER.nightBands,key=f==='civic'?rules.programme==='hospital'?'civicHospital':rules.programme==='school'?rules.gallery?'civicGallery':'civicSchool':'civicOffice':f==='market'?rules.style==='trade'?'marketTrade':rules.nightMarket?'marketNight':'marketDay':({temple:'temple',port_warehouse:'warehouse',f10_suburban:'suburban',f11_estate:'estate',f12_roadside:'roadside'})[f]||'house';p=bandsAt(b[key],h);}
 return p*(rules.nightOccupancy??1);
}
/** Authored family temperatures, resolved for each hour band by the emit table.
 * Optional caller colourBands use [start,end,{warm,cool,tv,altar}] hex colours.
 * No authored hourly temperature drift is invented when that input is absent. */
export function nightColourHex(hour,rules={},colour='warm'){
 const h=clockHour(hour),band=rules.colourBands?.find(([a,b])=>a<b?h>=a&&h<b:h>=a||h<b);
 if(band?.[2]?.[colour])return band[2][colour];
 const t=KIT_RENDER.nightTemperatures,f=rules.family;
 if(colour==='altar')return t.altar;
 if(colour==='tv')return KIT_RENDER.nightColours.tv;
 if(f==='collective_old')return colour==='cool'?t.cool6000:t.warm2700;
 if(f==='highrise_new'){
  if(rules.subtype==='office')return t.office4000;
  if(rules.subtype==='hotel')return t.warm2700;
  if(colour==='cool')return t.cool5000;
 }
 if(f==='civic'&&rules.programme==='hospital')return t.cool5000;
 return KIT_RENDER.nightColours[colour]||KIT_RENDER.nightColours.warm;
}
/** Shared logical window identity; two bays of an authored flat intentionally share occupancy. */
export function windowSpec(buildingId,floor,bay,rules={}){
 const r={...NIGHT_RULES[nightRuleIndex(rules)],...rules},group=(r.family==='collective_old'&&r.unit!=='stair'||r.family==='highrise_new'&&!['office','hotel'].includes(r.subtype))?Math.floor(bay/2):bay;
 const count=Math.max(1,r.floors||1),cleanA=hash32(buildingId+':office-cleaning:0')%count,cleanB=hash32(buildingId+':office-cleaning:1')%count,two=(hash32(buildingId+':office-cleaning:count')&1)===1;
 return {hash:windowKey(buildingId),floor,bay:group,rule:nightRuleIndex(r),
  occupancy:r.shell||r.archetype==='SHELL_unfinished'?0:r.nightOccupancy??1,
  coolShare:r.coolShare??.55,tvShare:r.tvShare??KIT_RENDER.nightTV,altarShare:r.altarShare??0,
  office:!r.unit&&r.family==='highrise_new'&&r.subtype==='office',
  cleaning:floor===cleanA||two&&floor===cleanB,gain:r.gain??1,animation:r.animation||null};
}
export function windowLit(buildingId,floor,bay,hour,rules={}){
 const r={...NIGHT_RULES[nightRuleIndex(rules)],...rules},w=windowSpec(buildingId,floor,bay,r),s=nightSample(w.hash,w.floor,w.bay,hour),tv=w.tvShare,cool=w.coolShare,h=((hour%24)+24)%24;
 const probability=w.office&&(floor===0||w.cleaning&&h>=20&&h<22)?w.occupancy:nightProbability(hour,r);
 const colour=s.colour<tv?'tv':s.colour<tv+cool?'cool':
  s.colour<tv+cool+w.altarShare?'altar':'warm';
 return {lit:s.draw<probability,colour,curtain:s.curtain};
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

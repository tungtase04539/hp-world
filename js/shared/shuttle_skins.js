// Cosmetic catalog. No flight, judge, score or reward parameters belong here.
const row = (id,names,price,rule,base,feathers,trail,pattern='gradient') => Object.freeze({
 id:'life2_cau_'+id,...names,price,category:'shuttle',...rule,base,color:base,
 feathers:Object.freeze(feathers),trail,pattern,nightGlow:id==='den_long',sparkle:id==='anh_sao',
});
export const SHUTTLES=Object.freeze([
 row('do_pho',{vi:'Cầu đỏ phố',en:'Street red shuttlecock'},0,{default:true},'#E84C3D',['#F2F6FA','#FFFFFF','#DCE5EC','#F2F6FA'],'#E84C3D'),
 row('phuong',{vi:'Cầu cánh phượng',en:'Flamboyant wing shuttlecock'},3000,{needStage:1},'#B63825',['#FFB347','#F5763D','#E84C3D','#C63C32','#FFCE83'],'#EF6846'),
 row('song',{vi:'Cầu sóng xanh',en:'Blue wave shuttlecock'},3000,{needStage:1},'#27847F',['#3DD6C6','#91E5DD','#E5FAF4','#FFFFFF','#55BDBA'],'#3DD6C6'),
 row('la_bang',{vi:'Cầu lá bàng',en:'Sea almond leaf shuttlecock'},4000,{needStage:2},'#8B4936',['#398C61','#6FB475','#B4CE8F','#26734F','#97B877'],'#77B77B','leaf'),
 row('ke_soc',{vi:'Cầu kẻ sọc',en:'Striped shuttlecock'},5000,{needStars:12},'#263747',['#FFFFFF','#263747','#F2F6FA','#263747','#FFFFFF','#263747'],'#B9CEDC','stripe'),
 row('hoang_hon',{vi:'Cầu hoàng hôn cảng',en:'Harbour sunset shuttlecock'},6000,{needStage:3},'#9C4973',['#FFB347','#F78563','#C7689D','#805BB1','#F7AA75'],'#F3A065'),
 row('den_long',{vi:'Cầu đèn lồng',en:'Lantern shuttlecock'},8000,{needStars:20},'#FFB347',['#E8431F','#F2542D','#FF6A3D','#F47A2E','#E84C3D'],'#FFD27A'),
 row('anh_sao',{vi:'Cầu ánh sao',en:'Starlight shuttlecock'},0,{gift:true,needStars:30},'#D9B96B',['#FFF4C5','#F7D781','#FFFFFF','#F9E9AC','#FFE5A3','#FFF8DE'],'#FFE9A9'),
]);
export const DEFAULT_SHUTTLE=SHUTTLES[0].id;
export const GIFT_SHUTTLE=SHUTTLES[7].id;
export const shuttleSkin=id=>SHUTTLES.find(item=>item.id===id)||SHUTTLES[0];
const stageLevels=Object.freeze({1:[1,2],2:[3,4,5],3:[6,7,8]});
const stars=row=>Number.isFinite(row?.stars)?row.stars:((Number(row?.bits)||0)&7).toString(2).replaceAll('0','').length;
export function shuttleUnlock(id,progress={}) {
 const item=SHUTTLES.find(item=>item.id===id);if(!item)return {ok:false};
 const levels=progress?.levels||[],get=level=>Array.isArray(levels)?levels.find(row=>Number(row.level??row.id)===level):levels[level];
 if(item.needStage)return stageLevels[item.needStage].every(level=>stars(get(level))>=1)?{ok:true}:{ok:false,needStage:item.needStage};
 if(item.needStars){const total=Number.isFinite(progress?.totalStars)?progress.totalStars:Object.values(levels).reduce((n,row)=>n+stars(row),0);return total>=item.needStars?{ok:true}:{ok:false,needStars:item.needStars};}
 return {ok:true};
}
export const shuttleOffer=id=>SHUTTLES.find(row=>row.id===id&&row.price>0)||null;
export function shuttleBagState({progress={},items={},equipped=DEFAULT_SHUTTLE}={}) {
 return SHUTTLES.map(item=>{const unlock=shuttleUnlock(item.id,progress),owned=item.default||item.gift&&unlock.ok||!item.gift&&Number(items[item.id])>0;
  return {id:item.id,owned,equippable:owned,buyable:!owned&&item.price>0&&unlock.ok,state:owned?(item.id===equipped?'equipped':'use'):item.gift?'gift':unlock.ok?'buy':'locked',...unlock};
 });
}
export function crossedShuttleUnlocks(result,progress) {
 if(!result||!Number.isFinite(result.starsBefore)||!Number.isFinite(result.starsAfter))return [];
 return SHUTTLES.filter(item=>item.price>0&&shuttleUnlock(item.id,progress).ok&&(item.needStars?result.starsBefore<item.needStars&&result.starsAfter>=item.needStars:(result.stagesCleared||[]).includes(item.needStage)));
}
// ACTGEAR supplies its existing storage/commerce ports; C never owns another bag.
let gear=null;
export function bindShuttleGear(ports){gear=ports;return ()=>{if(gear===ports)gear=null;};}
export const getShuttleGear=()=>gear;

function featherPath(c,w,h){c.beginPath();c.moveTo(w*.48,h*.96);c.bezierCurveTo(w*.04,h*.65,w*.03,h*.13,w*.5,h*.04);c.bezierCurveTo(w*.97,h*.13,w*.96,h*.65,w*.52,h*.96);c.closePath();}
export function shuttleThumbnail(id,size=96){
 const canvas=document.createElement('canvas'),dpr=Math.min(2,globalThis.devicePixelRatio||1);canvas.width=canvas.height=Math.round(size*dpr);canvas.style.width=canvas.style.height=size+'px';canvas.className='shuttle-c-thumb';canvas.setAttribute('aria-hidden','true');
 const c=canvas.getContext('2d'),skin=shuttleSkin(id),s=canvas.width;c.scale(s/96,s/96);c.translate(48,72);c.rotate(-.25);
 for(let i=0;i<6;i++){c.save();c.rotate((i-2.5)*.17);c.translate(-6,-63);const gradient=c.createLinearGradient?.(0,0,0,58);gradient?.addColorStop?.(0,skin.feathers[i%skin.feathers.length]);gradient?.addColorStop?.(1,skin.default?skin.feathers[2]:skin.base);c.fillStyle=gradient||skin.feathers[i%skin.feathers.length];featherPath(c,12,58);c.fill();c.strokeStyle=skin.pattern==='leaf'?'#8B4936':'#FFFFFF';c.lineWidth=.8;c.stroke();if(skin.pattern==='stripe'){c.save();c.clip();c.fillStyle=i%2?'#FFFFFF':'#263747';for(let y=8;y<55;y+=12)c.fillRect(0,y,12,4);c.restore();}c.restore();}
 c.fillStyle=skin.base;c.beginPath();c.ellipse(0,2,10,9,0,0,Math.PI*2);c.fill();c.fillStyle='#FFFFFF';c.globalAlpha=.45;c.beginPath();c.ellipse(-3,-1,4,2,-.3,0,Math.PI*2);c.fill();return canvas;
}

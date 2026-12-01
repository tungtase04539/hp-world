import {freezeData,ruleFunction,ruleError} from '../econ.js';
const degrees=180/Math.PI;
// Rotate by the inverse of a normalized camera quaternion (camera forward is -Z).
function local(v,q){
 const [x,y,z,w]=q,tx=2*(-y*v[2]+z*v[1]),ty=2*(-z*v[0]+x*v[2]),tz=2*(-x*v[1]+y*v[0]);
 return [v[0]+w*tx-y*tz+z*ty,v[1]+w*ty-z*tx+x*tz,v[2]+w*tz-x*ty+y*tx];
}
/** Invalid/behind/singular geometry returns a finite structured error, never NaN/Infinity. */
export const shotGeometry = ruleFunction((shot,target,{aspect}={})=>{
 const c=shot?.camera;
 if(!c||!target||![c.x,c.y,c.z,c.qx,c.qy,c.qz,c.qw,c.fov,target.x,target.y,target.z,target.subjectRadiusM,aspect].every(Number.isFinite)||c.fov<=0||c.fov>=180||aspect<=0||target.subjectRadiusM<=0)return ruleError('invalid_shot_geometry');
 const n=Math.hypot(c.qx,c.qy,c.qz,c.qw);if(!Number.isFinite(n)||n===0)return ruleError('invalid_shot_geometry');
 const q=[c.qx/n,c.qy/n,c.qz/n,c.qw/n];const delta=[target.x-c.x,target.y-c.y,target.z-c.z];const d=Math.hypot(...delta);if(!Number.isFinite(d)||d<=0)return ruleError('invalid_shot_geometry');
 const [x,y,z]=local(delta,q),up=local([0,1,0],q);if(z>=0||Math.hypot(up[0],up[1])<1e-10)return ruleError('invalid_shot_geometry');
 const result={offAxisH:Math.atan2(Math.abs(x),-z)*degrees,offAxisV:Math.atan2(Math.abs(y),-z)*degrees,fill:2*Math.atan(target.subjectRadiusM/d)/(c.fov/degrees),rollDeg:Math.atan2(Math.abs(up[0]),up[1])*degrees,distance:d};
 return Object.values(result).every(Number.isFinite)?freezeData(result):ruleError('invalid_shot_geometry');
});
const order=freezeData(['inFrame','size','level','hour','weather','distance']);
const reasonCopy=freezeData({inFrame:{vi:'Chủ thể chưa trong khung.',en:'Keep the subject in the frame.'},size:{vi:'Chưa đúng cỡ chủ thể trong khung.',en:'Adjust the subject size in the frame.'},level:{vi:'Đường chân trời chưa thẳng.',en:'Level the horizon.'},hour:{vi:'Chưa đúng giờ phố của đề chụp.',en:'The city hour does not match the brief.'},weather:{vi:'Thời tiết chưa đúng đề chụp.',en:'The weather does not match the brief.'},distance:{vi:'Hơi xa chủ thể: hãy lại gần.',en:'Move closer to the subject.'}});
const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
function validRules(r){return !!r&&finite(r.frameHalfFovFraction,0,1)&&finite(r.maxDistanceM,0,Number.MAX_VALUE)&&finite(r.maxRollDeg,0,180)&&finite(r.rainThreshold,0,1)&&['small','medium','large'].every(k=>Array.isArray(r.sizeBands?.[k])&&r.sizeBands[k].length===2&&r.sizeBands[k].every(n=>finite(n,0,1))&&r.sizeBands[k][0]<=r.sizeBands[k][1])&&['day','night','golden_am','golden_pm'].every(k=>Array.isArray(r.hours?.[k])&&r.hours[k].every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>finite(n,0,24))&&v[0]<v[1]));}
/** All policy comes from catalog.pages.layout.rules; missing authority context fails closed. */
export const scoreMissionShot = ruleFunction((mission,shot,world)=>{
 const checks=Object.fromEntries(order.map(k=>[k,false]));const r=world?.rules,c=shot?.camera;
 const valid=validRules(r)&&Number.isFinite(shot?.width)&&shot.width>0&&Number.isFinite(shot?.height)&&shot.height>0&&mission&&['small','medium','large'].includes(mission.size)&&typeof mission.level==='boolean'&&['any','day','night','golden_am','golden_pm'].includes(mission.hours)&&['any','mua','kho'].includes(mission.weather);
 if(valid){
  const g=shotGeometry(shot,world.target,{aspect:shot?.width/shot?.height});const ready=g?.ok!==false&&world.target?.waiting!==true;
  const hour=world.hour,precip=world.precipitation;
  if(ready){
   const hFov=2*Math.atan(Math.tan(c.fov/degrees/2)*shot.width/shot.height)*degrees;
   checks.inFrame=g.offAxisH<=hFov/2*r.frameHalfFovFraction+1e-10&&g.offAxisV<=c.fov/2*r.frameHalfFovFraction+1e-10;
   const [lo,hi]=r.sizeBands[mission.size];checks.size=g.fill>=lo-1e-12&&g.fill<=hi+1e-12;
   checks.level=!mission.level||g.rollDeg<=r.maxRollDeg+1e-10;checks.distance=g.distance<=r.maxDistanceM;
  }else if(!mission.level)checks.level=true;
  checks.hour=finite(hour,0,24)&&hour<24&&(mission.hours==='any'||r.hours[mission.hours].some(([lo,hi])=>hour>=lo&&hour<hi));
  checks.weather=finite(precip,0,1)&&(mission.weather==='any'||(mission.weather==='mua'?precip>r.rainThreshold:precip<=r.rainThreshold));
 }
 return freezeData({pass:order.every(k=>checks[k]),checks,reasons:order.filter(k=>!checks[k]).slice(0,2).map(code=>({code,...reasonCopy[code]}))});
});

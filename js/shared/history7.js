// Three short, cosmetic observation challenges. Camera alignment stays local;
// online receipts attest a visit and elapsed presence, never image authenticity.
export const HISTORY_VERSION = 1;
export const HISTORY_ENABLED = true;
export const HISTORY_SHOTS = Object.freeze([
  {id:'opera-front',tier:1,x:0,z:85,radius:5,holdMs:1000,tolerance:7,seconds:0,image:'opera-front.webp',title:{vi:'Bậc 1 · Mái vòm quen thuộc',en:'Tier 1 · The familiar pediment'},hint:{vi:'Cô nhắc cháu: ra giữa quảng trường, tìm mái vòm trên hàng cột.',en:'Stand in the middle of the square. Find the pediment above the columns.'}},
  {id:'opera-side',tier:2,x:30,z:78,radius:4,holdMs:1500,tolerance:5,seconds:0,image:'opera-side.webp',title:{vi:'Bậc 2 · Đổi một góc phố',en:'Tier 2 · A different angle'},hint:{vi:'Sang phía đông quảng trường. Để hàng cột và cánh bên cùng lọt khung.',en:'Move to the east of the square. Keep the columns and the side wing in frame.'}},
  {id:'opera-time',tier:3,x:-25,z:82,radius:4,holdMs:2200,tolerance:4,seconds:30,image:'opera-time.webp',title:{vi:'Bậc 3 · Khoảnh khắc phố Cảng',en:'Tier 3 · A Port City moment'},hint:{vi:'Đổi sang mé tây. Chỉnh ngang, chỉnh cao rồi giữ yên; hết giờ có thể thử ngay.',en:'Move to the west. Adjust both axes, then hold steady; retry immediately if time runs out.'}},
]);
export const historyShot=id=>HISTORY_SHOTS.find(s=>s.id===id);
export function historyPose(shot,position,yawOffset=0,pitchOffset=0){
  if(!shot||![position?.x,position?.z,yawOffset,pitchOffset].every(Number.isFinite))return {kind:'invalid',distance:Infinity};
  const distance=Math.hypot(position.x-shot.x,position.z-shot.z);
  if(distance>shot.radius)return {kind:'position',distance};
  if(Math.abs(yawOffset)>shot.tolerance)return {kind:yawOffset>0?'left':'right',distance};
  if(Math.abs(pitchOffset)>shot.tolerance)return {kind:pitchOffset>0?'down':'up',distance};
  return {kind:'aligned',distance};
}
export function createHistoryHold(shot){
  let last=null,held=0;
  return {reset(){last=null;held=0;},sample(at,aligned){
    // Backgrounded tabs and long frames do not grant unseen hold time.
    if(!Number.isFinite(at)||!aligned||last===null||at<last||at-last>300)held=0;
    else held+=at-last;
    last=Number.isFinite(at)&&aligned?at:null;
    return {held,progress:Math.min(1,held/shot.holdMs),ready:held>=shot.holdMs};
  }};
}
export function cleanHistory(value){
  const raw=Array.isArray(value)?value:value?.version===HISTORY_VERSION?value.completed:[];
  return [...new Set((Array.isArray(raw)?raw:[]).filter(id=>historyShot(id)))];
}

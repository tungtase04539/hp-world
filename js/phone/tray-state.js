// The phone UI follows the primary pointer and viewport, independently of graphics quality.
export const PORTRAIT_DETENTS = Object.freeze(['closed','half','full']);
export const LANDSCAPE_DETENTS = Object.freeze(['closed','half']);
export const MOVING_PHONE_APPS = Object.freeze(['maps','quests','messages','friends','activities','moto','chat']);
export function phoneLayout({touch=false,fine=false,width=0,height=0}={}) {
  if(!touch||fine&&Math.min(width,height)>=600)return 'desktop';
  if(Math.min(width,height)>=600)return 'tablet';
  return width>height?'landscape':'portrait';
}
export const nativePhoneLayout = layout => layout==='portrait'||layout==='landscape';
export function appDetent(id) {return !id||MOVING_PHONE_APPS.includes(id)?'half':'full';}
export function normalizeDetent(detent,layout) {
  if(detent==='closed')return 'closed';
  return layout!=='landscape'&&detent==='full'?'full':'half';
}
export function stepDetent(detent,direction,layout) {
  const stops=layout==='landscape'?LANDSCAPE_DETENTS:PORTRAIT_DETENTS;
  const index=stops.indexOf(normalizeDetent(detent,layout));
  return stops[Math.max(0,Math.min(stops.length-1,index+Math.sign(direction)))];
}
export function phoneInputBlocked(layout,detent) {return layout==='portrait'&&detent==='full';}
export function traySize(layout,detent,width,height,safe={}) {
  if(detent==='closed')return 0;
  if(layout==='landscape')return Math.min(width,Math.max(360,Math.min(480,width*.4)));
  const max=Math.max(0,height-(safe.top||0));
  return detent==='full'?max:Math.min(max,height*.5);
}
// Positive displacement opens the sheet. Use the release projection and the
// same deliberate-swipe thresholds as the approved preview, in CSS pixels/ms.
export function settleDetent({layout,detent,delta,velocity=0,width,height,safe}) {
  if(Math.abs(delta)<=8)return detent;
  if(layout==='landscape')return delta < -80 || (delta<0&&velocity < -.45)?'closed':'half';
  const projected=traySize(layout,detent,width,height,safe)+delta+velocity*120;
  const distance=stop=>Math.abs(traySize(layout,stop,width,height,safe)-projected);
  const best=PORTRAIT_DETENTS.reduce((a,b)=>distance(a)<distance(b)?a:b);
  return best===detent&&(Math.abs(delta)>=36||Math.abs(velocity)>=.45)?stepDetent(detent,delta,layout):best;
}
export function trayCameraOffset(layout,detent,size) {
  if(!nativePhoneLayout(layout)||detent==='closed'||phoneInputBlocked(layout,detent))return {x:0,y:0};
  return layout==='portrait'?{x:0,y:size/2}:{x:size/2,y:0};
}

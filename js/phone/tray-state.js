// Touch changes presentation only. Tablets (short side >= 600 CSS px) keep a panel.
export const PORTRAIT_DETENTS = Object.freeze(['closed','peek','half','full']);
export const LANDSCAPE_DETENTS = Object.freeze(['closed','half','full']);
export const MOVING_PHONE_APPS = Object.freeze(['maps','quests','messages','friends','activities','moto','chat']);
export function phoneLayout({touch=false,fine=false,width=0,height=0}={}) {
  if(!touch||fine&&Math.min(width,height)>=600)return 'desktop';
  if(Math.min(width,height)>=600)return 'tablet';
  return width>height?'landscape':'portrait';
}
export const nativePhoneLayout = layout => layout==='portrait'||layout==='landscape';
export function appDetent(id) {return !id||MOVING_PHONE_APPS.includes(id)?'half':'full';}
export function normalizeDetent(detent,layout) {
  if(!PORTRAIT_DETENTS.includes(detent))return 'half';
  return layout==='landscape'&&detent==='peek'?'half':detent;
}
export function stepDetent(detent,direction,layout) {
  const stops=layout==='landscape'?LANDSCAPE_DETENTS:PORTRAIT_DETENTS;
  return stops[Math.max(0,Math.min(stops.length-1,stops.indexOf(normalizeDetent(detent,layout))+Math.sign(direction)))];
}
export function phoneInputBlocked(layout,detent) {return nativePhoneLayout(layout)&&detent==='full';}
export function traySize(layout,detent,width,height,safe={}) {
  if(detent==='closed')return 0;
  if(layout==='landscape')return Math.min(detent==='full'?width*.72:width*.56,detent==='full'?740:480);
  const max=Math.max(0,height-(safe.top||0));
  return Math.min(max,detent==='full'?max:height*(detent==='peek'?.35:.55));
}
// Gesture distance is positive toward opening: up in portrait, left in landscape.
// A deliberate swipe crosses at least one stop; a large drag can cross several.
export function settleDetent({layout,detent,delta,velocity=0,width,height,safe}) {
  if(Math.abs(delta)<12&&Math.abs(velocity)<.45)return detent;
  const stops=layout==='landscape'?LANDSCAPE_DETENTS:PORTRAIT_DETENTS;
  const start=traySize(layout,detent,width,height,safe),projected=start+delta+velocity*120;
  let best=stops.reduce((a,b)=>Math.abs(traySize(layout,a,width,height,safe)-projected)<Math.abs(traySize(layout,b,width,height,safe)-projected)?a:b);
  if(best===detent&&(Math.abs(delta)>=36||Math.abs(velocity)>=.45))best=stepDetent(detent,delta||velocity,layout);
  return best;
}
export function trayCameraOffset(layout,detent,size) {
  if(!nativePhoneLayout(layout)||detent==='closed'||detent==='full')return {x:0,y:0};
  return layout==='portrait'?{x:0,y:size/2}:{x:size/2,y:0};
}

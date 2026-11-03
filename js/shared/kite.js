// Shared deterministic wind, in metres/second. Wind is gameplay, never an admission gate.
export const KITE_WMIN = 2.5, KITE_WMAX = 9;
// Calm-air floor (m/s). Review 31/10: with 1.2 the game's commonest 'clear' preset (wind .1) never kept a kite
// at >=10 m for 8 s at any hour; 3.2 keeps calm fog/humid nights a stall while dry clear nights stay flyable.
export const KITE_WIND_BASE = 3.2;
// Smooth sea-breeze bump: zero outside noon–18:00, one at 15:00.
// @frame
export function kiteSeaBreeze(hour) {
  if(hour<=12||hour>=18)return 0;
  const s=Math.sin(Math.PI*(hour-12)/6);return s*s;
}
// @endframe
// The caller owns out; no temporary vectors or clock reads in this pure function.
// @frame
export function kiteWind(tMs,weather,hour,waterside,out) {
  const t=Number.isFinite(tMs)?tMs:0;
  const wind=Math.max(0,Math.min(1,Number(weather?.wind)||0));
  let x=weather?.windVector?.x??1,z=weather?.windVector?.z??.3;
  const norm=Math.hypot(x,z);if(norm<.000001){x=1;z=.3;}
  const a=Math.atan2(z,x)+(35*Math.sin(2*Math.PI*t/600000+1.1)+10*Math.sin(2*Math.PI*t/97000))*Math.PI/180;
  out.dx=Math.cos(a);out.dz=Math.sin(a);
  out.ms=(KITE_WIND_BASE+10*wind+1.8*kiteSeaBreeze(hour)+.8*Math.max(0,Math.min(1,Number(waterside)||0)))*(1+.18*Math.sin(2*Math.PI*t/11000)+.10*Math.sin(2*Math.PI*t/3700+1.3));
  return out;
}
// @endframe
// @frame
export function kiteSkyOk(weather) {
  const state=weather?.state??weather?.id;
  return Number(weather?.precipitation??0)<=.15&&state!=='thunderstorm'&&state!=='showers';
}
// @endframe
// @frame
export function kiteEquilibrium(W,phi) {
  return Math.max(0,Math.min(1.35,.15+.9*(W-KITE_WMIN)/(KITE_WMAX-KITE_WMIN)))*Math.pow(Math.max(0,Math.cos(phi)),.7);
}
// @endframe

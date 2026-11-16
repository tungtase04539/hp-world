// LTOVAL1. Metres in the unchanged pitch FIELD frame; pure data/functions.
export const FIELD = Object.freeze({x:727.33,z:627.805,th:Math.atan2(-67.03,76.78)});
export const OUTER_CLS = 5; // CAMPUS: same parcel veto + fence policy as TURF/TRACK.
export const TRACK_OVAL = Object.freeze({u:-1.07,d:.45,s:45.69,R:35.75,lanes:6,laneWidth:1.22,lineWidth:.05,width:7.32,KA:9});
export const PITCH = Object.freeze({halfLength:50.961,halfWidth:33.190,bands:18,band:5.662});
export const W_CORRIDOR = Object.freeze({u0:-63.83,u1:62.63,d0:43,d1:49.9,r:1});
// OSM way 240400266, 34 vertices including closure; 2026-11-13, ODbL 1.0.
export const STADIUM_SITE = Object.freeze([[726.58,724.43],[698.53,699.84],[686.11,688.61],[670.74,674.72],[661.11,666.02],[631.05,640.02],[616.13,627.1],[632.88,605.83],[632.44,590.16],[636.79,573.66],[644.88,561.17],[655.71,551],[670.8,544.72],[687.29,543.01],[695.93,539.92],[711.28,532.45],[719.29,538.52],[757.95,571.31],[779.73,590.16],[815.94,621.79],[821.77,627.65],[813.18,640.52],[816.37,656.75],[815.21,670.78],[810.68,686.7],[801.68,699.05],[789.19,707.85],[775.21,713.93],[760.97,716.1],[747.82,715.36],[746.15,719.53],[737.18,712.4],[733.77,716.39],[726.58,724.43]].map(p=>Object.freeze(p)));
const c=Math.cos(FIELD.th),s=Math.sin(FIELD.th);
export const TRACK_UNIFORMS = Object.freeze({
  uLtField:Object.freeze([FIELD.x,FIELD.z,c,s]),
  uLtOval:Object.freeze([TRACK_OVAL.u,TRACK_OVAL.d,TRACK_OVAL.s,TRACK_OVAL.R]),
  uLtTrack:Object.freeze([TRACK_OVAL.width,TRACK_OVAL.laneWidth,TRACK_OVAL.lineWidth,TRACK_OVAL.KA]),
  uLtCorridor:Object.freeze([W_CORRIDOR.u0,W_CORRIDOR.u1,W_CORRIDOR.d0,W_CORRIDOR.d1]),
  uLtApron:Object.freeze([10,.94,TRACK_OVAL.KA+5,1]),
  uLtPitch:Object.freeze([PITCH.halfLength,PITCH.halfWidth,PITCH.band,OUTER_CLS]),
});
export function toField(x,z) { return {u:c*(x-FIELD.x)-s*(z-FIELD.z),d:s*(x-FIELD.x)+c*(z-FIELD.z)}; }
export function toWorld(u,d) { return {x:FIELD.x+c*u+s*d,z:FIELD.z-s*u+c*d}; }
export function sdTrack(u,d,oval=TRACK_OVAL) { return Math.hypot(Math.max(Math.abs(u-oval.u)-oval.s,0),d-oval.d)-oval.R; }
export function sdCorridor(u,d,straight=false) {
  const b=W_CORRIDOR,u0=straight?TRACK_OVAL.u-TRACK_OVAL.s:b.u0,u1=straight?TRACK_OVAL.u+TRACK_OVAL.s:b.u1;
  const x=Math.abs(u-(u0+u1)/2)-(u1-u0)/2+b.r,y=Math.abs(d-(b.d0+b.d1)/2)-(b.d1-b.d0)/2+b.r;
  return Math.hypot(Math.max(x,0),Math.max(y,0))+Math.min(Math.max(x,y),0)-b.r;
}
export function inStadiumSite(x,z) {
  let inside=false;
  for(let i=0,j=STADIUM_SITE.length-1;i<STADIUM_SITE.length;j=i++) {
    const a=STADIUM_SITE[i],b=STADIUM_SITE[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
// CPU mirror of the shader's hard classes; AA/lighting are pixel-dependent.
// stripe is the alternating pitch band (null means mowing stripes disabled).
export function classifyStadium(u,d,{rasterCls=10,apronCls=10,straightCorridor=false,on=true}={}) {
  const o=TRACK_OVAL,sd=sdTrack(u,d),active=on&&sd-o.width<=o.KA+5&&[10,12,OUTER_CLS,3].includes(rasterCls);
  if(!active)return {cls:rasterCls,line:0,stripe:null,apron:false};
  let cls=sd<0?10:sd<=o.width||sdCorridor(u,d,straightCorridor)<=0?12:sd<=o.width+o.KA?apronCls:OUTER_CLS;
  const apron=cls===apronCls&&sd>o.width&&sd<=o.width+o.KA&&sdCorridor(u,d,straightCorridor)>0;
  const k=Math.max(0,Math.min(6,Math.round(sd/o.laneWidth)));
  const line=Number(sd>=-o.lineWidth&&sd<=o.width+o.lineWidth&&Math.abs(sd-k*o.laneWidth)<=o.lineWidth/2+1e-10);
  const stripe=sd<0&&Math.abs(u)<=PITCH.halfLength&&Math.abs(d)<=PITCH.halfWidth?Math.floor((u+PITCH.halfLength)/PITCH.band)%2:null;
  return {cls,line,stripe,apron};
}

// Coordinates are metres in the release. The eye and target each have two keyframes.
export const fps = 30;
export const cuts = [0,5.41,9.73,11.72,19.40,24.63,28.22,34.70,42.20,44.68,50.70,53.20,61.52,65.72,73.80];
export const frames = cuts.map(s=>Math.round(s*fps));
export const horns = [0,17.30,53.15];
const db = [
  // Across the navigable Cấm to the four dockside cranes on the Hoàng Diệu quay.
  [17.60,'dusk',[241,-949],[101,11,-1050],[106,13,-1050],[290,1,-950],[295,1,-950],52],
  [8.1,'day',[-581,25],[-584.95,3.57,28.48],[-584.65,3.54,28.18],[-581.36,3.07,25.41],[-581.48,3.13,25.43],46],
  [9.15,'day',[-360.82,177.88],[-357.91,3.65,173.88],[-358.29,3.61,173.92],[-360.82,2.93,177.88],[-360.82,2.93,177.88],40],
  [9.8,'day',[150,-985],[152.94,3.55,-981.03],[152.58,3.48,-981.33],[150,3.13,-985],[149.92,3.14,-985.12],45],
  [9.8,'class',[-237,254],[.24,1.78,7.17],[.26,1.73,6.74],[2.31,1.05,6.41],[2.28,1.08,6.64],70],
  [16.95,'late',[-24,-1004],[-25.18,3.58,-1005.2],[-25.18,3.58,-1001.62],[-24.64,3.01,-1009.65],[-24.64,3.01,-1006.07],42],
  [17.30,'memory',[-24,-1005],[-28.03,3.65,-1005.55],[-27.81,3.62,-1005.51],[-24.18,3.17,-1005.22],[-24.18,3.18,-1005.20],47],
  [18.85,'cold',[-24,-1010],[-34.2,2.92,-1040.6],[-32.6,2.74,-1040.1],[-31.65,1.90,-1046.15],[-30.22,1.90,-1044.66],51],
  [18.74,'cold',[-24,-1005],[-28.3,3.37,-1006.5],[-27.65,3.38,-1006.3],[-24.75,3.13,-1007.5],[-24.75,3.22,-1007.5],42],
  [18.73,'breath',[-24,-1005],[-27.9,3.68,-1010.55],[-25.81,3.61,-1008.58],[-24.8,3.17,-1007.4],[-24.8,3.43,-1007.4],39],
  [18.78,'breath',[-24,-1005],[-26.68,2.70,-1009.47],[-26.48,2.71,-1009.28],[-24.8,3.43,-1007.4],[-24.8,3.45,-1007.4],41],
  [18.82,'harbour',[-30,-1010],[-125,18,-1036],[-270,101,-1051],[-3,20,-1071],[24,6,-1062],61],
  [18.23,'return',[-24,-1009],[-29.55,3.90,-1027.85],[-27.55,3.78,-1021.40],[-25.90,1.76,-1019.2],[-23.90,1.85,-1012.9],70],
  [5.98,'dawn',[-24,-1006],[-31.60,3.27,-1005.50],[-29.30,2.92,-1005.40],[-26.42,2.70,-1008.06],[-26.78,2.70,-1007.68],50],
];
export const beats = db.map(([hour,grade,anchor,eye0,eye1,look0,look1,fov],i)=>({
  number:i+1, id:'f'+String(i+1).padStart(2,'0'), start:frames[i],end:frames[i+1],
  hour,grade,anchor,eye0,eye1,look0,look1,fov,
}));
// Keep reactions in place when a horn arrives just before the following cut.
export function shakeAt(t, hits=horns) {
  let x=0,y=0,roll=0;
  for (const hit of hits) {
    const d=t-hit;
    if (d<0 || d>.56) continue;
    const a=(hit===17.3||hit===21.7?.035:.075)*Math.exp(-d*8);
    x+=a*Math.cos(44*d); y+=a*.46*Math.sin(62*d+.6); roll+=a*.08*Math.cos(50*d);
  }
  return {x,y,roll};
}
export function poseAt(shot,frame) {
  const u=Math.max(0,Math.min(1,(frame-shot.start)/(shot.end-shot.start-1)));
  const f=u*u*(3-2*u), mix=(a,b,e)=>a.map((v,i)=>v+(b[i]-v)*e);
  const eye=mix(shot.eye0,shot.eye1,f), look=mix(shot.look0,shot.look1,f);
  const {x,y,roll}=shakeAt(frame/fps,shot.horns);
  eye[0]+=x; eye[1]+=y;
  return {eye,look,fov:shot.fov,roll};
}
export const gradeFilter = {
  day:'eq=contrast=1.025:saturation=1.03',class:'eq=gamma=1.015:saturation=0.98',
  dusk:'colorbalance=rs=.018:bs=.012:rm=.025:bm=-.02,eq=gamma=1.13:saturation=1.06',
  late:'colorbalance=rm=.025:bm=-.025,eq=saturation=1.07',
  memory:'colorchannelmixer=.82:.19:.06:0:.14:.76:.075:0:.12:.24:.57,eq=gamma=1.04,vignette=PI/7',
  cold:'eq=gamma=1.21:saturation=.89,colorbalance=bs=.024:bm=.035:rm=-.012',
  breath:'eq=gamma=1.38:brightness=.012:contrast=1.015:saturation=.97,colorbalance=bs=.025:bm=.022',
  harbour:'eq=gamma=1.19:saturation=1.05,colorbalance=bs=.023:bm=.025',
  return:'eq=gamma=1.16:saturation=.98,colorbalance=bs=.018:rm=.012:bm=.018',
  dawn:'eq=gamma=1.10:saturation=.87,colorbalance=rs=.022:rm=.090:gm=-.025:bm=.085:rh=.08:gh=-.035:bh=.11',
};

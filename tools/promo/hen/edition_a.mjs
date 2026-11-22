// Camera marks in metres in the live city. Times for the numbered cuts come from the delivered timeline.
import {beats as firstFilm, fps, poseAt as interpolate, gradeFilter as firstGrade} from './episode.mjs';
import {FISH_STALLS,stallPoint} from '../../../js/lm/fish_stall_site.js';
export {fps};
export const pictureSeconds=120.5, fadeStart=119.5;
const pier=[-24,-1008], quay=[150,-985], bridge=[-44,-1046.57];
const castAtPier=['hen','mother'], neighbours=['kidA','kidB','kidC'];
const bridgeY=19.64;
const M=(key,anchor,hour,grade,eye0,look0,fov,eye1=eye0,look1=look0)=>({key,anchor,hour,grade,eye0,look0,fov,eye1,look1});
const old=(key,n)=>({...firstFilm[n-1],key});
const stand=FISH_STALLS[0];
const atStand=(u,y,v)=>{const p=stallPoint(stand,u,v);return [p.x,y,p.z];};
const marks=[
  M('1',[153,-1120],20.25,'night',[4,37,-1210],[320,18,-1108],54,[12,38,-1207],[330,19,-1106]),
  M('2',[stand.x,stand.z],8.25,'morning',atStand(-.70,3.56,1.85),atStand(-.105,2.96,-.18),46,
    atStand(-.67,3.54,1.75),atStand(-.11,2.965,-.18)),
  old('3',3),
  M('4',quay,10.0,'day',[152.72,3.61,-980.56],[149.70,3.01,-985.3],50,[152.24,3.55,-981.08],[149.78,3.08,-985.23]),
  M('5',pier,12.2,'noon',[-30.0,3.12,-999.5],[-26.66,2.63,-1001.55],39,[-29.83,3.04,-999.85],[-26.66,2.65,-1001.55]),
  M('6',[146,-984],16.0,'day',[150.65,3.81,-974.8],[146.82,2.60,-983.87],47,[149.4,3.76,-973.3],[146.25,2.61,-983.34]),
  M('7',pier,17.72,'gold',[-30.24,4.31,-1004.50],[-24.35,2.83,-1008.91],44,[-29.94,4.20,-1004.67],[-24.35,2.85,-1008.91]),
  M('7b',pier,17.72,'gold',[-22.37,3.59,-1013.30],[-24.35,3.07,-1009.34],37,[-22.52,3.55,-1013.16],[-24.35,3.07,-1009.34]),
  M('7c',[234,-1130],17.72,'gold',[286,27,-1221],[-135,10,-1055],49),
  M('8',[17,-1106],20.60,'cold',[4.0,3.80,-1108.20],[14.70,1.40,-1106.25],39,[6.3,3.80,-1108.70],[17.00,1.40,-1106.75]),
  M('9',bridge,18.82,'cold',[-45.88,21.7,-1042.54],[-43.65,20.90,-1046.6],44,[-45.27,21.65,-1042.98],[-43.65,20.90,-1046.6]),
  M('10',bridge,18.82,'breath',[-43.61,21.36,-1049.58],[-43.70,20.84,-1046.57],38,[-43.63,21.22,-1047.95],[-43.70,20.97,-1046.52]),
  M('11',bridge,18.82,'breath',[-43.65,20.66,-1048.65],[-43.66,21.00,-1046.58],40,[-43.61,20.68,-1048.56],[-43.66,21.01,-1046.57]),
  M('12',[-252,-1084],20.8,'night',[-670,166,-1085],[-340,-40,-1109],76,[-622,271,-1092],[-292,-54,-1109]),
  M('13',pier,8.13,'morning',[-29.68,3.00,-998.44],[-26.77,2.40,-1001.16],36,[-29.25,2.91,-998.78],[-26.72,2.43,-1001.15]),
  M('13b',pier,8.13,'morning',[-27.23,3.18,-997.20],[-26.42,2.54,-1001.65],46,[-27.35,3.24,-997.43],[-25.78,2.67,-1005.42]),
  // Push along one bearing through the two pier marks. The downstream hulls stay on their bearings.
  M('14',pier,17.92,'gold',[-35.80,3.78,-1004.03],[-23.60,2.91,-1008.79],38,
    [-35.25,3.70,-1004.25],[-23.60,2.87,-1008.79]),
  M('14b',pier,18.13,'afterglow',[-14.12,2.76,-999.86],[-159,1.48,-1148],14.5),
  M('15',pier,18.13,'afterglow',[-17.99,3.17,-1009.46],[-24.14,2.49,-1009.46],25.5,
    [-18.10,3.15,-1009.46],[-24.14,2.48,-1009.46]),
  M('15b',pier,18.13,'afterglow',[-44.80,4.55,-1000.70],[-23.20,2.87,-1009.15],37),
];
const casts={
  '2':['vendor'],'3':['girl','boy'],'4':['caller','worker','worker2'],'5':['elder'],'6':['hen',...neighbours],
  '7':castAtPier,'7b':castAtPier,'8':neighbours,'9':['hen'],'10':['hen'],'11':['hen'],'13':['hen','elder'],
  '13b':['hen','elder','mother'],'14':castAtPier,'14b':castAtPier,'15':castAtPier,'15b':castAtPier,
};
const clips={'6':'walk','7':'breath','7b':'breath','9':'nervous','10':'breath','11':'shout','13':'sit','13b':'sit',
  '14':'walk','14b':'breath','15':'breath','15b':'breath'};
export function makeCut(timeline){
  const times=new Map(timeline.beats.map(({desc,t})=>[desc.split(' ')[0],t]));
  const vo=new Map(timeline.vo);
  if(timeline.picture_end!==pictureSeconds || times.get('16')!==pictureSeconds || vo.get('SHOUT')!==72)throw Error('Unrecognised approved timeline');
  times.set('7b',vo.get('l07b'));times.set('14b',110);times.set('15b',fadeStart-3);
  return marks.map((mark,i)=>{
    const start=Math.round(times.get(mark.key)*fps),end=Math.round(times.get(marks[i+1]?.key??'16')*fps);
    if(!Number.isInteger(start)||end<=start||i===0&&start!==0)throw Error('Unresolved cut '+mark.key);
    return {...mark,number:i+1,id:'f'+String(i+1).padStart(2,'0'),start,end,cast:casts[mark.key]??[],clip:clips[mark.key],
      horns:[0,21.7,times.get('12')],sampleFrame:start+Math.floor((end-start)*({'4':.78,'10':.84,'11':.23,'13b':.60,'15':.86,'15b':.36}[mark.key]??.52))};
  });
}
// Hold the locked composition through blue hour, then let the existing final-second fade take it out.
export const plateHour=18.43;
export function hourAt(shot,frame){
  if(shot.key!=='15b')return shot.hour;
  const t=Math.max(0,Math.min(1,(frame-shot.start)/(fadeStart*fps-shot.start-1)));
  return shot.hour+(plateHour-shot.hour)*t*t*(3-2*t);
}
export const poseAt=interpolate;
export const gradeFilter={...firstGrade,
  cold:'colorbalance=rs=-.035:bs=.052:rm=-.052:gm=.006:bm=.090:rh=-.025:bh=.035,eq=gamma=1.26:saturation=.92',
  night:'eq=gamma=1.45:contrast=1.05:saturation=1.10,colorbalance=rs=-.018:bs=.043:bm=.043:rh=.045:gh=.018',
  noon:'eq=contrast=1.065:saturation=1.06,colorbalance=rh=.017:bh=-.025',
  gold:'colorbalance=rs=.014:bs=-.018:rm=.090:gm=.024:bm=-.075:rh=.085:gh=.040:bh=-.05,eq=gamma=1.08:saturation=1.04',
  afterglow:'colorbalance=rm=.060:gm=.017:bm=-.015:rh=.065:gh=.023,eq=gamma=1.16:saturation=1.03',
  morning:'colorbalance=rm=.026:bm=-.018:rh=.023,eq=gamma=1.035:saturation=1.03',
};
export const railMark={x:-43.74,z:-1046.57,y:bridgeY+.02,railX:-43.16,railY:bridgeY+1.45};

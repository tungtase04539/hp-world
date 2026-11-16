import { BENCHES } from './benches.js';
import {flightAt} from './shuttle_flight.js';
export const DRINKS=Object.freeze([
  {id:'brown',vi:'Cà phê nâu đá',en:'Iced milk coffee',price:18000},
  {id:'milk',vi:'Bạc xỉu',en:'Milky coffee',price:20000},
  {id:'tea',vi:'Trà đá',en:'Iced tea',price:3000},
  {id:'lemon',vi:'Nước chanh',en:'Lemonade',price:12000},
]);
const PLACES={opera:'vườn hoa Nhà hát',buudien:'Bưu điện',tambac:'Tam Bạc',chosat:'chợ Sắt',ga:'Ga Hải Phòng',lachtray:'Lạch Tray',chuahang:'chùa Hàng',nhatho:'Nhà thờ lớn'};
export const LIFE_POINTS=Object.freeze([
  ...BENCHES.filter(b=>b.kind==='tea').map(b=>({id:b.id,kind:'cafe',x:b.x,z:b.z,vi:'Cà phê vỉa hè · '+PLACES[b.place],en:'Sidewalk café · '+PLACES[b.place]})),
  {id:'chess-opera',kind:'chess',x:-23.49,z:107.5,vi:'Cờ tướng · vườn hoa',en:'Xiangqi · flower garden'},
  {id:'chess-lake',kind:'chess',x:-933,z:345,vi:'Cờ tướng · Tam Bạc',en:'Xiangqi · Tam Bạc'},
  {id:'exercise-lake',kind:'exercise',x:-907,z:339,vi:'Thể dục sáng · Tam Bạc',en:'Morning exercise · Tam Bạc'},
  {id:'exercise-opera',kind:'exercise',x:-15,z:111,vi:'Thể dục sáng · vườn hoa',en:'Morning exercise · flower garden'},
  {id:'shuttle-opera',kind:'shuttle',x:-9,z:102,vi:'Đá cầu · vườn hoa',en:'Shuttlecock · flower garden'},
]);
// Outside the rendered LAKE_POLY promenade, in order around both banks.
export const LAP_POINTS=[[-907,339],[-859,329],[-638,284],[-400,237],[-373,218],[-385,160],[-638,208],[-900,262],[-1050,290],[-1176,284],[-1197,310],[-1197,360],[-1173,377],[-1030,365],[-907,339]].map(([x,z])=>({x,z}));
export const morning=hour=>Number.isFinite(hour)&&hour>=5&&hour<7;
export const near=(a,b,r=6)=>!!a&&!!b&&Math.hypot(a.x-b.x,a.z-b.z)<=r;
export const beatScore=(now,start,period=1000)=>{const p=((now-start)%period+period)%period;return Math.min(p,period-p)<=180;};
// An authoritative launch snapshot is sufficient to reproduce this short ballistic arc.
export function shuttleAt(flight,now,players=2) {
  const a=flight.from*2*Math.PI/players,b=flight.to*2*Math.PI/players;
  const p=flightAt({from:{x:2*Math.cos(a),y:.5,z:2*Math.sin(a)},to:{x:2*Math.cos(b),y:.5,z:2*Math.sin(b)},T:1600},now-flight.at);
  return {x:p.x,y:p.y,z:p.z,due:flight.at+1600};
}

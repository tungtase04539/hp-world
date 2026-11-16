import {FREE_SOLO} from './shuttle_levels.js';
export const starsOf=bits=>(bits&1)+((bits>>1)&1)+((bits>>2)&1);
export const unionBits=(stored,earned)=>(stored|earned)&7;
export function assistBits(bits,assist) {if(!assist||starsOf(bits)<=2)return bits&7;return bits&~(bits&4?4:bits&2?2:1);}
export function starBits(id,s,assist=false) {
 if(s.incomplete===true||id==='free')return 0;
 let b=s.passed?1:0;
 const table={1:[s.perfect>=3,s.misses===0],2:[s.bestStreak>=6,s.bestStreak>=10],3:[s.misses<=1,s.outsidePerfect>=4],
  4:[s.bestPairStreak>=4,s.goodPairs>=6],5:[s.heel>=5,s.heelPerfect>=3&&s.misses===0],6:[s.accurate>=12,s.bestStreak>=16],
  7:[s.targetAttempts>0&&s.correctTargets*100>=s.targetAttempts*90,s.bestStreak>=20&&s.perfect>=10],8:[s.beats>0&&s.onBeat*100>=s.beats*85,s.bestStreak>=24&&s.misses===0],
  9:[s.margin>=3,s.smashPoints>=2],10:[s.teamPoints>=4,s.neverTrailed===true]};
 const conditions=table[id]||[];if(conditions[0])b|=2;if(conditions[1])b|=4;return assistBits(b,assist);
}
export function freePoints(kind,grade,streak) {
 const p=FREE_SOLO.points,m=Math.min(20,10+Math.floor(streak/10));
 return Math.round(p.base*(p.kind[kind]||1)*(p.grade[grade]||0)*m/10);
}
export function resultAnalysis(s) {
 const causes=[['early',s.early],['late',s.late],['wrongTarget',s.wrongTargets],['pigeon',s.pigeonMisses]].sort((a,b)=>(b[1]||0)-(a[1]||0));
 const cause=causes[0][1]?causes[0][0]:'late';
 const lines={early:{line:{vi:'Bạn thường đá sớm.',en:'You often kick early.'},tip:{vi:'Chờ vòng chạm viền rồi đá.',en:'Wait until the rings meet.'}},late:{line:{vi:'Cầu rơi trước khi bạn đá.',en:'The shuttle falls before your kick.'},tip:{vi:'Đá khi vòng vừa chạm viền.',en:'Kick as the rings meet.'}},wrongTarget:{line:{vi:'Có đường chuyền nhầm người.',en:'Some passes went to the wrong player.'},tip:{vi:'Nhìn vòng chân người được gọi.',en:'Watch the called player’s foot ring.'}},pigeon:{line:{vi:'Bồ câu chắn đường chuyền.',en:'Pigeons blocked the pass.'},tip:{vi:'Tâng cao hoặc đổi người nhận.',en:'Lift high or choose another player.'}}};
 return {cause,line:lines[cause].line.vi,tip:lines[cause].tip.vi,lineEn:lines[cause].line.en,tipEn:lines[cause].tip.en};
}

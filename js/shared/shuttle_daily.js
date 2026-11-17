import {createRun,registerSimMode} from './shuttle_sim.js';
import {createNetRun} from './shuttle_net.js';
import {vnDay} from './talent/core.js';
export {vnDay};
export function fnv1a32(value) {let h=2166136261;for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619);return h>>>0;}
export const DAILY_TEMPLATES=Object.freeze([
 {level:1,config:{goal:25},test:r=>r.touches>=25&&r.perfect>=5},
 {level:5,config:{goal:15},test:r=>r.bestStreak>=15&&r.heel>=3},
 {level:4,config:{goal:6},test:r=>r.bestPairStreak>=6},
 {level:3,config:{goal:15,kind:'inside',windMaxMm:1800},test:r=>r.touches>=15},
 {level:8,config:{goal:20,bpmStart:110},test:r=>r.beats>=20&&r.onBeat*100>=r.beats*80},
 {level:7,config:{goal:20},test:r=>r.bestStreak>=20&&r.wrongTargets===0},
 {level:3,config:{goal:12,kind:'outside'},test:r=>r.outside>=12},
 {level:'free',config:{lives:1},test:r=>r.points>=100},
 {level:1,config:{goal:10,kindSequence:['inside','outside']},test:r=>r.touches>=10},
 {level:8,config:{goal:15,bpmStart:90,pigeonEvery:3},test:r=>r.bestStreak>=15&&r.pigeonMisses===0},
 {level:8,config:{goal:24,bpmStart:90,bpmEnd:130},test:r=>r.beats>=24&&r.onBeat*100>=r.beats*70},
 {level:9,config:{goal:3},test:r=>r.score[0]>=3&&r.score[0]>r.score[1]}
].map(t=>Object.freeze({...t,config:Object.freeze(t.config)})));
export function dailyFor(day) {
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||Number.isNaN(Date.parse(day)))throw Error('bad_day');
 const seed=fnv1a32('shuttle-daily:'+day);return {day,template:seed%12,seed};
}
export function createDailyRun(_level,opts={}) {
 if(opts.assist)throw Error('assist_not_allowed');
 const template=(Number(opts.seed)>>>0)%12,t=DAILY_TEMPLATES[template];
 const run=template===11?createNetRun(9,{...opts,...t.config}):createRun(t.level,{...opts,unlockedKinds:['inside','outside','thigh','heel'],config:t.config});
 function result(){const r=run.result();return {...r,level:'daily',template,passed:!r.incomplete&&t.test(r),best:template===7?r.points:template===11?r.score[0]:r.touches,bits:0,stars:0};}
 return {...run,result,tick:ms=>{run.tick(ms);return result();},finish:ms=>{run.finish(ms);return result();}};
}
export function installDailySim() {return registerSimMode('daily',createDailyRun);}

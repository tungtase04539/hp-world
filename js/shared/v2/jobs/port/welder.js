import { freezeData } from '../../econ.js';
import { definePlugin, scoreLog } from '../../jobs_api.js';
import { PORT_DESIGN } from './design.js';
import { portRandom, validatePortEvents, qualityFromBeats } from './common.js';
import { replayWeld,weldPoint } from './weld_physics.js';
const F=freezeData,D=PORT_DESIGN,W=D.tuning.weld;
const fail=(...flags)=>F({quality:.8,valid:false,flags});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ranks=['hoc_viec','tho','tho_ca','chu'];
function make(seed,rank,ctx={}){
 const role=ctx.role??'tho_chinh';
 if(!ranks.includes(rank)||!['tho_chinh','tho_phu'].includes(role))throw TypeError('invalid_rank_role');
 const row=(Array.isArray(ctx.jobsTable)?ctx.jobsTable:ctx.jobsTable?.rows)?.find(r=>r.id==='tho_han');
 if(!row||!row.shiftMinutes?.every(Number.isFinite))throw TypeError('jobs_table_required');
 if(!ctx.jobsTable?.validation)throw TypeError('jobs_validation_required');
 const rand=portRandom(seed),standardS=row.shiftMinutes[0]*60;
 const count=rank==='tho_ca'||rank==='chu'?2+Math.floor(rand()*(W.design.seamCounts[1]-1)):W.design.seamCounts[0]+Math.floor(rand()*W.design.seamCounts[1]);
 const seams=Array.from({length:count},(_,i)=>{
  const kind=rank==='tho_ca'||rank==='chu'?(i%2?'pipe':'overhead'):'flat';
  return {id:'seam_'+i,kind,lengthCm:kind==='pipe'?Math.PI*30:150,radiusCm:kind==='pipe'?15:0,slagTaps:W.design.slagTaps[0]+Math.floor(rand()*(W.design.slagTaps[1]-W.design.slagTaps[0]+1))};
 });
 for(const [i,s]of seams.entries()){
  s.mode=s.kind;
  const n=s.kind==='pipe'?Math.ceil(s.lengthCm/(W.design.resultSegmentM*100)):1;
  s.pointsM=Array.from({length:n+1},(_,j)=>weldPoint({seams},i,s.lengthCm*j/n));
 }
 const sampleS=D.tuning.recorder.sampleMinMs/1000;
 const derived=seams.reduce((n,s)=>n+(rank==='hoc_viec'?0:s.lengthCm/100/W.targetSpeedMs+6+s.slagTaps*sampleS)+2*s.lengthCm/(W.design.resultSegmentM*100)*sampleS,0);
 const minimumMs=Math.ceil(Math.max(derived,standardS*D.tuning.scoring.minimumStandardTimeFraction))*1000;
 const rhythmPeriodMs=W.design.resultSegmentM/W.targetSpeedMs*1000;
 const rhythm=role==='tho_phu'?Array.from({length:Math.floor(minimumMs/rhythmPeriodMs)-1},(_,i)=>({id:'beat_'+i,targetMs:(i+1)*rhythmPeriodMs,peakAtMs:(i+1)*rhythmPeriodMs,seamId:seams[Math.min(seams.length-1,Math.floor((i+1)*rhythmPeriodMs/minimumMs*seams.length))].id})):[];
 const rhythmWindowMs=150; // D5 weld_pair: ±150 ms, not an added tolerance.
 const controls=role==='tho_phu'?{keys:[],axes:[],taps:{steady:rhythm.map(b=>b.id),finish:['inspect']}}:
 {keys:['arc','grind','brush','rotate_l','rotate_r'],axes:[],pointer:{c:'torch',hold:'arc',bounds:[-10,-50,160,50]},taps:{action:['grind_done','brush_done','cool','slag','inspect']}};
 const cues=role==='tho_phu'?rhythm.map(b=>({atMs:b.targetMs-2*rhythmWindowMs,c:'steady',id:b.id})):[];
 const source={scenario:ctx.scenario??{},weather:ctx.weather??{},gameHour:ctx.gameHour??12,anchor:ctx.anchor??{},helper:role==='tho_chinh'?(ctx.helper??null):null};
 let steadyWindows=null;
 if(role==='tho_chinh'&&source.helper){
  const other=source.helper;
  if(other.task?.role!=='tho_phu'||other.task.seed!==seed||!scoreLog(ctx.jobsTable,welderPlugin,other.events,other.task).valid)throw TypeError('unverified_helper');
  const hits=replayWeld(other.events,other.task).helperHits;
  steadyWindows=[[0,other.task.rhythm[0]?.targetMs??minimumMs]];
  for(const hit of hits)if(hit.perfect){const i=other.task.rhythm.findIndex(b=>b.id===hit.id);steadyWindows.push([hit.atMs,other.task.rhythm[i+1]?.targetMs+rhythmWindowMs||row.shiftMinutes[1]*60000]);}
 }
 return F({version:1,kind:'port_task',jobId:'tho_han',role,seed,rank,mechanicRank:rank==='chu'?'tho_ca':rank,
 validation:{...ctx.jobsTable.validation},durationMs:row.shiftMinutes[1]*60000,minimumMs,shiftMinutes:[...row.shiftMinutes],controls,cues,rhythm,rhythmWindowMs,rhythmPeriodMs,
 seams:role==='tho_phu'?[]:seams,seamIds:seams.map(s=>s.id),
 rustPatches:role==='tho_phu'?[]:seams.map(s=>({id:'rust_'+s.id,seamId:s.id,fromCm:0,toCm:s.lengthCm})),
 slag:role==='tho_phu'?[]:seams.map(s=>({id:'slag_'+s.id,seamId:s.id,taps:s.slagTaps})),
 pipe:{seamIds:seams.filter(s=>s.kind==='pipe').map(s=>s.id),diameterM:.3},source,steadyWindows,npc:role==='tho_chinh'&&!source.helper?'plate_steady':null});
}
export const makeWelderRoleTask=Object.freeze((seed,role,ctx={})=>make(seed,ctx.rank??'tho', {...ctx,role}));
export const weldCues=Object.freeze(({task,events=[]})=>{
 const cues=[...task.cues];
 for(const e of events){const p=e.payload;
  if(e.kind==='ku'&&['grind','brush'].includes(p.c))cues.push({atMs:e.atMs,c:'action',id:p.c+'_done'});
  if(e.kind!=='tap'||p.c!=='action')continue;
  if(p.id==='grind_done')cues.push({atMs:e.atMs,c:'brush'},{atMs:e.atMs,c:'torch'});
  if(p.id==='brush_done')for(const c of ['arc','torch','rotate_l','rotate_r'])cues.push({atMs:e.atMs,c});
  if(p.id==='cool')cues.push({atMs:e.atMs+6000,c:'action',id:'slag'});
  if(p.id==='slag')cues.push({atMs:e.atMs,c:'action',id:'inspect'});
  if(p.id==='inspect')cues.push({atMs:e.atMs,c:'grind'},{atMs:e.atMs,c:'torch'});
 }
 return F(cues);
});
function score(events,task){
 if(task?.kind==='ca_tau_round')return fail('group_round_task');
 try{
  const canonical=make(task.seed,task.rank,{...task.source,role:task.role,jobsTable:{rows:[{id:'tho_han',shiftMinutes:task.shiftMinutes}],validation:task.validation}});
  if(!same(canonical,task))return fail('task_substitution');
 }catch{return fail('invalid_task');}
 const validation=validatePortEvents(events,task,{cueProvider:weldCues,expectedTask:{jobId:'tho_han',kind:'port_task',role:task.role}});
 if(!validation.valid)return fail(...validation.flags);
 if(!events.length)return fail('incomplete');
 if(events.at(-1).atMs>task.durationMs)return fail('late_finish');
 let state;try{state=replayWeld(events,task);}catch{return fail('invalid_replay');}
 const flags=[...state.flags];if(state.phase!=='done')flags.push('incomplete');
 if(events.at(-1).atMs<task.minimumMs)flags.push('too_short');
 let result;
 if(task.role==='tho_phu'){
  if(state.helperHits.length!==task.rhythm.length)flags.push('incomplete');
  const grades=D.tuning.scoring.grades;
  result={quality:state.helperHits.length?state.helperHits.reduce((n,b)=>n+(b.perfect?grades.perfect:grades.miss),0)/state.helperHits.length:.8,valid:true,flags:[]};
 }else result=qualityFromBeats(state.beats,{jobId:'tho_han'});
 flags.push(...result.flags);
 return F({quality:result.quality,valid:result.valid&&flags.length===0,flags:[...new Set(flags)]});
}
export const welderPlugin=definePlugin({id:'tho_han',group:'port',roles:['tho_chinh','tho_phu'],
 makeTask:Object.freeze(make),makeRoleTask:makeWelderRoleTask,score:Object.freeze(score),
 minDurationS:Object.freeze(task=>task.minimumMs/1000)});

import {freezeData,ruleFunction,ruleError} from '../econ.js';
import {validateSoEntry} from '../so.js';
const time=n=>Number.isSafeInteger(n)&&n>=0;
const uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
/** Separate authority evidence survives G0 entry normalization. Aliases are never mission proof. */
export const soRewards = ruleFunction((progress,bundle,catalog)=>{
 const policy=catalog?.pages?.rewards,entries=bundle?.entries,ev=bundle?.evidence;
 if(!policy||policy.format!=='so16.rewards/1'||!entries||!ev?.fishMaxG||!ev?.missions||progress?.overall?.total!==281)return ruleError('invalid_so_rewards');
 const confirmed=id=>Object.hasOwn(catalog.byId,id)&&Object.hasOwn(entries,id)&&validateSoEntry(entries[id])===true&&entries[id].state==='confirmed';
 const rows=catalog.rows.filter(r=>confirmed(r.id)),keys=rs=>new Set(rs.map(r=>r.progressKey||r.id)).size;
 const missionIds=Object.entries(ev.missions).filter(([id,e])=>confirmed(id)&&catalog.byId[id].kind==='mission'&&e&&uuid(e.photoId)&&time(e.confirmedAtMs)&&Number.isFinite(e.hour)&&e.hour>=0&&e.hour<24&&catalog.pages.layout.rules.api.weatherStates.includes(e.weather?.state)&&Number.isFinite(e.weather.precipitation)&&e.weather.precipitation>=0&&e.weather.precipitation<=1).map(([id])=>id);
 const metrics={activeLandmarks:keys(rows.filter(r=>r.page==='landmarks'&&r.countsTowardProgress!==false&&catalog.places[r.id]?.waiting===false)),buildings:keys(rows.filter(r=>r.page==='cong_trinh')),flowers:keys(rows.filter(r=>/^so\.rare\.flower_[0-9]$/.test(r.id))),missions:new Set(missionIds.map(id=>catalog.byId[id].progressKey)).size,nightMissions:new Set(missionIds.filter(id=>ev.missions[id].hour>=18||ev.missions[id].hour<6).map(id=>catalog.byId[id].progressKey)).size,weightedCatches:Object.entries(ev.fishMaxG).filter(([id,w])=>confirmed(id)&&catalog.byId[id].page==='ca'&&Number.isSafeInteger(w)&&w>0).length};
 const frames=new Set(policy.freeFrames),titles=new Set(rows.filter(r=>r.legacySource==='titles').map(r=>r.legacyId));
 for(const rule of policy.rules){if(!Object.hasOwn(metrics,rule.metric)||!Number.isSafeInteger(rule.threshold)||rule.threshold<1)return ruleError('invalid_so_rewards');if(metrics[rule.metric]>=rule.threshold){if(rule.type==='frame'&&Object.hasOwn(catalog.pages.frames.frames,rule.id))frames.add(rule.id);else if(rule.type==='title')titles.add(rule.id);}}
 const prints=policy.prints.filter(p=>confirmed(p.entryId)).map(p=>structuredClone(p)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return freezeData({frames:[...frames].sort(),prints,titles:[...titles].sort()});
});

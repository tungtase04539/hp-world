// TALENT v1: shared deterministic rules; no fixture or authority imports.
export const API_VERSION=1, CATALOG_VERSION='talent-1';
export const BRANCHES=Object.freeze(['trade','drive','craft','social','river','heritage','sport','arts']);
export const threshold=l=>100*l+10*l*(l-1);
export function levelFor(xp){let l=0;while(l<20&&xp>=threshold(l+1))l++;return l;}
export const vnDay=ms=>new Date(ms+7*3600000).toISOString().slice(0,10);
export const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
export function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
export function validateCatalog(nodes){
 if(!Array.isArray(nodes)||nodes.length!==40)throw Error('service_unavailable');
 const ids=new Set(nodes.map(n=>n.id));
 for(const b of BRANCHES)for(let t=1;t<=5;t++){
  const n=nodes.find(n=>n.id===`${b}.t${t}`);
  if(!n||ids.size!==40||n.branchId!==b||n.tier!==t||n.cost!==[1,2,2,2,3][t-1]||n.minLevel!==[1,3,5,8,10][t-1]||!Array.isArray(n.requires)||!Array.isArray(n.effects))throw Error('service_unavailable');
 }
 return nodes;
}
export const STORY_BRANCHES={'story.1.3.claimed':['trade','social'],'story.2.3.claimed':['drive','river'],'story.3.3.claimed':['heritage'],'story.4.3.claimed':['craft'],'story.5.3.claimed':['sport','arts']};
export function unlocked(milestones){return BRANCHES.filter(b=>milestones.includes('talent.trial.chosen:'+b)||Object.entries(STORY_BRANCHES).some(([m,bs])=>milestones.includes(m)&&bs.includes(b)));}
export function validateAllocation(nodes,owned,snapshot){
 if(!Array.isArray(owned)||owned.length>40||new Set(owned).size!==owned.length)throw Error('bad_payload');
 let spent=0;
 for(const id of owned){const n=nodes.find(n=>n.id===id);if(!n)throw Error('bad_payload');
  if(!snapshot.unlockedBranches.includes(n.branchId)||n.tier>1&&!snapshot.milestones.includes(`story.${[0,2,3,4,6][n.tier-1]}.3.claimed`))throw Error('story_required');
  if(snapshot.level<n.minLevel||n.requires.some(r=>!owned.includes(r)))throw Error('not_eligible');spent+=n.cost;
 }
 if(spent>snapshot.earnedPoints)throw Error('insufficient_points');return spent;
}
// Half-open intervals in milliseconds. The authority supplies a fully evidenced interval.
export function subtractInterval(from,to,covered){let parts=[[from,to]];for(const [a,b] of covered)parts=parts.flatMap(([x,y])=>b<=x||a>=y?[[x,y]]:[[x,Math.max(x,a)],[Math.min(y,b),y]].filter(([u,v])=>v>u));return parts;}
export function splitDays(from,to){const out=[];while(from<to){const day=vnDay(from),end=Math.min(to,Date.parse(day+'T00:00:00+07:00')+86400000);out.push({day,from,to:end});from=end;}return out;}
export function baseXp(seconds){return Math.min(seconds,7200)/12+Math.min(Math.max(0,seconds-7200),7200)/60;}

// Integer accounting units: XP = (4 * baseUnits + bonusUnits) / 240000.
// Quarter-rate group bonus therefore never accumulates binary fractions.
export function xpUnits(milliseconds){return Math.min(milliseconds,7200000)*5+Math.min(Math.max(0,milliseconds-7200000),7200000);}

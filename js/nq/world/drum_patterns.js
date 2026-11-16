// Original game rules. Times are seconds on one monotonic clock.
const round=t=>Math.round(t*1e9)/1e9;
function makePattern(id) {
  const notes=[];let t=0;
  const hit=(surface,section)=>{notes.push(Object.freeze({t:round(t),surface,section}));};
  const roll=(n,i0,i1,section)=>{for(let i=0;i<n;i++){if(i)t+=i0+(i1-i0)*(i-1)/(n-2);hit('mat',section);}};
  const next=(dt,surface,section)=>{t+=dt;hit(surface,section);};
  if(id==='vao_lop'){
    roll(8,.60,.28,'roll0');next(.70,'tang','tail');for(const dt of [.90,1,1])next(dt,'mat','tail');
  }else if(id==='ra_choi'){
    for(let k=0;k<2;k++){if(k)t+=1;roll(8,.55,.25,'roll'+k);next(.25,'tang','break');next(.25,'tang','break');}
    next(1,'mat','tail');next(1,'mat','tail');
  }else{
    for(let k=0;k<3;k++){if(k)t+=1.1;roll(10,.50*.92**k,.18,'roll'+k);next(.30,'tang','break');}
    t+=1.2;
    for(let i=0;i<9;i++){if(i)t+=i%3===0?1.3:.75;hit('mat','nine');}
  }
  return Object.freeze({id,notes:Object.freeze(notes),duration:round(t)});
}
export const DRUM_PATTERNS=Object.freeze(Object.fromEntries(['vao_lop','ra_choi','ba_hoi'].map(id=>[id,makePattern(id)])));
export function createRhythmJudge(pattern) {
  const notes=typeof pattern==='string'?DRUM_PATTERNS[pattern]?.notes:pattern?.notes??pattern;
  if(!Array.isArray(notes)||!notes.length)throw new TypeError('drum_pattern_required');
  const judged=Array(notes.length).fill(null);let last=-Infinity;
  const mark=(i,grade,delta=null)=>judged[i]=Object.freeze({i,grade,delta});
  function advance(t) {
    if(!Number.isFinite(t))return [];
    last=Math.max(last,t);const missed=[];
    for(let i=0;i<notes.length;i++)if(!judged[i]&&last-notes[i].t>.110000001)missed.push(mark(i,'miss'));
    return missed;
  }
  function hit({surface,t}={}) {
    if(!Number.isFinite(t)||!['mat','tang'].includes(surface))return null;
    advance(t);
    const i=notes.findIndex((note,i)=>!judged[i]&&Math.abs(t-note.t)<=.110000001);
    if(i<0)return null;
    const delta=t-notes[i].t;
    return mark(i,surface!==notes[i].surface?'miss':Math.abs(delta)<=.050000001?'perfect':'good',delta);
  }
  function result() {
    const counts={perfect:0,good:0,miss:0};for(const row of judged)if(row)counts[row.grade]++;
    const accuracy=(2*counts.perfect+counts.good)/(2*notes.length);
    return {...counts,total:notes.length,judged:judged.filter(Boolean).length,accuracy,label:accuracy>=.90?'excellent':accuracy>=.70?'passed':'retry'};
  }
  return Object.freeze({hit,advance,result,judgements:()=>judged.slice(),finish(){advance(Infinity);for(let i=0;i<notes.length;i++)if(!judged[i])mark(i,'miss');return result();}});
}

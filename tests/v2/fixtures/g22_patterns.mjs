import { SERVICE_PAIR_CAPS } from '../../../js/shared/v2/services.js';
export function servicePattern(code, caps = SERVICE_PAIR_CAPS) {
  const rows = [];
  if (code === 'svc_pair_saturation') for (let d=1;d<=5;d++) for(let n=0;n<caps.eat;n++) rows.push({buyerId:'a',sellerId:'b',kind:'eat',vnDay:`2026-11-0${d}`,counted:true});
  if (code === 'svc_reciprocal') for (let d=1;d<=4;d++) for (const [buyerId,sellerId] of [['a','b'],['b','a']]) rows.push({buyerId,sellerId,kind:'eat',vnDay:`2026-11-0${d}`,counted:true});
  if (code === 'svc_concentration') for(let n=0;n<30;n++) rows.push({buyerId:n%2?'a':'c',sellerId:'b',kind:'ride',vnDay:`2026-11-0${1+Math.floor(n/6)}`,counted:true});
  return rows;
}
export function votePattern(code) {
  const rows=[], accounts=[], time=Date.parse('2026-11-03T05:00:00Z');
  const vote=(voterId,targetId,weekKey='2026-11-02',createdAtMs=time)=>rows.push({voterId,targetId,weekKey,createdAtMs,counted:true});
  if(code==='vote_reciprocal') for(const week of ['2026-10-26','2026-11-02']) {vote('a','b',week);vote('b','a',week);}
  if(code==='vote_clique') for(const a of ['a','b','c']) for(const b of ['a','b','c']) if(a!==b) vote(a,b);
  if(code==='vote_fresh_accounts'||code==='vote_burst') for(let i=0;i<8;i++) {const id=`v${i}`;vote(id,'target',undefined,time+(code==='vote_burst'?i*1000:i*3600000));accounts.push({id,createdAtMs:time-86400000});}
  return {rows,accounts};
}

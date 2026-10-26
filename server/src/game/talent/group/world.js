import { MODE, VMODE } from '../../../../../js/shared/constants.js';
import { vmaxOf, waterOk } from '../../../../../js/shared/move.js';

const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const groupMode = mode => mode===MODE.BOAT?'water':[MODE.MOTO,MODE.CYCLO,VMODE.CAR,VMODE.BIKE].includes(mode)?'road':[MODE.WALK,MODE.RUN].includes(mode)?'walk':null;
// Fed ONLY after gateway movement validation. No DB, async work or public intent.
// WeakMap follows the session lifetime; at most one sample/250ms for 40 minutes.
export function createGroupWorld({ sessions, now=Date.now, monotonicNow=now }={}) {
  const records=new WeakMap();
  const session=id=>sessions?.byAccount.get(id);
  function current(id) {
    const s=session(id),age=monotonicNow()-(s?.lastAcceptT??-Infinity);
    if(s?.state!=='active'||!s.entity||s.v?.pending||age<0||age>2500)return null;
    const {x,z,mode}=s.entity;
    if(![x,z].every(Number.isFinite)||!Number.isSafeInteger(s.corrEpoch)||s.corrEpoch<0)return null;
    return {x,z,mode,epoch:s.corrEpoch,room:null,at:Math.floor(now()-age),sessionId:s.id};
  }
  function observeState(s) {
    const p=current(s.accountId);if(!p)return;
    let r=records.get(s);
    if(!r||r.epoch!==p.epoch){r={epoch:p.epoch,samples:[]};records.set(s,r);}
    if(r.samples.length&&p.at-r.samples.at(-1).at<250)return;
    r.samples.push(p);
    while(r.samples.length&&(p.at-r.samples[0].at>2400000||r.samples.length>9601))r.samples.shift();
  }
  function samples(id,from,to) {
    const s=session(id),p=current(id),r=s&&records.get(s);
    if(!p||!r||r.epoch!==p.epoch)return [];
    const list=r.samples.filter(v=>v.at>=from&&v.at<=to);
    if(p.at<=to&&p.at>=from&&(!list.length||p.at>list.at(-1).at))list.push(p);
    return list;
  }
  function continuous(id,from,to,{epoch,sessionId,mode,anchor,radius=4}={}) {
    const list=samples(id,from,to);
    if(list.length<2||list[0].at-from>2500||to-list.at(-1).at>2500)return null;
    let travelled=0,maxSpeed=0;
    for(let i=0;i<list.length;i++) {
      const p=list[i];
      if(p.epoch!==epoch||p.sessionId!==sessionId||p.room!==null||mode&&groupMode(p.mode)!==mode||anchor&&distance(p,anchor)>radius)return null;
      if(mode==='water'&&!waterOk(p.x,p.z))return null;
      if(i){const prev=list[i-1],dt=p.at-prev.at,d=distance(p,prev),limit=mode==='water'?6:Math.max(vmaxOf(p.mode),vmaxOf(prev.mode));
        if(dt<=0||dt>2500||!Number.isFinite(limit)||d>limit*dt/1000*1.2+1)return null;
        travelled+=d;maxSpeed=Math.max(maxSpeed,d*1000/dt);
      }
    }
    return {list,travelled,maxSpeed};
  }
  function intervals(id,from,to,contains=()=>true) {
    const list=samples(id,from,to),out=[];
    for(let i=1;i<list.length;i++) {
      const a=list[i-1],b=list[i],dt=b.at-a.at,d=distance(a,b);
      if(dt<=0||dt>2500||a.epoch!==b.epoch||a.sessionId!==b.sessionId||!contains(a)||!contains(b)||d<0.05||d>Math.max(vmaxOf(a.mode),vmaxOf(b.mode))*dt/1000*1.2+1)continue;
      if(out.at(-1)?.toMs===a.at)out.at(-1).toMs=b.at;else out.push({fromMs:a.at,toMs:b.at});
    }
    return out;
  }
  return {current,observeState,continuous,intervals};
}

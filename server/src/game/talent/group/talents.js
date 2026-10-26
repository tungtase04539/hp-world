// Bridge to CORE's transaction-local snapshot/effects/observe. No DB connection here.
const fail=code=>{throw Object.assign(Error(code),{code,status:code==='bad_payload'?400:503});};
const required=fn=>{if(typeof fn!=='function')fail('service_unavailable');return fn;};
export function createGroupTalentAdapter({snapshot,effects,lockRank,observe,intervals}={}) {
  return {
    snapshot:(q,id)=>required(snapshot)(q,id),
    lockRank:(q,id,discipline,rank)=>required(lockRank)(q,id,discipline,rank),
    async modifiers(_q,s,context) {
      const result=await required(effects)(s,{...context,catalogVersion:s.catalogVersion});
      if(!result?.modifiers)fail('service_unavailable');return result.modifiers;
    },
    async observeGroup(q,fact) {
      if(!Number.isInteger(fact.bonusPct)||fact.bonusPct<0||fact.bonusPct>100)fail('bad_payload');
      if(!Number.isFinite(fact.activeSeconds)||fact.activeSeconds<0||!Number.isSafeInteger(fact.fromMs)||!Number.isSafeInteger(fact.toMs)||fact.toMs<fact.fromMs)fail('bad_payload');
      const apply=required(observe);
      // Native mission authority supplies its exact scoped intervals. General
      // session activity is only the fallback for sources without that proof.
      let segments=fact.segments??[{fromMs:fact.fromMs,toMs:fact.toMs}];
      if(!fact.segments&&Math.abs(fact.activeSeconds*1000-(fact.toMs-fact.fromMs))>1)
        segments=await required(intervals)(q,fact);
      if(!Array.isArray(segments)||!segments.length||segments.length>10000)fail('service_unavailable');
      let total=0,previous=fact.fromMs;
      for(const seg of segments) {
        if(!Number.isSafeInteger(seg.fromMs)||!Number.isSafeInteger(seg.toMs)||seg.fromMs<previous||seg.toMs<=seg.fromMs||seg.toMs>fact.toMs)fail('service_unavailable');
        total+=seg.toMs-seg.fromMs;previous=seg.toMs;
      }
      if(Math.abs(total-fact.activeSeconds*1000)>1)fail('service_unavailable');
      let xpDelta=0;
      for(const [i,seg] of segments.entries()) {
        const source=`talent_group:${fact.instanceId}:${fact.accountId}`;
        const {bonusPct,segments:sourceSegments,...base}=fact;
        const f={...base,...seg,activeSeconds:(seg.toMs-seg.fromMs)/1000,
          sourceId:segments.length===1?fact.sourceId:`${source}:base:${i}`};
        const ordinary=await apply(q,f);if(!Number.isSafeInteger(ordinary?.xpDelta)||ordinary.xpDelta<0)fail('service_unavailable');xpDelta+=ordinary.xpDelta;
        if(bonusPct>0) {
          const bonus=await apply(q,{...f,sourceId:`${source}:bonus:${i}`,category:'group_bonus',kind:'group_bonus',bonusPct});
          if(!Number.isSafeInteger(bonus?.xpDelta)||bonus.xpDelta<0)fail('service_unavailable');xpDelta+=bonus.xpDelta;
        }
      }
      return {xpDelta};
    },
  };
}

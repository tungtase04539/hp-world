// Inactive pass 3: call explicitly with XB5b1's canonical full-T3 dressing state.
import {reservePlacement} from './layout.js';
import {anchorsByBay,awningCandidates,upperCandidates,freeze} from './awnings.js';
import {prepareSigns,signCandidate} from './signs.js';

const runs=new WeakMap(),compare=(a,b)=>a<b?-1:a>b?1:0;
export const facadePass=Object.freeze({id:3,name:'facade',run(state){
 if(runs.has(state))return runs.get(state);
 if(state?.input?.schema!=='hp.street.input/1'||!state.choices||!state.signDescriptors)throw Error('facadePass requires createDressingState');
 const active=new Set(state.bays.map(B=>B.id)),notes=new Map();
 const note=(bayId,id,reason)=>{if(active.has(bayId))notes.set(bayId+'|'+id+'|'+reason,{id,reason});};
 const sides=new Map(state.input.sides.map(S=>[S.id,S])),fronts=new Map(state.input.frontages.map(F=>[F.id,F]));
 const anchors=anchorsByBay(state.input,note);
 const signs=prepareSigns(state,note),candidates=[];
 for(const B of state.bays){
  const localNote=(id,reason)=>note(B.id,id,reason),F=fronts.get(B.frontageId);
  const sign=signCandidate(state,B,signs.get(B.id),localNote);if(sign)candidates.push(sign);
  candidates.push(...awningCandidates(state,B,sides.get(B.side),localNote));
  candidates.push(...upperCandidates(state,B,anchors.get(B.id)||[],localNote));
  if(B.eligible&&!['french_villa','pagoda'].includes(B.family)){
   const first=F.bays[0];
   if(first.id===B.id){
    const all=F.bays.flatMap(b=>anchors.get(b.id)||[]);
    if(!all.some(a=>['roof','inox_tank'].includes(a.kind)))localNote(F.id,'roof-anchor-unavailable');
    if(Array.isArray(state.events)&&state.events.some(e=>e?.kind==='holiday'&&e.active===true)&&!all.some(a=>['flag','flag_holder'].includes(a.kind)))localNote(F.id,'holiday-anchor-unavailable');
   }
  }
 }
 candidates.sort((a,b)=>compare(a.id,b.id));
 const descriptors=new Map(state.signDescriptors.map(S=>[S.id,S]));
 for(const c of candidates)if(c.sign)descriptors.set(c.sign.id,c.sign);
 state.signDescriptors=freeze([...descriptors.values()].sort((a,b)=>compare(a.id,b.id)));
 for(const c of candidates){
  reservePlacement(state,c);
  if(c.sign)state.ownership.push({id:c.id,kind:'sign',signId:c.sign.id,replacementId:c.id,ready:false,...(c.ownerId?{ownerId:c.ownerId}:{})});
 }
 const diagnostics=[...notes.values()].sort((a,b)=>compare(a.id,b.id)||compare(a.reason,b.reason));
 const counts={...state.decisionDiagnostics};for(const d of diagnostics)counts[d.reason]=(counts[d.reason]||0)+1;
 state.decisionDiagnostics=freeze(Object.fromEntries(Object.entries(counts).sort(([a],[b])=>compare(a,b))));
 // Workers return all proposals, even local losers, for one global reservation/finish.
 const result=freeze({candidates,diagnostics});runs.set(state,result);return result;
}});

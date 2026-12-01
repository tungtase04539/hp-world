const SLOTS=['vertex_pars','vertex_end','frag_pars','light_end','fog'];
export function createChunks(){
 const entries=new Map(SLOTS.map(s=>[s,new Map()]));let locked=false;
 function register(slot,{id,code,uniforms={},outdoorOnly=false}={}){
  if(locked)throw Error('XB3 chunks are locked after warm');if(!entries.has(slot)||!id||typeof code!=='string')throw Error('Invalid XB3 chunk');
  if(entries.get(slot).has(id))throw Error('Duplicate XB3 chunk '+id);if(slot==='fog'&&entries.get(slot).size)throw Error('Only one fog replacement is allowed');
  entries.get(slot).set(id,{id,code,uniforms,outdoorOnly});
 }
 function sorted(){return [...entries].flatMap(([slot,defs])=>[...defs.values()].map(d=>({slot,...d}))).sort((a,b)=>(a.id+'\0'+a.slot).localeCompare(b.id+'\0'+b.slot));}
 // Scope selects code for port-owned variants; their keys already have a
 // separate suffix. Keep the existing outdoor source hash unchanged.
 function hash(){let h=2166136261;for(const c of JSON.stringify(sorted().map(({slot,id,code})=>[slot,id,code]))){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');}
 function code(slot,{outdoor=true}={}){if(!entries.has(slot))throw Error('Unknown chunk slot '+slot);return [...entries.get(slot).values()].filter(d=>outdoor||!d.outdoorOnly).sort((a,b)=>a.id.localeCompare(b.id)).map(d=>d.code).join('\n');}
 function uniforms({outdoor=true}={}){const result={};for(const e of sorted())if(outdoor||!e.outdoorOnly)for(const [k,v]of Object.entries(e.uniforms)){if(k in result&&result[k]!==v)throw Error('Duplicate chunk uniform '+k);result[k]=v;}return result;}
 return {register,hash,code,uniforms,lock(){locked=true;},get locked(){return locked;}};
}

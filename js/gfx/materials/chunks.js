/** Extension registry. Freeze before compilation; values stay live uniform objects. */
export const SLOTS=Object.freeze(['vertex_pars','vertex_end','frag_pars','light_end','fog']);
export function createChunks(){
 const slots=new Map(SLOTS.map(s=>[s,new Map()]));let frozen=false;
 function registerChunk(slot,{id,code,uniforms={}}={}){if(frozen)throw Error('Chunk registry frozen by warm()');if(!slots.has(slot)||!id||typeof code!=='string')throw Error('Invalid chunk slot/id/code');if([...slots.values()].some(m=>m.has(id)))throw Error('Duplicate chunk id '+id);slots.get(slot).set(id,{id,code,uniforms});}
 function sorted(slot){return [...slots.get(slot).values()].sort((a,b)=>a.id.localeCompare(b.id));}
 function code(slot){return sorted(slot).map(d=>d.code).join('\n');}
 function uniforms(){const out={};for(const s of SLOTS)for(const d of sorted(s))for(const [k,v]of Object.entries(d.uniforms)){if(k in out&&out[k]!==v)throw Error('Conflicting chunk uniform '+k);out[k]=v;}return out;}
 function hash(){const text=SLOTS.map(s=>[s,sorted(s).map(d=>[d.id,d.code])]);let h=2166136261;for(const c of JSON.stringify(text)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');}
 return {registerChunk,code,uniforms,hash,freeze(){frozen=true;},get frozen(){return frozen;}};
}

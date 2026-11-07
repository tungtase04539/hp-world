import {createHash} from 'node:crypto';
const keyShapes=new Map();
// Preserve insertion order of physics arrays/maps/sets and aliasing. Object keys
// are sorted, IDs are assigned in traversal order. GPU/colour object UUIDs are
// replaced with numeric content; logical clocks and infinities are preserved.
export function canonical(value,{agents=[],groups=true,cost=false,references=new Map()}={}){
  const seen=new Map(),ids=new Map(agents.map((a,i)=>[a,i])),shapes=[],shapeIds=new Map();
  function visit(v,key='',nested=false){
    if(v===undefined)return ['undefined'];if(v===null||typeof v==='string'||typeof v==='boolean')return v;
    if(typeof v==='number')return Number.isFinite(v)?(Object.is(v,-0)?['-0']:v):[String(v)];
    if(typeof v==='function')return ['function'];
    if(references.has(v))return ['static',references.get(v)];
    if(key==='agents'&&Array.isArray(v))return ['array',v.map(a=>visit(a,'',false))];
    if(nested&&ids.has(v))return ['agent',ids.get(v),v.audioId];
    if(v.isColor)return ['rgb',v.r,v.g,v.b];
    if(v.isObject3D||v.isBufferGeometry||v.isMaterial||v.isTexture)return ['render',v.name,v.type];
    if(seen.has(v))return ['ref',seen.get(v)];seen.set(v,seen.size);
    if(ArrayBuffer.isView(v))return ['typed',v.constructor.name,Array.from(v)];
    if(v instanceof Map)return ['map',[...v].map(([a,b])=>[visit(a,'',true),visit(b,'',true)])];
    if(v instanceof Set)return ['set',[...v].map(a=>visit(a,'',true))];
    if(Array.isArray(v))return ['array',v.map(a=>visit(a,'',nested))];
    // Intern field names, never values. Every property remains represented;
    // repeated agent shapes avoid rebuilding large dictionary objects per tick.
    const signature=Object.keys(v).join('\0')+(cost?'\0cost':'');
    let shape=keyShapes.get(signature);
    if(!shape){const keys=Object.keys(v).sort().filter(k=>!cost||!['ms','msEMA','buildMs','cpuMs','meanMs','p95Ms','startupMs'].includes(k));shape={keys,key:keys.join('\0')};keyShapes.set(signature,shape);}
    let shapeId=shapeIds.get(shape.key);if(shapeId==null){shapeId=shapes.length;shapeIds.set(shape.key,shapeId);shapes.push(shape.keys);}
    const out=['object',shapeId];for(const k of shape.keys){
      if(k==='grp'){
        const g=v[k];
        if(seen.has(g))out.push(['ref',seen.get(g)]);
        else{seen.set(g,seen.size);out.push(['group',g.key,g.cap,g.list.map(a=>a.audioId)]);}
        continue;
      }
      out.push(visit(v[k],k,true));
    }return out;
  }
  const state=visit(value);return JSON.stringify({shapes,state});
}
export const sha=value=>createHash('sha256').update(value).digest('hex');

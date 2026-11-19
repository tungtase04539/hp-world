// INTEG2: exact ordered topology plus canonical numeric attributes; no omitted vertices.
import {createHash} from 'node:crypto';
export const quantise = (v, scale=1e5) => Math.round(v*scale)/scale;
export const canonical = value => typeof value==='number'?quantise(value):Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,canonical(v)])):value;
export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function nonFlag(built){
 const f=built.info.campus.features.find(f=>f.kind==='pole'),r=f.ranges[0],rows=[];
 for(const [key,b]of built.buffers)for(let i=0;i<b.i.length;i++)if(key!==r.key||i<r.start||i>=r.start+r.count){const v=b.i[i];rows.push([key,...b.p.slice(v*3,v*3+3),...b.n.slice(v*3,v*3+3),...b.c.slice(v*3,v*3+3),...b.u.slice(v*2,v*2+2)]);}
 return rows;
}

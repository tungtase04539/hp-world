import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { canonical,contentSha,readJSONFile,writeJSON,writeGz,cityxKey,R } from '../ring_common.mjs';
import { polygonCentroid } from './geometry.mjs';
const compressed = file => file.endsWith('.gz');
const bytesOf = (file,data) => compressed(file)?gzipSync(Buffer.from(canonical(data)),{level:9}):Buffer.from(canonical(data));
function rowPoint(value) {
  if(Number.isFinite(value.x)&&Number.isFinite(value.z))return [value.x,value.z];
  if(value.pts?.length)return value.pts[0];
  if(value.outer?.length)return polygonCentroid(value.outer);
  return null;
}
function ownership(value,sectors) {
  let key=value.sector||value.key||value.sectors?.[0];const p=rowPoint(value);
  if(!key&&p)key=cityxKey(...p);
  const sector=sectors.get(key),ring=value.ring||sector?.ring||(p&&Math.hypot(...p)>=R.AB?'B':'A');
  const [x,z]=(key||'0,0').split(',').map(Number);
  return {ring,key,x,z};
}
export function splitPayload(out,entry,sectors,limit=5*1024*1024) {
  const original=readJSONFile(path.join(out,entry.path)),graph=entry.logical==='graph',sm=new Map(sectors.map(s=>[s.key,s]));
  const lists=Object.entries(original).filter(([k,v])=>Array.isArray(v)&&(!graph||k==='edges'));
  if(!lists.length)throw Error(`no record list to split: ${entry.logical}`);
  const rows=lists.flatMap(([field,values])=>values.map((value,index)=>({field,value,index,...ownership(value,sm)})));
  const nodeMap=graph?new Map(original.nodes.map(n=>[n.id,n])):null;
  const assemble=partRows=>{
    const data={};for(const [k,v] of Object.entries(original))data[k]=Array.isArray(v)?[]:v;
    for(const row of partRows)data[row.field].push(row.value);
    if(graph){const ids=new Set(data.edges.flatMap(e=>[e.a,e.b]));data.nodes=[...ids].sort((a,b)=>a-b).map(id=>nodeMap.get(id));}
    return data;
  };
  const ext=entry.path.endsWith('.json.gz')?'.json.gz':'.json',parts=[];
  for(const ring of ['A','B']){
    const group=rows.filter(r=>r.ring===ring);if(!group.length)continue;
    const whole=assemble(group);
    if(bytesOf(entry.path,whole).length<=limit){parts.push({part:ring,data:whole});continue;}
    const sorted=group.sort((a,b)=>a.z-b.z||a.x-b.x||a.field.localeCompare(b.field)||a.index-b.index),chunks=[];
    const divide=list=>{const data=assemble(list);if(bytesOf(entry.path,data).length<=limit){chunks.push(data);return;}if(list.length===1)throw Error(`single ${entry.logical} record exceeds file cap`);let middle=Math.floor(list.length/2);const key=list[middle].key;let boundary=middle;while(boundary<list.length&&list[boundary].key===key)boundary++;if(boundary<list.length)middle=boundary;divide(list.slice(0,middle));divide(list.slice(middle));};
    divide(sorted);chunks.forEach((data,i)=>parts.push({part:ring+(i+1),data}));
  }
  const entries=[];
  for(const {part,data} of parts){const name=entry.logical+'_'+part+ext,file=path.join(out,name);if(compressed(name))writeGz(file,data);else writeJSON(file,data);entries.push({...entry,path:name,part,bytes:fs.statSync(file).size,sha256Raw:contentSha(file),counts:Object.fromEntries(Object.entries(data).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length]))});}
  fs.unlinkSync(path.join(out,entry.path));return entries;
}

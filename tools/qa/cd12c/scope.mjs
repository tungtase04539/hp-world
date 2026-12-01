import fs from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {capture,sha} from './base_tables.mjs';
import {CHAINS,project} from './overlap.mjs';
export const BUFFERS=[...Object.values(CHAINS),[[-63.6,172.1],[-47.16,168.31]]];
export const nearBuffer=(x,z,r=80)=>BUFFERS.some(chain=>chain.slice(1).some((p,i)=>project([x,z],chain[i],p).d<=r));
export function primitiveTable(net){
 const out={};for(const [key,t]of net.tiles)for(const kind of ['roads','sidewalk']){
  const g=t[kind];if(!g)continue;const rows=[];
  for(let i=0;i<g.index.length;i+=3){const ids=Array.from(g.index.subarray(i,i+3));
   const values=ids.flatMap(v=>Object.entries(g).filter(([name])=>name!=='index').flatMap(([name,a])=>{const size=({position:3,normal:3,uv:2,aSurf:4,aZeb:2})[name];return Array.from(a.subarray(v*size,(v+1)*size));}));
   rows.push({hash:sha(JSON.stringify(values)),points:ids.map(v=>[g.position[v*3],g.position[v*3+2]])});
  }out[key+'/'+kind]=rows;
 }return out;
}
export function changedPrimitives(base,current){const out=[];for(const key of new Set([...Object.keys(base),...Object.keys(current)])){
 const a=base[key]||[],b=current[key]||[];const counts=xs=>{const m=new Map();for(const x of xs)m.set(x.hash,(m.get(x.hash)||0)+1);return m;};
 for(const [label,xs,other]of [['removed',a,counts(b)],['added',b,counts(a)]])for(const x of xs){const n=other.get(x.hash)||0;if(n)other.set(x.hash,n-1);else out.push({key,label,...x});}
 }return out;}
const rootAt=process.argv.indexOf('--root'),root=rootAt<0?process.cwd():process.argv[rootAt+1],outAt=process.argv.indexOf('--out');
if(outAt>=0){const {tables,net}=await capture(root);fs.writeFileSync(process.argv[outAt+1],gzipSync(JSON.stringify({tables,primitives:primitiveTable(net)}),{level:9}));console.log(process.argv[outAt+1]);}

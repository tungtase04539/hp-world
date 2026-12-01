import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {TILE} from '../../data/ring_common.mjs';
export const compare=(a,b)=>a<b?-1:a>b?1:0;
export const fingerprintMatches=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// Rename on the same filesystem: an interrupted write never replaces a usable
// ledger/checkpoint with a truncated JSON/gzip file.
export function atomicWrite(file,bytes){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const temporary=file+'.tmp';fs.writeFileSync(temporary,bytes);fs.renameSync(temporary,file);
}
export function atomicJson(file,value){atomicWrite(file,JSON.stringify(value,null,2)+'\n');}

/** No open-descriptor fanout or whole-world row arrays. */
export class PartitionWriter{
  constructor(dir,{maxBufferBytes=1048576,maxSpillBytes=600*1048576}={}){this.dir=dir;this.maxBufferBytes=maxBufferBytes;this.maxSpillBytes=maxSpillBytes;this.pending=new Map();this.all=new Set();this.bufferedBytes=0;this.peakBufferedBytes=0;this.spillBytes=0;fs.mkdirSync(dir,{recursive:true});}
  file(key){if(!/^-?\d+,-?\d+$/.test(key))throw Error('invalid partition key');return path.join(this.dir,key+'.ndjson');}
  add(key,row){const line=JSON.stringify(row)+'\n',bytes=Buffer.byteLength(line);if(this.spillBytes+this.bufferedBytes+bytes>this.maxSpillBytes)throw Error('partition spill cap exceeded');this.all.add(key);if(bytes>this.maxBufferBytes){this.flush();fs.appendFileSync(this.file(key),line);this.spillBytes+=bytes;return;}
    if(this.bufferedBytes+bytes>this.maxBufferBytes)this.flush();const rows=this.pending.get(key)??[];rows.push(line);this.pending.set(key,rows);this.bufferedBytes+=bytes;this.peakBufferedBytes=Math.max(this.peakBufferedBytes,this.bufferedBytes);}
  flush(){for(const [key,rows]of this.pending)fs.appendFileSync(this.file(key),rows.join(''));this.spillBytes+=this.bufferedBytes;this.pending.clear();this.bufferedBytes=0;}
  close(){this.flush();}
  keys(){return [...this.all].sort(compare);}
}
export async function* readRows(file){
  if(!fs.existsSync(file))return;const input=fs.createReadStream(file),lines=readline.createInterface({input,crlfDelay:Infinity});try{for await(const line of lines)if(line)yield JSON.parse(line);}finally{lines.close();input.destroy();}
}
export async function readHalo(dir,key,halo=60){
  if(halo!==60)throw Error('ring neighbour halo must be 60 m');
  const [x,z]=key.split(',').map(Number),x0=x*TILE,x1=x0+TILE,z0=z*TILE,z1=z0+TILE,rows=[],seen=new Set();
  for(let ix=x-1;ix<=x+1;ix++)for(let iz=z-1;iz<=z+1;iz++)for await(const row of readRows(path.join(dir,`${ix},${iz}.ndjson`))){
    const [fx,fz]=row.front??[row.cx,row.cz],inside=ix===x&&iz===z,dx=Math.max(x0-fx,0,fx-x1),dz=Math.max(z0-fz,0,fz-z1);
    const P=row.footprint??[],touch=P.some(([px,pz])=>px>=x0-.3&&px<=x1+.3&&pz>=z0-.3&&pz<=z1+.3);
    if((inside||Math.hypot(dx,dz)<=halo||touch)&&!seen.has(row.id)){seen.add(row.id);rows.push(row);}
  }
  return rows.sort((a,b)=>compare(a.id,b.id));
}
export async function runCellQueue(keys,workers,onResult=()=>{},{shouldStop=()=>false}={}){
  if(workers.length!==3)throw Error('exactly three workers required');
  const sorted=[...keys].sort(compare),results=[];let cursor=0,failed;
  try{await Promise.all(workers.map(async worker=>{while(!failed&&cursor<sorted.length&&!shouldStop()){const key=sorted[cursor++];try{const result=await worker.run(key);await onResult(result);results.push(result);}catch(e){failed??=e;}}}));if(failed)throw failed;return results.sort((a,b)=>compare(a.key,b.key));}
  finally{await Promise.allSettled(workers.map(w=>w.close()));}
}

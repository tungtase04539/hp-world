import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fingerprintMatches} from './stream.mjs';

export const bytesSha=bytes=>createHash('sha256').update(bytes).digest('hex');
// Rename is the commit point. A killed process can leave a .tmp file, never a
// partially written checkpoint or ledger that a later run mistakes for done.
export function atomicJSON(file,value,{gzip=false}={}){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const bytes=Buffer.from(JSON.stringify(value,gzip?null:undefined,gzip?undefined:2)+'\n');
  const stored=gzip?gzipSync(bytes,{level:6}):bytes,temp=file+'.tmp';
  const fd=fs.openSync(temp,'w');
  try{fs.writeFileSync(fd,stored);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  fs.renameSync(temp,file);return {file,sha256:bytesSha(stored),bytes:stored.length};
}
export function readCheckpoint(file,fingerprints,expectedSha){
  try{
    const bytes=fs.readFileSync(file);
    if(expectedSha&&bytesSha(bytes)!==expectedSha)return null;
    const cell=JSON.parse(gunzipSync(bytes));
    if(cell.schema!=='hp.gfx.ring-cell/1'||!fingerprintMatches(cell.fingerprints,fingerprints)
      ||!Number.isInteger(cell.records)||cell.records<0||!/^[a-f0-9]{64}$/.test(cell.payloadSha256))return null;
    return {...cell,checkpointSha256:bytesSha(bytes)};
  }catch{return null;}
}
// Stratify over the R0 A/B ownership and building-count quantiles, with stable
// ties. This chooses measured cells, not synthetic footprints or projected costs.
export function representativeKeys(partition,count=10){
  const counts=partition.eligibleByCell,ownership=partition.ringByCell??{};
  const groups=['A','B'].map(r=>partition.keys.filter(k=>counts[k]>0&&ownership[k]===r)
    .sort((a,b)=>counts[a]-counts[b]||a.localeCompare(b)));
  if(!groups.some(g=>g.length))groups[0]=partition.keys.filter(k=>counts[k]>0).sort();
  const selected=new Set();
  for(let i=0;selected.size<count&&i<count;i++)for(const group of groups){
    if(group.length)selected.add(group[Math.min(group.length-1,Math.floor((i+.5)*group.length/Math.ceil(count/2)))]);
    if(selected.size===count)break;
  }
  for(const key of partition.keys.filter(k=>counts[k]>0).sort()){
    if(selected.size>=count)break;selected.add(key);
  }
  return [...selected].sort();
}

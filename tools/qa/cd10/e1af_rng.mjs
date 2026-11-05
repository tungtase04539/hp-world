// Diagnostic-only: imported by disposable snapshots, never by shipped runtime.
// Concatenated gzip members keep both memory and durable evidence bounded.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
let nextModule=0;
const path=process.env.E1AF_RNG_TRACE;
if(path)fs.writeFileSync(path,'');
let buffer='',rows=0;
function write(row){
  if(!path)return;
  buffer+=JSON.stringify(row)+'\n';rows++;
  if(buffer.length>=131072)flush();
}
function flush(){if(buffer){fs.appendFileSync(path,zlib.gzipSync(buffer));buffer='';}}
export function rngTrace(url){
  const module=nextModule++,hash=createHash('sha256');let count=0;
  write(['module',module,url]);
  return {
    draw(tag,a,time,value){
      const row=['rnd',module,++count,Math.round(time*1000),tag,a?.audioId??null,a?.type??null,value*4294967296];
      hash.update(JSON.stringify(row));write(row);return value;
    },
    release(a,c,mouth,need,time){write(['release',module,Math.round(time*1000),a.audioId,a.type,c.j.x,c.j.z,mouth,need]);},
    end(){write(['end',module,count,hash.digest('hex')]);}
  };
}
process.once('beforeExit',()=>{flush();});

// Stream a large CD6 harness into independent raw cells without materializing
// the complete episode/chain archive. Preserve every JSON value byte-for-byte.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('traffic_cd7_split.mjs input.json.gz output-directory');
fs.mkdirSync(output,{recursive:true});
const inputHash=createHash('sha256');
let prefix='',header,collect=false,depth=0,string=false,escape=false,parts=[],index=0;
const manifest={input,cells:[]};
const stream=fs.createReadStream(input);stream.on('data',b=>inputHash.update(b));
for await(const bytes of stream.pipe(zlib.createGunzip()).setEncoding('utf8')){
  let chunk=bytes,start=0;
  if(!header){prefix+=chunk;const match=/"cells"\s*:\s*\[/.exec(prefix);if(!match)continue;
    header=JSON.parse(prefix.slice(0,match.index)+'"cells":[]}');chunk=prefix.slice(match.index+match[0].length);prefix='';
  }
  for(let i=0;i<chunk.length;i++){
    const c=chunk[i];
    if(!collect){if(c!=='{')continue;collect=true;start=i;depth=0;string=false;escape=false;}
    if(string){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')string=false;continue;}
    if(c==='"')string=true;else if(c==='{'||c==='[')depth++;else if(c==='}'||c===']')depth--;
    if(depth===0){parts.push(chunk.slice(start,i+1));const raw=parts.join('');parts=[];collect=false;
      const cellIndex=Number(/"index"\s*:\s*(\d+)/.exec(raw)[1]);
      fs.writeFileSync(path.join(output,`b${cellIndex}.json.gz`),zlib.gzipSync(raw));
      manifest.cells.push({index:cellIndex,bytes:Buffer.byteLength(raw),sha256:createHash('sha256').update(raw).digest('hex')});index++;
    }
  }
  if(collect)parts.push(chunk.slice(start));
}
if(collect||!header)throw Error('Incomplete harness JSON');
manifest.sha256=inputHash.digest('hex');
fs.writeFileSync(path.join(output,'header.json'),JSON.stringify(header));
fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest));
console.log(JSON.stringify({input,cells:index,bytes:manifest.cells.reduce((s,r)=>s+r.bytes,0)}));

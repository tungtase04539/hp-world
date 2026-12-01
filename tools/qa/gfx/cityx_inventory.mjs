import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const hash=b=>createHash('sha256').update(b).digest('hex');
const filesOf=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  if(entry.isSymbolicLink()||!entry.isDirectory()&&!entry.isFile())throw Error('Inventory requires regular files: '+entry.name);
  return entry.isDirectory()?filesOf(path.join(dir,entry.name)).map(file=>entry.name+'/'+file):[entry.name];
}).sort();
export function inventory(dir){
  const files=filesOf(dir).map(file=>{const b=fs.readFileSync(path.join(dir,file));return {file,bytes:b.length,sha256:hash(b),sidecar:/\.full\.json\.gz$/.test(file)};});
  const sidecars=files.filter(f=>f.sidecar).length,body=files.map(f=>f.file+':'+f.sha256+':'+f.bytes).join('\n');
  return {schema:'hp.gfx.cityx.inventory/1',dir:path.resolve(dir),files,fileCount:files.length,cellCount:files.filter(f=>/^[-\d]+_[-\d]+\.json\.gz$/.test(f.file)).length,sidecars,sha256:hash(body),bytes:files.reduce((n,f)=>n+f.bytes,0)};
}
export function compareInventories(a,b){
  const aa=a.files.map(f=>[f.file,f.bytes,f.sha256]),bb=b.files.map(f=>[f.file,f.bytes,f.sha256]);
  return {equal:JSON.stringify(aa)===JSON.stringify(bb)&&a.sha256===b.sha256,onlyA:aa.filter(x=>!bb.some(y=>JSON.stringify(x)===JSON.stringify(y))),onlyB:bb.filter(x=>!aa.some(y=>JSON.stringify(x)===JSON.stringify(y)))};
}
if(process.argv[1]===new URL(import.meta.url).pathname){
  const arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]};
  const dir=arg('--dir');if(!dir)throw Error('Usage: cityx_inventory.mjs --dir <dir> [--compare <dir>] [--out <json>]');
  const result=inventory(dir),other=arg('--compare');if(other){const b=inventory(other);result.compare=compareInventories(result,b);result.compareWith=b.dir;if(!result.compare.equal)process.exitCode=2;}
  const out=arg('--out');if(out)fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
}

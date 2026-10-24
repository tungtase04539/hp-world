// Validate paired HLOD payloads against the very same immutable pin as GLB assets.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
export function checkHorizonAssets(root,sha) {
  const path=new URL('content/horizon/manifest.json',root);
  if(!fs.existsSync(path))return {files:0};
  const m=JSON.parse(fs.readFileSync(path));
  if(m.version!==1||!m.tiles.length||m.buildings<10000)throw Error('Incomplete horizon coverage');
  const files=new Set(m.files.map(f=>f.path));
  if(files.size!==m.files.length)throw Error('Duplicate horizon paths');
  for(const f of m.files) {
    if(!/^(assets|assets_lite)\/horizon\/(land\.png|classes\.png|(?:core|-?\d+_-?\d+)\.bin\.gz)$/.test(f.path))throw Error('Unsafe horizon path');
    const twin=f.path.startsWith('assets/')?f.path.replace('assets/','assets_lite/'):f.path.replace('assets_lite/','assets/');
    if(!files.has(twin))throw Error(`Missing horizon twin ${twin}`);
  }
  // A single git process avoids thousands of Windows process startups.
  const data=execFileSync('git',['cat-file','--batch'],{cwd:root,input:m.files.map(f=>`${sha}:${f.path}\n`).join(''),maxBuffer:m.bytes+m.files.length*256+1048576});
  let offset=0;
  for(const f of m.files){
    const end=data.indexOf(10,offset),header=data.subarray(offset,end).toString(),match=header.match(/^[0-9a-f]+ blob (\d+)$/);
    if(!match)throw Error(`Missing horizon blob ${f.path}`);
    const n=Number(match[1]),b=data.subarray(end+1,end+1+n);offset=end+n+2;
    if(n!==f.bytes||createHash('sha256').update(b).digest('hex')!==f.sha256)throw Error(`Horizon mismatch ${f.path}`);
  }
  return {files:files.size,buildings:m.buildings,bytes:m.bytes};
}

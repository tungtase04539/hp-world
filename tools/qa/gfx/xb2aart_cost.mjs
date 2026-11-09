// Isolate each unchanged kitCost profile so offline evidence fits a bounded heap.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d,
 root=path.resolve(get('--root','.')),out=path.resolve(get('--out','/work/evidence/xb2aart/cost')),
 profiles=get('--profiles','T3,T2,T2M,T1,T0').split(','),hash=x=>createHash('sha256').update(x).digest('hex');
fs.mkdirSync(out,{recursive:true});
if(args.includes('--worker')){
 const profile=get('--worker'),{kitCost,standardViews}=await import(pathToFileURL(path.join(root,'tools/gfx/kit_cost.mjs'))),
  row=await kitCost({profile,views:standardViews(),includeLods:true}),text=JSON.stringify(row)+'\n';
 fs.writeFileSync(path.join(out,profile+'.json.gz'),gzipSync(text,{mtime:0}));
 console.log(JSON.stringify({profile,ok:row.ok,worstCalls:row.worstCalls,worstTris:row.worstTris,worstBytes:row.worstBytes}));
}else{
 if(get('--reuse'))for(const row of JSON.parse(fs.readFileSync(get('--reuse'))).profiles)
  fs.writeFileSync(path.join(out,row.profile+'.json.gz'),gzipSync(JSON.stringify(row)+'\n',{mtime:0}));
 const rows=[];
 for(const profile of profiles){
  const file=path.join(out,profile+'.json.gz');
  if(!fs.existsSync(file)||!args.includes('--resume')){
   const r=spawnSync(process.execPath,['--max-old-space-size=1024',process.argv[1],'--root',root,'--out',out,'--worker',profile],{stdio:['ignore','inherit','inherit']});
   if(r.status!==0){process.exitCode=r.status??2;break;}
  }
  const bytes=fs.readFileSync(file),r=JSON.parse(gunzipSync(bytes));
  rows.push({profile,ok:r.ok,file:path.basename(file),sha256:hash(bytes),worstCalls:r.worstCalls,worstTris:r.worstTris,worstBytes:r.worstBytes,limits:r.limits});
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({schema:'hp.gfx.xb2aart.cost/1',root,profiles:rows},null,2)+'\n');
 }
 if(rows.length===profiles.length)process.exitCode=rows.every(r=>r.ok)?0:2;
}

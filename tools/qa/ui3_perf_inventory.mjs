// Source inventory only. Not transferred bytes, network latency or font usage.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.resolve(process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/u3-perf/source-inventory.json');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
const category=name=>/\.(woff2?|ttf|otf)$/.test(name)?'fonts':
  /(?:icons\.svg|assets\/icons\/|assets\/uikit\/icons\/)/.test(name)?'icons':
  /(?:wall(?:paper)?[AB-]|wallpaper)/i.test(name)?'wallpapers':
  /hero.*\.(?:jpg|png|webp)$/i.test(name)?'hero-art':null;
const report={method:'Git committed source blob bytes; all files in each category, not the browser-loaded subset; no compression or actual network claim.',revisions:{}};
for(const revision of ['c99e43901a804087fc96945680fae785e3615d30','HEAD']){
  const commit=git('rev-parse',revision).trim(),rows=[];
  for(const line of git('ls-tree','-rl','-z',commit,'--','assets','css').split('\0').filter(Boolean)){
    const match=/^\d+ blob ([a-f0-9]+)\s+(\d+)\t(.+)$/.exec(line);if(!match)continue;
    const [,blob,bytes,name]=match,kind=category(name);if(kind)rows.push({path:name,blob,bytes:Number(bytes),category:kind});
  }
  const totals=Object.fromEntries(['fonts','icons','wallpapers','hero-art'].map(kind=>[kind,{files:rows.filter(r=>r.category===kind).length,bytes:rows.filter(r=>r.category===kind).reduce((sum,r)=>sum+r.bytes,0)}]));
  report.revisions[revision]={commit,totals,files:rows};
}
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));
console.log(JSON.stringify(Object.fromEntries(Object.entries(report.revisions).map(([k,v])=>[k,{commit:v.commit,totals:v.totals}]))));

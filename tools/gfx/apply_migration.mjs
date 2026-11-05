import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export function applyHunks({tree,hunks,group,apply=false}){
 const staged=new Map(),conflicts=[],selected=hunks.filter(h=>h.status==='applied'&&!h.file.startsWith('lib/')&&(!group||h.group===group));
 for(const h of selected){
  const file=path.resolve(tree,h.file);
  if(!file.startsWith(path.resolve(tree)+path.sep)){conflicts.push({id:h.id,file:h.file,reason:'outside tree'});continue;}
  let src;try{src=staged.get(file)??fs.readFileSync(file,'utf8');}catch{conflicts.push({id:h.id,file:h.file,reason:'missing file'});continue;}
  const count=h.before?src.split(h.before).length-1:0;
  if(count!==1){conflicts.push({id:h.id,file:h.file,reason:count?'ambiguous anchor':'missing anchor'});continue;}
  staged.set(file,src.replace(h.before,()=>h.after));
 }
 // Validate the entire group before writing any file.
 if(apply&&!conflicts.length)for(const [file,src]of staged)fs.writeFileSync(file,src);
 return {selected:selected.length,files:staged.size,conflicts};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const a=process.argv.slice(2),arg=k=>a[a.indexOf('--'+k)+1];
 if(!a.includes('--tree')||a.includes('--check')===a.includes('--apply'))throw Error('--tree <dir> and exactly one of --check / --apply required');
 const hunks=JSON.parse(fs.readFileSync(new URL('../../docs/gfx/X0a_migration.json',import.meta.url),'utf8'));
 const r=applyHunks({tree:arg('tree'),hunks,group:a.includes('--group')?arg('group'):undefined,apply:a.includes('--apply')});
 for(const c of r.conflicts)console.error(`CONFLICT ${c.id} ${c.file} ${c.reason}`);
 console.log(`${r.selected} hunks, ${r.conflicts.length} conflicts`);process.exitCode=r.conflicts.length?1:0;
}

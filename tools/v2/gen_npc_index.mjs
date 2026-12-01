import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fromInterimNpc } from '../../js/shared/v2/npc.js';

export function generateNpcIndex(root=new URL('../../',import.meta.url)) {
  const dir=new URL('content/v2/npc/',root);
  const files=fs.readdirSync(dir).filter(f=>/^n\d{2}_[a-z0-9_]+\.json$/.test(f)).sort();
  if(files.length!==80)throw Error(`Expected 80 NPC profiles; found ${files.length}`);
  const rows=files.map(file=>{
    const row=fromInterimNpc(JSON.parse(fs.readFileSync(new URL(file,dir),'utf8')));
    if(row?.ok===false)throw Error(`${file}: ${row.code}`);
    return {...row,interimFile:`content/v2/npc/${file}`};
  }).sort((a,b)=>a.row-b.row);
  if(new Set(rows.map(r=>r.id)).size!==80||rows.some((r,i)=>r.row!==i+1)||rows.filter(r=>r.kept).length!==23||Array.from({length:8},(_,i)=>rows.filter(r=>r.zone===`K${i+1}`).length).some(n=>n!==10))throw Error('NPC roster invariant');
  return {version:1,owner:'G0',schema:{rows:'array',lookKits:'array'},rowOwners:{rows:'G13a/G12',lookKits:'D4'},rows,lookKits:[]};
}
export function serializeNpcIndex(root){return JSON.stringify(generateNpcIndex(root),null,2)+'\n';}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const target=new URL('../../content/v2/npc_index.json',import.meta.url),output=serializeNpcIndex();
  if(process.argv.includes('--check')){
    if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==output){process.stderr.write('npc_index.json is stale; run node tools/v2/gen_npc_index.mjs\n');process.exitCode=1;}
    else process.stdout.write('NPC index: 80/80, deterministic output matches\n');
  } else {fs.writeFileSync(fileURLToPath(target),output);process.stdout.write('NPC index: 80/80 written\n');}
}

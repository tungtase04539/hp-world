import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUDGET, PROFILES } from '../../js/gfx/budget.js';
import { residentBytes, fitsBudget, chainBytes, predictFormat, mapKind, rowMapKinds } from '../../js/gfx/tex_formats.js';
import { readRules } from './texproc.mjs';
export const CAPS={desktop:{astc:false,bptc:true,s3tc:true,etc2:false,etc1:false},phone:{astc:true,bptc:false,s3tc:false,etc2:true,etc1:true}};
export function budgetTable(rows,rules) {
  const budget={profiles:BUDGET,rules},table=[];
  for(const profile of PROFILES)for(const [capsName,caps]of Object.entries(CAPS)) {
    const all=residentBytes(rows,profile,caps,budget),lookup=new Map(all.rows.map(r=>[r.uid,r]));
    const sort=(a,b)=>lookup.get(b.uid).bytes-lookup.get(a.uid).bytes||a.uid.localeCompare(b.uid);
    const mats=rows.filter(r=>!['decal','poster','mask'].includes(r.kind)).sort(sort).slice(0,40),decals=rows.filter(r=>['decal','poster'].includes(r.kind)).sort(sort).slice(0,20),selected=[...mats,...decals];
    const worst=fitsBudget(selected,profile,caps,budget);let fitting=null;
    if(!worst.fits)for(let extra=1;extra<16;extra++) {
      let bytes=0;const sizes=[];
      for(const row of selected){const v=lookup.get(row.uid).variant,w=Math.max(1,v.w>>extra),h=Math.max(1,v.h>>extra),levels=Math.floor(Math.log2(Math.max(w,h)))+1;
        for(const map of rowMapKinds(row))bytes+=chainBytes(w,h,levels,predictFormat(mapKind(row,map),caps),row.maps?.[map]?.layers??1);sizes.push(Math.max(w,h));}
      if(bytes<=worst.limit){fitting={extraSkipLevels:extra,maxTopSize:Math.max(...sizes),bytes};break;}
    }
    table.push({profile,caps:capsName,limitMiB:BUDGET[profile].gfx2TexMiB,worstMiB:worst.MiB,bytes:worst.bytes,fits:worst.fits,overBytes:worst.overBytes,counts:{materials:mats.length,decals:decals.length},selected:selected.map(r=>r.uid),fitting,rows:all.rows});
  }
  return {version:1,assumption:'40 heaviest non-decal materials + 20 decal/poster rows; masks not included in that cell selection',table,pass:table.every(t=>t.fits)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2),get=k=>args[args.indexOf(k)+1];if(!args.includes('--catalog')||!args.includes('--out'))throw Error('Usage: --catalog rows.json --out budget.json');
  const catalog=JSON.parse(await fs.readFile(get('--catalog'),'utf8')),result=budgetTable(catalog.rows??catalog,await readRules());await fs.writeFile(get('--out'),JSON.stringify(result,null,2));
  console.table(result.table.map(({profile,caps,limitMiB,worstMiB,fits,fitting})=>({profile,caps,limitMiB,worstMiB:+worstMiB.toFixed(3),fits,fitting:fitting?.maxTopSize??null})));if(!result.pass)process.exitCode=1;
}

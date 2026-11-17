// VETCAM2: all Meshy player/NPC variants, immutable pin; DIAG camera at 8 m.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = path.resolve(process.argv[2] || 'E');
const pin = /ASSETS_SHA\s*=\s*'([a-f0-9]+)'/.exec(fs.readFileSync(path.join(root,'js/assets.js'),'utf8'))[1];
const git = args => execFileSync('git', args, {cwd:root,timeout:60000,maxBuffer:300e6});
const files = git(['ls-tree','-r','--name-only',pin,'--','assets','assets_lite']).toString().trim().split('\n')
  .filter(p=>/^(assets|assets_lite)\/(N1_(Nam|Nu)|n2\/[^/]+|n2s\/[^/]+|npc4_P\d_l\d_f\d)\.glb$/.test(p));
fs.mkdirSync(path.join(out,'ranking'),{recursive:true});
const rows=[];
for (const [i,p] of files.entries()) {
  const target=path.join(out,'base',p);fs.mkdirSync(path.dirname(target),{recursive:true});
  if(!fs.existsSync(target))fs.writeFileSync(target,git(['show',pin+':'+p]));
  const prefix=path.join(out,'ranking',p.replaceAll('/','_').replace('.glb',''));
  const log=execFileSync(process.execPath,[path.join(root,'tools/qa/vetcam2/render2.mjs'),target,prefix,'150','clamp:1.5','6'],{cwd:root,timeout:180000,maxBuffer:1e6}).toString().trim();
  rows.push({path:p,...JSON.parse(log)});
  fs.writeFileSync(path.join(out,'ranking.json'),JSON.stringify({pin,distanceM:8,height:720,focalPx:1200,pxPerM:150,variant:'clamp:1.5',ss:6,rows:rows.toSorted((a,b)=>b.bleedPct-a.bleedPct||a.path.localeCompare(b.path))},null,2)+'\n');
  console.log(`${i+1}/${files.length} ${p}: ${rows.at(-1).bleedPct}%`);
}

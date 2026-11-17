// Attached DIAG sampling/threshold at focal length 1200 px: 6, 8 and 20 metres.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const out=path.resolve(process.argv[2]||'E'),rows=[];
fs.mkdirSync(path.join(out,'speckle'),{recursive:true});
for(const model of JSON.parse(fs.readFileSync(path.join(out,'selected.json'))))for(const tier of ['assets','assets_lite'])for(const distance of [6,8,20]){
  const row={path:tier+'/'+model,distance,pxPerM:1200/distance};
  for(const arm of ['base','candidate']){
    const prefix=path.join(out,'speckle',[arm,tier,model.replace('.glb',''),distance+'m'].join('_'));
    const log=execFileSync(process.execPath,[fileURLToPath(new URL('./render2.mjs',import.meta.url)),path.join(out,arm,tier,model),prefix,String(row.pxPerM),'clamp:1.5','6'],{timeout:180000,maxBuffer:1e6}).toString();
    row[arm]=JSON.parse(log.trim());
  }
  row.reduction=1-row.candidate.bleedPx/row.base.bleedPx;row.pass=row.reduction>=.8;
  rows.push(row);console.log(row.path,distance,row.base.bleedPct,'→',row.candidate.bleedPct,'reduction',row.reduction);
}
fs.writeFileSync(path.join(out,'speckle.json'),JSON.stringify({method:'DIAG unlit bind pose; linear mip; 6x mip-zero reference; >48/255',rows},null,2)+'\n');

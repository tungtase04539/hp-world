import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG2');
const prior='C:/Users/Admin/hp-world-work/phaseD/jobs/wt/GBG1/jobs-out/GBG1';
const priorProvenance=JSON.parse(fs.readFileSync(path.join(prior,'provenance.json')));
const baseTree=path.join(prior,'base'),assets=path.join(out,'assets-cache');
const git=(...args)=>execFileSync('git',args,{timeout:60000,maxBuffer:32*1024*1024,encoding:'utf8'}).trim();
const sha=s=>createHash('sha256').update(s).digest('hex');
const verify=(ref,root,paths)=>{
 const entries=git('ls-tree','-rz',ref,'--',...paths).split('\0').filter(Boolean),rows=[];
 for(const line of entries){
  const m=line.match(/^\d+ blob ([a-f0-9]+)\t(.+)$/);if(!m)continue;
  const [,expected,file]=m,data=fs.readFileSync(path.join(root,file));
  const actual=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
  assert.equal(actual,expected,'Pinned file differs: '+file);rows.push({file,gitBlob:actual,bytes:data.length});
 }
 return rows;
};
const report=fs.readFileSync('docs/GBG1_REPORT.md','utf8');
const followup=report.slice(report.indexOf('## GBG1FUFU'));
const match=followup.match(/<<'AA_PRELOAD'\r?\n([\s\S]*?)\r?\nAA_PRELOAD/);assert.ok(match);
const preload=match[1]+'\n';
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'fixed-final.mjs'),preload);
if(!fs.existsSync(assets)){
 fs.mkdirSync(assets);const tar=path.join(out,'pinned-assets.tar'),fd=fs.openSync(tar,'wx');
 try{execFileSync('git',['archive',priorProvenance.assets,'assets_lite','assets/horizon','assets/audio','assets/n2s'],{timeout:300000,stdio:['ignore',fd,'inherit']});}finally{fs.closeSync(fd);}
 execFileSync('C:/Windows/System32/tar.exe',['-xf',tar,'-C',assets],{timeout:300000,stdio:'inherit'});fs.unlinkSync(tar);
}
const inputs=['js/gfx/street/place.js','js/gfx/street/context.js','js/gfx/street/kerb.js','js/gfx/street/stalls.js',
 'tools/qa/gfx/xb2ch_probe.mjs','tools/qa/gfx/golden.mjs','tools/qa/gfx/xb2ch_compare.mjs',
 'tools/qa/gfx/xb5b_accept.mjs','tools/gfx/street_timing.mjs','js/gfx/budget.js','tools/qa/gfx/golden_scenes.json'];
const result={schema:'hp.gbg2.provenance/1',at:new Date().toISOString(),head:git('rev-parse','HEAD'),noibo:git('rev-parse','noibo'),
 base:priorProvenance.base,baseTree,assets,assetPin:priorProvenance.assets,node:process.version,
 plan:{file:'docs/GBG1_REPORT.md',section:'GBG1FUFU',sha256:sha(report),preloadSha256:sha(preload),
  missingRequestedPaths:['docs/GBG1FUFU_REPORT.md','docs/GBG1FU_REPORT.md']},
 files:Object.fromEntries(inputs.map(p=>[p,sha(fs.readFileSync(p))])),
 baseRuntime:verify(priorProvenance.base,baseTree,['js','lib','content','css','index.html','assets','assets_lite']),
 pinnedAssets:verify(priorProvenance.assets,assets,['assets_lite','assets/horizon','assets/audio','assets/n2s']),
 pw:'C:/Users/Admin/hp-world-work/rev-XB4HFUFU-function/pw/node_modules/playwright-core/index.mjs',
 chrome:'C:/Program Files/Google/Chrome/Application/chrome.exe'};
for(const p of [result.pw,result.chrome])assert.ok(fs.existsSync(p),p);
fs.writeFileSync(path.join(out,'provenance.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({base:result.base,head:result.head,baseRuntimeFiles:result.baseRuntime.length,pinnedAssets:result.pinnedAssets.length,preloadSha256:result.plan.preloadSha256}));

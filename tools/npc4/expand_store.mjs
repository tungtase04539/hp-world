// Commit only runtime GLBs to the shared assets branch, without checkout/push.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/npc4/expand';
const git=(args,options={})=>execFileSync('git',args,{encoding:'utf8',windowsHide:true,...options}).trim();
const files=['assets','assets_lite'].flatMap(folder=>fs.readdirSync(folder).filter(f=>/^npc4_.*\.glb$/.test(f)).map(f=>folder+'/'+f));
const blobs=files.map(p=>[p,git(['hash-object','-w',p])]);
let sha;
for(let attempt=0;attempt<5;attempt++){
 const parent=git(['rev-parse','refs/heads/assets-storage']);
 const env={...process.env,GIT_INDEX_FILE:root+'/assets.index'};
 git(['read-tree',parent],{env});
 for(const [p,b] of blobs)git(['update-index','--add','--cacheinfo','100644',b,p],{env});
 const tree=git(['write-tree'],{env});
 sha=git(['commit-tree',tree,'-p',parent],{input:'B4: eight occupational NPC bases and near/lite appearance variants\n'});
 try{git(['update-ref','refs/heads/assets-storage',sha,parent]);break;}catch(e){if(attempt===4)throw e;}
}
const f='js/assets.js';let s=fs.readFileSync(f,'utf8').replace(/const ASSETS_SHA = '[0-9a-f]+';/,"const ASSETS_SHA = '"+sha+"';");fs.writeFileSync(f,s);
const report={sha,files:blobs.map(([file,blob])=>({file,blob,bytes:fs.statSync(file).size})),pushed:false};fs.writeFileSync(root+'/assets_commit.json',JSON.stringify(report,null,2));console.log(JSON.stringify({sha,files:files.length,bytes:report.files.reduce((n,f)=>n+f.bytes,0),pushed:false}));

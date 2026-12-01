import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const out=path.resolve('jobs-out/GBG2'),p=JSON.parse(fs.readFileSync(path.join(out,'provenance.json')));
assert.ok(process.env.HPWORLD_GPU_LOCK_DGPU,'gpulock CLI required');
process.env.HPW_GPU_SLOTS='1';process.env.PW_PATH=pathToFileURL(p.pw).href;
process.env.GBG1_BASE_TREE=p.baseTree;process.env.GBG1_ASSET_TREE=p.assets;
const source=fs.readFileSync('docs/GBG1_REPORT.md','utf8').split('## GBG1FUFU')[1];
const recipe=source.match(/<<'AA_RUN'\r?\n([\s\S]*?)\r?\nAA_RUN/)[1]+'\n';
const nativeRecipe=recipe.replace("import path from 'node:path';","import path from 'node:path';\nimport {pathToFileURL} from 'node:url';")
 .replace("'--import',path.join(out,'fixed-final.mjs')","'--import',pathToFileURL(path.join(out,'fixed-final.mjs')).href");
assert.notEqual(nativeRecipe,recipe,'Windows preload URL adaptation');
const commands=[];
for(const tier of [3,1]){
 const dir=path.join(out,'aa-native-t'+tier);fs.mkdirSync(dir);
 fs.copyFileSync(path.join(out,'fixed-final.mjs'),path.join(dir,'fixed-final.mjs'));
 const script=path.join(dir,'recipe-run.mjs'),code=tier===3?nativeRecipe:nativeRecipe.replace("'--tier','3'","'--tier','1'");
 assert.ok(tier===3||code!==nativeRecipe);fs.writeFileSync(script,code);
 const fd=fs.openSync(path.join(dir,'recipe-run.log'),'wx'),startedAt=new Date().toISOString();let result;
 try{result=spawnSync(process.execPath,[script],{timeout:4800000,env:{...process.env,GBG1_AA_OUT:dir},stdio:['ignore',fd,fd],windowsHide:true});}
 finally{fs.closeSync(fd);}
 const row={tier,startedAt,finishedAt:new Date().toISOString(),status:result.status,signal:result.signal,error:result.error?.message,
  timeoutMs:4800000,recipeSha256:createHash('sha256').update(code).digest('hex')};
 commands.push(row);fs.writeFileSync(path.join(out,'aa-native-tiers.json'),JSON.stringify(commands,null,2)+'\n');console.log(JSON.stringify(row));
}
if(commands.some(r=>r.status!==0||r.error))process.exitCode=1;

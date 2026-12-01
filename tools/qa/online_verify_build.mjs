import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildPages} from '../build_pages.mjs';
const manifest=JSON.parse(fs.readFileSync('tools/pages_manifest.json','utf8'));
const results=[];
// Both sites must describe the same source snapshot even if a later QA commit
// lands while the first site's assets are being copied.
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
for(const project of ['phocang','haiphong3d']) {
 const m=structuredClone(manifest);m.targetProject=project;
 const out=`C:/Users/Admin/AppData/Local/Temp/hp-online-verify-${project}${process.env.ONLINE_VERIFY_BUILD_SUFFIX||''}`;
 const r=buildPages({manifest:m,out,commit});
 const config=fs.readFileSync(out+'/js/server-config.js','utf8'),main=fs.readFileSync(out+'/js/main.js','utf8');
 assert.equal(config.includes('wss://play.phocang.app'),project==='phocang');
 assert.match(main,project==='phocang'?/NET_DEFAULT_ON\s*=\s*true/:/NET_DEFAULT_ON\s*=\s*false/);
 results.push({project,sha:r.sha,out,summary:r.summary,errors:r.errors});
 const evidence=path.resolve(process.env.ONLINE_VERIFY_OUT||'phaseD/qa/online-verify');fs.mkdirSync(evidence,{recursive:true});
 fs.writeFileSync(path.join(evidence,'build'+(process.env.ONLINE_VERIFY_BUILD_SUFFIX||'')+'.json'),JSON.stringify(results,null,2));
 console.log(project,JSON.stringify(r.summary));
}

import {execFileSync} from 'node:child_process';
import {buildPages} from '../build_pages.mjs';
const commit=process.argv[2] || 'HEAD';
const base=JSON.parse(execFileSync('git',['show',`${commit}:tools/pages_manifest.json`],{encoding:'utf8'}));
for(const [name,online] of [['solo',false],['online',true]]) {
 const manifest=structuredClone(base);
 if(online){manifest.targetProject='phocang';manifest.sites.push({project:'phocang',url:'https://phocang.app/',publicSolo:false});}
 const r=buildPages({commit,manifest,out:`C:/Users/Admin/hp-world-work/phaseD/buildguard-evidence/${name}`});
 console.log(JSON.stringify({name,sha:r.sha,summary:r.summary,errors:r.errors}));
}

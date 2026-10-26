import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {buildPages} from '../../tools/build_pages.mjs';
import {wranglerConfig} from '../../tools/deploy_pages.mjs';
const sha='efb633de4e7e4df3cd3efeebdf63db8a42b2b205';
const base=fs.existsSync('phaseD/rel/smoke/build.json')?JSON.parse(fs.readFileSync('phaseD/rel/smoke/build.json')).base:'C:/Users/Admin/hp-world-work/rel/dry-'+new Date().toISOString().replace(/[:.]/g,'-');
const original=JSON.parse(execFileSync('git',['show',sha+':tools/pages_manifest.json'],{encoding:'utf8',maxBuffer:5e6}));
const results=[];
for(let [project,url,solo] of [['haiphong3d',original.sites[0].url,true],['phocang','https://phocang.app/',true]]){
 if(project==='haiphong3d' && fs.existsSync('phaseD/rel/smoke/build.json')){const prev=JSON.parse(fs.readFileSync('phaseD/rel/smoke/build.json'));results.push(prev.results[0]);continue;}
 const manifest=structuredClone(original);manifest.targetProject=project;if(project==='phocang'&&process.argv.includes('--online-check'))solo=false;manifest.sites=[{project,url,publicSolo:solo,active:true}];
 const r=buildPages({commit:sha,out:base+'/'+project+'/dist',manifest});
 const wc=wranglerConfig(project,r.out);fs.writeFileSync(wc.file,JSON.stringify(wc.config,null,2)+'\n');
 const html=fs.readFileSync(r.out+'/index.html','utf8');
 results.push({project,url,publicSolo:solo,sha,out:r.out,config:wc.file,summary:r.summary,meta:html.split('\n').filter(l=>/canonical|og:url|og:image/.test(l)),mode:fs.readFileSync(r.out+'/js/site_mode.js','utf8')});
 fs.writeFileSync('phaseD/rel/smoke/build.json',JSON.stringify({base,sha,results},null,2));
 console.log(project,JSON.stringify(r.summary));
}

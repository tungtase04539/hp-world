// No production connections. Compare the tested image and both immutable build
// snapshots to current product sources, allowing later QA/documentation commits.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const out=path.resolve(process.env.FIN_ASSETS_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/fin-assets'),image='hp-fin-assets:local';
const script=`import fs from 'node:fs';import {createHash} from 'node:crypto';const files={};for(const root of ['server/src','js','content','css','assets/talent'])for(const f of fs.readdirSync('/app/'+root,{recursive:true,withFileTypes:true}))if(f.isFile()){const absolute=f.parentPath+'/'+f.name;files[absolute.slice(5)]=createHash('sha256').update(fs.readFileSync(absolute)).digest('hex');}console.log(JSON.stringify(files));`;
const opts={encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024};
const files=JSON.parse(execFileSync('docker',['run','--rm','--network','none','--read-only',image,'node','--input-type=module','-e',script],opts)),mismatches=[];
for(const [file,hash]of Object.entries(files))if(createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==hash)mismatches.push(file);
const sites=['phocang','haiphong3d'].map(site=>{
 const build=JSON.parse(fs.readFileSync(path.join(out,'final-'+site+'.build.json'),'utf8'));
 const version=JSON.parse(fs.readFileSync(path.join(out,'final-'+site,'version.json'),'utf8'));
 const changed=execFileSync('git',['diff','--name-only',version.sha,'HEAD','--','js','css','content','lib','assets','index.html','sw.js','manifest.json','tools/build_pages.mjs','tools/pages_manifest.json','tools/release_asset_refs.mjs'],opts).trim();
 return {site,sha:version.sha,markerSha:build.sha,changedProductPaths:changed?changed.split(/\r?\n/):[]};
});
const result={image,imageId:execFileSync('docker',['image','inspect',image,'--format','{{.Id}}'],opts).trim(),filesCompared:Object.keys(files).length,mismatches,sites};
fs.writeFileSync(path.join(out,'product-equivalence.json'),JSON.stringify(result,null,2));
assert.deepEqual(mismatches,[]);for(const site of sites)assert.deepEqual(site.changedProductPaths,[]);
console.log(JSON.stringify(result));

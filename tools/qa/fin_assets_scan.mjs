import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {checkReleaseAssetRefs} from '../release_asset_refs.mjs';
import {parseIpRemoved} from '../asset_urls.mjs';
const [directory,port,output]=process.argv.slice(2), root=path.resolve(directory);
const files=fs.readdirSync(root,{recursive:true}).filter(p=>fs.statSync(path.join(root,p)).isFile()).map(p=>p.replaceAll('\\','/'));
const text=new Map(files.filter(p=>/\.(?:js|json|css|html)$/.test(p)).map(p=>[p,fs.readFileSync(path.join(root,p),'utf8')]));
const version=JSON.parse(text.get('version.json'));
const assets=execFileSync('git',['show',`${version.sha}:js/assets.js`],{encoding:'utf8'});
const internalAudio=text.has('content/audio/manifest.json')&&JSON.parse(text.get('content/audio/manifest.json')).production===false;
const refs=checkReleaseAssetRefs(text,new Set(files),{ipRemoved:parseIpRemoved(assets),internalAudio});
const result={sha:version.sha,files:files.length,...refs,http:[]};
result.dynamicTemplates=[];
for(const [file,source] of text)for(const match of source.matchAll(/(?:assets(?:_lite)?|content)\/[A-Za-z0-9_./${}\-]+\.(?:glb|png|webp|svg|json)/g))if(match[0].includes('${'))result.dynamicTemplates.push({file,template:match[0]});
// Test every emitted path, including all finite expansions of dynamic GLB,
// atlas, icon, illustration, font and horizon catalogs. No invented 404 probes.
let next=0;
await Promise.all(Array.from({length:8},async()=>{while(next<files.length){const file=files[next++];const r=await fetch(`http://127.0.0.1:${port}/`+file,{method:'HEAD'});result.http.push({path:file,status:r.status,bytes:Number(r.headers.get('content-length'))});}}));
result.failed=result.http.filter(r=>r.status!==200||r.bytes!==fs.statSync(path.join(root,r.path)).size);
fs.writeFileSync(output,JSON.stringify(result,null,2));
console.log(JSON.stringify({sha:result.sha,files:result.files,checked:refs.checked.length,deferredAudio:refs.deferred.length,missing:refs.missing,failed:result.failed}));
assert.equal(refs.missing.length,0);assert.equal(result.failed.length,0);

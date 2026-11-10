import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const out=path.resolve('jobs-out/GBG1'),shared='C:/Users/Admin/hp-world-work/dot1/node_modules',target=path.join(out,'deps/node_modules');
const link=(from,to)=>{if(!fs.existsSync(to))fs.symlinkSync(from,to,'junction');};
const extra=path.join(out,'deps-webpush/node_modules/web-push');if(fs.existsSync(extra))link(extra,path.join(target,'web-push'));
for(const entry of fs.readdirSync(shared,{withFileTypes:true})){
 if(entry.name.startsWith('.')||!entry.isDirectory())continue;
 const from=path.join(shared,entry.name),to=path.join(target,entry.name);
 if(entry.name.startsWith('@')){
  fs.mkdirSync(to,{recursive:true});
  for(const child of fs.readdirSync(from,{withFileTypes:true}))if(child.isDirectory())link(path.join(from,child.name),path.join(to,child.name));
 }else link(from,to);
}
for(const root of [process.cwd(),'C:/Users/Admin/hp-world-work/phaseD/jobs/GBG1-base']){
 const p=path.join(root,'server/node_modules');
 if(fs.existsSync(p)){
  if(!fs.lstatSync(p).isSymbolicLink())throw Error('Expected only an owned dependency junction: '+p);
  const current=fs.realpathSync(p);if(![shared,target].some(t=>path.resolve(t).toLowerCase()===path.resolve(current).toLowerCase()))throw Error('Unexpected dependency target');
  fs.unlinkSync(p);
 }
 fs.symlinkSync(target,p,'junction');
}
const require=createRequire(path.join(target,'package.json')),packages={};
for(const name of ['sharp','@electric-sql/pglite','ws','jose','pg','uWebSockets.js','web-push']){
 const resolved=require.resolve(name),parts=resolved.replaceAll('\\','/').split('/'),at=parts.lastIndexOf('node_modules'),pkg=parts.slice(0,at+1+(name.startsWith('@')?2:1)).join('/')+'/package.json';
 packages[name]={resolved,version:JSON.parse(fs.readFileSync(pkg,'utf8')).version};
}
fs.writeFileSync(path.join(out,'dependencies.json'),JSON.stringify({shared,packages,isolatedSharp:true},null,2)+'\n');console.log(JSON.stringify(packages,null,2));

// Recover missing local binaries from an existing Pages artifact, after checking
// every byte against the product's pinned Git object or audio catalog digest.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {catalog} from '../../js/audio_catalog.js';
const source='C:/Users/Admin/hp-world-work/pages/dist',out='C:/Users/Admin/hp-world-work/jobs-out/ACT1/evidence/assets.json';
const sha=fs.readFileSync('js/assets.js','utf8').match(/export const ASSETS_SHA = '([^']+)'/)[1];
const tree=execFileSync('git',['ls-tree','-r',sha,'assets','assets_lite'],{encoding:'utf8',maxBuffer:5e6});
const expected=new Map(tree.trim().split('\n').map(l=>{const m=l.match(/^\d+ blob (\w+)\t(.+)$/);return m?[m[2],m[1]]:[];}));
const audio=new Map(catalog.entries.flatMap(e=>[e.full,e.lite]).map(e=>[e.path,e.sha256]));
const report={source,pinned:sha,linked:[],existingMismatch:[],missing:[]};
function walk(dir){for(const e of fs.readdirSync(path.join(source,dir),{withFileTypes:true})){const rel=dir+'/'+e.name;if(e.isDirectory())walk(rel);else if(/\.glb$|\/audio\/|\/horizon\//.test(rel)){
  const target=path.resolve(rel),from=path.join(source,rel),data=fs.readFileSync(from),gitHash=createHash('sha1').update(Buffer.from('blob '+data.length+'\0')).update(data).digest('hex'),digest=createHash('sha256').update(data).digest('hex');
  if(gitHash!==expected.get(rel)&&digest!==audio.get(rel)){report.missing.push({rel,reason:'artifact does not match pin'});continue;}
  if(fs.existsSync(target)){const actual=fs.readFileSync(target);if(!actual.equals(data))report.existingMismatch.push(rel);continue;}
  fs.mkdirSync(path.dirname(target),{recursive:true});fs.linkSync(from,target);report.linked.push({rel,bytes:data.length,gitHash,sha256:digest});
}}}
walk('assets');walk('assets_lite');fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify({linked:report.linked.length,existingMismatch:report.existingMismatch,missing:report.missing}));

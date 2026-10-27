// Restore exact immutable sparse assets so existing tests execute their cases.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parseAssetsSha} from '../asset_urls.mjs';
const sha=parseAssetsSha(fs.readFileSync('js/assets.js','utf8'));
const files=execFileSync('git',['ls-tree','-r','--name-only',sha,'--','assets/n2','assets_lite/n2'],{encoding:'utf8'}).trim().split(/\r?\n/).filter(f=>f.endsWith('.glb'));
const rows=[];
for(const [revision,file]of [...files.map(f=>[sha,f]),['HEAD','audit/facade_fp.json']]){
 const blob=execFileSync('git',['cat-file','blob',`${revision}:${file}`],{maxBuffer:64*1024**2});
 const existed=fs.existsSync(file);
 if(existed&&!fs.readFileSync(file).equals(blob))throw Error('Existing fixture differs: '+file);
 if(!existed){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,blob);}
 rows.push({file,revision,existed,bytes:blob.length,sha256:createHash('sha256').update(blob).digest('hex')});
}
const out=process.env.FINAL_REG1_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov9c';fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'sparse-fixtures.json'),JSON.stringify(rows,null,2));
console.log('Restored '+rows.length+' exact Git blobs; no skip predicates or assertions changed.');

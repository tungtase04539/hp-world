// Establish whether a build-tool-only correction changes the browser payload.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const out=path.resolve(process.env.FIN_ASSETS_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/fin-assets');
const result=[];
for(const site of ['phocang','haiphong3d']){
 const original=path.join(out,'tested-'+site),current=path.join(out,'final-'+site);
 const files=root=>fs.readdirSync(root,{recursive:true}).filter(f=>fs.statSync(path.join(root,f)).isFile()).map(f=>f.split(path.sep).join('/')).sort();
 const old=files(original),now=files(current);assert.deepEqual(now,old);
 const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 const changed=now.filter(file=>hash(path.join(original,file))!==hash(path.join(current,file)));
 assert.deepEqual(changed,['version.json']);
 result.push({site,filesCompared:now.length,changed,original:JSON.parse(fs.readFileSync(path.join(original,'version.json'),'utf8')),current:JSON.parse(fs.readFileSync(path.join(current,'version.json'),'utf8'))});
}
fs.writeFileSync(path.join(out,'artifact-equivalence.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify(result));

// The standard CLI scans js/**/*.js; include every added QA/report text too.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {scanBrandText,brandHits} from '../../../ci_brand_grep.mjs';
const root=path.resolve(process.argv[2]),rows=[];
for(const rel of fs.readdirSync(root,{recursive:true}).sort()){
  const file=path.join(root,rel);if(!fs.statSync(file).isFile())continue;
  const bytes=fs.readFileSync(file),source=bytes.toString('utf8');
  const result=/\.m?js$/.test(rel)?scanBrandText(rel,source,[]):{hits:brandHits(source)};
  rows.push({file:rel,sha256:createHash('sha256').update(bytes).digest('hex'),hits:result.hits});
}
const result={pass:rows.length>0&&rows.every(r=>!r.hits.length),files:rows};
console.log(JSON.stringify(result,null,2));process.exitCode=result.pass?0:1;

// Compact numeric traces without dropping measured frames. Run after summaries.
import fs from 'node:fs';
import path from 'node:path';
import {OUT,save} from './act1_common.mjs';
const dir=path.join(OUT,'evidence');
const round=value=>typeof value==='number'&&Number.isFinite(value)?Math.round(value*1e7)/1e7:Array.isArray(value)?value.map(round):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,round(v)])):value;
for(const file of fs.readdirSync(dir).filter(f=>/^(base|final|smoke)-kite(?:-images)?\.json$/.test(f))){
  const target=path.join(dir,file),data=JSON.parse(fs.readFileSync(target,'utf8'));
  for(const run of data.runs){
    if(!run.rows?.length||Array.isArray(run.rows[0]))continue;
    const columns=Object.keys(run.rows[0]);run.columns=columns;run.rows=run.rows.map(row=>columns.map(k=>round(row[k])));
  }
  data.storage='Rows are column-ordered arrays. Numeric trace values rounded to 1e-7; original aggregate gates retained.';save(target,data);
}
for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){const target=path.join(dir,file);save(target,JSON.parse(fs.readFileSync(target,'utf8')));}
let bytes=0;function walk(folder){for(const e of fs.readdirSync(folder,{withFileTypes:true})){const file=path.join(folder,e.name);if(e.isDirectory())walk(file);else bytes+=fs.statSync(file).size;}}walk(dir);
console.log(JSON.stringify({bytes,limit:30*1024*1024,pass:bytes<=30*1024*1024}));
if(bytes>30*1024*1024)process.exitCode=1;

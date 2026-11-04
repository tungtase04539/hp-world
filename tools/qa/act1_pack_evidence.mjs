// Compact numeric traces without dropping measured frames. Run after summaries.
import fs from 'node:fs';
import path from 'node:path';
import {deflateRawSync} from 'node:zlib';
import {OUT,save} from './act1_common.mjs';
const dir=path.join(OUT,'evidence');
const round=value=>typeof value==='number'&&Number.isFinite(value)?Math.round(value*1e7)/1e7:Array.isArray(value)?value.map(round):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,round(v)])):value;
for(const file of fs.readdirSync(dir).filter(f=>/^(base|final|smoke|candidate\d+)-kite(?:-images)?\.json$/.test(f))){
  const target=path.join(dir,file),data=JSON.parse(fs.readFileSync(target,'utf8'));
  for(const run of data.runs){
    if(!run.rows?.length)continue;
    if(!Array.isArray(run.rows[0])){const columns=Object.keys(run.rows[0]);run.columns=columns;run.rows=run.rows.map(row=>columns.map(k=>round(row[k])));}
    run.rowCount=run.rows.length;run.rowsDeflate=deflateRawSync(Buffer.from(JSON.stringify(run.rows)),{level:9}).toString('base64');delete run.rows;
  }
  data.storage='rowsDeflate is raw-deflate/base64 JSON, column-ordered arrays; all measured frames retained, values rounded to 1e-7, original aggregate gates retained. Decode with tools/qa/act1_trace.mjs.';save(target,data);
}
for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){const target=path.join(dir,file);save(target,JSON.parse(fs.readFileSync(target,'utf8')));}
for(const file of ['fps.json','candidate1-fps.json','interrupted2-fps.json']){
  const target=path.join(dir,file);if(!fs.existsSync(target))continue;const data=JSON.parse(fs.readFileSync(target,'utf8'));
  for(const run of data.runs)if(run.sample?.dt){run.sample.dtDeflate=deflateRawSync(Buffer.from(JSON.stringify(run.sample.dt)),{level:9}).toString('base64');delete run.sample.dt;}
  data.storage='sample.dtDeflate is raw-deflate/base64 JSON; all original frame times and aggregate results retained.';save(target,data);
}
for(const file of fs.readdirSync(path.join(dir,'logs')).filter(f=>f.endsWith('.log'))){
  const target=path.join(dir,'logs',file),buffer=fs.readFileSync(target);
  if(buffer[0]===255&&buffer[1]===254)try{fs.writeFileSync(target,buffer.toString('utf16le').replace(/^\uFEFF/,''),'utf8');}catch(error){if(error.code!=='EBUSY')throw error;}
}
let bytes=0;function walk(folder){for(const e of fs.readdirSync(folder,{withFileTypes:true})){const file=path.join(folder,e.name);if(e.isDirectory())walk(file);else bytes+=fs.statSync(file).size;}}walk(dir);
console.log(JSON.stringify({bytes,limit:30*1024*1024,pass:bytes<=30*1024*1024}));
if(bytes>30*1024*1024)process.exitCode=1;

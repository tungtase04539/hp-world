import fs from 'node:fs';
import {inflateRawSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
export function traceRows(run){
  const rows=run.rows??JSON.parse(inflateRawSync(Buffer.from(run.rowsDeflate,'base64')).toString('utf8'));
  return run.columns?rows.map(row=>Object.fromEntries(run.columns.map((key,i)=>[key,row[i]]))):rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  for(const run of data.runs){
    if(run.rows||run.rowsDeflate){run.rows=traceRows(run);delete run.rowsDeflate;delete run.columns;}
    if(run.sample?.dtDeflate){run.sample.dt=JSON.parse(inflateRawSync(Buffer.from(run.sample.dtDeflate,'base64')).toString('utf8'));delete run.sample.dtDeflate;}
  }
  process.stdout.write(JSON.stringify(data));
}

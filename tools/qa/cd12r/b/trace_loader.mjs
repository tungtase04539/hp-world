// Record every file actually loaded, including dynamic imports and the frozen
// observer's generated traffic module. Canonicalization is validated by Python.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export async function load(url,context,next){
  const result=await next(url,context);
  if(url.startsWith('file:')){
    const filename=fileURLToPath(url),source=result.source==null?null:Buffer.from(result.source);
    const row={url,filename,format:result.format,fileHash:hash(fs.readFileSync(filename)),
      loadedHash:source&&hash(source)};
    if(filename.endsWith('/traffic_instr.mjs')){
      const root=process.env.ROOT.replace(/\/$/,'')+'/';
      const original=fs.readFileSync(root+'js/traffic.js','utf8');
      const rewritten=original.replace(/from '\.\/([^']+)'/g,(_m,f)=>`from '${new URL('js/'+f,'file://'+root).href}'`);
      const expected=(rewritten+'\nexport function reseed(seed) { _seed = seed >>> 0; }\n')
        .replace('collision=true;break;','if(globalThis.__tdCollide)globalThis.__tdCollide(a,b);collision=true;break;');
      row.original=root+'js/traffic.js';row.transformationValid=hash(expected)===row.fileHash&&row.fileHash===row.loadedHash;
    }
    fs.appendFileSync(process.env.CD12RB_TRACE,JSON.stringify(row)+'\n');
  }
  return result;
}

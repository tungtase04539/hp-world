import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
const hash=x=>createHash('sha256').update(x).digest('hex');
export async function load(url,ctx,next){
  const result=await next(url,ctx);
  const u=new URL(url);
  let diskHash=null;
  if(u.protocol==='file:')diskHash=hash(fs.readFileSync(fileURLToPath(u)));
  let generated=null;
  if(u.protocol==='file:'&&u.pathname.endsWith('/traffic_instr.mjs')){
    const root=process.env.ROOT.replace(/\/$/,'')+'/';
    const original=root+'js/traffic.js';
    const source=fs.readFileSync(original,'utf8');
    const absolute=source.replace(/from '\.\/([^']+)'/g,(_m,f)=>`from '${pathToFileURL(root+'js/'+f).href}'`);
    const seeded=absolute+'\nexport function reseed(seed) { _seed = seed >>> 0; }\n';
    const expected=seeded.replace('collision=true;break;', 'if(globalThis.__tdCollide)globalThis.__tdCollide(a,b);collision=true;break;');
    if(Buffer.from(result.source).toString('utf8')!==expected)throw Error('unknown headline instrumentation');
    generated={origin:original,originHash:hash(source),verifiedTransform:'frozen --instr absolute imports + reseed + rollback callback'};
  }
  fs.appendFileSync(process.env.CD12RA_TRACE,JSON.stringify({url,format:result.format,diskHash,loadedHash:result.source==null?null:hash(result.source),generated})+'\n');
  return result;
}

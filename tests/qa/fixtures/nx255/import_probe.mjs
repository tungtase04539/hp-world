// Owned child preload: observe tile reads without importing the placement test.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {syncBuiltinESMExports} from 'node:module';

const readFileSync=fs.readFileSync;
const dir=process.env.CITYX_DATA_DIR||new URL('../../../../content/cityx/',import.meta.url);
const root=typeof dir==='string'?dir:fileURLToPath(dir);
const manifest=JSON.parse(readFileSync(path.join(root,'manifest.json')));
const tiles=new Set(manifest.tiles.map(row=>path.resolve(root,row.file)));
let reads=0;
fs.readFileSync=function(file,...args){
  const name=file instanceof URL?fileURLToPath(file):file;
  if(typeof name==='string'&&tiles.has(path.resolve(name)))reads++;
  return Reflect.apply(readFileSync,this,[file,...args]);
};
syncBuiltinESMExports();
process.once('exit',()=>{
  console.log(`NX255_IMPORT_READS ${JSON.stringify({reads,tiles:tiles.size,rss:process.memoryUsage().rss,maxRSS:process.resourceUsage().maxRSS})}`);
});

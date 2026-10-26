// Derive a new immutable browser-compatible dataset; preserve source payloads.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {encode,decode} from './format.mjs';
const [source,target]=process.argv.slice(2);
if(!source||!target)throw Error('Usage: transcode.mjs SOURCE NEW_TARGET');
await fs.mkdir(target);await fs.mkdir(path.join(target,'tiles'));await fs.mkdir(path.join(target,'assets_tiles'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const indexRaw=await fs.readFile(path.join(source,'tiles/index.json'));
const index=JSON.parse(indexRaw),next={};let bytes=0;
for(const [id,meta]of Object.entries(index)){
 if(!/^-?\d+_-?\d+$/.test(id))throw Error('Invalid tile ID');
 const old=await fs.readFile(path.join(source,'assets_tiles',id+'.bin'));
 if(old.length!==meta.bytes||sha(old)!==meta.sha256)throw Error('Source checksum mismatch: '+id);
 const tile=decode(old),bin=encode(tile,{codec:'gzip'});
 if(JSON.stringify(decode(bin))!==JSON.stringify(tile))throw Error('Lossless roundtrip failed');
 next[id]={...meta,bytes:bin.length,sha256:sha(bin)};bytes+=bin.length;
 await fs.writeFile(path.join(target,'assets_tiles',id+'.bin'),bin);
}
await fs.writeFile(path.join(target,'tiles/index.json'),JSON.stringify(next,null,2));
const manifest=JSON.parse(await fs.readFile(path.join(source,'tiles/manifest.json'),'utf8'));
manifest.bytes=bytes;manifest.MB=bytes/1e6;
manifest.transcode={codec:'HPDT v1 codec 2 gzip',sourceIndexSHA256:sha(indexRaw),tiles:Object.keys(next).length,payloadBytes:bytes};
await fs.writeFile(path.join(target,'tiles/manifest.json'),JSON.stringify(manifest,null,2));
await fs.copyFile(path.join(source,'tiles/LICENSE.txt'),path.join(target,'tiles/LICENSE.txt'));
console.log(JSON.stringify(manifest.transcode));

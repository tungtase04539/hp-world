// Validate paired KTX2 payloads at the immutable asset pin, in one git batch.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const MAGIC=[0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a];
export function checkKtx2Assets(root,sha) {
  const manifest=new URL('content/gfx/textures.json',root);if(!fs.existsSync(manifest))return {files:0};
  const m=JSON.parse(fs.readFileSync(manifest));if(m.version!==1||!Array.isArray(m.files)||!Array.isArray(m.rows))throw Error('Invalid KTX2 manifest version/files/rows');
  const paths=new Set(m.files.map(f=>f.path));if(paths.size!==m.files.length)throw Error('Duplicate KTX2 paths');
  let bytes=0;
  for(const f of m.files) {
    if(!/^(assets|assets_lite)\/gfx\/tex\/[a-z0-9_-]+\/[a-z0-9_.-]+\.(albedo|nrao|mask)\.ktx2$/.test(f.path))throw Error(`Unsafe KTX2 path ${f.path}`);
    if(!Number.isSafeInteger(f.bytes)||f.bytes<MAGIC.length||!(/^[0-9a-f]{64}$/).test(f.sha256))throw Error(`Invalid KTX2 file metadata ${f.path}`);
    const twin=f.path.startsWith('assets/')?f.path.replace('assets/','assets_lite/'):f.path.replace('assets_lite/','assets/');if(!paths.has(twin))throw Error(`Missing KTX2 twin ${twin}`);bytes+=f.bytes;
  }
  const uids=new Set();
  for(const row of m.rows){
    if(typeof row.uid!=='string'||uids.has(row.uid))throw Error('Duplicate or missing KTX2 row uid');uids.add(row.uid);
    if(!row.maps||!Object.keys(row.maps).length)throw Error('KTX2 row missing maps');
    for(const [kind,map]of Object.entries(row.maps)){
      if(!['albedo','nrao','mask'].includes(kind)||!paths.has(map.full)||!paths.has(map.lite))throw Error(`KTX2 row references missing file ${row.uid}`);
      if(!map.full.startsWith('assets/')||map.lite!==map.full.replace('assets/','assets_lite/')||!map.full.endsWith('.'+kind+'.ktx2'))throw Error(`KTX2 row map path/twin mismatch ${row.uid}`);
    }
  }
  if(!m.files.length)return {files:0,rows:m.rows.length,bytes:0};
  const data=execFileSync('git',['cat-file','--batch'],{cwd:root,input:m.files.map(f=>`${sha}:${f.path}\n`).join(''),maxBuffer:bytes+m.files.length*256+1048576});
  let offset=0;
  for(const f of m.files){const end=data.indexOf(10,offset),header=data.subarray(offset,end).toString(),match=header.match(/^[0-9a-f]+ blob (\d+)$/);if(!match)throw Error(`Missing KTX2 blob ${f.path}`);
    const n=Number(match[1]),blob=data.subarray(end+1,end+1+n);offset=end+n+2;if(n!==f.bytes||createHash('sha256').update(blob).digest('hex')!==f.sha256)throw Error(`KTX2 mismatch ${f.path}`);if(!MAGIC.every((v,i)=>blob[i]===v))throw Error(`Invalid KTX2 magic ${f.path}`);
  }
  return {files:paths.size,rows:m.rows.length,bytes};
}

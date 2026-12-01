import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { sha256, SET_RE, readJson } from './lib.mjs';
export async function hashFile(file) { const hash=crypto.createHash('sha256'); for await(const b of fs.createReadStream(file))hash.update(b); return hash.digest('hex'); }
export function readKey(file) { const key=fs.readFileSync(file); if(key.length!==32)throw new Error('Expected a 32-byte encryption key'); return key; }
export function openBytes(bytes,key,magic='HPDB1') {
 if(bytes.length<33||bytes.subarray(0,5).toString()!==magic)throw new Error('Invalid encrypted archive');
 const d=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(5,17));d.setAuthTag(bytes.subarray(-16));return Buffer.concat([d.update(bytes.subarray(17,-16)),d.final()]);
}
export function sealBytes(bytes,key,magic='HPDB1') {const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);return Buffer.concat([Buffer.from(magic),iv,c.update(bytes),c.final(),c.getAuthTag()]);}
export async function authenticate(file,key,magic='HPDB1') {
 const size=fs.statSync(file).size;if(size<33)throw new Error('Short encrypted archive');
 const fd=fs.openSync(file,'r'),header=Buffer.alloc(17),tag=Buffer.alloc(16);
 try{fs.readSync(fd,header,0,17,0);fs.readSync(fd,tag,0,16,size-16);}finally{fs.closeSync(fd);}
 if(header.subarray(0,5).toString()!==magic)throw new Error('Invalid archive header');
 const d=crypto.createDecipheriv('aes-256-gcm',key,header.subarray(5));d.setAuthTag(tag);
 if(size>33)for await(const bytes of fs.createReadStream(file,{start:17,end:size-17}))d.update(bytes);
 d.final();return true;
}
export async function encryptedOutput(file,key,produce) {
 const tmp=file+'.partial';if(fs.existsSync(file)||fs.existsSync(tmp))throw new Error('Archive already exists');
 fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv),out=fs.createWriteStream(tmp,{flags:'wx',mode:0o600});
 out.write(Buffer.concat([Buffer.from('HPDB1'),iv]));
 const copying=pipeline(cipher,out);copying.catch(()=>{});
 try{await produce(cipher);if(!cipher.writableEnded)cipher.end();await copying;fs.appendFileSync(tmp,cipher.getAuthTag());const fd=fs.openSync(tmp,'r+');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(tmp,file);}catch{cipher.destroy();out.destroy();await copying.catch(()=>{});fs.rmSync(tmp,{force:true});throw new Error('Encrypted dump failed');}
}
export function walkFiles(dir,prefix='') {
 return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
  const rel=prefix+e.name,full=path.join(dir,e.name);if(e.isSymbolicLink())throw new Error('Symlink forbidden in archive');
  if(e.isDirectory())return walkFiles(full,rel+'/');if(!e.isFile())throw new Error('Non-regular archive member');return [rel];
 });
}
export function validMember(name,set) {
 return name===`game-${set}.dump.enc`||name===`auth-${set}.dump.enc`||name===`storage-${set}/manifest.enc`||new RegExp(`^storage-${set}/[a-f0-9]{32}\\.png\\.enc$`).test(name);
}
export async function verifySet(dir,expectedHash,{allowMissingAuth=false}={}) {
 if(fs.lstatSync(dir).isSymbolicLink()||!fs.statSync(dir).isDirectory())throw new Error('Regular set directory required');
 const base=path.basename(dir);const set=base.startsWith('set-')?base.slice(4):readJson(path.join(dir,'identity.json'),{}).set;
 if(!SET_RE.test(set||''))throw new Error('Invalid set directory');
 const file=path.join(dir,`manifest-${set}.json`);if(fs.lstatSync(file).isSymbolicLink())throw new Error('Symlink manifest refused');const bytes=fs.readFileSync(file);
 if(expectedHash&&sha256(bytes)!==expectedHash)throw new Error('Manifest hash mismatch');
 const m=JSON.parse(bytes);if(m.version!==1||m.set!==set||!Array.isArray(m.files))throw new Error('Invalid manifest');
 const names=new Set();
 walkFiles(dir); // reject parent-directory symlinks before reading any listed member
 for(const e of m.files){if(!validMember(e.name,set)||names.has(e.name)||!Number.isSafeInteger(e.bytes)||e.bytes<33||!/^[a-f0-9]{64}$/.test(e.sha256))throw new Error('Invalid manifest member');names.add(e.name);
  const full=path.join(dir,e.name);if(fs.lstatSync(full).isSymbolicLink()||!fs.statSync(full).isFile()||fs.statSync(full).size!==e.bytes||await hashFile(full)!==e.sha256)throw new Error('Ciphertext hash mismatch');
 }
 if(!names.has(`game-${set}.dump.enc`)||!names.has(`storage-${set}/manifest.enc`)||!allowMissingAuth&&!names.has(`auth-${set}.dump.enc`))throw new Error('Incomplete archive set');
 const actual=walkFiles(dir).filter(n=>n!==`manifest-${set}.json`&&n!=='manifest.sha256');
 if(actual.some(n=>!names.has(n)))throw new Error('Unexpected archive member');
 return {manifest:m,manifestSha256:sha256(bytes)};
}
export async function authenticateSet(dir,m,key) {for(const f of m.files)await authenticate(path.join(dir,f.name),key,f.name.startsWith('storage-')?'HPIM1':'HPDB1');}

// Encrypt local volume bytes and authenticate complete sets without a network request.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {Writable} from 'node:stream';
const hash=async file=>{const h=crypto.createHash('sha256');await pipeline(fs.createReadStream(file),h);return h.digest('hex');};
const key=()=>{const b=fs.readFileSync(process.env.BACKUP_KEY_FILE);if(b.length!==32)throw Error();return b;};
async function authenticate(file,magic){
  const size=fs.statSync(file).size;if(size<34)throw Error();
  const fd=fs.openSync(file,'r'),head=Buffer.alloc(17),tag=Buffer.alloc(16);
  try{fs.readSync(fd,head,0,17,0);fs.readSync(fd,tag,0,16,size-16);}finally{fs.closeSync(fd);}
  if(head.subarray(0,5).toString()!==magic)throw Error();
  const d=crypto.createDecipheriv('aes-256-gcm',key(),head.subarray(5));d.setAuthTag(tag);
  await pipeline(fs.createReadStream(file,{start:17,end:size-17}),d,new Writable({write(_b,_e,cb){cb();}}));
}
function walk(dir,prefix=''){
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
    if(e.isSymbolicLink())throw Error();
    const n=prefix+e.name;
    return e.isDirectory()?walk(path.join(dir,e.name),n+'/'):e.isFile()?[n]:[];
  }).sort();
}
export async function verifySet(dir){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  const files=walk(dir).filter(n=>n!=='manifest.json');
  if(!files.includes('game.dump.enc')||!files.includes('storage/manifest.enc')||JSON.stringify(files)!==JSON.stringify(Object.keys(manifest)))throw Error();
  for(const n of files)if(await hash(path.join(dir,n))!==manifest[n])throw Error();
  await authenticate(path.join(dir,'game.dump.enc'),'HPDB1');
  if(files.includes('gamedata.tar.enc'))await authenticate(path.join(dir,'gamedata.tar.enc'),'HPFS1');
}
export async function retain(root,keep){
  if(!Number.isSafeInteger(keep)||keep<1)throw Error();
  const real=fs.realpathSync(root);
  const names=fs.readdirSync(real).filter(n=>/^set-\d{8}T\d{9}Z$/.test(n)).sort().reverse();
  for(const n of names.slice(keep)){
    const target=path.join(real,n),s=fs.lstatSync(target);
    if(s.isSymbolicLink()||!s.isDirectory()||path.dirname(fs.realpathSync(target))!==real)throw Error();
    // Only completed sets created by this kit are eligible; never partial evidence.
    if(!fs.existsSync(path.join(target,'manifest.json')))continue;
    fs.rmSync(target,{recursive:true});
  }
}
export async function run(action,file,arg){
  if(action==='seal'){
    const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);
    const out=fs.createWriteStream(file+'.partial',{flags:'wx',mode:0o600});out.write(Buffer.concat([Buffer.from('HPFS1'),iv]));
    await pipeline(process.stdin,c,out);fs.appendFileSync(file+'.partial',c.getAuthTag());fs.renameSync(file+'.partial',file);
  }else if(action==='open'){
    await authenticate(file,'HPFS1');
    const bytes=fs.readFileSync(file),d=crypto.createDecipheriv('aes-256-gcm',key(),bytes.subarray(5,17));d.setAuthTag(bytes.subarray(-16));
    process.stdout.write(Buffer.concat([d.update(bytes.subarray(17,-16)),d.final()]));
  }else if(action==='manifest'){
    const manifest={};for(const n of walk(file))manifest[n]=await hash(path.join(file,n));
    fs.writeFileSync(path.join(file,'manifest.json'),JSON.stringify(manifest)+'\n',{flag:'wx',mode:0o600});
  }else if(action==='verify')await verifySet(file);
  else if(action==='retain')await retain(file,Number(arg));
  else throw Error();
}
import {fileURLToPath} from 'node:url';
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{await run(...process.argv.slice(2));}catch{console.error('Backup set operation failed; output suppressed');process.exitCode=1;}
}

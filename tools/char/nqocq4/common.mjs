import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export {PATHS,facts16,sha256,jsonBytes,ustar,untar} from '../nqocq2/bundle.mjs';
import {sha256,jsonBytes} from '../nqocq2/bundle.mjs';
export const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
export const BASE='d5d3464759205afd2d73020cf5d58c1bb8a2a3fa';
export const R1='9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e';
export const P2='76247b71f3fe1efbebd1c60a36cace698ab9333a';
export const PREVIOUS='/Users/macstudio/hp-world-work/jobs-out/NQOCQ2F';
export const need=(ok,message)=>{if(!ok)throw Error('NQOCQ4 '+message);};
export const json=async file=>JSON.parse(await fs.readFile(file,'utf8'));
export const save=async(file,value)=>{await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,jsonBytes(value));};
export const git=args=>execFileSync('git',args,{cwd:ROOT,timeout:60000,maxBuffer:256*1048576});
export const fingerprint=async file=>{const bytes=await fs.readFile(file);return{file,bytes:bytes.length,sha256:sha256(bytes)};};
export function imageRoles(glb){const g=glb.json,m=g.materials[g.meshes[0].primitives[0].material];return{base:g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source,normal:g.textures[m.normalTexture.index].source,MR:g.textures[m.pbrMetallicRoughness.metallicRoughnessTexture.index].source};}
export const parse=args=>{const options={};for(let i=0;i<args.length;i++){need(/^--[a-z-]+$/.test(args[i]),'expected --key value');const key=args[i].slice(2);options[key]=args[i+1]?.startsWith('--')||i+1===args.length?true:args[++i];}return options;};

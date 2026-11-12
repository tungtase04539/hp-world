#!/usr/bin/env node
/** A Git archive with the same local runtime payloads as the comparison checkout. */
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {collectGlbUrls,liteOf} from '../../asset_urls.mjs';

const exec=promisify(execFile);
const roots=['assets','assets_lite','node_modules','server/node_modules','tools/qa/node_modules'];
const present=file=>{try{return fs.lstatSync(file);}catch(error){if(error.code==='ENOENT')return null;throw error;}};
async function command(file,args,cwd){return (await exec(file,args,{cwd,encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024})).stdout.trim();}
function requiredInputs(tree){
  const read=rel=>fs.readFileSync(path.join(tree,rel),'utf8');
  const required=new Set(collectGlbUrls(read).flatMap(rel=>[rel,liteOf(rel)]));
  const manifest=path.join(tree,'content/horizon/manifest.json');
  if(fs.existsSync(manifest))for(const row of JSON.parse(fs.readFileSync(manifest,'utf8')).files??[]){
    if(!/^(assets|assets_lite)\//.test(row.path)||row.path.split('/').includes('..'))throw Error('Invalid runtime input path');
    required.add(row.path);
  }
  return required;
}
function requireInputs(like,required){
  const missing=[...required].filter(rel=>{try{return !fs.statSync(path.join(like,rel)).isFile();}catch{return true;}});
  if(missing.length)throw Error(`Missing runtime inputs in --like (${missing.length}): ${missing.slice(0,20).join(', ')}`);
}
function countFiles(file,ancestors=new Set()){
  const real=fs.realpathSync(file),stat=fs.statSync(real);
  if(stat.isFile())return 1;
  if(!stat.isDirectory())throw Error('Unsupported runtime input: '+file);
  if(ancestors.has(real))throw Error('Cyclic runtime input: '+file);
  const next=new Set(ancestors).add(real);
  return fs.readdirSync(real).reduce((sum,name)=>sum+countFiles(path.join(real,name),next),0);
}

export async function buildBaseTree({sha,like,out}={}) {
  if(!sha||!like||!out)throw Error('Required: --sha <sha> --like <checkout> --out <dir>');
  like=fs.realpathSync(path.resolve(like));out=path.resolve(out);
  const existing=present(out);
  if(existing&&(existing.isSymbolicLink()||!existing.isDirectory()||fs.readdirSync(out).length))throw Error('Refusing non-empty or non-directory --out: '+out);
  if(out===like)throw Error('--out must differ from --like');
  const resolved=await command('git',['rev-parse','--verify','--end-of-options',sha+'^{commit}'],like);
  if(!/^[a-f0-9]{40,64}$/.test(resolved))throw Error('Invalid commit identity');
  requireInputs(like,requiredInputs(like));
  const tracked=new Set((await command('git',['ls-files','-z','--',...roots],like)).split('\0').filter(Boolean));
  const links=[];
  function plan(rel){
    const source=path.join(like,rel),stat=present(source);if(!stat)return;
    const hasTracked=tracked.has(rel)||[...tracked].some(file=>file.startsWith(rel+'/'));
    if(stat.isSymbolicLink()||!hasTracked||rel.endsWith('node_modules')){
      let target;try{target=fs.realpathSync(source);}catch{throw Error('Dangling runtime input: '+rel);}
      links.push({path:rel,target,fileCounts:{like:countFiles(source)}});return;
    }
    if(stat.isDirectory())for(const name of fs.readdirSync(source).sort())plan(rel+'/'+name);
  }
  for(const rel of roots)plan(rel);
  fs.mkdirSync(out,{recursive:true});
  const archive=path.join(out,'.xb10-archive-'+randomUUID()+'.tar');
  try{
    await command('git',['archive','--format=tar','--output',archive,resolved],like);
    await command('tar',['-xf',archive,'-C',out],like);
  }finally{if(fs.existsSync(archive))fs.unlinkSync(archive);}
  // Old reachable commits can request additional payloads absent from today's source.
  requireInputs(like,requiredInputs(out));
  for(const link of links){
    const destination=path.join(out,link.path),archived=present(destination);
    if(archived)fs.rmSync(destination,{recursive:archived.isDirectory(),force:true});
    fs.mkdirSync(path.dirname(destination),{recursive:true});fs.symlinkSync(link.target,destination);
    link.fileCounts.out=countFiles(destination);
    if(link.fileCounts.like!==link.fileCounts.out)throw Error('Runtime input changed while archiving: '+link.path);
  }
  const layout={sha:resolved,links};
  fs.writeFileSync(path.join(out,'base-layout.json'),JSON.stringify(layout,null,2)+'\n');
  return layout;
}
// The golden server rejects links outside its root. Admit only the explicit
// asset-link roots, leaving its default callers and containment checks intact.
export function allowRuntimeInputs(served,tree){
  tree=fs.realpathSync(tree);const links=[];
  function scan(rel){
    const file=path.join(tree,rel),stat=present(file);if(!stat)return;
    if(stat.isSymbolicLink()){
      const target=fs.realpathSync(file);links.push({rel,target,directory:fs.statSync(target).isDirectory()});return;
    }
    if(stat.isDirectory())for(const name of fs.readdirSync(file))scan(rel+'/'+name);
  }
  for(const rel of ['assets','assets_lite'])scan(rel);
  if(!links.length)return;
  const [original]=served.server.listeners('request');
  served.server.removeListener('request',original);
  served.server.on('request',(req,res)=>{
    if(!['GET','HEAD'].includes(req.method))return original(req,res);
    let rel;try{rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '');}catch{return original(req,res);}
    if(!/^assets(?:_lite)?\//.test(rel)||rel.includes('\0')||rel.includes('\\')||rel.split('/').includes('..'))return original(req,res);
    let file=path.join(tree,rel),fallback=false;
    if(!fs.existsSync(file)&&rel.startsWith('assets/')){file=path.join(tree,'assets_lite',rel.slice(7));fallback=true;}
    const actual=path.relative(tree,file).split(path.sep).join('/');
    const link=links.find(row=>actual===row.rel||row.directory&&actual.startsWith(row.rel+'/'));
    if(!link)return original(req,res);
    let stat;try{
      const real=fs.realpathSync(file);stat=fs.statSync(real);
      if(!stat.isFile()||!(real===link.target||link.directory&&real.startsWith(link.target+path.sep)))return original(req,res);
    }catch{return original(req,res);}
    if(fallback){served.assetFallback.count++;if(served.assetFallback.examples.length<30&&!served.assetFallback.examples.includes(rel))served.assetFallback.examples.push(rel);}
    const mime={'.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gz':'application/gzip','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-store'});
    if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
}
async function main(argv){
  const options={};
  for(let i=0;i<argv.length;i++){
    const key=argv[i].replace(/^--/,'');
    if(!['sha','like','out'].includes(key)||options[key]!==undefined||!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Unknown/missing option '+argv[i]);
    options[key]=argv[++i];
  }
  console.log(JSON.stringify(await buildBaseTree(options),null,2));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});

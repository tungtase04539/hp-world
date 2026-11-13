// Offline source ingestion and deterministic, unpublished street-decal handoff.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readImage,writeImage,resizeImage,toLinear,toSRGB} from './texproc.mjs';
import {runIngest} from './ingest.mjs';
import {MAGIC,parseHeader,decodeKtx2} from './ktx2_verify.mjs';
import {checkKtx2Assets} from './ktx2_assets.mjs';

export const PKG='XD3D';
const BASE='079a7d6b7b106f66647e370bc1d227f7f7a529a4';
const SOURCE='gpt-image-2.5-sunburst medium 2048 transparent';
const SELF=fileURLToPath(import.meta.url);
const POLICY=new URL('../../content/gfx/textures.json',import.meta.url);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=value=>JSON.stringify(value,null,2)+'\n';
const byPath=(a,b)=>a.path.localeCompare(b.path);
const byUid=(a,b)=>a.uid.localeCompare(b.uid);
const digest=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
export const ROWS=Object.freeze([
  ['xd3_d_oil_drips',.32,[[30,24,20],[64,46,30]]],
  ['xd3_d_quan_spill',.83,[[179,129,65],[220,185,126]]],
  ['xd3_d_food_grease',.48,[[81,60,30],[143,106,46]]],
  ['xd3_d_wet_wash',.28,[[47,49,48],[98,101,99]]],
  ['xd3_d_market_litter',.90,[[98,122,52],[205,192,154]]],
  ['xd3_d_pole_base',.92,[[62,58,42],[119,91,58]]],
].map(([id,roughnessHint,palette])=>Object.freeze({id,uid:PKG+'/'+id,roughnessHint,palette:Object.freeze(palette.map(c=>Object.freeze(c)))})));
const IDS=new Set(ROWS.map(r=>r.id));
const pathsFor=id=>['assets','assets_lite'].map(prefix=>`${prefix}/gfx/tex/xd3d/${id}.albedo.ktx2`);
const PATHS=new Set(ROWS.flatMap(r=>pathsFor(r.id)));

function readJSON(file){return JSON.parse(fs.readFileSync(file,'utf8'));}
function write(file,bytes){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);}
function unique(values,label){if(new Set(values).size!==values.length)throw Error('Duplicate '+label);}
function samePolicy(fragment,target){
  if(fragment.rulesHash!==target.rulesHash)throw Error('rulesHash mismatch');
  if(!isDeepStrictEqual(fragment.encoder,target.encoder))throw Error('encoder mismatch');
}

// Verify the complete ledger before interpreting PNG or prompt contents.
function sourceLedger(srcDir){
  const expected=new Set([...IDS].map(id=>id+'.png').concat('prompts.jsonl')),records=new Map();
  const lines=fs.readFileSync(path.join(srcDir,'SHA256SUMS'),'utf8').trim().split(/\r?\n/);
  for(const line of lines){
    const match=line.match(/^([a-f0-9]{64}) [ *]([a-z0-9_.-]+)$/);
    if(!match||!expected.has(match[2]))throw Error('Invalid checksum ledger entry: '+line);
    const [,checksum,name]=match;if(records.has(name))throw Error('Duplicate checksum: '+name);
    const bytes=fs.readFileSync(path.join(srcDir,name));if(sha(bytes)!==checksum)throw Error('SHA256 mismatch: '+name);
    records.set(name,{bytes,sha256:checksum});
  }
  for(const name of expected)if(!records.has(name))throw Error('Missing checksum: '+name);
  const prompts=new Map();
  for(const line of records.get('prompts.jsonl').bytes.toString('utf8').trim().split(/\r?\n/)){
    const record=JSON.parse(line);
    if(!IDS.has(record.id)||typeof record.prompt!=='string'||!record.prompt.trim())throw Error('Invalid prompt id/content');
    if(prompts.has(record.id))throw Error('Duplicate prompt: '+record.id);
    if(record.size!=='2048x2048'||record.quality!=='medium'||record.background!=='transparent')throw Error('Prompt source settings mismatch: '+record.id);
    prompts.set(record.id,record.prompt);
  }
  for(const id of IDS)if(!prompts.has(id))throw Error('Missing prompt: '+id);
  return {records,prompts};
}

export function loadSource(id,srcDir){
  if(!IDS.has(id))throw Error('Unknown source id: '+id);
  const {records,prompts}=sourceLedger(srcDir),{bytes,sha256}=records.get(id+'.png');
  if(bytes.length<33||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.toString('ascii',12,16)!=='IHDR'||bytes[24]!==8||bytes[25]!==6)throw Error('Source must be an 8-bit RGBA PNG: '+id);
  const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20);
  if(!w||w!==h||w>2048)throw Error('Source must be square and at most 2048: '+id);
  return readImage(bytes).then(image=>{
    if(image.w!==w||image.h!==h||!image.hasAlpha)throw Error('Source RGBA dimensions mismatch: '+id);
    return {...image,data:new Uint8Array(image.data),provenance:{source:SOURCE,promptSha256:sha(prompts.get(id)),sourceSha256:sha256,ledgerTag:'bulk:'+id}};
  });
}

export async function prepareLite(id,image){
  if(!IDS.has(id))throw Error('Unknown source id: '+id);
  const size=Math.min(256,image.w),resized=await resizeImage(image,size,size);
  if(id!=='xd3_d_market_litter')return resized;
  // At this scale, remove weak matte remnants while keeping the authored
  // half-coverage contour. Full-resolution source alpha is never changed.
  const data=new Uint8Array(resized.data);
  for(let i=3;i<data.length;i+=4){
    const t=Math.max(0,Math.min(1,(data[i]/255-.35)/.3));
    data[i]=Math.round(t*t*(3-2*t)*255);
  }
  return {...resized,data};
}

function validateFragment(fragment){
  if(fragment?.version!==1||!Array.isArray(fragment.files)||!Array.isArray(fragment.rows))throw Error('Invalid fragment version/files/rows');
  samePolicy(fragment,readJSON(POLICY));
  unique(fragment.files.map(f=>f.path),'fragment path');unique(fragment.rows.map(r=>r.uid),'fragment uid');
  for(const file of fragment.files){
    if(!PATHS.has(file.path))throw Error('Non-contract path: '+file.path);
    if(!Number.isSafeInteger(file.bytes)||file.bytes<MAGIC.length||!digest(file.sha256))throw Error('Invalid file bytes/SHA256: '+file.path);
  }
  if(fragment.files.length!==12)throw Error('Fragment needs 12 files with every twin');
  if(fragment.rows.length!==6)throw Error('Fragment needs 6 rows');
  for(const contract of ROWS){
    const row=fragment.rows.find(r=>r.uid===contract.uid);
    if(!row)throw Error('Missing contract uid: '+contract.uid);
    if(row.kind!=='decal'||row.class!=='fabric.canvas'||row.tiling!==false||row.tileM!==2||row.hero!==false||row.lite!==256||row.alphaMeaning!=='coverage')throw Error('Invalid contract row: '+row.uid);
    const maps=row.maps,map=maps?.albedo,[full,lite]=pathsFor(contract.id);
    if(!maps||Object.keys(maps).length!==1||!map||map.full!==full||map.lite!==lite||map.w!==map.h||!Number.isSafeInteger(map.w)||map.w<1||map.layers!==1||map.levels!==Math.floor(Math.log2(map.w))+1)throw Error('Invalid row map/path: '+row.uid);
    const p=row.provenance;
    if(p?.source!==SOURCE||p.ledgerTag!=='bulk:'+contract.id||!digest(p.promptSha256)||!digest(p.sourceSha256)||!p.visualTextCheck?.by||p.visualTextCheck.at!=='2026-11-13'||p.visualTextCheck.result!=='pass')throw Error('Invalid source provenance: '+row.uid);
  }
  return fragment;
}

function validatePayload(file,bytes){
  if(bytes.length!==file.bytes||sha(bytes)!==file.sha256)throw Error('Payload bytes/SHA256 mismatch: '+file.path);
  if(!MAGIC.every((v,i)=>bytes[i]===v))throw Error('Invalid KTX2 magic: '+file.path);
  const header=parseHeader(bytes);
  if(header.vkFormat!==0||header.supercompressionScheme!==1||header.colorModel!==163||header.transfer!==2||!(header.flags&1)||header.faceCount!==1||header.layerCount>1||header.w!==header.h||header.levelCount!==Math.floor(Math.log2(header.w))+1)throw Error('Invalid decal KTX2 header: '+file.path);
  return header;
}

export async function encodeSources(srcDir,out,{jobs=2}={}){
  if(!Number.isInteger(jobs)||jobs<1||jobs>2)throw Error('--jobs must be 1 or 2');
  const rows=[],sources=[],liteSources=[];
  for(const row of ROWS){
    const image=await loadSource(row.id,srcDir);
    if(image.w!==2048||image.h!==2048)throw Error('Production source must be 2048 x 2048: '+row.id);
    const provenance={...image.provenance,visualTextCheck:{by:'GBDC source/contact review (no text/logos)',at:'2026-11-13',result:'pass'}};
    sources.push({id:row.id,uid:row.uid,w:image.w,h:image.h,...image.provenance});
    rows.push({id:row.id,uid:row.uid,pkg:PKG,srcFile:path.resolve(srcDir,row.id+'.png'),srcSha256:image.provenance.sourceSha256,w:2048,h:2048,hasAlpha:true,kind:'decal',class:'fabric.canvas',tiling:false,tileM:2,tint:false,alphaFromDark:false,hero:false,lite:256,liteProfile:'T0',view:'top',tokens:{},metalMask:false,provenance});
    liteSources.push(await prepareLite(row.id,image));
  }
  write(path.join(out,'sources.json'),json(sources));
  const fullOut=path.resolve(out,'full-pass'),liteOut=path.resolve(out,'lite-pass');
  const ingest=async(input,directory)=>{
    const result=await runIngest(input,{srcRoot:path.resolve(srcDir),out:directory,jobs,checkDeterminism:true,contacts:true});
    if(!result.pass)throw Error('Ingest rejected: '+result.results.filter(r=>r.status!=='ok').map(r=>r.uid+':'+r.status).join(', '));
    return result;
  };
  const full=await ingest(rows,fullOut),liteRows=[];
  // The shared policy uses a 512 LITE cap. A source capped at 256 lets the
  // unmodified ingest, encoder, determinism checks and quality gates produce
  // the required smaller twin. LITE source preparation is recorded in QC.
  for(const [index,row]of rows.entries()){
    const srcFile=path.resolve(out,'lite-sources',row.id+'.png');await writeImage(liteSources[index],srcFile);
    liteRows.push({...row,srcFile,srcSha256:sha(fs.readFileSync(srcFile)),w:256,h:256});
  }
  const lite=await ingest(liteRows,liteOut),files=[],results=[];
  samePolicy(full.manifest,lite.manifest);
  for(const row of rows){
    const first=full.results.find(r=>r.row.uid===row.uid),second=lite.results.find(r=>r.row.uid===row.uid);
    const qc={...first.qc,contact:'contact.png',contactColumn:ROWS.findIndex(r=>r.id===row.id)+1,metrics:{full:first.qc.metrics.full,lite:second.qc.metrics.lite},timings:{fullPass:first.qc.timings,litePass:second.qc.timings},liteSource:{w:256,h:256,sha256:second.source.sha256,alphaCoverage:second.qc.alphaCoverage,processing:'linear-light area resize'+(row.id==='xd3_d_market_litter'?'; alpha smoothstep(0.35,0.65)':'')}};
    write(path.join(out,'qc',PKG,row.id+'.json'),json(qc));
    for(const [result,directory,variant]of [[first,fullOut,'full'],[second,liteOut,'lite']]){
      const file=result.files.find(f=>f.path===result.row.maps.albedo[variant]);
      write(path.join(out,file.path),fs.readFileSync(path.join(directory,file.path)));files.push(file);
    }
    results.push({...first,files:files.filter(f=>pathsFor(row.id).includes(f.path)),qc});
  }
  const fragment=validateFragment({...full.manifest,files:files.sort(byPath)});
  for(const row of fragment.rows)for(const variant of ['full','lite']){
    const file=fragment.files.find(f=>f.path===row.maps.albedo[variant]),header=validatePayload(file,fs.readFileSync(path.join(out,file.path))),size=variant==='full'?1024:256;
    if(header.w!==size||header.h!==size)throw Error('Pool dimensions mismatch: '+file.path+' expected '+size);
    (row.maps.albedo.variants??={})[variant]={w:header.w,h:header.h,levels:header.levelCount};
  }
  write(path.join(out,'textures_manifest.json'),json(fragment));
  write(path.join(out,'textures_fragment.json'),json(fragment));
  await writeContact(out,fragment);
  return {manifest:fragment,results,jobs:full.jobs,pass:true};
}

async function writeContact(out,fragment){
  const size=320,w=size*6,h=size*2,data=new Uint8Array(w*h*4);
  for(const [column,row]of ROWS.entries()){
    const entry=fragment.rows.find(r=>r.uid===row.uid),bytes=fs.readFileSync(path.join(out,entry.maps.albedo.full));
    const decoded=(await decodeKtx2(bytes,[0]))[0],image=await resizeImage(decoded,size,size);
    for(let background=0;background<2;background++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(y*size+x)*4,o=((background*size+y)*w+column*size+x)*4,alpha=image.data[i+3]/255;
      const grey=background===0?112:((x%80<2||y%80<2)?173:207);
      for(let c=0;c<3;c++){
        const colour=background===0?grey:grey-[0,4,12][c];
        data[o+c]=Math.round(Math.min(1,toSRGB(toLinear(image.data[i+c]/255)+toLinear(colour/255)*(1-alpha)))*255);
      }
      data[o+3]=255;
    }
  }
  await writeImage({w,h,data},path.join(out,'contact.png'));
}

function field(header,offset,length,value){const bytes=Buffer.from(String(value),'ascii');if(bytes.length>length)throw Error('ustar field overflow');bytes.copy(header,offset);}
function octal(header,offset,length,value){if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid ustar number');field(header,offset,length,value.toString(8).padStart(length-1,'0')+'\0');}
export function createTar(entries){
  const blocks=[];
  for(const [name,input]of [...entries].sort(([a],[b])=>a.localeCompare(b))){
    if(!/^[\x20-\x7e]{1,100}$/.test(name))throw Error('Invalid ustar name');
    const bytes=Buffer.from(input),header=Buffer.alloc(512);
    field(header,0,100,name);octal(header,100,8,0o644);octal(header,108,8,0);octal(header,116,8,0);octal(header,124,12,bytes.length);octal(header,136,12,0);
    header.fill(32,148,156);field(header,156,1,'0');field(header,257,6,'ustar\0');field(header,263,2,'00');octal(header,329,8,0);octal(header,337,8,0);
    const checksum=header.reduce((a,b)=>a+b,0);field(header,148,8,checksum.toString(8).padStart(6,'0')+'\0 ');
    blocks.push(header,bytes,Buffer.alloc((512-bytes.length%512)%512));
  }
  return Buffer.concat([...blocks,Buffer.alloc(1024)]);
}

export function readTar(input){
  const bytes=Buffer.from(input),entries=new Map();let offset=0,ended=false;
  if(bytes.length%512)throw Error('Truncated ustar blocks');
  const string=(h,o,n)=>h.subarray(o,o+n).toString('ascii').replace(/\0.*$/s,'');
  const number=(h,o,n)=>{const text=string(h,o,n).trim();if(!/^[0-7]+$/.test(text))throw Error('Invalid ustar numeric field');const value=parseInt(text,8);if(!Number.isSafeInteger(value))throw Error('Unsafe ustar size');return value;};
  while(offset<bytes.length){
    const header=bytes.subarray(offset,offset+512);
    if(header.every(v=>v===0)){
      if(bytes.length-offset<1024||bytes.subarray(offset).some(v=>v!==0))throw Error('Invalid ustar trailer');ended=true;break;
    }
    const name=string(header,0,100),checksum=number(header,148,8),copy=Buffer.from(header);copy.fill(32,148,156);
    if(copy.reduce((a,b)=>a+b,0)!==checksum)throw Error('ustar checksum mismatch');
    if(!/^[a-zA-Z0-9_.\/-]+$/.test(name)||name.startsWith('/')||name.split('/').some(p=>!p||p==='.'||p==='..'))throw Error('Unsafe tar path: '+name);
    if(entries.has(name))throw Error('Duplicate tar path: '+name);
    if(string(header,257,6)!=='ustar'||string(header,263,2)!=='00'||header[156]!==48||string(header,157,100)||string(header,345,155))throw Error('Unsupported ustar entry: '+name);
    if(number(header,100,8)!==0o644||number(header,108,8)!==0||number(header,116,8)!==0||number(header,136,12)!==0||string(header,265,32)||string(header,297,32)||number(header,329,8)!==0||number(header,337,8)!==0)throw Error('Noncanonical ustar metadata: '+name);
    const size=number(header,124,12),start=offset+512,end=start+size,next=start+Math.ceil(size/512)*512;
    if(size>64*1024**2||next>bytes.length||bytes.subarray(end,next).some(v=>v!==0))throw Error('Invalid ustar payload/padding: '+name);
    entries.set(name,bytes.subarray(start,end));offset=next;
  }
  if(!ended)throw Error('Missing ustar trailer');return entries;
}

export function packBundle(input,out){
  const fragment=validateFragment(readJSON(path.join(input,'textures_fragment.json'))),entries=new Map();
  const canonical={...fragment,files:[...fragment.files].sort(byPath),rows:[...fragment.rows].sort(byUid)};
  for(const file of canonical.files){const bytes=fs.readFileSync(path.join(input,file.path));validatePayload(file,bytes);entries.set(file.path,bytes);}
  const fragmentBytes=Buffer.from(json(canonical)),manifest={schema:'hp.gfx.gbdc-bundle/1',base:BASE,generatorSha256:sha(fs.readFileSync(SELF)),rulesHash:canonical.rulesHash,encoder:canonical.encoder,rows:canonical.rows.map(r=>r.uid),files:canonical.files,fragmentSha256:sha(fragmentBytes),regenerate:'node tools/gfx/decal_gen.mjs build --src <dir> --out <dir>'};
  entries.set('textures_fragment.json',fragmentBytes);entries.set('GBDC_MANIFEST.json',Buffer.from(json(manifest)));
  write(path.join(input,'textures_fragment.json'),fragmentBytes);write(path.join(input,'GBDC_MANIFEST.json'),json(manifest));write(out,createTar(entries));
  return manifest;
}

export function verifyBundle(tar,{gitCheck=false}={}){
  const entries=readTar(fs.readFileSync(tar)),expected=new Set([...PATHS,'textures_fragment.json','GBDC_MANIFEST.json']);
  for(const name of entries.keys())if(!expected.has(name))throw Error('Unexpected extra tar file: '+name);
  for(const name of expected)if(!entries.has(name))throw Error('Missing tar entry/twin: '+name);
  if(entries.size!==14)throw Error('Expected 14 tar entries');
  const manifest=JSON.parse(entries.get('GBDC_MANIFEST.json')),fragment=validateFragment(JSON.parse(entries.get('textures_fragment.json')));
  if(manifest.schema!=='hp.gfx.gbdc-bundle/1'||manifest.base!==BASE||!digest(manifest.generatorSha256))throw Error('Invalid bundle schema/base/generatorSha256');
  if(manifest.fragmentSha256!==sha(entries.get('textures_fragment.json')))throw Error('fragment SHA256 mismatch');
  samePolicy(manifest,fragment);
  const sortedFiles=[...fragment.files].sort(byPath),sortedRows=[...fragment.rows].sort(byUid).map(r=>r.uid);
  if(!isDeepStrictEqual(manifest.files,sortedFiles))throw Error('Manifest files mismatch');
  if(!isDeepStrictEqual(manifest.rows,sortedRows))throw Error('Manifest rows/uid mismatch');
  if(manifest.regenerate!=='node tools/gfx/decal_gen.mjs build --src <dir> --out <dir>')throw Error('Invalid regenerate command');
  let bytes=0;
  for(const file of sortedFiles){
    const header=validatePayload(file,entries.get(file.path));bytes+=file.bytes;
    const row=fragment.rows.find(r=>r.maps.albedo.full===file.path||r.maps.albedo.lite===file.path);
    if(file.path.startsWith('assets/')&&(header.w!==row.maps.albedo.w||header.h!==row.maps.albedo.h||header.levelCount!==row.maps.albedo.levels))throw Error('Fragment map dimensions mismatch: '+file.path);
  }
  let git;
  if(gitCheck){
    const temporary=fs.mkdtempSync(path.join(path.dirname(path.resolve(tar)),'.gbdc-verify-'));
    try{
      for(const file of sortedFiles)write(path.join(temporary,file.path),entries.get(file.path));
      write(path.join(temporary,'content/gfx/textures.json'),json(fragment));
      const run=args=>execFileSync('git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false',...args],{cwd:temporary,encoding:'utf8',timeout:30000,stdio:['pipe','pipe','pipe']}).trim();
      run(['init','-q','--initial-branch=gbdc-verify']);run(['add','--','content/gfx/textures.json',...sortedFiles.map(f=>f.path)]);
      const tree=run(['write-tree']);git=checkKtx2Assets(pathToFileURL(temporary+path.sep),tree);
    }finally{fs.rmSync(temporary,{recursive:true,force:true});}
  }
  return {files:12,rows:6,bytes,sha256:sha(fs.readFileSync(tar)),...(git?{git}:{})};
}

export function mergeFragment(fragmentFile,into){
  const fragment=validateFragment(readJSON(fragmentFile)),target=readJSON(into);samePolicy(fragment,target);
  if(target.version!==1||!Array.isArray(target.files)||!Array.isArray(target.rows))throw Error('Invalid target manifest');
  unique(target.rows.map(r=>r.uid),'target uid');unique(target.files.map(f=>f.path),'target path');
  const rowHits=fragment.rows.filter(r=>target.rows.some(t=>t.uid===r.uid)),fileHits=fragment.files.filter(f=>target.files.some(t=>t.path===f.path));
  if(rowHits.length||fileHits.length){
    if(rowHits.length===6&&fileHits.length===12&&rowHits.every(r=>isDeepStrictEqual(r,target.rows.find(t=>t.uid===r.uid)))&&fileHits.every(f=>isDeepStrictEqual(f,target.files.find(t=>t.path===f.path))))return {changed:false,rows:6,files:12};
    throw Error('Duplicate or partial overlap in target uid/path');
  }
  const merged={...target,files:[...target.files,...fragment.files].sort(byPath),rows:[...target.rows,...fragment.rows].sort(byUid)};
  write(into,json(merged));return {changed:true,rows:6,files:12};
}

// Refresh consumer metadata from an already published, immutable local commit.
// This neither encodes nor changes a payload, path, hash or profile budget.
export function syncPublishedContract(into,assetsSha){
  if(!/^[a-f0-9]{40}$/.test(assetsSha))throw Error('Expected full assets commit SHA');
  const target=readJSON(into),fragment=validateFragment({...target,rows:target.rows.filter(r=>r.uid.startsWith(PKG+'/')),files:target.files.filter(f=>PATHS.has(f.path))});
  unique(target.rows.map(r=>r.uid),'target uid');unique(target.files.map(f=>f.path),'target path');
  for(const row of fragment.rows){
    const map=row.maps.albedo,variants={};
    for(const variant of ['full','lite']){
      const file=fragment.files.find(f=>f.path===map[variant]);
      const bytes=execFileSync('git',['cat-file','blob',assetsSha+':'+file.path],{cwd:new URL('../../',import.meta.url),timeout:10000,maxBuffer:2*1024*1024});
      const header=validatePayload(file,bytes);
      if(variant==='full'&&(header.w!==map.w||header.h!==map.h||header.levelCount!==map.levels))throw Error('Fragment map dimensions mismatch: '+file.path);
      variants[variant]={w:header.w,h:header.h,levels:header.levelCount};
    }
    map.variants=variants;
  }
  const text=json(target),changed=text!==fs.readFileSync(into,'utf8');
  if(changed)write(into,text);
  return {changed,rows:6,files:12};
}

export async function buildBundle(src,out,{jobs=2}={}){
  if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Build output must be a fresh empty directory');
  await encodeSources(src,out,{jobs});
  const tar=path.join(out,'gbdc_art.tar');packBundle(out,tar);return verifyBundle(tar);
}

function options(args,allowed){
  const result={};
  for(let i=0;i<args.length;i++){
    const key=args[i];if(!allowed.includes(key))throw Error('Unknown option: '+key);
    if(Object.hasOwn(result,key))throw Error('Duplicate option: '+key);
    if(key==='--git-check')result[key]=true;
    else{const value=args[++i];if(!value||value.startsWith('--'))throw Error('Missing value: '+key);result[key]=value;}
  }
  return result;
}
async function main(){
  const [command,...args]=process.argv.slice(2),allowed={encode:['--src','--out','--jobs'],build:['--src','--out','--jobs'],pack:['--in','--out'],verify:['--tar','--git-check'],merge:['--fragment','--into'],contract:['--into','--assets-sha']}[command];
  if(!allowed)throw Error('Usage: build/encode --src D --out D [--jobs 1|2]; pack --in D --out T; verify --tar T [--git-check]; merge --fragment F --into M; contract --into M --assets-sha SHA');
  const opts=options(args,allowed),required=command==='pack'?['--in','--out']:command==='verify'?['--tar']:command==='merge'?['--fragment','--into']:command==='contract'?['--into','--assets-sha']:['--src','--out'];
  for(const key of required)if(!opts[key])throw Error('Required option: '+key);
  const jobs=opts['--jobs']===undefined?2:Number(opts['--jobs']);if(!Number.isInteger(jobs)||jobs<1||jobs>2)throw Error('--jobs must be 1 or 2');
  let result;
  if(command==='build')result=await buildBundle(opts['--src'],opts['--out'],{jobs});
  if(command==='encode'){const encoded=await encodeSources(opts['--src'],opts['--out'],{jobs});result={pass:encoded.pass,rows:encoded.manifest.rows.length,files:encoded.manifest.files.length};}
  if(command==='pack'){const manifest=packBundle(opts['--in'],opts['--out']);result={files:manifest.files.length,sha256:sha(fs.readFileSync(opts['--out']))};}
  if(command==='verify')result=verifyBundle(opts['--tar'],{gitCheck:!!opts['--git-check']});
  if(command==='merge')result=mergeFragment(opts['--fragment'],opts['--into']);
  if(command==='contract')result=syncPublishedContract(opts['--into'],opts['--assets-sha']);
  console.log(JSON.stringify(result));
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().catch(error=>{console.error('GBDC: '+error.message);process.exitCode=1;});

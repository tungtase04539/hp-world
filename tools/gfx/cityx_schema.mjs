import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';

export const CITYX_GFX_SCHEMA='hp.gfx.cityx/1';
const HASH=/^[0-9a-f]{64}$/;
const CELL_KEYS=new Set(['key','x','z','buildings','props','junctions','meshes','fronts','alleys','nav','kit']);
const LEGACY_KEYS=new Set(['key','x','z','buildings','props','junctions','meshes','fronts','alleys','nav']);
const TYPES=new Map([['Float32Array',4],['Uint8Array',1],['Uint16Array',2],['Uint32Array',4],['Int8Array',1],['Int16Array',2],['Int32Array',4]]);
const finite=(v,where,errors)=>{
  if(typeof v==='number'){if(!Number.isFinite(v))errors.push(`${where}: non-finite number`);return;}
  if(Array.isArray(v)){v.forEach((x,i)=>finite(x,`${where}[${i}]`,errors));return;}
  if(v&&typeof v==='object')for(const [k,x]of Object.entries(v))finite(x,`${where}.${k}`,errors);
};
const fail=(errors,msg)=>{if(errors.length<100)errors.push(msg);};
function checkBuffer(v,where,errors){
  if(!v||typeof v!=='object'||!TYPES.has(v.type)||typeof v.size!=='number'||!Number.isInteger(v.size)||v.size<1||typeof v.data!=='string'){fail(errors,`${where}: malformed typed buffer`);return;}
  let bytes;try{bytes=Buffer.from(v.data,'base64');}catch{fail(errors,`${where}: invalid base64`);return;}
  if(!bytes.length||bytes.length%TYPES.get(v.type)!==0)fail(errors,`${where}: byte alignment`);
  if(v.size*(bytes.length/TYPES.get(v.type))<0)fail(errors,`${where}: invalid element size`);
}
function checkChunk(c,where,cardKeys,errors){
  if(!c||typeof c!=='object'){fail(errors,`${where}: chunk object required`);return;}
  for(const k of ['positions','normals','uvs','colors','gfxMat','gfxTint','gfxAux','kitBld','index'])if(c[k])checkBuffer(c[k],`${where}.${k}`,errors);
  if(c.index&&c.positions){let ib=Buffer.from(c.index.data,'base64').byteLength/(TYPES.get(c.index.type)||1),vb=Buffer.from(c.positions.data,'base64').byteLength/(TYPES.get(c.positions.type)||1)/(c.positions.size||1);if(ib%3)fail(errors,`${where}: index is not triangles`);if(!Number.isFinite(vb)||vb<0)fail(errors,`${where}: vertex count`);}
  if(c.cardKeys){if(!Array.isArray(c.cardKeys))fail(errors,`${where}.cardKeys: array required`);else for(const k of c.cardKeys)if(typeof k!=='string'||!cardKeys?.has(k))fail(errors,`${where}: unknown card key ${String(k)}`);}
  if(c.uids&&!Array.isArray(c.uids))fail(errors,`${where}.uids: array required`);
}
function checkKit(kit,where,errors){
  if(!kit||typeof kit!=='object'){fail(errors,`${where}: kit object required`);return;}
  if(!Array.isArray(kit.plan))fail(errors,`${where}.plan: array required`);
  if(!Array.isArray(kit.cardKeys))fail(errors,`${where}.cardKeys: array required`);
  const cards=new Set(kit.cardKeys||[]);
  for(const k of kit.cardKeys||[])if(typeof k!=='string'||!k.length)fail(errors,`${where}.cardKeys: invalid reference`);
  for(const k of ['lod1','lod2']){const lod=kit[k];if(!lod||typeof lod!=='object')continue;for(const [name,entry]of Object.entries(lod)){if(!Array.isArray(entry)&&!entry?.chunks)continue;const chunks=Array.isArray(entry)?entry:entry.chunks||[];chunks.forEach((c,i)=>checkChunk(c,`${where}.${k}.${name}[${i}]`,cards,errors));}}
  for(const [i,p]of (kit.plan||[]).entries()){if(!p||typeof p!=='object')fail(errors,`${where}.plan[${i}]: object required`);else{if(typeof p.id!=='string'||!p.id)fail(errors,`${where}.plan[${i}].id`);if(!Number.isInteger(p.fadeIndex)||p.fadeIndex<1)fail(errors,`${where}.plan[${i}].fadeIndex`);if(p.cardKeys&&!Array.isArray(p.cardKeys))fail(errors,`${where}.plan[${i}].cardKeys`);}}
}
function checkCell(cell,where,errors){
  if(!cell||typeof cell!=='object'||Array.isArray(cell)){fail(errors,`${where}: object required`);return;}
  for(const k of LEGACY_KEYS)if(!(k in cell))fail(errors,`${where}: missing legacy key ${k}`);
  for(const k of Object.keys(cell))if(!CELL_KEYS.has(k))fail(errors,`${where}: unknown root key ${k}`);
  if(!Number.isInteger(cell.x)||!Number.isInteger(cell.z)||cell.key!==`${cell.x},${cell.z}`)fail(errors,`${where}: tile identity`);
  for(const k of ['buildings','props','junctions','fronts','alleys','nav'])if(!Array.isArray(cell[k]))fail(errors,`${where}.${k}: legacy array`);
  if(!cell.meshes||typeof cell.meshes!=='object')fail(errors,`${where}.meshes: legacy object`);
  checkKit(cell.kit,`${where}.kit`,errors);
  finite(cell,where,errors);
}
export function validateCityxGfx(value,{dir=null,deep=true}={}){
  const errors=[];
  if(!value||typeof value!=='object'||Array.isArray(value)){return {ok:false,errors:['root: object required']};}
  if(value.schema!==CITYX_GFX_SCHEMA)fail(errors,`root.schema: expected ${CITYX_GFX_SCHEMA}`);
  if(!Array.isArray(value.tiles))fail(errors,'root.tiles: array required');
  for(const k of ['sources','histograms','e6','region'])if(!(k in value))fail(errors,`root: missing ${k}`);
  const seen=new Set();
  for(const [i,t]of (value.tiles||[]).entries()){
    const w=`root.tiles[${i}]`;if(!t||typeof t!=='object'){fail(errors,`${w}: object required`);continue;}
    if(!Number.isInteger(t.x)||!Number.isInteger(t.z)||t.key!==`${t.x},${t.z}`)fail(errors,`${w}: key`);
    if(typeof t.file!=='string'||!/^[-\d]+_[-\d]+\.json\.gz$/.test(t.file))fail(errors,`${w}: file`);
    if(!HASH.test(t.sha256||''))fail(errors,`${w}: sha256`);
    if(!Number.isInteger(t.downloadBytes)||t.downloadBytes<0)fail(errors,`${w}: downloadBytes`);
    if(!Array.isArray(t.tierCosts)||t.tierCosts.length!==4)fail(errors,`${w}: tierCosts`);
    for(const c of t.tierCosts||[])if(!c||!Number.isFinite(c.triangles)||!Number.isFinite(c.bytes))fail(errors,`${w}: cost`);
    if(!t.profileCosts||!['T3','T2','T2M','T1','T0'].every(k=>t.profileCosts[k]))fail(errors,`${w}: profileCosts`);
    if(seen.has(t.file))fail(errors,`${w}: duplicate file`);seen.add(t.file);
    for(const k of ['fullFile','fullSha256','fullBytes'])if(k in t&&t[k]==null)fail(errors,`${w}: null ${k}`);
    if(deep&&dir){const f=path.join(dir,t.file);if(!fs.existsSync(f))fail(errors,`${w}: missing ${t.file}`);else{const b=fs.readFileSync(f);if(b.length!==t.downloadBytes)fail(errors,`${w}: byte count`);if(createHash('sha256').update(b).digest('hex')!==t.sha256)fail(errors,`${w}: content hash`);try{checkCell(JSON.parse(gunzipSync(b)),t.file,errors);}catch(e){fail(errors,`${w}: gzip/json ${e.message}`);}}}
    if(deep&&dir&&t.fullFile){const f=path.join(dir,t.fullFile);if(!fs.existsSync(f))fail(errors,`${w}: missing ${t.fullFile}`);else{const b=fs.readFileSync(f);if(b.length!==t.fullBytes||createHash('sha256').update(b).digest('hex')!==t.fullSha256)fail(errors,`${w}: full hash/bytes`);}}
  }
  finite(value,'root',errors);
  return {ok:errors.length===0,errors,tiles:value.tiles?.length||0};
}

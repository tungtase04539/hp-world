// Package dialects are mapped explicitly. Prose derive/meaning/desc is never interpreted.
import fs from 'node:fs/promises';
import path from 'node:path';
export const PACKAGES=['XD5','XD2-f123','XD2-f456','xd2-f789','XD2-F10-12'];
const kinds={material:'mat',tile:'mat',tileable:'mat',trim:'trim',atlas:'cut',window_atlas:'cut',front:'card',decal:'decal','decal:rgba':'decal','decal:mask':'mask','decal:poster':'poster'};
function entries(object) {return Array.isArray(object)?object.map(row=>[row.id,row]):Object.entries(object??{});}
function bounds(strips) {
  if(!strips)return undefined;
  const rows=Array.isArray(strips)?strips:Object.entries(strips).map(([id,s])=>({id,...s}));
  return rows.map((s,i)=>typeof s==='string'?{id:s,v0:i/rows.length,v1:(i+1)/rows.length}:{id:s.id??s.name??String(i),v0:s.v0??i/rows.length,v1:s.v1??((s.v0??i/rows.length)+(s.h??1/rows.length))});
}
function classify(id,source,kind,rules) {
  if(kind==='trim')return 'trim.sheet';
  if(kind==='cut')return 'door.glass';
  if(['mask','decal','poster','card'].includes(kind))return 'fabric.canvas';
  if(rules.classes[source.class])return source.class;
  for(const [pattern,cls]of rules.adapters.idClasses)if(new RegExp(pattern,'i').test(id))return cls;
  if(rules.adapters.classAliases[source.class])return rules.adapters.classAliases[source.class];
  return null;
}
function visualRecord(pkg,id,source,index,qc,textcheck,packageCheck) {
  let record=source.visual_text_check??source.textCheck??textcheck?.[id]??index.visual_text_check??packageCheck;
  if(pkg==='XD5'&&/pass/i.test(String(source.qc??qc?.[id]??'')))record={by:'Claude Design',at:(index.generated??'').slice(0,10),result:'pass'};
  if(!record)return null;
  if(typeof record==='string') {
    if(!/Claude Design/i.test(record)||!/(?:contact sheet|no legible|no lettering|no markings|checked|pass)/i.test(record)||/\b(?:reject|fail|pending|unchecked)\b/i.test(record))return null;
    const date=record.match(/\d{4}-\d{2}-\d{2}/)?.[0];if(!date)return null;
    return {by:'Claude Design',at:date,result:'pass'};
  }
  const result=record.result??'',by=record.by??record.checked_by,at=record.at??by?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  if(!by||!at||!(/^(pass|ok)$/i.test(result)||/no legible text/i.test(result)))return null;
  return {by:/Claude Design/.test(by)?'Claude Design':by,at,result:'pass'};
}
export function normalisePackage({pkg,index,listing,materials={},decals={},qc={},textcheck={},packageCheck,rules}) {
  const rows=[],exclusions=[],errors=[],warnings=[],listed=new Map(),used=new Set(),files=listing.files??[];
  for(const f of files){if(listed.has(f.file)){errors.push({pkg,file:f.file,code:'DUPLICATE_LISTING'});continue;}listed.set(f.file,f);}
  const materialById=new Map(entries(materials.materials)),decalById=new Map(entries(decals.decals));
  const catalog=entries(index.items??index.images),tokensByFile=new Map(Object.entries(materials.tokens??{}).map(([id,t])=>[t.img,{id,...t}]));
  for(const [id,source] of catalog) {
    const uid=pkg+'/'+id,file=source.file,listedFile=listed.get(file),catalogRow=materialById.get(id)??decalById.get(id)??{};
    if(!/^[a-z0-9_][a-z0-9_.-]*$/i.test(id??'')){errors.push({uid,file,code:'UNSAFE_ID'});continue;}
    if(/^img\/(raw|rejected)\//i.test(file??'')){exclusions.push({pkg,id,file,reason:'original_or_rejected'});used.add(file);continue;}
    if(!listedFile){errors.push({uid,file,code:'NOT_IN_LISTING'});continue;}
    used.add(file);const sourceKind=pkg==='XD5'&&catalogRow.kind?'decal:'+catalogRow.kind:catalogRow.strips?'trim':source.kind??source.type;
    if(sourceKind==='concept'){exclusions.push({pkg,id,file,reason:'look_reference_not_texture'});continue;}
    const kind=kinds[sourceKind];if(!kind){errors.push({uid,file,code:'UNKNOWN_KIND',value:sourceKind});continue;}
    const size=String(source.size??'').match(/^(\d+)\s*[x×]\s*(\d+)$/i);
    if(size&&(Number(size[1])!==listedFile.w||Number(size[2])!==listedFile.h)){errors.push({uid,file,code:'SIZE_MISMATCH',indexSize:source.size,listingSize:[listedFile.w,listedFile.h]});continue;}
    if(![2,6].includes(listedFile.colorType)||listedFile.bitDepth&&listedFile.bitDepth!==8){errors.push({uid,file,code:'UNSUPPORTED_PNG'});continue;}
    const visualTextCheck=visualRecord(pkg,id,source,index,qc,textcheck,packageCheck);
    if(!visualTextCheck){
      const record=source.visual_text_check??source.textCheck??textcheck?.[id];
      const failed=record&&typeof record==='object'&&!Array.isArray(record)&&(record.by??record.checked_by)&&record.at&&/^(fail|reject)/i.test(record.result??'');
      errors.push({uid,file,code:failed?'VISUAL_CHECK_FAIL':'NO_VISUAL_CHECK'});continue;
    }
    const token=tokensByFile.get(file)??{},extra=Array.isArray(source.tokens)?materials[source.tokens[0]]??{}:materials[source.token]??{};
    const cls=classify(id,{...source,...catalogRow},kind,rules);if(!cls){errors.push({uid,file,code:'NO_CLASS_RULE'});continue;}
    const overrides={};for(const [key,value]of Object.entries(catalogRow.tokens??{}))if(typeof value==='number'||Array.isArray(value)||key==='wet')overrides[key]=value;
    if(source.rough)overrides.rough=Array.isArray(source.rough)?source.rough:[source.rough,source.rough];
    if(typeof source.metal==='number')overrides.metal=source.metal;
    if(extra.rough!=null)overrides.rough=Array.isArray(extra.rough)?extra.rough:[extra.rough,extra.rough];
    if(typeof extra.metal==='number')overrides.metal=extra.metal;
    if(extra.normal?.strength!=null)overrides.nrm=extra.normal.strength;
    const pbr=materials.pbrRules?.[token.pbr];if(pbr){if(pbr.roughness)overrides.rough=pbr.roughness;if(pbr.normalStrength!=null)overrides.nrm=pbr.normalStrength;if(pbr.metal!=null)overrides.metal=pbr.metal;}
    const strips=bounds(catalogRow.strips??source.strips??token.strips);
    const tiling=catalogRow.tiling??source.tiling??(kind==='trim'||id==='xd2_fs_rustic_base'?'u':kind==='mat');
    const alphaFromDark=!!(catalogRow.alphaFromDark??source.alphaFromDark??(kind==='mat'&&rules.adapters.alphaFromDarkIds.some(p=>id.includes(p))));
    const hero=['mat','trim'].includes(kind)&&(rules.heroes.prefixes.some(p=>id.startsWith(p))||Object.values(rules.heroes.xd1Classes).includes(cls));
    const defaultLite=cls.startsWith('ground.')||cls.startsWith('wall.')?'T1':'T0';
    if(kind==='trim'&&!strips)warnings.push({uid,code:'NO_NOMINAL_STRIPS'});
    const ledgerTag=(catalogRow.provenance??'').match(/bulk:[a-z0-9_]+/i)?.[0]??'bulk:'+id;
    rows.push({uid,pkg,id,srcFile:file,srcSha256:listedFile.sha256,w:listedFile.w,h:listedFile.h,hasAlpha:listedFile.colorType===6,kind,class:cls,tiling,tileM:catalogRow.tileM??source.tileM??source.tile_m??source.scaleM??token.tileM??extra.tile??null,tint:!!(catalogRow.tint??source.tint??token.tint),alphaFromDark,...(strips?{strips}:{}),hero,lite:catalogRow.lite??null,liteProfile:defaultLite,view:catalogRow.view??(cls.startsWith('ground.')?'top':'wall'),tokens:overrides,metalMask:!!rules.classes[cls].metalMask,provenance:{source:'ai:gpt-image-2.5-sunburst',ledgerTag,visualTextCheck}});
  }
  for(const file of files)if(!used.has(file.file))exclusions.push({pkg,file:file.file,reason:/^img\/(raw|rejected)\//i.test(file.file)?'original_or_rejected':'not_in_index'});
  for(const error of errors)if(error.file&&listed.has(error.file)&&!rows.some(r=>r.srcFile===error.file)&&!exclusions.some(e=>e.file===error.file))exclusions.push({pkg,file:error.file,reason:error.code,refused:true});
  // Every listing entry belongs to exactly one row, exclusion or refusal.
  const counts={};for(const r of rows)counts[r.kind]=(counts[r.kind]??0)+1;
  return {pkg,rows,exclusions,errors,warnings,counts,listed:files.length};
}
async function optional(file,fallback={}) {try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}}
export async function readDesign(design,rules,budget) {
  const results=[];
  for(const pkg of PACKAGES){const dir=path.join(design,pkg),index=await optional(path.join(dir,pkg==='XD2-f123'||pkg==='XD2-F10-12'?'img/index.json':'index.json'),null);if(!index)throw Error(`Missing package index: ${pkg}`);
    const dataFile=pkg==='XD2-f456'?'data/materials_f456.json':pkg==='xd2-f789'?'data/tk_extra.json':'data/materials.json';
    const result=normalisePackage({pkg,index,listing:await optional(path.join(dir,'listing.json'),null),materials:await optional(path.join(dir,dataFile),pkg==='xd2-f789'?await optional(path.join(dir,'data/tokens_extra.json')):{}),decals:await optional(path.join(dir,'data/decals.json')),qc:await optional(path.join(dir,'data/qc.json')),textcheck:await optional(path.join(dir,'qc/textcheck.json')),rules});
    for(const row of result.rows)row.lite??=budget[row.liteProfile].tilingTexRes;
    results.push(result);
  }
  return {rows:results.flatMap(r=>r.rows),exclusions:results.flatMap(r=>r.exclusions),errors:results.flatMap(r=>r.errors),warnings:results.flatMap(r=>r.warnings),packages:results.map(({rows,exclusions,errors,warnings,...r})=>({...r,refused:errors.length,excluded:exclusions.filter(e=>!e.refused).length,warnings:warnings.length}))};
}
export function collisions(rows) {
  const seen=new Map(),duplicateSources=new Map(),ids=[],paths=[];
  for(const row of rows){const key=row.uid.toLowerCase();if(seen.has(key))ids.push([seen.get(key),row.uid]);seen.set(key,row.uid);const list=duplicateSources.get(row.srcSha256)??[];list.push(row.uid);duplicateSources.set(row.srcSha256,list);}
  for(const [hash,uids]of duplicateSources)if(uids.length>1)paths.push({sha256:hash,uids});return {ids,duplicateSources:paths};
}

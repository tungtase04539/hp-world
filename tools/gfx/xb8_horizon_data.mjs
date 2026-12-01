#!/usr/bin/env node
/* XB8a: deterministic, source-backed HLOD palette and dimension bake. */
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname,resolve,relative,join } from 'node:path';

const KITS=['civic','collective_old','f10_suburban','f11_estate','f12_roadside','fr_shop','fr_villa','highrise_new','market','port_warehouse','temple','tube_90s','tube_new','tube_old'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1];};
const hex=s=>{const x=String(s).replace(/^#/,'');return /^[0-9a-f]{6}$/i.test(x)?[parseInt(x.slice(0,2),16),parseInt(x.slice(2,4),16),parseInt(x.slice(4),16)]:null;};
function walk(v,path,fn){if(Array.isArray(v))v.forEach((x,i)=>walk(x,`${path}[${i}]`,fn));else if(v&&typeof v==='object')Object.entries(v).forEach(([k,x])=>walk(x,path?`${path}.${k}`:k,fn));fn(v,path);}
function nums(v){
  if(typeof v==='number'&&Number.isFinite(v))return[v];
  if(Array.isArray(v))return v.flatMap(nums);
  if(!v||typeof v!=='object')return[];
  if(Number.isFinite(v.min)&&Number.isFinite(v.max))return[v.min,v.max];
  if(Number.isFinite(v.a)&&Number.isFinite(v.b))return[v.a,v.b];
  if(v.dist==='discrete'&&v.values&&!Array.isArray(v.values))return Object.keys(v.values).map(Number).filter(Number.isFinite);
  if(v.values)return nums(v.values);
  if(v.v)return nums(v.v);
  return Object.entries(v).filter(([k])=>!['note','step','q','w','weights','sd','mu','mode','sig','sigBucket'].includes(k)).flatMap(([,x])=>nums(x));
}
function range(rows){const n=rows.flatMap(nums);return n.length?[Math.min(...n),Math.max(...n)]:null;}
function valuesFor(doc,keys){const rows=[];walk(doc,'',(v,p)=>{const k=p.split('.').at(-1)?.toLowerCase();if(keys.includes(k))rows.push(v);});return rows;}
function tokensFrom(doc,kind){const rows=[];walk(doc,'',(v,p)=>{const path=p.toLowerCase();const isKind=kind==='roof'?/(roof|lod2\.[^.]+\.roof|rooftop)/.test(path):/(wall|clad|paint|stucco|plaster|facade)/.test(path);if(isKind&&typeof v==='string'&&hex(v))rows.push({hex:v.toUpperCase().replace(/^#/,'#'),rgb:hex(v),source:p});if(isKind&&v&&typeof v==='object'&&!Array.isArray(v))for(const [k,x] of Object.entries(v))if(typeof x==='string'&&hex(x))rows.push({hex:x.toUpperCase().replace(/^#/,'#'),rgb:hex(x),source:`${p}.${k}`});});return rows;}
function unique(rows){const seen=new Set();return rows.filter(x=>{if(seen.has(x.hex))return false;seen.add(x.hex);return true;}).map((x,index)=>({...x,index}));}
function orderedPalette(palette,kind,families){const out=[];for(const family of families){const row=palette.families?.[family];for(const [i,item] of (row?.[kind]||[]).entries())if(hex(item?.[0]))out.push({hex:item[0].toUpperCase(),rgb:hex(item[0]),source:`XD1/data/palettes.json:families.${family}.${kind}[${i}]`});}return out;}
async function main(){
  const design=resolve(arg('--design')||'design'),out=resolve(arg('--out')||'js/gfx/lod/horizon_data.js'),d1=join(design,'XD1','data'),d2=join(design,'XD2','data');
  const sourceFiles=['palettes.json','materials_tk.json'].map(x=>join(d1,x));
  const extra=['f123_materials.json','f456_materials.json','f10_12_shared_materials.json','materials_extra.json'];
  sourceFiles.push(...extra.map(x=>join(d2,x)),...KITS.map(x=>join(d2,'kits',`${x}.json`)));
  const bytes=Object.fromEntries(await Promise.all(sourceFiles.map(async file=>{const b=await readFile(file);return [relative(design,file),{sha256:sha(b),json:JSON.parse(b)}];})));
  const palette=bytes['XD1/data/palettes.json'].json;
  const families=['tube_house','french_shophouse','french_villa','collective_housing','highrise_new','port_warehouse','civic','market_hall','pagoda_generic','suburban_single','townhouse_estate','kiosk_temporary'];
  const kits={};for(const name of KITS)kits[name]=bytes[`XD2/data/kits/${name}.json`].json;
  const walls=unique([...orderedPalette(palette,'walls',families),...KITS.flatMap(k=>tokensFrom(kits[k],'wall'))]);
  const commonRoofs=(palette.families.roofs_common||[]).map((x,i)=>({hex:x[0].toUpperCase(),rgb:hex(x[0]),source:`XD1/data/palettes.json:families.roofs_common[${i}]`}));
  const mats=bytes['XD1/data/materials_tk.json'].json.materials;
  const materialTokens=kind=>mats.filter(x=>x.id.startsWith(kind+'.')).map(x=>({hex:x.albedo_srgb.typ.toUpperCase(),rgb:hex(x.albedo_srgb.typ),source:`XD1/data/materials_tk.json:materials.${x.id}.albedo_srgb.typ`}));
  walls.push(...unique(materialTokens('wall')).filter(x=>!walls.some(y=>y.hex===x.hex)).map((x,i)=>({...x,index:walls.length+i})));
  const roofs=unique([...orderedPalette(palette,'roof',families),...commonRoofs,...KITS.flatMap(k=>tokensFrom(kits[k],'roof')),...materialTokens('roof')]);
  const dimensions={};
  for(const [name,kit] of Object.entries(kits)) {
    const bayRows=valuesFor(kit,['bayw','baywidth','bayl','bay']),heightRows=valuesFor(kit,['storeyh','floorh','upperh','eaveheight','eaveh','colh']);
    if(name.startsWith('tube_'))bayRows.push(kit.footprint.frontage);
    if(name==='fr_villa')bayRows.push(kit.modules.arcade_bay.size[0]);
    if(name==='f12_roadside')bayRows.push(kit.modules.scaffold_bay.size[0]);
    const bay=range(bayRows),height=range(heightRows);
    if(!bay||!height)throw Error('Missing authored HLOD dimensions: '+name);
    dimensions[name]={bayWidth:bay,storeyHeight:height};
  }
  const source=Object.fromEntries(Object.entries(bytes).sort().map(([k,v])=>[k,v.sha256]));
  const data={schema:'hp.gfx.hlod/1',version:1,source:{design:'XB8a-in/design',files:source},roofs,walls,dimensions,nightRules:Object.fromEntries(KITS.map(k=>[k,kits[k].night??null])),kits:Object.fromEntries(KITS.map(k=>[k,{lod:kits[k].lod??null,dimensions:dimensions[k]}]))};
  const text=`/* GENERATED by tools/gfx/xb8_horizon_data.mjs\n * Source SHAs are embedded below; do not edit by hand.\n */\nexport const HLOD_DATA = Object.freeze(${JSON.stringify(data,null,2)});\nexport const HLOD_SCHEMA = HLOD_DATA.schema;\nexport default HLOD_DATA;\n`;
  await mkdir(dirname(out),{recursive:true});await writeFile(out,text);console.log(`${out}\n${sha(text)}\n${KITS.length} kits, ${walls.length} wall tokens, ${roofs.length} roof tokens`);
}
main().catch(e=>{console.error(e.stack||e);process.exitCode=1;});

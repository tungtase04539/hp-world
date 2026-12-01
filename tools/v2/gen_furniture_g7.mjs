// G7 ingestion only. The sole input root is the explicit command-line argument.
import fs from 'node:fs';
import path from 'node:path';
const input=process.argv[2];
if(!input)throw Error('usage: node tools/v2/gen_furniture_g7.mjs <D3/data>');
const read=name=>JSON.parse(fs.readFileSync(path.join(input,name+'.json'),'utf8'));
const furniture=read('furniture'),layouts=read('layouts'),materials=read('materials'),props=read('props');
const houseIds={ward:'ward_bed',tro:'room',canho:'apartment',nhapho:'townhouse'};
const cells=Object.fromEntries(Object.entries(layouts.houses).flatMap(([key,h])=>h.cells.map(cell=>[
 cell.id,{...cell,houseId:houseIds[key],camera:layouts.camera.fixed},
])));
const keys=new Set(Object.values(cells).flatMap(c=>c.rects.map(r=>r.key).filter(Boolean)));
const output={version:1,owner:'G7',schema:{rows:'array',categories:'array',cells:'object',materials:'object',fixtures:'object',seatGroups:'object',frame:'string',camera:'object',budgets:'object',lights:'object'},
 rowOwners:{rows:'G7',categories:'G7',cells:'G7',materials:'G7',fixtures:'G7',seatGroups:'G7'},
 categories:furniture.categories.map(({id,vi,en})=>({id,name:{vi,en}})),
 rows:furniture.items.map(({id,vi,en,cat,family,mount,w,d,h,price,minHome,legacy,flags,parts,tris})=>({
  id,name:{vi,en},category:cat,family,mount,footprint:mount==='floor'?{w,d}:null,height:h,price,minHome:houseIds[minHome],
  legacy:legacy===true,flags,parts,tris,
 })),cells,materials,fixtures:Object.fromEntries([...keys].sort().map(k=>{
  if(!Object.hasOwn(props.parts,k))throw Error('missing_fixture:'+k);return [k,props.parts[k]];
 })),seatGroups:props.seatGroups,frame:layouts.frame,camera:layouts.camera,budgets:layouts.budgets,lights:layouts.lights};
if(output.rows.length!==166||output.rows.some(r=>!r.minHome))throw Error('invalid_D3_catalog');
const dest=new URL('../../content/v2/furniture.json',import.meta.url);
fs.writeFileSync(dest,JSON.stringify(output,null,2)+'\n');
console.log('G7: generated 166 furniture rows and '+Object.keys(cells).length+' cells');

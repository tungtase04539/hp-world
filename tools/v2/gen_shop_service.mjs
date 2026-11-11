// Extract the approved D3 service family. Runtime output has no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const FAMILY = {sua_xe:'sua_xe',chup_anh:'tiem_anh'};
const RECIPE = {'f.wood':'grain','f.concrete':'concrete'};
const own = (o,k) => Object.hasOwn(o,k);
const object = o => o !== null && typeof o === 'object' && !Array.isArray(o);
const need = (condition,where) => {if(!condition)throw TypeError('invalid_service_source: '+where);};
const finite = n => typeof n === 'number' && Number.isFinite(n);
const text = s => typeof s === 'string' && s.length > 0;
const vector = (v,length) => Array.isArray(v) && v.length === length && v.every(finite);
const canonical = v => Array.isArray(v) ? v.map(canonical) : object(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])) : v;
const clone = v => structuredClone(v);
const active = (o,level) => (o?.level??1) <= level;
function options(o,where) {
  need(object(o),where+'.options');
  if(own(o,'level'))need(Number.isInteger(o.level)&&o.level>=1&&o.level<=4,where+'.level');
  if(own(o,'rot'))need([0,90,180,270].includes(o.rot),where+'.rotation');
  if(own(o,'y'))need(finite(o.y),where+'.y');
  if(own(o,'seats'))need(Array.isArray(o.seats)&&o.seats.every(s=>vector(s,4)),where+'.seats');
}
function unique(rows,where,key=r=>r.id) {
  need(Array.isArray(rows),where);
  const seen=new Set();for(const row of rows){const id=key(row);need(text(id)&&!seen.has(id),where+'.id');seen.add(id);}
}

export function generateShopService(sourceDir) {
  const raw={},sourceHashes={};
  for(const name of ['layouts','props','materials','furniture']){
    const bytes=fs.readFileSync(path.join(sourceDir,'data',name+'.json'));
    try{raw[name]=JSON.parse(bytes);}catch{throw TypeError('invalid_service_source: '+name+'.json');}
    sourceHashes[name+'.json']=createHash('sha256').update(bytes).digest('hex');
  }
  const {layouts,props,materials,furniture}=raw;
  need(object(layouts)&&object(layouts.shops),'layouts.shops');
  need(object(props)&&object(props.parts)&&object(props.seatGroups),'props');
  need(object(materials)&&object(materials.classes)&&object(materials.colours),'materials');
  need(object(furniture)&&Array.isArray(furniture.items),'furniture');
  const shops={},parts={},finishes={},seatGroups={};
  const classNames=new Set(['matte','metal','finish']);
  const colourNames=new Set(['w.white','m.steel','f.concrete','g.tint']);
  function colour(token,where) {
    need(text(token),where);
    const literal=/^#[0-9a-f]{6}$/i.test(token);
    need(literal||(own(materials.colours,token)&&/^#[0-9a-f]{6}$/i.test(materials.colours[token])),where);
    if(!literal)colourNames.add(token);
  }
  function partList(list,where) {
    need(Array.isArray(list)&&list.length>0,where);
    for(const [i,p]of list.entries()){
      const at=where+'.'+i;need(object(p)&&['b','c','p'].includes(p.t),at+'.type');
      need(vector(p.p,3)&&vector(p.s,p.t==='p'?2:3),at+'.dimensions');
      need(p.s.every((n,j)=>n>0||(p.t==='c'&&j===0&&n===0)),at+'.size');
      need(text(p.m)&&own(materials.classes,p.m)&&object(materials.classes[p.m]),at+'.material');
      classNames.add(p.m);colour(p.c,at+'.colour');
      for(const k of ['rx','ry','rz'])if(own(p,k))need(finite(p[k]),at+'.'+k);
      if(own(p,'note'))need(typeof p.note==='string',at+'.note');
      if(own(p,'photo'))need(typeof p.photo==='boolean',at+'.photo');
    }
  }
  function fixture(key) {
    if(own(parts,key))return;
    need(text(key)&&own(props.parts,key),'missing part recipe '+key);
    partList(props.parts[key],'parts.'+key);parts[key]=clone(props.parts[key]);
  }
  function finish(id,kind) {
    const matches=furniture.items.filter(r=>r?.id===id);need(matches.length===1,'finish.'+id);
    const row=matches[0];need(row.family==='finish'&&row.mount==='finish'&&row.flags?.finish===kind,'finish.'+id+'.kind');
    need(Array.isArray(row.parts)&&row.parts.length===0,'finish.'+id+'.parts');
    colour(row.flags.colour,'finish.'+id+'.colour');
    const resolved=clone(row);
    if(kind==='floor'){need(own(RECIPE,row.flags.colour),'finish.'+id+'.recipe');resolved.recipe=RECIPE[row.flags.colour];}
    finishes[id]=resolved;
  }
  for(const [runtime,design]of Object.entries(FAMILY)){
    const source=layouts.shops[design];need(object(source)&&source.type===design&&source.job===runtime,'shop.'+design+'.type');
    const s={};for(const k of ['type','job','W','D','H','wallFinish','floorFinish','light','levels','rects','walls','points']){
      need(own(source,k),'shop.'+design+'.'+k);s[k]=clone(source[k]);
    }
    need([s.W,s.D,s.H].every(n=>finite(n)&&n>0),'shop.'+design+'.room');
    need(object(s.levels)&&Object.keys(s.levels).sort().join(',')==='1,2,3,4','shop.'+design+'.levels');
    unique(s.rects,design+'.rects');unique(s.points,design+'.points');unique(s.walls,design+'.walls',w=>w?.[0]);
    for(const r of s.rects){
      need(object(r)&&text(r.prop)&&[r.x,r.z,r.w,r.d].every(finite)&&r.w>0&&r.d>0,design+'.rect.'+r.id);
      options(r.o,design+'.rect.'+r.id);
      if(own(r,'key'))fixture(r.key);
      else need(['decor','bay','car_bay','zone'].includes(r.prop)||text(r.o.group),design+'.rect.'+r.id+'.key');
      // This family has benches with explicit seat offsets, no furniture groups.
      // Refuse to invent a furniture recipe for a different projection.
      need(!own(r.o,'group'),'service seat group must have an approved furniture recipe');
    }
    for(const p of s.points){
      need(object(p)&&text(p.act)&&[p.x,p.z,p.yaw].every(finite),design+'.point.'+p.id);options(p.o,design+'.point.'+p.id);
    }
    for(const w of s.walls){
      need(Array.isArray(w)&&w.length===8&&text(w[1])&&text(w[2])&&w.slice(3,7).every(finite)&&w[3]<=w[4]&&w[5]<=w[6],design+'.wall');
      options(w[7],design+'.wall.'+w[0]);
    }
    let prior=[];
    for(let level=1;level<=4;level++){
      const l=s.levels[level];need(object(l)&&Array.isArray(l.seatList),design+'.level.'+level);
      unique(l.seatList,design+'.seats.'+level);
      need(l.seats===l.seatList.length&&Number.isInteger(l.helpers)&&l.helpers>=0,design+'.level.'+level+'.counts');
      for(const seat of l.seatList)need(object(seat)&&[seat.x,seat.y,seat.z,seat.yaw].every(finite),design+'.seat.'+seat.id);
      const ids=new Set(l.seatList.map(r=>r.id));need(prior.every(id=>ids.has(id)),design+'.seat.levels');prior=[...ids];
      need(s.points.filter(p=>active(p.o,level)&&p.act==='enter').length===1,design+'.entry.'+level);
      for(const p of s.points.filter(p=>active(p.o,level)&&own(p.o,'ref')))
        need(s.rects.some(r=>r.id===p.o.ref&&active(r.o,level)),design+'.point.'+p.id+'.ref');
    }
    finish(s.wallFinish,'wall');finish(s.floorFinish,'floor');
    shops[design]=s;
  }
  for(const cls of classNames){
    const def=materials.classes[cls];need(object(def)&&text(def.three),'material class '+cls);
    for(const key of ['roughness','metalness','opacity'])if(own(def,key))need(finite(def[key])&&def[key]>=0&&def[key]<=1,'material '+cls+'.'+key);
  }
  for(const token of [...colourNames])colour(token,'colour '+token);
  need(object(layouts.camera)&&typeof layouts.camera.fixed==='string','camera');
  need(object(layouts.budgets)&&object(layouts.budgets.cyl)&&object(layouts.budgets.room),'budgets');
  for(let tier=0;tier<=3;tier++){
    need(layouts.budgets.cyl['T'+tier]===[6,8,10,12][tier],'budgets.cyl');
    const b=layouts.budgets.room['T'+tier];need(object(b)&&finite(b.calls)&&b.calls>0&&finite(b.tris)&&b.tris>0,'budgets.room');
  }
  need(layouts.budgets.room.designTarget===.75,'budgets.designTarget');
  need(object(layouts.shopLevels),'shopLevels');
  for(let l=1;l<=4;l++)need(object(layouts.shopLevels[l]),'shopLevels.'+l);
  need(object(layouts.lights)&&object(layouts.lights.rigs),'lights');
  const lights={};for(const k of ['day','dusk','night','points','pools']){
    need(own(layouts.lights,k),'lights.'+k);lights[k]=clone(layouts.lights[k]);
  }
  lights.rigs={};for(const s of Object.values(shops)){
    need(text(s.light)&&text(layouts.lights.rigs[s.light]),'lights.rig.'+s.light);
    lights.rigs[s.light]=layouts.lights.rigs[s.light];
  }
  const data=canonical({materials:{
    classes:Object.fromEntries([...classNames].map(k=>[k,materials.classes[k]])),
    colours:Object.fromEntries([...colourNames].map(k=>[k,materials.colours[k]])),
  },props:{parts},budgets:{cyl:layouts.budgets.cyl},lights,camera:layouts.camera,sourceHashes});
  const source=canonical({shops,finishes,seatGroups,shopLevels:layouts.shopLevels,roomBudgets:layouts.budgets.room});
  return `// Generated by tools/v2/gen_shop_service.mjs from approved D3 service data. Do not edit.\n`+
`export const SHOP_KIT_DTO = Object.freeze({version:1,units:'m',yaw:'deg',ownership:'kit'});\n`+
`export const SHOP_KIT_TYPES = Object.freeze(['sua_xe','chup_anh']);\n`+
`const freeze = value => {\n  if(value && typeof value === 'object' && !Object.isFrozen(value)){\n    for(const child of Object.values(value))freeze(child);\n    Object.freeze(value);\n  }\n  return value;\n};\n`+
`export const KIT_DATA = freeze(${JSON.stringify(data)});\n`+
`const SOURCE = freeze(${JSON.stringify(source)});\n`+
`const DESIGN_TYPES = Object.freeze({sua_xe:'sua_xe',chup_anh:'tiem_anh'});\n`+
`export function getShopKitLayout(shopType,level) {\n`+
`  if(typeof shopType!=='string'||!Object.hasOwn(DESIGN_TYPES,shopType)||!Number.isInteger(level)||level<1||level>4)throw TypeError('invalid_shop_kit');\n`+
`  const designType=DESIGN_TYPES[shopType],s=SOURCE.shops[designType],active=o=>(o?.level??1)<=level;\n`+
`  const rects=s.rects.filter(r=>active(r.o)),points=s.points.filter(p=>active(p.o)).map(p=>({...p,y:p.o.y??0}));\n`+
`  const solids=rects.filter(r=>r.o.kind!=='seats'&&r.o.kind!=='zone'&&r.prop!=='decor'&&KIT_DATA.props.parts[r.key]?.some(p=>p.m!=='decal'))\n`+
`    .map(r=>({id:r.id,x:r.x,z:r.z,w:r.w,d:r.d,yaw:r.o.rot??0}));\n`+
`  return freeze({version:1,units:'m',yaw:'deg',shopType,designType,level,room:{W:s.W,D:s.D,H:s.H},\n`+
`    bounds:{min:[-2,0,0],max:[s.W,s.H,s.D]},entry:points.find(p=>p.act==='enter'),points,seats:s.levels[level].seatList,\n`+
`    rects,walls:s.walls.filter(w=>active(w[7])),solids,finish:{wall:SOURCE.finishes[s.wallFinish],floor:SOURCE.finishes[s.floorFinish]},light:s.light});\n}\n`;
}

function main(argv) {
  const args={};for(let i=0;i<argv.length;i+=2){
    need(['--source-dir','--out'].includes(argv[i])&&text(argv[i+1])&&!own(args,argv[i]),'arguments: --source-dir <D3> --out <file>');
    args[argv[i]]=argv[i+1];
  }
  need(text(args['--source-dir'])&&text(args['--out']),'arguments: --source-dir <D3> --out <file>');
  const content=generateShopService(path.resolve(args['--source-dir']));
  // Validation and serialization finish before the only output is opened.
  fs.writeFileSync(path.resolve(args['--out']),content);
  console.log('SHOP_SERVICE_DATA bytes='+Buffer.byteLength(content));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2));

// NX50: ingest only the detached D3 food-shop family. No runtime assets.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const TYPES=['banh_da_cua','nem_hai_san','banh_mi','tra_da','ca_phe'];
const GROUP_CHAIRS={low4:'ghe_dau_thap',round4:'ghe_nhua_tua_do',cafe2:'ghe_go_tua_sang',tea4:'ghe_dau_thap'};
const FURNITURE=['ban_nhua_vuong','ban_thap_quan','ghe_dau_thap','ghe_go_tua_sang','ghe_nhua_tua_do'];
const FLOOR_RECIPES={san_gach_bong_do:'cement_tile',san_gach_bong_xanh:'cement_tile',san_men_60:'plain',san_xi_mang:'plain'};
const fail=(where)=>{throw TypeError('invalid_food_source:'+where);};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'&&v.length>0;
const finite=Number.isFinite;
const positive=v=>finite(v)&&v>0;
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(finite);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function options(o,where){
  if(!object(o))fail(where+'.options');
  if(o.level!==undefined&&(!Number.isInteger(o.level)||o.level<1||o.level>4))fail(where+'.level');
  for(const name of ['rot','y','h'])if(o[name]!==undefined&&!finite(o[name]))fail(where+'.'+name);
}
function unique(rows,where,idOf=r=>r.id){
  if(!Array.isArray(rows))fail(where);
  const ids=new Set();for(const r of rows){const id=idOf(r);if(!text(id)||ids.has(id))fail(where+'.id');ids.add(id);}
}
function args(){
  const values={};
  for(let i=2;i<process.argv.length;i+=2){const k=process.argv[i],v=process.argv[i+1];
    if(!['--source-dir','--out'].includes(k)||!v||v.startsWith('--')||Object.hasOwn(values,k))throw Error('usage: gen_shop_food.mjs --source-dir <D3> --out <file>');values[k]=v;
  }
  if(!values['--source-dir']||!values['--out'])throw Error('usage: gen_shop_food.mjs --source-dir <D3> --out <file>');
  return {sourceDir:path.resolve(values['--source-dir']),out:path.resolve(values['--out'])};
}
function ingest(sourceDir){
  const sourceHashes={},input={};
  for(const name of ['layouts','props','materials','furniture']){
    const rel=`data/${name}.json`,bytes=fs.readFileSync(path.join(sourceDir,rel));
    sourceHashes[rel]=createHash('sha256').update(bytes).digest('hex');input[name]=JSON.parse(bytes);
    if(!object(input[name]))fail(name);
  }
  const {layouts,props,materials,furniture}=input;
  if(!object(layouts.shops)||!object(props.parts)||!object(props.seatGroups)||!Array.isArray(furniture.items)||furniture.version!==1)fail('tables');
  if(!object(materials.classes)||!object(materials.colours))fail('materials');
  for(const [token,hex] of Object.entries(materials.colours))if(typeof hex!=='string'||!/^#[\da-f]{6}$/i.test(hex))fail('colour:'+token);
  function colour(c,where){if(!text(c)||(!Object.hasOwn(materials.colours,c)&&!/^#[\da-f]{6}$/i.test(c)))fail(where+'.colour');}
  function parts(list,where,{empty=false}={}){
    if(!Array.isArray(list)||(!empty&&!list.length))fail(where+'.parts');
    for(const p of list){
      if(!object(p)||!['b','c','p'].includes(p.t)||!vec(p.p,3)||!vec(p.s,p.t==='p'?2:3))fail(where+'.part');
      if(p.t==='c'?(p.s[0]<0||!positive(p.s[1])||!positive(p.s[2])):!p.s.every(positive))fail(where+'.size');
      if(!text(p.m)||!Object.hasOwn(materials.classes,p.m)||!object(materials.classes[p.m]))fail(where+'.material');
      for(const k of ['roughness','metalness']){const n=materials.classes[p.m][k];if(n!==undefined&&(!finite(n)||n<0||n>1))fail(where+'.material.'+k);}
      colour(p.c,where);
      for(const k of ['rx','ry','rz'])if(p[k]!==undefined&&!finite(p[k]))fail(where+'.'+k);
      for(const k of ['note','anim'])if(p[k]!==undefined&&typeof p[k]!=='string')fail(where+'.'+k);
    }
  }
  for(const cls of ['matte','metal','wood','finish'])if(!object(materials.classes[cls]))fail('materials.'+cls);
  for(const token of ['m.steel','f.concrete','wd.mid','g.tint'])colour(token,'shell');
  if(!object(layouts.budgets?.cyl)||!same(layouts.budgets.cyl,{T0:6,T1:8,T2:10,T3:12}))fail('budgets.cyl');
  if(!object(layouts.camera)||!object(layouts.lights)||!object(layouts.lights.rigs))fail('camera/lights');
  const selectedFurniture={};
  function item(id){
    const rows=furniture.items.filter(row=>row?.id===id);if(rows.length!==1)fail('furniture:'+id);return rows[0];
  }
  for(const id of FURNITURE){
    const row=item(id);if(row.mount!=='floor'||!positive(row.w)||!positive(row.d)||!positive(row.h)||!object(row.flags))fail('furniture:'+id);
    parts(row.parts,'furniture:'+id);
    if(Object.values(GROUP_CHAIRS).includes(id)){
      if(!Array.isArray(row.flags.seat)||row.flags.seat.length!==1)fail(id+'.seat');
      const s=row.flags.seat[0];if(!object(s)||!['x','y','z','yaw'].every(k=>finite(s[k])))fail(id+'.seat');
    }else if(!Array.isArray(row.flags.surface)||!row.flags.surface.length||row.parts[0].t!=='b')fail(id+'.surface');
    selectedFurniture[id]=row;
  }
  const selectedGroups={};
  for(const group of Object.keys(GROUP_CHAIRS).sort()){
    const row=props.seatGroups[group],count=group==='cafe2'?2:4;
    if(!object(row)||!positive(row.w)||!positive(row.d)||!Array.isArray(row.seats)||row.seats.length!==count||!row.seats.every(s=>vec(s,4))||!text(row.note))fail('seatGroup:'+group);
    selectedGroups[group]=row;
  }
  const selectedShops={},selectedParts={},finishes={};
  for(const id of TYPES){
    const s=layouts.shops[id];if(!object(s)||s.type!==id||!['W','D','H'].every(k=>positive(s[k])))fail('shop:'+id);
    if(!text(s.light)||!Object.hasOwn(layouts.lights.rigs,s.light))fail(id+'.light');
    unique(s.rects,id+'.rects');unique(s.points,id+'.points');unique(s.walls,id+'.walls',r=>r?.[0]);
    for(const r of s.rects){
      if(!object(r)||!text(r.prop)||!finite(r.x)||!finite(r.z)||!positive(r.w)||!positive(r.d))fail(id+'.rect');
      options(r.o,id+'.rect:'+r.id);
      if(r.o.group){
        if(!Object.hasOwn(selectedGroups,r.o.group)||r.o.kind!=='seats')fail(id+'.group');
        const g=selectedGroups[r.o.group];if(r.w!==g.w||r.d!==g.d)fail(id+'.group.size');
      }else if(r.key){
        if(!text(r.key)||!Object.hasOwn(props.parts,r.key))fail(id+'.missing_parts:'+r.key);
        parts(props.parts[r.key],r.key);selectedParts[r.key]=props.parts[r.key];
      }else if(r.prop!=='decor'&&r.o.kind!=='zone')fail(id+'.missing_parts:'+r.prop);
    }
    for(const p of s.points){
      if(!object(p)||!text(p.act)||!['x','z','yaw'].every(k=>finite(p[k])))fail(id+'.point');options(p.o,id+'.point:'+p.id);
    }
    for(const w of s.walls){
      if(!Array.isArray(w)||w.length!==8||!text(w[1])||!['B','L'].includes(w[2])||!w.slice(3,7).every(finite)||w[4]<=w[3]||w[6]<=w[5])fail(id+'.wall');options(w[7],id+'.wall:'+w[0]);
    }
    if(!object(s.levels)||!same(Object.keys(s.levels).sort(),['1','2','3','4']))fail(id+'.levels');
    let previous=[];
    for(const level of [1,2,3,4]){
      const row=s.levels[level];if(!object(row)||!Number.isInteger(row.seats)||row.seats<0||!Array.isArray(row.seatList)||row.seatList.length!==row.seats)fail(id+'.level:'+level);
      unique(row.seatList,id+'.seatList');
      const rects=s.rects.filter(r=>(r.o.level??1)<=level);
      for(const seat of row.seatList){
        if(!object(seat)||!['x','y','z','yaw'].every(k=>finite(seat[k]))||!rects.some(r=>seat.id.startsWith(r.id+'.')&&r.o.kind==='seats'))fail(id+'.seat');
      }
      for(const seat of previous)if(!row.seatList.some(next=>same(next,seat)))fail(id+'.nonmonotone_seats');previous=row.seatList;
      const points=s.points.filter(p=>(p.o.level??1)<=level);
      if(points.filter(p=>p.act==='enter').length!==1)fail(id+'.entry');
      if(row.helpers!==undefined&&(!Number.isInteger(row.helpers)||row.helpers!==points.filter(p=>p.act==='helper').length))fail(id+'.helpers');
      const expectedSeats=rects.reduce((n,r)=>n+(r.o.group?selectedGroups[r.o.group].seats.length:r.o.kind==='seats'&&Array.isArray(r.o.seat)?1:0),0);
      if(row.seats!==expectedSeats)fail(id+'.seat_count');
    }
    for(const [kind,key] of [['wall',s.wallFinish],['floor',s.floorFinish]]){
      const row=item(key);if(row.mount!=='finish'||row.flags?.finish!==kind)fail(id+'.'+kind+'_finish');
      colour(row.flags.colour,key);parts(row.parts,key,{empty:true});
      if(row.parts.length)fail(key+'.finish_parts');
      if(kind==='floor'&&!Object.hasOwn(FLOOR_RECIPES,key))fail(key+'.floor_recipe');
      finishes[key]=kind==='floor'?{...row,recipe:FLOOR_RECIPES[key]}:row;
    }
    selectedShops[id]=s;
  }
  for(const [id,row] of Object.entries(selectedFurniture)){
    if(Object.hasOwn(selectedParts,id))fail('duplicate_parts:'+id);selectedParts[id]=row.parts;
  }
  return {shops:selectedShops,finishes,groups:selectedGroups,furniture:selectedFurniture,
    kit:{materials:{classes:materials.classes,colours:materials.colours},props:{parts:selectedParts},budgets:{cyl:layouts.budgets.cyl},lights:layouts.lights,camera:layouts.camera,sourceHashes}};
}
const ordered=value=>Array.isArray(value)?value.map(ordered):object(value)?Object.fromEntries(Object.keys(value).sort().map(key=>[key,ordered(value[key])])):value;
const serialize=value=>JSON.stringify(ordered(value),null,2);
function emit(data){return `// Generated by tools/v2/gen_shop_food.mjs from the approved D3 food projection.\n// No imports, DOM, assets, or host paths. Regenerate; do not edit.\nconst freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};\nexport const SHOP_KIT_DTO=Object.freeze({version:1,units:'m',yaw:'deg',ownership:'kit'});\nexport const SHOP_KIT_TYPES=Object.freeze(${JSON.stringify(TYPES)});\nexport const KIT_DATA=freeze(${serialize(data.kit)});\nexport const SHOP_KIT_SEAT_GROUPS=freeze(${serialize(data.groups)});\nexport const SHOP_KIT_FURNITURE=freeze(${serialize(data.furniture)});\nconst SHOPS=freeze(${serialize(data.shops)});\nconst FINISHES=freeze(${serialize(data.finishes)});\nconst TABLE_SIZES=freeze({low4:[.8,.6],round4:[.9,.9],cafe2:[.6,.6],tea4:[1,.35]});\nexport function getShopKitLayout(shopType,level){\n  if(typeof shopType!=='string'||!SHOP_KIT_TYPES.includes(shopType)||!Number.isInteger(level)||level<1||level>4)throw TypeError('invalid_shop_kit');\n  const s=SHOPS[shopType],active=o=>(o.level??1)<=level;\n  const rects=s.rects.filter(r=>active(r.o)),points=s.points.filter(p=>active(p.o)).map(p=>({...p,y:p.o.y??0}));\n  const solids=rects.flatMap(r=>{\n    if(r.o.group){const [w,d]=TABLE_SIZES[r.o.group];return [{id:r.id+'.table',x:r.x+(r.w-w)/2,z:r.z+(r.d-d)/2,w,d,yaw:r.o.rot??0}];}\n    return r.key&&r.prop!=='decor'&&!['seats','zone'].includes(r.o.kind)&&KIT_DATA.props.parts[r.key].some(p=>p.m!=='decal')\n      ?[{id:r.id,x:r.x,z:r.z,w:r.w,d:r.d,yaw:r.o.rot??0}]:[];\n  });\n  return freeze({version:1,units:'m',yaw:'deg',shopType,designType:s.type,level,room:{W:s.W,D:s.D,H:s.H},\n    bounds:{min:[-2,0,0],max:[s.W,s.H,s.D]},entry:points.find(p=>p.act==='enter'),points,seats:s.levels[level].seatList,rects,\n    walls:s.walls.filter(w=>active(w[7])),solids,finish:{wall:FINISHES[s.wallFinish],floor:FINISHES[s.floorFinish]},light:s.light});\n}\n`;}
const {sourceDir,out}=args();
// Complete parsing, projection, validation and serialization before opening the output.
const result=emit(ingest(sourceDir));
fs.writeFileSync(out,result);
console.log('SHOP_FOOD_GENERATED types=5 levels=4 dto=1');

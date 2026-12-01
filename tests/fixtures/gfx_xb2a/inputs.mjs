import fs from 'node:fs';
import {variantOf,hash32} from '../../../js/gfx/kits/variant.js';
import {layout} from '../../../js/gfx/kits/grammar.js';
const root=new URL('../../../',import.meta.url);
export const json=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
export const kitIndex=json('content/gfx/kits/index.json');
export const catalog=json('content/gfx/materials.json');
export const residency=json('content/gfx/material_residency.json');
export const profiles=['T1','T2M','T2','T3'];
export const families=kitIndex.kits.map(k=>k.family);
export function fixture(family,seed=1,footprint){
 const kitRaw=json('content/gfx/kits/'+family+'.json'),kit=json('content/gfx/kits/variant/'+family+'.json');
 const dims={collective_old:[28,11,4],highrise_new:[24,20,9],port_warehouse:[24,18,1],civic:[24,12,2],market:[24,18,1],temple:[12,8,1],f10_suburban:[9,8,1],f11_estate:[6,12,3],f12_roadside:[5,4,1],fr_shop:[12,10,2],fr_villa:[12,10,2]};
 const [w,d,f]=dims[family]||[4.2,10,3];
 const rec={src:'rb',id:'fixture:'+family+':'+seed,index:seed,seed16:seed,footprint:footprint||[[0,0],[w,0],[w,d],[0,d]],frontEdge:0,edgeRoles:['front','side','rear','side'],floors:f,height:3.9+3.3*(f-1),cx:w/2,cz:d/2,area:w*d,width:Math.min(w,d),frontage:w,frontDistance:5,streetWidth:10,sidewalkWidth:3,rb:{roofName:'flat',useName:'home',corner:false},type:{pins:{}}};
 const ctx={floors:f},variantSeed=hash32('xd2:'+rec.id),params=variantOf(kit,variantSeed,0,ctx);rec.ctx=ctx;rec.variantSeed=variantSeed;
 return {rec,kitRaw,params,lay:layout(rec,kitRaw,params),profile:'T3',catalog};
}
export function expressions(raw){
 const out=[];const mods=Array.isArray(raw.modules)?raw.modules:Object.entries(raw.modules||{}).map(([id,m])=>({id,...m}));
 function add(src,where){if(typeof src==='string')out.push({src,where});}
 for(const m of mods){
  for(const [k,v]of Object.entries(m.vars||{}))if(typeof v==='string'&&!v.includes('..'))add(v,m.id+'.vars.'+k);
  for(const [i,s]of (Array.isArray(m.size||m.dims)?m.size||m.dims:[]).entries())add(s,m.id+'.size.'+i);
  for(const [i,p]of (m.parts||[]).entries()){
   for(const k of ['p','s'])for(const [j,v]of (Array.isArray(p[k])?p[k]:[]).entries())add(v,m.id+'.'+i+'.'+k+'.'+j);
   for(const k of ['rx','ry','rz','when'])add(p[k],m.id+'.'+i+'.'+k);
   if(p.rep)add(p.rep.slice(p.rep.indexOf('=')+1),m.id+'.'+i+'.rep');
  }
 }
 return [...new Map(out.map(x=>[x.src,x])).values()].sort((a,b)=>a.src.localeCompare(b.src));
}

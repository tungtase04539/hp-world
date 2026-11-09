import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {world} from '../gfx_xb5b3/pavement.mjs';
import {normalized,rawInput} from '../gfx_xb5b4/input.mjs';
import {prepareStreetInput} from '../../../js/gfx/street/input.js';
import * as placement from '../../../js/gfx/street/place.js';
export function integrated(hour=7,count=1){
 const tea=world({count,length:90,baysPerSide:12,hour,use:'tea',shop:'tra'});
 const market=world({count:1,length:90,baysPerSide:12,hour,use:'market',shop:'sap_cho',overlays:['MARKET'],salt:25,angle:Math.PI/2});
 const bike=normalized(rawInput({cells:1,length:30,use:'moto',density:.5,hour}));
 return {...tea,sides:[...tea.sides,...market.sides,...bike.sides],frontages:[...tea.frontages,...market.frontages,...bike.frontages],bays:[...tea.bays,...market.bays,...bike.bays],
  hour,poleI:tea.poleI,treeAnchors:[],panoSpots:[],inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,obstHit:()=>false,openReal:()=>false,featured:()=>false,groundY:()=>2,spans:[]};
}
export function legacyScene(){
 const r=JSON.parse(gunzipSync(fs.readFileSync(new URL('../gfx_xb5b9/input.json.gz',import.meta.url))));
 const sides=r.sides;for(const S of sides)if(typeof S.opp==='number')S.opp=sides[S.opp];
 const poles=r.poles.map(p=>({...p,S:sides[p.S]}));
 const legacy={sides,poleI:poles.filter(p=>p.kind===0),poleLampI:poles.filter(p=>p.kind===1),trafoI:poles.filter(p=>p.kind===2),spans:r.spans.map(s=>s.map(i=>poles[i]))};
 for(const [name,values]of Object.entries(r.calls))legacy[name]=(...args)=>{
  const key=JSON.stringify(args.map(a=>a&&typeof a==='object'?(a.ri!==undefined?'S:'+a.ri+':'+a.si+':'+a.side:'P:'+a.x+':'+a.z):a));
  assert.ok(Object.hasOwn(values,key),'unrecorded dispatch callback '+name+' '+key);return values[key];
 };
 // Only the callback tape's legacy stream is replayed; the real RB adapter has
 // its own new queries, which are not asserted to belong to that old tape.
 const prepared=prepareStreetInput({sides,poleI:legacy.poleI,poleLampI:legacy.poleLampI,trafoI:legacy.trafoI,spans:legacy.spans,hour:7});
 return {legacy,prepared:placement.retainLegacyStreetInput(prepared,legacy)};
}
export function stream(plan){
 return {items:plan.items.filter(r=>!r.pass||r.pass<=2),wires:plan.wires,colliders:plan.colliders};
}
export function canonical(plan){
 return ['items','wires','facades','signs','seats','bikes','bikeRows','decals'].flatMap(key=>(plan[key]??[]).map(row=>{
  const value={...row};delete value.seq;return [key,value];
 })).sort((a,b)=>a[1].id.localeCompare(b[1].id));
}

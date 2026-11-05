import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {capture} from '../../tools/qa/cd12c/base_tables.mjs';
import {primitiveTable,nearBuffer} from '../../tools/qa/cd12c/scope.mjs';
const base=JSON.parse(fs.readFileSync(new URL('./traffic_cd12c_base_tables.json',import.meta.url)));
const {tables:current,net,data}=await capture();
const allowed=new Set([104,406,407,590,591,592,593]);
test('E3 scope: export and road-index contracts remain local',()=>{
 assert.equal(data.ROADS_DT.length,base.entries.ROADS_DT.length);
 assert.deepEqual(current.si,base.si,'roadnet si must be retained even for retired entries');
 assert.equal(current.buildingsFileSHA256,base.buildingsFileSHA256);
 for(const [name,hash]of Object.entries(base.exports))if(!['ROADS_DT','BRIDGE_WAYS','STREETS','INTERSECTIONS','MEDIANS'].includes(name))assert.equal(current.exports[name],hash,name);
 for(let i=0;i<data.ROADS_DT.length;i++)if(!allowed.has(i))assert.equal(current.entries.ROADS_DT[i],base.entries.ROADS_DT[i],`unapproved ROADS_DT[${i}]`);
 for(const name of ['BRIDGE_WAYS','STREETS','INTERSECTIONS','MEDIANS']){
  assert.equal(current.entries[name].length,base.entries[name].length,name);
  current.entries[name].forEach((hash,i)=>{if(hash===base.entries[name][i])return;
   const entry=data[name][i],pts=entry.pts||entry.p||(Number.isFinite(entry.x)&&Number.isFinite(entry.z)?[[entry.x,entry.z]]:null)||((Array.isArray(entry)&&typeof entry[0]==='number')?[entry]:entry);
   assert.ok(Array.isArray(pts)&&pts.some(p=>Array.isArray(p)&&nearBuffer(p[0],p[1],80)),`${name}[${i}] outside repaired ways`);
  });
 }
});
test('E3 scope: changed mesh tiles intersect only the permitted buffers',()=>{
 for(const key of new Set([...Object.keys(current.tiles),...Object.keys(base.tiles)]))if(current.tiles[key]!==base.tiles[key]){
  const [x,z]=key.split(',').map(Number);let hit=false;
  for(let dx=0;dx<=450;dx+=15)for(let dz=0;dz<=450;dz+=15)hit ||= nearBuffer(x*450+dx,z*450+dz,95);
  assert.ok(hit,`unexpected changed tile ${key}`);
 }
});
test('E3 scope: no changed primitive vertex crosses radius 1550 m',()=>{
 // The committed compact pin contains all baseline primitives outside the local
 // buffer, including the CITYX seam. Exact multiset hashes include all attributes.
 const pin=JSON.parse(fs.readFileSync(new URL('./traffic_cd12c_outer_mesh.json',import.meta.url)));
 const now=primitiveTable(net),outer={};for(const [key,rows]of Object.entries(now))outer[key]=rows.filter(r=>r.points.some(([x,z])=>Math.hypot(x,z)>1550)).map(r=>r.hash).sort();
 assert.deepEqual(outer,pin);
});

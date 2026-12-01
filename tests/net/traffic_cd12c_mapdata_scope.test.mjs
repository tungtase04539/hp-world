// ROADCLEAR3 A: exact seam-source undo keeps this older road-scope oracle and all its negative controls intact.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {capture} from '../../tools/qa/roadclear/roadclear3_legacy_capture.mjs';
import {primitiveTable,nearBuffer} from '../../tools/qa/cd12c/scope.mjs';
import {assertRoadScope} from '../helpers/nx37_road_scope.mjs';
const base=JSON.parse(fs.readFileSync(new URL('./traffic_cd12c_base_tables.json',import.meta.url)));
const historical=JSON.parse(fs.readFileSync(new URL('../fixtures/nx37/historical_road_snapshot.json',import.meta.url)));
const outsideBufferPin=JSON.parse(fs.readFileSync(new URL('../fixtures/nx37/outside_buffer_pin.json',import.meta.url)));
const pin=JSON.parse(fs.readFileSync(new URL('./traffic_cd12c_outer_mesh.json',import.meta.url)));
const {tables:current,net,data}=await capture();
const primitives=primitiveTable(net);
const allowed=new Set([104,406,407,590,591,592,593]);
test('E3 scope: export and road-index contracts remain local',()=>{
 assertRoadScope({historical,baseline:base,current,data,primitives,allowed,outsideBufferPin,outerPin:pin});
});
test('E3 scope: changed mesh tiles intersect only the permitted buffers',()=>{
 for(const key of new Set([...Object.keys(current.tiles),...Object.keys(base.tiles)]))if(current.tiles[key]!==base.tiles[key]){
  const [x,z]=key.split(',').map(Number);let hit=false;
  for(let dx=0;dx<=450;dx+=15)for(let dz=0;dz<=450;dz+=15)hit ||= nearBuffer(x*450+dx,z*450+dz,95);
  assert.ok(hit,`unexpected changed tile ${key}`);
 }
});
test('E3 scope: no changed primitive vertex crosses radius 1550 m',()=>{
 // Preserve the original outer pin, including empty buckets and multiplicities.
 const outer={};for(const [key,rows]of Object.entries(primitives))outer[key]=rows.filter(r=>r.points.some(([x,z])=>Math.hypot(x,z)>1550)).map(r=>r.hash).sort();
 assert.deepEqual(outer,pin);
});

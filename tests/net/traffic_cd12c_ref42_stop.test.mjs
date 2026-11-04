import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setup} from './traffic_cd10_graph_fixture.mjs';
import {MK} from '../../js/roadnet.js';
import {edgePoint} from '../../js/roadgraph.js';
import {controlTables} from '../../tools/qa/cd12c/base_tables.mjs';
const {net,graph,jc}=setup(),base=JSON.parse(fs.readFileSync(new URL('./traffic_cd12c_base_tables.json',import.meta.url)));
const entry=[...jc.controls].find(([ref])=>{const e=graph.edges[ref>>1];return e.osmId===37859884&&(ref&1)===0&&Math.hypot(e.xs.at(-1)+47.16,e.zs.at(-1)-168.31)<1;});
const [ref,c]=entry,e=graph.edges[ref>>1];
// Rejected 3051ad8: T3 b7 max 581.95 -> 1161.15 s; T3 b9 episodes 300 -> 407.
const rejected=process.env.E3_REJECTED_TESTS==='1';
const pending=(name,fn)=>test(name,rejected?{}:{todo:'3051ad8 reverted after the E3 floor probe'},rejected?fn:()=>{});
pending('E3 ref 42: authored local stop is 140.21 m',()=>assert.ok(Math.abs(c.stop-140.21)<.3,`s=${c.stop}`));
pending('E3 ref 42: one painted four-vertex stripe agrees with the authored stop',()=>{
 const line=net.signalLines.find(l=>l.ref===ref),p={};assert.ok(line);edgePoint(e,0,c.stop,p);
 assert.ok(Math.hypot(line.x-p.x,line.z-p.z)<.3);
 assert.ok(Math.abs(c.stop-140.21)<.3);
 let vertices=0;for(const tile of net.tiles.values()){const m=tile.roads;if(!m)continue;for(let i=0;i<m.aSurf.length/4;i++){
  if(!(m.aSurf[i*4+1]&(MK.STOP0|MK.STOP1)))continue;
  const dx=m.position[i*3]-line.x,dz=m.position[i*3+2]-line.z,along=dx*line.tx+dz*line.tz,lat=-dx*line.tz+dz*line.tx;
  if(along>-.01&&along<.41&&Math.abs(lat)<line.hw+.5)vertices++;
 }}assert.equal(vertices,4);
});
test('E3 ref 42: every other stop matches the baseline by geometry, never numeric control key',()=>{
 const current=controlTables(graph,jc),renumbered=[];
 for(const [key,rows]of Object.entries(base.stops)){
  const now=current[key];assert.ok(now,`missing geometry ${key}`);assert.equal(now.length,rows.length,key);
  for(let i=0;i<rows.length;i++){
   const a=rows[i],b=now[i];if(a.ref!==b.ref)renumbered.push({key,old:a.ref,new:b.ref,points:a.points});
   if(a.ref===42)continue;assert.equal(b.s,a.s,`${key}: old ref ${a.ref} -> ${b.ref}`);
  }
 }assert.deepEqual(Object.keys(current).sort(),Object.keys(base.stops).sort());
 if(renumbered.length)console.log('renumbered control labels',JSON.stringify(renumbered));
});

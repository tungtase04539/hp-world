import fs from 'node:fs';
import {capture} from './base_tables.mjs';
import {MK} from '../../../js/roadnet.js';
const result={};
for(const [name,root]of [['base','/work/e3-sources/base-repro'],['attempt','/work/e3-sources/e3-ref42']]){
 const {tables,net}=await capture(root);const stops=Object.entries(tables.stops).flatMap(([key,rows])=>rows.map(r=>({key,...r})));
 const stop=stops.find(r=>r.ref===42),line=net.signalLines.find(l=>l.ref===42);let vertices=0;
 for(const tile of net.tiles.values()){const m=tile.roads;if(!m)continue;for(let i=0;i<m.aSurf.length/4;i++){
  if(!(m.aSurf[i*4+1]&(MK.STOP0|MK.STOP1)))continue;
  const dx=m.position[i*3]-line.x,dz=m.position[i*3+2]-line.z,along=dx*line.tx+dz*line.tz,lat=-dx*line.tz+dz*line.tx;
  if(along>-.01&&along<.41&&Math.abs(lat)<line.hw+.5)vertices++;
 }}result[name]={stop,line:{ref:line.ref,x:line.x,z:line.z,tx:line.tx,tz:line.tz,hw:line.hw},vertices,tables};
}
const changed=[];for(const [key,rows]of Object.entries(result.base.tables.stops))for(const [i,b]of rows.entries()){const a=result.attempt.tables.stops[key]?.[i];if(!a||a.s!==b.s||a.ref!==b.ref)changed.push({geometryKey:key,before:b,after:a});}
result.changed=changed;for(const r of Object.values(result))if(r?.tables)delete r.tables;
fs.writeFileSync('/work/evidence/e3/ref42-measured.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));

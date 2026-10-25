import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadNet,MK} from '../js/roadnet.js';
import {ROADS_DT} from '../js/mapdata.js';
import {groundHeightNoDeck,isWater} from '../js/terrain.js';

test('actual OSM sidewalk bends do not stretch ribbon tiles by over 30 times',()=>{
 const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck,isWater,R:1600});
 const bad=[];let ribbon=0;
 for(const tile of net.tiles.values()){
  const g=tile.sidewalk;if(!g)continue;
  for(let k=0;k<g.index.length;k+=3){
   const ids=[...g.index.slice(k,k+3)],i=ids[0];
   if(g.normal[i*3+1]<.9||(g.aSurf[i*4+1]&MK.WUV))continue;
   ribbon++;
   const scales=ids.map((a,j)=>{const b=ids[(j+1)%3];return Math.hypot(g.position[a*3]-g.position[b*3],g.position[a*3+2]-g.position[b*3+2])/Math.max(1e-8,Math.hypot(g.uv[a*2]-g.uv[b*2],g.uv[a*2+1]-g.uv[b*2+1]));});
   if(Math.max(...scales)/Math.min(...scales)>30)bad.push(ids.map(i=>[g.position[i*3],g.position[i*3+2]]));
  }
 }
 assert.ok(ribbon>1000,'retain normal street-aligned ribbon tiles');
 assert.equal(bad.length,0,JSON.stringify(bad.slice(0,3)));
});

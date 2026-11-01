import assert from 'node:assert/strict';
import test from 'node:test';
import {buildRoadNet,MK} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE,ROAD_MARK_LABELS,ROAD_MARK_DEFAULT} from '../../js/roadmarks.js';
// rev/CD9 art review: a stop bar must not run across a painted yellow centre line (the oncoming half of a road
// the player reads as two-way). Built with the game's own marking evidence (labels + per-class defaults).
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,
  MARKS:ROAD_MARK_EVIDENCE,LABELS:ROAD_MARK_LABELS,MARK_DEFAULT:ROAD_MARK_DEFAULT});
// Lateral offsets (same convention as the stripe: p = line + t·along + n·lat) of the painted stop vertices.
function stripeLats(line){
  const out=[];
  for(const tile of net.tiles.values()){
    const m=tile.roads;if(!m)continue;
    for(let i=0;i<m.aSurf.length/4;i++){
      if(!(m.aSurf[i*4+1]&(MK.STOP0|MK.STOP1)))continue;
      const dx=m.position[i*3]-line.x,dz=m.position[i*3+2]-line.z;
      const along=dx*line.tx+dz*line.tz,lat=-dx*line.tz+dz*line.tx;
      if(along>-.01&&along<.41&&Math.abs(lat)<line.hw+.5)out.push(lat);
    }
  }
  return out;
}
const near=(x,z)=>net.signalLines.find(l=>Math.hypot(l.x-x,l.z-z)<1);
test('Nguyễn Đức Cảnh west approach (ref 42): the stop bar stays on the right half, clear of the yellow centre',()=>{
  const line=near(-63.6,172.1);
  assert.ok(line,'ref 42 stripe exists');
  const lats=stripeLats(line);
  assert.equal(lats.length,4);
  assert.ok(Math.min(...lats)>=.4-1e-3,`bar crosses the centre line (min lateral ${Math.min(...lats).toFixed(2)} m)`);
  assert.ok(Math.abs(Math.max(...lats)-(line.hw-.4))<1e-3,'bar still reaches the near curb');
});
test('a one-way approach without a yellow centre keeps its curb-to-curb bar',()=>{
  const line=near(-50.7,151.8);
  assert.ok(line,'one-way stripe exists');
  assert.ok(!line.yellowCentre);
  assert.ok(Math.min(...stripeLats(line))<0,'full-width bar on a one-way carriageway is unchanged');
});
test('no stop bar crosses into the oncoming half where its way paints a yellow centre',()=>{
  const clipped=net.signalLines.filter(l=>l.yellowCentre);
  assert.ok(clipped.length>0);
  for(const l of clipped)assert.ok(Math.min(...stripeLats(l))>=.4-1e-3,`ref ${l.ref}`);
});

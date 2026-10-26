import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTile} from '../../js/tiles/build.js';
import {createTileRoadnet} from '../../js/tiles/roadnet.js';
test('sidewalk and vertical kerb are cut exactly around a crossing carriageway',()=>{
 const roads=[{id:'east',pts:[[0,20],[100,20]],w:10,sw:3,c:'s'},
  {id:'north',pts:[[50,0],[50,100]],w:12,sw:3,c:'s'}];
 const side={roadId:'east',pts:roads[0].pts,inner:5,outer:8,rise:.14,side:1};
 const data=buildTile({id:'0_0',bbox:[0,0,250,250],roads,sidewalks:[side]});
 const mesh=data.meshes.find(m=>m.material==='sidewalk');let area=0;
 for(let i=0;i<mesh.positions.length;i+=9){
  const p=mesh.positions.slice(i,i+9),cx=(p[0]+p[3]+p[6])/3,cz=(p[2]+p[5]+p[8])/3;
  assert(!(cx>44+1e-5&&cx<56-1e-5&&cz>0&&cz<100),'sidewalk or kerb blocks crossing street');
  area+=Math.abs((p[3]-p[0])*(p[8]-p[2])-(p[5]-p[2])*(p[6]-p[0]))/2;
 }
 assert(Math.abs(area-88*3)<.001);
 const net=createTileRoadnet({roadnet:new Map([['0_0',roads]])},()=>2);
 assert.equal(net.surfaceAt(50,26),2.11,'crossing road takes priority over overlapping analytical sidewalk');
 assert.equal(net.surfaceAt(20,26),2.25);
});

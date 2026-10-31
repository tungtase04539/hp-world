import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {register} from 'node:module';
register('../tools/cityx_node_loader.mjs',import.meta.url);
import {cityxWalkingLevels} from '../js/cityx_surface.js';
const {createCityxPropAssets,CITYX_LAMP}=await import('../js/cityx_materials.js');
const drain=iterator=>{let r;do{r=iterator.next();}while(!r.done);return r.value;};
const mesh=(positions,index)=>({position:{array:new Float32Array(positions)},index:{array:new Uint32Array(index)}});

test('walking sampler chooses the highest floor, interpolates slopes and ignores vertical faces',()=>{
  const ground=mesh([0,2,0, 10,2,0, 0,2,10, 10,2,10],[0,1,2,1,3,2]);
  const sidewalk=mesh([0,2.25,0, 10,2.35,0, 0,2.25,5, 10,2.35,5,
    0,3,0, 0,3,5, 0,2,0, 0,2,5],[0,1,2,1,3,2,4,5,6,5,7,6]);
  const {levels,matched}=drain(cityxWalkingLevels({ground,sidewalk},[[5,2],[5,8],[20,20],[0,2]]));
  assert.equal(matched,3);assert.ok(Math.abs(levels[0]-2.3)<1e-6);assert.equal(levels[1],2);assert.equal(levels[2],2);assert.equal(levels[3],2.25);
});

test('surface work yields in bounded batches and releases cleanly on cancellation',()=>{
  const floor=mesh([0,2.25,0,10,2.25,0,0,2.25,10],Array.from({length:600*3},(_,i)=>i%3));
  const iterator=cityxWalkingLevels({sidewalk:floor},[[1,1]]);assert.equal(iterator.next().done,false);
  assert.equal(iterator.return().done,true);assert.equal(iterator.next().done,true);
});

test('walking sampler treats non-indexed vertices as sequential triangles',()=>{
  const ground={position:{array:new Float32Array([0,1,0, 10,1,0, 0,1,10, 10,1,0, 10,1,10, 0,1,10])}};
  const sidewalk={index:null,position:{array:new Float32Array([
    0,2.25,0, 10,2.35,0, 0,2.25,5, 10,2.35,0, 10,2.35,5, 0,2.25,5,
    0,4,0, 0,4,5, 0,2,0, // vertical face must not contribute a walking level
  ])}};
  const {levels,matched}=drain(cityxWalkingLevels({ground,sidewalk},[[5,2],[5,8],[12,12],[9,4],[0,2]],-2));
  assert.equal(matched,4);
  for(const [i,expected] of [2.3,1,-2,2.34,2.25].entries())assert.ok(Math.abs(levels[i]-expected)<1e-6,`point ${i}`);
});

test('runtime lamp matches core height and reach with the same geometry allocation and a walking-surface glow offset',()=>{
  const source=fs.readFileSync(new URL('../js/props.js',import.meta.url),'utf8');
  const [,height,reach]=source.match(/const LAMP_H = ([\d.]+), LAMP_REACH = ([\d.]+);/);
  assert.equal(CITYX_LAMP.height,Number(height));assert.equal(CITYX_LAMP.reach,Number(reach));
  const assets=createCityxPropAssets(),lamp=assets.geometries[2],pool=assets.geometries[4];
  let minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<lamp.attributes.position.count;i++)if(lamp.attributes.aCityxGlow.getX(i)===1){
    const p=lamp.attributes.position;minY=Math.min(minY,p.getY(i));maxY=Math.max(maxY,p.getY(i));minZ=Math.min(minZ,p.getZ(i));maxZ=Math.max(maxZ,p.getZ(i));
  }
  assert.ok(Math.abs((minY+maxY)/2-(CITYX_LAMP.height+.1))<1e-6);
  assert.ok(Math.abs((minZ+maxZ)/2-(CITYX_LAMP.reach+CITYX_LAMP.headOffset))<1e-6);
  for(let i=0;i<pool.attributes.position.count;i++)assert.ok(Math.abs(pool.attributes.position.getY(i)-CITYX_LAMP.groundGap)<1e-6);
  assets.dispose();
});

test('authored western mall tile is a label owner independently of the tile containing the centre',async()=>{
  // Import the actual runtime helper using the same DOM/device loader as CITYX tests.
  await import('./net/register.mjs');
  const {cityxHasMall}=await import('../js/cityx.js');
  const dir=new URL('../content/cityx/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir)));
  const owners=[];
  for(const key of ['-1,6','0,6']){
    const tile=manifest.tiles.find(t=>t.key===key),data=JSON.parse(gunzipSync(fs.readFileSync(new URL(tile.file,dir))));
    assert.ok(data.meshes.mall);assert.equal(cityxHasMall([{data}]),true);owners.push({data});
  }
  assert.equal(cityxHasMall(owners.values()),true);assert.equal(cityxHasMall([{data:{meshes:{buildings:{}}}}]),false);
  assert.equal(cityxHasMall([].values()),false);
});

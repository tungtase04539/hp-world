import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {register} from 'node:module';
register('../cityx_node_loader.mjs',import.meta.url);
import {cityxWalkingLevels} from '../../js/cityx_surface.js';
import {cityxLoadTimeout,cityxRetryDelay,CITYX_IO} from '../../js/cityx_loader.js';
import {CITYX_FADE_SECONDS} from '../../js/cityx_policy.js';
const opt=name=>{const i=process.argv.indexOf(name),value=i>=0?process.argv[i+1]:null;if(!value||value.startsWith('--'))throw Error(`Required argument: ${name}`);return value;};
const base=path.resolve(opt('--base'));
const {createCityxPropAssets,CITYX_LAMP}=await import('../../js/cityx_materials.js');
const beforeModule=await import(pathToFileURL(path.join(base,'js/cityx_materials.js')).href);
const oldAssets=beforeModule.createCityxPropAssets(),assets=createCityxPropAssets();
const oldSource=fs.readFileSync(path.join(base,'js/cityx.js'),'utf8');
const oldBase=Number(oldSource.match(/dummy\.position\.set\(x,([\d.]+),z\)/)[1]);
const oldTimeout=Number(fs.readFileSync(path.join(base,'js/cityx_loader.js'),'utf8').match(/timeoutMs=(\d+)/)[1]);
const core=fs.readFileSync(new URL('../../js/props.js',import.meta.url),'utf8').match(/const LAMP_H = ([\d.]+), LAMP_REACH = ([\d.]+);/);
const profile=a=>{
  const lamp=a.geometries[2],pool=a.geometries[4],points=[];
  for(let i=0;i<lamp.attributes.position.count;i++)if(lamp.attributes.aCityxGlow.getX(i)===1)points.push([lamp.attributes.position.getY(i),lamp.attributes.position.getZ(i)]);
  return {lensY:points.reduce((s,p)=>s+p[0],0)/points.length,lensReach:points.reduce((s,p)=>s+p[1],0)/points.length,
    poolOffset:pool.attributes.position.getY(0),triangles:a.geometries.map(g=>(g.index?.count||g.attributes.position.count)/3),
    bytes:a.geometries.map(g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(g.index?.array.byteLength||0))};
};
const before=profile(oldAssets),after=profile(assets);
assert.deepEqual(after.bytes,before.bytes);assert.deepEqual(after.triangles,before.triangles);
assert.equal(CITYX_LAMP.height,Number(core[1]));assert.equal(CITYX_LAMP.reach,Number(core[2]));
const dir=new URL('../../content/cityx/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir)));
const rows=[],mallOwners=[],timeouts=[];
for(const tile of manifest.tiles){
  const data=JSON.parse(gunzipSync(fs.readFileSync(new URL(tile.file,dir)))),meshes={};
  if(data.meshes.mall)mallOwners.push(tile.key);
  for(const [kind,g]of Object.entries(data.meshes))if(['ground','roads','roadsBand','sidewalk','sidewalkBand'].includes(kind)){
    meshes[kind]={};for(const key of ['position','index']){const a=g[key],b=Uint8Array.from(Buffer.from(a.data,'base64'));meshes[kind][key]={array:new globalThis[a.type](b.buffer)};}
  }
  const points=data.props.filter(p=>p[2]===1),iterator=cityxWalkingLevels(meshes,points);let r,yields=0;
  do{r=iterator.next();if(!r.done)yields++;}while(!r.done);
  const levels=Array.from(r.value.levels);
  rows.push({key:tile.key,lamps:points.length,matched:r.value.matched,yields,
    oldBelowWalking:levels.filter(y=>oldBase+before.poolOffset<y).length,
    newAboveWalking:levels.filter(y=>y+after.poolOffset>y).length,
    minSurface:levels.length?Math.min(...levels):null,maxSurface:levels.length?Math.max(...levels):null});
  timeouts.push({key:tile.key,downloadBytes:tile.downloadBytes,beforeMs:oldTimeout,afterMs:cityxLoadTimeout(tile)});
}
const result={before:{...before,instanceBase:oldBase},after:{...after,config:CITYX_LAMP},core:{height:Number(core[1]),reach:Number(core[2])},
  rows,mallOwners,timeouts,io:CITYX_IO,backoff:Array.from({length:8},(_,i)=>({attempt:i+1,delayMs:cityxRetryDelay(i+1)})),fadeSeconds:CITYX_FADE_SECONDS};
fs.writeFileSync(opt('--out'),JSON.stringify(result,null,2)+'\n');oldAssets.dispose();assets.dispose();
console.log(JSON.stringify({lamps:rows.reduce((n,r)=>n+r.lamps,0),matched:rows.reduce((n,r)=>n+r.matched,0),
  beforeHidden:rows.reduce((n,r)=>n+r.oldBelowWalking,0),mallOwners,timeoutRange: [Math.min(...timeouts.map(r=>r.afterMs)),Math.max(...timeouts.map(r=>r.afterMs))]}));

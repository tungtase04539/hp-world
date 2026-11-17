await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const T=await import('three'),{mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
const {createFishMeshes,bambooTexture}=await import('../js/hobby/fish_mesh.js');
const {createFishRemote}=await import('../js/hobby/fish_remote.js');
const {ROD_IDS,rodLookIndex,rodFittings}=await import('../js/hobby/rod_looks.js');
const {FISHING_SPOTS}=await import('../js/shared/fish_spots.js');
const tris=g=>(g.index?.count??g.attributes.position.count)/3;
function game(tier){return {tier,world:{},scene:new T.Scene(),surfaceY:()=>0,player:{group:new T.Group(),setHold(){}}};}
function watch(resource,counts){if(resource&&!counts.has(resource)){counts.set(resource,0);resource.addEventListener('dispose',()=>counts.set(resource,counts.get(resource)+1));}}

test('ACTGEAR2 rods retain the exact base bamboo painter and tier topology with a thicker tapered blank at every tier',()=>{
 const base=execFileSync('git',['show','811ae2d423b0199280664dc7951da234d2abab72:js/hobby/fish_mesh.js'],{encoding:'utf8',timeout:10000}),live=fs.readFileSync(new URL('../js/hobby/fish_mesh.js',import.meta.url),'utf8');
 assert.equal(live.slice(live.indexOf('export function bambooTexture'),live.indexOf('export function floatTexture')),base.slice(base.indexOf('export function bambooTexture'),base.indexOf('export function floatTexture')));
 for(const tier of [0,1,2,3]){const m=createFishMeshes(game(tier)),g=new T.CylinderGeometry(.012,.025,3.6,tier<=1?6:8,tier<=1?8:12,true);g.translate(0,1.8,0);
  try{for(const key of Object.keys(g.attributes))assert.deepEqual(m.rod.geometry.attributes[key].array,g.attributes[key].array);assert.deepEqual(m.rod.geometry.index.array,g.index.array);assert.equal(m.rod.children.length,0);assert.equal(m.rod.material.map.image.width,64);assert.equal(m.rod.material.map.image.height,256);}finally{m.destroy();g.dispose();}
 }
});

test('ACTGEAR2 local rod looks cache maps, obey budgets, bend fittings and dispose every resource once',()=>{
 for(const tier of [0,1,2,3]){const m=createFishMeshes(game(tier)),counts=new Map(),maps=[];
  watch(m.rod.geometry,counts);watch(m.rod.material,counts);watch(m.rod.material.map,counts);
  m.start({cx:0,cz:0});
  for(const id of ROD_IDS){m.setRod(id);const map=m.rod.material.map;maps.push(map);watch(map,counts);const fitting=m.rod.children[0];
   if(fitting){watch(fitting.geometry,counts);watch(fitting.material,counts);}
   assert.equal(map.image.width,64);assert.equal(map.image.height,256);
   assert.ok(tris(m.rod.geometry)+(fitting?tris(fitting.geometry):0)<=[400,900,2000,2000][tier],id+' T'+tier);
   assert.ok(m.rod.children.length<2);if(tier===0||id===ROD_IDS[0])assert.equal(fitting,undefined);
   if(fitting){const before=fitting.geometry.attributes.position.array.slice();m.update({active:true,phase:'reeling',elapsed:.1,tension:.8,progress:.2},.016,0,false);assert.notDeepEqual(fitting.geometry.attributes.position.array,before);}
  }
  for(let i=0;i<ROD_IDS.length;i++){m.setRod(ROD_IDS[i]);assert.equal(m.rod.material.map,maps[i]);}
  m.setRod('unknown');assert.equal(m.rod.material.map,maps[0]);m.setRod();assert.equal(m.rod.material.map,maps[0]);
  m.destroy();m.destroy();for(const n of counts.values())assert.equal(n,1);
 }
});

test('ACTGEAR2 remote rods keep one instanced draw and select atlas strip by rod_id',()=>{
 for(const tier of [0,1,2,3]){const remote=createFishRemote(game(tier)),rods=remote.root.children[0],counts=new Map();remote.root.traverse(o=>{watch(o.geometry,counts);watch(o.material,counts);watch(o.material?.map,counts);});
  const rows=FISHING_SPOTS.filter(s=>s.zone==='core').slice(0,remote.cap).map((s,i)=>({spot_id:s.id,rod_id:ROD_IDS[i%5],expires_at:new Date(20000).toISOString(),bite_at:new Date(10000).toISOString()}));
  remote.setRemote(rows);assert.equal(rods.isInstancedMesh,true);assert.equal(remote.root.children.filter(o=>o===rods).length,1);
  assert.equal(rods.material.map.image.width,tier<=1?160:320);assert.equal(rods.material.map.image.height,tier<=1?128:256);
  assert.deepEqual(Array.from(rods.geometry.attributes.rodLook.array).slice(0,rows.length),rows.map(r=>rodLookIndex(r.rod_id)));
  rows[0].rod_id=null;remote.setRemote(rows);assert.equal(rods.geometry.attributes.rodLook.getX(0),0);rows[0].rod_id='unknown';remote.setRemote(rows);assert.equal(rods.geometry.attributes.rodLook.getX(0),0);
  const shader={vertexShader:'#include <uv_vertex>'};rods.material.onBeforeCompile(shader);assert.match(shader.vertexShader,/attribute float rodLook/);assert.match(shader.vertexShader,/vMapUv.x=.*rodLook.*5.0/);assert.match(rods.material.customProgramCacheKey(),/actgear2-rod-atlas/);
  remote.destroy();remote.destroy();for(const n of counts.values())assert.equal(n,1);
 }
});

test('ACTGEAR2 new rod frame regions allocate no geometry, material, texture or temporary collections',()=>{
 for(const file of ['fish_mesh.js','fish_remote.js']){const src=fs.readFileSync(new URL('../js/hobby/'+file,import.meta.url),'utf8');for(const [,frame] of src.matchAll(/\/\/ @frame([\s\S]*?)\/\/ @endframe/g))assert.doesNotMatch(frame,/\bnew\s|\.map\(|\.slice\(|\.clone\(/);}
});

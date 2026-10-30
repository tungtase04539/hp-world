import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {register} from 'node:module';
register('../tools/cityx_node_loader.mjs',import.meta.url);
const THREE=await import('three');
import {CITYX_ALLEYS,CITYX_AREAS} from '../tools/data/cityx_osm.mjs';
import {detailContext,tileSurfaces} from '../tools/cityx_detail.mjs';
import {pointInPoly} from '../tools/bgeom.mjs';
const {buildFacadeAtlas}=await import('../js/facade_atlas.js');
const {createCityxMaterials,createCityxPropAssets,cityxPropCost,cityxSurfacePixels}=await import('../js/cityx_materials.js');
const dir=process.env.CITYX_DATA_DIR?pathToFileURL(process.env.CITYX_DATA_DIR.replace(/[\\/]$/,'')+'/'):new URL('../content/cityx/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir)));

test('a narrow tube chooses the alley-facing edge rather than its shared side wall',()=>{
  const P=[[0,0],[0,15],[4,15],[4,0]],b=[P,14,0,0xffffff,0x999999,7];
  const ctx=detailContext({roads:[],alleys:[{id:7,kind:0,w:3,pts:[[-20,18],[20,18]]}],buildings:[b],height:()=>2,isWater:()=>false,nearJunction:()=>false});
  const f=ctx.front(P);assert.equal(f.edge,1);assert.equal(f.rc,2);assert.equal(f.source,7);assert.equal(f.alley,true);
  const t={x:0,z:0,meshes:{},buildings:[],fronts:[]};tileSurfaces(t,ctx);assert.ok(t.meshes.ground.index.length>0);
});

test('generated alley/nav/frontage database covers the southern extension and never spawns under buildings',()=>{
  assert.ok(CITYX_ALLEYS.length>1000);assert.ok(CITYX_ALLEYS.some(a=>a.pts.some(p=>p[1]>2200)));
  assert.ok(CITYX_AREAS.some(a=>a.kind===4));assert.ok(CITYX_AREAS.some(a=>a.kind===2));
  const ids=new Set(CITYX_ALLEYS.map(a=>a.id)),types=new Set();let alleys=0,nav=0,fronts=0;
  const assets=createCityxPropAssets();
  for(const tile of manifest.tiles){
    const t=JSON.parse(gunzipSync(fs.readFileSync(new URL(tile.file,dir))));
    assert.equal(t.fronts.length,t.buildings.length);
    for(let i=0;i<t.fronts.length;i++){
      const [edge,id,rc,distance]=t.fronts[i];assert.ok(edge>=0&&edge<t.buildings[i][0].length);assert.ok(rc>=0&&rc<=2);
      if(rc===2){assert.ok(ids.has(id));fronts++;}assert.ok(distance>=-1);
    }
    for(const a of t.alleys){assert.ok(ids.has(a.id));assert.ok(a.w>=1.2&&a.w<=5);assert.ok([...a.a,...a.b].every(Number.isFinite));const x=(a.a[0]+a.b[0])/2,z=(a.a[1]+a.b[1])/2;assert.ok(!t.buildings.some(b=>pointInPoly(b[0],x,z)));alleys++;}
    for(const a of t.nav){assert.equal(a.length,6);assert.ok(a.every(Number.isFinite));assert.ok(a[4]>0);assert.ok(a[5]===0||a[5]===1);nav++;}
    const encoded=t.meshes.ground.aFac,bytes=Buffer.from(encoded.data,'base64');for(let i=2;i<bytes.length;i+=4)types.add(bytes[i]);
    const props=cityxPropCost(t.props,assets.geometries);let tris=props.triangles,gpu=props.bytes,calls=props.calls;
    for(const g of Object.values(t.meshes)){tris+=Buffer.from(g.index.data,'base64').length/4/3;calls++;for(const a of Object.values(g))gpu+=Buffer.from(a.data,'base64').length;}
    assert.equal(tile.triangles,tris,'estimates use the actual shared prop geometries');assert.equal(tile.bytes,gpu);assert.equal(tile.calls,calls);
  }
  assets.dispose();assert.equal(alleys,manifest.alleys.segments);assert.equal(nav,manifest.alleys.navSegments);assert.equal(fronts,manifest.alleys.fronts);
  assert.deepEqual([...types].sort(),[0,1,2,3,4,5,6,7]);
});

test('surface/core SIGN atlas composition stays valid, and resources dispose once',()=>{
  buildFacadeAtlas(64,{layoutOnly:true});
  assert.deepEqual(cityxSurfacePixels(128),cityxSurfacePixels(128));
  const base=new THREE.MeshLambertMaterial(),m=createCityxMaterials(base);const freed=[];
  for(const [name,obj]of [['surface',m.surface],['facade',m.facade],['mall',m.mall],['atlas',m.surface.map]])obj.addEventListener('dispose',()=>freed.push(name));
  const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <color_fragment>\n#include <emissivemap_fragment>',uniforms:{}};
  m.surface.onBeforeCompile(shader);assert.match(shader.fragmentShader,/textureGrad\(map/);assert.match(shader.fragmentShader,/surfaceCell/);
  const mall={...shader,uniforms:{}};m.mall.onBeforeCompile(mall);assert.match(mall.fragmentShader,/:vec3\(0\.\)/);
  const facade={vertexShader:'',fragmentShader:'vec2 gx = dFdx(q) * dq, gy = dFdy(q) * dq;vec4 tx = fabSample(m);',uniforms:{}};
  m.facade.onBeforeCompile(facade);assert.ok(!facade.fragmentShader.includes('undefined'));
  assert.doesNotMatch(facade.fragmentShader,/uCityxSigns|cityxGlyph|cityxWord/,'CITYX must reuse the core SIGN atlas rather than drawing ASCII text');
  m.dispose();base.dispose();assert.deepEqual(freed.sort(),['atlas','facade','mall','surface']);
});

test('CITYX S walls use the glass membership map at sampling and class reconstruction',async()=>{
  const {fabricMaterial}=await import('../js/citygen.js');
  // Only defer the atlas worker: real core shader, no raster canvas in Node.
  const previous=globalThis.Worker;globalThis.Worker=class {postMessage(){}};
  let core;try{core=fabricMaterial();}finally{if(previous)globalThis.Worker=previous;else delete globalThis.Worker;}
  const assets=createCityxMaterials(core);
  const shader={vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader,uniforms:{}};
  assets.facade.onBeforeCompile(shader,{capabilities:{isWebGL2:true}});
  const {MOD}=await import('../js/facade_atlas.js');
  const side=`abs(m - ${MOD.S_EXP1}.0) < 0.5`;
  assert.equal(shader.fragmentShader.split(side).length-1,2,'sample and decode must agree');
  assert.match(shader.fragmentShader,/gW = clamp\(fabGlass/);assets.dispose();
});

test('all shared prop classes are instancing-ready, stay within cell estimates and release resources',()=>{
  const a=createCityxPropAssets(),events=[];
  a.geometries.forEach((g,k)=>{assert.ok(g.attributes.aCityxGlow);g.addEventListener('dispose',()=>events.push(k));});
  assert.ok(a.leafMaterial.alphaTest>0);assert.equal(a.leafMaterial.side,THREE.DoubleSide);
  const pixels=a.leafMaterial.map.image.data;let empty=0,opaque=0;
  for(let i=3;i<pixels.length;i+=4){if(pixels[i]===0)empty++;else opaque++;}
  assert.ok(empty>0&&opaque>0,'leaf cutout has both open sky and foliage');
  assert.equal(a.poolMaterial.blending,THREE.AdditiveBlending);assert.equal(a.poolMaterial.depthWrite,false);
  for(const [name,obj]of [['material',a.material],['leaves',a.leafMaterial],['cutout',a.leafMaterial.map],['poolMaterial',a.poolMaterial],['poolTexture',a.poolMaterial.map]])obj.addEventListener('dispose',()=>events.push(name));
  const c=cityxPropCost([[0,0,0,0],[1,0,1,0],[2,0,2,0]],a.geometries);
  assert.equal(c.calls,5);assert.ok(c.triangles<400);assert.ok(c.bytes<65536);a.dispose();assert.deepEqual(events,[0,1,2,3,4,'material','leaves','cutout','poolMaterial','poolTexture']);
});

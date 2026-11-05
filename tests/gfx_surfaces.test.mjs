import test from 'node:test';import assert from 'node:assert/strict';
import { ROAD_CLASSES,LAND_CLASSES,SURFACE_CLASSES,clampAlbedo,lowPoint,roadClass } from '../js/gfx/surfaces/classes.js';
import { createWetInput } from '../js/gfx/surfaces/wet_input.js';
import { LU } from '../js/landuse.js';
test('XB6 all layers and landuse classes have design and wet rows',()=>{
 assert.equal(ROAD_CLASSES.length,10);for(const n of Object.values(LU))assert.ok(LAND_CLASSES[n]);
 assert.deepEqual(ROAD_CLASSES.map(id=>id?.slice(7)??null),['asphalt_new','concrete_yard','paver_concrete','paver_concrete','paver_terracotta','paver_concrete','kerb_granite',null,null,'embankment_stone']);
 assert.equal(roadClass(0,0),'ground.asphalt_new');assert.equal(roadClass(0,1),'ground.asphalt_old');for(const c of Object.values(SURFACE_CLASSES))assert.ok(c.xd5);
 for(const c of Object.values(SURFACE_CLASSES)){assert.ok(c.token);assert.ok(c.wet);for(let i=0;i<=255;i++){const rgb=clampAlbedo([i/255,i/510,i/1020],c),y=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;assert.ok(y>=c.token.albedo_lum_linear.dark-1e-6&&y<=c.token.albedo_lum_linear.light+1e-6);}}
 let prev=1;for(let d=0;d<20;d+=.1){assert.ok(lowPoint(d)<=prev);prev=lowPoint(d);}
});
test('XB6 puddle model real seconds: 8 min fill, drizzle cap, 25 min drain',()=>{
 const w=createWetInput();w.update(120,{rain:.85,wetness:1});assert.equal(w.state().puddleFill,.25);w.update(360,{rain:.85,wetness:1});assert.equal(w.state().puddleFill,1);w.update(750,{rain:0,wetness:0});assert.equal(w.state().puddleFill,.5);w.update(750,{rain:0,wetness:0});assert.equal(w.state().puddleFill,0);w.update(750,{rain:.28,wetness:.8});assert.equal(w.state().puddleFill,.175);w.update(7500,{rain:.28,wetness:.8});assert.equal(w.state().puddleFill,.35);
});

test('XB6 direct surface patches preserve marking construction and extend cache keys',async()=>{
 const {buildFixture,compileMaterial}=await import('../tools/qa/gfx/xb6_shader_sha.mjs');const {applyRoadSurfaces}=await import('../js/gfx/surfaces/road.js');const {applyGroundSurfaces}=await import('../js/gfx/surfaces/ground.js');
 const {THREE,materials}=await buildFixture(undefined,false);for(const name of ['road','ground']){const [,mat,type]=materials.find(r=>r[0]===name),key=mat.customProgramCacheKey(),old=compileMaterial(THREE,mat,type);(name==='road'?applyRoadSurfaces:applyGroundSurfaces)(mat,{THREE,profile:'T1'});const sh=compileMaterial(THREE,mat,type);assert.notEqual(mat.customProgramCacheKey(),key);assert.ok(mat.customProgramCacheKey().startsWith(key));assert.ok(sh.fragmentShader.includes('uSurfaceWetness'));assert.ok(!sh.fragmentShader.includes('xb6RippleNormal'));
 if(name==='road'){for(const line of old.fragmentShader.split('\n').filter(l=>/paint[WCY] =|float pw =|col = mix\(col, (yCol|vec3\(0.80)/.test(l)))assert.ok(sh.fragmentShader.includes(line),line);assert.ok(sh.fragmentShader.includes('pow(max(r,0.04),4.0)'));}
 }
});

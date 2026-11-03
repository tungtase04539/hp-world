import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import * as THREE from '../lib/three.module.js';
const source=readFileSync(new URL('../js/hobby/kite_mesh.js',import.meta.url),'utf8').replace("'three'",JSON.stringify(new URL('../lib/three.module.js',import.meta.url).href)).replace("'./kite_design.js'",JSON.stringify(new URL('../js/hobby/kite_design.js',import.meta.url).href));
const mesh=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('G6: the pixel floor is capped at 1.45 and scales every ribbon vertex with its sail',()=>{
 for(const height of [1,4,10,20,30,50])assert.ok(mesh.kitePaperScale(height,32)<=1.45);
 assert.equal(mesh.kitePaperScale(30,32),32/30);assert.equal(mesh.kitePaperScale(50,32),1);
 const m=mesh.kiteMaterial(null),shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};m.material.onBeforeCompile(shader);
 assert.match(shader.vertexShader,/if\(kiteGlow < 0.5\) transformed \*= uKitePaperScale/);assert.doesNotMatch(shader.vertexShader,/transformed.y \+= uKiteTailAnchor/);m.material.dispose();
});
test('G6/H4: the amber core covers paper and survives the HDR exposure path',()=>{
 const m=mesh.kiteMaterial(null),shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};m.material.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/float energy=mix\(exp\(-r\*r\*24.\)\*\.85,1.0,core\)/);assert.match(shader.fragmentShader,/vec3\(1.0, 0.55, 0.16\)/);assert.match(shader.fragmentShader,/vec4\(warm\*energy\*fade,core\*fade\)/);m.material.dispose();
});
test('G6: low tiers have a daytime contrast floor without changing high-tier or night endpoints',()=>{
 const s=mesh.createKiteString();for(const tier of [0,1]){mesh.styleKiteString(s.material,0,tier);assert.equal(s.material.color.getHexString(),'a89a80');assert.equal(s.material.opacity,.72);mesh.styleKiteString(s.material,1,tier);assert.equal(s.material.color.getHexString(),'6b6359');assert.ok(Math.abs(s.material.opacity-.55*.6/.84)<1e-9);}
 mesh.styleKiteString(s.material,0,3);assert.equal(s.material.color.getHexString(),'e9dbc0');s.geometry.dispose();s.material.dispose();
});
test('G1/G6: the spool-to-palm segment and the 32-point main string share one continuous buffer',()=>{
 const s=mesh.createKiteString(34),p={x:1,y:2,z:3};s.points.set([.8,1.8,3,1,2,3]);mesh.updateKiteString(s.points,6,p,10,20,30,30,.5);
 assert.deepEqual([...s.points.slice(0,6)],[Math.fround(.8),Math.fround(1.8),3,1,2,3]);assert.deepEqual([...s.points.slice(6,9)],[1,2,3]);assert.deepEqual([...s.points.slice(-3)],[10,20,30]);s.geometry.dispose();s.material.dispose();
});

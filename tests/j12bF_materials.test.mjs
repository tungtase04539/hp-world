import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../lib/three.module.js';
const source=readFileSync(new URL('../js/hobby/kite_mesh.js',import.meta.url),'utf8');
const moduleSource=source.replace("'three'",JSON.stringify(new URL('../lib/three.module.js',import.meta.url).href)).replace("'./kite_design.js'",JSON.stringify(new URL('../js/hobby/kite_design.js',import.meta.url).href));
const mesh=await import('data:text/javascript;base64,'+Buffer.from(moduleSource).toString('base64'));
test('F1: own paper has a bounded pixel floor, moving the tail anchor without stretching its ribbon',()=>{
  assert.equal(typeof mesh.kitePaperScale,'function');
  for(const minimum of [30,32])for(const pixels of [18,24,30,40])assert.ok(pixels*mesh.kitePaperScale(pixels,minimum)>=minimum-1e-9);
  assert.equal(mesh.kitePaperScale(4,32),2);assert.equal(mesh.kitePaperScale(80,32),1);
  const m=mesh.kiteMaterial(null),shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};m.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uKitePaperScale.value,1);assert.match(shader.vertexShader,/transformed.y \+= uKiteTailAnchor \* \(uKitePaperScale - 1.0\)/);assert.match(shader.vertexShader,/else if\(kiteGlow < 0.5\) transformed \*= uKitePaperScale/);
  const k=mesh.kiteGeometry('life2_kite_phuong',1);for(const i of k.tailIndices)assert.equal(k.geometry.attributes.kiteGlow.getX(i),-1);assert.ok(k.paperPoints instanceof Float32Array);k.geometry.dispose();m.material.dispose();
});
test('F2: paper receives the day translucency term and retains the night emission',()=>{
  const m=mesh.kiteMaterial(null),shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
  m.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/#include <lights_fragment_end>\s*reflectedLight.indirectDiffuse\s*\+=\s*diffuseColor.rgb\s*\*\s*0?\.55\s*\*\s*\(1\.0\s*-\s*uKiteNight\)/);
  assert.match(shader.fragmentShader,/totalEmissiveRadiance\+=diffuseColor.rgb/);
  assert.equal(m.material.customProgramCacheKey(),'j12b-kite-lantern-v2');m.material.dispose();
});
test('F3: distance scaled warm lantern and larger core use the same geometry and draw',()=>{
  const m=mesh.kiteMaterial(null),shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};m.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/position.xy\s*\*\s*max\(1\.0,\s*-lantern.z\s*\*\s*0\.02\)/);
  assert.match(shader.fragmentShader,/exp\(-r\*r\*24\.\)\*\.85/);assert.match(shader.fragmentShader,/vec3\(1\.0,\s*0\.70,\s*0\.28\)/);
  for(const tier of [0,1,3]){
    const k=mesh.kiteGeometry('life2_kite_phuong',tier),g=k.geometry;let cores=0;
    for(let i=0;i<g.attributes.position.count;i++)if(g.attributes.kiteGlow.getX(i)>1.5){cores++;assert.ok(Math.abs(Math.abs(g.attributes.position.getX(i))-.05)<1e-6);}
    assert.equal(cores,tier===0?0:4);assert.ok(g.index.count/3<=(tier===0?400:1500));assert.equal(g.groups.length,0);g.dispose();
  }m.material.dispose();
});
test('F3: the Gaussian halo has a 20/28 CSS-pixel floor on phone and PC, independently of DPR',()=>{
  assert.equal(typeof mesh.kiteLanternScale,'function');
  for(const tier of [0,1,3])for(const height of [390,720,844])for(const distance of [6,30,40,70])for(const fov of [60,68]){
    const scale=mesh.kiteLanternScale(distance,fov,height,tier),diameter=.52*Math.max(1,distance*.02)*scale*height/(2*distance*Math.tan(fov*Math.PI/360));
    assert.ok(diameter>=(tier===0?28:20)-1e-9);
  }
});
test('F4/F14: allocation-free string style interpolates day/night colour, opacity and low tier alpha',()=>{
  assert.equal(typeof mesh.styleKiteString,'function');
  const string=mesh.createKiteString(),original=string.material.color;
  for(const tier of [0,1,3])for(const night of [0,.5,1]){
    mesh.styleKiteString(string.material,night,tier,.8);
    const color=new THREE.Color('#e9dbc0').lerp(new THREE.Color('#6b6359'),night);
    assert.ok(original.distanceTo?original.distanceTo(color)<1e-10:Math.abs(original.r-color.r)+Math.abs(original.g-color.g)+Math.abs(original.b-color.b)<1e-10);
    assert.equal(string.material.color,original);assert.ok(Math.abs(string.material.opacity-.8*(tier<=1?.6:.84)*(1+(.55/.84-1)*night))<1e-10);
    assert.equal(string.material.fog,true);
  }string.geometry.dispose();string.material.dispose();
});
test('F5: tail stays 0.10 m wide through 20 m, then grows with camera distance in place',()=>{
  const k=mesh.kiteGeometry('life2_kite_phuong',1),array=k.geometry.attributes.position.array;
  for(const dist of [0,10,20,30,60]){
    mesh.animateKiteTail(k,2,5,false,dist);
    for(let i=0;i<k.tailIndices.length;i+=2){const width=array[k.tailIndices[i+1]*3]-array[k.tailIndices[i]*3];assert.ok(Math.abs(width-.1*Math.max(1,dist/20))<1e-6);}
    assert.equal(k.geometry.attributes.position.array,array);
  }k.geometry.dispose();
});

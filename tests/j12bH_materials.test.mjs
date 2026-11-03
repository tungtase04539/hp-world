import './net/register.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';
const THREE=await import('three'),{createKiteSpool}=await import('../js/hobby/kite_spool.js'),{kiteMaterial}=await import('../js/hobby/kite_mesh.js');
test('H5: the spool separates dark wood, dark disc rims and two cord ridges within its LOD budget',t=>{
 const rows=[];
 for(const tier of [0,1,2,3]){
  const s=createKiteSpool(tier),g=s.mesh.geometry,a=g.attributes.color,colors=new Map(),v=new THREE.Color();
  for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i);const key=v.getHexString();colors.set(key,(colors.get(key)||0)+1);}
  for(const c of ['8a5a2b','a8743a','6b4a2a','e9dbc0','6b5236'])assert.ok(colors.has(c),'missing '+c+' tier '+tier);
  const ridgeX=new Set();for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i);if(v.getHexString()==='6b5236')ridgeX.add(Math.sign(g.attributes.position.getX(i)));}
  assert.deepEqual([...ridgeX].sort(),[-1,1]);assert.ok(g.index.count/3<300);assert.equal(g.groups.length,0);
  rows.push({tier,triangles:g.index.count/3,colors:Object.fromEntries(colors)});s.dispose();
 }
 t.diagnostic(JSON.stringify(rows));
});
test('H4: direct and HDR materials select their own exposure-safe lantern shader, including sprite-only centre',()=>{
 for(const tier of [0,1,2,3]){
  const m=kiteMaterial(null,tier),s={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};m.material.onBeforeCompile(s);
  assert.equal(m.material.defines.KITE_TIER,tier);assert.match(s.fragmentShader,/mix\(paper,vec3\(1.0,.55,.16\)\*\.6,.7\)/);assert.match(s.fragmentShader,/warm=.*HP_UNLIT_K/);
  assert.match(s.fragmentShader,/core=1.0-smoothstep\(.08,.15,r\/KITE_CORE_SCALE\)/);assert.match(s.fragmentShader,/min\(outgoingLight,vec3\(.35\)\*HP_UNLIT_K\)/);m.material.dispose();
 }
});
test('H5: winding leaves the exposed axle grip at the palm and the cord outside the fist',()=>{
 const spool=createKiteSpool(1),palm=new THREE.Vector3(3,2,-8),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),1.2);
 for(const angle of [0,.6,Math.PI,Math.PI*2]){
  spool.place(palm,rotation,angle);spool.mesh.updateMatrixWorld(true);
  assert.ok(spool.mesh.localToWorld(new THREE.Vector3(.115,0,0)).distanceTo(palm)<1e-8);
  assert.ok(Math.abs(spool.mesh.position.distanceTo(palm)-.115)<1e-8);
 }
 spool.dispose();
});
test('H5: the spool fill preserves vertex hue instead of whitening small wood rims',()=>{
 for(const tier of [1,3]){
  const s=createKiteSpool(tier),shader={fragmentShader:THREE.ShaderLib[tier===1?'lambert':'standard'].fragmentShader};
  s.mesh.material.onBeforeCompile(shader);assert.equal(s.mesh.material.emissive.getHex(),0);
  assert.match(shader.fragmentShader,/totalEmissiveRadiance \+= diffuseColor.rgb \* .085/);s.dispose();
 }
});

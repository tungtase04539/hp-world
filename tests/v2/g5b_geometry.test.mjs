import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import * as THREE from 'three';
import { CH, OPT, KIT_U, kitMaterial } from '../../js/models_kit.js';

// Regression: the six D7 rigid builders and explicit profiles do not exist on BASE.
const { buildVehicleGeometry, applyLivery, V2_VEHICLE_KINDS } = await import('../../js/v2/vehicle_kit.js');
const { VEHICLE_KIT_DATA: D } = await import('../../js/v2/vehicle_kit_data.js');
const dimensions = {
  ba_gac: [3.20, 1.40, 1.24], small_truck: [5.40, 1.95, 2.81],
  small_truck_thung_bat: [5.40, 1.95, 2.70], small_truck_thung_lung: [5.40, 1.95, 2.20],
  container_tractor: [6.90, 2.50, 3.82], skeletal_trailer_40: [12.50, 2.48, null],
};
const profiles = ['T3', 'T2', 'T2M', 'T1', 'T0', 'far'];
const measured = [];
const close = (a,b,e=.01) => assert.ok(Math.abs(a-b)<=e, `${a} vs ${b}, tolerance ${e}`);

test('G5b polish: ba gac mirrors and front indicators have physical mounts at every retained profile',()=>{
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  try{for(const profile of ['T3','T2M','T1','T0']){
    const g=buildVehicleGeometry('ba_gac',{profile}),mesh=new THREE.Mesh(g,material);mesh.updateMatrixWorld(true);
    // These rays cross the formerly empty gap between the handlebar and mirror pods,
    // and the gap between the central headlamp and the retained left indicator.
    for(const [x,y,z]of [[-.28,1.11,.95],[.28,1.11,.95],[.13,.98,1.1]]){
      const ray=new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(0,0,1),0,.24);
      assert.ok(ray.intersectObject(mesh).length,`${profile}: disconnected mirror/indicator at ${x},${y}`);
    }
    g.dispose();
  }}finally{material.dispose();}
});

test('G5b geometry: every D7 rigid/profile has one owned geometry, real bounds, wheel contacts and lamp layers', () => {
  assert.ok(Object.isFrozen(V2_VEHICLE_KINDS));
  assert.deepEqual([...V2_VEHICLE_KINDS].sort(), Object.keys(dimensions).sort());
  for (const [kind, dims] of Object.entries(dimensions)) for (const profile of profiles) {
    const g = buildVehicleGeometry(kind, {profile});
    assert.ok(g.isBufferGeometry, `${kind}/${profile}`);
    assert.equal(g.groups.length, 0, 'one draw group');
    const triangles = g.index.count / 3, row = D.vehicles[kind];
    assert.ok(Number.isInteger(triangles) && triangles <= row.budgets.tris[profile], `${kind}/${profile}: ${triangles} > ${row.budgets.tris[profile]}`);
    for (const attr of ['position', 'normal', 'color', 'aKit']) {
      assert.ok(g.attributes[attr], attr);
      assert.ok([...g.attributes[attr].array].every(Number.isFinite), `${kind}/${profile}/${attr} finite`);
    }
    assert.equal(g.getAttribute('aPaint2'), undefined);
    const size = g.boundingBox.getSize(new THREE.Vector3());
    close(size.z, dims[0], dims[0]*.03); close(size.x, dims[1], dims[1]*.03);
    if (dims[2]) close(g.boundingBox.max.y, dims[2], dims[2]*.03);
    close(g.boundingBox.min.y, 0, .01);
    assert.deepEqual(g.userData.sockets, row.sockets || {});
    if (kind === 'skeletal_trailer_40') {
      close(g.boundingBox.max.z, .9, .03); close(g.boundingBox.min.z, -11.6, 12.5*.03);
      assert.deepEqual(g.userData.containerSlots, row.containerSlots);
      for (const slot of g.userData.containerSlots) assert.equal(slot.centre[1], 1.39);
    }
    const pos = g.getAttribute('position');
    assert.ok(g.userData.wheels.length >= 3);
    for (const w of g.userData.wheels) {
      let low=Infinity;
      for(let i=w.start;i<w.start+w.count;i++) low=Math.min(low,pos.getY(i));
      close(low,0,.01);
    }
    const channels = new Set(Array.from(g.getAttribute('aKit').array).filter((_,i)=>i%4===0));
    const lampFace=(ch,front)=>{
      const kit=g.getAttribute('aKit');let face=front?-Infinity:Infinity;
      for(let i=0;i<pos.count;i++)if(kit.getX(i)===ch)face=front?Math.max(face,pos.getZ(i)):Math.min(face,pos.getZ(i));
      return face;
    };
    assert.ok(lampFace(CH.TAIL_CORE,false)<lampFace(CH.TAIL_LENS,false)-.001,`${kind}/${profile}: rear core must stay in front of its lens, with no envelope-clipping z-fight`);
    if(kind!=='skeletal_trailer_40')assert.ok(lampFace(CH.HEAD_CORE,true)>lampFace(CH.HEAD_LENS,true)+.001,`${kind}/${profile}: head core must stay in front of its lens`);
    if(kind==='small_truck'&&profile!=='far'){
      const k=g.getAttribute('aKit'),c=g.getAttribute('color'),expected=new THREE.Color(D.liveries.jobDefaults.small_truck.thung_kin[0]);
      const fixedColour=Array.from({length:k.count},(_,i)=>i).some(i=>k.getX(i)===CH.FIX&&Math.abs(c.getX(i)-expected.r)<1e-6&&Math.abs(c.getY(i)-expected.g)<1e-6&&Math.abs(c.getZ(i)-expected.b)<1e-6);
      assert.ok(fixedColour,'D7 CSS hex job accent must reach actual fixed vertex colour');
    }
    if(kind==='small_truck_thung_bat'){
      const k=g.getAttribute('aKit'),c=g.getAttribute('color'),expected=new THREE.Color(D.colourTokens[D.liveries.jobDefaults.small_truck.thung_bat[0]]);
      const tarpVertices=Array.from({length:k.count},(_,i)=>i).filter(i=>pos.getY(i)>2.2&&pos.getZ(i)<0&&k.getX(i)===CH.FIX);
      assert.ok(tarpVertices.length>0);
      assert.ok(tarpVertices.every(i=>Math.abs(c.getX(i)-expected.r)<1e-6&&Math.abs(c.getY(i)-expected.g)<1e-6&&Math.abs(c.getZ(i)-expected.b)<1e-6),'loft and far tarp vertices use the D7 job accent');
    }
    // Trailers have red rear layers and amber forward clearance markers, not driving headlights.
    for (const ch of [CH.TAIL, CH.TAIL_CORE, CH.TAIL_LENS, CH.AMBER]) assert.ok(channels.has(ch),`${kind}/${profile} CH ${ch}`);
    if (kind!=='skeletal_trailer_40') for (const ch of [CH.HEAD, CH.HEAD_CORE, CH.HEAD_LENS]) assert.ok(channels.has(ch),`${kind}/${profile} CH ${ch}`);
    measured.push({kind,profile,triangles,budget:row.budgets.tris[profile],bounds:{min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()}});
    g.dispose();
  }
  assert.throws(()=>buildVehicleGeometry('city_bus',{profile:'T3'}), /kind/i);
  assert.throws(()=>buildVehicleGeometry('container_40',{profile:'T3'}), /kind/i);
  assert.throws(()=>buildVehicleGeometry('ba_gac',{}), /profile/i);
  assert.throws(()=>buildVehicleGeometry('ba_gac',{profile:'touch'}), /profile/i);
  if(process.env.G5B_EVIDENCE){mkdirSync(process.env.G5B_EVIDENCE,{recursive:true});writeFileSync(process.env.G5B_EVIDENCE+'/geometry.json',JSON.stringify(measured,null,2)+'\n');}
});

test('G5b geometry: livery uint16 round trip preserves job accent, fixed trim, tier, gates and sibling disposal', () => {
  const a=buildVehicleGeometry('small_truck',{profile:'T3',tier:3}), b=buildVehicleGeometry('small_truck',{profile:'T3',tier:3});
  assert.notEqual(a,b); assert.notEqual(a.getAttribute('color').array,b.getAttribute('color').array);
  const material=kitMaterial({name:'g5b',std:true});
  const mesh=new THREE.InstancedMesh(a,material,1), sibling=new THREE.InstancedMesh(b,material,1);
  mesh.setColorAt(0,new THREE.Color('#E6E3DA'));sibling.setColorAt(0,new THREE.Color('#E6E3DA'));
  a.setAttribute('aOpt',new THREE.InstancedBufferAttribute(new Float32Array([1<<OPT.PARKED]),1));
  const v={mesh,type:'small_truck',tier:3};
  const fixed=Array.from(a.getAttribute('color').array), channels=Array.from(a.getAttribute('aKit').array), other=Array.from(b.getAttribute('color').array);
  const gold=new THREE.Color(D.defaults.geometry.rimTierColours[3]);
  assert.ok(Array.from({length:a.getAttribute('color').count},(_,i)=>i).some(i=>channels[i*4]===CH.FIX&&gold.toArray().every((x,k)=>Math.abs(fixed[i*3+k]-x)<1e-6)),'actual tier-three geometry contains gold fixed trim/rims before livery');
  assert.equal(a.userData.tier,3);
  for(let colour=0;colour<8;colour++)for(let pattern=0;pattern<4;pattern++)for(let emblem=0;emblem<8;emblem++){
    const code=colour+1 | pattern<<4 | emblem<<6 | 1<<9;
    const r=applyLivery(v,code);assert.ok(r.ok);assert.equal(r.code,code);assert.equal(r.colourway,colour);assert.equal(r.pattern,pattern);assert.equal(r.emblem,emblem);assert.equal(r.nameplate,true);
    const c=new THREE.Color();mesh.getColorAt(0,c);const expected=new THREE.Color(D.liveries.fleet.colourways[colour].a);c.toArray().forEach((x,i)=>close(x,expected.toArray()[i],1e-6));
    assert.equal(v.tier,3);assert.ok((a.getAttribute('aOpt').getX(0)|0)&(1<<OPT.PARKED));
    // All source FIX vertices (including jobDefaults colour b and wheel/trim) retain their colour.
    for(let i=0;i<a.getAttribute('aKit').count;i++)if(channels[i*4]===CH.FIX)for(let k=0;k<3;k++)close(a.getAttribute('color').array[i*3+k],fixed[i*3+k],1e-7);
  }
  assert.ok(applyLivery(v,0).ok);const c=new THREE.Color();mesh.getColorAt(0,c);c.toArray().forEach((x,i)=>close(x,new THREE.Color('#E6E3DA').toArray()[i],1e-6));
  for(const code of [-1,65536,1.5,NaN,Infinity,15,1025])assert.equal(applyLivery(v,code).ok,false);
  assert.deepEqual(Array.from(b.getAttribute('color').array),other);
  let sharedDisposed=0;material.addEventListener('dispose',()=>sharedDisposed++);
  a.dispose();assert.equal(sharedDisposed,0);assert.equal(sibling.material,material);assert.ok(b.getAttribute('position').count>0);
  b.dispose();
  const rider=buildVehicleGeometry('ba_gac',{profile:'T3',rider:true});assert.ok(rider.boundingBox.max.y>1.6,'optional driver keeps human scale');assert.ok(rider.index.count/3<=1300);rider.dispose();
});

test('G5b geometry: E15 material retains day/night and PARKED shader gating without a new shader interface', () => {
  const m=kitMaterial({name:'g5b',std:true});
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  m.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uNight,KIT_U.uNight);
  assert.match(shader.vertexShader,/kitBit\(12\.0\)/);
  assert.match(shader.vertexShader,/ch > 24\.5 && ch < 28\.5/);
  assert.doesNotMatch(shader.vertexShader,/aPaint2/);
  assert.match(shader.fragmentShader,/uNight/);
  const expression=shader.vertexShader.match(/vKitLamp = ([^;]+);/)[1];
  const decode=Function('ch','kitBit','return ('+expression+');');
  for(const [ch,lamp]of [[CH.HEAD,1],[CH.TAIL,2],[CH.AMBER,4],[CH.HEAD_CORE,5],[CH.HEAD_LENS,6],[CH.TAIL_CORE,7],[CH.TAIL_LENS,8]]){
    assert.equal(decode(ch,()=>0),lamp);assert.equal(decode(ch,b=>+(b===OPT.PARKED)),0);
  }
  assert.doesNotMatch(shader.fragmentShader,/vKitLamp > 3\.5 && vKitLamp < 4\.5.*totalEmissiveRadiance/,'existing amber fallback stays unlit');
});

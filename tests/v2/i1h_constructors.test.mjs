import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as THREE from 'three';
import {installI1Materials} from '../../js/v2/integration/materials.js';

test('I1h real G5 constructors already borrow the XB7 kit material without a second patch or material owner',async()=>{
  const {setActorLookOverride,isActorMaterial,actorLook}=await import('../../js/gfx/actors/look.js');
  const {kitMaterial}=await import('../../js/models_kit.js');
  const {installTransportVehicles}=await import('../../js/v2/vehicle_kit.js');
  const {buildBusGeometry,buildFerryGeometry}=await import('../../js/v2/vehicle_kit_transit.js');
  setActorLookOverride({actors:true,profile:'T1'});
  const templates=new Map();
  const kit=installTransportVehicles({profile:'T1',registerVehicleTemplate:(kind,row)=>{templates.set(kind,row);return true;},spawn(){}});
  const h=await installI1Materials({v2:{search:'?v2=1&gfx2=actors'},tier:1,renderer:{}});
  const owned=[];
  try{
    assert.ok(actorLook());assert.equal(h.snapshot().actors,true);assert.equal(h.library,null);
    for(const kind of ['ba_gac','small_truck','container_tractor']){
      const a=templates.get(kind).maker(),b=templates.get(kind).maker();owned.push(a.mesh.geometry,b.mesh.geometry);
      assert.equal(a.mesh.material,b.mesh.material);assert.ok(isActorMaterial(a.mesh.material));
      assert.equal(a.mesh.material,kitMaterial({name:kind==='ba_gac'?'veh':'g5b_truck',std:false}));
      assert.equal(a.mesh.customDepthMaterial,a.mesh.material.userData.depth);
    }
    const bus=buildBusGeometry({profile:'T1'}),ferry=buildFerryGeometry({profile:'T1'});owned.push(bus,ferry);
    assert.equal(bus.userData.resources.material,kitMaterial({name:'g5f_bus'}));
    assert.equal(ferry.userData.resources.material,kitMaterial({name:'g5f_ferry'}));
    assert.ok(isActorMaterial(bus.userData.resources.material));assert.ok(isActorMaterial(ferry.userData.resources.material));
    assert.equal(h.coverage.find(r=>r.constructor==='installTransportVehicles').material,'XB7:kitMaterial');
    const borrowed=bus.userData.resources.material;let destroyed=0;
    borrowed.addEventListener('dispose',()=>destroyed++);h.dispose();assert.equal(destroyed,0);
  }finally{for(const g of owned)g.dispose();h.dispose();setActorLookOverride(null);}
});

test('I1h G3 materialFactory is not a geometry seam and actual instanceColor is incompatible with XB3',async()=>{
  const {createPortProps}=await import('../../js/jobs4/port/props.js');
  const {sharedMaterialLibrary}=await import('../../js/gfx/materials/shared.js');
  const read=async p=>JSON.parse(await fs.readFile(new URL('../../'+p,import.meta.url)));
  const library=await sharedMaterialLibrary({profile:'T1',catalog:await read('content/gfx/materials.json'),
    residency:await read('content/gfx/material_residency.json'),texManifest:null,wetUniform:{value:0}});
  const offered=new THREE.MeshStandardMaterial({vertexColors:true}),seen=[];
  const props=createPortProps({profile:'T1',materialFactory:input=>{seen.push(input);return {material:offered,owned:false};}});
  try{
    const root=props.container(),mesh=root.getObjectByName('iso-shells');
    assert.ok(mesh.isInstancedMesh);assert.ok(mesh.instanceColor);
    assert.ok(seen.length);assert.ok(seen.every(r=>!('geometry' in r)&&!('mesh' in r)));
    assert.throws(()=>library.prepare(mesh),/instanceColor\/batchingColor is forbidden/);
    const h=await installI1Materials({v2:{search:'?v2=1'},tier:1});
    assert.match(h.coverage.find(r=>r.constructor==='createPortProps').gap,/instanceColor/);
    h.dispose();
  }finally{props.dispose();offered.dispose();}
});

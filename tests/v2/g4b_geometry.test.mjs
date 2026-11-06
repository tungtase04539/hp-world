import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { ROOM_BUDGETS } from '../../js/shared/interior.js';
import { buildFoodServing } from '../../js/jobs4/food/servings.js';
import { buildKitchenLine, buildStationDressing, checkFoodBudget } from '../../js/jobs4/food/kitchen_line.js';
import { stationCamera } from '../../js/jobs4/food/camera.js';
import { buildRieuSurface, buildSteam, rampState, stageModel } from '../../js/jobs4/food/stages.js';

const look = JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food_look.json', import.meta.url)));
const profiles = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const meshes = o => { const out = []; o.traverse(x => { if (x.isMesh) out.push(x); }); return out; };

test('G4b camera: all 16 work rectangles fit at three aspects, yaw and translated anchors', () => {
  for (const [id, station] of Object.entries(look.stations)) for (const [w, h] of [[1280,720],[390,844],[844,390]]) for (const yaw of [0, Math.PI / 2]) {
    const anchor = { x: 7, y: 2, z: -3, yaw };
    const p = stationCamera({ station, anchor, aspect: w / h, reducedMotion: false });
    assert.ok(p.ok !== false, id);
    assert.equal(p.fit.margin, 1.08);
    assert.equal(p.fit.fovV,station.job==='tra_da'?52:40);
    assert.equal(p.fit.pitchDeg,id==='noi_rieu'?-62:station.job==='tra_da'?-14:-55);
    assert.equal(p.transition.durationMs, 300);
    const camera = new THREE.PerspectiveCamera(p.fit.fovV, w / h, 0.01, 100);
    camera.position.fromArray(p.position); camera.lookAt(new THREE.Vector3().fromArray(p.target)); camera.updateMatrixWorld();
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const v = new THREE.Vector3(x * station.workRect[0] / 2, station.surfaceH, z * station.workRect[1] / 2);
      v.applyAxisAngle(new THREE.Vector3(0,1,0), yaw).add(new THREE.Vector3(anchor.x, anchor.y, anchor.z));
      v.project(camera); assert.ok(Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z > -1 && v.z < 1, `${id} ${w}x${h}: ${v.toArray()}`);
    }
    assert.equal(stationCamera({ station, anchor, aspect: w/h, reducedMotion: true }).transition.durationMs, 0);
  }
});

test('G4b servings: all 30 × four looks × five profiles are one finite vertex-colour mesh', () => {
  for (const f of look.foods) for (const profile of profiles) {
    const signatures = new Set();
    for (const name of Object.keys(look.looks)) {
      const serving = buildFoodServing({ foodId: f.id, look: name, lookTable: look, profile });
      const m = meshes(serving.object);
      assert.equal(m.length, 1, `${f.id}/${name}/${profile}`);
      assert.equal(m[0].geometry.groups.length, 0);
      assert.equal(m[0].material.vertexColors, true);
      assert.equal(serving.resources.materials.length, 1);
      assert.equal(serving.resources.textures.length, 0);
      for (const key of ['position', 'normal', 'color']) assert.ok([...m[0].geometry.attributes[key].array].every(Number.isFinite));
      const box = new THREE.Box3().setFromObject(serving.object);
      assert.ok(box.max.x - box.min.x > 0.04 && box.max.x - box.min.x < 0.8);
      signatures.add(JSON.stringify([...m[0].geometry.attributes.position.array]) + JSON.stringify([...m[0].geometry.attributes.color.array]));
      serving.dispose(); serving.dispose(); assert.equal(serving.object.parent, null);
    }
    assert.equal(signatures.size, 4, f.id + '/' + profile);
  }
});

test('G4b line: D5 segments, empty 1.2m front zone and D3 dynamic dressing footprints', () => {
  for (const profile of profiles) {
    const line = buildKitchenLine({ profile, anchor: { x: 2, y: 1, z: 3, yaw: 0 } });
    assert.deepEqual(line.segments.map(s => s.id), look.bepLine.segments.map(s => s.id));
    assert.ok(line.clearFront.depth >= 1.2);
    assert.ok(line.stats.calls <= 4);
    const box = new THREE.Box3().setFromObject(line.object);
    assert.ok(box.max.z <= 3.71 && box.min.x >= 1.99 && box.max.x <= 6.81);
    line.dispose(); line.dispose();
    for (const stationId of Object.keys(look.stations)) {
      const d = buildStationDressing({ stationId, lookTable: look, profile });
      const b = new THREE.Box3().setFromObject(d.object), s = look.stations[stationId];
      assert.ok(b.max.x-b.min.x <= s.workRect[0] + 0.001, stationId);
      assert.ok(b.max.z-b.min.z <= s.workRect[1] + 0.001, stationId);
      d.dispose(); d.dispose();
    }
  }
});

test('G4b stages: five distinct owned surfaces, six phin states, ramp words and profile steam', () => {
  for (const profile of profiles) {
    const surface = buildRieuSurface({ look, profile });
    const sig = new Set();
    for (const stage of look.rieu.stages) {
      surface.setStage(stage.id, 1000, true); surface.update(1000);
      sig.add(Buffer.from(surface.stagePixels(stage.id)).toString('base64'));
      assert.equal(stageModel({ kind: 'rieu', stageId: stage.id, look }).word, stage.vi);
    }
    assert.equal(sig.size, 5);
    assert.equal(surface.resources.textures.length, 5);
    for (const s of look.phin.stages) assert.equal(stageModel({ kind: 'phin', stageId: s[0], look }).word, s[1]);
    for (const [ramp, value, word] of [['FRY',0,'Trắng'],['FRY',0.8,'Vàng ruộm'],['FRY',1.15,'Cháy'],['GRILL',0.85,'Giòn']]) assert.equal(rampState({ ramp, progress: value, look }).word, word);
    const steam = buildSteam({ profile, look, count: 100, reducedMotion: true });
    assert.ok(steam.stats.particles <= 8);
    if (profile === 'T0') { assert.equal(steam.stats.particles, 0); assert.equal(steam.stats.calls, 0); }
    steam.update(500); steam.dispose(); steam.dispose(); surface.dispose(); surface.dispose();
  }
});

test('G4b phin: the tray rests on the work plane and supports all nine prop bases',()=>{
  const contacts=[['phin_set',-0.24,0.12],['kettle_gooseneck',-0.43,-0.05],['coffee_tin',-0.23,-0.14],['milk_tin',-0.085,-0.14],['fresh_milk_jug',0.43,-0.14],['whisk_bowl',0.20,-0.14],['vs.ly_thap',0.18,0.125],['vs.ly_cao',0.30,0.125],['ice_box',0.49,0.12]];
  const wood=['#C99A66','#9A6A42'].map(c=>new THREE.Color(c)),colour=new THREE.Color();
  for(const profile of profiles)for(const yaw of [0,Math.PI/2]){
    const anchor={x:2,y:1,z:-3,yaw},d=buildStationDressing({stationId:'pha_phin',lookTable:look,profile,anchor});
    d.object.updateMatrixWorld(true);
    assert.equal(d.surfaceOffset,0.008);
    const plane=anchor.y+look.stations.pha_phin.surfaceH+d.surfaceOffset;
    assert.ok(Math.abs(new THREE.Box3().setFromObject(d.object).min.y-anchor.y-look.stations.pha_phin.surfaceH)<1e-6,'tray floats above counter');
    const point=(x,y,z)=>new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0),yaw).add(new THREE.Vector3(anchor.x,anchor.y,anchor.z));
    const ray=new THREE.Raycaster(point(0.55,look.stations.pha_phin.surfaceH+0.3,-0.22),new THREE.Vector3(0,-1,0));
    assert.ok(Math.abs(ray.intersectObjects(d.object.children,true)[0]?.point.y-plane)<1e-6,'missing work surface');
    for(const [id,x,z] of contacts){
      ray.set(point(x,look.stations.pha_phin.surfaceH-0.1,z),new THREE.Vector3(0,1,0));
      const prop=ray.intersectObjects(d.object.children,true).find(hit=>{
        colour.fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a);
        return wood.every(c=>Math.max(Math.abs(c.r-colour.r),Math.abs(c.g-colour.g),Math.abs(c.b-colour.b))>1e-6);
      });
      assert.ok(prop,`${profile}/${id}: missing base`);
      assert.ok(Math.abs(prop.point.y-plane)<1e-6,`${profile}/${id}: floating base at ${prop.point.y}`);
    }
    assert.equal(d.stats.calls,2);assert.equal(checkFoodBudget({look,profile,delta:d.stats}).ok,true);
    d.dispose();d.dispose();
  }
  for(const profile of profiles){
    const serving=buildFoodServing({foodId:'ca_phe',look:'rat_kheo',lookTable:look,profile});
    const mesh=meshes(serving.object)[0],positions=mesh.geometry.attributes.position,colours=mesh.geometry.attributes.color;
    const vesselEnd=serving.setState({state:'plated'}).vesselVertices,h=look.vessels['vs.ly_thap'].dims.h;
    const saucer=new THREE.Color('#C9CED1');let cupTop=0,phinBase=Infinity;
    for(let i=0;i<positions.count;i++){
      if(i<vesselEnd)cupTop=Math.max(cupTop,positions.getY(i));
      else {colour.fromBufferAttribute(colours,i);if(Math.max(Math.abs(saucer.r-colour.r),Math.abs(saucer.g-colour.g),Math.abs(saucer.b-colour.b))<1e-6)phinBase=Math.min(phinBase,positions.getY(i));}
    }
    assert.ok(phinBase<=cupTop&&phinBase>=h-0.003,`${profile}: phin is not seated on the cup`);
    for(const [x,z] of [[0,0.1],[0,-0.1],[0.1,0],[-0.1,0]]){
      const ray=new THREE.Raycaster(new THREE.Vector3(x,h*0.55,z),new THREE.Vector3(-x,0,-z).normalize(),0,0.1);
      assert.ok(ray.intersectObject(mesh).some(hit=>hit.face.a<vesselEnd),`${profile}: cup wall missing at ${x}/${z}`);
    }
    serving.dispose();
  }
});

test('G4b budgets: ROOM_BUDGETS indices, 25% actor headroom and every D5 delta limit are enforced', () => {
  for (const [profile, index] of Object.entries({ T3:3, T2:2, T2M:2, T1:1, T0:0 })) {
    const expected = ROOM_BUDGETS[index], room = look.budgets.room[profile];
    assert.deepEqual(room, { calls: expected.calls, triangles: expected.triangles });
    const delta = { calls: 1, triangles: 10, textureBytes: 0, particles: 0, lights: 0 };
    assert.equal(checkFoodBudget({ look, profile, delta }).ok, true);
    for (const [key, field] of [['calls','calls'],['triangles','tris'],['textureBytes','texMiB'],['particles','particles'],['lights','lights']]) {
      const max = look.budgets.interior[field][profile] * (key === 'textureBytes' ? 1024*1024 : 1);
      assert.equal(checkFoodBudget({ look, profile, delta: { ...delta, [key]: max + 1 } }).ok, false, profile + key);
    }
    assert.equal(checkFoodBudget({ look, profile, delta, base: { calls: expected.calls, triangles: 0 } }).ok, false);
    assert.equal(checkFoodBudget({ look, profile, delta, actors: { calls: expected.calls, triangles: 0 } }).ok, false);
    assert.equal(checkFoodBudget({ look, profile, delta, base: { calls: 0, triangles: Math.floor(expected.triangles * 0.75) } }).ok, false);
  }
  assert.ok(look.budgets.interior.tris.T2M < look.budgets.interior.tris.T2);
});

test('G4b ownership: repeated disposal releases each resource once and never an external resource', () => {
  const external = new THREE.MeshBasicMaterial(); let externalDisposals = 0;
  external.addEventListener('dispose', () => externalDisposals++);
  for (let i = 0; i < 30; i++) {
    for (const b of [buildFoodServing({ foodId:'banh_da_cua',look:'rat_kheo',lookTable:look,profile:'T1' }), buildKitchenLine({ profile:'T0' }), buildRieuSurface({ look,profile:'T1' })]) {
      const group = new THREE.Group(); group.add(b.object);
      const resources = Object.values(b.resources).flat(), counts = new Map(resources.map(r => [r, 0]));
      for (const r of resources) r.addEventListener('dispose', () => counts.set(r, counts.get(r) + 1));
      b.dispose(); b.dispose(); assert.ok([...counts.values()].every(v => v === 1)); assert.equal(group.children.length, 0);
    }
  }
  assert.equal(externalDisposals, 0); external.dispose();
});

test('G4b malformed inputs fail safely without geometry allocation', () => {
  for(const fn of [buildFoodServing,buildKitchenLine,buildStationDressing,buildRieuSurface,buildSteam,stationCamera,checkFoodBudget])for(const bad of [null,undefined,{},'bad'])assert.equal(fn(bad).ok,false,fn.name);
  for (const profile of [null, 'T9', 1]) assert.equal(buildFoodServing({ foodId:'x',look:'on',lookTable:look,profile }).ok, false);
  assert.equal(buildFoodServing({ foodId:'__proto__',look:'on',lookTable:look,profile:'T1' }).ok, false);
  assert.equal(buildFoodServing({ foodId:'x',look:'on',lookTable:look,profile:'T1' }).ok, false);
  assert.equal(stationCamera({ station:{ workRect:[NaN,1] },aspect:0 }).ok, false);
  assert.equal(checkFoodBudget({ look,profile:'T1',delta:{ calls:NaN } }).ok, false);
  assert.equal(buildFoodServing({foodId:'bad',look:'on',lookTable:{looks:{on:{}},foods:[{id:'bad'}]},profile:'T1'}).ok,false);
});

test('G4b cooking states mutate the owned batch, preserve vessels and expose residue/chopsticks',()=>{
  const serving=buildFoodServing({foodId:'banh_mi_que',look:'rat_kheo',lookTable:look,profile:'T1'}),mesh=meshes(serving.object)[0],geometry=mesh.geometry,material=mesh.material;
  const signatures=new Set();
  for(const state of look.states.order){
    assert.equal(serving.setState({state,colour:state==='burnt'?look.tokens['fd.bm_chay']:undefined}).ok,true);
    assert.equal(mesh.geometry,geometry);assert.equal(mesh.material,material);assert.equal(mesh.userData.state,state);
    assert.ok([...geometry.attributes.position.array].every(Number.isFinite));
    signatures.add(JSON.stringify([...geometry.attributes.position.array])+JSON.stringify([...geometry.attributes.color.array]));
  }
  assert.ok(signatures.size>=5);assert.equal(serving.setState({state:'forged'}).ok,false);serving.dispose();serving.dispose();
});

test('G4b phin: an extra valid prop without a tray place is rejected, not thrown', () => {
  const extra = JSON.parse(JSON.stringify(look));
  extra.stations.pha_phin.dynamic.push(Object.keys(extra.cookware).find(id => !extra.stations.pha_phin.dynamic.includes(id)));
  let r;
  assert.doesNotThrow(() => { r = buildStationDressing({ stationId:'pha_phin', lookTable:extra, profile:'T2', anchor:{} }); });
  assert.equal(r.ok, false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { cranePlugin } from '../../js/shared/v2/jobs/port/crane.js';
import { createCraneState, replayCraneTrack, createCraneCueProvider } from '../../js/shared/v2/jobs/port/crane_physics.js';
import { createRecorder } from '../../js/shared/v2/jobs/port/common.js';
import fs from 'node:fs';
import { PORT_DESIGN as design } from '../../js/shared/v2/jobs/port/design.js';
import { loadTables } from './harness.mjs';
await import('../net/register.mjs');
const { createCraneProps }=await import('../../js/jobs4/port/crane_props.js');
const THREE=await import('three');
const jobsTable=loadTables().jobs;

test('G3c full owned scene and D5 per-prop budgets, T0 has no rope/overlay, remote props use no lease', () => {
  for(const profile of ['T3','T2','T2M','T1','T0']) for(const rank of ['hoc_viec','tho_ca']) {
    const task=cranePlugin.makeTask(17,rank,{jobsTable}), p=createCraneProps({profile,design,task,canvasFactory:()=>null});
    assert.ok(p.root.isGroup); let calls=0,tris=0,lights=0;
    p.root.traverse(o=>{ if(o.isMesh||o.isLine){calls++; if(o.isMesh) tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);} if(o.isLight) lights++; });
    const s=p.stats(); assert.equal(calls,s.calls); assert.equal(tris,s.tris); assert.equal(lights,s.lights);
    for(const k of ['calls','tris','texMiB','particles','lights']) assert.ok(s[k]<=design.budgets.classes.outdoor[k][profile],`${profile} ${k} ${s[k]}`);
    for(const row of s.props) { assert.ok(row.tris<=design.props.props[row.id].tris[profile],`${profile} ${row.id} triangles`); assert.ok(row.calls<=design.props.props[row.id].calls); }
    if(profile==='T0') assert.ok(!p.root.getObjectByName('crane-ropes'));
    const state=createCraneState(task); p.update(state); assert.equal(p.root.getObjectByName('crane-spreader').position.y,state.y);
    p.update({kind:'crane_locked',containerId:task.orders[0].id,atMs:2000,position:[0,4,0]});
    p.dispose(); p.dispose(); assert.equal(p.root.children.length,0);
  }
});

test('G3c crane props preserve external materials and exact casting pins; disposal is idempotent', () => {
  const external=new THREE.MeshBasicMaterial(), disposed=[]; external.addEventListener('dispose',()=>disposed.push('external'));
  const task=cranePlugin.makeTask(7,'tho',{jobsTable}), p=createCraneProps({task,materialFactory:()=>({material:external,owned:false})});
  const sockets=p.castingSockets(task.orders[0].size); for(let i=0;i<4;i++) assert.deepEqual(p.root.getObjectByName('crane-pin-'+(i+1)).position.toArray(),sockets.top[i].map((v,j)=>j===1?0:v));
  p.dispose(); assert.deepEqual(disposed,[]); external.dispose(); assert.equal(disposed.length,1);
});

test('G3c remote milestones leave source and placed boxes on their authoritative floors', () => {
  const f=JSON.parse(fs.readFileSync(new URL('./fixtures/g3c_controls.json',import.meta.url),'utf8'));
  const task=cranePlugin.makeTask(731,'hoc_viec',{jobsTable,...f.context}), recorder=createRecorder({task,cueProvider:createCraneCueProvider(task)});
  for(const raw of f.perfect)assert.equal(recorder.record(raw).ok,true);
  const replay=replayCraneTrack(recorder.snapshot().events,task,{track:false});assert.equal(replay.valid,true);
  const p=createCraneProps({task,canvasFactory:()=>null}),mesh=p.root.getObjectByName('iso-shells'),matrix=new THREE.Matrix4(),position=new THREE.Vector3();
  for(const m of replay.milestones){
    p.update(m);mesh.getMatrixAt(0,matrix);position.setFromMatrixPosition(matrix);
    const box=m.containers.find(b=>b.id===task.orders[0].id);
    for(let axis=0;axis<3;axis++)assert.ok(Math.abs(position.toArray()[axis]-box.position[axis])<1e-6,`${m.kind}: ${position.toArray()} vs ${box.position}`);
    assert.equal(p.root.getObjectByName('crane-spreader').position.y,m.cranePose.y);
  }
  p.dispose();
});

test('G3c cab sight line reaches the pickup instead of intersecting its own floor', () => {
  for(const rank of ['hoc_viec','tho']){
    const task=cranePlugin.makeTask(731,rank,{jobsTable}),s=createCraneState(task),p=createCraneProps({task,canvasFactory:()=>null});p.update(s);p.root.updateMatrixWorld(true);
    const cab=design.frame.cameras['cam.crane_cab'],height=task.crane.kind==='rtg_trainer'?2:design.props.props.sts_crane.dims.cab[1];
    const camera=new THREE.PerspectiveCamera(cab.fovV,16/9,.1,200);camera.position.set(s.trolleyX+cab.eye[0],task.crane.pivotY-height/2+cab.eye[1],s.gantryZ+cab.eye[2]);
    camera.rotation.set(cab.pitchDeg*Math.PI/180,cab.yawDeg*Math.PI/180,0,'YXZ');camera.updateMatrixWorld();
    const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);
    const hits=ray.intersectObject(p.root.getObjectByName('crane-cab'),true);assert.equal(hits.length,0,`${rank} opaque cab at ${hits[0]?.distance} m`);
    p.dispose();
  }
});

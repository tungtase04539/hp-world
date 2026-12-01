import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {shippedActor,shippedActorSpec} from './helmet_relb_fixture.mjs';
import {envSkip,gitHas} from '../helpers/env_gate.mjs';
import {attachHelmet} from '../../js/helmet.js';
import {makeHumanoid} from '../../js/character.js';

const missingActor=envSkip('RELB shipped actor',{missing:gitHas(shippedActorSpec)?[]:[shippedActorSpec],owner:'RELB',hint:'restore the pinned assets-storage object for the shipped actor'});
test('shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent',{skip:missingActor},async t=>{
  const {actor,head}=await shippedActor(),meshes=[];actor.traverse(m=>{if(m.isSkinnedMesh)meshes.push({m,g:m.geometry});});
  const h=attachHelmet(actor,head);h.syncAttributes();h.set({mounted:true,type:'bike'});let moved=0,vertices=0;
  for(const {m,g} of meshes){
    vertices+=g.attributes.position.count;
    const normals=g.attributes.normal.array,after=m.geometry.attributes.normal.array;
    const changed=after.reduce((n,v,i)=>n+(v!==normals[i]),0);
    let over20=0;for(let i=0;i<normals.length;i+=3){const a=new THREE.Vector3().fromArray(normals,i),b=new THREE.Vector3().fromArray(after,i);if(a.angleTo(b)>20*Math.PI/180)over20++;}
    t.diagnostic(JSON.stringify({vertices:g.attributes.position.count,changedNormalComponents:changed,normalsOver20Degrees:over20}));
    const arrays=new Set(Object.values(g.attributes).map(a=>a.array));if(g.index)arrays.add(g.index.array);
    const sourceBytes=[...arrays].reduce((n,a)=>n+a.byteLength,0);
    const coverBuffers=[...Object.values(m.geometry.attributes),m.geometry.index].filter(Boolean);
    const extraBytes=coverBuffers.reduce((n,a)=>n+(arrays.has(a.array)?0:a.array.byteLength),0);
    t.diagnostic(JSON.stringify({sourceBytes,extraCoverBytes:extraBytes,positionBytes:g.attributes.position.array.byteLength}));
    assert.equal(extraBytes,g.attributes.position.array.byteLength,'one extra position buffer, no duplicate body attributes');
    assert.equal(changed,0,'authored face/cloth/arm normals');
    assert.ok(!m.geometry.getAttribute('tangent'),'deformed geometry uses UV derivative tangents');
    for(const [name,attr] of Object.entries(g.attributes))if(name!=='position'&&name!=='tangent')assert.ok(m.geometry.getAttribute(name)===attr,`share immutable ${name}`);
    for(let i=0;i<g.attributes.position.array.length;i++)if(g.attributes.position.array[i]!==m.geometry.attributes.position.array[i])moved++;
  }
  assert.ok(vertices>=32450);assert.ok(moved>0);h.dispose();
});

test('owned NPC geometry is not cloned again and restores position/tangent on off/dispose',()=>{
  const rig=makeHumanoid({longHair:true}),g=rig.mesh.geometry,p=g.attributes.position;
  g.setAttribute('tangent',new THREE.Float32BufferAttribute(new Float32Array(p.count*4).fill(1),4));const tangent=g.getAttribute('tangent');let clones=0;
  const clone=g.clone;g.clone=function(){clones++;return clone.call(this);};
  const h=attachHelmet(rig.group,rig.head,{ownedGeometry:true});
  h.set({mounted:true,type:'motorbike'});
  assert.ok(rig.mesh.geometry===g);assert.ok(g.attributes.position!==p);assert.equal(clones,0);
  assert.equal(g.getAttribute('tangent'),undefined);
  h.set({mounted:false});assert.equal(g.attributes.position,p);assert.equal(g.getAttribute('tangent'),tangent);
  h.set({mounted:true,type:'bike'});h.dispose();assert.equal(g.attributes.position,p);assert.equal(g.getAttribute('tangent'),tangent);
});

test('cached cover inherits club attributes added after its first wearer',()=>{
  const a=makeHumanoid(),b=makeHumanoid();b.mesh.geometry=a.mesh.geometry;
  const first=attachHelmet(a.group,a.head);
  const mask=new THREE.Float32BufferAttribute(new Float32Array(a.mesh.geometry.attributes.position.count).fill(1),1);
  a.mesh.geometry.setAttribute('clubCloth',mask);
  const next=attachHelmet(b.group,b.head);next.set({mounted:true,type:'bike'});
  assert.ok(b.mesh.geometry.getAttribute('clubCloth')===mask);next.dispose();first.dispose();
});

test('in-game reduced motion immediately presents helmet at scale 1',t=>{
  const old=document.documentElement;document.documentElement={dataset:{pcMotion:'reduce'}};t.after(()=>document.documentElement=old);
  const rig=makeHumanoid(),h=attachHelmet(rig.group,rig.head);h.set({mounted:true,type:'bike'});
  assert.equal(h.mesh.scale.x,1);h.mesh.onBeforeRender();assert.equal(h.mesh.scale.x,1);h.dispose();
});

test('shipped actor spawn timing sample (owned geometry, 30 fresh clones)',{skip:missingActor},async t=>{
  const times=[];
  for(let i=0;i<30;i++){
    const {actor,head}=await shippedActor();actor.traverse(m=>{if(m.isSkinnedMesh)m.geometry=m.geometry.clone();});
    const start=performance.now(),h=attachHelmet(actor,head,{ownedGeometry:true});h.set({mounted:true,type:'motorbike'});times.push(performance.now()-start);
    h.dispose();actor.traverse(m=>{if(m.isSkinnedMesh){m.geometry.dispose();m.skeleton.dispose();}});
  }
  times.sort((a,b)=>a-b);t.diagnostic(JSON.stringify({samples:times.length,medianMs:times[15],p95Ms:times[28]}));
  assert.equal(times.length,30);
});

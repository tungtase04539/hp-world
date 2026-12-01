import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {configureN1Assets} from '../../js/n1_assets.js';
import {makeN1Player} from '../../js/n1_character.js';
import {motorbikeGeometry,motorbikeFarGeometry,CH} from '../../js/models_kit.js';
import {createRemoteAvatars,encodeAppearance} from '../../js/net/remote_avatars.js';

function actor(){
 const scene=new THREE.Group(),hip=new THREE.Bone(),head=new THREE.Bone();hip.name='Hips';head.name='Head';head.position.y=1.5;hip.add(head);scene.add(hip);
 const geometry=new THREE.SphereGeometry(.13,12,8).translate(0,1.6,0),n=geometry.attributes.position.count;
 const indices=new Uint16Array(n*4),weights=new Float32Array(n*4);for(let i=0;i<n;i++){indices[i*4]=1;weights[i*4]=1;}
 geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
 const mesh=new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial());scene.add(mesh);scene.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton([hip,head]));
 return {scene,animations:[]};
}
test('N1 remembers riding during async load, shares cover without changing a walking peer, survives gender swap and dismount',async t=>{
 const load=GLTFLoader.prototype.loadAsync,waiting=new Map();GLTFLoader.prototype.loadAsync=url=>new Promise(resolve=>waiting.set(url,resolve));
 t.after(()=>{GLTFLoader.prototype.loadAsync=load;});configureN1Assets({male:'helmet-male',female:'helmet-female'},s=>s+'/full',s=>s+'/lite');
 const a=makeN1Player(),b=makeN1Player();t.after(()=>{a.disposeN1();b.disposeN1();});
 a.ride(true,{type:'bike'});await new Promise(r=>setImmediate(r));
 const male=actor(),source=male.scene.children.find(o=>o.isMesh).geometry,positions=source.attributes.position.array.slice();
 waiting.get('helmet-male/full')(male);await Promise.all([a.ready,b.ready]);
 assert.equal(a.helmetStatus().on,true);assert.equal(b.helmetStatus().on,false);
 const headOf=rig=>rig.group.getObjectByName('N1_'+rig.gender).getObjectByName('traffic-helmet');
 assert.equal(headOf(a).geometry,headOf(b).geometry);assert.equal(headOf(a).material,headOf(b).material);
 const body=rig=>{let result;rig.group.getObjectByName('N1_'+rig.gender).traverse(o=>{if(o.isSkinnedMesh)result=o;});return result;};
 assert.equal(body(b).geometry,source);assert.notEqual(body(a).geometry,source);assert.deepEqual(source.attributes.position.array,positions);
 a.setGender('female');await new Promise(r=>setImmediate(r));waiting.get('helmet-female/full')(actor());await a.ready;
 assert.equal(a.helmetStatus().on,true);assert.equal(a.group.getObjectsByProperty('name','traffic-helmet').length,1);
 a.ride(false);assert.equal(a.helmetStatus().on,false);assert.equal(headOf(a).parent.visible,false);
});
test('cyclo silhouettes exclude helmet channels near and far; motorcycles retain both occupants',()=>{
 for(const far of [false,true])for(const helmets of [false,true]){
  const g=far?motorbikeFarGeometry({helmets}):motorbikeGeometry('scooter',{rider:'ride',helmets});
  const k=g.attributes.aKit;let n=0;for(let i=0;i<k.count;i++)if(k.getX(i)===CH.HELM||k.getX(i)===CH.HELM2)n++;
  assert.equal(n>0,helmets);g.dispose();
 }
});

test('remote compatibility cyclists/local-carrier passengers use a helmet batch; walking, cars and cyclos do not',()=>{
 for(const state of [0,4,5,69,68,7]) {
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,500);
  camera.position.set(0,4,8);camera.lookAt(0,1,0);camera.updateMatrixWorld();
  const ra=createRemoteAvatars({scene,camera,tier:2});
  const app=encodeAppearance({hat:'nonla'});app[4]=1; // Existing procedural wardrobe representation.
  ra.setLocalCarrier({kind:'motorbike',x:0,y:2,z:0,yaw:0});
  ra.enter(1,{x:0,y:2,z:0,yaw:0,spd:0,state},app,1000);
  for(let i=0;i<12;i++)ra.frame(1/60,1120+i*17,camera.position);
  const head=scene.getObjectByName('mp_ped_helmet');
  assert.equal(!!head?.visible,state===69||state===7,`state ${state}`);
  if(head?.visible){let n=0;const a=head.geometry.attributes.aKit;for(let i=0;i<a.count;i++)if(a.getX(i)===CH.HELM)n++;assert.ok(n>0);}
  assert.equal(ra.stats().errors||0,0);
  if(state===5)assert.equal(ra.stats().bikes+ra.stats().bikesFar,1,'cyclo retains vehicle telemetry');
  ra.dispose();assert.equal(scene.children.length,0);
 }
});

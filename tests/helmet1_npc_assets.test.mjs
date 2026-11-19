await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {execFileSync}=await import('node:child_process');
const {readFileSync}=await import('node:fs');
const THREE=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {attachHelmet}=await import('../js/helmet.js');
const sha=readFileSync(new URL('../js/assets.js',import.meta.url),'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];

// Exact published P1 skin/geometry, with only raster texture decoding omitted.
for(const tier of [3,1])test(`HELMET1 shipped P1 tier ${tier} receives a fitted helmet despite every Head weight being below .5`,async()=>{
 const data=execFileSync('git',['show',`${sha}:${tier===3?'assets':'assets_lite'}/npc4_P1_l0_f0.glb`],{maxBuffer:64*1024*1024,timeout:30000});
 const len=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,20+len));delete json.images;delete json.textures;
 for(const m of json.materials||[]){for(const key of Object.keys(m))if(key.endsWith('Texture'))delete m[key];for(const key of Object.keys(m.pbrMetallicRoughness||{}))if(key.endsWith('Texture'))delete m.pbrMetallicRoughness[key];}
 const text=JSON.stringify(json),bytes=Buffer.from(text.padEnd(Math.ceil(Buffer.byteLength(text)/4)*4,' ')),bin=data.subarray(20+len),out=Buffer.alloc(20+bytes.length+bin.length);
 out.writeUInt32LE(0x46546c67);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(bytes.length,12);out.writeUInt32LE(0x4e4f534a,16);bytes.copy(out,20);bin.copy(out,20+bytes.length);
 const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
 const scene=new THREE.Scene(),actor=new THREE.Group();actor.add(gltf.scene);scene.add(actor);
 const height=new THREE.Box3().setFromObject(actor).getSize(new THREE.Vector3()).y;gltf.scene.scale.multiplyScalar(1.59/height);actor.updateMatrixWorld(true);
 const head=actor.getObjectByName('Head'),h=attachHelmet(actor,head,{tier,ownedGeometry:true});
 assert.ok(h,'a real P1 rider must not silently skip the helmet');
 assert.ok(h.fit.radius.x>=.085&&h.fit.radius.x<.15);assert.ok(h.fit.radius.z>=.105&&h.fit.radius.z<.18);
 assert.ok(h.fit.center.y>1.4&&h.fit.center.y<1.6,'shell covers the crown, not the neck');
 h.set({mounted:true,type:'motorbike'});scene.updateMatrixWorld(true);scene.onBeforeRender(null,scene,new THREE.Camera());
 assert.equal(scene.getObjectByName('rider-gear-batch').count,1);assert.equal(h.socket.visible,true);
 h.set({mounted:false});assert.equal(h.socket.visible,false);h.dispose();
});

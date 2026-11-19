// HELMET1: inspect shipped NPC head weights without decoding textures.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const THREE=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {attachHelmet}=await import('../../../js/helmet.js');
for(const variant of ['full','lite'])for(const base of ['P1','P2','P3','P4','P6']){
 const file=`E/dist-after/${variant==='full'?'assets':'assets_lite'}/npc4_${base}_l0_f0.glb`,data=fs.readFileSync(file);
 const len=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,20+len));delete json.images;delete json.textures;
 for(const m of json.materials||[]){for(const key of Object.keys(m))if(key.endsWith('Texture'))delete m[key];for(const key of Object.keys(m.pbrMetallicRoughness||{}))if(key.endsWith('Texture'))delete m.pbrMetallicRoughness[key];}
 const text=JSON.stringify(json),bytes=Buffer.from(text.padEnd(Math.ceil(Buffer.byteLength(text)/4)*4,' ')),bin=data.subarray(20+len),out=Buffer.alloc(20+bytes.length+bin.length);
 out.writeUInt32LE(0x46546c67);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(bytes.length,12);out.writeUInt32LE(0x4e4f534a,16);bytes.copy(out,20);bin.copy(out,20+bytes.length);
 const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
 const root=new THREE.Group();root.add(gltf.scene);const size=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());gltf.scene.scale.multiplyScalar(1.7/size.y);root.updateMatrixWorld(true);
 const head=root.getObjectByName('Head'),meshes=[];
 root.traverse(o=>{if(!o.isSkinnedMesh)return;let max=0,n=0;const a=o.geometry.attributes,ix=o.skeleton.bones.indexOf(head);for(let i=0;i<a.position.count;i++){let w=0;for(let j=0;j<4;j++)if(a.skinIndex.getComponent(i,j)===ix)w+=a.skinWeight.getComponent(i,j);max=Math.max(max,w);if(w>=.5)n++;}meshes.push({name:o.name,index:ix,max,n,normalized:a.skinWeight.normalized,type:a.skinWeight.array.constructor.name});});
 const regions=[];if(base==='P1'){
  const at=head.getWorldPosition(new THREE.Vector3()),v=new THREE.Vector3();
  root.traverse(o=>{if(!o.isSkinnedMesh)return;const a=o.geometry.attributes,ix=o.skeleton.bones.indexOf(head);for(const threshold of [.05,.1,.2,.24,.3]){
   const bounds=new THREE.Box3();let count=0;for(let i=0;i<a.position.count;i++){let w=0;for(let j=0;j<4;j++)if(a.skinIndex.getComponent(i,j)===ix)w+=a.skinWeight.getComponent(i,j);v.fromBufferAttribute(a.position,i);o.localToWorld(v);if(w>=threshold&&v.y>=at.y-.06){bounds.expandByPoint(v);count++;}}regions.push({threshold,count,bounds,head:at});
  }});
 }
 const h=attachHelmet(root,head);console.log(JSON.stringify({base,variant,meshes,fit:h?.fit,regions}));h?.dispose();
}

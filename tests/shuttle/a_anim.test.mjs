await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
const {SHUTTLE_CLIPS,shuttleClip,shuttleJump}=await import('../../js/act3d/shuttle_anim.js');
const {createShuttleMesh}=await import('../../js/act3d/shuttle.js');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {statSync}=await import('node:fs');
function floor(rig){rig.group.updateMatrixWorld(true);rig.mesh.skeleton.update();const p=rig.mesh.geometry.attributes.position,v=new THREE.Vector3();let low=Infinity;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);rig.mesh.applyBoneTransform(i,v);low=Math.min(low,v.y);}return low;}
test('procedural clips contact at 80ms through the real rig and keep feet within 2cm of the floor',()=>{
 const rig=makeHumanoid({backpack:0}),rest=floor(rig);let penetration=0;
 for(const [name,clip] of Object.entries(SHUTTLE_CLIPS)){
  rig.sit(false);assert.equal(rig.playClip(clip),true);let peak=-1,peakAt=0;
  for(let ms=4;ms<=clip.keys.at(-1).t*1000;ms+=4){rig.tickEmote(.004);const angle=Math.abs(rig.legR.rotation.x);if(angle>peak){peak=angle;peakAt=ms;}penetration=Math.max(penetration,rest-floor(rig));}
  if(clip.contactMs)assert.ok(Math.abs(peakAt-80)<=1000/60,name+' contact '+peakAt);
 }
 assert.ok(penetration<=.02,'penetration '+penetration);assert.equal(shuttleJump('smash',80,1),0);assert.ok(shuttleJump('smash',80,2)>0);assert.equal(shuttleClip('unknown'),SHUTTLE_CLIPS.inside);
 rig.mesh.geometry.dispose();rig.mesh.skeleton.dispose();rig.blob.geometry.dispose();rig.blob.material.dispose();
});
test('shuttle meshes meet tier triangle and texture budgets with a textless atlas',async()=>withTestDOM(async()=>{
 assert.ok(['shuttle.js','shuttle_anim.js'].reduce((n,f)=>n+statSync(new URL('../../js/act3d/'+f,import.meta.url)).size,0)<=20*1024,'dedicated shuttle source budget');
 for(const tier of [1,2,3]){const mesh=createShuttleMesh(tier);assert.ok(mesh.triangles<=(tier===1?80:300));assert.equal(mesh.textureSize,tier===1?256:512);assert.equal(mesh.root.children.length,2);mesh.dispose();}
}));

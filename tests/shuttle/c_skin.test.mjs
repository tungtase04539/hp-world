await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {readFileSync}=await import('node:fs');
const {SHUTTLES}=await import('../../js/shared/shuttle_skins.js');
const {createShuttleSkin,shuttleSkinCache}=await import('../../js/act3d/shuttle_skin.js');
const triangles=g=>(g.index?.count||g.attributes.position.count)/3;
test('C all eight looks obey tier budgets, share tier geometry, and add no real light',()=>{
 for(const tier of [1,2,3]){
  const meshes=SHUTTLES.map(row=>createShuttleSkin(row.id,tier));
  try{for(const mesh of meshes){let count=0;mesh.root.traverse(object=>{assert.ok(!object.isLight);if(object.isMesh)count+=triangles(object.geometry);});assert.equal(count,mesh.triangles);assert.ok(count<=(tier===1?80:300));assert.equal(mesh.textureSize,tier===1?256:512);assert.equal(mesh.trailSegments,tier===1?8:24);assert.equal(mesh.materials.feathers.alphaTest,.45);assert.equal(mesh.root.children[0].geometry,meshes[0].root.children[0].geometry);}
   assert.equal(!!meshes[7].sparkles,tier>=2);assert.equal(meshes.filter(m=>m.glow).length,1);
  }finally{for(const mesh of meshes)mesh.dispose();}
 }
 assert.deepEqual(shuttleSkinCache(),{geometries:0,textures:0});
});
test('C lantern is emissive plus one additive sprite only at night, including live time changes',()=>{
 const mesh=createShuttleSkin('life2_cau_den_long',3);
 try{mesh.update({night:false});assert.equal(mesh.glow.visible,false);assert.equal(mesh.materials.base.emissiveIntensity,0);mesh.update({night:true});assert.equal(mesh.glow.visible,true);assert.ok(mesh.materials.base.emissiveIntensity>0);mesh.update({night:false});assert.equal(mesh.glow.visible,false);assert.equal(mesh.materials.base.emissiveIntensity,0);assert.equal(mesh.glow.material.depthWrite,false);}finally{mesh.dispose();}
});
test('C shared texture references survive another instance and dispose exactly once after change',()=>{
 const a=createShuttleSkin('life2_cau_song',1),b=createShuttleSkin('life2_cau_song',1);assert.equal(a.texture,b.texture);
 let disposed=0,geometry=0;a.texture.addEventListener('dispose',()=>disposed++);a.root.children[0].geometry.addEventListener('dispose',()=>geometry++);
 a.dispose();a.dispose();assert.equal(disposed,0);assert.equal(geometry,0);b.dispose();b.dispose();assert.equal(disposed,1);assert.equal(geometry,1);
 const next=createShuttleSkin('life2_cau_phuong',1);assert.notEqual(next.texture,a.texture);next.dispose();assert.deepEqual(shuttleSkinCache(),{geometries:0,textures:0});
 const source=readFileSync(new URL('../../js/shuttle/ext_c.js',import.meta.url),'utf8');assert.match(source,/registerSkinProvider/);assert.match(source,/addEventListener\('dispose'/);assert.match(source,/world\.group\.traverse/);
});

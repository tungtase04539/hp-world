// The bouquet repeats the school's existing stall-flower geometry recipe.
export function createBouquet(hp) {
  const T=hp.THREE, group=new T.Group();group.name='promo_school_bouquet';group.userData.dyn=true;
  const stem=new T.CylinderGeometry(.012,.012,.42,6), flower=new T.CylinderGeometry(.085,.085,.075,8);
  const leaf=new T.BoxGeometry(.12,.035,.075), materials=new Map();
  const put=(geometry,color,x,y,z)=>{
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.8}));
    const mesh=new T.Mesh(geometry,materials.get(color));mesh.position.set(x,y,z);group.add(mesh);
  };
  for(let i=0;i<4;i++) {
    const angle=i*Math.PI/2,x=Math.cos(angle)*.105,z=Math.sin(angle)*.105,y=.28+(i%2)*.08;
    put(stem,0x4a8560,x,.10,z);put(flower,i%2?0xf7ce6e:0xe96d60,x,y,z);
    for(let j=0;j<5;j++){const a=j*Math.PI*2/5;put(leaf,i%2?0xf7ce6e:0xe96d60,x+Math.cos(a)*.09,y+.02,z+Math.sin(a)*.09);}
  }
  group.scale.setScalar(.8);hp.scene.add(group);
  const palm=new T.Vector3(),end=new T.Vector3();let teacher;
  hp.scene.traverse(o=>{if(o.userData?.nqTeacherId==='nq_t04')teacher=o;});
  return {update(time){
    if(!hp.player.palmWorld('R',palm))return;
    if(teacher){teacher.getWorldPosition(end);end.y+=1.05;end.x-=.18;}else end.copy(palm);
    const u=Math.max(0,Math.min(1,(time-.6)/.65)),ease=u*u*(3-2*u);
    group.position.copy(palm).lerp(end,ease);group.rotation.set(.3,0,-.2);group.updateMatrixWorld(true);
  }};
}

export function createPhotoFlash(hp) {
  const light=new hp.THREE.PointLight(0xfff5e5,0,20,1.5);light.userData.dyn=true;hp.scene.add(light);
  return {update(time){light.position.copy(hp.camera.position);light.intensity=Math.max(0,1-Math.abs(time-1.8)/.08)*18;light.updateMatrixWorld(true);}};
}

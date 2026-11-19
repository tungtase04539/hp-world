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
  return {update(time){light.position.copy(hp.camera.position);light.intensity=Math.max(0,1-Math.abs(time-1.5)/.05)*9;light.updateMatrixWorld(true);}};
}

// Raise the existing canvas artwork on a capture-only freestanding frame. This
// keeps the headline above both rows without raising the camera above eye level.
export function raisePhotoBackdrop(hp) {
  const T=hp.THREE, face=hp.scene.getObjectByName('nq_tribute_stage');
  if(!face)throw new Error('Missing class-photo backdrop');
  const bounds=new T.Box3().setFromObject(face),centre=bounds.getCenter(new T.Vector3());
  const normal=new T.Vector3(.9811,0,-.1934),group=new T.Group();
  group.name='promo_photo_backdrop_frame';group.userData.dyn=true;
  group.position.copy(centre).addScaledVector(normal,.11);group.position.y+=.7;
  group.rotation.y=101.147*Math.PI/180;
  const panel=new T.Mesh(new T.BoxGeometry(6.5,4.45,.07),new T.MeshLambertMaterial({color:0x1c2557}));group.add(panel);
  const gold=new T.MeshLambertMaterial({color:0xe2c58d});
  for(const x of [-3.3,3.3]){const m=new T.Mesh(new T.BoxGeometry(.14,4.65,.12),gold);m.position.x=x;group.add(m);}
  for(const y of [-2.29,2.29]){const m=new T.Mesh(new T.BoxGeometry(6.74,.14,.12),gold);m.position.y=y;group.add(m);}
  hp.scene.add(group);face.position.addScaledVector(normal,.17);face.position.y+=1.4;
  group.updateMatrixWorld(true);face.updateMatrixWorld(true);
}

export function createBoardReach(hp) {
  const T=hp.THREE,target=new T.Vector3(),palm=new T.Vector3();
  const chalk=new T.Mesh(new T.CylinderGeometry(.012,.012,.085,8),new T.MeshLambertMaterial({color:0xfff5dc}));
  chalk.userData.dyn=true;chalk.name='promo_board_chalk';hp.scene.add(chalk);
  return {update(time){
    // Use the game's arm IK with planted feet; no full-body waving clip.
    const stroke=Math.max(0,Math.min(1,(time-.25)/.4));
    target.set(-207.88,3.24+stroke*.32+Math.sin(time*11)*.018,263.98+Math.sin(time*8)*.035);
    hp.player.group.worldToLocal(target);
    hp.player.setHold({right:target.toArray(),grip:0,wrist:true});
    if(hp.player.palmWorld('R',palm)){chalk.position.copy(palm);chalk.rotation.z=Math.PI/2;chalk.updateMatrixWorld(true);}
  }};
}

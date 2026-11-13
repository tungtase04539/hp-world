// Runs unchanged in the page and in the Node geometry regression. This checks
// rendered triangle sightlines, including environmental meshes, not just poles.
export function headVisibility({eye,entry}) {
  const hp=window.__hp,T=hp.THREE,scene=hp.scene;
  let lamps;
  scene.traverse(o=>{if(o.name==='traffic_signal_lamps')lamps=o;});
  if(!lamps)throw Error('signal lamp mesh missing');
  const index=lamps.userData.signals.findIndex(s=>s.entry===entry);
  if(index<0)throw Error('signal entry missing');
  scene.updateMatrixWorld(true);
  const origin=new T.Vector3(...eye),matrix=new T.Matrix4(),point=new T.Vector3(),scale=new T.Vector3();
  const meshes=[];
  scene.traverseVisible(o=>{
    // Sky triangles are repositioned in the shader and never obscure a head.
    if(o.isMesh&&o.name!=='sky_dome'&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>m.visible&&m.opacity!==0))meshes.push(o);
  });
  return ['upper','repeater'].map((head,h)=>{
    let slot;
    for(let k=0;k<3;k++) {
      lamps.getMatrixAt(index*38+h*3+k,matrix);scale.setFromMatrixScale(matrix);
      // Inactive aspects keep z scale 1, but have zero width and height.
      if(scale.x>.01&&scale.y>.01){slot=k;break;}
    }
    if(slot===undefined)throw Error('active vehicle aspect missing');
    matrix.premultiply(lamps.matrixWorld);point.setFromMatrixPosition(matrix);
    const normal=new T.Vector3(0,0,-1).transformDirection(matrix);
    const front=origin.clone().sub(point).dot(normal)>0;
    const right=new T.Vector3(1,0,0).transformDirection(matrix);
    const samples=[[0,0],[-.04,0],[.04,0],[0,-.04],[0,.04]].map(([x,y])=>{
      const target=point.clone().addScaledVector(right,x);target.y+=y;
      const direction=target.clone().sub(origin),distance=direction.length();direction.normalize();
      const ray=new T.Raycaster(origin,direction,.02,distance-.08);
      const hit=ray.intersectObjects(meshes,false)[0];
      return {visible:front&&!hit,blocker:hit?{name:hit.object.name||'(unnamed)',instance:hit.instanceId??null,distance:hit.distance}:null};
    });
    return {head,point:point.toArray(),front,visible:samples.filter(s=>s.visible).length,total:samples.length,samples};
  });
}

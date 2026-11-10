// D5 modern mid-size STS / RTG trainer. A remote-scene factory, never a mount.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { createPortProps } from './props.js';
import { freezeData } from '../../shared/v2/econ.js';

export const PORT_CONSUMER_MATERIAL_VERSION = 1;
export const createCraneProps = Object.freeze(({profile='T1',design=PORT_DESIGN,task,kind=task?.crane.kind??'sts_crane',
  size=task?.orders[0].size??'c20',materialFactory,materialPort,canvasFactory,remainingBudget,quayAlreadyPresent=false}={})=>{
  if(!design.budgets.classes.profiles.includes(profile)||!['sts_crane','rtg_trainer'].includes(kind)||!design.props.iso[size])throw TypeError('invalid_crane_props');
  const thenable=value=>value!=null&&typeof value.then==='function';
  if(materialPort!=null&&(thenable(materialPort)||materialPort.version!==1||typeof materialPort.bind!=='function'||typeof materialPort.dispose!=='function'))throw TypeError('invalid_material_port');
  if(materialPort!=null&&materialFactory!=null)throw TypeError('exclusive_material_ports');
  if(materialPort!=null&&'profile'in materialPort&&materialPort.profile!==profile)throw TypeError('material_port_profile');
  const routes=new WeakMap(),commonPort=materialPort==null?undefined:{version:1,dispose:materialPort.dispose,bind(mesh,descriptor){
    const binding=materialPort.bind(mesh,descriptor);routes.set(mesh,{name:descriptor.id,binding});return binding;
  }};
  const root=new THREE.Group();root.name='port-crane';
  const ownedGeometry=new Set(),ownedMaterials=new Set(),materials=new Map(),meshes=new Set();
  const cap=design.budgets.classes.outdoor,limit=Object.fromEntries(Object.keys(cap).map(k=>[k,Math.max(0,Math.min(cap[k][profile],remainingBudget?.[k]??Infinity))]));
  const used={calls:0,tris:0,texMiB:0,particles:0,lights:0},propRows=[],cutProps=[];let disposed=false;
  let common;
  const drop=g=>{ownedGeometry.delete(g);g.dispose();};
  const dispose=()=>{
    if(disposed)return;disposed=true;
    const errors=[],attempt=fn=>{try{fn();}catch(error){errors.push(error);}};
    attempt(()=>root.removeFromParent());attempt(()=>root.clear());attempt(()=>common?.dispose());
    for(const m of meshes)attempt(()=>m.dispose?.());
    for(const g of ownedGeometry)attempt(()=>g.dispose());for(const m of ownedMaterials)attempt(()=>m.dispose());
    ownedGeometry.clear();ownedMaterials.clear();materials.clear();meshes.clear();
    for(const k of Object.keys(used))used[k]=0;propRows.length=0;
    if(errors.length)throw new AggregateError(errors,'crane_dispose_cleanup');
  };
  try{
  const colour=id=>design.props.colours[id]??id;
  const mat=(id='metal.steel_painted')=>{
    if(materials.has(id))return materials.get(id);const token=design.materials[id],offered=materialFactory?.({id,profile,token,vertexColors:true,map:null});
    if(materialFactory&&!offered?.material?.isMaterial)throw TypeError('invalid_material_factory');
    const m=offered?.material??new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:(token.roughness[0]+token.roughness[1])/2,metalness:token.metalness});
    if(!offered||offered.owned===true)ownedMaterials.add(m);materials.set(id,m);return m;
  };
  const tint=(g,c)=>{ownedGeometry.add(g);g.deleteAttribute('uv');const rgb=new THREE.Color(colour(c)),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=rgb.r;a[i+1]=rgb.g;a[i+2]=rgb.b;}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;};
  const box=(list,d,p,c='port.crane_white',rotation)=>{let g=new THREE.BoxGeometry(...d);if(rotation)g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(rotation));g.translate(...p);list.push(tint(g,c));};
  const beam=(list,a,b,width,c='port.crane_white')=>{const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());box(list,[width,delta.length(),width],av.add(bv).multiplyScalar(.5).toArray(),c,q);};
  const tyre=(list,p,r)=>{const n=profile==='T0'?4:profile==='T1'?6:8,g=new THREE.CylinderGeometry(r,r,.4,n);g.rotateZ(Math.PI/2);g.translate(...p);list.push(tint(g,'port.hazard_black'));};
  const batch=(list,parent,name,id,prop)=>{
    if(!list.length)return null;const g=mergeGeometries(list,false);ownedGeometry.add(g);list.forEach(drop);
    const tris=(g.index?.count??g.attributes.position.count)/3;
    if(used.calls+1>limit.calls||used.tris+tris>limit.tris){drop(g);cutProps.push(prop);return null;}
    const row=propRows.find(x=>x.id===prop)??{id:prop,calls:0,tris:0};
    if(row.tris+tris>design.props.props[prop].tris[profile]||row.calls+1>design.props.props[prop].calls){drop(g);throw Error('crane_prop_budget:'+prop);}
    if(!propRows.includes(row))propRows.push(row);row.calls++;row.tris+=tris;used.calls++;used.tris+=tris;
    ownedGeometry.add(g);const mesh=new THREE.Mesh(g,mat(id));mesh.name=name;parent.add(mesh);meshes.add(mesh);return mesh;
  };
  const gantry=new THREE.Group();gantry.name='crane-gantry';root.add(gantry);
  const trolley=new THREE.Group();trolley.name='crane-trolley';gantry.add(trolley);
  const frame=[],cab=[],moving=[],r=design.props.props[kind].dims,rtg=kind==='rtg_trainer';
  const pivot=rtg?r.liftM:r.girderUndersideM;
  if(rtg){
    for(const x of [-r.spanM/2,r.spanM/2])for(const z of [-r.travelLengthM/2,r.travelLengthM/2]){
      box(frame,[.6,r.overallHeightM-.65,.6],[x,(r.overallHeightM+.65)/2,z]);tyre(frame,[x,.65,z],.65);
      tyre(frame,[x,.65,z+(z<0?.8:-.8)],.65);
    }
    for(const z of [-r.travelLengthM/2,r.travelLengthM/2])box(frame,[r.spanM,1,.7],[0,r.overallHeightM-.5,z]);
    for(const x of [-r.spanM/2,r.spanM/2]){box(frame,[.8,.6,r.travelLengthM],[x,1.2,0],'port.crane_blue');box(frame,[.6,.7,r.travelLengthM],[x,r.overallHeightM-.5,0]);}
    box(frame,[3,2,2],[-r.spanM/2,2.4,0],'port.crane_blue');box(moving,[2,1,3],[0,pivot+.5,0],'port.crane_blue');
  }else{
    const z=r.sillLengthM/2,rail=r.railGaugeM,total=r.outreachM+rail+r.backreachM,centre=(rail+r.outreachM-r.backreachM)/2;
    for(const x of [0,rail])for(const zz of [-z,z]){
      box(frame,[1.4,r.legClearanceM,1.4],[x,r.legClearanceM/2,zz]);
      box(frame,[1,r.girderUndersideM-r.legClearanceM,1],[x,(r.girderUndersideM+r.legClearanceM)/2,zz]);
      box(frame,[2,1.4,3.4],[x,.7,zz],'port.hazard_yellow');
      for(const dz of [-1.1,-.4,.4,1.1])tyre(frame,[x,.315,zz+dz],.315);
      box(frame,[1.42,.4,1.42],[x,2,zz],'port.hazard_yellow');
    }
    for(const x of [0,rail]){box(frame,[1.6,1,r.sillLengthM],[x,1.2,0]);box(frame,[1.4,1.4,r.sillLengthM],[x,r.legClearanceM,0]);}
    for(const zz of [-3.5,3.5]){
      box(frame,[total,r.girderDepthM,1.6],[centre,r.girderUndersideM+r.girderDepthM/2,zz]);
      beam(frame,[0,r.girderUndersideM,zz],[rail/2,r.apexM,zz],.55);beam(frame,[rail,r.girderUndersideM,zz],[rail/2,r.apexM,zz],.55);
      beam(frame,[rail/2,r.apexM,zz],[rail+r.outreachM,r.girderUndersideM+r.girderDepthM,zz],.16);
      beam(frame,[rail/2,r.apexM,zz],[-r.backreachM,r.girderUndersideM+r.girderDepthM,zz],.16);
      for(const x of [0,rail])box(frame,[.65,.15,.9],[x,r.girderUndersideM-.1,zz],'port.super_white');
    }
    box(frame,r.machineryHouse,[-r.backreachM/2,pivot+r.girderDepthM+r.machineryHouse[1]/2,0],'port.crane_blue');
    box(moving,r.trolley,[0,pivot+r.girderDepthM+r.trolley[1]/2,0],'port.crane_blue');
  }
  // Cab mullions and glass floor, batched in the D5 third crane call.
  const cd=rtg?[2,2,2]:r.cab;
  for(const x of [-cd[0]/2,cd[0]/2])for(const z of [-cd[2]/2,cd[2]/2])box(cab,[.08,cd[1],.08],[x,pivot-cd[1]/2,z]);
  box(cab,[cd[0],.08,cd[2]],[0,pivot,0]);
  // The D5 1.2 × 1.0 m glass-floor panel is a clear opening in this preview.
  // Keep its opaque surround out of the cab sight line without extra draw calls.
  for(const x of [-1,1])box(cab,[(cd[0]-1.2)/2,.04,cd[2]],[x*(cd[0]+1.2)/4,pivot-cd[1],0],'port.crane_blue');
  for(const z of [-1,1])box(cab,[1.2,.04,(cd[2]-1)/2],[0,pivot-cd[1],z*(cd[2]+1)/4],'port.crane_blue');
  box(cab,[cd[0],cd[1],.035],[0,pivot-cd[1]/2,-cd[2]/2],'port.crane_blue');
  const movingStart=frame.reduce((n,g)=>n+g.attributes.position.count,0);
  const structure=batch([...frame,...moving],gantry,'crane-frame','metal.steel_painted',kind);
  const originalStructure=structure?.geometry.attributes.position.array.slice();
  batch(cab,trolley,'crane-cab','veh.glass',kind);
  const spreader=new THREE.Group();spreader.name='crane-spreader';root.add(spreader);
  const pinRanges=[],flipperRanges=[],lampRanges=[];
  const spread=[],d=design.props.iso[size],spec=design.props.props.spreader.dims;
  box(spread,[.6,spec.depthM,spec[size==='c20'?'L20':'L40']],[0,spec.depthM/2,0],'port.hazard_yellow');
  for(const z of [-d.castings[0]/2,d.castings[0]/2])box(spread,[spec.W,spec.depthM/2,.35],[0,spec.depthM/2,z],'port.hazard_yellow');
  const sockets=(()=>{const [l,w]=d.castings,out=[];for(const z of [-l/2,l/2])for(const x of [-w/2,w/2])out.push([x,0,z]);return out;})();
  sockets.forEach((p,i)=>{const pin=new THREE.Object3D();pin.name='crane-pin-'+(i+1);pin.position.fromArray(p);spreader.add(pin);
    const start=spread.reduce((n,g)=>n+g.attributes.position.count,0);
    box(spread,[.18,.12,.08],[p[0],.06,p[2]],'port.hazard_black');pinRanges.push({start,count:24,p});
    const sign=Math.sign(p[0]),flipper=new THREE.PlaneGeometry(.35,spec.depthM);flipper.translate(p[0]+sign*.175,-spec.depthM/2,p[2]);
    flipperRanges.push({start:start+24,count:4,p,sign});spread.push(tint(flipper,'port.hazard_yellow'));

  });
  for(const z of [-d.castings[0]/2,d.castings[0]/2]){const start=spread.reduce((n,g)=>n+g.attributes.position.count,0),g=new THREE.PlaneGeometry(.2,.15);g.translate(0,spec.depthM,z);spread.push(tint(g,'port.buoy_red'));lampRanges.push({start,count:4});}
  const spreadMesh=batch(spread,spreader,'crane-spreader-beam','metal.steel_painted','spreader'),originalSpread=spreadMesh?.geometry.attributes.position.array.slice();

  let rope;
  if(structure&&profile!=='T0'&&used.calls+1<=limit.calls){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(24),3));ownedGeometry.add(g);
    const m=new THREE.LineBasicMaterial({color:design.props.colours['port.hazard_black']});ownedMaterials.add(m);rope=new THREE.LineSegments(g,m);rope.name='crane-ropes';root.add(rope);used.calls++;propRows.find(r=>r.id===kind).calls++;}
  const wind=[],wd=design.props.props.windsock.dims;
  box(wind,[.09,wd.poleM,.09],[-(rtg?r.spanM/2:4),wd.poleM/2,-7],'port.super_white');
  // Five original bands. T0 uses a two-sided ribbon (22 triangles including pole).
  const n=profile==='T0'?1:profile==='T1'?4:profile==='T2M'?8:12,points=[],colours=[],windIndices=[];
  const base=[-(rtg?r.spanM/2:4),wd.poleM,-7];
  for(let band=0;band<5;band++)for(let side=0;side<n;side++){
    const start=points.length/3,c=new THREE.Color(colour(band%2?'port.super_white':'port.pilot_orange'));
    for(const [t,a] of [[band/5,side/n],[band/5,(side+1)/n],[(band+1)/5,(side+1)/n],[(band+1)/5,side/n]]){
      const rr=wd.sockDiaM/2*(1-t*.6);points.push(base[0]+wd.sockM*t,base[1]+(n===1?(a===0?-rr:rr):Math.cos(a*Math.PI*2)*rr),base[2]+(n===1?0:Math.sin(a*Math.PI*2)*rr));colours.push(c.r,c.g,c.b);
    }windIndices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const sock=new THREE.BufferGeometry();ownedGeometry.add(sock);sock.setAttribute('position',new THREE.Float32BufferAttribute(points,3));sock.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));sock.setIndex(windIndices);sock.computeVertexNormals();wind.push(sock);
  const windMesh=batch(wind,root,'crane-windsock','fabric.canvas_awning','windsock');
  const originalWind=windMesh?.geometry.attributes.position.array.slice(),windStart=24; // BoxGeometry pole has 24 vertices.
  // D5 T1/T0 cell guides are DOM. T2+ rails share the common quay call, no extra call.
  const guides=[];
  if(task?.cellGuides&&design.props.props.ship_cell_guides.tris[profile]>0)for(const o of task.orders){const [l,w]=design.props.iso[o.size].castings;for(const z of [-l/2,l/2])for(const x of [-w/2,w/2])box(guides,[.2,8,.2],[o.to[0]+x,o.to[1]-4,o.to[2]+z],'port.rail');}
  const guideTris=guides.reduce((n,g)=>n+(g.index?.count??g.attributes.position.count)/3,0);
  const keepGuides=guideTris>0&&guideTris<=design.props.props.ship_cell_guides.tris[profile]&&used.tris+guideTris<=limit.tris;
  if(keepGuides)used.tris+=guideTris;
  const remaining=Object.fromEntries(Object.keys(used).map(k=>[k,Math.max(0,limit[k]-used[k])]));
  common=createPortProps({profile,design,materialFactory,materialPort:commonPort,canvasFactory,remainingBudget:remaining});root.add(common.root);
  const boxes=new Map(),matrix=new THREE.Matrix4(),quaternion=new THREE.Quaternion(),scale=new THREE.Vector3(1,1,1),up=new THREE.Vector3(0,1,0);
  for(const size of new Set(task?.orders.map(o=>o.size)??[])){
    const orders=task.orders.filter(o=>o.size===size),group=common.container({size,instances:orders.map(o=>({position:o.from,yaw:o.yaw}))}),mesh=group.getObjectByName('iso-shells');
    orders.forEach((o,index)=>boxes.set(o.id,{group,mesh,index,attachment:group.getObjectByName('castings-'+index),size:o.size}));
  }
  if(task){const quay=common.quay({lengthM:Math.max(48,...task.orders.flatMap(o=>[o.from,o.to].map(p=>2*Math.abs(p[0])+design.props.iso[o.size].W+16))),widthM:Math.max(rtg?r.spanM+4:36,...task.orders.flatMap(o=>[o.from,o.to].map(p=>2*Math.abs(p[2])+design.props.iso[o.size].L+16))),withFenders:false,alreadyPresent:quayAlreadyPresent}),mesh=quay.children.find(o=>o.isMesh);
    if(keepGuides&&mesh&&materialPort){
      // A bound quay's geometry and V1 feed stay immutable. Guides are local
      // steel, charged one real draw within the same remaining scene ceiling.
      if(used.calls+common.stats().calls+1<=limit.calls){
        const g=mergeGeometries(guides,false);ownedGeometry.add(g);
        const guideMesh=new THREE.Mesh(g,mat('metal.steel_painted'));guideMesh.name='crane-cell-guides';root.add(guideMesh);meshes.add(guideMesh);
        used.calls++;propRows.push({id:'ship_cell_guides',calls:1,tris:guideTris});
      }else{used.tris-=guideTris;cutProps.push('ship_cell_guides');}
    }else if(keepGuides&&mesh){const combined=mergeGeometries([mesh.geometry,...guides.map(g=>{ // common quay retains UVs
      const uv=new Float32Array(g.attributes.position.count*2);g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;
    })],false);ownedGeometry.add(combined);mesh.geometry=combined;propRows.push({id:'ship_cell_guides',calls:0,tris:guideTris});}
    else if(keepGuides)used.tris-=guideTris;
  }else if(keepGuides)used.tris-=guideTris;
  guides.forEach(drop);
  const boxPose=(id,floor,yaw)=>{const b=boxes.get(id);if(!b?.mesh)return;
    quaternion.setFromAxisAngle(up,yaw);matrix.compose(new THREE.Vector3(...floor),quaternion,scale);b.mesh.setMatrixAt(b.index,matrix);b.mesh.instanceMatrix.needsUpdate=true;b.mesh.computeBoundingSphere();
    b.attachment?.position.fromArray(floor);b.attachment?.quaternion.copy(quaternion);
  };
  const update=state=>{
    if(disposed)return;
    if(state?.kind&&state.containerId){
      const linked=['crane_locked','crane_lifted','crane_placed','crane_unlocked'].includes(state.kind),locked=state.locked??(linked&&state.kind!=='crane_unlocked');
      const interlock={locked,landed:state.landed??state.kind==='crane_placed',boxes:state.containers??[]};
      if(state.cranePose)update({...state.cranePose,...interlock});
      else if(Array.isArray(state.position))update({x:state.position[0],y:state.position[1],z:state.position[2],trolleyX:state.position[0],gantryZ:state.position[2],yaw:state.yaw??0,atMs:state.atMs??0,...interlock});
      // Full replay milestones own all container floors. Never attach a source box
      // at command time or raise an already placed box when the empty spreader clears.
      const b=boxes.get(state.containerId);
      if(!Array.isArray(state.containers)&&linked&&b&&Array.isArray(state.position)){
        const floor=state.floor??[state.position[0],state.position[1]-design.props.iso[b.size].H,state.position[2]];
        boxPose(state.containerId,floor,state.yaw??state.cranePose?.yaw??0);
      }
      return;
    }
    if(!state||!['x','y','z'].every(k=>Number.isFinite(state[k])))return;
    gantry.position.z=state.gantryZ;trolley.position.x=state.trolleyX;
    if(structure&&originalStructure){const p=structure.geometry.attributes.position;for(let i=movingStart;i<p.count;i++)p.setXYZ(i,originalStructure[i*3]+state.trolleyX,originalStructure[i*3+1],originalStructure[i*3+2]);p.needsUpdate=true;structure.geometry.computeBoundingSphere();}
    spreader.position.set(state.x,state.y,state.z);spreader.rotation.y=state.yaw;
    if(spreadMesh&&originalSpread){const a=spreadMesh.geometry.attributes.position,colors=spreadMesh.geometry.attributes.color,
      last=state.milestones?.filter(m=>m.kind==='crane_locked'||m.kind==='crane_unlocked').at(-1),fraction=Math.max(0,Math.min(1,((state.atMs??0)-(last?.atMs??0))/250)),
      turn=(state.locked?fraction:1-fraction)*Math.PI/2,co=Math.cos(turn),si=Math.sin(turn);
      for(const range of pinRanges)for(let i=range.start;i<range.start+range.count;i++){const j=i*3,dx=originalSpread[j]-range.p[0],dz=originalSpread[j+2]-range.p[2];a.setXYZ(i,range.p[0]+dx*co+dz*si,originalSpread[j+1],range.p[2]-dx*si+dz*co);}
      for(const range of flipperRanges)for(let i=range.start;i<range.start+range.count;i++){const j=i*3,dx=originalSpread[j]-range.p[0],dy=originalSpread[j+1];a.setXYZ(i,range.p[0]+dx*co-dy*si*range.sign,dy*co+dx*si*range.sign,originalSpread[j+2]);}
      const c=new THREE.Color(colour(state.locked?'port.buoy_green':'port.buoy_red'));for(const range of lampRanges)for(let i=range.start;i<range.start+range.count;i++)colors.setXYZ(i,c.r,c.g,c.b);
      a.needsUpdate=true;colors.needsUpdate=true;spreadMesh.geometry.computeBoundingSphere();
    }

    for(const b of state.boxes??[])boxPose(b.id,b.position,b.yaw);
    if(rope){const a=rope.geometry.attributes.position;for(let i=0;i<4;i++){const p=sockets[i];a.setXYZ(i*2,state.trolleyX+p[0],pivot,state.gantryZ+p[2]);a.setXYZ(i*2+1,state.x+p[0],state.y+spec.depthM,state.z+p[2]);}a.needsUpdate=true;rope.geometry.computeBoundingSphere();}
    if(windMesh&&originalWind){const p=windMesh.geometry.attributes.position,w=task?.windTrack?.find(w=>state.atMs>=w.atMs&&state.atMs<w.atMs+w.durationMs),angle=w?Math.atan2(w.z,w.x):0,strength=w?Math.hypot(w.x,w.z)/design.tuning.crane.maxWindAccelerationMs2:0,droop=(1-strength)*Math.PI/3;
      for(let i=windStart;i<p.count;i++){const j=i*3,dx=originalWind[j]-base[0],dy=originalWind[j+1]-base[1],dz=originalWind[j+2]-base[2],xx=dx*Math.cos(droop)+dy*Math.sin(droop),yy=-dx*Math.sin(droop)+dy*Math.cos(droop);p.setXYZ(i,base[0]+xx*Math.cos(angle)-dz*Math.sin(angle),base[1]+yy,base[2]+xx*Math.sin(angle)+dz*Math.cos(angle));}p.needsUpdate=true;windMesh.geometry.computeBoundingSphere();}
  };
  const stats=()=>{
    const c=common.stats(),unsupported=new Set();let surfaces=0;
    root.traverse(mesh=>{if(!mesh.isMesh&&!mesh.isLine&&!mesh.isPoints)return;const binding=routes.get(mesh);if(binding?.binding.route==='converted')return;
      unsupported.add(binding?.name??(mesh.name||mesh.parent?.name||mesh.type));if(!binding)surfaces++;});
    const materialCoverage={version:PORT_CONSUMER_MATERIAL_VERSION,bindings:c.bindings??0,converted:c.routes?.converted??0,
      local:{bindings:c.routes?.local??0,surfaces,routes:[...unsupported]},unsupported:[...unsupported]};
    return freezeData({...Object.fromEntries(Object.keys(used).map(k=>[k,used[k]+c[k]])),profile,disposed,cutProps:[...new Set(cutProps)],props:propRows.map(r=>({...r})),common:c,materialCoverage});
  };
  return Object.freeze({root,update:Object.freeze(update),stats:Object.freeze(stats),castingSockets:common.castingSockets,dispose:Object.freeze(dispose)});
  }catch(error){try{dispose();}catch(cleanup){throw new AggregateError([error,cleanup],'crane_build_cleanup');}throw error;}
});

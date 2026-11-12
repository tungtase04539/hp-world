import { exclusion, attributeSignature, landmarkKey } from './classes.js';
// Every attribute is copied in its native storage type. Only coordinate attributes
// transform; custom attributes retain their raw values, normalization and GPU type.
function* partitionSteps(geometry, matrixWorld, T, THREE) {
  const position=geometry.attributes.position,index=geometry.index;
  const total=index?.count ?? position.count, cells=new Map();
  const order=matrixWorld.determinant()<0?[0,2,1]:[0,1,2];
  const identity=matrixWorld.equals(new THREE.Matrix4());
  const vector=new THREE.Vector3();
  // Float32 storage before cell assignment matches BufferGeometry.applyMatrix4.
  // Transform/copy in chunks rather than cloning an entire legacy city mesh.
  let tp=position;
  if(!identity && Number.isFinite(T)){
    tp=new THREE.BufferAttribute(new Float32Array(position.count*3),3);
    for(let i=0;i<position.count;i++){
      vector.fromBufferAttribute(position,i).applyMatrix4(matrixWorld);tp.setXYZ(i,vector.x,vector.y,vector.z);
      if((i+1)%1024===0)yield;
    }
  }
  for(let i=0;i<total;i+=3){let x=0,z=0;for(let j=0;j<3;j++){const v=index?index.getX(i+j):i+j;x+=tp.getX(v);z+=tp.getZ(v);}
    const key=Number.isFinite(T)?`${Math.floor(x/(3*T))},${Math.floor(z/(3*T))}`:'0,0';
    let list=cells.get(key);if(!list)cells.set(key,list=[]);for(const j of order)list.push(index?index.getX(i+j):i+j);
    if((i+3)%3072===0)yield;
  }
  return cells;
}
function* copySteps(geometry,matrixWorld,indices,THREE){
  const source=geometry.attributes,identity=matrixWorld.equals(new THREE.Matrix4());
  const vector=new THREE.Vector3(),normalMatrix=new THREE.Matrix3().getNormalMatrix(matrixWorld);
  const g=new THREE.BufferGeometry();
  try{
    for(const [name,a] of Object.entries(source)){
      const data=a.isInterleavedBufferAttribute?a.data.array:a.array;
      const dst=new data.constructor(indices.length*a.itemSize),stride=a.isInterleavedBufferAttribute?a.data.stride:a.itemSize,offset=a.isInterleavedBufferAttribute?a.offset:0;
      for(let i=0;i<indices.length;i++){const vi=indices[i];
        if(name==='position'||name==='normal'||name==='tangent'){
          // BufferGeometry.applyMatrix4 uses inverse transpose for normals and
          // transformDirection for tangents, matching r160/r185's built-in path.
          vector.fromBufferAttribute(a,vi);
          if(!identity){
              if(name==='position')vector.applyMatrix4(matrixWorld);
              else if(name==='normal')vector.applyNormalMatrix(normalMatrix);else vector.transformDirection(matrixWorld);
              // Coordinate attributes are Float32 in the built-in bake too.
              vector.set(Math.fround(vector.x),Math.fround(vector.y),Math.fround(vector.z));
          }
          dst[i*a.itemSize]=vector.x;dst[i*a.itemSize+1]=vector.y;dst[i*a.itemSize+2]=vector.z;
          for(let j=3;j<a.itemSize;j++)dst[i*a.itemSize+j]=data[vi*stride+offset+j];
        }else for(let j=0;j<a.itemSize;j++)dst[i*a.itemSize+j]=data[vi*stride+offset+j];
        if((i+1)%1024===0)yield;
      }
      const attr=new THREE.BufferAttribute(dst,a.itemSize,a.normalized);attr.name=a.name;attr.gpuType=a.gpuType;g.setAttribute(name,attr);
    }
    yield* boundsSteps(g,THREE);return g;
  }catch(error){g.dispose();throw error;}
}
function* splitSteps(geometry,matrixWorld,T,THREE){
  const cells=yield* partitionSteps(geometry,matrixWorld,T,THREE),out=new Map();
  for(const [key,indices]of cells)out.set(key,yield* copySteps(geometry,matrixWorld,indices,THREE));
  return out;
}
function* boundsSteps(g,THREE){
  const p=g.attributes.position,v=new THREE.Vector3(),box=new THREE.Box3();
  for(let i=0;i<p.count;i++){box.expandByPoint(v.fromBufferAttribute(p,i));if((i+1)%1024===0)yield;}
  const center=box.getCenter(new THREE.Vector3());let radiusSq=0;
  for(let i=0;i<p.count;i++){radiusSq=Math.max(radiusSq,center.distanceToSquared(v.fromBufferAttribute(p,i)));if((i+1)%1024===0)yield;}
  g.boundingBox=box;g.boundingSphere=new THREE.Sphere(center,Math.sqrt(radiusSq));
}
function drain(steps){let step;do{step=steps.next();}while(!step.done);return step.value;}
function legacyCandidate(o){if(o.material.isMeshLambertMaterial)return;return o;}
export function splitAll(geometry, matrixWorld, T, THREE) {
  return drain(splitSteps(geometry,matrixWorld,T,THREE));
}
export function mergeClassA(ctx, stats) {
  return drain(mergeClassASteps(ctx,stats));
}
export function* mergeClassASteps(ctx, stats) {
  const {scene,THREE,T,mergeGeometries}=ctx,buckets=new Map(),center=new THREE.Vector3();
  const candidates=[],sources=ctx.sources || [],rejections=ctx.rejectionReasons ||= new WeakMap();
  if(!ctx.sources)scene.traverse(o=>{if(o.isMesh)sources.push(o);});
  const result=ctx.result || {meshesIn:0,meshesOut:0,callsSavedEst:0,candidates:0,materialAllowlist:ctx.materialAllowlist?.size||0,groupsRejectedNoSaving:0};
  for(const o of sources){
    const reason=ctx.ownerReasons?.get(o) || exclusion(o,ctx);
    if(reason){stats.excluded[reason]=(stats.excluded[reason]||0)+1;continue;}
    // Other tiers retain XB13's Lambert policy. T1 alone lifts the blanket skip,
    // after exclusion(), with the same material/state and strict-saving gates.
    if(ctx.TIER!==1 && !legacyCandidate(o))continue;
    const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
    center.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const lm=ctx.landmarkKeys?.get(o) ?? landmarkKey(o),cell=`${Math.floor(center.x/T)},${Math.floor(center.z/T)}`;
    const tail=`|${o.material.uuid}|${+o.castShadow}|${+o.receiveShadow}|${+o.frustumCulled}|${attributeSignature(g)}`;
    candidates.push({o,lm,cell,tail,large:!lm&&g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()>T*.75});
    result.candidates++;yield;
  }
  // Single-member material/state buckets cannot save calls. Avoid copying their buffers.
  const frequency=new Map();for(const e of candidates)frequency.set(e.tail,(frequency.get(e.tail)||0)+1);
  const scratch=[];
  for(const e of candidates){if(frequency.get(e.tail)<2){rejections.set(e.o,'single-in-bucket');continue;}
    // Plan with triangle indices only. No attribute/bounds copies for components
    // that cannot strictly reduce calls; most legacy cell buckets are singletons.
    const parts=e.large?yield* partitionSteps(e.o.geometry,e.o.matrixWorld,T,THREE):new Map([[e.cell,null]]);
    for(const [cell,indices]of parts){const k=(e.lm?'lm:'+e.lm:cell)+e.tail;let b=buckets.get(k);if(!b)buckets.set(k,b=[]);b.push({o:e.o,indices,cell});}
  }
  // A split source is replaced atomically, including its singleton fragments.
  // Require a strict net reduction for each connected set of source meshes.
  // Connected components of the source/bucket graph, not all city cells sharing
  // a material. An unprofitable split in a distant cell cannot veto an unrelated
  // saving, while all fragments of each source still publish together.
  const parents=new Map();
  const root=o=>{let p=o;while(parents.has(p))p=parents.get(p);while(o!==p){const next=parents.get(o);parents.set(o,p);o=next;}return p;};
  for(const list of buckets.values()){
    const first=root(list[0].o);for(const e of list){const other=root(e.o);if(other!==first)parents.set(other,first);}
    yield;
  }
  const sets=new Map();
  for(const [key,list]of buckets){const k=root(list[0].o);let s=sets.get(k);if(!s)sets.set(k,s=[]);s.push([key,list]);yield;}
  const plans=[];
  for(const group of sets.values()){
      const complete=group;
      const count=new Set(complete.flatMap(([,list])=>list.map(e=>e.o)));
      if(complete.length>=count.size){
        result.groupsRejectedNoSaving++;
        for(const o of count)rejections.set(o,count.size===1?'single-in-bucket':'no strict saving');
        yield;continue;
      }
      plans.push({complete,count});
  }
  ctx.onPlan?.();yield;
  const created=[],published=new Set();
  try {
    for(const {complete,count}of plans){
      const pending=[];
      for(const [,list]of complete){
        const geometries=[];
        for(const e of list){
          const indices=e.indices || (yield* partitionSteps(e.o.geometry,e.o.matrixWorld,Infinity,THREE)).get('0,0');
          const g=yield* copySteps(e.o.geometry,e.o.matrixWorld,indices,THREE);scratch.push(g);geometries.push(g);
        }
        const first=list[0].o,g=mergeGeometries(geometries,false);if(!g)throw Error('diet A incompatible attributes');
        created.push(g);yield* boundsSteps(g,THREE);const mesh=new THREE.Mesh(g,first.material);
        mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.frustumCulled=first.frustumCulled;mesh.matrixAutoUpdate=false;
        // A newly published Lambert core must not acquire main.nearCull's tile
        // ownership on a later view-mode change. Existing non-Lambert names stay.
        mesh.name=`dietX_A_${list[0].cell}${first.material.isMeshLambertMaterial?'_static':''}`;mesh.userData.dietClass='A';pending.push(mesh);
        yield;
      }
      // Recheck owners/visibility at the transaction boundary. Nothing from a
      // group enters the scene until every replacement is complete and safe.
      if([...count].some(o=>!o.parent || exclusion(o,ctx))){result.groupsRejectedOwner=(result.groupsRejectedOwner||0)+1;continue;}
      const transaction={sources:[...count].map(o=>({o,parent:o.parent,visible:o.visible})),meshes:pending};
      for(const o of count)o.removeFromParent();
      for(const o of pending){
        // Buffers contain world coordinates, including any transform on scene.
        o.matrix.copy(scene.matrixWorld).invert();scene.add(o);o.updateMatrixWorld(true);published.add(o.geometry);
      }
      ctx.transactions?.push(transaction);
      result.meshesIn+=count.size;result.meshesOut+=pending.length;result.callsSavedEst+=count.size-pending.length;
      ctx.onPublish?.(pending);
      yield;
    }
    // Source buffers are never disposed: other meshes and owner handles may share them.
    return result;
  }finally{for(const g of scratch)g.dispose();for(const g of created)if(!published.has(g))g.dispose();}
}

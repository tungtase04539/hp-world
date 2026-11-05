import { exclusion, attributeSignature, landmarkKey } from './classes.js';
// Every attribute is copied in its native storage type. Only coordinate attributes
// transform; custom attributes retain their raw values, normalization and GPU type.
export function splitAll(geometry, matrixWorld, T, THREE) {
  const source=geometry.attributes,position=source.position,index=geometry.index;
  const total=index?.count ?? position.count, cells=new Map();
  const order=matrixWorld.determinant()<0?[0,2,1]:[0,1,2];
  const identity=matrixWorld.equals(new THREE.Matrix4());
  const transformed=identity?geometry:geometry.clone();if(!identity)transformed.applyMatrix4(matrixWorld);
  const tp=transformed.attributes.position;
  for(let i=0;i<total;i+=3){let x=0,z=0;for(let j=0;j<3;j++){const v=index?index.getX(i+j):i+j;x+=tp.getX(v);z+=tp.getZ(v);}
    const key=Number.isFinite(T)?`${Math.floor(x/(3*T))},${Math.floor(z/(3*T))}`:'0,0';
    let list=cells.get(key);if(!list)cells.set(key,list=[]);for(const j of order)list.push(index?index.getX(i+j):i+j);
  }
  const out=new Map();
  for(const [key,indices] of cells){const g=new THREE.BufferGeometry();
    for(const [name,a] of Object.entries(source)){
      const data=a.isInterleavedBufferAttribute?a.data.array:a.array;
      const dst=new data.constructor(indices.length*a.itemSize),stride=a.isInterleavedBufferAttribute?a.data.stride:a.itemSize,offset=a.isInterleavedBufferAttribute?a.offset:0;
      const ta=transformed.attributes[name];
      for(let i=0;i<indices.length;i++){const vi=indices[i];
        if(name==='position'||name==='normal'||name==='tangent'){
          // BufferGeometry.applyMatrix4 uses inverse transpose for normals and
          // transformDirection for tangents, matching r160/r185's built-in path.
          dst[i*a.itemSize]=ta.getX(vi);dst[i*a.itemSize+1]=ta.getY(vi);dst[i*a.itemSize+2]=ta.getZ(vi);
          for(let j=3;j<a.itemSize;j++)dst[i*a.itemSize+j]=data[vi*stride+offset+j];
        }else for(let j=0;j<a.itemSize;j++)dst[i*a.itemSize+j]=data[vi*stride+offset+j];
      }
      const attr=new THREE.BufferAttribute(dst,a.itemSize,a.normalized);attr.name=a.name;attr.gpuType=a.gpuType;g.setAttribute(name,attr);
    }
    g.computeBoundingBox();g.computeBoundingSphere();out.set(key,g);
  }
  if(!identity)transformed.dispose();return out;
}
export function mergeClassA(ctx, stats) {
  const {scene,THREE,T,mergeGeometries}=ctx,buckets=new Map(),center=new THREE.Vector3();
  const candidates=[];
  scene.traverse(o=>{if(!o.isMesh)return;const reason=exclusion(o,ctx);
    if(reason){stats.excluded[reason]=(stats.excluded[reason]||0)+1;return;}
    if(o.material.isMeshLambertMaterial)return;
    const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
    center.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const lm=landmarkKey(o),cell=`${Math.floor(center.x/T)},${Math.floor(center.z/T)}`;
    const tail=`|${o.material.uuid}|${+o.castShadow}|${+o.receiveShadow}|${+o.frustumCulled}|${attributeSignature(g)}`;
    candidates.push({o,lm,cell,tail,large:!lm&&g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()>T*.75});
  });
  // Single-member material/state buckets cannot save calls. Avoid copying their buffers.
  const frequency=new Map();for(const e of candidates)frequency.set(e.tail,(frequency.get(e.tail)||0)+1);
  const scratch=[];
  for(const e of candidates){if(frequency.get(e.tail)<2)continue;
    const parts=splitAll(e.o.geometry,e.o.matrixWorld,e.large?T:Infinity,THREE);
    for(const [cell,g]of parts){scratch.push(g);const k=(e.lm?'lm:'+e.lm:e.large?cell:e.cell)+e.tail;let b=buckets.get(k);if(!b)buckets.set(k,b=[]);b.push({o:e.o,g,cell:e.large?cell:e.cell});}
  }
  // A split source is replaced atomically, including its singleton fragments.
  // Require a strict net reduction for each connected set of source meshes.
  const sets=new Map();for(const [key,list]of buckets){const k=key.slice(key.indexOf('|')+1);let s=sets.get(k);if(!s)sets.set(k,s=[]);s.push([key,list]);}
  const largeSources=new Set(candidates.filter(e=>e.large).map(e=>e.o));
  const result={meshesIn:0,meshesOut:0,callsSavedEst:0,candidates:candidates.length,materialAllowlist:ctx.materialAllowlist?.size||0,groupsRejectedNoSaving:0},removed=new Set(),added=[],created=[];let published=false;
  try {
    for(const group of sets.values()){
      const work=group.filter(([,list])=>list.length>1||largeSources.has(list[0].o));
      const touched=new Set(work.flatMap(([,list])=>list.map(e=>e.o)));
      // Include every fragment of touched sources. Untouched singletons stay intact.
      const complete=group.filter(([,list])=>list.some(e=>touched.has(e.o)));
      const count=new Set(complete.flatMap(([,list])=>list.map(e=>e.o)));
      if(complete.length>=count.size){result.groupsRejectedNoSaving++;continue;}
      const pending=[];
      // All fragments of every removed source must be part of this transaction.
      if(group.some(([,list])=>list.some(e=>count.has(e.o))&&!complete.some(([,included])=>included===list)))continue;
      for(const [,list]of complete){const first=list[0].o,g=mergeGeometries(list.map(e=>e.g),false);if(!g)throw Error('diet A incompatible attributes');
        created.push(g);g.computeBoundingBox();g.computeBoundingSphere();const mesh=new THREE.Mesh(g,first.material);
        mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.frustumCulled=first.frustumCulled;mesh.matrixAutoUpdate=false;
        mesh.name=`dietX_A_${list[0].cell}`;mesh.userData.dietClass='A';pending.push(mesh);
      }
      for(const o of count)removed.add(o);added.push(...pending);
    }
    for(const o of removed)o.removeFromParent();for(const o of added)scene.add(o);published=true;
    result.meshesIn=removed.size;result.meshesOut=added.length;result.callsSavedEst=removed.size-added.length;
    // Source buffers are never disposed: other meshes and owner handles may share them.
    return result;
  }finally{for(const g of scratch)g.dispose();if(!published)for(const g of created)g.dispose();}
}
